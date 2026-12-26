// Dedicated QUAD staff view. Only the API can grant access or change order state.
(() => {
  'use strict';
  if (window.QuadPetOrders) return;
  const statuses = {
    all: '全部订单', inquiry_received: '设计询价', awaiting_payment: '等待付款', awaiting_photos: '待补资料',
    photos_under_review: '照片待检查', designing: '设计中', awaiting_approval: '待客户确认', approved: '样稿已确认',
    in_production: '制作中', shipped: '已发货', completed: '已完成', canceled: '已取消', refunded: '退款及部分退款'
  };
  const payments = { unpaid: '未付款', paid: '已付款', refunded: '已退款', partially_refunded: '部分退款', pending:'支付确认中' };
  const covers = { driver: '驾驶侧前门', passenger: '副驾侧前门', both: '左右前门 · 2 张' };
  const placement = o => o.doorLayout === 'mirrored_pair' ? '左右前门对称套装 · 共 2 张' : pretty(covers,o.coverage);
  const styles = { portrait: 'Santa Pet Portraits', retro: 'Christmas Pet Portraits', pop: 'Christmas Record Design', tribute: 'Baseball Pet Design' };
  const v1Styles = { portrait: 'Santa Pet Portraits', retro: 'Antler Pet Portraits', pop: 'Winter Pet Portraits', tribute: 'Classic Pet Portraits' };
  const fmt = new Intl.NumberFormat('en-US', { style:'currency', currency:'USD' });
  const clock = new Intl.DateTimeFormat('zh-CN', { timeZone:'America/Los_Angeles', dateStyle:'medium', timeStyle:'short' });
  const when = value => value && Number.isFinite(Date.parse(value)) ? clock.format(new Date(value)) : '—';
  const amount = cents => Number.isSafeInteger(cents) ? fmt.format(cents / 100) : '—';
  const stage = o => o.deferPhotos && o.paymentStatus === 'paid' && o.status !== 'canceled' ? 'awaiting_photos' : o.status;
  function petPhotosComplete(o, files) {
    const pets = files.filter(f => f.kind === 'pet');
    if (o.petGroups === undefined)
      return [1,2].includes(o.petCount) && pets.length >= o.petCount;
    return o.flow === 'pay_first' && [1,2,3,4].includes(o.petCount) &&
      Array.isArray(o.petGroups) && o.petGroups.length === o.petCount && pets.length <= 5 &&
      o.petGroups.every((pet, i) => pet?.name && Number.isInteger(pet.photoCount) && pet.photoCount > 0 &&
        pets.filter(f => f.petIndex === i + 1 && f.petName === pet.name).length === pet.photoCount) &&
      o.petGroups.reduce((n, pet) => n + pet.photoCount, 0) === pets.length;
  }
  const pretty = (choices, code) => Object.hasOwn(choices, code) ? choices[code] : '待核对';
  const pathFor = id => {
    if (!/^[A-Za-z0-9_-]{1,120}$/.test(String(id || ''))) throw Error('订单或文件编号无效。');
    return encodeURIComponent(id);
  };
  const node = (type, cls, text) => {
    const el = document.createElement(type);
    if (cls) el.className = cls;
    if (text != null) el.textContent = String(text);
    return el;
  };
  const group = (...children) => {
    const el = node('div', 'qp-row'); el.append(...children); return el;
  };
  const button = (label, action, css='') => {
    const el = node('button', 'qp-btn ' + css, label);
    el.type = 'button'; el.addEventListener('click', action); return el;
  };
  function panel(label) {
    const card = node('section', 'qp-panel');
    card.append(node('h3', null, label));
    return card;
  }
  function fields(items) {
    const dl = node('dl', 'qp-fields');
    for (const [name, value, wide] of items) {
      const field = node('div', wide ? 'qp-wide' : '');
      field.append(node('dt', null, name), node('dd', null, value == null || value === '' ? '—' : value));
      dl.append(field);
    }
    return dl;
  }
  function flag(value, kind='') { return node('span', 'qp-flag ' + kind, value); }
  const unpaidDemo = o => o.paymentStatus === 'unpaid' && o.utm_campaign === 'qa_only' && o.utm_content === 'demo_meta_duo02';
  function badges(order) {
    if (unpaidDemo(order)) return [flag('演示 · 未付款','qp-amber'),flag('无需跟进')];
    return [
      flag(pretty(payments, order.paymentStatus), order.paymentStatus === 'paid' ? 'qp-green' : 'qp-amber'),
      flag(pretty(statuses, stage(order)))
    ];
  }
  // Keep page responses, consented visits and orders separate. None is a person count.
  function funnelView(api, authorized) {
    const en = document.documentElement.lang.startsWith('en') || document.querySelector('#langToggle')?.textContent.trim() === '中文';
    const t = (zh, english) => en ? english : zh;
    const timezone = 'America/Los_Angeles';
    const date = new Intl.DateTimeFormat('sv-SE', {timeZone:timezone});
    const local = en ? new Intl.DateTimeFormat('en-US', {timeZone:timezone, dateStyle:'medium', timeStyle:'short'}) : clock;
    const labels = {
      all:t('全部来源','All sources'),
      meta_duo01:t('Meta A · 车门特写','Meta A · Close-up'),
      meta_duo02:t('Meta B · 双门同屏','Meta B · Both doors'),
      meta_duo01_tryon:t('Meta A · 免费预览','Meta A · Free preview'),
      meta_duo02_tryon:t('Meta B · 免费预览','Meta B · Free preview'),
      meta_duo04_tryon:t('Meta D · 一张照片免费预览','Meta D · One photo preview'),
      meta_duo03_tryon:t('Meta C · 免费预览','Meta C · Free preview'),
      tt_duo01:t('TikTok A · 车门特写','TikTok A · Close-up'),
      tt_duo02:t('TikTok B · 双门同屏','TikTok B · Both doors'),
      org_fb:t('Facebook · 自然流量','Facebook · Organic'),
      org_ig:t('Instagram · 自然流量','Instagram · Organic'),
      org_fbc:t('Facebook · 自然流量 C 版 12 秒','Facebook · Organic C 12s'),
      org_igc:t('Instagram · 自然流量 C 版 12 秒','Instagram · Organic C 12s'),
      org_tiktok:t('TikTok · 自然流量','TikTok · Organic'),
      org_yt:t('YouTube · 自然流量','YouTube · Organic'),
      org_pin:t('Pinterest · 自然流量','Pinterest · Organic'),
      org_home:t('QUAD 官网首页','QUAD homepage'),
      org_share:t('好友分享链接','Friend referral link'),
      org_store:t('QUAD 门店二维码','QUAD store QR'),
      org_groomer:t('宠物美容店二维码','Pet groomer QR'),
      org_group:t('Facebook · 社群','Facebook · Groups'),
      other:t('其他或未知来源','Other or unknown')
    };
    function picker(name, options) {
      const el = node('select');
      el.setAttribute('aria-label', name);
      for (const [key,label] of options) el.add(new Option(label,key));
      return el;
    }
    const period = picker(t('统计日期','Report period'),[
      ['days=1',t('今天','Today')],['days=1&offset=1',t('昨天','Yesterday')],
      ['days=3',t('近 3 天','Last 3 days')],['days=7',t('近 7 天','Last 7 days')]
    ]);
    const source = picker(t('流量来源','Traffic source'),Object.entries(labels));
    // Keep optional demo data out of the comparison and the required live rows.
    const demoLabel = t('演示 · Meta B（不计入投放）','Demo · Meta B (excluded from ad results)');
    const demoOption = new Option(demoLabel,'demo');
    const root = node('section','qp-funnel');
    const body = node('div');
    const summary = node('span','qp-muted');
    const toolbar = group(period,source,summary);
    toolbar.classList.add('qp-period');
    root.hidden = true;
    root.append(toolbar,body);
    const muted = text => node('p','qp-muted',text);
    const counts = ['responses','loads','views','configure','select','checkout','redirect','errors',
      'orders','sessions','paid','waiting','refunded','cancels','netCents','dropView','dropConfigure','dropCheckout','active',
      'previewOpen','previewReady','previewOrders','previewSessions','previewPaid','previewNetCents'];
    const validRow = row => row && counts.every(k => Number.isSafeInteger(row[k]) && row[k] >= 0);
    let data, sequence = 0;
    function render() {
      if (!data) return;
      const {rows, since, from, to, asOf} = data;
      const day = date.format(new Date(since));
      const available = day <= to;
      const demo = source.value === 'demo';
      const active = rows.find(r => r?.ad === source.value);
      const n = count => count.toLocaleString(en ? 'en-US' : 'zh-CN');
      const measured = count => available ? n(count) : '—';
      const interval = from === to ? to : from + ' – ' + to;
      summary.textContent = interval + t(' · 洛杉矶时间 · 更新至 ',' · Los Angeles · Updated ') + local.format(new Date(asOf));
      if (demo && !validRow(active)) {
        body.replaceChildren(node('p','qp-guidance qp-amber',t('所选日期没有可用的演示数据，请切换日期或来源。','Demo data unavailable. Choose another date or source.')));
        return;
      }
      const grid = node('div','qp-stage-grid');
      const visits = panel(demo ? t('演示访问步骤','Demo visit steps') : t('访问步骤 · 仅统计同意的访问','Visit steps · Opted-in visits'));
      const stages = node('div','qp-stages');
      stages.append(node('span','qp-muted',t('步骤','Stage')),node('span','qp-muted',t('到达次数','Reached')),node('span','qp-muted',t('停在这步','Last step')));
      const steps = [
        [t('打开商品页','Viewed product'),'views','dropView'],
        [t('进入选款或预览','Opened options or preview'),'configure','dropConfigure'],
        [t('点击结账','Clicked checkout'),'checkout','dropCheckout'],
        [t('发起 Stripe 跳转','Started redirect'),'redirect',null]
      ];
      if (demo) steps.splice(2,0,[t('手选款式或门别','Selected style or door'),'select',null]);
      for (const [label,key,drop] of steps) {
        const stage = node('div');
        const track = node('progress');
        track.max = Math.max(1,active.views);
        track.value = active[key];
        track.setAttribute('aria-hidden','true');
        stage.append(node(key === 'select' ? 'b' : 'span',null,label),track);
        stages.append(stage,node('strong',null,measured(active[key])),
          node('span',drop && active[drop] && available ? 'qp-loss' : '',drop ? measured(active[drop]) : '—'));
      }
      const flags = group(
        flag(t('结账报错 ','Checkout errors ') + measured(active.errors),active.errors && available ? 'qp-amber' : ''),
        flag(t('仍在观察 ','Still open ') + measured(active.active))
      );
      if (!demo) flags.prepend(flag(t('手选款式或门别 ','Selected options ') + measured(active.select)));
      visits.append(stages,flags,muted(t('每次访问在每步只计一次。30 分钟没有新操作才标记为停留，无法判断具体离开原因。可沿用默认选项。发起跳转不代表 Stripe 页面已打开。',
        'Each visit counts once per step. Last step is estimated after 30 minutes of inactivity. Visitors may use defaults. Starting a redirect does not confirm Stripe loaded or explain why a visit ended.')));
      const orders = panel(demo ? t('演示订单与收款','Demo orders and payments') : t('订单与收款 · 按下单日','Orders by date created'));
      for (const [label,key] of [
        [t('创建订单','Orders created'),'orders'],[t('已生成 Stripe 结账链接','Stripe links created'),'sessions'],
        [t('有链接，仍未付款','Link issued, unpaid'),'waiting'],[t('从 Stripe 取消并返回','Returned after canceling on Stripe'),'cancels'],
        [t('已全额退款','Fully refunded'),'refunded'],[t('已付款，扣除全额退款单','Paid, excluding full refunds'),'paid'],
        [t('退款后实收 · 含运费和税','Net receipts incl. shipping and tax'),'netCents']
      ]) {
        const item = group(node('span',null,label),node('strong',null,key === 'netCents' ? amount(active[key]) : n(active[key])));
        item.classList.add('qp-count');
        if (key === 'paid' || key === 'netCents') item.classList.add('qp-green');
        orders.append(item);
      }
      if (!demo) orders.append(muted(t('建单和结账链接按订单计，包含未同意统计的访问，也可能包含自动请求，不能当作真人数。取消返回和待付款可重叠，无法据此判断拒付或退出原因。',
        'Orders and Stripe links count orders, including visits without analytics consent and possible automated requests. They cannot confirm unique buyers. Cancellations can overlap unpaid orders. Neither shows a card decline or why someone left.')));
      grid.append(visits,orders);
      const top = group(node('strong',null,t('商品页响应 ','Page responses ') + measured(active.responses)),
        node('strong',null,t('页面运行 ','Store loads ') + measured(active.loads)),
        node('span',null,t('页面启动并取得配置后计为运行。含刷新，尽量排除已知爬虫，隐私设置可能造成漏记。两项均按次统计。',
          'Loads count successful settings requests after startup. Both counts include reloads, filter known bots where possible and may miss privacy-protected traffic.')));
      top.classList.add('qp-response');
      if (day >= from) top.append(node('span',null,t('网页统计始于 ','Website measurement started ') + local.format(new Date(since))));
      if (demo) {
        const notice = node('p','qp-guidance qp-amber',demoLabel + t(' · 演示使用正式 Stripe 结账页，请勿付款。',' · This uses live Stripe Checkout. Do not pay.'));
        body.replaceChildren(notice,top,grid);
        return;
      }
      function comparison(label, columns) {
        const card = panel(label);
        const table = node('table','qp-source-table');
        const head = table.createTHead().insertRow();
        for (const [title] of columns) { const th=node('th',null,title); th.scope='col'; head.append(th); }
        const tbody = table.createTBody();
        for (const ad of Object.keys(labels)) {
          const row = rows.find(r => r?.ad === ad);
          const tr = tbody.insertRow();
          if (row === active) tr.className = 'qp-current-source';
          const name = node('th',null,labels[ad]); name.scope='row'; tr.append(name);
          for (const [title,key,format=measured] of columns.slice(1)) {
            const cell = tr.insertCell();
            cell.dataset.label = title;
            cell.textContent = format(row[key]);
          }
        }
        card.append(table);
        return card;
      }
      const previews = comparison(t('免费预览与后续订单','Free previews and subsequent orders'),[
        [t('来源','Source'),'ad'],[t('打开预览','Opened'),'previewOpen'],[t('生成预览','Rendered'),'previewReady'],
        [t('预览后下单','Orders'),'previewOrders',n],[t('生成结账链接','Stripe links'),'previewSessions',n],
        [t('预览后实付','Paid'),'previewPaid',n],[t('退款后实收','Net USD'),'previewNetCents',amount]
      ]);
      previews.append(muted(t('打开和生成分别按同意统计的访问去重。后四列仅计带有已预览标记的订单，按下单日统计，已包含在总订单中。实付不含全额退款单。不同访问不会关联到同一人。',
        'Opens and renders count distinct opted-in visits per step. The last four columns cover orders marked as previewed, by order date. They are included in order totals. Paid excludes full refunds. Visits are not linked across sessions.')));
      const sources = comparison(t('各来源对比','Compare sources'),[
        [t('来源','Source'),'ad'],[t('响应','Served'),'responses'],[t('运行','Loads'),'loads'],[t('访问','Visits'),'views'],
        [t('选款或预览','Options'),'configure'],[t('点结账','Checkout'),'checkout'],[t('实付单','Paid'),'paid',n]
      ]);
      sources.append(muted(t('免费渠道只统计带对应标记的链接。未标记或无法识别的访问归入其他或未知来源。转发后仍可能保留原链接的标记。',
        'Free channels count tagged links only. Untagged or unrecognized visits appear under Other or unknown. Forwarded links may retain their original tags.')));
      body.replaceChildren(top,previews,grid,sources);
    }
    async function load() {
      const seq = ++sequence;
      data = null;
      summary.textContent = '';
      body.replaceChildren(node('p','qp-empty',t('正在读取统计…','Loading report…')));
      try {
        const result = await api('/funnel?' + period.value);
        if (seq !== sequence || !authorized()) return;
        if (!Array.isArray(result.rows) || !Object.keys(labels).every(ad => validRow(result.rows.find(r => r?.ad === ad))) ||
          ![result.asOf,result.since,result.from,result.to].every(d => Number.isFinite(Date.parse(d)))) throw Error();
        if (!demoOption.parentNode && validRow(result.rows.find(r => r?.ad === 'demo'))) source.add(demoOption);
        data = result;
        render();
      } catch {
        if (seq !== sequence || !authorized()) return;
        data = null;
        body.replaceChildren(node('p','qp-note qp-error',t('统计暂时无法读取，请刷新重试。','Report unavailable. Refresh to retry.')));
      }
    }
    period.onchange = load;
    source.onchange = render;
    return {root,load,t};
  }
  // Callback requests are not orders. Fetch only their count until staff open this pane.
  function callbackView(api, authorized, t, onToggle) {
    const root = node('section','qp-callbacks');
    root.hidden = true;
    const toggle = button('', onToggle, 'qp-callback-toggle');
    const pending = button('', () => load('pending'));
    const done = button(t('已处理','Handled'), () => load('done'));
    const stamp = node('span','qp-muted');
    const bar = group(pending,done,stamp);
    const message = node('p','qp-muted');
    message.setAttribute('role','status');
    const list = node('div','qp-callback-list');
    const pages = group();
    pages.classList.add('qp-pages');
    root.append(bar,node('p','qp-guidance',t(
      '客户仅申请一次关于宠物车贴的人工回电。拨号前请刷新，处理后立即标记，避免重复联系。请勿发送营销短信。',
      'Each request covers one manual call about pet decals. Refresh before calling and mark it handled right away. No marketing texts.'
    )),message,list,pages);
    const entry = {home:t('首页','Home'),preview:t('免费预览','Free preview'),checkout:t('结账','Checkout')};
    const doors = t(covers,{both:'Both front doors',driver:'Driver’s front door',passenger:'Passenger’s front door'});
    const local = t(clock,new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',dateStyle:'medium',timeStyle:'short'}));
    const displayDate = value => value && Number.isFinite(Date.parse(value)) ? local.format(new Date(value)) : '—';
    let sequence = 0, saving = false, count, status = 'pending', cursors = [];
    function badge(value) {
      count = Number.isSafeInteger(value) && value >= 0 ? value : undefined;
      const suffix = ' (' + (count ?? '—') + ')';
      pending.textContent = t('待回电','Pending') + suffix;
      toggle.textContent = root.hidden ? t('待回电','Callbacks') + suffix : t('返回订单','Back to orders');
      toggle.classList.toggle('qp-has-calls',root.hidden && count > 0);
      toggle.setAttribute('aria-expanded',String(!root.hidden));
    }
    async function checkCount() {
      if (!root.hidden) return;
      const seq = ++sequence;
      try {
        const data = await api('?count=1');
        if (seq === sequence && authorized()) badge(data.pendingCount);
      } catch {
        if (seq === sequence && authorized()) badge();
      }
    }
    function show(open) {
      ++sequence;
      root.hidden = !open;
      list.replaceChildren();
      pages.replaceChildren();
      message.textContent = stamp.textContent = '';
      badge(count);
      if (open) load('pending');
    }
    function renderRow(row, last) {
      const card = node('article','qp-callback-card');
      const handled = row.status === 'done';
      const phone = handled ? '••• ••• ' + row.phone.slice(-4) :
        row.phone.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, '+1 ($1) $2-$3');
      const who = node('div','qp-callback-who');
      who.append(node('strong',null,phone),node('span','qp-muted',t('申请于 ','Requested ') + displayDate(row.createdAt)));
      const details = node('div','qp-callback-details');
      details.append(node('strong',null,[styles[row.template] || t('款式未选','No style selected'),
        doors[row.coverage] || t('车门未选','No doors selected')].join(' · ')),
        node('span','qp-muted',t('入口 · ','Source · ') + (entry[row.entry] || '—')));
      card.append(who,details);
      if (handled) {
        card.append(node('span','qp-muted',t('已处理 · ','Handled · ') + displayDate(row.handledAt)));
      } else {
        const mark = button(t('标记已处理','Mark handled'),async () => {
          if (saving || !authorized() || !list.contains(card)) return;
          if (!window.confirm(t('确认已处理尾号 ' + row.phone.slice(-4) + ' 的回电申请？此操作会移出待回电列表。',
            'Mark the request ending in ' + row.phone.slice(-4) + ' as handled? It will leave the pending list.'))) return;
          saving = pending.disabled = done.disabled = toggle.disabled = true;
          list.replaceChildren();
          pages.replaceChildren();
          message.textContent = t('正在保存…','Saving…');
          let confirmed = false;
          try {
            const result = await api('/' + pathFor(row.id),{method:'PATCH',body:JSON.stringify({status:'done'})});
            confirmed = result.ok === true;
          } catch { /* No automatic write retries. Require a fresh read before another call. */ }
          finally { saving = pending.disabled = done.disabled = toggle.disabled = false; }
          if (!authorized()) return;
          if (!confirmed) {
            badge();
            message.textContent = t('处理状态未确认。请刷新核对，暂勿重复回电。','Status unknown. Refresh to verify before calling again.');
            return;
          }
          load('pending',last ? cursors.slice(0,-1) : cursors,t('已标记处理。','Marked as handled.'));
        },'qp-primary');
        card.append(mark);
      }
      return card;
    }
    async function load(filter, stack=[], notice='') {
      if (root.hidden || saving) return;
      const seq = ++sequence;
      status = filter;
      cursors = stack;
      pending.setAttribute('aria-pressed',String(filter === 'pending'));
      done.setAttribute('aria-pressed',String(filter === 'done'));
      const query = new URLSearchParams({status:filter,limit:'30'});
      if (stack.length) query.set('cursor',stack.at(-1));
      list.replaceChildren();
      pages.replaceChildren();
      stamp.textContent = '';
      message.textContent = t('正在读取回电申请…','Loading requests…');
      root.scrollTop = 0;
      try {
        const data = await api('?' + query);
        if (seq !== sequence || !authorized()) return;
        const {callbacks,pendingCount,nextCursor} = data;
        if (!Number.isSafeInteger(pendingCount) || pendingCount < 0 || !Array.isArray(callbacks) ||
            !callbacks.every(row=>row?.status===filter && typeof row.phone==='string' &&
              (filter==='done' ? /^\d{4}$/ : /^\+1\d{10}$/).test(row.phone) && row.id != null) ||
            (nextCursor != null && !/^\d+$/.test(nextCursor))) throw Error();
        badge(pendingCount);
        stamp.textContent = t('洛杉矶时间 · 刷新于 ','Los Angeles · Updated ') + local.format(new Date());
        if (!callbacks.length && stack.length) return load(filter,stack.slice(0,-1),notice);
        message.textContent = notice;
        if (!callbacks.length) {
          list.append(node('p','qp-empty',filter==='pending' ? t('暂无待回电申请','No pending requests') : t('暂无已处理申请','No handled requests')));
          return;
        }
        list.append(...callbacks.map(row=>renderRow(row,callbacks.length===1)));
        if (stack.length || nextCursor) {
          const prev = button(t('上一页','Previous'),()=>load(filter,stack.slice(0,-1)));
          const next = button(t('下一页','Next'),()=>load(filter,[...stack,nextCursor]));
          prev.disabled = !stack.length; next.disabled = !nextCursor;
          pages.append(prev,node('span','qp-muted',t('第 '+(stack.length+1)+' 页','Page '+(stack.length+1))),next);
        }
      } catch {
        if (seq !== sequence || !authorized()) return;
        badge();
        message.textContent = t('回电记录暂时无法读取，请刷新后再联系客户。','Requests unavailable. Refresh before calling.');
      }
    }
    badge();
    return {root,toggle,show,checkCount,refresh:()=>load(status)};
  }
  const errorLabels = {
    link_unavailable: '此订单暂时不能找回链接，请核对订单、付款状态和原始下单时间。',
    proof_locked: '当前状态不能上传样稿，请刷新核对。', approval_required: '请先确认收款且最新版样稿已获客户批准。',
    tracking_required: '请填写承运商和单号。', invalid_photo: '请上传 JPG、PNG 或 WebP 样稿，每张不超过 10 MB。',
    missing_photos: '等待客户补齐照片和车型。', order_changed: '订单已变更，请刷新后再操作。',
    order_not_found: '找不到订单或无权限。', rate_limited: '操作过于频繁，稍后再试。'
  };
  let active;
  function start(identity) {
    const initial = identity();
    if (!initial || active) return;
    const dialog = node('dialog', 'quad-pet');
    dialog.setAttribute('aria-label', '宠物车贴订单工作台');
    const abort = new AbortController();
    const urls = new Set();
    const detail = node('section','qp-detail');
    const rows = node('div','qp-rows');
    const side = node('section','qp-list');
    const content = node('div','qp-columns');
    const feedback = node('div','qp-note');
    feedback.setAttribute('role','status');
    feedback.hidden = true;
    let busy = false, request = 0, revision = 0, selected = '', records = [];
    let offset = 0, next = null, history = [], config = {}, dirty = false;
    let savedFilter = 'all', savedTerm = '';
    let viewer;
    function authorized() {
      const current = identity();
      return !abort.signal.aborted && current?.userId === initial.userId && current.token === initial.token;
    }
    function clean() {
      revision++;
      viewer?.close();
      for (const url of urls) URL.revokeObjectURL(url);
      urls.clear();
    }
    function close(force = false) {
      if (abort.signal.aborted) return;
      if (!force && (busy || !discard())) return;
      abort.abort();
      clearInterval(authTimer);
      clean();
      dialog.close();
      dialog.remove();
      active = undefined;
    }
    const checkAccount = () => { if (!authorized()) close(true); };
    active = { checkAccount, close };
    const authTimer = setInterval(checkAccount, 1500);
    window.addEventListener('pagehide', () => close(true), { once:true, signal:abort.signal });
    dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
    function discard() { return !dirty || window.confirm('有未保存的样稿或物流信息，放弃更改？'); }
    function note(text='', error=false) {
      feedback.hidden = !text;
      feedback.classList.toggle('qp-error', error);
      feedback.textContent = text;
    }
    const api = (suffix,init,binary) => adminRequest('orders',suffix,init,binary);
    async function adminRequest(resource,suffix,init={},binary=false) {
      if (!authorized()) { close(true); throw Error('登录状态已变更。'); }
      const headers = { Authorization: 'Bearer ' + initial.token };
      if (typeof init.body === 'string') headers['Content-Type'] = 'application/json';
      const timeout = new AbortController();
      const stop = () => timeout.abort();
      abort.signal.addEventListener('abort',stop,{once:true});
      const timer = setTimeout(stop, init.body instanceof FormData || binary ? 90000 : 30000);
      try {
        const response = await fetch('/api/pet/admin/' + resource + suffix, {
          ...init, credentials:'same-origin', mode:'same-origin', redirect:'error', cache:'no-store',
          referrerPolicy:resource==='callbacks' ? 'origin' : 'no-referrer', headers, signal:timeout.signal
        });
        if (response.status === 401 || response.status === 403) {
          close(true);
          window.alert('当前账号无宠物订单权限或登录已过期。');
          throw Error('访问受限。');
        }
        const data = binary && response.ok ? await response.blob() : await response.json().catch(() => null);
        if (!authorized()) { close(true); throw Error('登录状态已变更。'); }
        if (!response.ok || !data) {
          const code = data?.error?.code;
          throw Error(Object.hasOwn(errorLabels, code) ? errorLabels[code] : '操作未确认，请刷新核对订单。');
        }
        return data;
      } catch (error) {
        if (timeout.signal.aborted) throw Error('请求超时或已取消，请刷新核对。');
        throw error;
      } finally {
        clearTimeout(timer);
        abort.signal.removeEventListener('abort',stop);
      }
    }

    const title = node('h2', null, '宠物车贴订单');
    const indicators = node('div', 'qp-row');
    const report = funnelView(api, authorized);
    const refresh = button('刷新', () => {
      if (!calls.root.hidden) return calls.refresh();
      calls.checkCount();
      return report.root.hidden ? load(offset,history) : report.load();
    });
    const back = button('订单列表', () => content.classList.remove('qp-show-detail'), 'qp-back');
    const reportLabel = report.t('访问与成交','Visits & orders');
    const toggle = button(reportLabel, () => {
      const open = report.root.hidden;
      report.root.hidden = !open;
      calls.toggle.hidden = open;
      content.hidden = indicators.hidden = back.hidden = open;
      dialog.classList.toggle('qp-report-open',open);
      toggle.setAttribute('aria-expanded',String(open));
      title.textContent = open ? reportLabel : '宠物车贴订单';
      toggle.textContent = open ? report.t('返回订单','Back to orders') : reportLabel;
      refresh.textContent = open ? report.t('刷新','Refresh') : '刷新';
      if (open) { report.root.scrollTop = 0; report.load(); }
    });
    toggle.setAttribute('aria-expanded','false');
    const calls = callbackView((suffix,init)=>adminRequest('callbacks',suffix,init),authorized,report.t,()=>{
      const open = calls.root.hidden;
      calls.show(open);
      content.hidden = indicators.hidden = back.hidden = toggle.hidden = open;
      dialog.classList.toggle('qp-callback-open',open);
      title.textContent = open ? report.t('客户回电','Callbacks') : '宠物车贴订单';
      refresh.textContent = open ? report.t('刷新','Refresh') : '刷新';
    });
    const header = group(back, title, indicators, calls.toggle,toggle,refresh,button(report.t('关闭','Close'), () => close()));
    header.classList.add('qp-head');
    const search = node('form','qp-search');
    const term = node('input');
    term.type = 'search'; term.placeholder = '订单号 / 姓名 / 电话 / 邮箱'; term.maxLength = 120; term.autocomplete = 'off';
    term.setAttribute('aria-label', '查询订单');
    const filter = node('select');
    filter.setAttribute('aria-label','按状态筛选');
    for (const [key, label] of Object.entries(statuses)) filter.add(new Option(label, key));
    const submit = button('查询', () => {}, 'qp-primary');
    submit.type = 'submit';
    search.append(term, submit, filter);
    filter.onchange = () => search.requestSubmit();
    search.onsubmit = e => { e.preventDefault(); load(0,[],true); };
    const previous = button('上一页', () => load(history.at(-1), history.slice(0,-1)));
    const following = button('下一页', () => load(next, [...history,offset]));
    const total = node('span','qp-muted');
    const pages = group(previous,total,following); pages.classList.add('qp-pages');
    side.append(search,rows,pages);
    content.append(side,detail);
    dialog.append(header,feedback,content,report.root,calls.root);
    document.body.append(dialog);
    dialog.showModal();
    function updateRows() {
      rows.replaceChildren();
      if (!records.length) rows.append(node('p','qp-empty','没有符合条件的订单'));
      for (const o of records) {
        const item = button('', () => select(o.id, true), 'qp-item');
        item.dataset.order = o.id;
        item.setAttribute('aria-pressed', String(o.id === selected));
        const name = node('strong', null, o.petName || o.name || (o.flow==='pay_first' ? '待结账 · '+pretty(styles,o.template) : '未命名'));
        const price = node('strong', null, o.subtotal == null ? '询价' : amount(o.subtotal));
        const who = node('span','qp-muted',[o.name, placement(o)].filter(Boolean).join(' · '));
        const meta = node('small', 'qp-muted', '#' + o.id.slice(0,8) + ' · ' + when(o.createdAt));
        item.append(group(name,price), who, group(...badges(o)), meta);
        rows.append(item);
      }
      total.textContent = records.length ? (offset+1) + '–' + (offset+records.length) : '0';
      previous.disabled = !history.length; following.disabled = next == null;
    }
    async function load(start, stack, fresh=false) {
      if (busy || !Number.isSafeInteger(start) || start < 0) return;
      if (!discard()) { filter.value = savedFilter; term.value = savedTerm; return; }
      dirty = false;
      const seq = ++request;
      const currentFilter = fresh ? filter.value : savedFilter;
      const query = fresh ? term.value.trim() : savedTerm;
      const keep = !fresh && start === offset ? selected : '';
      clean(); detail.replaceChildren(); rows.replaceChildren(node('p','qp-empty','正在读取订单…'));
      note(); previous.disabled = following.disabled = true;
      try {
        const data = await api('?' + new URLSearchParams({ offset:String(start), q:query, filter:currentFilter }));
        if (seq !== request) return;
        if (!Array.isArray(data.orders)) throw Error('读取订单失败，请重试。');
        records = data.orders;
        config = data.config || {};
        indicators.replaceChildren(
          flag(config.payFirst ? '先付款后补图' : '设计询价'),
          flag(config.acceptingOrders ? '接单开放' : '接单关闭'),
          flag(!config.paymentsEnabled ? '收款关闭' : config.live ? '正式收款' : '测试收款', config.paymentsEnabled && config.live ? 'qp-green' : 'qp-amber'),
          flag(config.emailEnabled ? '邮件已启用' : config.mailReady ? '邮件待启用' : '邮件待授权'),
          flag(config.storageMode === 'cloud' ? '私有云 · ' + (config.storageLimit/1e9) + ' GB' : '本机存储')
        );
        savedTerm = query; savedFilter = currentFilter;
        offset = start; history = stack;
        next = Number.isSafeInteger(data.nextOffset) && data.nextOffset > start ? data.nextOffset : null;
        selected = (records.find(o => o.id === keep) || records[0])?.id || '';
        updateRows();
        if (selected) await select(selected, false);
        else {
          content.classList.remove('qp-show-detail');
          detail.append(node('p','qp-empty','选择订单查看收款、样稿和发货信息。'));
        }
      } catch (error) {
        if (seq !== request || !authorized()) return;
        filter.value = savedFilter;
        rows.replaceChildren(button('重新读取', () => load(start,stack)));
        note(error.message,true);
      }
    }
    async function select(id, navigate) {
      if (busy || !discard()) return;
      dirty = false;
      const seq = ++request;
      selected = id;
      clean();
      if (navigate) content.classList.add('qp-show-detail');
      for (const item of rows.children) item.setAttribute('aria-pressed',String(item.dataset.order === id));
      detail.replaceChildren(node('p','qp-empty','正在读取订单详情…'));
      note();
      try {
        const o = await api('/' + pathFor(id));
        if (seq !== request) return;
        if (o.id !== id) throw Error('订单编号不匹配，请刷新。');
        render(o);
      } catch (error) {
        if (seq === request && authorized()) {
          detail.replaceChildren(button('重试', () => select(id, navigate)));
          note(error.message,true);
        }
      }
    }
    async function change(o, suffix, method, body, message) {
      if (busy || selected !== o.id) return;
      busy = true; note('正在保存…');
      const frozen = Array.from(dialog.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled)'));
      frozen.forEach(el => { el.disabled = true; });
      try {
        const result = await api('/' + pathFor(o.id) + suffix,{method,body});
        const updated = result?.id === o.id ? result : await api('/' + pathFor(o.id));
        if (updated.id !== o.id) throw Error('订单编号不匹配，请刷新核对。');
        dirty = false;
        records = records.map(item => item.id === updated.id ? updated : item);
        updateRows(); render(updated);
        note(message);
      } catch (error) {
        if (authorized()) note('保存未确认。请刷新核对最新状态后再操作。' + error.message, true);
      } finally {
        frozen.forEach(el => { if (el.isConnected && el !== previous && el !== following) el.disabled = false; });
        previous.disabled = !history.length; following.disabled = next == null;
        busy = false;
      }
    }
    function zoom(url, label) {
      const overlay = node('dialog','quad-pet-viewer');
      viewer = overlay;
      const photo = node('img');
      photo.src = url; photo.alt = label;
      overlay.append(group(node('strong',null,label),button('关闭大图',()=>overlay.close())),photo);
      overlay.addEventListener('close',()=>{ overlay.remove(); if (viewer===overlay) viewer = null; });
      document.body.append(overlay);
      overlay.showModal();
    }
    function gallery(o, card) {
      const files = (o.files || []).filter(f => ['pet','vehicle','proof'].includes(f.kind));
      const galleryRev = revision;
      const grid = node('div', 'qp-gallery');
      if (!files.length) grid.append(node('p','qp-muted','暂无图片'));
      for (const f of files) {
        const petNumber = f.kind === 'pet' && [1,2,3,4].includes(f.petIndex) ? f.petIndex : '';
        const label = petNumber ? '宠物 ' + petNumber + ' · ' + f.petName :
          f.kind === 'pet' ? '宠物照' : f.kind === 'vehicle' ? '车门照' : f.id === o.latestProofId ? '最新样稿' : '历史样稿';
        const tile = node('div','qp-file');
        const show = button('查看原图', () => display(false));
        const save = button('下载', () => display(true));
        const caption = node('span', 'qp-muted', f.fileName || label);
        const state = node('span',null,label);
        tile.append(state,caption,group(show,save));
        grid.append(tile);
        let url = '';
        async function display(download) {
          if (busy) return;
          show.disabled = save.disabled = true;
          try {
            if (!url) {
              // Ignore remote URLs in the payload. The staff bearer can go only to this origin and route.
              const blob = await api('/' + pathFor(o.id) + '/files/' + pathFor(f.id),{},true);
              if (galleryRev !== revision) return;
              if (!/^image\/(png|jpe?g|webp)$/i.test(blob.type) || !blob.size || blob.size>10*1024*1024) throw Error('文件类型或大小异常。');
              url = URL.createObjectURL(blob); urls.add(url);
              const img = node('img'); img.src = url; img.alt = label;
              tile.insertBefore(img,caption);
              img.addEventListener('click', () => zoom(url,label));
            }
            if (!download) zoom(url,label);
            else {
              const a = node('a'); a.href = url;
              a.download = o.id + '-' + f.kind + petNumber + '-' + f.id + '.' + (f.contentType?.split('/')[1] === 'png' ? 'png' : f.contentType === 'image/webp' ? 'webp' : 'jpg');
              document.body.append(a); a.click(); a.remove();
            }
          } catch (error) {
            if (galleryRev === revision && authorized()) note(error.message,true);
          } finally { show.disabled = save.disabled = false; }
        }
      }
      card.append(grid);
    }
    function render(o) {
      clean();
      detail.replaceChildren(); detail.scrollTop = 0;
      const headline = group(node('h3',null,o.petName || o.name || '订单详情'),...badges(o));
      detail.append(headline, node('p','qp-muted','#' + o.id + ' · ' + when(o.createdAt) + ' 美西时间'));
      const files = o.files || [];
      const paid = o.paymentStatus === 'paid';
      const proofCurrent = Boolean(o.latestProofId && o.approvedProofId === o.latestProofId &&
        files.some(f => f.kind === 'proof' && f.id === o.latestProofId));
      const complete = !o.deferPhotos && o.vehicleYear && o.vehicleMake && o.vehicleModel &&
        petPhotosComplete(o, files) && Object.hasOwn(covers,o.coverage)
        && files.filter(f => f.kind === 'vehicle').length >= (o.coverage === 'both' ? 2 : 1);
      const refunded = ['partially_refunded','refunded'].includes(o.paymentStatus) || o.refundedCents > 0;
      const locked = !paid || refunded || !complete || ['canceled','completed'].includes(o.status);
      const guidance = refunded ? '退款处理中或已退款，暂停生产及发货，请核对 Stripe 记录。' :
        unpaidDemo(o) ? '演示订单，无需联系客户、生产或发货。请勿在正式 Stripe 结账页付款。' :
        o.status === 'canceled' ? '订单已取消，取消状态不能代替退款记录。' :
        !paid ? '尚未核实付款，不能生产或发货。' :
        o.shippingReview ? '已收款，州名或邮编需人工复核。核实前暂停生产和发货。' :
        !complete ? '等待客户补齐照片及车型，暂不出稿。' :
        o.status === 'completed' ? '订单已完成。' :
        o.status === 'shipped' ? '已发货。确认签收后可完成订单。' :
        o.status === 'in_production' ? '制作并质检。承运商接收后，填写运单并确认发货。' :
        proofCurrent ? '最新版样稿已获客户批准，请核对门别和尺寸后排产。' :
        o.latestProofId ? '等待客户确认最新样稿。更换样稿后，客户须重新确认。' :
        '核对原图和车型，再上传供客户确认的样稿。';
      detail.append(node('div','qp-guidance',guidance));
      if (o.doorLayout === 'mirrored_pair') {
        detail.append(node('div','qp-guidance','双门套装 · 左右前门各 1 张。同一组宠物图案左右对称，名字和文字两侧均须正向。按左右车门照片分别确认尺寸及把手位置。请将两侧排在同一张样稿上供客户确认。'));
      }
      const order = panel('设计与配送');
      order.append(fields([
        ['款式',o.mode==='custom'?'特殊定制':pretty(o.productVersion==='door-duo-v1'?v1Styles:styles,o.template)], ['门别',placement(o)],
        ['宠物数',o.petCount], ['表面与配色',[o.finish==='gloss'?'亮面':o.finish==='matte'?'哑面':o.finish,o.color].filter(Boolean).join(' · ')],
        ['车型',[o.vehicleYear,o.vehicleMake,o.vehicleModel,o.vehicleTrim,o.vehicleColor].filter(Boolean).join(' ') || '待补车型'],
        ['尺寸',[o.size==='extended'&&'加大',o.size==='standard'&&'标准',o.width && '宽 '+o.width+' 英寸', o.height && '高 '+o.height+' 英寸', o.needMeasureHelp&&'需协助测量'].filter(Boolean).join(' · ') || '按车型确认'],
        ['客户备注',o.notes,true],['收件人',o.name],['联系电话',o.phone || (paid && !refunded && o.flow === 'pay_first' && o.email ? '未收到号码，请用订单邮箱联系' : '')],['联系邮箱',o.email],
        ['收货地址',[o.address1,o.address2,o.city,o.state,o.zip].filter(Boolean).join(', '),true],
        ['渠道 / 广告',[o.utm_source,o.utm_medium,o.utm_campaign,o.utm_content].filter(Boolean).join(' / '),true]
      ]));
      if (paid && !refunded && o.flow === 'pay_first' && o.email && !['completed','canceled'].includes(o.status)) {
        if (o.deferPhotos || o.status === 'awaiting_approval') {
          const receipt = o.notifications?.find(n=>o.deferPhotos ? n.kind==='confirmation' :
            n.kind==='proof' && n.revision===o.latestProofId);
          const followUp = o.deferPhotos ? '提醒客户上传照片和车辆资料' : '请客户查看并确认最新样稿';
          const advice = receipt?.state === 'accepted' ? '发信服务已接收通知，尚不能确认收件。无需重复发送。' :
            receipt?.state === 'review' ? '邮件投递情况不明，请先核对已发邮件记录，再决定是否人工联系。' :
            o.emailNoticesEnabled && ['queued','leased','sending','retry'].includes(receipt?.state)
              ? '自动邮件正在处理，稍后刷新查看结果。无需重复发送。'
              : '请人工跟进，' + followUp + '。只联系订单中已核实的邮箱或电话。';
          detail.append(node('p','qp-muted',advice));
        }
        if (initial.owner) {
          const copyLink = button('复制客户专属链接',async () => {
            if (!authorized() || !identity()?.owner || selected !== o.id || busy) return;
            if (!window.confirm('请先核实客户身份。链接可查看照片和确认样稿，只能发给此订单的原付款邮箱 ' + o.email + '。确认复制？')) return;
            const expected = revision;
            copyLink.disabled = true;
            try {
              const result = await api('/' + pathFor(o.id) + '/customer-link',{method:'POST'});
              if (expected !== revision || selected !== o.id || !identity()?.owner) return;
              const link = new URL(result.link);
              if (result.id !== o.id || link.protocol !== 'https:' || link.username || link.password ||
                  link.pathname !== '/pets/' || link.search || !link.hash.startsWith('#order=' + o.id + '&token=') ||
                  !/&token=[a-f0-9]{64}$/.test(link.hash)) throw Error('链接内容异常，未复制。');
              try {
                await navigator.clipboard.writeText(link.href);
                note('已复制专属链接，未发送。请只发给订单原付款邮箱。');
              } catch {
                if (expected === revision && selected === o.id && authorized())
                  window.prompt('请手动复制专属链接，只发给订单原付款邮箱。',link.href);
              }
            } catch (error) { if (expected === revision && authorized()) note(error.message,true); }
            finally { copyLink.disabled = false; }
          });
          detail.append(group(copyLink,node('span','qp-muted','仅老板可复制。请勿代客户批准样稿。')));
        }
      }
      const money = panel('支付与对账 · USD');
      money.append(fields([
        ['商品小计',o.subtotal == null ? '待报价' : amount(o.subtotal)], ['运费',amount(o.shippingCents)],
        ['销售税',amount(o.taxCents)], ['原始实付',amount(o.paymentTotal)],
        ['累计退款',amount(o.refundedCents)],
        ['退款后实收',Number.isSafeInteger(o.paymentTotal) && Number.isSafeInteger(o.refundedCents) ? amount(o.paymentTotal-o.refundedCents) : '—']
      ]));
      const photos = panel('原图和样稿');
      photos.append(node('p','qp-muted',proofCurrent ? '最新版已确认 · '+when(o.approvedAt) : o.latestProofId ? '最新样稿待确认' : '还没有样稿'));
      gallery(o,photos);
      if (!locked && ['photos_under_review','designing','awaiting_approval','approved'].includes(o.status)) {
        const file = node('input'); file.type = 'file'; file.accept='image/jpeg,image/png,image/webp';
        file.setAttribute('aria-label',o.doorLayout === 'mirrored_pair' ? '选择含左右两侧的样稿' : '选择样稿');
        file.onchange = () => { dirty = !!file.files?.length; };
        const upload = button(o.latestProofId ? '更换样稿' : '上传样稿', () => {
          const selectedFile = file.files?.[0];
          if (!selectedFile || !/^image\/(jpeg|png|webp)$/i.test(selectedFile.type) || selectedFile.size>10*1024*1024 || !selectedFile.size)
            return note('请选择一张不超过 10 MB 的 JPG、PNG 或 WebP 样稿。',true);
          if (o.latestProofId && !window.confirm('更换后原确认失效，需要客户重新确认，继续吗？')) return;
          const body = new FormData();
          body.append('file',selectedFile);
          change(o,'/proof','POST',body,'样稿已保存，等待客户确认。请查看本单的通知状态。');
        }, 'qp-primary');
        photos.append(node('p','qp-muted','JPG、PNG、WebP，每张最多 10 MB。'),group(file,upload));
      }
      const delivery = panel('制作与发货');
      const carrier = node('input'), tracking = node('input');
      function patch(status) {
        const payload = { status };
        if (status==='shipped') {
          payload.trackingCarrier = carrier.value.trim();
          payload.trackingNumber = tracking.value.trim();
          if (!payload.trackingCarrier || !payload.trackingNumber) return note('请填写承运商和运单号。',true);
        }
        if (dirty && status!=='shipped' && !discard()) return;
        if (status !== 'designing' && !window.confirm('确认将订单 #' + o.id.slice(0,8) + ' 标记为「' + pretty(statuses,status) + '」？')) return;
        change(o,'','PATCH',JSON.stringify(payload),'已更新订单。请核对当前状态。');
      }
      if (o.trackingNumber || o.trackingCarrier) delivery.append(fields([['承运商',o.trackingCarrier],['运单号',o.trackingNumber]]));
      if (o.status === 'inquiry_received' && o.paymentStatus==='unpaid') delivery.append(button('取消询价',()=>patch('canceled')));
      else if (!locked && o.status==='photos_under_review') delivery.append(button('开始设计',()=>patch('designing')));
      else if (!locked && !o.shippingReview && proofCurrent && o.status==='approved') delivery.append(button('确认开始制作',()=>patch('in_production'),'qp-primary'));
      else if (!locked && proofCurrent && o.status==='in_production') {
        const a = node('label',null,'承运商'), b = node('label',null,'运单号');
        carrier.maxLength = 80; tracking.maxLength = 120;
        carrier.value = o.trackingCarrier || ''; tracking.value = o.trackingNumber || '';
        carrier.oninput = tracking.oninput = () => { dirty = true; };
        a.append(carrier); b.append(tracking);
        delivery.append(group(a,b,button('确认已交寄',()=>patch('shipped'),'qp-primary')));
      } else if (!locked && proofCurrent && o.status==='shipped' && o.trackingNumber)
        delivery.append(button('确认订单完成',()=>patch('completed')));
      else delivery.append(node('p','qp-muted',guidance));
      detail.append(photos,delivery,order,money);
      if (o.notifications?.length) {
        const mail = panel('订单邮件');
        const kinds = {confirmation:'付款与补图链接',proof:'审稿链接'};
        const labels = {queued:'待发送',leased:'准备中',sending:'发送中',retry:'稍后重试',accepted:'发信服务已接收',skipped:'已跳过',failed:'发送失败',review:'结果不明，请核实后再处理'};
        mail.append(fields(o.notifications.map(n=>[(kinds[n.kind]||n.kind)+(n.kind==='proof'&&n.revision!==o.latestProofId?'（旧版）':''), (labels[n.state]||n.state)+' · '+when(n.updatedAt)])));
        detail.append(mail);
      }
    }
    load(0,[]);
    calls.checkCount();
  }
  window.QuadPetOrders = { open:start, checkAccount:()=>active?.checkAccount(), close:()=>active?.close() };
})();
