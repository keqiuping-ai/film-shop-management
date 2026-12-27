const assert = require('node:assert/strict');
const {buildingContext, displayTranslation} = require('../lib/building-translation');
const row = {sourceText:'Would you like help setting up a time to measure your windows?', text:'您需要我们帮您预约时间测量车窗吗？'};
for(const item of [{rawPayload:{lead:{form_id:'1191740383352205'}}},{need:'warehouse windows'},{need:'防侵入膜'},{need:'office window film'}]) {
  assert.equal(displayTranslation(row,buildingContext(item)).text,'您需要我们帮您预约时间测量窗户吗？');
}
assert.equal(displayTranslation(row,buildingContext({need:'auto tint'})),row);
assert.equal(displayTranslation(row,true,'Tint my car windows'),row);
assert.equal(displayTranslation(row,true,'Okay'),row);
assert.equal(row.text,'您需要我们帮您预约时间测量车窗吗？');
