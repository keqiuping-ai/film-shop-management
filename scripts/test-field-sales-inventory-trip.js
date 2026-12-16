const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'quad-field-sales-test-'));
const PORT = 46000 + Math.floor(Math.random() * 1000);
const BASE_URL = `http://127.0.0.1:${PORT}`;
const AI_PORT = PORT + 1000;
let server = null;
let fakeAiServer = null;

function startFakeAiServer() {
  return new Promise((resolve, reject) => {
    fakeAiServer = http.createServer((req, res) => {
      if (req.method !== 'POST' || req.url !== '/chat/completions') {
        res.writeHead(404, { 'Content-Type':'application/json' });
        res.end(JSON.stringify({ error:{ message:'not found' } }));
        return;
      }
      let raw = '';
      req.on('data', chunk => { raw += chunk; });
      req.on('end', () => {
        const requestBody = JSON.parse(raw || '{}');
        const prompt = JSON.stringify(requestBody.messages || []);
        assert(prompt.includes('所有整理结果必须使用简体中文'));
        const content = JSON.stringify({
          summaryZh:'业务员与客户讨论了隔热膜产品。',
          customerNeedsZh:'客户正在比较适合门店的产品。',
          concernsZh:'部分原始转写不清，具体异议无法确认。',
          commitmentsZh:'没有识别到可确认的承诺。',
          nextStepsZh:'确认产品型号后再次跟进。',
          salespersonAssessmentZh:'能够维持对话，但受转写质量影响，评价置信度较低。',
          communicationScore:63,
          transcriptQualityZh:'较差，存在大量错词和重复。'
        });
        res.writeHead(200, { 'Content-Type':'application/json' });
        res.end(JSON.stringify({ choices:[{ message:{ content } }] }));
      });
    });
    fakeAiServer.once('error', reject);
    fakeAiServer.listen(AI_PORT, '127.0.0.1', resolve);
  });
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function startServer() {
  return new Promise((resolve, reject) => {
    server = spawn(process.execPath, ['server.js'], {
      cwd: ROOT,
      env: {
        ...process.env,
        DATA_DIR,
        PORT: String(PORT),
        HOST: '127.0.0.1',
        ENABLE_CLOUD_DAILY_BACKUPS: 'false',
        OPENAI_API_KEY: 'isolated-test-key',
        OPENAI_API_BASE_URL: `http://127.0.0.1:${AI_PORT}`,
        OPENAI_CUSTOMER_REPLY_MODEL: 'gpt-5-mini'
      },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    let output = '';
    const timeout = setTimeout(() => reject(new Error(`Server startup timed out:\n${output}`)), 15000);
    const onData = chunk => {
      output += chunk.toString();
      if (output.includes('Film shop cloud app running:')) {
        clearTimeout(timeout);
        resolve();
      }
    };
    server.stdout.on('data', onData);
    server.stderr.on('data', onData);
    server.once('exit', code => {
      clearTimeout(timeout);
      if (code && !output.includes('Film shop cloud app running:')) reject(new Error(`Server exited ${code}:\n${output}`));
    });
  });
}

function stopServer() {
  if (!server || server.exitCode !== null) return Promise.resolve();
  return new Promise(resolve => {
    const child = server;
    const forceTimer = setTimeout(() => {
      if (child.exitCode === null) child.kill('SIGKILL');
    }, 2000);
    forceTimer.unref();
    child.once('exit', () => {
      clearTimeout(forceTimer);
      resolve();
    });
    child.kill('SIGTERM');
  });
}

async function request(pathname, { token = '', method = 'GET', body } = {}) {
  const response = await fetch(`${BASE_URL}${pathname}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const payload = await response.json();
  return { status: response.status, body: payload };
}

async function login(email) {
  const result = await request('/api/login', { method:'POST', body:{ email, password:'test-password' } });
  assert.equal(result.status, 200, `login failed for ${email}`);
  return result.body.token;
}

function testUser(id, email, permissions) {
  return {
    id, name:id, email, role:'sales', passwordHash:hashPassword('test-password'), active:true,
    defaultBranchId:'', branchIds:[], permissions
  };
}

async function seedIsolatedFixture() {
  await startFakeAiServer();
  await startServer();
  await stopServer();
  const dbPath = path.join(DATA_DIR, 'db.json');
  const db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
  db.products = [
    { id:'product-qd15', sku:'QD15-BLK-15218', model:'QD15', specification:'60in x 100ft Black', name:'QD15 Ceramic Window Film', unit:'roll', wholesale:320, qty:17 },
    { id:'product-qd35', sku:'QD35-SLV-6020', model:'QD35 Silver', specification:'60in x 20ft', name:'Silver Sample Film', unit:'roll', wholesale:180, qty:4 }
  ];
  db.movements = [
    { id:'mv-lv-qd15', sku:'QD15-BLK-15218', branchId:'las-vegas', type:'in', qty:10 },
    { id:'mv-la-qd15', sku:'QD15-BLK-15218', branchId:'los-angeles', type:'in', qty:7 },
    { id:'mv-lv-qd35', sku:'QD35-SLV-6020', branchId:'las-vegas', type:'in', qty:4 }
  ];
  db.workshopMovements = [];
  db.branchTransfers = [];
  db.salesOrders = [{ id:'reserved-order', status:'待出库' }];
  db.inventoryReservations = [
    { id:'reserve-lv', orderId:'reserved-order', sku:'QD15-BLK-15218', branchId:'las-vegas', qty:3, status:'paid' },
    { id:'expired-la', orderId:'expired-order', sku:'QD15-BLK-15218', branchId:'los-angeles', qty:2, status:'pending_payment', expiresAt:'2020-01-01T00:00:00.000Z' }
  ];
  db.portalPriceTiers = [
    { id:'standard', name:'批发价', prices:{ 'QD15-BLK-15218':300 } },
    { id:'first-order', name:'首次进货价', prices:{} },
    { id:'bronze', name:'铜牌经销商价', prices:{} },
    { id:'silver', name:'银牌经销商价', prices:{} },
    { id:'gold', name:'金牌经销商价', prices:{ 'QD15-BLK-15218':250 } },
    { id:'strategic', name:'超级战略合作伙伴价', prices:{} }
  ];
  db.users.push(
    testUser('sales-none', 'none@test.local', {}),
    testUser('sales-inventory', 'inventory@test.local', { fieldSalesInventoryView:true }),
    testUser('sales-prices', 'prices@test.local', { fieldSalesPriceSilver:true, fieldSalesPriceGold:true }),
    testUser('sales-orders', 'orders@test.local', { fieldSalesView:true, fieldSalesEdit:true, fieldSalesInventoryView:true, fieldSalesPriceWholesale:true }),
    testUser('sales-a', 'sales-a@test.local', { fieldSalesView:true, fieldSalesEdit:true }),
    testUser('sales-b', 'sales-b@test.local', { fieldSalesView:true, fieldSalesEdit:true }),
    testUser('sales-manager', 'sales-manager@test.local', { fieldSalesView:true, fieldSalesEdit:true, fieldSalesManage:true })
  );
  db.salesAccounts = [
    { id:'old-account', businessName:'Old Hotel', address:'100 Old St', lat:36.1, lng:-115.2, assignedUserId:'sales-prices', stage:'前往中' },
    { id:'new-account', businessName:'New Film Shop', address:'200 New St', lat:36.11, lng:-115.21, assignedUserId:'sales-prices', stage:'待拜访' },
    { id:'second-account', businessName:'Second Film Shop', address:'300 Second St', lat:36.12, lng:-115.22, assignedUserId:'sales-prices', stage:'待拜访' },
    { id:'third-account', businessName:'Third Film Shop', address:'400 Third St', lat:36.13, lng:-115.23, assignedUserId:'sales-prices', stage:'待拜访' },
    { id:'simple-account', businessName:'Simple Visit Shop', address:'500 Simple St', city:'Los Angeles', lat:34.05, lng:-118.25, assignedUserId:'sales-prices', stage:'待拜访' },
    { id:'order-account', businessName:'Order Test Shop', address:'300 Order St', assignedUserId:'sales-orders', stage:'待拜访' },
    { id:'inventory-account', businessName:'Inventory Test Shop', address:'400 Inventory St', assignedUserId:'sales-inventory', stage:'待拜访' },
    { id:'account-a', businessName:'Sales A Customer', address:'500 A St', assignedUserId:'sales-a', assignedUserName:'sales-a', createdByUserId:'sales-b', stage:'待拜访' },
    { id:'account-b', businessName:'Sales B Customer', address:'600 B St', assignedUserId:'sales-b', assignedUserName:'sales-b', createdByUserId:'sales-a', stage:'待拜访' },
    { id:'shared-lead', businessName:'Shared Customer Until Sale', address:'650 Shared St', assignedUserId:'', assignedUserName:'', leadPool:true, stage:'待拜访' },
    { id:'legacy-unassigned', businessName:'Needs Manager Assignment', address:'700 Unassigned St', createdByUserId:'sales-a', stage:'待拜访' }
  ];
  db.salesTrips = [{
    id:'old-trip', accountId:'old-account', businessName:'Old Hotel', userId:'sales-prices', userName:'sales-prices',
    status:'前往中', routeStatus:'前往中', departedAt:'2026-09-08T12:00:00.000Z', branchId:'',
    destination:{ lat:36.1, lng:-115.2, address:'100 Old St' }, estimatedDistanceMeters:1609, estimatedMinutes:8
  }];
  db.salesVisitPlans = [
    { id:'old-plan', accountId:'old-account', businessName:'Old Hotel', userId:'sales-prices', status:'前往中', tripId:'old-trip', date:'2026-09-08' },
    { id:'new-plan', accountId:'new-account', businessName:'New Film Shop', userId:'sales-prices', status:'待出发', date:'2026-09-08' },
    { id:'second-plan', accountId:'second-account', businessName:'Second Film Shop', userId:'sales-prices', status:'待出发', date:'2026-09-08' },
    { id:'third-plan', accountId:'third-account', businessName:'Third Film Shop', userId:'sales-prices', status:'待出发', date:'2026-09-08' },
    { id:'plan-a', accountId:'account-a', businessName:'Sales A Customer', userId:'sales-b', assignedUserId:'sales-a', status:'待出发', date:'2026-09-09' },
    { id:'plan-b', accountId:'account-b', businessName:'Sales B Customer', userId:'sales-a', assignedUserId:'sales-b', status:'待出发', date:'2026-09-09' }
  ];
  db.salesVisits = [
    { id:'visit-a', accountId:'account-a', businessName:'Sales A Customer', userId:'sales-a', status:'已完成', createdAt:'2026-09-09T18:00:00.000Z' },
    { id:'visit-b', accountId:'account-b', businessName:'Sales B Customer', userId:'sales-b', status:'已完成', createdAt:'2026-09-09T19:00:00.000Z' }
  ];
  db.salesFollowUps = [
    { id:'follow-a', accountId:'account-a', businessName:'Sales A Customer', userId:'sales-b', assignedUserId:'sales-a', status:'待完成', dueAt:'2026-09-10T17:00:00.000Z' },
    { id:'follow-b', accountId:'account-b', businessName:'Sales B Customer', userId:'sales-a', assignedUserId:'sales-b', status:'待完成', dueAt:'2026-09-10T17:00:00.000Z' }
  ];
  fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));
  await startServer();
}

async function run() {
  await seedIsolatedFixture();
  const uiHoldMs = Math.max(0, Number(process.env.UI_TEST_HOLD_MS || 0));
  if (uiHoldMs) {
    console.log(`UI fixture ready at ${BASE_URL}/mobile.html for ${uiHoldMs}ms.`);
    await new Promise(resolve => setTimeout(resolve, uiHoldMs));
    return;
  }
  const noPermissionToken = await login('none@test.local');
  const inventoryToken = await login('inventory@test.local');
  const pricesToken = await login('prices@test.local');
  const ordersToken = await login('orders@test.local');
  const salesAToken = await login('sales-a@test.local');
  const salesBToken = await login('sales-b@test.local');
  const managerToken = await login('sales-manager@test.local');

  // Customer ownership is exclusive: the assigned salesperson can see the
  // customer and related work; the creator cannot retain access after a
  // reassignment. Managers retain the categorized all-salesperson view.
  const salesABootstrap = await request('/api/mobile/bootstrap', { token:salesAToken });
  assert.equal(salesABootstrap.status, 200);
  assert.deepEqual(salesABootstrap.body.fieldSales.accounts.map(item => item.id), ['account-a','shared-lead']);
  assert.deepEqual(salesABootstrap.body.fieldSales.visitPlans.map(item => item.id), ['plan-a']);
  assert.deepEqual(salesABootstrap.body.fieldSales.visits.map(item => item.id), ['visit-a']);
  assert.deepEqual(salesABootstrap.body.fieldSales.followUps.map(item => item.id), ['follow-a']);

  const salesBBootstrap = await request('/api/mobile/bootstrap', { token:salesBToken });
  assert.equal(salesBBootstrap.status, 200);
  assert.deepEqual(salesBBootstrap.body.fieldSales.accounts.map(item => item.id), ['account-b','shared-lead']);
  assert.deepEqual(salesBBootstrap.body.fieldSales.visitPlans.map(item => item.id), ['plan-b']);
  assert.deepEqual(salesBBootstrap.body.fieldSales.visits.map(item => item.id), ['visit-b']);
  assert.deepEqual(salesBBootstrap.body.fieldSales.followUps.map(item => item.id), ['follow-b']);

  const managerBootstrap = await request('/api/mobile/bootstrap', { token:managerToken });
  assert.equal(managerBootstrap.status, 200);
  assert.equal(managerBootstrap.body.fieldSales.canManage, true);
  assert(managerBootstrap.body.fieldSales.accounts.some(item => item.id === 'account-a'));
  assert(managerBootstrap.body.fieldSales.accounts.some(item => item.id === 'account-b'));
  assert(managerBootstrap.body.fieldSales.accounts.some(item => item.id === 'legacy-unassigned'));

  // A salesperson-created customer is immediately assigned to its creator.
  // It must appear for that salesperson and managers, but never for another
  // salesperson. This is the data contract used by the mobile “My Added
  // Customers” view.
  const createdBySalesA = await request('/api/field-sales/accounts', {
    token:salesAToken,
    method:'POST',
    body:{ businessName:'Sales A Private Lead', address:'800 Private Lead St, Los Angeles, CA', city:'Los Angeles' }
  });
  assert.equal(createdBySalesA.status, 201);
  const privateLead = createdBySalesA.body.fieldSales.accounts.find(item => item.businessName === 'Sales A Private Lead');
  assert(privateLead);
  assert.equal(privateLead.createdByUserId, 'sales-a');
  assert.equal(privateLead.assignedUserId, 'sales-a');
  assert.equal(privateLead.leadPool, false);

  const salesBAfterPrivateCreate = await request('/api/mobile/bootstrap', { token:salesBToken });
  assert(!salesBAfterPrivateCreate.body.fieldSales.accounts.some(item => item.id === privateLead.id));
  const managerAfterPrivateCreate = await request('/api/mobile/bootstrap', { token:managerToken });
  assert(managerAfterPrivateCreate.body.fieldSales.accounts.some(item => item.id === privateLead.id));

  // A shared prospect stays in the public pool while a visit is only in
  // progress. When the visit is closed as a sale, the backend moves the
  // customer into the winning salesperson's private customer list.
  const sharedVisit = await request('/api/field-sales/visits/start', {
    token:salesAToken,
    method:'POST',
    body:{ accountId:'shared-lead', locationConsent:true, lat:34.05, lng:-118.25, accuracy:5, photoUrl:'/customer-media/shared-sale.jpg' }
  });
  assert.equal(sharedVisit.status, 201);
  const salesBDuringSharedVisit = await request('/api/mobile/bootstrap', { token:salesBToken });
  assert(salesBDuringSharedVisit.body.fieldSales.accounts.some(item => item.id === 'shared-lead'));
  const blockedDuplicateVisit = await request('/api/field-sales/visits/start', {
    token:salesBToken,
    method:'POST',
    body:{ accountId:'shared-lead', locationConsent:true, lat:34.05, lng:-118.25, accuracy:5, photoUrl:'/customer-media/duplicate.jpg' }
  });
  assert.equal(blockedDuplicateVisit.status, 409);
  assert.equal(blockedDuplicateVisit.body.code, 'CUSTOMER_VISIT_IN_PROGRESS');

  const closedWonSharedVisit = await request(`/api/field-sales/visits/${sharedVisit.body.visit.id}/complete`, {
    token:salesAToken,
    method:'PUT',
    body:{ reportText:'Customer purchased the first order.', outcome:'已成交', soldItems:[{ product:'QD15', quantity:1, unitPrice:320 }] }
  });
  assert.equal(closedWonSharedVisit.status, 200);
  const privateWonAccount = closedWonSharedVisit.body.fieldSales.accounts.find(item => item.id === 'shared-lead');
  assert.equal(privateWonAccount.assignedUserId, 'sales-a');
  assert.equal(privateWonAccount.leadPool, false);
  assert.equal(privateWonAccount.stage, '已成交');
  assert.equal(privateWonAccount.privateCustomer, true);
  assert.equal(privateWonAccount.ownershipSource, 'closed-won');
  const salesBAfterSale = await request('/api/mobile/bootstrap', { token:salesBToken });
  assert(!salesBAfterSale.body.fieldSales.accounts.some(item => item.id === 'shared-lead'));
  const managerAfterSale = await request('/api/mobile/bootstrap', { token:managerToken });
  assert.equal(managerAfterSale.body.fieldSales.accounts.find(item => item.id === 'shared-lead').assignedUserId, 'sales-a');

  const chineseMeetingSummary = await request('/api/field-sales/organize-visit', {
    token:salesAToken,
    method:'POST',
    body:{
      planId:'plan-a',
      transcript:'The customer is comparing PPF materials and asked about the next step.',
      customerName:'untrusted client value',
      objective:'Discuss PPF'
    }
  });
  assert.equal(chineseMeetingSummary.status, 200);
  assert(chineseMeetingSummary.body.organizedChinese.includes('沟通概况：'));
  assert(chineseMeetingSummary.body.organizedChinese.includes('沟通评分：63/100'));
  assert(chineseMeetingSummary.body.organizedChinese.includes('转写质量：较差'));
  assert(!chineseMeetingSummary.body.organizedChinese.includes('The customer is comparing'));
  assert.equal(chineseMeetingSummary.body.correctedTranscript, 'The customer is comparing PPF materials and asked about the next step.');

  const crossEmployeeSummary = await request('/api/field-sales/organize-visit', {
    token:salesBToken,
    method:'POST',
    body:{ planId:'plan-a', transcript:'Must not analyze another salesperson customer.' }
  });
  assert.equal(crossEmployeeSummary.status, 404);

  const crossAccountUpdate = await request('/api/field-sales/accounts/account-b', {
    token:salesAToken, method:'PUT', body:{ note:'must not be written' }
  });
  assert.equal(crossAccountUpdate.status, 404);

  const crossPlanUpload = await request('/api/field-sales/attachments?objectId=plan-b', {
    token:salesAToken, method:'POST',
    body:{ objectId:'plan-b', fileName:'forbidden.jpg', contentType:'image/jpeg', contentBase64:Buffer.from('forbidden').toString('base64') }
  });
  assert.equal(crossPlanUpload.status, 403);

  const crossTripStart = await request('/api/field-sales/trips/start', {
    token:salesAToken, method:'POST',
    body:{ accountId:'account-b', locationConsent:true, lat:36.2, lng:-115.2, accuracy:6 }
  });
  assert.equal(crossTripStart.status, 404);

  const crossVisitStart = await request('/api/field-sales/visits/start', {
    token:salesAToken, method:'POST',
    body:{ accountId:'account-b', locationConsent:true, lat:36.2, lng:-115.2, accuracy:6, photoUrl:'/customer-media/forbidden.jpg' }
  });
  assert.equal(crossVisitStart.status, 404);

  const forcedCrossAssignment = await request('/api/field-sales/follow-ups', {
    token:salesAToken, method:'POST',
    body:{ accountId:'account-a', assignedUserId:'sales-b', dueAt:'2026-09-11T17:00:00.000Z', reason:'Own follow-up only' }
  });
  assert.equal(forcedCrossAssignment.status, 201);
  const savedOwnFollowUp = forcedCrossAssignment.body.fieldSales.followUps.find(item => item.reason === 'Own follow-up only');
  assert.equal(savedOwnFollowUp.assignedUserId, 'sales-a');

  const denied = await request('/api/field-sales/inventory-pricing?q=QD15', { token:noPermissionToken });
  assert.equal(denied.status, 403);
  assert.equal(denied.body.code, 'FIELD_SALES_INVENTORY_PRICING_FORBIDDEN');
  const noPermissionBootstrap = await request('/api/mobile/bootstrap', { token:noPermissionToken });
  assert.deepEqual(Object.keys(noPermissionBootstrap.body.fieldSales.products[0]).sort(), ['id','model','name','sku','specification','unit']);

  for (const query of ['QD15-BLK', 'QD15', 'Ceramic Window']) {
    const found = await request(`/api/field-sales/inventory-pricing?q=${encodeURIComponent(query)}`, { token:inventoryToken });
    assert.equal(found.status, 200);
    assert.equal(found.body.products[0].sku, 'QD15-BLK-15218');
    assert.deepEqual(found.body.products[0].inventory, { 'las-vegas':7, 'los-angeles':7 });
    assert.equal('prices' in found.body.products[0], false);
  }

  const priced = await request('/api/field-sales/inventory-pricing?q=QD15', { token:pricesToken });
  assert.equal(priced.status, 200);
  assert.equal('inventory' in priced.body.products[0], false);
  assert.deepEqual(priced.body.products[0].prices, { silver:300, gold:250 });
  const wholesaleFallback = await request('/api/field-sales/inventory-pricing?q=QD35', { token:pricesToken });
  assert.deepEqual(wholesaleFallback.body.products[0].prices, { silver:180, gold:180 });

  const catalog = await request('/api/field-sales/inventory-pricing?q=', { token:ordersToken });
  assert.equal(catalog.status, 200);
  assert.equal(catalog.body.products.length, 2);
  assert.equal(catalog.body.products[0].category, '');
  assert.deepEqual(catalog.body.products[0].prices, { standard:300 });

  const wholesaleOrder = await request('/api/field-sales/orders', {
    token:ordersToken, method:'POST',
    body:{ accountId:'order-account', items:[{ sku:'QD15-BLK-15218', quantity:2, unitPrice:999, discount:10, pricingMode:'wholesale' }], amountPaid:100 }
  });
  assert.equal(wholesaleOrder.status, 201);
  const savedWholesaleOrder = wholesaleOrder.body.fieldSales.fieldOrders.find(item => item.accountId === 'order-account');
  assert.equal(savedWholesaleOrder.items[0].unitPrice, 300);
  assert.equal(savedWholesaleOrder.items[0].pricingMode, 'wholesale');
  assert.equal(savedWholesaleOrder.total, 590);
  assert.equal(savedWholesaleOrder.amountDue, 490);

  const specialOrder = await request('/api/field-sales/orders', {
    token:ordersToken, method:'POST',
    body:{ accountId:'order-account', items:[{ sku:'QD35-SLV-6020', quantity:2, unitPrice:155, pricingMode:'special' }] }
  });
  assert.equal(specialOrder.status, 201);
  const savedSpecialOrder = specialOrder.body.fieldSales.fieldOrders.find(item => item.items?.[0]?.sku === 'QD35-SLV-6020');
  assert.equal(savedSpecialOrder.items[0].unitPrice, 155);
  assert.equal(savedSpecialOrder.items[0].pricingMode, 'special');
  assert.equal(savedSpecialOrder.total, 310);

  const deniedWholesaleOrder = await request('/api/field-sales/orders', {
    token:inventoryToken, method:'POST',
    body:{ accountId:'inventory-account', items:[{ sku:'QD15-BLK-15218', quantity:1, unitPrice:1, pricingMode:'wholesale' }] }
  });
  assert.equal(deniedWholesaleOrder.status, 403);
  assert.equal(deniedWholesaleOrder.body.code, 'FIELD_SALES_WHOLESALE_PRICE_FORBIDDEN');

  const conflict = await request('/api/field-sales/trips/start', { token:pricesToken, method:'POST', body:{ accountId:'new-account', locationConsent:true, lat:36.11, lng:-115.21, accuracy:5 } });
  assert.equal(conflict.status, 409);
  assert.equal(conflict.body.code, 'ACTIVE_TRIP_EXISTS');
  assert.equal(conflict.body.activeTrip.id, 'old-trip');

  const missingReason = await request('/api/field-sales/trips/old-trip/cancel', { token:pricesToken, method:'PUT', body:{ reason:'' } });
  assert.equal(missingReason.status, 400);
  assert.equal(missingReason.body.code, 'ACTIVE_TRIP_CANCEL_REASON_REQUIRED');
  const cancelled = await request('/api/field-sales/trips/old-trip/cancel', { token:pricesToken, method:'PUT', body:{ reason:'Old route is no longer valid' } });
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.body.fieldSales.trips.find(item => item.id === 'old-trip').status, '已取消');
  assert.equal(cancelled.body.fieldSales.visitPlans.find(item => item.id === 'old-plan').status, '待出发');
  assert.equal(cancelled.body.fieldSales.accounts.find(item => item.id === 'old-account').stage, '待拜访');

  // The new simple workflow starts directly from a regional customer card.
  // It must not require a plan or a separate departure action.
  const directVisit = await request('/api/field-sales/visits/start', {
    token:pricesToken, method:'POST',
    body:{ accountId:'simple-account', locationConsent:true, lat:34.05, lng:-118.25, accuracy:5, photoUrl:'/customer-media/simple.jpg', captureMode:'live-camera', capturedAt:new Date().toISOString(), contactMet:'Alex', contactMetDetails:'Store owner and purchasing decision maker' }
  });
  assert.equal(directVisit.status, 201);
  assert.equal(directVisit.body.visit.status, '进行中');
  assert.equal(directVisit.body.visit.checkIn.captureMode, 'live-camera');
  assert.ok(Date.now() - new Date(directVisit.body.visit.checkIn.capturedAt).getTime() < 60000);
  assert.equal(directVisit.body.visit.contactMetDetails, 'Store owner and purchasing decision maker');
  assert.equal(directVisit.body.fieldSales.trips.find(item => item.accountId === 'simple-account').simplifiedDirectCheckIn, true);
  const directComplete = await request(`/api/field-sales/visits/${directVisit.body.visit.id}/complete`, {
    token:pricesToken, method:'PUT',
    body:{
      reportText:'Discussed tint film and agreed on a first order.',
      nextAction:'Call customer next Tuesday.',
      contactMet:'Alex Chen',
      soldItems:[{ product:'QD15-BLK-15218', quantity:2, unitPrice:320 }]
    }
  });
  assert.equal(directComplete.status, 200);
  const savedDirectVisit = directComplete.body.fieldSales.visits.find(item => item.id === directVisit.body.visit.id);
  assert.equal(savedDirectVisit.contactMet, 'Alex Chen');
  assert.deepEqual(savedDirectVisit.soldItems, [{ product:'QD15-BLK-15218', quantity:2, unitPrice:320, total:640 }]);

  const editedCustomer = await request('/api/field-sales/accounts/simple-account', {
    token:managerToken, method:'PUT',
    body:{ assignedUserId:'sales-prices', businessName:'Simple Visit Shop', address:'500 Simple St', city:'Los Angeles', customerType:'Tint shop', lastContactMet:'Alex Chen', lastContactDetails:'Owner and final decision maker', currentProducts:'Window film and ceramic coating', interestedProducts:['汽车隔热膜','PPF 隐形车衣'], interestedProductsNote:'Interested in QD15 samples', discussionSummary:'Compared wholesale pricing.', nextAction:'Send sample quote.', cadenceDays:10 }
  });
  assert.equal(editedCustomer.status, 200);
  const savedCustomer = editedCustomer.body.fieldSales.accounts.find(item => item.id === 'simple-account');
  assert.equal(savedCustomer.assignedUserId, 'sales-prices');
  assert.deepEqual(savedCustomer.interestedProducts, ['汽车隔热膜','PPF 隐形车衣']);
  assert.equal(savedCustomer.currentProducts, 'Window film and ceramic coating');
  const keyLead = await request('/api/field-sales/accounts', {
    token:managerToken, method:'POST',
    body:{ businessName:'Priority Glass', address:'Las Vegas, NV', lat:36.1, lng:-115.2,
      customerType:'建筑膜客户', keyAccount:true, nextAction:'Check mail', nextVisitAt:'2026-12-18T18:00:00.000Z' }
  });
  assert.equal(keyLead.status, 201);
  const lead = keyLead.body.fieldSales.accounts.find(row => row.businessName === 'Priority Glass');
  assert.equal(lead.keyAccount, true);
  const changed = await request('/api/field-sales/accounts/' + lead.id, {
    token:managerToken, method:'PUT', body:{note:'Mail history'}
  });
  const reopened = changed.body.fieldSales.accounts.find(row => row.id === lead.id);
  assert.equal(reopened.keyAccount, true);
  assert.equal(reopened.customerType, '建筑膜客户');
  assert.equal(reopened.nextAction, 'Check mail');
  assert.equal(reopened.nextVisitAt, '2026-12-18T18:00:00.000Z');

  const editedVisit = await request(`/api/field-sales/visits/${directVisit.body.visit.id}`, {
    token:pricesToken, method:'PUT',
    body:{ contactMet:'Alex Chen', contactMetDetails:'Owner, purchasing decision maker', reportText:'Updated discussion after review.', customerNeeds:'Needs heat rejection samples.', objections:'Comparing warranty.', nextAction:'Deliver samples Friday.', outcome:'送样测试' }
  });
  assert.equal(editedVisit.status, 200);
  const savedEditedVisit = editedVisit.body.fieldSales.visits.find(item => item.id === directVisit.body.visit.id);
  assert.equal(savedEditedVisit.reportText, 'Updated discussion after review.');
  assert.equal(savedEditedVisit.contactMetDetails, 'Owner, purchasing decision maker');
  assert.equal(savedEditedVisit.outcome, '送样测试');

  const restarted = await request('/api/field-sales/trips/start', { token:pricesToken, method:'POST', body:{ accountId:'new-account', locationConsent:true, lat:36.11, lng:-115.21, accuracy:5 } });
  assert.equal(restarted.status, 201);
  const newTrip = restarted.body.fieldSales.trips.find(item => item.accountId === 'new-account' && item.status === '前往中');
  assert.ok(newTrip);
  const arrived = await request('/api/field-sales/visits/start', { token:pricesToken, method:'POST', body:{ accountId:'new-account', locationConsent:true, lat:36.11, lng:-115.21, accuracy:5, photoUrl:'/customer-media/test.jpg', contactMet:'Owner' } });
  assert.equal(arrived.status, 201);
  const visit = arrived.body.visit;
  assert.equal(visit.status, '进行中');
  const completed = await request(`/api/field-sales/visits/${visit.id}/complete`, { token:pricesToken, method:'PUT', body:{ reportText:'Local isolated visit test completed', outcome:'继续跟进' } });
  assert.equal(completed.status, 200);
  assert.equal(completed.body.fieldSales.visits.find(item => item.id === visit.id).status, '已完成');
  assert.equal(completed.body.fieldSales.visitPlans.find(item => item.id === 'new-plan').status, '已完成');

  // A real field day contains several customers. Repeatedly exercise the exact
  // start -> arrival photo -> visit -> evidence photo -> completion sequence so
  // a stale active trip/visit cannot make only the first customer work.
  for (const fixture of [
    { accountId:'second-account', planId:'second-plan', lat:36.12, lng:-115.22 },
    { accountId:'third-account', planId:'third-plan', lat:36.13, lng:-115.23 }
  ]) {
    const trip = await request('/api/field-sales/trips/start', {
      token:pricesToken, method:'POST',
      body:{ accountId:fixture.accountId, locationConsent:true, lat:fixture.lat, lng:fixture.lng, accuracy:6 }
    });
    assert.equal(trip.status, 201, `trip start failed for ${fixture.accountId}`);

    const arrivalPhoto = await request(`/api/field-sales/attachments?objectId=${fixture.planId}`, {
      token:pricesToken, method:'POST',
      body:{
        objectId:fixture.planId,
        fileName:`${fixture.accountId}-arrival.jpg`,
        contentType:'image/jpeg',
        contentBase64:Buffer.from(`arrival-${fixture.accountId}`).toString('base64')
      }
    });
    assert.equal(arrivalPhoto.status, 201, `arrival photo failed for ${fixture.accountId}`);
    assert(arrivalPhoto.body.url.includes('/customer-media/'));

    const startedVisit = await request('/api/field-sales/visits/start', {
      token:pricesToken, method:'POST',
      body:{
        accountId:fixture.accountId, locationConsent:true,
        lat:fixture.lat, lng:fixture.lng, accuracy:6,
        address:`Actual location for ${fixture.accountId}`,
        photoUrl:arrivalPhoto.body.url, contactMet:'Owner'
      }
    });
    assert.equal(startedVisit.status, 201, `arrival check-in failed for ${fixture.accountId}`);
    assert.equal(startedVisit.body.visit.status, '进行中');

    const evidencePhoto = await request(`/api/field-sales/attachments?objectId=${fixture.planId}`, {
      token:pricesToken, method:'POST',
      body:{
        objectId:fixture.planId,
        fileName:`${fixture.accountId}-storefront.jpg`,
        contentType:'image/jpeg',
        contentBase64:Buffer.from(`evidence-${fixture.accountId}`).toString('base64')
      }
    });
    assert.equal(evidencePhoto.status, 201, `evidence photo failed for ${fixture.accountId}`);
    const evidenceList = await request(`/api/field-sales/attachments?objectId=${fixture.planId}`, { token:pricesToken });
    assert.equal(evidenceList.status, 200);
    assert.equal(evidenceList.body.items.length, 2, `photos were not retained for ${fixture.accountId}`);

    const finished = await request(`/api/field-sales/visits/${startedVisit.body.visit.id}/complete`, {
      token:pricesToken, method:'PUT',
      body:{ reportText:`Completed ${fixture.accountId}`, outcome:'继续跟进' }
    });
    assert.equal(finished.status, 200, `visit completion failed for ${fixture.accountId}`);
    assert.equal(finished.body.fieldSales.visitPlans.find(item => item.id === fixture.planId).status, '已完成');
  }

  const finalBootstrap = await request('/api/mobile/bootstrap', { token:pricesToken });
  assert.equal(finalBootstrap.status, 200);
  assert.equal(finalBootstrap.body.fieldSales.visits.filter(item => item.status === '进行中').length, 0);
  assert.equal(finalBootstrap.body.fieldSales.trips.filter(item => item.status === '前往中').length, 0);
  assert.equal(finalBootstrap.body.fieldSales.visitPlans.filter(item => ['new-plan','second-plan','third-plan'].includes(item.id) && item.status === '已完成').length, 3);

  console.log('Field sales inventory/pricing, trip recovery, and three-customer photo flow tests passed.');
}

run().catch(error => {
  console.error(error.stack || error);
  process.exitCode = 1;
}).finally(async () => {
  await stopServer();
  if (fakeAiServer) await new Promise(resolve => fakeAiServer.close(resolve));
  fs.rmSync(DATA_DIR, { recursive:true, force:true });
});
