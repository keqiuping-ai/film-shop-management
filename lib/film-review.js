'use strict';
const routing = require('../public/security-routing');
// Allow qualified glass-retention descriptions without skipping review of the rest of the message.
const retention = /\b(?:(?:can|may|could) (?:also )?help|helps?|and help) (?:hold|keep) (?:broken|shattered) glass (?:pieces |fragments )?together\b/g;
const rules = [
  [/防弹|砸不破|进不来|绝对安全|保证防盗|\b(?:guarantee[ds]?|always|definitely)\b.{0,60}\b(?:hold|keep|protect|prevent|stop|delay|resist)\b/, '请删除绝对安全或防护保证。'],
  [/(?:burglar|bullet|break ?in|shatter|intruder|theft|smash|crime) ?proof|unbreakable|impenetrable|indestructible|invincible|100\s*%|fully secure/, '请删除绝对安全或防护保证。'],
  [/(?:can.?t|cannot|never|won.?t|will not) (?:get (?:in|through)|break|enter|penetrate|shatter)|(?:nobody|no one) can (?:get|enter|break)|\d+\s*(?:second|minute|hit|blow|strike)s? of protection/, '请勿保证无法进入、玻璃不会破碎或具体防护时长。'],
  [/(?:insurance|insurer).{0,20}(?:will|covers|pays|discount)|(?:certified|tested|rated) (?:to|for|by)|\bastm\b/, '请先书面核实保险或认证信息。'],
  [/\$\s*10(?:\.00)?\s*(?:per|\/|a |installed)/, '请核实单价和安装范围后再报价。']
];
const performance = /\b(?:stop(?! by\b)|delay|slow|prevent|resist|deter|block|withstand|survive|hold off|keep|protect|guard|reduce|hold|retain)(?:s|ing|ed)? [^.!?]{0,38}(?:entry|impact|forcible|burglars?|intrud(?:ers?|ing|e)?|thief|thieves|attack|hammer|blow|break ?in|robbers?|theft|injur(?:y|ies)|loss|glass|shard|fragment|heat|energy)/;
function check(item, text) {
  if (item?.desk !== 'security' && !routing.matches(item)) return '';
  const t=String(text||'').normalize('NFKC').replace(/[\u200b-\u200d]/g,'').replace(/[-–—\s]+/g,' ').toLowerCase();
  const notice = (match, reason) => '窗膜回复未发送。触发内容「' + match[0] + '」。' + reason;
  for (const [pattern, reason] of rules) {
    const match = t.match(pattern);
    if (match) return notice(match, reason);
  }
  // Mask only the retention verb. Other claims, even in the same sentence, still apply.
  const reviewed = t.replace(retention, phrase => phrase.replace(/\b(?:hold|keep)\b/, '____'));
  const match = reviewed.match(performance);
  return match ? notice([t.slice(match.index, match.index + match[0].length)], '请避免承诺具体效果。描述碎玻璃时可用 “may help hold broken glass together”。') : '';
}
function draft(last) {
 const t=String(last||'').toLowerCase();
 const incident=/injur|lawsuit|lawyer|refund|claim|complaint|hurt|emergency|broke in|broken into|失窃|受伤|索赔/.test(t);
 const pairs=[];
 if(incident) return {englishReplyText:'',chineseReplyText:'',disposition:'needs_human',riskLevel:'high',note:'事故、索赔或争议。停止销售跟进，保存原始记录并交负责人、保险方及律师审核。'};
 if(/safe|secur|test|entry|bullet|hammer|break|burglar|warrant|insur|impact|guarantee|intrud|video|strong|砸|入侵|侵入|防弹|保险/.test(t)) pairs.push(['Glass can still break and someone may still get in. Our simulated scenes are illustrations only. We cannot promise any resistance time, number of impacts, financial compensation or insurance coverage.','玻璃仍可能破碎，人员仍可能进入。模拟画面仅作示意。无法承诺抵抗时长、撞击次数、防止损失或保险赔付。']);
 if(/install|process|安装/.test(t))pairs.push(['Before work, confirm the exact film, glass, frame, attachment method, installer, warranty and care instructions in writing.','施工前请书面确认膜型号、玻璃、边框、固定方式、安装方、保修和养护说明。']);
 if(/price|cost|quote|how much|\$|报价|价格/.test(t))pairs.push(['We need the pane sizes and project scope before confirming an itemized price. If you saw an earlier offer, please share it so we can review it with you.','需核对玻璃尺寸和项目范围后才能确认分项价格。若看到此前的优惠，请提供以便核对。']);
 if(/heat|uv|solar|energy|隔热/.test(t))pairs.push(['We can review product data for your glass. We cannot promise a temperature drop or savings.','可针对玻璃核对产品资料，无法承诺降温幅度或节省金额。']);
 if(/call|phone|回电/.test(t))pairs.push(['If you would like a call about this inquiry, please confirm permission and share your number and preferred Pacific time. Messaging is fine too.','如希望电话沟通本次咨询，请明确同意回电并留下号码和太平洋时间段，也可继续私信。']);
 if(!pairs.length)pairs.push(['Thanks for contacting QUAD. Is this for a home or business? What would you like to know about your windows?','感谢联系 QUAD。请问是住宅还是商业场所？想了解哪些窗户问题？']);
 if(!/call|phone|回电/.test(t))pairs.push(['If convenient, send your ZIP code and a photo of the window and frame without personal details.','如方便，请提供邮编及不含个人信息的窗户和边框照片。']);
 return {englishReplyText:pairs.map(p=>p[0]).join(' '),chineseReplyText:pairs.map(p=>p[1]).join(''),riskLevel:'medium',disposition:'needs_human',note:'按客户原问题人工审核，未核实的性能、报价及保险不作承诺。'};
}
module.exports={check,draft};
