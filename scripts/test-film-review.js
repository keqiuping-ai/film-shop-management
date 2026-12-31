const assert=require('node:assert/strict'),{check,draft}=require('../lib/film-review');
for(const item of [{desk:'security'},{homeSecurityAd:'120251602411670061'},{need:'home window film'}]){
 for(const t of ['100% SAFE','will stop intruders','bullet-proof','can delay forced entry','They cannot get in','holds glass together','only $10 per sqft','No one can enter','Insurance will pay'])assert.ok(check(item,t),t);
 for(const q of ['How much does security film cost?','installation process','heat control','callback','What is this?']){
 const d=draft(q);assert.equal(d.disposition,'needs_human');assert.ok(d.chineseReplyText);assert.equal(check(item,d.englishReplyText),'');}
}
assert.equal(draft('someone broke in, I need a refund').englishReplyText,'');
assert.equal(check({need:'car tint'},'$10 per sqft'),'');

const quoteLead={rawPayload:{lead:{form_id:'30595715170029595'}}};
const inquiry="Hi, Jennifer. This is Sabrina with QUAD Film! We received your form about our safety & security window film.\n\nIt can add an extra layer of protection to your existing glass and help hold shattered glass together if it breaks. We’d be happy to stop by, take measurements, assess whether installation is feasible, and provide you with a customized quote.\n\nWould you be available for a quick visit sometime this week?";
for(const item of [quoteLead,{desk:'security'},{need:'home window film'}]){
 for (const t of [inquiry,'The film may help hold broken glass together.', 'We can stop by to measure your glass.', 'Our preliminary estimate is about $9.29 per sq ft of glass, subject to site measurements.','It can help keep shattered glass together.']) assert.equal(check(item,t),'',t);
 for (const t of ['will hold shattered glass together','guaranteed to help hold broken glass together','prevent forced entry','bulletproof','insurance will pay','$10 installed','保证防盗']) {
   assert.match(check(item,inquiry+' '+t),/未发送。触发内容/);
 }
 assert.match(check(item,'It can help hold broken glass together and stop intruders.'),/stop intrud/);
}
