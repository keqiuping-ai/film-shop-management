'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const { randomUUID, randomBytes } = require('node:crypto');
const { openFunnel } = require('../lib/pet-orders/funnel');
const { reportBucket, petPhotoBucket } = require('../lib/pet-orders/s3');
const { enabled, snapshot, project } = require('../lib/pet-orders/report-snapshot');

const now = Date.parse('2026-12-18T08:01:00Z');
function setup(t,free=false) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec('CREATE TABLE orders(id TEXT PRIMARY KEY,created_at TEXT,data TEXT,payment_status TEXT,payment_total INTEGER,checkout_session_id TEXT)');
  const ad = 'meta_duo02_tryon';
  const when = now-120000;
  const f = openFunnel(db,() => when);
  const visit = randomUUID();
  for (const step of ['view','preview_open','preview_ready','preview_ready']) f.event({visit,ad,step});
  f.event({visit:randomUUID(),ad:'demo',step:'view'});
  const order = {flow:'pay_first',utm_source:'meta',utm_campaign:'pets_us_2612',utm_medium:'paid_social',
    utm_content:ad,previewed:true,email:'sample@example.invalid'};
  const insert = db.prepare('INSERT INTO orders VALUES(?,?,?,?,?,?)');
  const timestamp = new Date(when).toISOString();
  insert.run('private-order',timestamp,JSON.stringify(order),'partially_refunded',16900,'cs_live_fixture');
  insert.run('ignored',timestamp,JSON.stringify(order),'paid',16900,'cs_test_fixture');
  insert.run('demo',timestamp,JSON.stringify({...order,utm_campaign:'qa_only'}),'paid',16900,'cs_live_demo');
  if (free) {
    const sample={flow:'pay_first',utm_source:'groomer',utm_medium:'qr',utm_campaign:'pets_us_free',
      utm_content:'org_groomer',previewed:true};
    f.served({ad:sample.utm_content,kind:'loads'});
    f.event({visit:randomUUID(),ad:sample.utm_content,step:'preview_ready'});
    insert.run('sample',timestamp,JSON.stringify(sample),'paid',11895,'cs_live_fixture');
  }
  db.exec('PRAGMA query_only=ON; BEGIN');
  return {db,visit};
}
test('Pacific dates, dashboard parity, no identities, demos, test orders or writes',t => {
  const {db,visit} = setup(t);
  const report = snapshot(db,now);
  const [today,yesterday] = report.daily;
  for (const {rows} of report.daily)
    assert.equal(rows.filter(r=>r.ad==='meta_duo03_tryon').length,1);
  for (const {rows} of report.daily)
    assert.equal(rows.filter(r=>r.ad==='meta_duo04_tryon').length,1);
  const missingD = structuredClone(report);
  missingD.daily[0].rows=missingD.daily[0].rows.filter(r=>r.ad!=='meta_duo04_tryon');
  assert.throws(()=>project(missingD,now));
  const missingC = structuredClone(report);
  missingC.daily[0].rows=missingC.daily[0].rows.filter(r=>r.ad!=='meta_duo03_tryon');
  assert.throws(()=>project(missingC,now));
  const all = yesterday.rows[0], b = yesterday.rows.find(row => row.ad==='meta_duo02_tryon');
  assert.equal(report.since,new Date(now-120000).toISOString());
  assert.equal(today.from,'2026-12-18');
  assert.equal(today.rows[0].orders,0);
  assert.equal(yesterday.from,'2026-12-17');
  for (const row of [all,b]) {
    assert.deepEqual([row.views,row.previewOpen,row.previewReady,row.orders,row.previewPaid,row.netCents],[1,1,1,1,1,16900]);
  }
  assert.equal(JSON.stringify(report).includes(visit),false);
  assert.doesNotMatch(JSON.stringify(report),/demo|private-order|cs_live|example.invalid/);
  assert.ok(Buffer.byteLength(JSON.stringify(report)) < 128 * 1024);
  assert.deepEqual(project(report,now),report);
});
test('Free channels appear separately in all 14 daily reports and missing rows cannot be treated as zero',t=>{
  const {db}=setup(t,true);
  const report=snapshot(db,now);
  const labels=['org_fb','org_ig','org_fbc','org_igc','org_tiktok','org_yt','org_pin','org_home','org_share','org_store','org_groomer','org_group'];
  assert.equal(report.daily.length,14);
  for(const {rows} of report.daily)
    assert.deepEqual(rows.filter(r=>r.ad.startsWith('org_')).map(r=>r.ad).sort(),[...labels].sort());
  const rows=report.daily[1].rows;
  const groomer=rows.find(r=>r.ad==='org_groomer');
  assert.deepEqual([groomer.loads,groomer.previewReady,groomer.orders,groomer.previewPaid,groomer.netCents],[1,1,1,1,11895]);
  assert.equal(rows.find(r=>r.ad==='other').orders,0);
  assert.equal(rows[0].netCents,16900+11895);
  // Include headroom for growing counters, not only a sparse snapshot.
  const busy=structuredClone(report);
  for(const {rows} of busy.daily) for(const row of rows)
    for(const key of Object.keys(row)) if(key!=='ad') row[key]=key.endsWith('Cents')?9999999:999;
  assert.ok(Buffer.byteLength(JSON.stringify(project(busy,now))) < 128*1024);
  rows.splice(rows.indexOf(groomer),1);
  assert.throws(()=>project(report,now));
});
test('reject old, missing, duplicate, non-numeric or stale-day input; ignore unknown fields',t => {
  const {db} = setup(t);
  const report = snapshot(db,now);
  assert.throws(()=>project(report,now+16*60000));
  assert.throws(()=>project(report,now-40000));
  assert.throws(()=>project(snapshot(db,now-120000),now));
  const row = report.daily[0].rows[0];
  row.note = 'do not export';
  assert.ok(!('note' in project(report,now).daily[0].rows[0]));
  row.paid = 'private';
  assert.throws(()=>project(report,now));
  row.paid = 0;
  report.daily[0].rows.push(row);
  assert.throws(()=>project(report,now));
  report.daily.pop();
  assert.throws(()=>project(report,now));
});
const env = {PET_S3_ENABLED:'true',PET_S3_ENDPOINT:'https://example.invalid',PET_S3_BUCKET:'fixture',
  PET_S3_ACCESS_KEY_ID:'fake',PET_S3_SECRET_ACCESS_KEY:'fake',PET_S3_ENCRYPTION_KEY:randomBytes(32).toString('hex')};
