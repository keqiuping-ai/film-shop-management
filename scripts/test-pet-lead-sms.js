'use strict';

// Run with node scripts/test-pet-lead-sms.js. Only the disposable local QUAD
// process and the two simulated providers participate in this test.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { setTimeout: delay } = require('node:timers/promises');

const host = '127.0.0.1';
const page = '800000000000001';
const form = '800000000000002';
const ad = '800000000000003';
const storeLink = 'https://quadfilmus.com/pets/';
const sender = '+14155550199';
const service = 'MG' + '0'.repeat(32);
const optIn = [{ checkbox_key: 'optional_1', is_checked: '1' }];
const hmac = (algorithm, key, message, encoding) =>
  crypto.createHmac(algorithm, key).update(message).digest(encoding);

async function listen(server) {
  server.listen(0, host);
  await once(server, 'listening');
  return server.address().port;
}

async function run() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'quad-pet-lead-sms-'));
  const conversations = () => JSON.parse(fs.readFileSync(path.join(temp, 'db.json'), 'utf8')).customerConversations;
  const byPhone = phone => conversations().find(c => c.phone?.replace(/\D/g, '').slice(-10) === phone.slice(-10));
  const appSecret = crypto.randomBytes(24).toString('hex');
  const twilioSecret = crypto.randomBytes(24).toString('hex');
  const leads = new Map();
  const fetched = new Set();
  const posted = [];
  const checked = new Set();
  const prior = '+14155550109';
  const priorStop = '+14155550110';
  const unavailable = '+14155550111';
  const unexpected = [];
  let child;
  let output = '';

  const mock = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const reply = (code, data) => {
      res.writeHead(code, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(data));
    };
    if (url.pathname.endsWith('/Messages.json')) {
      if (req.method === 'GET') {
        const to = url.searchParams.get('To');
        const from = url.searchParams.get('From');
        const messages = [];
        if (to === prior) messages.push({ to, direction: 'outbound-api', status: 'delivered', body: 'Shop ' + storeLink });
        if (from === priorStop) messages.push({ from, direction: 'inbound', status: 'received', body: 'STOP' });
        if (messages.length || to === unavailable) checked.add(to || from);
        if (to === unavailable) return reply(503, { error: 'History unavailable' });
        return reply(200, { messages, next_page_uri: null });
      }
      if (req.method === 'POST') {
        let raw = '';
        for await (const chunk of req) raw += chunk;
        const sms = Object.fromEntries(new URLSearchParams(raw));
        const sid = 'SM' + String(posted.length + 1).padStart(32, '0');
        posted.push({ ...sms, sid });
        return reply(201, { sid, status: 'queued', from: sender, to: sms.To, body: sms.Body });
      }
    }
    if (req.method === 'GET') {
      const id = url.pathname.split('/').pop();
      if (id === page) return reply(200, { id, access_token: 'mock-resolved-page-token' });
      if (leads.has(id)) {
        fetched.add(id);
        return reply(200, leads.get(id));
      }
    }
    unexpected.push(req.method + ' ' + url.pathname);
    reply(404, { error: { message: 'Unexpected mock request' } });
  });

  try {
    const api = 'http://' + host + ':' + await listen(mock);
    const probe = http.createServer();
    const port = await listen(probe);
    await new Promise(resolve => probe.close(resolve));
    const base = 'http://' + host + ':' + port;
    // Whitelist only the runtime paths. Do not inherit cloud credentials.
    child = spawn(process.execPath, [__filename, '--serve'], {
      cwd: path.resolve(__dirname, '..'),
      env: {
        PATH: process.env.PATH || '', NODE_PATH: process.env.NODE_PATH || '',
        NODE_ENV: 'test', DATA_DIR: temp, HOST: host, PORT: String(port),
        ENABLE_CLOUD_DAILY_BACKUPS: 'false',
        META_GRAPH_API_VERSION: 'v23.0', META_GRAPH_API_BASE_URL: api,
        META_APP_SECRET: appSecret, META_WEBHOOK_VERIFY_TOKEN: 'mock-verification',
        META_PAGE_ACCESS_TOKEN: 'mock-system-user-page-access-token',
        TWILIO_ACCOUNT_SID: 'AC' + '0'.repeat(32), TWILIO_AUTH_TOKEN: twilioSecret,
        TWILIO_MESSAGING_SERVICE_SID: service, TWILIO_FROM_NUMBER: sender,
        TWILIO_API_BASE_URL: api, TWILIO_WEBHOOK_BASE_URL: base,
        PET_LEAD_SMS_ENABLED: 'true', PET_LEAD_SMS_PAGE_ID: page,
        PET_LEAD_SMS_FORM_ID: form, PET_LEAD_SMS_CHECKBOX_KEY: 'optional_1',
        PET_LEAD_SMS_START_AT: new Date(Date.now() - 5 * 60_000).toISOString(),
        PET_LEAD_SMS_DELAY_MS: '50'
      },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    for (const stream of [child.stdout, child.stderr]) stream.on('data', chunk => { output = (output + chunk).slice(-1800); });
    async function waitFor(check, reason) {
      const end = Date.now() + 20_000;
      while (child.exitCode === null && Date.now() < end) {
        if (await check()) return;
        await delay(80);
      }
      assert.fail(reason + '\n' + output);
    }
    await waitFor(() => fetch(base + '/api/health').then(r => r.ok, () => false), 'Local QUAD failed to start');

    async function post(route, body, headers = {}, expected = 200) {
      const result = await fetch(base + route, {
        method: 'POST', headers: { 'Content-Type': 'application/json', ...headers },
        body, signal: AbortSignal.timeout(15000)
      });
      const data = await result.json().catch(() => ({}));
      assert.equal(result.status, expected, route + ' HTTP ' + result.status + ' ' + (data.error || ''));
      return data;
    }
    function twilio(route, fields) {
      const payload = base + route + Object.keys(fields).sort().map(k => k + fields[k]).join('');
      return post(route, new URLSearchParams(fields), {
        'Content-Type': 'application/x-www-form-urlencoded',
        'X-Twilio-Signature': hmac('sha1', twilioSecret, payload, 'base64')
      });
    }
    function lead(phone, overrides = {}) {
      const id = String(900000000000001 + leads.size);
      const data = {
        id, form_id: form, ad_id: ad, created_time: new Date().toISOString(),
        field_data: [
          { name: 'full_name', values: ['Test Pet ' + id] },
          { name: 'phone_number', values: [phone] }
        ],
        custom_disclaimer_responses: optIn, ...overrides
      };
      leads.set(id, data);
      return {
        id, body: JSON.stringify({ object: 'page', entry: [{
          id: page, time: Date.now(), changes: [{ field: 'leadgen', value: {
            leadgen_id: id, page_id: page, form_id: data.form_id, ad_id: ad,
            created_time: Math.floor(Date.parse(data.created_time) / 1000)
          } }]
        }] })
      };
    }
    function submit(event, valid = true) {
      const signature = hmac('sha256', valid ? appSecret : 'invalid', event.body, 'hex');
      return post('/api/meta/webhook', event.body, { 'X-Hub-Signature-256': 'sha256=' + signature }, valid ? 200 : 403);
    }

    const forged = lead('+14155550100');
    await submit(forged, false);
    assert(!fetched.has(forged.id), 'Invalid signature reached the Graph API');

    // Use the actual customer-center send and STOP handlers to seed history.
    const { token } = await post('/api/login', JSON.stringify({ email: 'admin@filmshop.local', password: 'admin123' }));
    const auth = { Authorization: 'Bearer ' + token };
    const manual = '+14155550101';
    const stopped = '+14155550102';
    await post('/api/customerConversations', JSON.stringify({
      customer: 'Manual Test', source: 'Meta / Facebook', phone: '(415) 555-0101', status: '新意向'
    }), auth);
    await post('/api/twilio/send', JSON.stringify({
      collection: 'customerConversations', id: byPhone(manual).id,
      text: 'QUAD Film. Browse our designs at ' + storeLink + ' Reply STOP to opt out.'
    }), auth);
    assert.deepEqual(posted.map(s => s.To), [manual]);
    await twilio('/api/twilio/inbound', { From: stopped, To: sender, Body: 'STOP', MessageSid: 'SM' + '1'.repeat(32) });
    assert(byPhone(stopped).marketingOptOutAt, 'STOP was not persisted');

    const recipient = '+14155550103';
    const eligible = lead(recipient);
    await Promise.all([submit(eligible), submit(eligible)]);
    await submit(lead('(415) 555-0103'));
    await waitFor(() => byPhone(recipient)?.conversationMessages?.some(m => m.providerSid && m.direction === 'outbound'), 'No SMS recorded for opted-in lead');
    assert.deepEqual(posted.map(s => s.To), [manual, recipient]);
    const sent = posted[1];
    assert.equal(sent.MessagingServiceSid, service);
    assert.equal(sent.StatusCallback, base + '/api/twilio/status');
    assert.equal(sent.Body.split(storeLink).length, 2, 'Include the exact store link once');
    assert.match(sent.Body, /\bSTOP\b/);
    assert.match(sent.Body, /order|checkout|check out/i);
    const stored = byPhone(recipient).conversationMessages.find(m => m.providerSid === sent.sid);
    assert.equal(stored.channel, 'sms');
    assert.equal(stored.text, sent.Body);
    await twilio('/api/twilio/status', { MessageSid: sent.sid, MessageStatus: 'delivered' });
    assert.equal(byPhone(recipient).conversationMessages.find(m => m.providerSid === sent.sid).status, 'delivered');

    await submit(eligible);
    await submit(lead(manual));
    await submit(lead(stopped));
    await submit(lead('+14155550104', { custom_disclaimer_responses: [{ checkbox_key: 'optional_1', is_checked: '0' }] }));
    await submit(lead('+14155550105', { custom_disclaimer_responses: [] }));
    await submit(lead('+14155550106', { custom_disclaimer_responses: [{ checkbox_key: 'optional_2', is_checked: '1' }] }));
    await submit(lead('+14155550107', { form_id: '800000000000099' }));
    await submit(lead('+14155550108', { created_time: new Date(Date.now() - 3600_000).toISOString() }));
    // Histories that QUAD does not have locally must also prevent an automatic send.
    for (const phone of [prior, priorStop, unavailable]) await submit(lead(phone));
    await waitFor(() => checked.size === 3, 'Did not check Twilio history for all pending recipients');
    await delay(300);
    assert(child.exitCode === null, output);
    assert.deepEqual(unexpected, []);
    assert.deepEqual(posted.map(s => s.To), [manual, recipient], 'Duplicate, opted-out, unapproved, or stale lead was sent an SMS');
    assert.equal(byPhone(recipient).conversationMessages.filter(m => m.direction === 'outbound' && m.channel === 'sms').length, 1);
    console.log('PASS: signed Meta form -> QUAD -> Twilio -> delivery callback. Duplicate and ineligible messages suppressed.');
  } finally {
    if (child && child.exitCode === null && !child.signalCode) {
      const exited = once(child, 'exit');
      child.kill('SIGTERM');
      await exited;
    }
    if (mock.listening) await new Promise(resolve => mock.close(resolve));
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

if (process.argv[2] === '--serve') {
  // Refuse live Graph/Twilio requests even if a production URL is hardcoded.
  assert.equal(process.env.NODE_ENV, 'test');
  assert.equal(process.env.HOST, host);
  assert.equal(process.env.TWILIO_MESSAGING_SERVICE_SID, service);
  const localFetch = global.fetch;
  global.fetch = (url, init) => {
    const target = new URL(url.url || url);
    assert.equal(target.origin, process.env.TWILIO_API_BASE_URL, 'Only the simulated providers may be contacted');
    assert.equal(target.hostname, host);
    return localFetch(url, { ...init, redirect: 'error' });
  };
  require('../server.js');
} else {
  run().catch(error => { console.error(error.stack || error); process.exitCode = 1; });
}
