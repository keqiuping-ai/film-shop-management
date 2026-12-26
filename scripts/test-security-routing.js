const assert = require('node:assert/strict');
const { survey, matches, adId, findAds } = require('../public/security-routing');
for(const [index, code] of ['120251552997240061','120251553048500061','120251561342660061','120251602105230061','120251602137090061','120251602145540061','120251602411670061','120251602434240061','120251602444050061','120251602513490061','120251602520300061','120251602523340061','120251602561090061','120251602572770061','120251602574270061'].entries()){
  const referral={ad_id:code};
  for(const event of [{referral},{message:{referral}},{postback:{referral}}]){
    assert.equal(adId(event),code);
    assert.equal(survey({rawPayload:{firstMessagingEvent:event}}), index>=9);
    assert.equal(survey({homeSecurityAd:code}), index>=9);
    assert.equal(findAds({rawPayload:{firstMessagingEvent:event}}),['A','B','C','A2','D','E','I','G','H','I2','H2','G2','I3','H3','G3'][index]);
  }
  assert.ok(matches({rawPayload:{webhookChange:referral}}));
  assert.ok(matches({homeSecurityAd:code,need:'How much?'}));
}
assert.ok(matches({conversationMessages:[{direction:'inbound',text:'How much does security film cost?'}]}));
assert.ok(matches({need:'安全防入侵膜'}));
assert.ok(!matches({need:'pet decals',conversationMessages:[{direction:'outbound',text:'Home window film'}]}));
assert.ok(!matches({need:'Car window tint'}));
console.log('routing pass');

assert.ok(matches({need:'防侵入膜'}));
assert.ok(matches({need:'Forced Entry Resistance Window Film'}));

const {researchPhone}=require('../public/security-routing');
const poll={homeSecurityAd:'120251602561090061'};
for(const msg of ['Yes, call me (702) 555-0101','7025550101 Yes, call me','+1 702-555-0101'])assert.equal(researchPhone(poll,msg),'+17025550101');
for(const msg of ['do not call me 7025550101','no','7025550101 7025550102'])assert.equal(researchPhone(poll,msg),'');
assert.equal(researchPhone({},'7025550101'),'');

for(const key of ['lead','webhookChange']){
 const record={rawPayload:{[key]:{ad_id:'120251606758320061'}}};
 assert.equal(findAds(record),'G4');
 assert.equal(survey(record),true);
 assert.equal(matches(record),true);
}
assert.equal(survey({rawPayload:{lead:{ad_id:'other'}}}),false);