test('fixed encrypted report only, disjoint from customer files, no redirects or plaintext fallback',async t=>{
  const {db} = setup(t);
  const buf = Buffer.from(JSON.stringify(snapshot(db,now)));
  let stored;
  const request = async (url,options) => {
    assert.equal(url,'https://fixture.example.invalid/quad-pets/reports/v1/summary.bin');
    assert.equal(options.redirect,'error');
    if(options.method==='PUT') {
      stored = Buffer.from(options.body);
      return new Response(null,{status:204});
    }
    assert.equal(options.method,'GET');
    return new Response(stored,{status:200,headers:{'content-length':String(stored.length)}});
  };
  const store = reportBucket(env,request);
  assert.throws(()=>reportBucket({...env,PET_S3_ENCRYPTION_KEY:''},request));
  assert.throws(()=>store.write(Buffer.alloc(128*1024+1)));
  await assert.rejects(petPhotoBucket({},env,request).get('quad-pets/reports/v1/summary.bin'));
  await store.write(buf);
  assert.equal(stored.includes('previewReady'),false);
  const original = Buffer.from(stored);
  await store.write(buf);
  assert.notDeepEqual(stored,original);
  assert.deepEqual(await store.read(),buf);
  stored[stored.length-1] ^= 1;
  await assert.rejects(store.read());
  stored = buf;
  await assert.rejects(store.read());
  await assert.rejects(reportBucket(env,async()=>new Response('',{status:403})).read());
});
test('worker is gated to the live production service with encryption',()=>{
  const prod = {...env,RAILWAY_ENVIRONMENT_NAME:'production',RAILWAY_SERVICE_NAME:'film-shop-management',
    PET_ORDERS_MODE:'live',PET_STOREFRONT_ENABLED:'true',DATA_DIR:'/app/data'};
  assert.ok(enabled(prod));
  for(const key of Object.keys(prod).filter(k=>!k.startsWith('PET_S3_')||/ENABLED|ENCRYPTION_KEY/.test(k))) {
    assert.ok(!enabled({...prod,[key]:''}));
  }
  assert.ok(!enabled({...prod,PET_REPORT_SNAPSHOT:'off'}));
});
