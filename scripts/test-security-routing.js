const assert = require('node:assert/strict');
const { matches, adId, findAds } = require('../public/security-routing');
for(const [index, code] of ['120251552997240061','120251553048500061','120251561342660061','120251602105230061','120251602137090061','120251602145540061','120251602411670061','120251602434240061','120251602444050061'].entries()){
  const referral={ad_id:code};
  for(const event of [{referral},{message:{referral}},{postback:{referral}}]){
    assert.equal(adId(event),code);
    assert.equal(findAds({rawPayload:{firstMessagingEvent:event}}),['A','B','C','A2','D','E','I','G','H'][index]);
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
