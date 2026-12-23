(() => {
  'use strict';
  const ads = new Map([['120251552997240061','A'],['120251553048500061','B'],['120251561342660061','C']]);
  const website = 'https://quadfilmus.com/security/';
  const meta = 'https://business.facebook.com/latest/inbox?business_id=1984614302050888&asset_id=475145269022890';
  const access = () => {
    const user = window.getQuadCallContext?.()?.user;
    if (!window.getQuadCallContext?.()?.state || !user?.id || user.active===false) return null;
    const site = user.role==='owner' || user.permissions?.websiteMessagesReceive===true;
    const social = window.hasPerm?.('prospectsView');
    return site || social ? {id:user.id,site,social} : null;
  };
  const findAds = row => {
    const event=row.rawPayload?.firstMessagingEvent;
    return ads.get(String(row.homeSecurityAd || event?.referral?.ad_id || event?.postback?.referral?.ad_id || event?.message?.referral?.ad_id || ''));
  };
  function matches(row) {
    if (row.status==='无效') return false;
    if (findAds(row) || /#住宅膜|#HomeSecurity\b/i.test(row.note||'')) return true;
    const text = [row.need,...(row.conversationMessages||[]).filter(m=>m.direction==='inbound'||m.speaker==='customer').map(m=>m.text)].join('\n');
    return /防侵入膜|住宅安全膜|防砸膜|防盗膜|\b(?:security|safety) (?:window |glass )?film\b|\b(?:home|residential|ground[- ]floor) (?:window|glass)|patio doors?|forced entry|quote for my home|can i also reduce heat from the sun/i.test(text);
  }
  function leads(a) {
    const web=a.site ? (window.WebsiteStaff?.securityRows?.() || []).map(r=>({...r,channel:'网站',site:true})) : [];
    const social=a.social ? window.allCustomerCenterRows().filter(matches).map(r=>{
      const ms=(r.conversationMessages||[]).filter(m=>m.direction==='inbound'||m.speaker==='customer');
      return {id:r.id,collection:r._collection,name:r.customer || '客户',channel:(r.source||'客户中心')+(findAds(r)?' · '+findAds(r):''),updated:ms.at(-1)?.timestamp||r.sourceUpdatedAt||r.date,unread:r.newCustomer?1:0,preview:ms.at(-1)?.text||r.need};
    }) : [];
    return web.concat(social).sort((x,y)=>Number(!!y.unread)-Number(!!x.unread)||(Date.parse(y.updated)||0)-(Date.parse(x.updated)||0));
  }
  const make=(tag,text,cls='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=text;return e};
  let pendingLink = location.hash === '#security-inbox';
  let panel, owner, signature, filter='全部';
  function close(){panel?.remove();panel=null;signature=null}
  function show(a,items) {
    if (!panel || owner!==a.id) return;
    const key=JSON.stringify([items,filter,a.site,a.social]);
    if(signature===key)return;
    signature=key;
    const list=panel.querySelector('.qs-list');
    list.replaceChildren();
    const visible=items.filter(r=>filter==='全部'||(filter==='网站'&&r.site)||(filter==='客户中心'&&!r.site)||(filter==='未读'&&r.unread));
    for(const r of visible){
      const btn=make('button','','qs-row');
      const time=new Date(r.updated);
      const head=make('div','');
      head.append(make('strong',(r.unread?'● ':'')+r.name),make('small',Number.isFinite(time.getTime())?time.toLocaleString('zh-CN',{timeZone:'America/Los_Angeles',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):''));
      btn.append(head,make('small',r.channel),make('p',r.preview||'查看会话'));
      btn.onclick=()=>{
        const now=access();
        if(!now || owner!==now.id || !leads(now).some(i=>i.id===r.id&&i.collection===r.collection))return close();
        close();
        if(r.site) window.WebsiteStaff.open(r.id,true);
        else window.openProspectWorkspace(r.collection,r.id,!window.hasPerm('prospectsEdit'));
      };
      list.append(btn);
    }
    if(!visible.length)list.append(make('p','此分类暂无已同步的咨询。Meta 原始私信可从上方入口查看。','qs-empty'));
    panel.querySelectorAll('[data-qs]').forEach(b=>b.setAttribute('aria-pressed',String(filter===b.textContent)));
  }
  function open(){
    const a=access();if(!a)return;
    close();owner=a.id;filter='全部';
    panel=make('dialog','','qs-desk');
    panel.innerHTML=`<style>
    .qs-desk{padding:0;border:0;border-radius:18px;background:#eff5f4;width:min(880px,95vw);max-height:90vh;color:#153631;font:15px/1.5 system-ui;margin:auto}
    .qs-desk::backdrop{background:#0820269c}.qs-desk .qs-head{background:#0b3436;color:white;padding:24px}.qs-head b{font-size:23px;color:white}
    .qs-desk button,.qs-desk a{font:inherit;cursor:pointer;border:none;border-radius:9px;text-decoration:none;padding:9px 13px;background:#fff;color:#10463e;display:inline-block;margin:0}
    .qs-desk .qs-close{float:right;font-size:16px}.qs-desk .qs-links,.qs-desk .qs-tabs{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}
    .qs-desk .qs-links a:first-child{background:#baf4dc}.qs-desk .qs-tabs{padding:0 20px}.qs-desk [aria-pressed=true]{background:#086657;color:white}
    .qs-desk .qs-list{margin:14px 20px;max-height:45vh;overflow:auto}.qs-desk .qs-row{display:block;width:100%;text-align:left;margin:0 0 7px;border:1px solid #d1e3df;padding:15px}
    .qs-desk .qs-row:hover{border-color:#188573}.qs-row div{display:flex;justify-content:space-between}.qs-desk .qs-row small{color:#54736c}.qs-desk .qs-row p{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin:5px 0 0;color:#294540}
    .qs-desk .qs-help,.qs-desk .qs-empty{margin:18px 22px;color:#46675e;font-size:14px}
    </style><div class="qs-head"><button class="qs-close">关闭</button><b>住宅防侵入膜</b><div>拉斯维加斯 · 咨询与跟进</div><div class="qs-links"></div></div><div class="qs-tabs"></div><div class="qs-list"></div><p class="qs-help">网站咨询与客户中心分别回复。系统按广告编号和客户用语筛选已同步记录，请核对需求。客户备注可加 #住宅膜 手动归类。</p>`;
    panel.querySelector('.qs-close').onclick=close;
    panel.oncancel=close;
    const links=panel.querySelector('.qs-links');
    function link(label,url){const l=make('a',label);l.href=url;l.target='_blank';l.rel='noopener noreferrer';links.append(l)}
    link('打开客户咨询页 ↗',website);
    if(a.site){const b=make('button','网站专属收件箱');b.onclick=()=>{close();window.WebsiteStaff.open('',true)};links.append(b)}
    if(a.social)link('Meta 原始私信 ↗',meta);
    for(const label of ['全部','未读',...(a.site?['网站']:[]),...(a.social?['客户中心']:[])]){
      const b=make('button',label);b.dataset.qs=label;b.onclick=()=>{filter=label;sync()};panel.querySelector('.qs-tabs').append(b)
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
      tile.querySelector('strong').textContent='住宅防侵入膜'+(n?' · '+n+' 未读':'');
      tile.querySelector('small').textContent='独立咨询与聊天 · '+items.length+' 条会话';
    }
    show(a,items);
    if (pendingLink && grid) { pendingLink=false; open(); }
  }
  window.QuadSecurity={open,sync};
  const view=document.getElementById('view');
  if(view)new MutationObserver(sync).observe(view,{childList:true});
  setInterval(sync,5000);
  sync();
})();
