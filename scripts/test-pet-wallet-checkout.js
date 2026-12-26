'use strict';

// Real shop and staff handlers, temporary SQLite, synthetic Stripe only.
// Wallet availability on a particular device is outside this contract.
const test = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes, randomUUID } = require('node:crypto');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { Readable } = require('node:stream');
const { Socket } = require('node:net');
const createService = require('../lib/pet-orders/service');

const origin = 'https://shop.example.invalid';
const orders = '/pets/api/orders';
const shipping = {
  name: 'Gift Recipient', phone: '+14155550102',
  address: { line1: '123 Example St', city: 'Phoenix', state: 'AZ', postal_code: '85001', country: 'US' },
};

for (const [coverage, subtotal, browser] of [
  ['driver', 6900, 'Version/18.0 Mobile/15E148 Safari/604.1'],
  ['passenger', 6900, 'Mobile/15E148 [FBAN/FBIOS;FBAV/500.0]'],
  ['both', 9900, 'Mobile/15E148 Instagram 350.0.0'],
]) {
  test('pay-first checkout without a billing address: ' + coverage + ' ' + browser, async t => {
    const shopper = { 'user-agent': 'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 ' + browser, dnt: '1', 'sec-gpc': '1' };
    const dataDir = mkdtempSync(join(tmpdir(), 'pet-wallet-test-'));
    const previous = process.env;
    process.env = {
      NODE_ENV: 'test', PET_TEST_LOCAL: 'true', PET_SITE_ORIGIN: origin + '/pets',
      PET_ORDERS_MODE: 'test', PET_STOREFRONT_ENABLED: 'true', PET_STOREFRONT_COMMERCE: 'true',
      PET_GATEWAY_SECRET: randomBytes(32).toString('hex'), STRIPE_SECRET_KEY: 'sk_test_fixture',
      STRIPE_CUSTOMER_ORDER_WEBHOOK_SECRET: 'localfixture',
    };
    t.after(() => { process.env = previous; rmSync(dataDir, { recursive: true, force: true }); });

    const offline = t.mock.fn(() => { throw new Error('Unexpected external request'); });
    t.mock.method(global, 'fetch', offline);
    t.mock.method(Socket.prototype, 'connect', offline);
    const session = {
      id: 'cs_test_' + coverage, url: 'https://checkout.example.invalid/' + coverage,
      status: 'open', payment_status: 'unpaid', livemode: false, mode: 'payment',
      currency: 'usd', amount_subtotal: subtotal,
    };
    const requests = [];
    let reads = 0;
    const api = createService({
      dataDir, sendEmail: offline, verifyEmail: offline,
      stripeFormRequest: async (route, fields, options) => {
        requests.push({ route, fields, options });
        session.client_reference_id = fields.client_reference_id;
        session.metadata = {
          order_id: fields['metadata[order_id]'],
          quad_pet_order_id: fields['metadata[quad_pet_order_id]'],
        };
        return session;
      },
      stripeGetRequest: async route => {
        reads++;
        assert.equal(route, 'checkout/sessions/' + session.id);
        return session;
      },
    });
    async function call(method, url, { draft, callback, token, staff = false, status = 200, client = shopper } = {}) {
      const headers = { origin, host: new URL(origin).host, 'x-forwarded-proto': 'https', 'sec-fetch-site': 'same-origin', ...client };
      if (token) headers['x-order-token'] = token;
      const chunks = [];
      if (draft) {
        const form = new FormData();
        form.set('data', JSON.stringify(draft));
        const encoded = new Response(form);
        chunks.push(Buffer.from(await encoded.arrayBuffer()));
        headers['content-type'] = encoded.headers.get('content-type');
        headers['content-length'] = String(chunks[0].length);
      } else if (callback) {
        chunks.push(Buffer.from(JSON.stringify(callback)));
        headers['content-type'] = 'application/json';
        headers['content-length'] = String(chunks[0].length);
      }
      const req = Object.assign(Readable.from(chunks), {
        method, url, headers, socket: { remoteAddress: '127.0.0.1' },
      });
      const res = await api.handle(req, staff);
      const body = await res.json();
      assert.equal(res.status, status, body.error?.code);
      return body;
    }

    const draft = { flow: 'pay_first', template: 'portrait', coverage, expectedSubtotal: subtotal, clientId: randomUUID() };
    const { id, accessToken: token } = await call('POST', orders, { draft, status: 201 });
    const checkout = status => call('POST', orders + '/' + id + '/checkout', { token, status });
    const staffOrder = () => call('GET', '/api/pet/admin/orders/' + id, { staff: true });
    if (coverage === 'driver') await t.test('declared crawlers and speculative loads can read but cannot initiate commerce', async () => {
      const callback = { phone: '4155550103', entry: 'checkout', coverage, template: draft.template, consent: true };
      for (const client of [
        { 'user-agent': 'Meta-ExternalAds/1.1' }, { 'user-agent': 'facebookexternalhit/1.1' },
        { 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1)' },
        { ...shopper, 'sec-purpose': 'prefetch' }, { ...shopper, purpose: 'prerender' },
      ]) {
        const config = await call('GET', '/pets/api/config', { client });
        assert.equal(config.pricesCents.driver, subtotal);
        const blocked = async (url, options) => {
          const body = await call('POST', url, { ...options, client, status: 403 });
          assert.equal(body.error.code, 'interactive_required');
        };
        await blocked(orders, { draft: { ...draft, clientId: randomUUID() } });
        await blocked(orders + '/' + id + '/checkout', { token });
        await blocked('/pets/api/callbacks', { callback });
      }
      assert.equal(requests.length + reads, 0);
      assert.equal((await call('GET', '/api/pet/admin/orders', { staff: true })).orders.length, 1);
      assert.equal((await call('GET', '/api/pet/admin/callbacks?count=1', { staff: true })).pendingCount, 0);
    });
    assert.equal((await checkout()).checkoutUrl, session.url);
    const [{ route, fields, options }] = requests;
    assert.equal(route, 'checkout/sessions');
    assert.ok(options.idempotencyKey);
    assert.equal(fields.billing_address_collection, 'auto');
    assert.equal(fields['phone_number_collection[enabled]'], 'true');
    assert.equal(fields['shipping_address_collection[allowed_countries][0]'], 'US');
    assert.equal(fields['automatic_tax[enabled]'], 'true');
    assert.equal(fields['line_items[0][price_data][unit_amount]'], String(subtotal));
    assert.equal(fields['line_items[0][quantity]'], '1');
    assert.equal(fields['shipping_options[0][shipping_rate_data][fixed_amount][amount]'], '1995');
    // Preserve Stripe's dynamic payment methods. No fixed method list or extra form fields.
    assert.deepEqual(Object.keys(fields).filter(key =>
      /^(payment_method_types|excluded_payment_method_types|wallet_options|custom_fields)(\[|$)/.test(key)), []);

    assert.equal((await checkout()).checkoutUrl, session.url);
    session.status = 'complete';
    assert.equal((await checkout(409)).error.code, 'payment_pending');
    assert.equal((await staffOrder()).paymentStatus, 'unpaid');
    assert.equal(requests.length, 1);

    // A gift recipient's phone must never become the buyer's contact number.
    const buyerPhone = coverage === 'passenger' ? undefined : '+14155550101';
    const tax = 700;
    Object.assign(session, {
      payment_status: 'paid', payment_intent: 'pi_test_' + coverage,
      amount_total: subtotal + 1995 + tax, total_details: { amount_shipping: 1995, amount_tax: tax },
      customer_details: { email: 'buyer@example.test', phone: buyerPhone ?? null },
      ...(coverage === 'driver' ? { shipping_details: shipping } : { collected_information: { shipping_details: shipping } }),
    });
    const webhook = () => api.webhook({ type: 'checkout.session.completed', livemode: false, data: { object: session } });
    if (coverage === 'both') assert.equal((await webhook()).status, 200);
    const receipt = await call('GET', orders + '/' + id + '?session_id=' + session.id, { token });
    assert.equal(receipt.paymentStatus, 'paid');
    assert.equal(receipt.shippingAddress, null);
    assert.equal(receipt.phone, undefined);
    assert.equal(receipt.email, undefined);
    assert.equal((await webhook()).status, 200);
    const saved = await staffOrder();
    assert.equal(saved.paymentStatus, 'paid');
    assert.equal(saved.paymentTotal, subtotal + 1995 + tax);
    assert.equal(saved.email, 'buyer@example.test');
    assert.equal(saved.phone, buyerPhone);
    assert.deepEqual(saved.shippingAddress, shipping);
    assert.equal((await checkout(409)).error.code, 'checkout_not_available');
    assert.equal(requests.length, 1);
    assert.equal(offline.mock.callCount(), 0);
  });
}
