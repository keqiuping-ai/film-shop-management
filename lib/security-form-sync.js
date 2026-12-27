'use strict';
const page = '475145269022890';
const form = '1191740383352205';
async function pull(config,token,paramsFor,save) {
  let after = '';
  const seen = new Set();
  do {
    const params = paramsFor(config,token);
    params.set('fields','id,created_time,form_id,ad_id,field_data');
    params.set('limit','100');
    if (after) params.set('after',after);
    const response = await fetch(`${config.graphBaseUrl}/${config.graphVersion}/${form}/leads?${params}`,{redirect:'error',signal:AbortSignal.timeout(12000)});
    const body = await response.json();
    if (!response.ok || !Array.isArray(body.data)) {
      console.warn('Security form read failed',response.status,Number(body.error?.code),Number(body.error?.error_subcode||0));
      return;
    }
    const valid = body.data.filter(l=>/^\d+$/.test(l.id) && (!l.form_id || l.form_id===form) && Array.isArray(l.field_data) && l.field_data.length);
    if(valid.length!==body.data.length) console.warn('Security form incomplete records',body.data.length-valid.length);
    save(valid.map(l=>({...l,form_id:form})));
    after = body.paging?.next && body.paging.cursors?.after;
    if(after && seen.has(after)) throw Error('paging loop');
    seen.add(after);
  } while(after);
}
module.exports={pull,page,form};
