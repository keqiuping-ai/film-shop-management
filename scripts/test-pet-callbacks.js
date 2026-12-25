'use strict';

// Offline requests against the actual pet service and a disposable local database.
// Only reserved fictional US numbers are used. No email, calls or payment traffic.
const test = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes, randomUUID } = require('node:crypto');
const { Readable } = require('node:stream');
const { DatabaseSync } = require('node:sqlite');
const { mkdtempSync, rmSync } = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const createService = require('../lib/pet-orders/service');

const shop = 'https://shop.example.invalid';
const staff = 'https://staff.example.invalid';
const customerPath = '/pets/api/callbacks';
const staffPath = '/api/pet/admin/callbacks';
const example = { phone:'(415) 555-0101', entry:'checkout', coverage:'both', template:'portrait', consent:true };
const day = 86400000;

test('manual callback intake, deduplication, staff-only handling and expiry', async t => {
  const dataDir = mkdtempSync(path.join(os.tmpdir(),'pet-callback-test-'));
  const previous = process.env;
  process.env = {
    NODE_ENV:'test', PET_GATEWAY_SECRET:randomBytes(32).toString('hex'),
    PET_SITE_ORIGIN:shop + '/pets', PET_STOREFRONT_ENABLED:'true', PET_TEST_LOCAL:'true',
  };
  t.after(() => { process.env=previous; rmSync(dataDir,{recursive:true,force:true}); });
  let now = Date.UTC(2026,0,1), attempts = 0, ip = 1;
  t.mock.method(Date,'now',()=>now);
  const forbidden = () => { attempts++; throw new Error('Unexpected service call'); };
  t.mock.method(global,'fetch',forbidden);
  const backend = createService({dataDir,stripeFormRequest:forbidden,stripeGetRequest:forbidden,sendEmail:forbidden,verifyEmail:forbidden});
  const sql = new DatabaseSync(path.join(dataDir,'pet-orders','orders.sqlite'),{readOnly:true});
  t.after(()=>sql.close());
  const call = async (url, {method='GET',data,raw,authorized=false,headers={},address='192.0.2.'+(ip++),expect=200}={}) => {
    const body = raw ?? JSON.stringify(data);
    const origin = authorized ? staff : shop;
    const req = Object.assign(Readable.from(body ? [Buffer.from(body)] : []),{
      url, method, socket:{remoteAddress:address},
      headers:{
        host:new URL(origin).host, 'x-forwarded-proto':'https', 'sec-fetch-site':'same-origin',
        ...(method==='GET' ? {} : {origin,'content-type':'application/json; charset=UTF-8'}),
        ...headers
      }
    });
    const res = await backend.handle(req,authorized);
    assert.equal(res.status,expect,method+' '+url.split('?')[0].replace(/[0-9a-f-]{36}/,'id')+' status '+res.status);
    assert.match(res.headers.get('cache-control'),/no-store/);
    const result = await res.json();
    if (!authorized) assert(!JSON.stringify(result).includes('555'));
    return result;
  };
  const submit = (data=example,options={})=>call(customerPath,{method:'POST',data,...options});
  const list = (suffix='',options={})=>call(staffPath+suffix,{authorized:true,...options});
  const done = (id,options={})=>list('/'+id,{method:'PATCH',data:{status:'done'},...options});
  await t.test('no public reads, cross-origin writes or anonymous administration', async()=>{
    await call(customerPath,{expect:404});
    await call('/api/pet/callbacks',{method:'POST',data:example,expect:404});
    await call('/pets/api/admin/callbacks',{expect:404});
    await call(staffPath,{expect:403});
    await done(randomUUID(),{authorized:false,expect:403});
    for (const headers of [{origin:'https://other.invalid'},{origin:undefined},{'sec-fetch-site':'cross-site'}]) {
      await submit(example,{headers,expect:403});
      await done(randomUUID(),{headers,expect:403});
    }
    await list('',{headers:{'sec-fetch-site':'cross-site'},expect:403});
    await call(customerPath+'?utm=1',{method:'POST',data:example,expect:403});
    await submit(example,{headers:{'content-type':'text/plain'},expect:415});
    await submit(example,{raw:'x'.repeat(513),expect:413});
    await submit(example,{raw:'{',expect:400});
  });
  await t.test('strict affirmative consent, supported product and US-only phone',async()=>{
    for (const overrides of [
      {consent:false},{consent:'true'},{consent:undefined},{consent:1},{entry:'unknown'},
      {coverage:'rear'},{template:'custom'},{name:'Test'},{sms:true},{phone:123},
      {phone:'123'},{phone:'011 1 415 555 0101'},{phone:'1 416 555 0101'},
      {phone:'+44 20 7946 0001'},{phone:'4155550101 x12'},{phone:'2025550199 extra'}
    ]) await submit({...example,...overrides},{expect:400});
    assert.deepEqual(await list('?count=1'),{pendingCount:0});
  });
  await t.test('parallel requests dedupe on normalized phone and keep the first consent',async()=>{
    const receipts = await Promise.all([submit(),submit({phone:'+14155550101',consent:true,entry:'home'}),submit({...example,phone:'1 415.555.0101'})]);
    for (const r of receipts) assert.deepEqual(r,{ok:true});
    const result = await list();
    assert.equal(result.callbacks.length,1);
    const [row]=result.callbacks;
    assert.deepEqual(row,{id:row.id,phone:'+14155550101',status:'pending',createdAt:new Date(now).toISOString(),
      handledAt:null,entry:'checkout',template:'portrait',coverage:'both'});
    assert.equal(sql.prepare('SELECT consent_version AS v FROM pet_callbacks').get().v,'one-manual-pet-callback-v1');
    assert.deepEqual(await list('?count=1'),{pendingCount:1});
    now+=day;
    await submit();
    assert.deepEqual((await list()).callbacks,[row]);
  });
  await t.test('bounded cursor pages and idempotent staff completion',async()=>{
    for (const phone of ['4155550102','4155550103','4155550104'])
      await submit({phone,consent:true,entry:'preview'});
    const first = await list('?limit=2&status=pending');
    assert.equal(first.pendingCount,4);
    assert.match(first.nextCursor,/^\d+$/);
    const id = first.callbacks[0].id;
    await done(id,{data:{status:'done',extra:true},expect:400});
    await done(id,{headers:{'content-type':'text/plain'},expect:415});
    await done(id,{raw:' '.repeat(66),expect:413});
    await done(randomUUID(),{expect:404});
    for (const result of await Promise.all([done(id),done(id)])) assert.deepEqual(result,{ok:true});
    const page2 = await list('?status=pending&limit=2&cursor='+first.nextCursor);
    assert.equal(page2.nextCursor,null);
    assert.equal(page2.pendingCount,3);
    assert.equal(new Set([...first.callbacks,...page2.callbacks].map(c=>c.id)).size,4);
    assert.equal((await list('?status=all')).callbacks.length,4);
    for (const suffix of ['?count=1&status=all','?limit=0','?limit=101','?cursor=abc','?status=active','?status=all&status=done','?q=a'])
      await list(suffix,{expect:400});
    const happened = new Date(now).toISOString();
    now+=day-1000;
    await done(id);
    const finished = (await list('?status=done')).callbacks[0];
    assert.equal(finished.handledAt,happened);
    assert.equal(finished.phone,'0104');
    assert.equal((await list('?status=all')).callbacks.find(row=>row.id===id).phone,'0104');
    await submit({...example,phone:'4155550104'});
    assert.deepEqual(await list('?count=1'),{pendingCount:3});
    now+=1000;
    await submit({...example,phone:'4155550104'});
    assert.deepEqual(await list('?count=1'),{pendingCount:4});
  });
  await t.test('separate callback rate limit, no order creation or outbound activity',async()=>{
    const options = {address:'198.51.100.10'};
    for(let i=0;i<5;i++) await submit(example,options);
    await submit(example,{...options,expect:429});
    now+=900000;
    await submit(example,options);
    assert.equal(sql.prepare('SELECT count(*) AS n FROM orders').get().n,0);
    const stats=await call('/api/pet/admin/orders/funnel',{authorized:true});
    assert(!JSON.stringify(stats).includes('415555'));
    assert.equal(attempts,0);
  });
  await t.test('retention expires data without re-opening the last 24 hour cooldown',async()=>{
    now=Date.UTC(2026,0,1)+30*day-1000;
    const original=(await list()).callbacks.find(row=>row.phone==='+14155550101');
    await done(original.id);
    now+=1000;
    await submit();
    assert.equal(sql.prepare('SELECT count(*) AS n FROM pet_callbacks WHERE phone=?').get('+14155550101').n,0);
    now+=3*day;
    assert.deepEqual(await list('?status=all'),{pendingCount:0,callbacks:[],nextCursor:null});
    assert.equal(sql.prepare('SELECT count(*) AS n FROM pet_callbacks').get().n,0);
    assert.equal(sql.prepare("SELECT count(*) AS n FROM rate_limits WHERE key GLOB 'pet-callback:*'").get().n,0);
    assert.equal(attempts,0);
  });
});
