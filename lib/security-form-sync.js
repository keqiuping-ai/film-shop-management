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
      if (!after && token !== config.pageAccessToken && config.pageAccessToken && [100,190,200,10].includes(body.error?.code)) {
        return pull(config,config.pageAccessToken,paramsFor,save);
      }
      return false;
    }
    const valid = body.data.filter(l=>/^\d+$/.test(l.id) && (!l.form_id || l.form_id===form) && Array.isArray(l.field_data) && l.field_data.length);
    if(valid.length!==body.data.length) console.warn('Security form incomplete records',body.data.length-valid.length);
    save(valid.map(l=>({...l,form_id:form})));
    after = body.paging?.next && body.paging.cursors?.after;
    if(body.paging?.next && !after) throw Error('missing cursor');
    if(after && seen.has(after)) throw Error('paging loop');
    seen.add(after);
  } while(after);
  return true;
}
// Only log access checks. Never log Meta responses, credentials or field values.
async function diagnose(config,token,paramsFor) {
  const checks = [['me','id'],[page+'/leadgen_forms','id'],['me/permissions','permission,status']];
  for(const [path,fields] of checks) {
    const params=paramsFor(config,path.startsWith('me') ? config.pageAccessToken : token);
    params.set('fields',fields);
    if(path!== 'me') params.set('limit','100');
    const res=await fetch(`${config.graphBaseUrl}/${config.graphVersion}/${path}?${params}`,{redirect:'error',signal:AbortSignal.timeout(8000)});
    const body=await res.json();
    const match=path==='me' ? (body.id==='61594182097425' || body.id===page) :
      body.data?.some(x=>x.id===form || (x.permission==='leads_retrieval' && x.status==='granted'));
    console.warn('Security form scope',path,res.status,Number(body.error?.code||0),Boolean(match));
  }
}
module.exports={pull,page,form,diagnose};
