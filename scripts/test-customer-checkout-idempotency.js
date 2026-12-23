const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const root = path.resolve(__dirname, '..');
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'quad-checkout-idempotency-'));
const appPort = 46000 + Math.floor(Math.random() * 400);
const stripePort = 46500 + Math.floor(Math.random() * 400);
const webhookSecret = 'whsec_checkout_idempotency_test';
let appOutput = '';
let stripePostCount = 0;
let stripeIdempotencyKey = '';
let stripeIdempotencyKeys = [];
let stripeSession = null;
let lastStripeFields = {};
let testStripeTimeoutRetry = false;
let timeoutRetryRequests = 0;
let testStaleCustomerRecovery = false;
let staleCustomerFailures = 0;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const currentLosAngelesDate = () => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone:'America/Los_Angeles', year:'numeric', month:'2-digit', day:'2-digit' }).formatToParts(new Date()).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
};

function listen(server, port) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
}

async function waitForApp() {
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`http://127.0.0.1:${appPort}/api/health`);
      if (response.ok) return;
    } catch {}
    await sleep(100);
  }
  throw new Error(`Test app did not start.\n${appOutput}`);
}

async function request(pathname, options = {}) {
  const response = await fetch(`http://127.0.0.1:${appPort}${pathname}`, options);
  const body = await response.json().catch(() => ({}));
  return { response, body };
}

