'use strict';

// Independent of job applications: no interview, reminder or mail side effects.
function mergeSourcing(current = [], batch, actor, now = new Date().toISOString()) {
  const check = (condition, message = '猎聘资料格式错误') => {
    if (!condition) throw Object.assign(new Error(message), {statusCode:400});
  };
  const str = (v, limit = 300, required = true) => {
    check(typeof v === 'string' && v.length <= limit && (!required || v.trim()));
    return v.trim();
  };
  const date = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().startsWith(d);
  const states = ['verify','linked','waiting','replied','talk','hired','partner','paused','declined','bounce','stop','closed'];
  const terminal = ['hired','partner','paused','declined','bounce','stop','closed'];
  check(Array.isArray(batch) && batch.length && batch.length <= 100);
  const rows = structuredClone(current);
  let changed = 0;
  for (const entry of batch) {
    check(entry && /^[A-Za-z0-9_-]{1,60}$/.test(str(entry.id,60)));
    const id = entry.id;
    const old = rows.find(r=>r.id===id);
    const email = str(entry.email ?? old?.email ?? '',254,false).toLowerCase();
    check(!email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
    const name = str(entry.name ?? old?.name), company = str(entry.company ?? old?.company);
    check(!old || (old.name===name && old.company===company && (!old.email || old.email===email)), '编号与已有人员不符');
    check(!rows.some(r=>r.id!==id && ((email && r.email===email) || (r.name.toLowerCase()===name.toLowerCase() && r.company.toLowerCase()===company.toLowerCase()))),'姓名与公司或邮箱重复，请核对编号');
    const kind = old?.kind ?? entry.kind;
    check(['person','partner'].includes(kind));
    const source = str(entry.source ?? old?.source,1600);
    check(/^https:\/\//i.test(source) && !/\s/.test(source));
    const row = old || {id,name,company,kind,source,role:str(entry.role),note:str(entry.note??'',3000,false),messages:[],history:[]};
    const before = JSON.stringify(row);
    row.email=email;
    let inbound=false;
    check(Array.isArray(entry.messages??[]));
    for (const m of entry.messages??[]) {
      check(m && /^[a-f0-9]{10,32}$/i.test(str(m.id)) && /^[a-f0-9]{10,32}$/i.test(str(m.thread)));
      check(!rows.some(r=>r.id!==id && r.messages.some(x=>x.id===m.id)),'邮件已归属其他人');
      if (row.messages.some(x=>x.id===m.id)) continue;
      check(Number.isFinite(Date.parse(str(m.at,40))) && /(Z|[+-]\d\d:\d\d)$/.test(m.at));
      const from=str(m.from,500),to=str(m.to,1000);
      check(typeof m.outgoing==='boolean','请标注邮件方向 outgoing');
      const outgoing = m.outgoing;
      inbound ||= !outgoing;
      row.messages.push({id:m.id,thread:m.thread,at:new Date(m.at).toISOString(),from,to,subject:str(m.subject,1000,false),body:str(m.body,100000,false),outgoing});
    }
    row.messages.sort((a,b)=>a.at.localeCompare(b.at));
    // Imports may append messages but never silently reset manual decisions.
    if (entry.revision !== undefined) check(entry.revision===(old?.history.length??0),'记录已更新，请刷新后再保存');
    const edit = !old || entry.revision !== undefined;
    if(edit) {
      check(states.includes(entry.status) && !(entry.status==='hired' && kind!=='person') && !(entry.status==='partner' && kind!=='partner'));
      check(row.status!=='stop'||entry.status==='stop','已拒联，不可重新激活');
      row.status=entry.status;
      check(Array.isArray(entry.steps) && entry.steps.length<=20);
      row.steps=entry.steps.map(s=>{
        check(Array.isArray(s) && typeof s[0]==='string' && date(s[0]),'请检查日期');
        return [s[0],str(s[1])];
      }).sort((a,b)=>a[0].localeCompare(b[0]));
      if(terminal.includes(row.status)) row.steps=[];
    }
    if(inbound && !terminal.includes(row.status)){
      row.status='replied';
      row.steps=[];
    }
    if (entry.completedThrough && !terminal.includes(row.status)) {
      check(date(entry.completedThrough) && entry.revision===row.history.length);
      row.steps=row.steps.filter(([day])=>day>entry.completedThrough);
    }
    const memo=edit ? str(entry.memo??'',3000,false) : '';
    if(before!==JSON.stringify(row)||memo){
      row.history.push({at:now,by:actor.name||actor.id,status:row.status,steps:row.steps,memo});
      changed++;
      if(!old) rows.push(row);
    }
  }
  return {rows,changed};
}
module.exports={mergeSourcing};
