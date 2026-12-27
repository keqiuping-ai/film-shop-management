const routing = require('../public/security-routing');

function buildingContext(item) {
  if (routing.matches(item)) return true;
  return /建筑膜|仓库膜|\b(?:warehouse|office|commercial|residential|building) (?:window|glass|film|tint)/i.test(item?.need || '');
}

function buildingMessage(source) {
  return /\bwindows?\b/i.test(source) &&
    !/\b(?:cars?|vehicles?|auto|automotive|trucks?|suvs?|windshields?|tesla|sedan|coupe|driver|passenger|tint my ride)\b/i.test(source);
}

function displayTranslation(row, building, source = row?.sourceText) {
  if (!building || !row?.text || !buildingMessage(source)) return row;
  return {...row, text: row.text.replace(/(?:汽车|车辆的?)?车窗(?:玻璃)?/g, value => value.endsWith('玻璃') ? '窗户玻璃' : '窗户')};
}

module.exports = { buildingContext, displayTranslation };
