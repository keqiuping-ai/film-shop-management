const assert=require('node:assert/strict');
const sync=require('../lib/security-form-sync');
const route=require('../public/security-routing');
(async()=>{
  const read=[];
  global.fetch=async url=>{
    const fid=url.split('/').at(-2);
    return {ok:true,json:async()=>({data:[{id:'42',field_data:[{}]},{id:'43',form_id:'999',field_data:[{}]}]})};
  };
  assert.ok(await sync.pull({graphBaseUrl:'https://example.invalid',graphVersion:'test'},'',()=>new URLSearchParams(),items=>read.push(...items)));
  assert.equal(read.length,2);
  for(const lead of read){
    const row={rawPayload:{lead}};
    assert.equal(route.findAds(row),lead.form_id===sync.form?'G4':'G5');
    assert.equal(route.survey(row),lead.form_id===sync.form);
    assert.ok(route.matches(row));
  }
  assert.equal(route.findAds({homeSecurityAd:'120251649582770061'}),'G5');
  assert.equal(route.survey({homeSecurityAd:'120251649582770061'}),false);
  console.log('G4 and G5 isolation passed');
})();
