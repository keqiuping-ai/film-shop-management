'use strict';
const page = '475145269022890';
const form = '1191740383352205';
const estimate = '30595715170029595';
async function pull(config,token,paramsFor,save) {
  const results = await Promise.allSettled([estimate,form].map(id=>pullForm(config,token,paramsFor,save,id)));
  return results.every(result=>result.status==='fulfilled' && result.value===true);
}
async function pullForm(config,token,paramsFor,save,form) {
  let after = '';
  const seen = new Set();
  do {
    const params = paramsFor(config,token);
    params.set('fields','id,created_time,field_data');
    params.set('limit','100');
    if (after) params.set('after',after);
    const response = await fetch(`${config.graphBaseUrl}/${config.graphVersion}/${form}/leads?${params}`,{redirect:'error',signal:AbortSignal.timeout(12000)});
    const body = await response.json();
    if (!response.ok || !Array.isArray(body.data)) {
      console.warn('Security form read failed',response.status,Number(body.error?.code),Number(body.error?.error_subcode||0));
      if (!after && token !== config.pageAccessToken && config.pageAccessToken && [100,190,200,10].includes(body.error?.code)) {
        return pullForm(config,config.pageAccessToken,paramsFor,save,form);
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
  const checks = [['me','id'],[page+'/leadgen_forms','id'],['me/accounts','id,tasks']];
  for(const [path,fields] of checks) {
    const params=paramsFor(config,path.startsWith('me') ? config.pageAccessToken : token);
    params.set('fields',fields);
    if(path!== 'me') params.set('limit','100');
    const res=await fetch(`${config.graphBaseUrl}/${config.graphVersion}/${path}?${params}`,{redirect:'error',signal:AbortSignal.timeout(8000)});
    const body=await res.json();
    const match=path==='me' ? (body.id==='61594182097425' || body.id===page) :
      body.data?.some(x=>x.id===form || x.id===page);
    const required=String(body.error?.message||'').match(/\b(?:[a-z]+_[a-z_]+|ADVERTISE|ANALYZE|MANAGE|ADMINISTRATE|advertiser|admin|administrator)\b/g)||[];
    const known=['pages_manage_ads','pages_read_engagement','pages_manage_metadata','leads_retrieval','ads_management','ads_read','pages_show_list','ADVERTISE','ANALYZE','MANAGE','ADMINISTRATE','advertiser','admin','administrator'];
    console.warn('Security form requirements',required.filter(x=>known.includes(x)).join(','),body.data?.find(x=>x.id===page)?.tasks?.filter(t=>known.includes(t)).join(',')||'');
    console.warn('Security form scope',path,res.status,Number(body.error?.code||0),Boolean(match));
  }
}
module.exports={pull,page,form,estimate,diagnose};
