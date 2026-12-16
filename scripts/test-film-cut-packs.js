const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');

async function run() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'quad-film-cut-'));
  let stripeFields;
  const stripe = http.createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    stripeFields = Object.fromEntries(new URLSearchParams(body));
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ id:'cs_test_cut_packs', url:'https://checkout.stripe.test/cut-packs', livemode:false }));
  });
  await new Promise(resolve => stripe.listen(0, '127.0.0.1', resolve));
  const port = 49000 + Math.floor(Math.random() * 800);
  const base = 'http://127.0.0.1:' + port;
  const app = spawn(process.execPath, ['server.js'], {
    cwd:path.resolve(__dirname,'..'),
    env:{ PATH:process.env.PATH, NODE_ENV:'test', DATA_DIR:dataDir, HOST:'127.0.0.1', PORT:String(port),
      ENABLE_CLOUD_DAILY_BACKUPS:'false', STRIPE_SECRET_KEY:'sk_test_cut_packs',
      STRIPE_API_BASE_URL:'http://127.0.0.1:' + stripe.address().port },
    stdio:['ignore','ignore','inherit']
  });
  async function post(route, body, token='') {
    const response = await fetch(base + route, { method:'POST', headers:{ 'Content-Type':'application/json', ...(token ? {Authorization:'Bearer '+token}: {}) }, body:JSON.stringify(body) });
    return { status:response.status, body:await response.json() };
  }
  try {
    for (let i=0;i<100;i++) {
      try { if ((await fetch(base+'/api/health')).ok) break; } catch {}
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    const owner = await post('/api/login',{email:'admin@filmshop.local',password:'admin123'});
    assert.equal(owner.status,200);
    const token = owner.body.token;
    const sku = 'TPU-QD110';
    const product = await post('/api/products',{sku,model:sku,specification:'1.52*18m',name:'Carbon Fiber',category:'Color changing film',unit:'roll',cost:300,qty:0,wholesale:950,portalVisible:true,portalPurchasable:true},token);
    assert.equal(product.status,200,product.body.error);
    const today = new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    const movement = await post('/api/movements',{sku,branchId:'las-vegas',type:'in',qty:2,date:today},token);
    assert.equal(movement.status,200,movement.body.error);
    const preview = await post('/api/inventory-cut-packs/preview',{sku},token);
    assert.equal(preview.status,200,preview.body.error);
    assert.equal(preview.body.packsPerRoll,6);
    const input = {sku,requestId:'test-batch-cut-packs-01',rolls:{'las-vegas':2,'los-angeles':0},snapshot:{'las-vegas':2,'los-angeles':0}};
    const invalid = await post('/api/inventory-cut-packs/apply',{...input,snapshot:{'las-vegas':3,'los-angeles':0}},token);
    assert.equal(invalid.status,409);
    const converted = await post('/api/inventory-cut-packs/apply',input,token);
    assert.equal(converted.status,200,converted.body.error);
    assert.equal(converted.body.batch.rows[0].packs,12);
    assert.equal(converted.body.batch.rows[0].remainingRolls,0);
    const retry = await post('/api/inventory-cut-packs/apply',input,token);
    assert.equal(retry.body.alreadyApplied,true);
    const pack = converted.body.data.products.find(row=>row.sku==='QD110-3M');
    assert.equal(pack.qty,12);
    assert.equal(pack.cost,50);
    assert.equal(converted.body.data.products.find(row=>row.sku===sku).portalPurchasable,false);
    const created = await post('/api/portal-customers',{businessName:'Test Dealer',contactName:'Test',account:'cut-pack-test',password:'TestPass123',email:'cut-pack@example.test',priceTier:'gold',prices:{'QD110-3M':50},status:'正常'},token);
    assert.equal(created.status,201,created.body.error);
    const login = await post('/api/customer/login',{login:'cut-pack-test',password:'TestPass123'});
    assert.equal(login.status,200,login.body.error);
    const customerToken = login.body.token;
    const order = await post('/api/customer/checkout-session',{requestId:'cut-pack-15-m-test',items:[{sku:pack.sku,qty:5}],fulfillment:'pickup-las-vegas',locale:'en'},customerToken);
    assert.equal(order.status,201,order.body.error);
    assert.equal(order.body.total,1500);
    assert.equal(stripeFields['line_items[0][price_data][unit_amount]'],'30000');
    assert.equal(stripeFields['line_items[0][quantity]'],'5');
    const db = JSON.parse(fs.readFileSync(path.join(dataDir,'db.json'),'utf8'));
    assert.equal(db.inventoryReservations.find(row=>row.orderId===order.body.orderId).qty,5);
    assert.equal(db.filmCutPackBatches.length,1);
    console.log('Film cut packs: 2 rolls -> 12 packs, $300 across customer prices, 15 m -> 5 packs / $1500, stable stock and reservation.');
  } finally {
    app.kill();
    await new Promise(resolve=>app.once('exit',resolve));
    stripe.close();
    fs.rmSync(dataDir,{recursive:true,force:true});
  }
}
run().catch(error=>{console.error(error);process.exitCode=1});
