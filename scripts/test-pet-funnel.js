'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const { randomUUID } = require('node:crypto');
const { openFunnel, delivery, validEvent } = require('../lib/pet-orders/funnel');

const ad = 'meta_duo02';
const tags = {utm_source:'meta',utm_content:ad,utm_medium:'paid_social',utm_campaign:'pets_us_2612'};
const path = '/pets/?' + new URLSearchParams(tags);
const get = (url, headers={}) => delivery({method:'GET',url,headers});
function setup(t, iso = '2026-12-16T20:00:00Z') {
  const sql = new DatabaseSync(':memory:');
  t.after(()=>sql.close());
  sql.exec('CREATE TABLE orders(id TEXT PRIMARY KEY,created_at TEXT,data TEXT,payment_status TEXT,payment_total INTEGER,checkout_session_id TEXT)');
  let time = Date.parse(iso);
  const clock = () => time;
  return { sql, clock, f:openFunnel(sql,clock), advance:ms=>{time+=ms;} };
}
test('Delivery uses only fixed labels and excludes private traffic, bots and preloads',()=>{
  assert.deepEqual(get(path+'&fbclid=discard'),{ad,kind:'responses'});
  assert.deepEqual(get('/pets/api/config',{'x-pet-entry':ad}),{ad,kind:'loads'});
  assert.equal(get(path+'&utm_content='+ad).ad,'other');
  assert.equal(get(path.replace('meta_duo02','tt_duo01')).ad,'other');
  assert.equal(get(path.replace('meta_duo02','tt_duo02').replace('=meta','=tiktok')).ad,'tt_duo02');
  for (const suffix of ['&checkout=canceled','&order=example','&token=x','&session_id=example','&test=1','&qa=1']) {
    assert.equal(get(path+suffix),undefined);
  }
  for (const headers of [{dnt:'1'},{'sec-gpc':'1'},{'sec-purpose':'prefetch'},{'user-agent':'facebookexternalhit/1.1'},
    {'user-agent':'Googlebot/2.1'},{'sec-fetch-dest':'image'}]) assert.equal(get(path,headers),undefined);
  assert.equal(get('/pets/api/config'),undefined);
  assert.equal(get('/pets/api/config',{'x-pet-entry':'user@example.invalid'}),undefined);
});
test('Tagged free channels require exact tuples, stay distinct from paid ads and survive checkout',t=>{
  const channels = [
    ['facebook','organic_social','org_fb'], ['instagram','organic_social','org_ig'],
    ['facebook','organic_social','org_fbc'], ['instagram','organic_social','org_igc'],
    ['tiktok','organic_social','org_tiktok'], ['youtube','organic_social','org_yt'],
    ['pinterest','organic_social','org_pin'], ['quad','organic','org_home'],
    ['referral','organic','org_share'], ['store','qr','org_store'],
    ['groomer','qr','org_groomer'], ['facebook','organic_social','org_group']
  ];
  const {f,sql,clock}=setup(t);
  const insert=sql.prepare('INSERT INTO orders VALUES(?,?,?,?,?,?)');
  const add=(data,status='paid',refund=0,session='cs_live_fixture')=>{
    insert.run(randomUUID(),new Date(clock()).toISOString(),
      JSON.stringify({flow:'pay_first',...data,_payment:{refundedCents:refund}}),status,11895,session);
  };
  const href=data=>'/pets/?tryon=1&'+new URLSearchParams(data);
  for(const [utm_source,utm_medium,utm_content] of channels) {
    const data={utm_source,utm_medium,utm_content,utm_campaign:'pets_us_free'};
    const url=href(data);
    assert.deepEqual(get(url),{ad:utm_content,kind:'responses'});
    assert.equal(get(url.replace('tryon=1&','')).ad,utm_content);
    assert.equal(get(url,{dnt:'1'}),undefined);
    assert.equal(get(url+'&qa=1'),undefined);
    assert.equal(get(url+'&order=example'),undefined);
    for (const key of Object.keys(data)) {
      const copy={...data};
      delete copy[key];
      assert.equal(get(href(copy)).ad,'other');
      assert.equal(get(url+'&'+key+'='+data[key]).ad,'other');
    }
    for(const invalid of [{utm_source:utm_source==='instagram'?'facebook':'instagram'},
      {utm_medium:'paid_social'},{utm_campaign:'pets_us_2612'},{utm_content:'meta_duo01_tryon'},
      {utm_content:'constructor'}]) assert.equal(get(href({...data,...invalid})).ad,'other');
    f.served(get(url)); f.served(get('/pets/api/config',{'x-pet-entry':utm_content}));
    const visit=randomUUID();
    for(const step of ['view','preview_open','preview_ready','preview_ready','checkout'])
      assert.equal(f.event({visit,ad:utm_content,step}),true);
    add({...data,previewed:true},'partially_refunded',1000);
    add({...data,previewed:true},'refunded',11895);
    add({...data,previewed:true},'paid',0,'cs_test_fixture');
    add({...data,previewed:true,utm_campaign:'qa_only'});
    add({...data,utm_medium:'paid_social'});
    add(data);
  }
  f.served(get('/pets/?tryon=1'));
  add(tags);
  const {rows}=f.report(1,0);
  const find=key=>rows.find(r=>r.ad===key);
  for(const [,,label] of channels) {
    const row=find(label);
    assert.deepEqual([row.responses,row.loads,row.views,row.previewOpen,row.previewReady,row.checkout],[1,1,1,1,1,1]);
    assert.deepEqual([row.previewOrders,row.previewSessions,row.previewPaid,row.previewNetCents],[2,2,1,10895]);
    assert.deepEqual([row.orders,row.sessions,row.paid,row.refunded,row.netCents],[3,3,2,1,22790]);
  }
  assert.equal(find('other').responses,1);
  assert.equal(find('other').paid,channels.length);
  assert.equal(find(ad).paid,1);
  assert.deepEqual([find('all').paid,find('all').previewPaid,find('all').netCents],[3*channels.length+1,channels.length,34685*channels.length+11895]);
});
for (const ad of ['meta_duo03_tryon','meta_duo04_tryon']) {
test(ad+' is separate from the other ad, earlier ads and both organic Reel links',t=>{
  const {f,sql,clock}=setup(t);
  const data={...tags,utm_content:ad};
  const url='/pets/?tryon=1&'+new URLSearchParams(data);
  assert.deepEqual(get(url+'&fbclid=discard'),{ad,kind:'responses'});
  assert.equal(get(url,{dnt:'1'}),undefined);
  assert.equal(get(url+'&utm_content='+ad).ad,'other');
  for (const mismatch of [{utm_medium:'organic_social'},{utm_campaign:'pets_us_free'},
    {utm_source:'tiktok'},{utm_content:'org_fbc'},{utm_content:'org_igc'},{utm_content:'meta_duo05_tryon'}])
    assert.equal(get('/pets/?'+new URLSearchParams({...data,...mismatch})).ad,'other');
  f.served(get(url));
  f.served(get('/pets/api/config',{'x-pet-entry':ad}));
  const visit=randomUUID();
  for(const step of ['view','preview_open','preview_ready','preview_ready','checkout','redirect'])
    assert.equal(f.event({visit,ad,step}),true);
  const order={...data,flow:'pay_first',previewed:true};
  sql.prepare("INSERT INTO orders VALUES(?,?,?,'paid',11895,'cs_live_fixture')").run(
    'fixture',new Date(clock()).toISOString(),JSON.stringify(order));
  for(const row of f.report(1,0).rows){
    const expected = row.ad==='all'||row.ad===ad ? 1 : 0;
    for(const key of ['responses','loads','views','previewOpen','previewReady','checkout','redirect',
      'orders','sessions','paid','previewOrders','previewSessions','previewPaid']) assert.equal(row[key],expected);
    assert.equal(row.previewNetCents,11895*expected);
    assert.equal(row.netCents,11895*expected);
  }
});
}
test('No identity fields or client-supplied money. Visits deduplicate and only age out after 30 minutes',t=>{
  const {f,sql,advance,clock}=setup(t);
  const visit=randomUUID(), data={visit,ad,step:'view'};
  for (const value of [null,[],{...data,step:'paid'},{...data,amount:16900},{...data,ad:'anything'},
    {...data,email:'test@example.invalid'},{...data,visit:'not-an-id'}]) assert.equal(validEvent(value),false);
  f.served(get(path)); f.served(get(path)); f.served(get('/pets/api/config',{'x-pet-entry':ad}));
  for (const step of ['view','configure','select','error','checkout','checkout','view']) f.event({...data,step});
  f.event({...data,ad:'meta_duo01'});
  let row=f.report(1,0).rows[0];
  assert.deepEqual([row.responses,row.loads,row.views,row.configure,row.select,row.checkout,row.errors,row.paid],[2,1,1,1,1,1,1,0]);
  assert.equal(sql.prepare('SELECT length(digest) AS len FROM pet_shop_visit').get().len,32);
  assert.ok(!JSON.stringify(f.report(1,0)).includes(visit));
  advance(1799999);
  assert.equal(f.report(1,0).rows[0].active,1);
  advance(1);
  assert.equal(f.report(1,0).rows[0].dropCheckout,1);
  f.event({...data,step:'redirect'});
  row=openFunnel(sql,clock).report(1,0).rows[0];
  assert.deepEqual([row.redirect,row.dropCheckout,row.active,row.paid],[1,0,0,0]);
  advance(31*86400000);
  f.report(7,0);
  for (const table of ['pet_shop_counter','pet_shop_visit']) assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM '+table).get().n,0);
});
test('Checkout, cancellation and verified net receipts stay separate, excluding QA and test sessions',t=>{
  const {f,sql,clock}=setup(t);
  const put=sql.prepare('INSERT INTO orders VALUES(?,?,?,?,?,?)');
  function add(id,status,refund=0,session='cs_live_example',custom={}) {
    const data={flow:'pay_first',...tags,_payment:{refundedCents:refund},...custom};
    put.run(id,new Date(clock()).toISOString(),JSON.stringify(data),status,20000,session);
  }
  add('draft','unpaid',0,null);
  add('return','unpaid'); add('a','paid'); add('b','partially_refunded',1000); add('c','refunded',20000);
  add('test','paid',0,'cs_test_example'); add('qa','paid',0,undefined,{utm_campaign:'qa_only'});
  add('other','paid',0,undefined,{utm_content:'unrecognized'}); add('old','paid',0,undefined,{flow:'other'});
  const returned=sql.prepare("SELECT * FROM orders WHERE id='return'").get();
  f.returned(returned); f.returned(returned);
  const row=f.report(1,0).rows.find(r=>r.ad===ad);
  assert.deepEqual([row.orders,row.sessions,row.waiting,row.cancels,row.paid,row.refunded,row.netCents],[5,4,1,1,2,1,39000]);
  sql.exec("UPDATE orders SET payment_status='paid' WHERE id='return'");
  const all=f.report(1,0).rows[0];
  assert.deepEqual([all.paid,all.netCents,all.cancels,all.waiting,all.views],[4,79000,0,0,0]);
});
test('Pacific sales days span 23 hours in spring and 25 hours in fall',t=>{
  for (const [start,hours] of [['2026-03-08T08:00:00Z',23],['2026-11-01T07:00:00Z',25]]) {
    const {f,sql,clock,advance}=setup(t,start);
    for (const delta of [-1,0,hours*3600000-1,hours*3600000]) {
      sql.prepare('INSERT INTO orders VALUES(?,?,?,?,?,?)').run(String(delta),new Date(clock()+delta).toISOString(),
        JSON.stringify({flow:'pay_first'}),'paid',100,'cs_live_example');
    }
    assert.equal(f.report(1,0).rows[0].paid,2);
    advance(hours*3600000);
    assert.equal(f.report(1,1).rows[0].paid,2);
    assert.equal(f.report(1,0).rows[0].paid,1);
  }
});
test('The marked ad walkthrough reports only observed events and cannot inflate campaign or site totals',t=>{
  const {f,sql,clock}=setup(t);
  const demo=path+'&qa=funnel';
  assert.deepEqual(get(demo),{ad:'demo',kind:'responses'});
  assert.equal(get(demo+'&order=x'),undefined);
  assert.equal(get(demo+'&qa=funnel'),undefined);
  assert.equal(get(demo.replace('meta_duo02','meta_duo01')),undefined);
  assert.equal(get(demo,{dnt:'1'}),undefined);
  f.served(get(demo));
  f.served(get('/pets/api/config',{'x-pet-entry':'demo'}));
  const visit=randomUUID();
  const send=step=>f.event({visit,step,ad:'demo'});
  send('redirect'); send('select');
  const getDemo=()=>f.report(1,0).rows.find(r=>r.ad==='demo');
  let row=getDemo();
  assert.deepEqual([row.responses,row.loads,row.views,row.configure,row.select,row.checkout,row.redirect],[1,1,0,0,1,0,1]);
  send('view'); send('configure'); send('checkout'); send('select'); send('checkout');
  sql.prepare("INSERT INTO orders VALUES(?,?,?,'unpaid',NULL,'cs_live_example')").run(
    'demo',new Date(clock()).toISOString(),JSON.stringify({flow:'pay_first',...tags,utm_campaign:'qa_only',utm_content:'demo_meta_duo02'}));
  row=getDemo();
  assert.deepEqual([row.views,row.configure,row.select,row.checkout,row.redirect,row.orders,row.sessions,row.waiting,row.paid],[1,1,1,1,1,1,1,1,0]);
  for (const r of f.report(1,0).rows.filter(r=>r.ad!=='demo'))
    for (const k of Object.keys(r).filter(k=>k!=='ad')) assert.equal(r[k],0);
});
test('Previously recorded visits retain their aggregate counts on upgrade',t=>{
  const sql=new DatabaseSync(':memory:');
  t.after(()=>sql.close());
  sql.exec(`CREATE TABLE orders(id TEXT PRIMARY KEY,created_at TEXT,data TEXT,payment_status TEXT,payment_total INTEGER,checkout_session_id TEXT);
    CREATE TABLE pet_shop_visit(digest BLOB PRIMARY KEY,ad TEXT,day TEXT,last_ms INTEGER,stage INTEGER,selected INTEGER,has_error INTEGER) WITHOUT ROWID;
    INSERT INTO pet_shop_visit VALUES(randomblob(32),'other','2026-12-16',100,3,1,0);`);
  const f=openFunnel(sql,()=>Date.parse('2026-12-16T21:00:00Z'));
  const row=f.report(1,0).rows[0];
  assert.deepEqual([row.views,row.configure,row.select,row.checkout,row.redirect],[1,1,1,1,0]);
});
test('Free preview links keep their own ad cohort, observed steps and retry semantics',t=>{
  const {f,advance}=setup(t);
  const a='meta_duo01_tryon', b='meta_duo02_tryon';
  for (const ad of [a,b]) {
    const href='/pets/?tryon=1&'+new URLSearchParams({...tags,utm_content:ad});
    assert.deepEqual(get(href),{ad,kind:'responses'});
    assert.deepEqual(get('/pets/api/config',{'x-pet-entry':ad}),{ad,kind:'loads'});
    assert.equal(get(href+'&qa=1'),undefined);
    assert.equal(get(href+'&utm_content=meta_duo01').ad,'other');
    assert.equal(get(href.replace('source=meta','source=tiktok')).ad,'other');
    f.served(get(href));
  }
  const visit=randomUUID();
  const event={ad:a,visit,step:'preview_open'};
  assert.equal(validEvent({...event,filename:'photo.jpg'}),false);
  assert.equal(validEvent({...event,previewed:true}),false);
  assert.equal(validEvent({...event,step:'preview_paid'}),false);
  for (const step of ['view','preview_open','preview_open','preview_ready','preview_ready','checkout'])
    assert.equal(f.event({...event,step}),true);
  f.event({...event,ad:b,visit:randomUUID()});
  f.event({...event,ad:b,visit:randomUUID(),step:'preview_ready'});
  f.event({...event,ad:'demo',visit:randomUUID(),step:'preview_ready'});
  advance(30*60000);
  const {rows}=f.report(1,0);
  const outcome=name=>{
    const r=rows.find(row=>row.ad===name);
    return [r.previewOpen,r.previewReady,r.checkout,r.previewOrders,r.previewPaid];
  };
  assert.deepEqual(outcome(a),[1,1,1,0,0]);
  assert.deepEqual(outcome(b),[1,1,0,0,0]);
  assert.deepEqual(outcome(ad),[0,0,0,0,0]);
  assert.deepEqual(outcome('all'),[2,2,1,0,0]);
  assert.equal(rows.find(r=>r.ad===b).dropConfigure,2);
  assert(!JSON.stringify(rows).includes(visit));
});
test('A preview order is a subset of orders, not a payment event or an anonymous visit',t=>{
  const {f,sql,clock}=setup(t);
  const insert=sql.prepare('INSERT INTO orders VALUES(?,?,?,?,?,?)');
  const a='meta_duo01_tryon', b='meta_duo02_tryon';
  function add(id, status, previewed, session='cs_live_example', refund=0, extra={}) {
    const data={flow:'pay_first',...tags,utm_content:a,previewed,_payment:{refundedCents:refund},...extra};
    insert.run(id,new Date(clock()).toISOString(),JSON.stringify(data),status,21995,session);
  }
  add('preview draft','unpaid',true,null);
  add('awaiting payment','unpaid',true);
  add('paid','paid',true);
  add('partial','partially_refunded',true,undefined,1000);
  add('full return','refunded',true,undefined,21995);
  add('direct','paid');
  add('wrong type','unpaid',1);
  add('wrong text','unpaid','true');
  add('second ad','paid',true,undefined,0,{utm_content:b});
  add('test','paid',true,'cs_test_example');
  add('qa','paid',true,undefined,0,{utm_campaign:'qa_only'});
  add('demo','paid',true,undefined,0,{utm_campaign:'qa_only',utm_content:'demo_meta_duo02'});
  const expected=f.report(1,0);
  sql.exec('PRAGMA query_only = ON');
  const report=require('../lib/pet-orders/funnel').readReport(sql,1,0,clock);
  assert.deepEqual(report,expected);
  const outcome=name=>{
    const r=report.rows.find(row=>row.ad===name);
    return [r.previewOrders,r.previewSessions,r.previewPaid,r.previewNetCents,r.previewReady,r.paid,r.netCents];
  };
  assert.deepEqual(outcome(a),[5,4,2,42990,0,3,64985]);
  assert.deepEqual(outcome(b),[1,1,1,21995,0,1,21995]);
  assert.deepEqual(outcome('all'),[6,5,3,64985,0,4,86980]);
  assert.deepEqual(outcome(ad),[0,0,0,0,0,0,0]);
});

