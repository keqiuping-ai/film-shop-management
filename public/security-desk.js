(() => {
  'use strict';
  const website = 'https://quadfilmus.com/security/';
  const meta = 'https://business.facebook.com/latest/inbox?business_id=1984614302050888&asset_id=475145269022890';
  const access = () => {
    const user = window.getQuadCallContext?.()?.user;
    if (!window.getQuadCallContext?.()?.state || !user?.id || user.active===false) return null;
    const site = user.role==='owner' || user.permissions?.websiteMessagesReceive===true;
    const social = window.hasPerm?.('prospectsView');
    return site || social ? {id:user.id,site,social} : null;
  };
  const {matches,findAds}=window.QuadSecurityRouting;
  function original(row){
    try{
      const u=new URL(row.profileUrl);
      if(u.origin=== 'https://business.facebook.com' && u.pathname.startsWith('/latest/inbox/') && u.searchParams.get('asset_id')==='475145269022890' && /^\d+$/.test(u.searchParams.get('selected_item_id')))return u.href;
    }catch{}
    return '';
  }
  const zone='America/Los_Angeles';
  const calendar=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
  const clock=new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  function stamp(value) {
    if (!value) return NaN;
    const str=String(value);
    if (/^[0-9]{10,13}$/.test(str)) return Number(str)*(str.length===10?1000:1);
    return Date.parse(str);
  }
  function day(value) {
    if (!Number.isFinite(stamp(value))) return '';
    return /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value) ? value : calendar.format(stamp(value));
  }
  function displayTime(r) {
    const date=day(r.updated);
    if (!date) return '时间未知';
    const hour=date===r.updated?'':' '+clock.format(stamp(r.updated))+' PT';
    return (r.site?'最新消息':r.fallback?'记录日期':'客户来信')+' · '+date+hour;
  }
  function recent(r,today) {
    const diff=(Date.parse(today)-Date.parse(day(r.updated)))/86400000;
    return diff>=0 && diff<14;
  }
  function leads(a) {
    const web=a.site ? (window.WebsiteStaff?.securityRows?.() || []).map(r=>({...r,channel:r.callback?'A2 · 同意回电 · '+r.callback.time+' PT · ZIP '+r.callback.zip:'网站',site:true})) : [];
    const social=a.social ? window.allCustomerCenterRows().filter(r=>r.status!=='无效'&&matches(r)).map(r=>{
      const ms=(r.conversationMessages||[]).filter(m=>m.direction==='inbound'||m.speaker==='customer');
      const latest=ms.filter(m=>Number.isFinite(stamp(m.timestamp))).sort((x,y)=>stamp(y.timestamp)-stamp(x.timestamp))[0];
      const answer=latest?.text||'';
      const requested=window.QuadSecurityRouting.researchPhone?.(r,answer) && /yes[,! .]*call me/i.test(answer);
      if(findAds(r)==='G5' && r.rawPayload?.lead?.form_id==='30595715170029595') return {
        id:r.id,collection:r._collection,estimateForm:true,name:r.customer||'客户',
        channel:'G5 · Meta 表单 · 上门测量与报价',updated:latest?.timestamp||r.sourceCreatedAt||r.date||r.sourceUpdatedAt,
        unread:r.newCustomer?1:0,preview:latest?.text||((r.need||'')+' · 核对回访记录后电话确认服务区域和测量时间，尚未确认预约。')
      };
      const surveyForm=findAds(r)==='G4';
      if(surveyForm) return {id:r.id,collection:r._collection,surveyForm,name:r.customer||'客户',channel:'G4 · Meta 表单 · 调研回电',updated:r.sourceCreatedAt||r.date||r.sourceUpdatedAt,unread:r.newCustomer?1:0,preview:(r.need||'')+' · 人工核实同意及回访记录后仅回电一次，不报价、不接单。'};
      return {id:r.id,collection:r._collection,original:original(r),name:r.customer || '客户',channel:(original(r)?(original(r).includes('IG_MESSAGE')?'Instagram':'Messenger'):(r.source||'客户中心'))+(findAds(r)?' · '+findAds(r)+(window.QuadSecurityRouting.survey?.(r)?(requested?' 调研回电申请 · 核实后仅回访一次 · 不接单':' 调研 · 不接单'):''):''),updated:latest?.timestamp||r.date||r.sourceUpdatedAt,fallback:!latest,unread:r.newCustomer?1:0,preview:latest?.text||ms.at(-1)?.text||r.need};
    }) : [];
    return web.concat(social).sort((x,y)=>Number(!!y.unread)-Number(!!x.unread)||(stamp(y.updated)||0)-(stamp(x.updated)||0));
  }
  const make=(tag,text,cls='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=text;return e};
  let pendingLink = location.hash === '#security-inbox';
  let panel, owner, signature, period='近14天', filter='全部';
  function close(){panel?.remove();panel=null;signature=null}
  function show(a,items) {
    if (!panel || owner!==a.id) return;
    const today=day(Date.now());
    const key=JSON.stringify([today,items,period,filter,a.site,a.social]);
    if(signature===key)return;
    signature=key;
    const list=panel.querySelector('.qs-list');
    list.replaceChildren();
    const visible=items.filter(r=>(period==='全部日期'||(recent(r,today)?period==='近14天':period==='历史'))&&(filter==='全部'||(filter==='网站'&&r.site)||(filter==='表单'&&(r.surveyForm||r.estimateForm))||(filter==='回电'&&r.callback)||(filter==='客户中心'&&!r.site)||(filter==='未读'&&r.unread)));
    for(const r of visible){
      const btn=make('button','','qs-row');
      const head=make('div','');
      head.append(make('strong',(r.unread?'● ':'')+r.name),make('small',displayTime(r)));
      btn.append(head,make('small',r.channel),make('p',r.preview||'查看会话'));
      btn.onclick=()=>{
        const now=access();
        if(!now || owner!==now.id || !leads(now).some(i=>i.id===r.id&&i.collection===r.collection))return close();
        close();
        if(r.site) window.WebsiteStaff.open(r.id,true);
        else window.openProspectWorkspace(r.collection,r.id,!window.hasPerm('prospectsEdit'));
      };
      list.append(btn);
      if(r.callback?.consent && /^\+1\d{10}$/.test(r.callback.phone)){
        const tel=make('a','拨打 '+r.callback.phone);
        tel.href='tel:'+r.callback.phone;
        list.append(tel);
      }
      if(r.original){
        const link=make('a','打开 '+r.name+' 的 Meta 原始对话 ↗');
        link.href=r.original;link.target='_blank';link.rel='noopener noreferrer';list.append(link);
      }
    }
    if(!visible.length)list.append(make('p',period==='近14天'?'此分类近14天暂无已同步的咨询。可在「历史」查看早期或时间未知的记录。':'此分类暂无已同步的咨询。Meta 原始私信可从上方入口查看。','qs-empty'));
    panel.querySelectorAll('[data-qs]').forEach(b=>b.setAttribute('aria-pressed',String(filter===b.textContent||period===b.textContent)));
  }
  function open(){
    const a=access();if(!a)return;
    close();owner=a.id;period='近14天';filter='全部';
    panel=make('dialog','','qs-desk');
    panel.innerHTML=`<style>
    .qs-desk{padding:0;border:0;border-radius:18px;background:#eff5f4;width:min(880px,95vw);max-height:90vh;color:#153631;font:15px/1.5 system-ui;margin:auto}
    .qs-desk::backdrop{background:#0820269c}.qs-desk .qs-head{background:#0b3436;color:white;padding:24px}.qs-head b{font-size:23px;color:white}
    .qs-desk button,.qs-desk a{font:inherit;cursor:pointer;border:none;border-radius:9px;text-decoration:none;padding:9px 13px;background:#fff;color:#10463e;display:inline-block;margin:0}
    .qs-desk .qs-close{float:right;font-size:16px}.qs-desk .qs-links,.qs-desk .qs-tabs{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}
    .qs-desk .qs-links a:first-child{background:#baf4dc}.qs-desk .qs-tabs{padding:0 20px}.qs-desk [aria-pressed=true]{background:#086657;color:white}
    .qs-desk .qs-list{margin:14px 20px;max-height:45vh;overflow:auto}.qs-desk .qs-row{display:block;width:100%;text-align:left;margin:0 0 7px;border:1px solid #d1e3df;padding:15px}
    .qs-desk .qs-row:hover{border-color:#188573}.qs-row div{display:flex;justify-content:space-between;flex-wrap:wrap;gap:4px}.qs-desk .qs-row small{color:#54736c}.qs-desk .qs-row p{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin:5px 0 0;color:#294540}
    .qs-desk .qs-help,.qs-desk .qs-empty{margin:18px 22px;color:#46675e;font-size:14px}
    </style><div class="qs-head"><button class="qs-close">关闭</button><b>防侵入膜</b><div>拉斯维加斯当地时间（PT） · 近14天含今天</div><div class="qs-links"></div></div><div class="qs-tabs qs-period"></div><div class="qs-tabs qs-source"></div><div class="qs-list"></div><p class="qs-help">模拟画面不是实测。不要承诺防盗、防弹、抗击次数、具体时长或保险赔付。签约前核对报价及安装资质。事故转主管。「历史」含时间未知的记录。已同步的广告消息和住宅膜咨询在这里跟进。补录的私信请点原始对话回复。客户备注可加 #住宅膜 手动归类。</p>`;
    panel.querySelector('.qs-close').onclick=close;
    panel.oncancel=close;
    const links=panel.querySelector('.qs-links');
    function link(label,url){const l=make('a',label);l.href=url;l.target='_blank';l.rel='noopener noreferrer';links.append(l)}
    link('打开客户咨询页 ↗',website);
    link('安装前确认书 · 律师审阅稿 ↗','/security/pre-installation-review.pdf');
    if(a.site){const b=make('button','网站专属收件箱');b.onclick=()=>{close();window.WebsiteStaff.open('',true)};links.append(b)}
    if(a.social)link('Meta 原始私信 ↗',meta);
    for(const label of ['近14天','历史','全部日期']){
      const b=make('button',label);b.dataset.qs=label;b.onclick=()=>{period=label;sync()};panel.querySelector('.qs-period').append(b)
    }
    for(const label of ['全部','未读',...(a.site?['网站','回电']:[]),...(a.social?['表单','客户中心']:[])]){
      const b=make('button',label);b.dataset.qs=label;b.onclick=()=>{filter=label;sync()};panel.querySelector('.qs-source').append(b)
    }
    document.body.append(panel);panel.showModal();show(a,leads(a));
  }
  function sync(){
    const a=access(), grid=document.querySelector('#view .module-grid');
    let tile=grid?.querySelector('[data-module="securityDesk"]');
    if(!a || owner!==a.id)close();
    if(!a){tile?.remove();return}
    if(!grid&&!panel)return;
    const items=leads(a);
    if(grid&&!tile){
      tile=make('button','','module-tile');tile.type='button';tile.dataset.module='securityDesk';
      tile.style.cssText='--module-accent:#145b56;--module-accent-2:#298b84;--module-border:#8fc9bd';
      tile.innerHTML='<span class="module-icon">🏡</span><strong></strong><small></small>';tile.onclick=open;
      const anchor=grid.querySelector('[data-module="petOrders"]')||grid.querySelector('[data-module="customerCenter"]');
      if(anchor)anchor.after(tile);else grid.append(tile)
    }
    if(tile){
      const n=items.filter(r=>r.unread).length;
      tile.querySelector('strong').textContent='防侵入膜'+(n?' · '+n+' 未读':'');
      tile.querySelector('small').textContent='独立咨询与聊天 · '+items.length+' 条会话';
    }
    show(a,items);
    if (pendingLink && grid) { pendingLink=false; open(); }
  }
  window.QuadSecurity={open,sync,original};
  const view=document.getElementById('view');
  if(view)new MutationObserver(sync).observe(view,{childList:true});
  setInterval(sync,5000);
  sync();
})();
