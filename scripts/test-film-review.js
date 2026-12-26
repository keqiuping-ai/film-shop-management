const assert=require('node:assert/strict'),{check,draft}=require('../lib/film-review');
for(const item of [{desk:'security'},{homeSecurityAd:'120251602411670061'},{need:'home window film'}]){
 for(const t of ['100% SAFE','will stop intruders','bullet-proof','can delay forced entry','They cannot get in','holds glass together','only $10 per sqft','No one can enter','Insurance will pay'])assert.ok(check(item,t),t);
 for(const q of ['How much does security film cost?','installation process','heat control','callback','What is this?']){
 const d=draft(q);assert.equal(d.disposition,'needs_human');assert.ok(d.chineseReplyText);assert.equal(check(item,d.englishReplyText),'');}
}
assert.equal(draft('someone broke in, I need a refund').englishReplyText,'');
assert.equal(check({need:'car tint'},'$10 per sqft'),'');
