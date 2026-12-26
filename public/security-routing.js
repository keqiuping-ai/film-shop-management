(() => {
  'use strict';
  const ads = new Map([['120251602513490061','I2'],['120251602520300061','H2'],['120251602523340061','G2'],['120251602411670061','I'],['120251602434240061','G'],['120251602444050061','H'],['120251552997240061','A'],['120251602105230061','A2'],['120251602137090061','D'],['120251602145540061','E'],['120251553048500061','B'],['120251561342660061','C']]);
  const adId = event => [event?.referral,event?.postback?.referral,event?.message?.referral]
    .map(r=>String(r?.ad_id||'')).find(id=>ads.has(id));
  const findAds = row => {
    const event=row.rawPayload?.firstMessagingEvent;
    return ads.get(String(row.homeSecurityAd || row.rawPayload?.lead?.ad_id || row.rawPayload?.webhookChange?.ad_id || event?.referral?.ad_id || event?.postback?.referral?.ad_id || event?.message?.referral?.ad_id || ''));
  };
  const survey = row => !!row && ['G2','H2','I2'].includes(findAds(row));
  function matches(row) {
    if (!row) return false;
    if (findAds(row) || /#住宅膜|#HomeSecurity\b/i.test(row.note||'')) return true;
    const text = [row.need,...(row.conversationMessages||[]).filter(m=>m.direction==='inbound'||m.speaker==='customer').map(m=>m.text)].join('\n');
    return /防入侵膜|防侵入膜|住宅安全膜|防砸膜|防盗膜|\b(?:security|safety) (?:window |glass )?film\b|\b(?:home|residential|ground[- ]floor) (?:window|glass)|patio doors?|forced entry|quote for my home|can i also reduce heat from the sun/i.test(text);
  }
  const api={survey,matches,findAds,adId};
  if(typeof module!=='undefined' && module.exports)module.exports=api;
  else window.QuadSecurityRouting=api;
})();