async function run() {
  const stripe = http.createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/v1/checkout/sessions/cs_test_stable_checkout') {
      res.writeHead(200, { 'Content-Type':'application/json' });
      return res.end(JSON.stringify({ ...stripeSession, payment_status:'paid', amount_total:32500, currency:'usd', payment_intent:'pi_test_stable_checkout' }));
    }
    let raw = '';
    req.on('data', chunk => { raw += chunk; });
    req.on('end', async () => {
      stripePostCount += 1;
      stripeIdempotencyKey = String(req.headers['idempotency-key'] || '');
      stripeIdempotencyKeys.push(stripeIdempotencyKey);
      const fields = Object.fromEntries(new URLSearchParams(raw));
      lastStripeFields = fields;
      if (testStaleCustomerRecovery && fields.customer) {
        staleCustomerFailures += 1;
        res.writeHead(400, { 'Content-Type':'application/json' });
        return res.end(JSON.stringify({ error:{ type:'invalid_request_error',code:'resource_missing',param:'customer',message:`No such customer: '${fields.customer}'` } }));
      }
      stripeSession = {
        expires_at:Math.floor(Date.now()/1000)+1800,
        id:'cs_test_stable_checkout', url:'https://checkout.stripe.test/stable-checkout', livemode:false,
        customer:testStaleCustomerRecovery ? 'cus_recovered_checkout' : undefined,
        client_reference_id:fields.client_reference_id,
        metadata:{ orderId:fields['metadata[orderId]'], portalCustomerId:fields['metadata[portalCustomerId]'] }
      };
      if (testStripeTimeoutRetry) {
        timeoutRetryRequests += 1;
        if (timeoutRetryRequests === 1) await sleep(700);
      } else await sleep(250);
      res.writeHead(200, { 'Content-Type':'application/json' });
      res.end(JSON.stringify(stripeSession));
    });
  });
  await listen(stripe, stripePort);

  const app = spawn(process.execPath, ['server.js'], {
    cwd:root,
    env:{
      ...process.env, NODE_ENV:'test', SILVER_SATIN_PRICE_USD:'1200', DATA_DIR:dataDir, PORT:String(appPort), HOST:'127.0.0.1',
      ENABLE_CLOUD_DAILY_BACKUPS:'false', STRIPE_SECRET_KEY:'sk_test_checkout_idempotency',
      STRIPE_CUSTOMER_ORDER_LIVE_ENABLED:'false', STRIPE_API_BASE_URL:`http://127.0.0.1:${stripePort}`,
      STRIPE_API_TIMEOUT_MS:'500',
      STRIPE_CUSTOMER_ORDER_WEBHOOK_SECRET:webhookSecret
    },
    stdio:['ignore','pipe','pipe']
  });
  app.stdout.on('data', chunk => { appOutput += chunk; });
  app.stderr.on('data', chunk => { appOutput += chunk; });

  try {
    await waitForApp();
    const admin = await request('/api/login', {
      method:'POST', headers:{ 'Content-Type':'application/json' },
      body:JSON.stringify({ email:'admin@filmshop.local', password:'admin123' })
    });
    assert.equal(admin.response.status, 200, JSON.stringify(admin.body));
    const adminHeaders = { 'Content-Type':'application/json', Authorization:`Bearer ${admin.body.token}` };
    const sku = 'CHECKOUT-IDEMPOTENCY-001';
    const product = await request('/api/products', {
      method:'POST', headers:adminHeaders,
      body:JSON.stringify({ sku,model:sku,specification:'1.52*30m',name:'Checkout Idempotency Test',category:'Window film',unit:'roll',cost:100,price:400,wholesale:325,minPrice:300,qty:0,reorder:1,location:'Test',portalVisible:true,portalPurchasable:true })
    });
    assert.equal(product.response.status, 200, JSON.stringify(product.body));
    const movement = await request('/api/movements', {
      method:'POST', headers:adminHeaders,
      body:JSON.stringify({ date:currentLosAngelesDate(),branchId:'las-vegas',sku,type:'in',qty:10,note:'checkout idempotency test' })
    });
    assert.equal(movement.response.status, 200, JSON.stringify(movement.body));
    const customerCreated = await request('/api/portal-customers', {
      method:'POST', headers:adminHeaders,
      body:JSON.stringify({ businessName:'Checkout Idempotency Customer',contactName:'Test Buyer',email:'checkout-idempotency@example.test',account:'checkout-idempotency',password:'TestPass123',priceTier:'wholesale',prices:{},status:'正常' })
    });
    assert.equal(customerCreated.response.status, 201, JSON.stringify(customerCreated.body));
    const customerLogin = await request('/api/customer/login', {
      method:'POST', headers:{ 'Content-Type':'application/json' },
      body:JSON.stringify({ login:'checkout-idempotency',password:'TestPass123' })
    });
    assert.equal(customerLogin.response.status, 200, JSON.stringify(customerLogin.body));
    const customerHeaders = { 'Content-Type':'application/json', Authorization:`Bearer ${customerLogin.body.token}` };
    const checkoutBody = JSON.stringify({ requestId:'stable-cart-request-001',items:[{ sku,qty:1 }],fulfillment:'pickup-las-vegas',notes:'double click test',locale:'en' });

    const [first,second] = await Promise.all([
      request('/api/customer/checkout-session',{ method:'POST',headers:customerHeaders,body:checkoutBody }),
      request('/api/customer/checkout-session',{ method:'POST',headers:customerHeaders,body:checkoutBody })
    ]);
    assert([200,201].includes(first.response.status), JSON.stringify(first.body));
    assert([200,201].includes(second.response.status), JSON.stringify(second.body));
    assert.equal(first.body.orderId, second.body.orderId, 'Concurrent double click must reuse one order');
    assert.equal(first.body.checkoutUrl, second.body.checkoutUrl, 'Concurrent double click must reuse one Stripe URL');
    assert.equal(stripePostCount, 1, 'Concurrent double click must create one Stripe Session');
    assert.match(stripeIdempotencyKey, /^quad-customer-checkout-[a-f0-9]{64}$/, 'Stripe request must carry a stable Idempotency-Key');

    const refreshedRetry = await request('/api/customer/checkout-session',{ method:'POST',headers:customerHeaders,body:checkoutBody });
    assert.equal(refreshedRetry.response.status, 200, JSON.stringify(refreshedRetry.body));
    assert.equal(refreshedRetry.body.orderId, first.body.orderId, 'A refreshed page must reuse the original order');
    assert.equal(refreshedRetry.body.checkoutUrl, first.body.checkoutUrl, 'A network retry must reuse the original payment URL');
    assert.equal(stripePostCount, 1, 'A completed retry must not call Stripe again');

    let db = JSON.parse(fs.readFileSync(path.join(dataDir,'db.json'),'utf8'));
    assert.equal(db.salesOrders.filter(order=>order.portalRequestId==='stable-cart-request-001').length,1,'Stable requestId must persist one order');
    assert.equal(db.inventoryReservations.filter(row=>row.orderId===first.body.orderId&&row.status==='pending_payment').length,1,'Stable requestId must persist one reservation');

    const confirmed = await request('/api/customer/checkout-session/confirm', {
      method:'POST', headers:customerHeaders, body:JSON.stringify({ sessionId:'cs_test_stable_checkout' })
    });
    assert.equal(confirmed.response.status, 200, JSON.stringify(confirmed.body));
    assert.equal(confirmed.body.paymentStatus, 'paid', 'Return reconciliation must confirm payment before a delayed webhook');

    const event = { id:'evt_delayed_checkout_webhook',type:'checkout.session.completed',livemode:false,data:{ object:{ ...stripeSession,payment_status:'paid',amount_total:32500,currency:'usd',payment_intent:'pi_test_stable_checkout' } } };
    const rawEvent = JSON.stringify(event);
    const timestamp = Math.floor(Date.now()/1000);
    const signature = crypto.createHmac('sha256',webhookSecret).update(`${timestamp}.${rawEvent}`).digest('hex');
    const webhook = await request('/api/stripe/customer-order/webhook', {
      method:'POST', headers:{ 'Content-Type':'application/json','Stripe-Signature':`t=${timestamp},v1=${signature}` }, body:rawEvent
    });
    assert.equal(webhook.response.status,200,JSON.stringify(webhook.body));
    db = JSON.parse(fs.readFileSync(path.join(dataDir,'db.json'),'utf8'));
    const paidOrder = db.salesOrders.find(order=>order.id===first.body.orderId);
    assert.equal(paidOrder.paymentStatus,'paid');
    assert.equal(paidOrder.paid,325);
    assert.equal(paidOrder.paymentTransactions.length,1,'Delayed webhook after return reconciliation must not double-record payment');
    assert.equal(db.inventoryReservations.filter(row=>row.orderId===paidOrder.id&&row.status==='paid').length,1,'Paid order must retain one auditable paid reservation');

    testStripeTimeoutRetry = true;
    const retryCheckoutBody = JSON.stringify({ requestId:'stable-cart-request-timeout-retry',items:[{ sku,qty:1 }],fulfillment:'pickup-las-vegas',notes:'Stripe timeout retry test',locale:'en' });
    const stripeRetry = await request('/api/customer/checkout-session',{ method:'POST',headers:customerHeaders,body:retryCheckoutBody });
    assert.equal(stripeRetry.response.status,201,JSON.stringify(stripeRetry.body));
    assert.equal(timeoutRetryRequests,2,'A timed-out Stripe request must retry once');
    assert.equal(stripeIdempotencyKeys.at(-1),stripeIdempotencyKeys.at(-2),'The Stripe retry must reuse the exact Idempotency-Key');

    testStripeTimeoutRetry = false;
    testStaleCustomerRecovery = true;
    db = JSON.parse(fs.readFileSync(path.join(dataDir,'db.json'),'utf8'));
    const checkoutCustomer = db.portalCustomers.find(row=>row.account==='checkout-idempotency');
    checkoutCustomer.stripeCustomerId = 'cus_stale_checkout';
    fs.writeFileSync(path.join(dataDir,'db.json'),JSON.stringify(db,null,2));
    const staleCustomerCheckout = await request('/api/customer/checkout-session',{
      method:'POST',headers:customerHeaders,
      body:JSON.stringify({ requestId:'stable-cart-request-stale-customer',items:[{ sku,qty:1 }],fulfillment:'pickup-las-vegas',notes:'stale Stripe customer recovery',locale:'en' })
    });
    assert.equal(staleCustomerCheckout.response.status,201,JSON.stringify(staleCustomerCheckout.body));
    assert.equal(staleCustomerFailures,1,'A stale Stripe customer must be detected exactly once');
    assert.notEqual(stripeIdempotencyKeys.at(-1),stripeIdempotencyKeys.at(-2),'Fallback parameters must use a distinct stable Stripe Idempotency-Key');
    db = JSON.parse(fs.readFileSync(path.join(dataDir,'db.json'),'utf8'));
    assert.equal(db.portalCustomers.find(row=>row.account==='checkout-idempotency').stripeCustomerId,'cus_recovered_checkout','The recovered Stripe customer must replace the stale customer ID');
    testStaleCustomerRecovery = false;

    const productionCheckout = () => request('/api/customer/custom-printed-film/checkout-session', {
      method:'POST', headers:customerHeaders,
      body:JSON.stringify({modelCode:'TPUQD-YMXL2018',amount:1,meters:2,vehicleYear:'2026',vehicleMake:'Toyota',vehicleModel:'Camry'})
    });
    const [productionFirst, productionDoubleClick] = await Promise.all([productionCheckout(),productionCheckout()]);
    const production = [productionFirst,productionDoubleClick].find(result=>result.response.status===201);
    assert(production, JSON.stringify([productionFirst.body,productionDoubleClick.body]));
    assert.equal(production.body.total,1200);
    assert.equal(lastStripeFields['line_items[0][price_data][unit_amount]'],'120000');
    assert.equal(lastStripeFields['line_items[0][price_data][product_data][metadata][sku]'],'TPUQD-YMXL2018');
    const beforeProductionRetry=stripePostCount;
    const productionRetry=await productionCheckout();
    assert.equal(productionRetry.response.status,200);
    assert.equal(productionRetry.body.orderId,production.body.orderId);
    assert.equal(stripePostCount,beforeProductionRetry);
    db=JSON.parse(fs.readFileSync(path.join(dataDir,'db.json'),'utf8'));
    const productionOrders=db.salesOrders.filter(row=>row.customProductionModel==='TPUQD-YMXL2018');
    assert.equal(productionOrders.length,1);
    assert.equal(productionOrders[0].customPrintedFilmMeters,18);
    assert.equal(productionOrders[0].customPrintedFilmVehicle.model,'Camry');
    const productionHolds=db.inventoryReservations.filter(row=>row.orderId===production.body.orderId&&row.status==='pending_payment');
    assert.equal(productionHolds.length,1);
    assert.equal(productionHolds[0].branchId,'las-vegas');
    assert.equal(productionHolds[0].qty,1);
    assert.equal(db.products.find(row=>row.sku==='TPUQD-YMXL2018').qty,1);
    const bronzeReceipts=db.movements.filter(row=>row.sku==='TPUQD-YMXL2018');
    assert.equal(bronzeReceipts.length,1);
    assert.equal(bronzeReceipts[0].branchId,'las-vegas');
    assert.equal(bronzeReceipts[0].type,'in');
    assert.equal(bronzeReceipts[0].qty,1);

    const colorCatalog = await request('/api/customer/custom-colors');
    assert.equal(colorCatalog.response.status,200);
    assert.equal(colorCatalog.body.colors.length,2000);
    assert.equal(colorCatalog.body.colors[14],'554033');
    assert.deepEqual(colorCatalog.body.finishes.map(({id})=>id),['gloss','matte','silver-gloss','silver-matte','silver-satin']);
    assert(colorCatalog.body.finishes.every(finish=>!Object.hasOwn(finish,'price')));
    const priceUrl = '/api/customer/custom-color-price?finish=';
    assert.equal((await request(priceUrl+'gloss')).response.status,401);
    for (const [finish, price] of [['gloss',1000],['matte',1200],['silver-gloss',1200],['silver-matte',1200],['silver-satin',1200]]) {
      const quote = await request(priceUrl+finish,{headers:customerHeaders});
      assert.equal(quote.response.status,200);
      assert.deepEqual(quote.body,{price,currency:'USD'});
      assert.equal(quote.response.headers.get('cache-control'),'no-store');
    }
    const colorCheckout = (code, finish, requestId, headers=customerHeaders) => request('/api/customer/custom-printed-film/checkout-session', {
      method:'POST', headers,
      body:JSON.stringify({customColorCode:code,customColorFinish:finish,requestId,amount:1,meters:2})
    });
    assert.equal((await colorCheckout('QD-0015','matte','no-login',{'Content-Type':'application/json'})).response.status,401);
    assert.equal((await colorCheckout('QD-2001','matte','invalid-color')).response.status,400);
    const glossCheckout = await colorCheckout('QD-0015','gloss','custom-gloss-test');
    assert.equal(glossCheckout.response.status,201,JSON.stringify(glossCheckout.body));
    assert.equal(glossCheckout.body.total,1000);
    const swatchCheckout = await colorCheckout('QD-0015','matte','custom-swatch-test');
    assert.equal(swatchCheckout.response.status,201,JSON.stringify(swatchCheckout.body));
    assert.equal(swatchCheckout.body.total,1200);
    assert.equal(lastStripeFields['line_items[0][price_data][unit_amount]'],'120000');
    const beforeSwatchRetry = stripePostCount;
    const swatchRetry = await colorCheckout('QD-0015','matte','custom-swatch-test');
    assert.equal(swatchRetry.body.orderId, swatchCheckout.body.orderId);
    assert.equal(stripePostCount,beforeSwatchRetry);
    assert.equal((await colorCheckout('QD-0015','silver-gloss','custom-swatch-test')).response.status,409);
    const satinCheckout = await colorCheckout('QD-0233','silver-satin','custom-silver-satin-test');
    assert.equal(satinCheckout.response.status,201);
    assert.equal(satinCheckout.body.total,1200);
    assert.match(lastStripeFields['line_items[0][price_data][product_data][name]'], /QD-0233 Custom Silver Satin/);
    const silverMatteCheckout = await colorCheckout('QD-0015','silver-matte','custom-silver-matte-test');
    assert.equal(silverMatteCheckout.response.status,201,JSON.stringify(silverMatteCheckout.body));
    assert.equal(silverMatteCheckout.body.total,1200);
    assert.match(lastStripeFields['line_items[0][price_data][product_data][name]'], /QD-0015 Custom Silver Matte/);
    db = JSON.parse(fs.readFileSync(path.join(dataDir,'db.json'),'utf8'));
    const silverMatteOrder = db.salesOrders.find(row=>row.id===silverMatteCheckout.body.orderId);
    assert.deepEqual(silverMatteOrder.customWrapColor,{code:'QD-0015',hex:'554033',finish:'silver-matte',specification:'1.52 m × 18 m'});
    const swatchOrder = db.salesOrders.find(row=>row.id===swatchCheckout.body.orderId);
    assert.deepEqual(swatchOrder.customWrapColor,{code:'QD-0015',hex:'554033',finish:'matte',specification:'1.52 m × 18 m'});
    assert.equal(swatchOrder.customPrintedFilmMeters,18);
    assert.match(swatchOrder.orderNo,/^SO-\d{8}-HQ-/);
    assert.equal(db.inventoryReservations.filter(row=>row.orderId===swatchOrder.id).length,0);

    const artworkPath = '/api/roll-production/artwork';
    const body = JSON.stringify({code:'QD-0015', finish:'matte', mode:'full'});
    const productionRequest = (headers, suffix = '') => request(artworkPath + suffix, {method:'POST', headers, body});
    assert.equal((await productionRequest({})).response.status, 401);
    assert.equal((await productionRequest(customerHeaders)).response.status, 401);
    assert.equal((await productionRequest(adminHeaders, '?orderId=' + swatchOrder.id)).response.status, 404, 'Test orders stay out of the production queue');

    // Simulate a live paid custom order in the disposable test database.
    const satinOrder = db.salesOrders.find(row=>row.id===satinCheckout.body.orderId);
    assert.deepEqual(satinOrder.customWrapColor,{code:'QD-0233',hex:'28150C',finish:'silver-satin',specification:'1.52 m × 18 m'});
    Object.assign(satinOrder,{paymentEnvironment:'live',paymentStatus:'paid',status:'待生产'});
    silverMatteOrder.paymentEnvironment = 'live';
    silverMatteOrder.paymentStatus = 'paid';
    silverMatteOrder.status = '待生产';
    silverMatteOrder.items[0].qty = 2;
    fs.writeFileSync(path.join(dataDir,'db.json'), JSON.stringify(db));
    const orderQuery = '?orderId=' + silverMatteOrder.id;
    const staffEmail = 'wrap-staff@example.test';
    const password = 'TestWrap123!';
    const create = await request('/api/users', {
      method:'POST', headers:adminHeaders,
      body:JSON.stringify({name:'Wrap Staff', email:staffEmail, password, role:'installer', defaultBranchId:'las-vegas', permissions:{wrapProductionView:true}})
    });
    assert.equal(create.response.status, 200);
    const staffId = create.body.users.find(row => row.email === staffEmail).id;
    const staffLogin = await request('/api/login', {
      method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({email:staffEmail, password})
    });
    assert.equal(staffLogin.response.status, 200);
    const staffHeaders = {'Content-Type':'application/json', Authorization:'Bearer ' + staffLogin.body.token};
    const bootstrap = await request('/api/bootstrap', {headers:staffHeaders});
    assert.equal(bootstrap.body.data.salesOrders.length, 0);
    const projected = bootstrap.body.data.wrapProductionOrders.find(row => row.id === silverMatteOrder.id);
    assert(projected?.ready);
    assert.equal(projected.qty, 2);
    assert(!Object.hasOwn(projected, 'customerAddress'));
    assert.equal((await productionRequest(staffHeaders, orderQuery)).response.status, 403);
    const setPrint = async allowed => {
      const updated = await request('/api/users/' + staffId, {
        method:'PUT', headers:adminHeaders, body:JSON.stringify({permissions:{wrapProductionView:true,wrapProductionPrint:allowed}})
      });
      assert.equal(updated.response.status, 200);
    };
    await setPrint(true);
    const details = await request(artworkPath + orderQuery, {headers:staffHeaders});
    assert.equal(details.body.order.code, 'QD-0015');
    assert.equal(projected.finish, 'silver-matte');
    assert.equal(details.body.order.finish, 'silver-matte');
    const pdf = await fetch('http://127.0.0.1:' + appPort + artworkPath + orderQuery, {
      method:'POST', headers:staffHeaders, body:JSON.stringify({code:'QD-0100',finish:'gloss',mode:'full'})
    });
    assert.equal(pdf.status, 200);
    assert.equal(pdf.headers.get('content-type'), 'application/pdf');
    const content = await pdf.text();
    assert.match(content, /\/MediaBox \[0 0 1070\.0787402 12755\.9055118\] \/UserUnit 4/);
    assert.doesNotMatch(content, /\/Subtype \/Image/);
    assert.match(content, /0\.33333333 0\.25098039 0\.20000000 scn/, 'PDF uses the real order color instead of request data');
    const satinPath = artworkPath + '?orderId=' + satinOrder.id;
    assert.equal((await request(satinPath,{headers:staffHeaders})).body.order.finish,'silver-satin');
    const satinPdf = await fetch('http://127.0.0.1:' + appPort + satinPath, {
      method:'POST', headers:staffHeaders, body:JSON.stringify({code:'QD-0326',finish:'matte',mode:'test'})
    });
    assert.equal(satinPdf.status,200);
    assert((await satinPdf.text()).includes('0.15686275 0.08235294 0.04705882 scn'));
    await setPrint(false);
    assert.equal((await productionRequest(staffHeaders, orderQuery)).response.status, 403, 'Revocation applies to an already signed-in session');

    const orderingSource = fs.readFileSync(path.join(root,'public/customer-ordering.js'),'utf8');
    const customerSource = fs.readFileSync(path.join(root,'public/customer.js'),'utf8');
    const serverSource = fs.readFileSync(path.join(root,'server.js'),'utf8');
    assert(orderingSource.indexOf('dealerCheckoutSubmitting=true') < orderingSource.indexOf("await api('/api/customer/checkout-session'"), 'Checkout UI must lock before its first asynchronous operation');
    assert(!orderingSource.includes("field.addEventListener('change',()=>{clearTimeout(checkoutAddressSaveTimer)"), 'Address fields must not trigger repeated full-database writes while the customer is typing');
    assert(orderingSource.includes('timeoutMs:60000'), 'Stripe checkout creation needs a mobile-safe timeout without changing ordinary request limits');
    assert(serverSource.includes("customer.deliveryProfile = {"), 'Delivery profile must be saved with the checkout order write');
    assert(serverSource.includes("process.env.STRIPE_API_TIMEOUT_MS || 12000"), 'Stripe Session creation must have a bounded server-side timeout');
    assert(serverSource.includes("error?.stripeCode === 'resource_missing'") && serverSource.includes("error?.stripeParam === 'customer'"), 'A stale Stripe customer must retry without the invalid customer ID');
    assert(customerSource.includes("[502,503,504].includes(res.status)&&!body.code"), 'Handled Stripe errors must not masquerade as a global server outage');
    assert(customerSource.includes("if(!pending){await sync({preserveScreen:true});if(state)openCustomerArea('orders');return}"), 'A logged-in mobile reload must restore My Orders instead of the public homepage');
    assert(orderingSource.includes('Saving delivery information') && orderingSource.includes('Verifying price and inventory') && orderingSource.includes('Creating secure Stripe payment') && orderingSource.includes('Redirecting to Stripe'), 'Checkout UI must expose all four progress steps');
    assert(customerSource.includes("'/api/customer/checkout-session/confirm'"), 'Stripe return page must actively reconcile the Session ID');
    assert(customerSource.includes('for(let attempt=0;attempt<10;attempt+=1)'), 'Stripe return page must poll briefly for delayed confirmation');

    console.log('Customer checkout idempotency tests passed: pre-async UI lock, four progress steps, concurrent double click, retry/refresh reuse, stable Stripe key, return reconciliation, and delayed webhook safety.');
  } finally {
    app.kill('SIGTERM');
    if (app.exitCode === null) await new Promise(resolve=>app.once('exit',resolve));
    await new Promise(resolve=>stripe.close(resolve));
    fs.rmSync(dataDir,{ recursive:true,force:true });
  }
}

run().catch(error=>{ console.error(error.stack||error);process.exitCode=1; });