test('Public Reel shortcuts open only the correct tagged preview and drop input parameters',async()=>{
  const {createShopAssets}=require('../lib/pet-orders/shop-assets');
  const shop=createShopAssets({},()=>{throw Error('No bucket access needed')});
  async function request(url,method='GET') {
    let result;
    await shop.handle({method,url,headers:{}},{writeHead(status,headers){result={status,headers}},end(){}});
    return result;
  }
  for (const [slug,src,ad] of [['fb12','facebook','org_fbc'],['ig12','instagram','org_igc']]){
    const target='/pets/?tryon=1&utm_source='+src+'&utm_medium=organic_social&utm_campaign=pets_us_free&utm_content='+ad;
    for (const method of ['GET','HEAD']) for (const suffix of ['','/','?fbclid=discard&utm_content=other','/?token=discard&next=https://example.invalid']){
      const {status,headers}=await request('/pets/'+slug+suffix,method);
      assert.equal(status,302);
      assert.equal(headers.Location,target);
      assert.equal(headers['Cache-Control'],'no-store');
      assert.deepEqual(get(target),{ad,kind:'responses'});
    }
    assert.equal((await request('/pets/'+slug,'POST')).status,405);
    assert.equal((await request('/pets/'+slug+'x')).status,404);
  }
});
