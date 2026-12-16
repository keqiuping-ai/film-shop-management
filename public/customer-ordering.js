window.showOrderCenter = function () {
  showOnlyCustomerScreen('orderCenter');
  window.scrollTo({ top: 0, behavior: 'auto' });
};

window.previewOrderCategory = function (name) {
  if (name === 'Paint Protection Film' || name === '漆面保护膜 PPF') {
    window.showPpfCatalog();
    return;
  }
  if (name === 'Color Change Wrap' || name === '汽车改色膜') {
    window.showColorWrapCatalog();
    return;
  }
  if (name === 'Window Film' || name === '汽车窗膜') {
    window.showWindowFilmCatalog();
    return;
  }
  if (name === 'Architectural Film' || name === '建筑膜') {
    window.showArchitecturalFilmCatalog();
    return;
  }
  const notice = document.getElementById('orderCategoryNotice');
  const title = document.getElementById('orderCategoryNoticeTitle');
  if (!notice || !title) return;
  title.textContent = name;
  notice.classList.remove('hidden');
  notice.scrollIntoView({ behavior: 'smooth', block: 'center' });
};

window.closeOrderCategoryNotice = function () {
  document.getElementById('orderCategoryNotice')?.classList.add('hidden');
};

document.querySelectorAll('#orderCenter .order-category-list article').forEach(article=>{
  const openButton=article.querySelector('button');
  if(!openButton)return;
  article.tabIndex=0;
  article.setAttribute('role','button');
  article.addEventListener('click',event=>{if(!event.target.closest('button'))openButton.click()});
  article.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();openButton.click()}});
});

document.querySelectorAll('#collections .collection-card').forEach(card=>{
  const openButton=card.querySelector('button');
  if(!openButton)return;
  const title=card.querySelector('h3')?.textContent?.trim()||'product category';
  card.tabIndex=0;
  card.setAttribute('role','link');
  card.setAttribute('aria-label',`Explore ${title}`);
  card.addEventListener('click',event=>{if(!event.target.closest('button,a,input,select,textarea'))openButton.click()});
  card.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();openButton.click()}});
});

function requireDealerForCatalogOrder(category){
  if(token&&state?.customer)return true;
  sessionStorage.setItem('quadCustomer.resumeCatalog',category);
  showLogin();
  return false;
}

document.body.insertAdjacentHTML('beforeend', `
  <section id="ppfCatalog" class="ppf-catalog hidden">
    <header class="order-center-header">
      <button class="order-center-brand" onclick="showOrderCenter()"><img loading="lazy" decoding="async" src="/quad-film-icon.png" alt="QUAD FILM"><span><b>QUAD FILM</b><small>PPF 产品订购页</small></span></button>
      <div><button class="order-home-button" onclick="showOrderCenter()">← 返回产品分类</button><button class="order-login-button" onclick="showLogin()">经销商登录</button></div>
    </header>
    <main class="ppf-main">
      <section class="ppf-hero ppf-hero-copy-only">
        <div><span>01 · 漆面保护膜</span><h1>PPF 产品订购</h1><p>根据表面效果和应用需求选择产品。当前为页面设计预览，型号、价格、库存和下单功能尚未连接。</p></div>
      </section>
      <section id="ppfInventoryOrder" class="catalog-inventory-order">
        <div class="window-film-inventory-search"><label>搜索其他车衣库存型号<input id="ppfInventorySearch" type="search" autocomplete="off" placeholder="例如：G18、G20PLUS、DS13S" oninput="searchPpfInventory(this.value)"></label><small>只显示当前可购买且有库存的车衣；价格按当前登录客户的协议价或等级价结算。</small><div id="ppfInventoryResults" class="window-film-inventory-results hidden"></div></div>
        <div class="catalog-inventory-selection"><div><span>快速选货与下单</span><h2 id="ppfInventorySelectedModel">请选择一个库存型号</h2><p id="ppfInventorySelectedDetail">型号、规格和客户价格将自动带入这里</p></div><label>卷材规格<select id="ppfInventorySize" disabled><option value="">选择后自动带入</option></select></label><label>数量<input id="ppfInventoryQty" type="number" min="1" value="1"></label><button type="button" onclick="addPpfInventoryProduct()">＋ 加入购物车</button></div>
      </section>
      <section class="ppf-grid">
        <article><div class="ppf-product-media"><img loading="lazy" decoding="async" src="/assets/ppf-gloss-green-hero-v1.png" alt="绿色高端汽车透明亮面 PPF 镜面光泽效果"></div><div class="ppf-product-copy"><span>透明系列</span><h2>高亮透明 PPF</h2><p>突出原车漆光泽，适用于整车及重点部位的日常防护。</p>${ppfOrderControls('高亮透明 PPF')}</div></article>
        <article><div class="ppf-product-media"><img loading="lazy" decoding="async" src="/assets/ppf-matte-hero-v1.png" alt="深哑光 PPF 的高雾度低反光效果"></div><div class="ppf-product-copy"><span>高雾度系列</span><h2>深哑光 PPF</h2><p>雾度更高、反光更少，呈现均匀柔和、更加纯粹的深哑光效果。</p>${ppfOrderControls('深哑光 PPF')}</div></article>
        <article><div class="ppf-product-media"><img loading="lazy" decoding="async" src="/assets/ppf-satin-hero-v1.png" alt="缎面 PPF 的柔和丝绸光泽效果"></div><div class="ppf-product-copy"><span>轻雾度系列</span><h2>缎面 PPF</h2><p>保留细腻的柔和光泽，比亮面低调、比深哑光更有层次和质感。</p>${ppfOrderControls('缎面 PPF')}</div></article>
        <article><div class="ppf-product-media"><img loading="lazy" decoding="async" src="/assets/quad-f1-installation-process.jpg" alt="汽车重点部位 PPF"></div><div class="ppf-product-copy"><span>专项保护系列</span><h2>重点部位保护膜</h2><p>适用于前保险杠、引擎盖、后视镜、门边及其他高风险区域。</p>${ppfOrderControls('重点部位保护膜')}</div></article>
        <article><div class="ppf-product-media"><img loading="lazy" decoding="async" src="/assets/yacht-protection-film-ppf.jpg" alt="游艇 PPF"></div><div class="ppf-product-copy"><span>船艇应用系列</span><h2>游艇表面保护膜</h2><p>针对游艇高光漆面、胶衣及高频接触区域的专业保护方案。</p>${ppfOrderControls('游艇表面保护膜')}</div></article>
      </section>
      <section id="ppfSelectedList" class="window-film-selected-list hidden"><header><div><span>当前订单</span><h2>PPF 订购清单</h2></div><b id="ppfSelectedCount">0 项</b></header><div id="ppfSelectedRows"></div><button onclick="showDealerCheckout()">查看购物车并去结账 →</button><p>当前为页面设计预览，不查询实时库存、不扣减库存，也不会生成正式订单。</p></section>
    </main>
  </section>
`);

const colorWrapSamples = [
  ['CW-001','珍珠白','Pearl White','#eeeae0','gloss','亮光'],
  ['CW-002','曜石黑','Obsidian Black','#111315','gloss','亮光'],
  ['CW-003','赛道红','Racing Red','#b91822','gloss','亮光'],
  ['CW-004','迈阿密蓝','Miami Blue','#23aeda','gloss','亮光'],
  ['CW-005','翡翠绿','Emerald Green','#0b654d','gloss','亮光'],
  ['CW-006','日落橙','Sunset Orange','#e45c21','gloss','亮光'],
  ['CW-007','战斗灰','Nardo Gray','#85898a','satin','缎面'],
  ['CW-008','冰川银','Glacier Silver','#bfc3c4','satin','缎面'],
  ['CW-009','午夜蓝','Midnight Blue','#172b50','satin','缎面'],
  ['CW-010','沙漠金','Desert Gold','#b59256','satin','缎面'],
  ['CW-011','哑光黑','Matte Black','#252627','matte','哑光'],
  ['CW-012','军绿色','Military Green','#59624a','matte','哑光'],
  ['CW-013','薰衣草紫','Lavender Purple','#9a83b8','gloss','亮光'],
  ['CW-014','樱花粉','Sakura Pink','#e6a2af','gloss','亮光'],
  ['CW-015','电光黄','Electric Yellow','#e5dd28','gloss','亮光'],
  ['CW-016','香槟金','Champagne Gold','#c9ae79','satin','缎面']
];

const customWrapPatterns = [
  ['R-01','石墨灰 · 黄色双条纹','Graphite · Yellow Twin Stripes','racing-01.webp'],
  ['R-02','冰蓝 · 米白中置条纹','Ice Blue · Ivory Center Stripe','racing-02.webp'],
  ['R-03','黑白几何 · 77号','Black & White Geometry · No. 77','racing-03.webp'],
  ['R-04','青白斜切 · 06号','Teal & White Diagonal · No. 06','racing-04.webp'],
  ['R-05','薄荷绿 · 白色双条纹','Mint Green · White Twin Stripes','racing-05.webp'],
  ['R-06','紫白碎片几何','Purple & White Fragment Geometry','racing-06.webp'],
  ['R-07','黑黄竞速双线','Black & Yellow Racing Twin Lines','racing-07.webp'],
  ['R-08','黑白三角拼接','Black & White Triangle Geometry','racing-08.webp'],
  ['R-09','明黄 · 黑色中轴线','Bright Yellow · Black Centerline','racing-09.webp'],
  ['R-10','墨绿 · 双线拉花','Dark Green · Twin-Line Graphics','racing-10.webp'],
  ['R-11','灰蓝 · 白色纵向条纹','Gray Blue · White Longitudinal Stripes','racing-11.webp'],
  ['R-12','黑青轮廓勾边','Black & Teal Contour Lines','racing-12.webp'],
  ['R-13','黄黑动感侧纹','Yellow & Black Dynamic Side Graphics','racing-13.webp'],
  ['R-14','橙蓝手绘线条','Orange & Blue Hand-Drawn Lines','racing-14.webp'],
  ['R-15','黑红横向色带','Black & Red Horizontal Bands','racing-15.webp'],
  ['R-16','香槟黑色动感线条','Champagne & Black Motion Lines','racing-16.webp'],
  ['R-17','红黄竞速线条','Red & Yellow Racing Lines','racing-17.webp'],
  ['R-18','银蓝侧面斜纹','Silver & Blue Side Diagonals','racing-18.webp'],
  ['R-19','天蓝赛车条纹','Sky Blue Racing Stripes','racing-19.webp'],
  ['R-20','白蓝经典双条纹','White & Blue Classic Twin Stripes','racing-20.webp'],
  ['R-21','冰蓝 · 双轨竞速','Ice Blue · Twin Track','racing-21.webp']
];

document.head.insertAdjacentHTML('beforeend','<link rel="stylesheet" href="/customer-custom-wrap.css?v=3">');

document.body.insertAdjacentHTML('beforeend', `
  <section id="colorWrapCatalog" class="wrap-catalog hidden">
    <header class="order-center-header"><button class="order-center-brand" onclick="showOrderCenter()"><img loading="lazy" decoding="async" src="/quad-film-icon.png" alt="QUAD FILM"><span><b>QUAD FILM</b><small>改色膜产品订购页</small></span></button><div><button class="order-home-button" onclick="showOrderCenter()">← 返回产品分类</button><button class="order-login-button" onclick="showLogin()">经销商登录</button></div></header>
    <main class="wrap-main">
      <div class="wrap-heading"><span>02 · 色彩与质感</span><h1>选择改色膜颜色</h1><p>点击色卡查看大色样和订货选项。当前色号为页面演示，正式色号将由 QUaD 库存系统同步。</p></div>
      <section class="wrap-material-guide" aria-labelledby="wrapMaterialTitle">
        <div class="wrap-material-guide-heading"><span>02 / VINYL & TPU</span><h2 id="wrapMaterialTitle">选颜色前，先看懂材质差别</h2><p>用实拍图比较 PVC / Vinyl 与 TPU 在表面效果、日常保护和未来更换成本上的区别。下方选色和库存下单方式保持不变。</p></div>
        <div class="wrap-material-compare">
          <article class="wrap-material-card"><header><span>01 / PVC</span><h3>PVC / Vinyl 改色膜</h3><p>主要用于改变车身颜色与造型</p></header><img src="/retail/assets/wrap-comparison/vinyl-swirl-detail.jpeg" alt="Vinyl surface scratches and swirl-mark example" loading="lazy"><div><h4>划痕与旋纹</h4><p>灯光下可见日常累积的划痕与旋纹，表面状态会影响观感。</p><ul><li><b>颜色与造型</b><span>适合以改变车辆外观为主要目的。</span></li><li><b>无自修复层</b><span>普通 Vinyl 的轻微划痕会逐渐累积。</span></li><li><b>养护与移除</b><span>需要关注耐候等级和建议移除期限。</span></li></ul></div></article>
          <article class="wrap-material-card"><header><span>02 / TPU</span><h3>TPU 彩色保护膜</h3><p>改色，同时兼顾漆面日常保护</p></header><img src="/retail/assets/wrap-comparison/tpu-reflection-clean.png" alt="TPU clear reflections and gloss example" loading="lazy"><div><h4>清晰反光与光泽</h4><p>清晰的环境倒影用于比较表面光泽、平整度与橘皮纹表现。</p><ul><li><b>轻微划痕修复</b><span>带修复涂层的型号可修复轻微表面划痕。</span></li><li><b>日常保护</b><span>帮助防护小石子和轻微擦伤，性能以型号资料为准。</span></li><li><b>选购确认</b><span>下单时仍需核对具体型号、规格和库存。</span></li></ul></div></article>
        </div>
        <details class="wrap-material-lifecycle"><summary>了解使用年限与未来更换成本</summary><div><img src="/retail/assets/wrap-comparison/vinyl-aged-two-years.jpeg" alt="Aged Vinyl surface cracking example" loading="lazy"><section><span>LOOK BEYOND DAY ONE</span><h3>选膜时，也要考虑以后拆膜。</h3><p>这个实车案例的 Vinyl 表面已出现明显龟裂。膜材寿命会受产品、日晒和养护影响，不能只按年份判断。</p><p><b>建议定期检查脆化、龟裂和翘边。</b>老化膜可能需要分段移除和清胶，增加施工时间与费用；具体情况由门店查看实车后确认。</p><small>单个实车案例，仅用于说明检查与养护的重要性，不代表所有 Vinyl 产品都会出现相同情况。</small></section></div></details>
      </section>
      <div class="wrap-tools"><nav class="wrap-filter"><button class="active" onclick="filterWrapSwatches('all',this)">全部</button><button onclick="filterWrapSwatches('gloss',this)">亮光</button><button onclick="filterWrapSwatches('satin',this)">缎面</button><button onclick="filterWrapSwatches('matte',this)">哑光</button><button type="button" id="openCustomColors" aria-controls="customColorPicker" aria-expanded="false">定制颜色</button></nav><input id="wrapColorSearch" type="search" placeholder="搜索型号或颜色名称" oninput="searchWrapColors(this.value)"></div>
      <section id="customColorPicker" class="custom-color-picker" hidden aria-live="polite"></section>
      <section class="wrap-swatch-grid">${colorWrapSamples.map(([code,zh,en,color,finish,label])=>`<button class="wrap-swatch" data-finish="${finish}" onclick="selectWrapSwatch('${code}','${zh}','${en}','${color}','${label}')"><i style="--swatch:${color}" class="${finish}"></i><b>${zh}</b><small>${code} · ${label}</small></button>`).join('')}</section>
      <section class="wrap-manual"><div><span>搜索其他改色膜库存型号</span><h2>快速选货与下单</h2><p>输入仓库型号，选择搜索结果后自动带入颜色名称、规格和客户价格。</p></div><div class="wrap-manual-fields"><label class="wrap-model-search">库存型号<input id="manualWrapCode" autocomplete="off" placeholder="例如：TPUQD42、QD111" oninput="searchColorWrapInventory(this.value)"><div id="manualWrapSuggestions" class="window-film-inventory-results hidden"></div></label><label>颜色名称<input id="manualWrapName" readonly placeholder="选择型号后自动带入"></label><label>规格<select id="manualWrapSize" disabled><option value="">选择后自动带入</option></select></label><label>数量<input id="manualWrapQty" type="number" min="1" value="1"></label></div><button onclick="addManualWrapColor()">＋ 加入订单</button><small>只显示当前可购买且有库存的改色膜；价格按当前登录客户的协议价或等级价结算。</small></section>
      <section id="wrapSelection" class="wrap-selection hidden"><div id="wrapLargeSwatch" class="wrap-large-swatch"></div><div class="wrap-selection-copy"><span id="wrapSelectedFinish"></span><h2 id="wrapSelectedName"></h2><small id="wrapSelectedCode"></small><div class="wrap-order-line"><label>卷材规格<select id="wrapSelectedSize"><option value="1.52*18m" selected>1.52 米 × 18 米</option></select></label><label>数量<input id="wrapSelectedQty" type="number" min="1" value="1"></label></div><button class="ppf-preview-button" onclick="addSelectedWrapColor()">＋ 加入选色清单</button><p>可继续选择其他颜色；当前为页面预览，不会扣减库存。</p></div></section>
      <section id="wrapSelectedList" class="wrap-selected-list hidden"><header><div><span>本次已选</span><h2>选色清单</h2></div><b id="wrapSelectedCount">0 项</b></header><div id="wrapSelectedRows"></div><button class="wrap-continue" onclick="document.querySelector('.wrap-swatch-grid').scrollIntoView({behavior:'smooth'})">＋ 继续添加其他颜色</button><button class="wrap-review-order" onclick="previewWrapCheckout()">下一步：核对订单 →</button><p>正式接入后，提交时会统一检查每个色号、规格和数量的可售库存。</p></section>
      <section class="custom-wrap"><div class="custom-wrap-heading"><span>定制付款</span><h2>彩绘膜与定金付款</h2><p>填写本次彩绘膜、设计费或定金说明，自由输入制作米数和已确认的付款金额，然后进入 Stripe 安全付款。</p></div><div class="custom-wrap-layout"><div><h3>1. 选择参考图案</h3><div class="custom-patterns" aria-label="QUAD racing wrap reference designs"></div><input id="customPatternValue" type="hidden"></div><div class="custom-upload"><h3>2. 上传图片或设计文件（可选）</h3><label class="custom-upload-box"><input id="customWrapFile" type="file" accept="image/*,.pdf" onchange="showCustomWrapFile(this)"><b>＋ 选择图片或设计文件</b><small>支持图片或 PDF，文件小于 5 MB；付款订单会保留此附件。</small></label><div id="customWrapFileName" class="custom-file-name">尚未选择文件</div></div></div><div class="custom-vehicle"><h3>3. 车辆与付款资料</h3><div><label>年份<input id="customVehicleYear" inputmode="numeric" placeholder="例如：2025"></label><label>品牌<input id="customVehicleMake" placeholder="例如：Tesla"></label><label>车型<input id="customVehicleModel" placeholder="例如：Model Y"></label></div><div class="custom-payment-fields"><label>付款说明<input id="customPaymentDescription" maxlength="500" placeholder="例如：Model Y 彩绘膜定金"></label><label>制作米数（米）<input id="customPrintedMeters" type="number" min="0.01" max="1000" step="0.01" inputmode="decimal" placeholder="例如：15 或 18"></label><label>付款金额（美元）<input id="customPaymentAmount" type="number" min="1" max="100000" step="0.01" inputmode="decimal" placeholder="例如：500.00"></label></div><label>设计要求与备注<textarea id="customWrapNotes" maxlength="2000" placeholder="可填写颜色、图案位置、文字内容、定金用途或其他要求"></textarea></label><button id="customWrapPayButton" onclick="submitCustomPrintedFilmPayment()">进入 Stripe 安全付款</button><p>金额由客户按已确认的报价或定金填写。此项目不扣成品库存；生产、余款、运费和交付方式由工作人员另行确认。</p></div></section>
      <div id="wrapCheckoutPreview" class="wrap-checkout-preview hidden"><b>下一步：核对订单</b><p>正式版本将在这里核对颜色、规格、数量、库存、收货地址、运费和税费，确认无误后才进入信用卡付款。</p><button onclick="this.parentElement.classList.add('hidden')">继续检查本页</button></div>
    </main>
  </section>
`);

const customPatternsContainer = document.querySelector('#colorWrapCatalog .custom-patterns');
if (customPatternsContainer) {
  const wrapPatternLocale = localStorage.getItem('quadCustomer.locale') || 'en';
  customPatternsContainer.innerHTML = `${customWrapPatterns.map(([code,zh,en,file])=>{
    const title = wrapPatternLocale === 'zh-CN' ? zh : en;
    const value = `${code} · ${title}`;
    return `<button onclick="selectCustomPattern(this,'${value}')"><img src="/retail/assets/wrap-garage/${file}" alt="QUAD ${value}" loading="lazy"><b>QUAD ${code}</b><small>${title}</small></button>`;
  }).join('')}<button onclick="selectCustomPattern(this,'自定义图案')"><i class="custom-art">＋</i><b>自定义图案</b></button>`;
  customPatternsContainer.querySelectorAll('button').forEach(button=>button.addEventListener('click',()=>{
    customPatternsContainer.querySelectorAll('button').forEach(item=>item.classList.toggle('selected',item===button));
    document.getElementById('customPatternValue').value=button.querySelector('b').textContent;
  }));
}

window.selectCustomPattern = function (button,name) {
  document.querySelectorAll('.custom-patterns button').forEach(item=>item.classList.toggle('selected',item===button));
  document.getElementById('customPatternValue').value=name;
};

window.showColorWrapCatalog = function () {
  showOnlyCustomerScreen('colorWrapCatalog');
  activateWrapColorImages();
  openRequestedFilmCutModel();
  window.scrollTo({top:0,behavior:'auto'});
};

window.filterWrapSwatches = function (finish,button) {
  document.querySelectorAll('.wrap-filter button').forEach(item=>item.classList.toggle('active',item===button));
  document.querySelectorAll('.wrap-swatch').forEach(item=>item.classList.toggle('hidden',finish!=='all'&&item.dataset.finish!==finish));
};

window.selectWrapSwatch = function (code,zh,en,color,finish) {
  document.querySelectorAll('.wrap-swatch').forEach(item=>item.classList.toggle('selected',item.querySelector('small').textContent.startsWith(code)));
  if(!fillFilmCutWrapOrder(code))fillQuickWrapOrder({code,name:`${zh} · ${en}`,finish,color});
};

window.addSelectedWrapColor = function () {
  const panel=document.getElementById('wrapSelection');
  if(!panel.dataset.code)return;
  const size=document.getElementById('wrapSelectedSize').value;
  const qty=Math.max(1,Number(document.getElementById('wrapSelectedQty').value||1));
  appendWrapSelection({code:panel.dataset.code,name:panel.dataset.name,color:panel.dataset.color,finish:panel.dataset.finish,size,qty});
  document.getElementById('wrapSelectedQty').value=1;
};

function appendWrapSelection({code,name,color='#888',finish='库存型号',size='',sizeLabel='',qty=1,sku=''}) {
  const rows=document.getElementById('wrapSelectedRows');
  const row=document.createElement('div');
  row.className='wrap-selected-row';
  row.dataset.model=code;row.dataset.size=size;row.dataset.sku=sku||`${code} | ${size}`;
  row.innerHTML=`<i style="--selected-color:${color}"></i><div><b>${name}</b><small>${code} · ${finish} · ${sizeLabel||size}</small></div><strong>× ${qty}</strong><button aria-label="删除此颜色" onclick="removeSelectedWrapColor(this)">×</button>`;
  rows.appendChild(row);
  document.getElementById('wrapSelectedList').classList.remove('hidden');
  document.getElementById('wrapSelectedCount').textContent=`${rows.children.length} 项`;
}

window.addManualWrapColor = function () {
  const productionForm=document.getElementById('wrapProductionOrder');
  if(!productionForm.hidden){
    productionForm.scrollIntoView({behavior:'smooth',block:'center'});
    productionForm.requestSubmit();
    return;
  }
  if(!requireDealerForCatalogOrder('color-wrap'))return;
  const quickOrder=document.querySelector('.wrap-manual');
  const code=document.getElementById('manualWrapCode').value.trim().toUpperCase();
  const name=document.getElementById('manualWrapName').value.trim();
  const sizeSelect=document.getElementById('manualWrapSize'),size=sizeSelect.value,sizeLabel=sizeSelect.selectedOptions[0]?.textContent||size;
  const selectedPack=sizeSelect.selectedOptions[0];
  const selectedSku=selectedPack?.dataset.cutSku||quickOrder.dataset.productSku;
  const product=selectedSku?catalogInventoryUtils().findBySku(state?.products||[],selectedSku,'color-wrap'):catalogProductForSelection(code,size,true);
  if(!code||!name||!size||!product||!catalogInventoryUtils().isAvailable(product,'color-wrap')){alert(inventorySearchCopy('color-wrap','select'));return;}
  const qty = selectedPack?.dataset.packs ? Number(selectedPack.dataset.packs) : Math.max(1, Number(document.getElementById('manualWrapQty').value || 1));
  const packLabel = product.filmCutPack ? `${qty} × 3 m · ${qty * 3} m total` : '';
  appendWrapSelection({code:product.model||product.sku,name:product.name||name,color:quickOrder.dataset.color||'#888',finish:quickOrder.dataset.finish||'库存型号',size:product.specification||size,sizeLabel:packLabel||product.specification||sizeLabel,sku:product.sku,qty});
  document.querySelector('#wrapSelectedRows .wrap-selected-row:last-child').dataset.directSku=product.sku;
  document.getElementById('manualWrapCode').value='';
  document.getElementById('manualWrapName').value='';
  sizeSelect.innerHTML='<option value="">选择后自动带入</option>';
  document.getElementById('manualWrapQty').value=1;
  sizeSelect.onchange=null;
  sizeSelect.disabled=true;
  document.getElementById('manualWrapQty').disabled=false;
  quickOrder.dataset.finish='';
  quickOrder.dataset.color='';
  delete quickOrder.dataset.productSku;
};

window.searchWrapColors = function (query) {
  const normalized=query.trim().toLowerCase();
  const modelQuery=wrapModelSearchKey(query);
  document.querySelectorAll('.wrap-swatch').forEach(item=>{
    const matchesCode=modelQuery&&wrapModelSearchKey(item.querySelector('small')?.textContent).includes(modelQuery);
    item.classList.toggle('hidden',Boolean(normalized)&&!matchesCode&&!item.textContent.toLowerCase().includes(normalized));
  });
};

function wrapModelSearchKey(value) {
  return String(value||'').toLowerCase().replace(/[^a-z0-9]/g,'');
}

let realWrapColors=[];
let wrapColorImageObserver;

function loadWrapColorImage(image) {
  if (!image?.dataset.src || image.src) return;
  image.src=image.dataset.src;
  image.removeAttribute('data-src');
}

function activateWrapColorImages() {
  const images=[...document.querySelectorAll('.wrap-swatch.real-photo img[data-src]')];
  images.slice(0,12).forEach(loadWrapColorImage);
  if (!('IntersectionObserver' in window)) {
    images.slice(12).forEach(loadWrapColorImage);
    return;
  }
  wrapColorImageObserver ||= new IntersectionObserver(entries=>{
    entries.forEach(entry=>{
      if (!entry.isIntersecting) return;
      loadWrapColorImage(entry.target);
      wrapColorImageObserver.unobserve(entry.target);
    });
  },{rootMargin:'500px 0px'});
  images.slice(12).forEach(image=>wrapColorImageObserver.observe(image));
}

async function loadRealWrapColors() {
  try {
    const [colors,vehiclePreviews]=await Promise.all([
      fetch('/assets/wrap-colors/catalog.json?v=2-solar-bronze').then(response=>response.json()),
      fetch('/retail/wrap-examples.json').then(response=>response.json())
    ]);
    const sourceKey=value=>String(value||'').split('/').pop().replace(/\.[^.]+$/,'').toLowerCase();
    const codeKey=value=>String(value||'').replace(/[^a-z0-9]/gi,'').toLowerCase();
    const stockPreviews=vehiclePreviews.filter(item=>item.group==='stock');
    const previewBySource=new Map(stockPreviews.map(item=>[sourceKey(item.sourcePhoto),item]));
    const previewByCode=new Map(stockPreviews.map(item=>[codeKey(item.referenceCode),item]));
    realWrapColors=colors.map(color=>{
      const preview=previewBySource.get(sourceKey(color.sourceFile||color.image))||previewByCode.get(codeKey(color.code));
      const vehicleImage=preview?.thumbnail||(sourceKey(color.sourceFile||color.image)==='img_5693'
        ?'/retail/assets/wrap-swatches/matte-pending-thumb.png'
        :color.image);
      return {...color,vehicleImage};
    });
    const grid=document.querySelector('.wrap-swatch-grid');
    grid.innerHTML='';
    realWrapColors.forEach(color=>{
      const button=document.createElement('button');
      button.className='wrap-swatch real-photo';
      button.dataset.finish=color.finish;
      button.innerHTML=`<img data-src="${color.vehicleImage}" alt="${color.code} ${color.name} vehicle wrap preview" loading="lazy" decoding="async"><b>${color.name}</b><small>${color.code}</small>`;
      button.addEventListener('click',()=>selectRealWrapSwatch(button,color));
      grid.appendChild(button);
    });
    const requestedModel=new URLSearchParams(location.search).get('model');
    const requestedColor=realWrapColors.find(color=>color.productionOrder&&color.code===requestedModel);
    if(requestedColor){
      const index=realWrapColors.indexOf(requestedColor);
      selectRealWrapSwatch(grid.children[index],requestedColor,{scroll:false});
    }
  } catch (error) {
    console.warn('Unable to load the vehicle wrap preview catalog.',error);
  }
}

function selectRealWrapSwatch(button,color,{scroll=true}={}) {
  document.querySelectorAll('.wrap-swatch').forEach(item=>item.classList.toggle('selected',item===button));
  const productionForm=document.getElementById('wrapProductionOrder');
  productionForm.hidden=!color.productionOrder;
  if(color.productionOrder){
    fillQuickWrapOrder({code:color.code,name:color.name,finish:color.finish,defaultSize:`${color.productionOrder.meters} m`,scroll:false});
    productionForm.elements.modelCode.value=color.code;
    productionForm.querySelector('h2').textContent=`${color.name} · ${color.code}`;
    productionForm.querySelector('.wrap-production-price').textContent=`1 roll · ${color.productionOrder.meters} m · USD $${color.productionOrder.amount.toFixed(2)}`;
    if(scroll)productionForm.scrollIntoView({behavior:'smooth',block:'center'});
    return;
  }
  if(color.inventorySpecificationOnly){
    const matches=(state?.products||[]).filter(product=>
      [product.model,product.sku].some(value=>normalizeCatalogToken(value)===normalizeCatalogToken(color.code))
      && catalogInventoryUtils().isAvailable(product,'color-wrap'));
    fillQuickWrapOrder({code:color.code,name:color.name,finish:color.finish,product:matches.length===1?matches[0]:null,defaultSize:''});
    return;
  }
  if(!fillFilmCutWrapOrder(color.code))fillQuickWrapOrder({code:color.code,name:color.name,finish:color.finish,color:'#777'});
}

function filmCutModel(value) {
  const match = wrapModelSearchKey(value).match(/qd(110|288|28)(?![0-9])/);
  return match ? `QD${match[1]}` : '';
}

function openRequestedFilmCutModel() {
  const params = new URLSearchParams(location.search);
  if (params.get('catalog') !== 'color-wrap') return;
  const model = filmCutModel(params.get('model'));
  if (model && token && state?.customer) fillFilmCutWrapOrder(model);
}

function fillFilmCutWrapOrder(code) {
  const model = filmCutModel(code);
  if (!model) return false;
  const all = state?.products || [];
  const priced = all.filter(product => catalogInventoryUtils().isAvailable(product,'color-wrap'));
  const pack = priced.find(product => product.filmCutPack?.model === model);
  const rolls = priced.filter(product => !product.filmCutPack &&
    (filmCutModel(product.sku) === model || filmCutModel(product.model) === model));
  if (!pack) {
    if (rolls.length && model !== 'QD110') return false;
    fillQuickWrapOrder({code:model,name:model,defaultSize:'',scroll:false});
    return true;
  }

  fillQuickWrapOrder({code:model,name:pack.name,product:pack,scroll:false});
  const sizes = document.getElementById('manualWrapSize');
  const qty = document.getElementById('manualWrapQty');
  const zh = catalogLocale() === 'zh-CN';
  sizes.replaceChildren();
  sizes.disabled = false;
  const available = Math.floor(catalogInventoryUtils().availableQty(pack));
  for (let count = 1; count <= available; count += 1) {
    const label = zh ? `${count * 3} 米（${count} 包 × 3 米） · $${count * pack.price}` :
      `${count * 3} m (${count} × 3 m packs) · $${count * pack.price}`;
    const option = new Option(label, `${pack.sku}:${count}`);
    option.dataset.cutSku = pack.sku;
    option.dataset.packs = String(count);
    sizes.add(option);
  }
  for (const roll of rolls) {
    const option = new Option(`${roll.specification} · ${zh ? '整卷' : 'Full roll'} · $${roll.price}`, roll.sku);
    option.dataset.cutSku = roll.sku;
    sizes.add(option);
  }
  sizes.onchange = () => {
    const selected = sizes.selectedOptions[0];
    qty.disabled = Boolean(selected.dataset.packs);
    qty.value = selected.dataset.packs || 1;
  };
  sizes.onchange();
  return true;
}

function fillQuickWrapOrder({code,name,finish='库存型号',color='#888',product=null,defaultSize='1.52*18m',scroll=true}) {
  const quickOrder=document.querySelector('.wrap-manual');
  document.getElementById('manualWrapCode').value=code;
  document.getElementById('manualWrapName').value=name;
  quickOrder.dataset.finish=finish;
  quickOrder.dataset.color=color;
  if(product)quickOrder.dataset.productSku=product.sku;
  else delete quickOrder.dataset.productSku;
  const sizeSelect=document.getElementById('manualWrapSize');
  const size=product?.specification||defaultSize;
  sizeSelect.disabled=true;
  sizeSelect.onchange=null;
  const qtyInput=document.getElementById('manualWrapQty');
  qtyInput.disabled=false;
  qtyInput.value=1;
  sizeSelect.innerHTML='';
  const option=document.createElement('option');
  option.value=size;
  option.textContent=size||sizeSelect.dataset.placeholder||'—';
  option.selected=true;
  sizeSelect.appendChild(option);
  document.getElementById('manualWrapSuggestions')?.classList.add('hidden');
  if(scroll&&window.innerWidth<760)quickOrder.scrollIntoView({behavior:'smooth',block:'start'});
}

document.querySelector('.wrap-tools').after(document.querySelector('.wrap-manual'));
document.querySelector('.wrap-manual').after(document.getElementById('wrapSelectedList'));
document.querySelector('.wrap-manual').insertAdjacentHTML('afterend',`
  <form id="wrapProductionOrder" class="custom-wrap" hidden>
    <div class="custom-wrap-heading"><h2 data-i18n-user-content></h2><p class="wrap-production-price" data-i18n-user-content></p></div>
    <input name="modelCode" type="hidden">
    <button type="submit">进入 Stripe 安全付款</button>
    <p role="status" data-i18n-user-content></p>
  </form>`);
const wrapProductionForm=document.getElementById('wrapProductionOrder');
wrapProductionForm.addEventListener('submit',async event=>{
  event.preventDefault();
  const form=event.currentTarget;
  const button=form.querySelector('button');
  if(button.disabled)return;
  if(!requireDealerForCatalogOrder('color-wrap')){
    window.quadResumeWrapPurchase=true;
    return;
  }
  button.disabled=true;
  const status=form.querySelector('[role="status"]');
  status.textContent=catalogLocale()==='zh-CN'?'正在建立安全付款…':'Opening secure payment…';
  try {
    const order=Object.fromEntries(new FormData(form));
    const result=await api('/api/customer/custom-printed-film/checkout-session',{
      method:'POST',body:JSON.stringify({...order,locale:catalogLocale()}),timeoutMs:60000
    });
    if(!result.checkoutUrl)throw new Error(customPrintedFilmText('stripe'));
    window.location.assign(result.checkoutUrl);
  } catch(error) {
    status.textContent=error.message;
    button.disabled=false;
  }
});
document.querySelector('.wrap-continue')?.remove();
document.querySelector('#wrapSelectedList header span').textContent='当前订单';
document.querySelector('#wrapSelectedList header h2').textContent='订购清单';
document.getElementById('wrapSelection').remove();
const manualWrapCode=document.getElementById('manualWrapCode');
const manualSuggestionMenu=document.getElementById('manualWrapSuggestions');
manualWrapCode.addEventListener('focus',event=>searchColorWrapInventory(event.target.value));
document.addEventListener('click',event=>{
  if(!event.target.closest('.wrap-model-search'))manualSuggestionMenu.classList.add('hidden');
});
loadRealWrapColors();

window.removeSelectedWrapColor = function (button) {
  const list=document.getElementById('wrapSelectedList');
  const rows=document.getElementById('wrapSelectedRows');
  button.closest('.wrap-selected-row')?.remove();
  document.getElementById('wrapSelectedCount').textContent=`${rows.children.length} 项`;
  if(!rows.children.length)list.classList.add('hidden');
};

window.previewWrapCheckout = function () {
  const preview=document.getElementById('wrapCheckoutPreview');
  preview.classList.remove('hidden');
  preview.scrollIntoView({behavior:'smooth',block:'center'});
};

window.selectCustomPattern = function (button,name) {
  document.querySelectorAll('.custom-patterns button').forEach(item=>item.classList.toggle('selected',item===button));
  document.getElementById('customPatternValue').value=name;
};

window.showCustomWrapFile = function (input) {
  customWrapUploadedAttachment=null;
  document.getElementById('customWrapFileName').textContent=input.files?.[0]?.name||customPrintedFilmText('noFile');
};

function customPrintedFilmText(key) {
  const locale=window.QuadI18n?.locale||localStorage.getItem('quadCustomer.locale')||'en';
  const copy={
    en:{noFile:'No file selected',signIn:'Please sign in with your dealer account. You will return to this payment form after sign-in.',description:'Enter a payment description.',meters:'Enter a printed length between 0.01 and 1,000 meters.',amount:'Enter a payment amount between $1 and $100,000.',fileSize:'The design file must be smaller than 5 MB.',uploading:'UPLOADING DESIGN…',opening:'OPENING SECURE PAYMENT…',stripe:'Stripe did not return a secure payment URL.'},
    ja:{noFile:'ファイル未選択',signIn:'販売店アカウントでログインしてください。ログイン後、この支払いフォームに戻ります。',description:'支払い内容を入力してください。',meters:'0.01〜1,000メートルの製作長を入力してください。',amount:'1〜100,000米ドルの支払額を入力してください。',fileSize:'デザインファイルは5MB未満にしてください。',uploading:'デザインをアップロード中…',opening:'安全な支払いを開いています…',stripe:'Stripeの安全な支払いURLを取得できませんでした。'},
    ko:{noFile:'선택된 파일 없음',signIn:'딜러 계정으로 로그인하세요. 로그인 후 이 결제 양식으로 돌아옵니다.',description:'결제 설명을 입력하세요.',meters:'0.01~1,000미터 사이의 제작 길이를 입력하세요.',amount:'미화 $1~$100,000 사이의 결제 금액을 입력하세요.',fileSize:'디자인 파일은 5MB보다 작아야 합니다.',uploading:'디자인 업로드 중…',opening:'보안 결제 여는 중…',stripe:'Stripe 보안 결제 URL을 받지 못했습니다.'},
    'es-MX':{noFile:'Ningún archivo seleccionado',signIn:'Inicie sesión con su cuenta de distribuidor. Volverá a este formulario después de iniciar sesión.',description:'Ingrese una descripción del pago.',meters:'Ingrese una longitud de impresión entre 0.01 y 1,000 metros.',amount:'Ingrese un monto entre $1 y $100,000 USD.',fileSize:'El archivo de diseño debe pesar menos de 5 MB.',uploading:'SUBIENDO DISEÑO…',opening:'ABRIENDO PAGO SEGURO…',stripe:'Stripe no devolvió una URL de pago seguro.'},
    'zh-CN':{noFile:'尚未选择文件',signIn:'请先登录经销商账户，登录后会返回本付款表单。',description:'请填写付款说明。',meters:'请输入 0.01 至 1,000 米之间的制作米数。',amount:'请输入 1 至 100,000 美元之间的付款金额。',fileSize:'设计文件必须小于 5 MB。',uploading:'正在上传设计文件…',opening:'正在打开安全付款…',stripe:'Stripe 未返回安全付款链接。'}
  };
  return (copy[locale]||copy.en)[key]||key;
}

let customWrapUploadedAttachment=null;
let customWrapPaymentRequestId='';
window.submitCustomPrintedFilmPayment=async function () {
  const button=document.getElementById('customWrapPayButton');
  try {
    if(!token||!state?.customer){window.quadResumeCustomWrapPayment=true;showLogin();throw new Error(customPrintedFilmText('signIn'))}
    const description=document.getElementById('customPaymentDescription').value.trim();
    const meters=Number(document.getElementById('customPrintedMeters').value);
    const amount=Number(document.getElementById('customPaymentAmount').value);
    if(!description)throw new Error(customPrintedFilmText('description'));
    if(!Number.isFinite(meters)||meters<0.01||meters>1000)throw new Error(customPrintedFilmText('meters'));
    if(!Number.isFinite(amount)||amount<1||amount>100000)throw new Error(customPrintedFilmText('amount'));
    const file=document.getElementById('customWrapFile')?.files?.[0];
    if(file&&file.size>5*1024*1024)throw new Error(customPrintedFilmText('fileSize'));
    button.disabled=true;
    if(file&&!customWrapUploadedAttachment){
      button.textContent=customPrintedFilmText('uploading');
      customWrapUploadedAttachment=await api('/api/customer/media',{method:'POST',body:JSON.stringify({name:file.name,type:file.type,dataUrl:await fileData(file)})});
    }
    button.textContent=customPrintedFilmText('opening');
    if(!customWrapPaymentRequestId)customWrapPaymentRequestId=`custom-wrap-${Date.now()}-${Math.random().toString(36).slice(2,9)}`;
    const locale=window.QuadI18n?.locale||localStorage.getItem('quadCustomer.locale')||'en';
    const result=await api('/api/customer/custom-printed-film/checkout-session',{method:'POST',body:JSON.stringify({
      requestId:customWrapPaymentRequestId,description,meters,amount,locale,
      pattern:document.getElementById('customPatternValue').value||'',
      vehicleYear:document.getElementById('customVehicleYear').value.trim(),
      vehicleMake:document.getElementById('customVehicleMake').value.trim(),
      vehicleModel:document.getElementById('customVehicleModel').value.trim(),
      designNotes:document.getElementById('customWrapNotes').value.trim(),
      attachments:customWrapUploadedAttachment?[customWrapUploadedAttachment]:[]
    })});
    if(!result.checkoutUrl)throw new Error(customPrintedFilmText('stripe'));
    window.location.assign(result.checkoutUrl);
  } catch(error) {
    alert(error.message);
    if(button){button.disabled=false;button.textContent=window.QuadI18n?.t('进入 Stripe 安全付款')||'CONTINUE TO STRIPE SECURE PAYMENT'}
  }
};

function ppfOrderControls(name) {
  const isGlossClear = name === '高亮透明 PPF';
  const isDeepMatte = name === '深哑光 PPF';
  const isSatin = name === '缎面 PPF';
  const isPartialProtection = name === '重点部位保护膜';
  const isYachtProtection = name === '游艇表面保护膜';
  const modelHint = isGlossClear
    ? 'G20PLUS / DS13S / G18'
    : isDeepMatte ? 'GM-PRO'
      : isSatin ? 'G18-Matte-D'
        : isPartialProtection ? 'G30 A+-XM'
          : isYachtProtection ? 'G30 A+' : '未来与库存同步';
  const modelOptions = isGlossClear
    ? '<option value="" disabled selected>请选择具体型号</option><option value="G20PLUS">G20PLUS</option><option value="DS13S">DS13S</option><option value="G18">G18</option>'
    : isDeepMatte
      ? '<option value="" disabled selected>请选择具体型号</option><option value="GM-PRO">GM-PRO</option>'
    : isSatin
      ? '<option value="" disabled selected>请选择具体型号</option><option value="G18-Matte-D">G18-Matte-D</option>'
    : isPartialProtection
      ? '<option value="" disabled selected>请选择具体型号</option><option value="G30 A+-XM">G30 A+-XM</option>'
    : isYachtProtection
      ? '<option value="" disabled selected>请选择具体型号</option><option value="G30 A+">G30 A+</option>'
    : '<option value="" disabled selected>请选择具体型号</option><option value="" disabled>型号由 QUaD 库存系统提供</option>';
  const sizeOptions = isPartialProtection
    ? '<option value="" disabled selected>请选择规格</option><option value="1.2*30m">1.2 米 × 30 米</option>'
    : isGlossClear || isDeepMatte || isSatin || isYachtProtection
    ? '<option value="" disabled selected>请选择规格</option><option value="1.52*15m">1.52 米 × 15 米</option>'
    : '<option value="" disabled selected>请选择规格</option><option value="60*50">60 英寸 × 50 英尺</option><option value="72*50">72 英寸 × 50 英尺</option>';

  return `<div class="ppf-variant-list"><div class="ppf-variant-row"><label class="ppf-model-field">具体型号 <small>${modelHint}</small><select onchange="syncPpfVariantRow(this)">${modelOptions}</select></label><label>规格<select>${sizeOptions}</select></label><label>数量<input type="number" min="1" value="1"></label><button class="ppf-remove-variant hidden" type="button" aria-label="删除这一项" onclick="removePpfVariantRow(this)">×</button></div></div><button class="ppf-add-variant" type="button" onclick="addPpfVariantRow(this)">＋ 添加另一个型号</button><button class="ppf-preview-button" onclick="addPpfProductToCart(this,'${name}')">＋ 加入购物车</button>`;
}

window.syncPpfVariantRow = function (modelSelect) {
  const sizeSelect=modelSelect.closest('.ppf-variant-row')?.querySelectorAll('select')?.[1];
  if(!sizeSelect)return;
  const choices=[...sizeSelect.options].filter(option=>option.value&&!option.disabled);
  if(modelSelect.value&&choices.length===1)sizeSelect.value=choices[0].value;
};

window.addPpfVariantRow = function (button) {
  const list = button.previousElementSibling;
  const row = list.firstElementChild.cloneNode(true);
  row.querySelectorAll('select').forEach(select => { select.selectedIndex = 0; });
  row.querySelector('input').value = 1;
  row.querySelector('.ppf-remove-variant').classList.remove('hidden');
  list.appendChild(row);
};

window.removePpfVariantRow = function (button) {
  const row = button.closest('.ppf-variant-row');
  if (row?.parentElement?.children.length > 1) row.remove();
};

window.showPpfCatalog = function () {
  showOnlyCustomerScreen('ppfCatalog');
  window.scrollTo({ top: 0, behavior: 'auto' });
};

window.addPpfProductToCart = function (button, name) {
  if(!requireDealerForCatalogOrder('ppf'))return;
  const product = button.closest('.ppf-product-copy');
  const variants = [...product.querySelectorAll('.ppf-variant-row')];
  const selected = variants.map(row => {
    const selects = row.querySelectorAll('select');
    return {
      model: selects[0]?.value || '',
      size: selects[1]?.value || '',
      qty: Math.max(1, Number(row.querySelector('input')?.value || 1))
    };
  });
  if (selected.some(item => !item.model)) {
    alert('请选择具体型号。');
    return;
  }
  if (selected.some(item => !item.size)) {
    alert('请选择规格。');
    return;
  }
  const resolved=selected.map(item=>({...item,product:catalogProductForSelection(item.model,item.size)}));
  if(state?.products?.length&&resolved.some(item=>!item.product)){
    alert('This model and size are not currently available. Please select a product from the live catalog.');
    return;
  }
  const rows = document.getElementById('ppfSelectedRows');
  resolved.forEach((item,index) => {
    const row = document.createElement('div');
    const variantRow=variants[index],sizeLabel=variantRow?.querySelectorAll('select')[1]?.selectedOptions[0]?.textContent||item.size;
    row.dataset.model=item.model;row.dataset.size=item.size;row.dataset.sku=item.product?.sku||`${item.model} | ${item.size}`;
    row.innerHTML = `<div><b>${item.model}</b><small>${name} · ${sizeLabel}</small></div><strong>× ${item.qty}</strong><button aria-label="删除这一项" onclick="this.parentElement.remove();updatePpfCartCount()">×</button>`;
    rows.appendChild(row);
  });
  document.getElementById('ppfSelectedList').classList.remove('hidden');
  updatePpfCartCount();
  document.getElementById('ppfSelectedList').scrollIntoView({ behavior: 'smooth', block: 'center' });
};

window.updatePpfCartCount = function () {
  const rows = document.getElementById('ppfSelectedRows');
  document.getElementById('ppfSelectedCount').textContent = `${rows.children.length} 项`;
  if (!rows.children.length) document.getElementById('ppfSelectedList').classList.add('hidden');
};

const windowFilmSeries = [
  {tier:'01 · 顶级系列',name:'Premium 磁控溅射系列',technology:'双银反射隔热技术',note:'双层银磁控溅射结构，以反射方式阻隔热量。主打高透、高清、低雾度与强隔热。',models:[['SP70','70%','98%','60%'],['SP50','50%','97%','70%'],['SP20','18%','96%','87%'],['SP10','10%','98%','93%']]},
  {tier:'02 · 高性能系列',name:'磁控溅射混合系列',technology:'单银反射＋Nano 吸热',note:'单银磁控溅射与 Nano 陶瓷结合，兼顾清晰视野、隔热表现和施工收缩性能。',models:[['SPV70','70%','93%','53%'],['SP20N','24%','93%','82%'],['SP10N','10%','95%','91%'],['SP05N','7%','95%','93%']]},
  {tier:'03 · 经典系列',name:'Nano 陶瓷系列',technology:'Nano 陶瓷吸热技术',note:'采用吸热型 Nano 陶瓷技术，无信号干扰；提供从高透前挡到深色隐私的多种透光率。',models:[['NA70','72%','95%','55%'],['NA28','30%','96%','80%'],['NA15','15%','95%','89%'],['NA10','10%','95%','92%']]},
  {tier:'04 · 经济型系列',name:'P 基础隔热系列',technology:'高性价比入门窗膜',note:'面向价格敏感型项目的基础窗膜系列，提供常用的深色与中深色透光选择，紫外线阻隔率 99%。',models:[['P10','10%','','30%','99%'],['P20','20%','','28%','99%']]},
  {tier:'05 · 车顶专用系列',name:'TAI 天窗专用膜',technology:'全景天窗高效隔热',note:'专为汽车天窗与全景车顶设计，在保留合适透光率的同时提供高隔热表现，紫外线阻隔率 99%。',models:[['TAI-20','20%','80%','','99%','隔热'],['TAI-10','10%','90%','','99%','隔热']]}
];

function windowFilmSizeOptions(){return '<option value="" disabled selected>选择卷材规格</option><option value="20*100">20 英寸 × 100 英尺（约 0.51 × 30.5 米）</option><option value="36*100">36 英寸 × 100 英尺（约 0.91 × 30.5 米）</option><option value="40*100">40 英寸 × 100 英尺（约 1.02 × 30.5 米）</option><option value="1.52*30m">60 英寸 × 100 英尺（约 1.52 × 30.5 米）</option>'}
function catalogInventoryUtils(){return window.QuadCatalogUtils}
function normalizeCatalogToken(value){return catalogInventoryUtils().normalize(value)}
function catalogProductHasSize(product){return [product.sku,product.model,product.specification,product.name].some(value=>/\d+(?:\.\d+)?\*\d+(?:\.\d+)?(?:m|ft)?/i.test(normalizeCatalogToken(value)))}
function catalogProductForSelection(model,size,requireSizeMatch=false){
  const products=(state?.products||[]).filter(product=>product.purchasable!==false),modelKey=normalizeCatalogToken(model),sizeKey=normalizeCatalogToken(size),compositeKey=normalizeCatalogToken(`${model}|${size}`);
  const exactComposite=products.find(product=>normalizeCatalogToken(product.sku)===compositeKey);
  if(exactComposite)return exactComposite;
  const candidates=products.filter(product=>{const skuKey=normalizeCatalogToken(product.sku),productModelKey=normalizeCatalogToken(product.model);return skuKey===modelKey||productModelKey===modelKey||skuKey.startsWith(`${modelKey}|`)||skuKey.endsWith(`-${modelKey}`)});
  const sized=candidates.filter(product=>[product.sku,product.model,product.specification,product.name].some(value=>normalizeCatalogToken(value).includes(sizeKey)));
  if(sized.length===1)return sized[0];
  const exactSku=candidates.find(product=>normalizeCatalogToken(product.sku)===modelKey);
  if(exactSku&&(!requireSizeMatch||!sizeKey||!catalogProductHasSize(exactSku)))return exactSku;
  if(!requireSizeMatch&&candidates.length===1)return candidates[0];
  const unsized=candidates.filter(product=>!catalogProductHasSize(product));
  return unsized.length===1?unsized[0]:null;
}
function windowFilmProductForSelection(model,size){return catalogProductForSelection(model,size,true)}
function isWindowFilmInventoryProduct(product){return /window|tint|窗膜|隔热膜|汽车膜|太阳膜/i.test(`${product?.category||''} ${product?.name||''} ${product?.description||''}`)}
function windowFilmAvailableQty(product){return catalogInventoryUtils().availableQty(product)}
function resetWindowFilmSizeOptions(){const select=document.getElementById('windowFilmSize');if(select)select.innerHTML=windowFilmSizeOptions()}
function catalogLocale(){return window.QuadI18n?.locale||localStorage.getItem('quadCustomer.locale')||'en'}
function catalogProductName(product){
  const name=String(product?.name||'').trim(),fallback=String(product?.model||product?.sku||'').trim();
  if(catalogLocale()==='zh-CN'||!/[\u3400-\u9fff\uf900-\ufaff]/.test(name))return name||fallback;
  return fallback;
}
function catalogProductDetail(product){
  const model=String(product?.model||product?.sku||'').trim(),name=catalogProductName(product),spec=String(product?.specification||'').trim(),parts=[];
  if(name&&normalizeCatalogToken(name)!==normalizeCatalogToken(model))parts.push(name);
  if(spec&&!parts.some(value=>normalizeCatalogToken(value)===normalizeCatalogToken(spec)))parts.push(spec);
  return parts.join(' · ')||model;
}
function inventorySearchCopy(kind,key){
  const locale=catalogLocale();
  const copy={
    en:{login:'Sign in to search live inventory and your dealer pricing.',stock:'in stock',ppfEmpty:'No in-stock PPF model matched this search.',wrapEmpty:'No in-stock color-wrap model matched this search.',ppfSelect:'Select an in-stock PPF model from the search results.',wrapSelect:'Select an in-stock color-wrap model from the search results.'},
    ja:{login:'最新在庫と販売店価格を検索するにはログインしてください。',stock:'在庫あり',ppfEmpty:'一致する在庫ありのPPFモデルがありません。',wrapEmpty:'一致する在庫ありのカーラップモデルがありません。',ppfSelect:'検索結果から在庫ありのPPFモデルを選択してください。',wrapSelect:'検索結果から在庫ありのカーラップモデルを選択してください。'},
    ko:{login:'실시간 재고와 딜러 가격을 검색하려면 로그인하세요.',stock:'재고',ppfEmpty:'검색과 일치하는 재고 보유 PPF 모델이 없습니다.',wrapEmpty:'검색과 일치하는 재고 보유 컬러 랩 모델이 없습니다.',ppfSelect:'검색 결과에서 재고가 있는 PPF 모델을 선택하세요.',wrapSelect:'검색 결과에서 재고가 있는 컬러 랩 모델을 선택하세요.'},
    'es-MX':{login:'Inicie sesión para buscar inventario y precios de distribuidor.',stock:'en inventario',ppfEmpty:'No hay un modelo PPF con inventario que coincida.',wrapEmpty:'No hay un modelo de vinilo con inventario que coincida.',ppfSelect:'Seleccione un modelo PPF con inventario de los resultados.',wrapSelect:'Seleccione un modelo de vinilo con inventario de los resultados.'},
    'zh-CN':{login:'请登录后搜索实时库存和客户等级价格。',stock:'库存',ppfEmpty:'没有找到匹配且有库存的车衣型号。',wrapEmpty:'没有找到匹配且有库存的改色膜型号。',ppfSelect:'请从搜索结果中选择一个有库存的车衣型号。',wrapSelect:'请从搜索结果中选择一个有库存的改色膜型号。'}
  };
  const current=copy[locale]||copy.en;
  if(key==='empty')return current[kind==='ppf'?'ppfEmpty':'wrapEmpty'];
  if(key==='select')return current[kind==='ppf'?'ppfSelect':'wrapSelect'];
  return current[key]||key;
}
function renderCatalogInventoryResults({value,kind,resultsId,selectProduct}){
  const results=document.getElementById(resultsId),query=normalizeCatalogToken(value);
  if(!results)return;
  results.replaceChildren();
  if(!query){results.classList.add('hidden');return}
  if(!state?.customer){const message=document.createElement('button');message.type='button';message.className='inventory-search-message';message.setAttribute('data-i18n-user-content','');message.textContent=inventorySearchCopy(kind,'login');message.onclick=()=>showLogin();results.appendChild(message);results.classList.remove('hidden');return}
  const matches=catalogInventoryUtils().search(state.products||[],value,kind,12);
  if(!matches.length){const message=document.createElement('p');message.className='inventory-search-empty';message.setAttribute('data-i18n-user-content','');message.textContent=inventorySearchCopy(kind,'empty');results.appendChild(message)}
  matches.forEach(product=>{const button=document.createElement('button');button.type='button';button.className='inventory-search-result';button.setAttribute('data-i18n-user-content','');button.innerHTML=`<b>${esc(product.model||product.sku)}</b><span>${esc(catalogProductDetail(product))}</span><strong>$${Number(product.price).toFixed(2)} · ${catalogInventoryUtils().availableQty(product)} ${esc(inventorySearchCopy(kind,'stock'))}</strong>`;button.onclick=()=>selectProduct(product.sku);results.appendChild(button)});
  results.classList.remove('hidden');
}
window.searchPpfInventory=function(value){renderCatalogInventoryResults({value,kind:'ppf',resultsId:'ppfInventoryResults',selectProduct:window.selectPpfInventoryProduct})};
window.selectPpfInventoryProduct=function(sku){
  const product=catalogInventoryUtils().findBySku(state?.products||[],sku,'ppf');
  if(!product)return;
  const order=document.getElementById('ppfInventoryOrder'),size=document.getElementById('ppfInventorySize');
  order.dataset.productSku=product.sku;
  document.getElementById('ppfInventorySelectedModel').textContent=product.model||product.sku;
  document.getElementById('ppfInventorySelectedDetail').textContent=`${catalogProductName(product)} · $${Number(product.price).toFixed(2)}`;
  size.innerHTML='';const option=document.createElement('option');option.value=product.specification||product.sku;option.textContent=product.specification||product.sku;option.selected=true;size.appendChild(option);
  document.getElementById('ppfInventoryResults').classList.add('hidden');
  order.scrollIntoView({behavior:'smooth',block:'center'});
};
window.addPpfInventoryProduct=function(){
  if(!requireDealerForCatalogOrder('ppf'))return;
  const order=document.getElementById('ppfInventoryOrder'),product=catalogInventoryUtils().findBySku(state?.products||[],order.dataset.productSku,'ppf');
  if(!product){alert(inventorySearchCopy('ppf','select'));return}
  const qty=Math.max(1,Number(document.getElementById('ppfInventoryQty').value||1)),rows=document.getElementById('ppfSelectedRows'),row=document.createElement('div'),model=product.model||product.sku,size=product.specification||product.sku;
  row.dataset.model=model;row.dataset.size=size;row.dataset.sku=product.sku;row.dataset.directSku=product.sku;
  row.innerHTML=`<div data-i18n-user-content><b>${esc(model)}</b><small>${esc(catalogProductName(product))} · ${esc(size)}</small></div><strong>× ${qty}</strong><button aria-label="删除这一项" onclick="this.parentElement.remove();updatePpfCartCount()">×</button>`;
  rows.appendChild(row);document.getElementById('ppfSelectedList').classList.remove('hidden');document.getElementById('ppfInventoryQty').value=1;updatePpfCartCount();document.getElementById('ppfSelectedList').scrollIntoView({behavior:'smooth',block:'center'});
};
window.searchColorWrapInventory=function(value){
  document.getElementById('wrapProductionOrder').hidden=true;
  const quick=document.querySelector('.wrap-manual');delete quick.dataset.productSku;document.getElementById('manualWrapQty').disabled=false;document.getElementById('manualWrapSize').disabled=true;document.getElementById('manualWrapName').value='';document.getElementById('manualWrapSize').innerHTML='<option value="">选择后自动带入</option>';
  renderCatalogInventoryResults({value,kind:'color-wrap',resultsId:'manualWrapSuggestions',selectProduct:window.selectColorWrapInventoryProduct});
  const query=wrapModelSearchKey(value);
  if(!query)return;
  const matches=realWrapColors.filter(color=>color.productionOrder&&
    [color.code,color.name].some(term=>wrapModelSearchKey(term).includes(query)));
  if(!matches.length)return;
  const results=document.getElementById('manualWrapSuggestions');
  results.querySelectorAll('.inventory-search-empty,.inventory-search-message').forEach(message=>message.remove());
  for(const color of matches){
    const button=document.createElement('button');
    button.type='button';
    button.className='inventory-search-result';
    button.setAttribute('data-i18n-user-content','');
    button.innerHTML=`<b>${esc(color.code)}</b><span>${esc(color.name)} · ${color.productionOrder.meters} m</span><strong>$${color.productionOrder.amount.toFixed(2)}</strong>`;
    button.onclick=()=>{
      const swatch=document.querySelector('.wrap-swatch-grid').children[realWrapColors.indexOf(color)];
      selectRealWrapSwatch(swatch,color);
    };
    results.prepend(button);
  }
  results.classList.remove('hidden');
};
window.selectColorWrapInventoryProduct=function(sku){
  const product=catalogInventoryUtils().findBySku(state?.products||[],sku,'color-wrap');
  if(!product)return;
  if(product.filmCutPack&&fillFilmCutWrapOrder(product.filmCutPack.model))return;
  fillQuickWrapOrder({code:product.model||product.sku,name:catalogProductName(product),finish:'库存型号',color:'#888',product});
};
function windowFilmSearchCopy(key){
  const locale=catalogLocale();
  const copy={
    en:{login:'Sign in to search live inventory and your dealer pricing.',empty:'No in-stock window-film model matched this search.',stock:'in stock'},
    ja:{login:'最新在庫と販売店価格を検索するにはログインしてください。',empty:'一致する在庫ありのウインドウフィルムがありません。',stock:'在庫あり'},
    ko:{login:'실시간 재고와 딜러 가격을 검색하려면 로그인하세요.',empty:'검색과 일치하는 재고 보유 윈도 필름이 없습니다.',stock:'재고'},
    'es-MX':{login:'Inicie sesión para buscar inventario y precios de distribuidor.',empty:'No hay película para ventanas con inventario que coincida.',stock:'en inventario'},
    'zh-CN':{login:'请登录后搜索实时库存和客户等级价格。',empty:'没有找到匹配且有库存的窗膜型号。',stock:'库存'}
  };
  return (copy[locale]||copy.en)[key]||key;
}
function updateWindowFilmSizeAvailability(model){
  const select=document.getElementById('windowFilmSize'),products=state?.products||[];
  if(!select)return;
  [...select.options].forEach(option=>{if(!option.value)return;option.disabled=Boolean(products.length&&!windowFilmProductForSelection(model,option.value))});
  if(select.selectedOptions[0]?.disabled)select.value='';
}
const customerTintExperienceSeries={
  premium:{id:'premium',tab:'Premium 磁控',catalog:windowFilmSeries[0],video:'/retail/assets/tint-videos/premium.mp4'},
  nano:{id:'nano',tab:'Nano 陶瓷',catalog:windowFilmSeries[2],video:'/retail/assets/tint-videos/nano.mp4'},
  basic:{id:'basic',tab:'基础窗膜',catalog:windowFilmSeries[3],video:'/retail/assets/tint-videos/basic.mp4'}
};
let customerTintExperienceChoice={series:'nano',model:'NA70'};
function customerTintExperienceForModel(model){return Object.values(customerTintExperienceSeries).find(item=>item.catalog.models.some(entry=>entry[0]===model))}
function renderWindowFilmSeries(s){return `<article class="window-film-series"><header><div><span>${s.tier}</span><h2>${s.name}</h2><b>${s.technology}</b></div><p>${s.note}</p></header><div class="window-film-models">${s.models.map(m=>`<button type="button" data-window-film-series="${s.name}" data-window-film-model="${m[0]}" onclick="selectWindowFilmModel(this,'${s.name}','${m[0]}')"><strong>${m[0]}</strong><small>透光率 ${m[1]}</small><i><span>UV ${m[4]||'99.9%'}</span>${m[2]?`<span>${m[5]||'IR'} ${m[2]}</span>`:''}</i></button>`).join('')}</div></article>`}
function customerTintExperienceMarkup(){return `<section class="customer-tint-experience" aria-labelledby="customerTintExperienceTitle"><div class="customer-tint-how"><span>互动隔热技术</span><h2 id="customerTintExperienceTitle">阳光照来，热量去了哪里？</h2><p>切换产品系列，观看不同隔热结构的工作方式。</p><div id="customerTintTechnologyTabs" class="customer-tint-tabs">${Object.values(customerTintExperienceSeries).map(item=>`<button type="button" data-customer-tint-series="${item.id}" onclick="selectCustomerTintSeries('${item.id}')">${item.tab}</button>`).join('')}</div><div class="customer-tint-video"><video id="customerTintVideo" autoplay muted loop playsinline controls preload="metadata" aria-label="窗膜隔热技术动画"></video><p id="customerTintVideoStatus" role="status" hidden>点击播放按钮观看隔热动画。</p></div></div><div class="customer-tint-preview"><header><div><span id="customerTintPreviewTag">通透明亮</span><h2 id="customerTintPreviewSeries">Nano 陶瓷系列</h2></div><div id="customerTintMetrics" class="customer-tint-metrics" aria-live="polite"></div></header><div class="customer-tint-road" role="img" aria-label="道路明暗对比：左侧未贴膜，右侧所选窗膜"><img loading="lazy" decoding="async" src="/retail/assets/tint/roadside-daylight.jpg?v=2" width="1672" height="941" alt=""><div id="customerTintShade" class="customer-tint-shade"></div><span class="customer-tint-clear-label">未贴膜</span><span class="customer-tint-film-label">所选窗膜</span></div><label>型号 / 透光率</label><div id="customerTintModels" class="customer-tint-models"></div><p>明暗效果示意；实际颜色与质感以实物膜样为准。选择型号后会自动带入下方买单区。</p></div></section>`}

document.body.insertAdjacentHTML('beforeend',`<section id="windowFilmCatalog" class="window-film-catalog hidden"><header class="order-center-header"><button class="order-center-brand" onclick="showOrderCenter()"><img loading="lazy" decoding="async" src="/quad-film-icon.png" alt="QUAD FILM"><span><b>QUAD FILM</b><small>汽车窗膜产品订购页</small></span></button><div><button class="order-home-button" onclick="showOrderCenter()">← 返回产品分类</button><button class="order-login-button" onclick="showLogin()">经销商登录</button></div></header><main class="window-film-main"><section class="window-film-intro"><span>03 · 汽车隔热膜</span><h1>选择窗膜型号</h1><p>按性能等级、透光率和应用位置选择产品。QUaD 窗膜重点突出高清、高透、低雾度、强隔热和良好的热收缩施工表现。</p><div><b>高清低雾度</b><b>高效隔热</b><b>收缩施工友好</b><b>多种透光率</b></div></section>${customerTintExperienceMarkup()}<nav class="window-film-tier-nav"><button onclick="document.getElementById('windowFilmTier1').scrollIntoView({behavior:'smooth'})">顶级双银</button><button onclick="document.getElementById('windowFilmTier2').scrollIntoView({behavior:'smooth'})">SP 混合系列</button><button onclick="document.getElementById('windowFilmTier3').scrollIntoView({behavior:'smooth'})">Nano 陶瓷</button><button onclick="document.getElementById('windowFilmTier4').scrollIntoView({behavior:'smooth'})">P 经济系列</button><button onclick="document.getElementById('windowFilmTier5').scrollIntoView({behavior:'smooth'})">TAI 天窗专用</button></nav><section class="window-film-series-list">${windowFilmSeries.map((s,i)=>`<div id="windowFilmTier${i+1}">${renderWindowFilmSeries(s)}</div>`).join('')}</section><section id="windowFilmQuickOrder" class="window-film-quick-order"><div class="window-film-inventory-search"><label>搜索其他库存型号<input id="windowFilmInventorySearch" type="search" autocomplete="off" placeholder="例如：A18、A20、A17" oninput="searchWindowFilmInventory(this.value)"></label><small>只显示当前可购买且有库存的窗膜；价格按当前登录客户的协议价或等级价结算。</small><div id="windowFilmInventoryResults" class="window-film-inventory-results hidden"></div></div><div><span>快速选货与下单</span><h2 id="windowFilmSelectedModel">请先选择上方型号</h2><p id="windowFilmSelectedSeries">型号参数将自动带入这里</p></div><label>卷材规格<select id="windowFilmSize">${windowFilmSizeOptions()}</select></label><label>数量<input id="windowFilmQty" type="number" min="1" value="1"></label><button id="windowFilmAddButton" type="button" onclick="addWindowFilmOrder(this)">＋ 加入订单</button></section><section id="windowFilmSelectedList" class="window-film-selected-list hidden" tabindex="-1"><header><div><span>当前订单</span><h2>窗膜订购清单</h2></div><b id="windowFilmSelectedCount">0 项</b></header><div id="windowFilmSelectedRows"></div><button onclick="previewWindowFilmCheckout()">下一步：去结账 →</button><p>Before checkout, the system verifies live inventory, your price, and delivery details again.</p></section><div id="windowFilmCheckoutPreview" class="wrap-checkout-preview hidden"><b>下一步：统一结账</b><p>正式版本会把窗膜、PPF、改色膜等产品合并到同一个购物车，再统一核对库存、地址、运费、税费和付款信息。</p><button onclick="this.parentElement.classList.add('hidden')">继续检查本页</button></div></main></section>`);

function renderCustomerTintExperience(){
  const choice=customerTintExperienceSeries[customerTintExperienceChoice.series],model=choice?.catalog.models.find(entry=>entry[0]===customerTintExperienceChoice.model);
  if(!choice||!model||!document.getElementById('customerTintModels'))return;
  document.querySelectorAll('[data-customer-tint-series]').forEach(button=>{const active=button.dataset.customerTintSeries===choice.id;button.classList.toggle('active',active);button.setAttribute('aria-pressed',active)});
  const video=document.getElementById('customerTintVideo'),status=document.getElementById('customerTintVideoStatus');
  if(video.dataset.series!==choice.id){video.dataset.series=choice.id;video.src=choice.video;video.load();status.hidden=true;video.play().catch(error=>{if(error.name!=='AbortError')status.hidden=false})}
  document.getElementById('customerTintPreviewSeries').textContent=choice.catalog.name;
  document.getElementById('customerTintPreviewTag').textContent=Number(model[1].replace('%',''))>=50?'通透明亮':Number(model[1].replace('%',''))>=20?'中深色':'深色隐私';
  document.getElementById('customerTintMetrics').innerHTML=`<div><strong>${model[1]}</strong><span>可见光透过率</span></div><div><strong>${model[2]||'—'}</strong><span>${choice.id==='nano'?'1400 nm 红外阻隔':'红外阻隔'}</span></div>`;
  document.getElementById('customerTintShade').style.opacity=String(1-Number(model[1].replace('%',''))/100);
  document.getElementById('customerTintModels').innerHTML=choice.catalog.models.map(entry=>`<button type="button" class="${entry[0]===model[0]?'active':''}" aria-pressed="${entry[0]===model[0]}" onclick="selectCustomerTintModel('${entry[0]}')"><strong>${entry[0]}</strong><span>${entry[1]}</span></button>`).join('');
}
window.selectCustomerTintSeries=function(seriesId){const choice=customerTintExperienceSeries[seriesId];if(!choice)return;customerTintExperienceChoice={series:seriesId,model:choice.catalog.models[0][0]};renderCustomerTintExperience();window.selectCustomerTintModel(customerTintExperienceChoice.model)};
window.selectCustomerTintModel=function(model){const choice=customerTintExperienceSeries[customerTintExperienceChoice.series];if(!choice?.catalog.models.some(entry=>entry[0]===model))return;customerTintExperienceChoice.model=model;renderCustomerTintExperience();const button=document.querySelector(`[data-window-film-model="${CSS.escape(model)}"]`);if(button)window.selectWindowFilmModel(button,choice.catalog.name,model,false)};
window.showWindowFilmCatalog=function(){showOnlyCustomerScreen('windowFilmCatalog');renderCustomerTintExperience();window.scrollTo({top:0,behavior:'auto'})};
window.searchWindowFilmInventory=function(value){
  const results=document.getElementById('windowFilmInventoryResults'),query=normalizeCatalogToken(value);
  if(!results)return;
  results.replaceChildren();
  if(!query){results.classList.add('hidden');return}
  if(!state?.customer){const message=document.createElement('button');message.type='button';message.className='inventory-search-message';message.setAttribute('data-i18n-user-content','');message.textContent=windowFilmSearchCopy('login');message.onclick=()=>showLogin();results.appendChild(message);results.classList.remove('hidden');return}
  const matches=catalogInventoryUtils().search(state.products||[],value,'window-film',10);
  if(!matches.length){const message=document.createElement('p');message.className='inventory-search-empty';message.setAttribute('data-i18n-user-content','');message.textContent=windowFilmSearchCopy('empty');results.appendChild(message)}
  matches.forEach(product=>{const button=document.createElement('button');button.type='button';button.className='inventory-search-result';button.setAttribute('data-i18n-user-content','');button.innerHTML=`<b>${esc(product.model||product.sku)}</b><span>${esc(catalogProductDetail(product))}</span><strong>$${Number(product.price).toFixed(2)} · ${windowFilmAvailableQty(product)} ${esc(windowFilmSearchCopy('stock'))}</strong>`;button.onclick=()=>selectWindowFilmInventoryProduct(product.sku);results.appendChild(button)});
  results.classList.remove('hidden');
};
window.selectWindowFilmInventoryProduct=function(sku){
  const product=catalogInventoryUtils().findBySku(state?.products||[],sku,'window-film');
  if(!product)return;
  document.querySelectorAll('.window-film-models button').forEach(item=>item.classList.remove('selected'));
  const quick=document.getElementById('windowFilmQuickOrder'),model=product.model||product.sku,sizeLabel=product.specification||product.sku;
  quick.dataset.series=catalogProductName(product)||product.category||'Automotive Window Film';quick.dataset.model=model;quick.dataset.productSku=product.sku;
  const selectedModel=document.getElementById('windowFilmSelectedModel'),selectedSeries=document.getElementById('windowFilmSelectedSeries');selectedModel.setAttribute('data-i18n-user-content','');selectedSeries.setAttribute('data-i18n-user-content','');selectedModel.textContent=model;selectedSeries.textContent=`${catalogProductName(product)} · $${Number(product.price).toFixed(2)}`;
  const sizeSelect=document.getElementById('windowFilmSize');sizeSelect.innerHTML='';const option=document.createElement('option');option.value=product.sku;option.textContent=sizeLabel;option.selected=true;sizeSelect.appendChild(option);
  document.getElementById('windowFilmInventoryResults').classList.add('hidden');
};
window.selectWindowFilmModel=function(button,series,model,scroll=true){document.querySelectorAll('.window-film-models button').forEach(item=>item.classList.toggle('selected',item===button));const quick=document.getElementById('windowFilmQuickOrder'),selectedModel=document.getElementById('windowFilmSelectedModel'),selectedSeries=document.getElementById('windowFilmSelectedSeries');delete quick.dataset.productSku;resetWindowFilmSizeOptions();quick.dataset.series=series;quick.dataset.model=model;selectedModel.removeAttribute('data-i18n-user-content');selectedSeries.removeAttribute('data-i18n-user-content');selectedModel.textContent=model;selectedSeries.textContent=series;updateWindowFilmSizeAvailability(model);const experience=customerTintExperienceForModel(model);if(experience){customerTintExperienceChoice={series:experience.id,model};renderCustomerTintExperience()}if(scroll)quick.scrollIntoView({behavior:'smooth',block:'center'})};
let windowFilmAddLocked=false;
window.addWindowFilmOrder=function(button){
  if(windowFilmAddLocked)return;
  if(!requireDealerForCatalogOrder('window-film'))return;
  const quick=document.getElementById('windowFilmQuickOrder'),sizeSelect=document.getElementById('windowFilmSize'),size=sizeSelect.value,sizeLabel=sizeSelect.selectedOptions[0]?.textContent||size,qty=Math.max(1,Math.floor(Number(document.getElementById('windowFilmQty').value||1))),directProduct=quick.dataset.productSku?(state?.products||[]).find(item=>item.sku===quick.dataset.productSku):null;
  if(!quick.dataset.model){alert(window.QuadI18n?.t('Please select a window-film model first.')||'Please select a window-film model first.');return}
  if(!size){alert(window.QuadI18n?.t('Please select a roll size.')||'Please select a roll size.');return}
  const product=directProduct||windowFilmProductForSelection(quick.dataset.model,size);
  if(state?.products?.length&&(!product||product.purchasable===false||product.price===null)){alert('This model and roll size are not currently available. Please select an available combination.');return}
  windowFilmAddLocked=true;
  const addButton=button||document.getElementById('windowFilmAddButton'),originalLabel=addButton?.textContent||'＋ ADD TO ORDER';
  if(addButton){addButton.disabled=true;addButton.textContent=window.QuadI18n?.t('✓ ADDED · OPENING ORDER')||'✓ ADDED · OPENING ORDER'}
  const rows=document.getElementById('windowFilmSelectedRows'),sku=product?.sku||`${quick.dataset.model} | ${size}`;
  let row=[...rows.children].find(item=>item.dataset.sku===sku&&item.dataset.size===size);
  if(row){
    row.dataset.qty=String(Math.max(1,Number(row.dataset.qty||1))+qty);
    row.querySelector('strong').textContent=`× ${row.dataset.qty}`;
  }else{
    row=document.createElement('div');row.dataset.model=quick.dataset.model;row.dataset.size=size;row.dataset.sku=sku;row.dataset.qty=String(qty);if(directProduct)row.dataset.directSku=directProduct.sku;
    const localizedSeries=window.QuadI18n?.t(quick.dataset.series)||quick.dataset.series,localizedSize=window.QuadI18n?.t(sizeLabel)||sizeLabel;
    row.innerHTML=`<div data-i18n-user-content><b>${esc(quick.dataset.model)}</b><small>${esc(localizedSeries)} · ${esc(localizedSize)}</small></div><strong>× ${qty}</strong><button aria-label="删除这一项" onclick="this.parentElement.remove();updateWindowFilmCount()">×</button>`;rows.appendChild(row);
  }
  row.classList.add('just-added');
  const list=document.getElementById('windowFilmSelectedList');list.classList.remove('hidden');document.getElementById('windowFilmQty').value=1;updateWindowFilmCount();
  requestAnimationFrame(()=>{list.scrollIntoView({behavior:'smooth',block:'start'});list.focus({preventScroll:true})});
  setTimeout(()=>{row.classList.remove('just-added');windowFilmAddLocked=false;if(addButton){addButton.disabled=false;addButton.textContent=originalLabel}},900);
};
window.updateWindowFilmCount=function(){const rows=document.getElementById('windowFilmSelectedRows'),count=[...rows.children].reduce((sum,row)=>sum+Math.max(1,Number(row.dataset.qty||1)),0);document.getElementById('windowFilmSelectedCount').textContent=`${count} 项`;if(!rows.children.length)document.getElementById('windowFilmSelectedList').classList.add('hidden')};
window.previewWindowFilmCheckout=function(){const preview=document.getElementById('windowFilmCheckoutPreview');preview.classList.remove('hidden');preview.scrollIntoView({behavior:'smooth',block:'center'})};

const architecturalFilmSeries = [
  { id:'silver', label:'SILVER SPUTTER SERIES', title:'SP Silver Sputter Series', note:'Silver, dual-silver and multi-layer sputter construction for solar heat control.', models:[
    {model:'SP70',vlt:'70%',uv:'99.9%',ir:'98%',tser:'60%'}, {model:'SP50',vlt:'50%',uv:'99.9%',ir:'97%',tser:'70%'},
    {model:'SP20',vlt:'18%',uv:'99.9%',ir:'96%',tser:'87%'}, {model:'SP10',vlt:'10%',uv:'99.9%',ir:'98%',tser:'93%'}
  ]},
  { id:'copper', label:'COPPER SPUTTER SERIES', title:'CU Copper Sputter Series', note:'Copper sputter construction with clear vision, no signal interference, heat dissipation and glass-retention support.', models:[
    {model:'CU30',vlt:'31.2%',uv:'99.1%',ir:'80.6%'}, {model:'CU20',vlt:'21%',uv:'99.4%',ir:'88.5%'},
    {model:'CU10',vlt:'8.9%',uv:'99.8%',ir:'95.9%'}, {model:'CU05',vlt:'4.6%',uv:'99.9%',ir:'98.3%'}
  ]}
];
function architecturalFilmCard(series,entry){return `<button type="button" data-architectural-model="${entry.model}" onclick="selectArchitecturalFilm(this,'${series.id}','${entry.model}')"><span>${series.label}</span><strong>${entry.model}</strong><small>VLT ${entry.vlt}</small><i><b>UV ${entry.uv}</b><b>IR ${entry.ir}</b>${entry.tser?`<b>TSER ${entry.tser}</b>`:''}</i><em>LIVE DEALER PRICE</em></button>`}
document.body.insertAdjacentHTML('beforeend',`<section id="architecturalFilmCatalog" class="window-film-catalog architectural-film-catalog hidden"><header class="order-center-header"><button class="order-center-brand" onclick="showOrderCenter()"><img loading="lazy" decoding="async" src="/quad-film-icon.png" alt="QUAD FILM"><span><b>QUAD FILM</b><small>ARCHITECTURAL FILM ORDERING</small></span></button><div><button class="order-home-button" onclick="showOrderCenter()">← PRODUCT CATEGORIES</button><button class="order-login-button" onclick="showLogin()">DEALER LOGIN</button></div></header><main class="window-film-main"><section class="window-film-intro"><span>04 · BUILDING PERFORMANCE</span><h1>Architectural Film Catalog</h1><p>Compare silver-sputter and copper-sputter architectural films. Every model below is supplied as a 1.52 m × 30 m roll.</p><div><b>HEAT CONTROL</b><b>HD VISION</b><b>NO SIGNAL INTERFERENCE</b><b>ANTI-SHATTER SUPPORT</b></div></section><section class="architectural-series-list">${architecturalFilmSeries.map(series=>`<article class="architectural-series"><header><div><span>${series.label}</span><h2>${series.title}</h2></div><p>${series.note}</p></header><div class="architectural-models">${series.models.map(entry=>architecturalFilmCard(series,entry)).join('')}</div></article>`).join('')}</section><section id="architecturalFilmQuickOrder" class="window-film-quick-order architectural-film-quick-order"><div><span>SELECTED ARCHITECTURAL FILM</span><h2 id="architecturalFilmSelectedModel">Select a model above</h2><p id="architecturalFilmSelectedDetail">1.52 m × 30 m roll · price and stock verified after sign-in</p></div><label>ROLL SIZE<select id="architecturalFilmSize" disabled><option value="1.52*30m">1.52 m × 30 m</option></select></label><label>QUANTITY<input id="architecturalFilmQty" type="number" min="1" value="1"></label><button type="button" onclick="addArchitecturalFilmOrder()">＋ ADD TO ORDER</button></section><section id="architecturalFilmSelectedList" class="window-film-selected-list hidden"><header><div><span>CURRENT ORDER</span><h2>Architectural Film Order List</h2></div><b id="architecturalFilmSelectedCount">0 ITEMS</b></header><div id="architecturalFilmSelectedRows"></div><button onclick="showDealerCheckout()">REVIEW ORDER &amp; CHECKOUT →</button><p>Live inventory and your customer price are verified again before Stripe payment.</p></section></main></section>`);
window.refreshArchitecturalFilmPrice=function(){
  const quick=document.getElementById('architecturalFilmQuickOrder');
  if(!quick?.dataset.model)return;
  const signedIn=Boolean(token&&state?.customer);
  const product=signedIn?catalogProductForSelection(quick.dataset.model,'1.52*30m',true):null;
  delete quick.dataset.productSku;
  if(product)quick.dataset.productSku=product.sku;
  const price=Number.isFinite(product?.price)?`$${product.price.toFixed(2)} / roll`:
    signedIn?'Dealer price unavailable':'Dealer price shown after sign-in';
  const stock=product?` · ${catalogInventoryUtils().availableQty(product)} in stock`:'';
  document.getElementById('architecturalFilmSelectedDetail').textContent=`1.52 m × 30 m · ${price}${stock}`;
};
window.showArchitecturalFilmCatalog=function(){
  window.refreshArchitecturalFilmPrice();
  showOnlyCustomerScreen('architecturalFilmCatalog');
  window.scrollTo({top:0,behavior:'auto'});
};
window.selectArchitecturalFilm=function(button,seriesId,model){
  document.querySelectorAll('.architectural-models button').forEach(item=>item.classList.toggle('selected',item===button));
  const quick=document.getElementById('architecturalFilmQuickOrder'),series=architecturalFilmSeries.find(item=>item.id===seriesId);
  quick.dataset.model=model;quick.dataset.series=series?.title||'Architectural Film';
  document.getElementById('architecturalFilmSelectedModel').textContent=model;
  window.refreshArchitecturalFilmPrice();
  quick.scrollIntoView({behavior:'smooth',block:'center'});
};
window.addArchitecturalFilmOrder=function(){
  if(!requireDealerForCatalogOrder('architectural-film'))return;
  const quick=document.getElementById('architecturalFilmQuickOrder'),model=quick.dataset.model,qty=Math.max(1,Math.floor(Number(document.getElementById('architecturalFilmQty').value||1))),product=quick.dataset.productSku?(state?.products||[]).find(item=>item.sku===quick.dataset.productSku):catalogProductForSelection(model,'1.52*30m',true);
  if(!model){alert('Please select an architectural film model first.');return}
  if(!product||product.purchasable===false||product.price===null){alert('This architectural film is not available in the live customer catalog yet.');return}
  const available=catalogInventoryUtils().availableQty(product);if(available<qty){alert(`Only ${available} roll(s) are currently available. Please contact QUAD if incoming stock is expected.`);return}
  const rows=document.getElementById('architecturalFilmSelectedRows'),row=document.createElement('div');row.dataset.model=model;row.dataset.size='1.52*30m';row.dataset.sku=product.sku;row.dataset.directSku=product.sku;row.dataset.qty=String(qty);
  row.innerHTML=`<div data-i18n-user-content><b>${esc(model)}</b><small>${esc(quick.dataset.series)} · 1.52 m × 30 m · $${Number(product.price).toFixed(2)}</small></div><strong>× ${qty}</strong><button aria-label="Remove item" onclick="this.parentElement.remove();updateArchitecturalFilmCount()">×</button>`;
  rows.appendChild(row);document.getElementById('architecturalFilmSelectedList').classList.remove('hidden');document.getElementById('architecturalFilmQty').value=1;updateArchitecturalFilmCount();document.getElementById('architecturalFilmSelectedList').scrollIntoView({behavior:'smooth',block:'start'});
};
window.updateArchitecturalFilmCount=function(){const rows=document.getElementById('architecturalFilmSelectedRows'),count=[...rows.children].reduce((sum,row)=>sum+Number(row.dataset.qty||1),0);document.getElementById('architecturalFilmSelectedCount').textContent=`${count} ITEM${count===1?'':'S'}`;if(!rows.children.length)document.getElementById('architecturalFilmSelectedList').classList.add('hidden')};

// Unified dealer checkout. Card details are collected only by Stripe Checkout.
document.body.insertAdjacentHTML('beforeend',`<section id="dealerCheckout" class="dealer-checkout hidden"><header class="order-center-header"><button class="order-center-brand" onclick="closeDealerCheckout()"><img loading="lazy" decoding="async" src="/quad-film-icon.png" alt="QUAD FILM"><span><b>QUAD FILM</b><small>统一结账</small></span></button><div><button class="order-home-button" onclick="closeDealerCheckout()">← 返回继续选货</button><button class="order-login-button" onclick="showLogin()">经销商登录</button></div></header><main class="checkout-main"><section class="checkout-title"><span>QUAD FILM · 经销商采购</span><h1>核对订单并付款</h1><p>不同产品分类的商品集中在这里统一确认。</p></section><div class="checkout-layout"><div class="checkout-left"><section class="checkout-card"><header><div><span>01</span><h2>订单商品</h2></div><b id="checkoutItemCount">0 项</b></header><div id="checkoutItems"></div><button class="checkout-add-more" onclick="showOrderCenter()">＋ 继续添加产品</button></section><section class="checkout-card"><header><div><span>02</span><h2>收货信息</h2></div></header><div class="checkout-fields"><label class="wide">公司 / 门店名称<input autocomplete="organization"></label><label>收货人<input autocomplete="name"></label><label>联系电话<input type="tel" placeholder="美国手机号码" autocomplete="tel"></label><label class="wide">街道地址<input placeholder="Street address" autocomplete="street-address"></label><label>城市<input placeholder="City" autocomplete="address-level2"></label><label>州<select autocomplete="address-level1"><option>NV · Nevada</option><option>CA · California</option><option>AZ · Arizona</option><option>TX · Texas</option></select></label><label>邮编<input inputmode="numeric" placeholder="ZIP Code" autocomplete="postal-code"></label></div></section><section class="checkout-card"><header><div><span>03</span><h2>配送方式</h2></div></header><label class="checkout-choice selected"><input type="radio" name="shipping" value="delivery" checked onchange="updateCheckoutTotals()"><i></i><span><b>标准商业配送</b><small>预计 3–5 个工作日 · 运费确认后计入</small></span><strong>待确认</strong></label><label class="checkout-choice"><input type="radio" name="shipping" value="pickup-las-vegas" onchange="updateCheckoutTotals()"><i></i><span><b>拉斯维加斯仓库自提</b><small>备货完成后通知取货 · 以拉斯维加斯仓库存为准</small></span><strong>$0</strong></label><label class="checkout-choice"><input type="radio" name="shipping" value="pickup-los-angeles" onchange="updateCheckoutTotals()"><i></i><span><b>洛杉矶仓库自提</b><small>备货完成后通知取货 · 以洛杉矶仓库存为准</small></span><strong>$0</strong></label></section><section class="checkout-card"><header><div><span>04</span><h2>付款方式</h2></div><em>安全支付</em></header><label class="checkout-choice selected"><input type="radio" name="payment" checked><i></i><span><b>信用卡 / 借记卡</b><small>Visa · Mastercard · American Express</small></span></label><p class="checkout-security">卡号、有效期和安全码仅在 Stripe 安全付款页面填写，QUaD 系统不保存完整信用卡资料。</p></section><label class="checkout-notes">订单备注<textarea placeholder="填写送货要求、PO 编号或其他说明（选填）"></textarea></label></div><aside class="checkout-summary"><span>订单汇总</span><h2>付款明细</h2><dl><div><dt>商品小计</dt><dd id="checkoutSubtotal">登录后显示</dd></div><div><dt>配送费</dt><dd id="checkoutShippingFee">待确认</dd></div><div><dt>销售税</dt><dd>按收货或自提地址计算</dd></div></dl><div class="checkout-total"><span>应付总额</span><b>确认后显示</b></div><div id="checkoutProgress" class="checkout-progress hidden" role="status" aria-live="polite"><b>请稍后，不要重复点击或关闭页面</b><div><i></i></div><span>正在准备付款…</span></div><button type="button" onclick="previewCheckoutSubmit()">确认订单并付款</button><small>系统将核对价格和库存，然后打开 Stripe 安全付款。</small><div class="checkout-assurance"><b>✓ 库存确认后付款</b><b>✓ 美国信用卡安全支付</b><b>✓ 订单与物流统一跟踪</b></div></aside></div></main></section>`);

const dealerCheckout=document.getElementById('dealerCheckout');
dealerCheckout.querySelector('.checkout-title')?.insertAdjacentHTML('afterend','<section class="checkout-customer-session"><span>CURRENT CUSTOMER</span><div data-i18n-user-content><strong id="checkoutCustomerIdentity"></strong><small id="checkoutCustomerAccount"></small></div><button type="button" onclick="logout()">SIGN OUT</button></section>');
dealerCheckout.querySelector('.checkout-title p').textContent='After sign-in, the server verifies your dealer pricing and warehouse inventory before opening Stripe Secure Checkout.';
dealerCheckout.querySelector('.checkout-card-fields')?.remove();
dealerCheckout.querySelector('.checkout-security').textContent='Card number, expiration date, CVC, and billing address are entered only on Stripe Secure Checkout. Eligible Apple devices will automatically offer Apple Pay.';
const checkoutAddressFields=dealerCheckout.querySelectorAll('.checkout-fields input,.checkout-fields select');
['checkoutCompany','checkoutRecipient','checkoutPhone','checkoutStreet','checkoutCity','checkoutState','checkoutPostalCode'].forEach((id,index)=>{if(checkoutAddressFields[index])checkoutAddressFields[index].id=id});
const checkoutAddressBox=dealerCheckout.querySelector('.checkout-fields');
checkoutAddressBox?.insertAdjacentHTML('afterend','<p id="checkoutAddressSaveStatus" class="checkout-security">After sign-in, delivery details are saved to your account and filled in automatically next time.</p>');
const deliveryChoice=dealerCheckout.querySelector('input[name="shipping"][value="delivery"]')?.closest('.checkout-choice');
if(deliveryChoice){
  deliveryChoice.querySelector('b').textContent='SHIPMENT (PARCEL / FREIGHT)';
  deliveryChoice.querySelector('small').textContent='Customer service confirms shipping based on address, weight, and service level';
  deliveryChoice.querySelector('strong').textContent='PENDING';
}
dealerCheckout.querySelector('.checkout-summary button').textContent='CONTINUE TO STRIPE SECURE CHECKOUT';
dealerCheckout.querySelector('.checkout-summary>small').textContent='Your payment environment is confirmed automatically after sign-in.';
const checkoutSummaryRows=dealerCheckout.querySelector('.checkout-summary dl');
if(checkoutSummaryRows){
  checkoutSummaryRows.innerHTML=`<div><dt>Wholesale Price</dt><dd id="checkoutListSubtotal">Shown after sign-in</dd></div><div class="checkout-tier-row"><dt>Dealer Level</dt><dd id="checkoutCustomerTier">Identified after sign-in</dd></div><div class="checkout-saving-row"><dt>Your Savings</dt><dd id="checkoutDiscount">Calculated after sign-in</dd></div><div><dt>Discounted Subtotal</dt><dd id="checkoutSubtotal">Shown after sign-in</dd></div><div><dt>Shipping</dt><dd id="checkoutShippingFee">Pending</dd></div><div><dt>Sales Tax</dt><dd>Calculated from the delivery or pickup location</dd></div>`;
}

const checkoutEnglishText=new Map([
  ['统一结账','UNIFIED CHECKOUT'],['← 返回继续选货','← CONTINUE SHOPPING'],['经销商登录','DEALER LOGIN'],
  ['QUAD FILM · 经销商采购','QUAD FILM · DEALER ORDERING'],['核对订单并付款','REVIEW ORDER & PAY'],
  ['订单商品','ORDER ITEMS'],['0 项','0 ITEMS'],['＋ 继续添加产品','＋ ADD MORE PRODUCTS'],['收货信息','DELIVERY INFORMATION'],
  ['公司 / 门店名称','COMPANY / STORE NAME'],['收货人','RECIPIENT'],['联系电话','PHONE'],['街道地址','STREET ADDRESS'],['城市','CITY'],['州','STATE'],['邮编','ZIP CODE'],
  ['配送方式','DELIVERY METHOD'],['拉斯维加斯仓库自提','LAS VEGAS WAREHOUSE PICKUP'],['洛杉矶仓库自提','LOS ANGELES WAREHOUSE PICKUP'],
  ['备货完成后通知取货 · 以拉斯维加斯仓库存为准','Pickup notification after preparation · Subject to Las Vegas inventory'],
  ['备货完成后通知取货 · 以洛杉矶仓库存为准','Pickup notification after preparation · Subject to Los Angeles inventory'],
  ['付款方式','PAYMENT METHOD'],['安全支付','SECURE PAYMENT'],['信用卡 / 借记卡','CREDIT / DEBIT CARD'],['订单备注','ORDER NOTES'],
  ['订单汇总','ORDER SUMMARY'],['付款明细','PAYMENT DETAILS'],['应付总额','TOTAL DUE'],['确认后显示','CONFIRMED AT CHECKOUT'],
  ['✓ 库存确认后付款','✓ PAY AFTER INVENTORY VERIFICATION'],['✓ 美国信用卡安全支付','✓ SECURE U.S. CARD PAYMENT'],['✓ 订单与物流统一跟踪','✓ UNIFIED ORDER & SHIPPING TRACKING']
]);
const checkoutWalker=document.createTreeWalker(dealerCheckout,NodeFilter.SHOW_TEXT);
while(checkoutWalker.nextNode()){const node=checkoutWalker.currentNode,key=node.nodeValue.trim();if(checkoutEnglishText.has(key))node.nodeValue=node.nodeValue.replace(key,checkoutEnglishText.get(key))}
dealerCheckout.querySelector('input[autocomplete="tel"]')?.setAttribute('placeholder','U.S. phone number');
dealerCheckout.querySelector('.checkout-notes textarea')?.setAttribute('placeholder','Delivery instructions, PO number, or other notes (optional)');

function checkoutPreviewItems(){
  const items=[];
  document.querySelectorAll('#ppfSelectedRows>div').forEach(row=>{const model=row.dataset.model||row.querySelector('b')?.textContent?.trim()||'',size=row.dataset.size||'',product=row.dataset.directSku?(state?.products||[]).find(item=>item.sku===row.dataset.directSku):catalogProductForSelection(model,size);items.push({category:'PPF 漆面保护膜',type:'ppf',sku:product?.sku||row.dataset.sku||`${model} | ${size}`,name:model||'PPF',detail:row.querySelector('small')?.textContent||'所选规格',qty:(row.querySelector('strong')?.textContent||'× 1').replace(/[^0-9]/g,'')||'1'})});
  document.querySelectorAll('#wrapSelectedRows .wrap-selected-row').forEach(row=>{const detail=row.querySelector('small')?.textContent||'',model=row.dataset.model||detail.split('·')[0].trim(),size=row.dataset.size||'',product=row.dataset.directSku?(state?.products||[]).find(item=>item.sku===row.dataset.directSku):catalogProductForSelection(model,size);items.push({category:'汽车改色膜',type:'color-wrap',sku:product?.sku||row.dataset.sku||`${model} | ${size}`,name:row.querySelector('b')?.textContent||'改色膜',detail:detail||'所选规格',qty:(row.querySelector('strong')?.textContent||'× 1').replace(/[^0-9]/g,'')||'1'})});
  document.querySelectorAll('#windowFilmSelectedRows>div').forEach(row=>{const model=row.dataset.model||row.querySelector('b')?.textContent?.trim()||'',size=row.dataset.size||'',product=row.dataset.directSku?(state?.products||[]).find(item=>item.sku===row.dataset.directSku):windowFilmProductForSelection(model,size);items.push({category:'汽车窗膜',type:'window-film',sku:product?.sku||row.dataset.sku||`${model} | ${size}`,name:model||'窗膜',detail:row.querySelector('small')?.textContent||'所选规格',qty:(row.querySelector('strong')?.textContent||'× 1').replace(/[^0-9]/g,'')||'1'})});
  document.querySelectorAll('#architecturalFilmSelectedRows>div').forEach(row=>{const model=row.dataset.model||'',size=row.dataset.size||'1.52*30m',product=(state?.products||[]).find(item=>item.sku===row.dataset.directSku)||catalogProductForSelection(model,size,true);items.push({category:'Architectural Film 建筑膜',type:'architectural-film',sku:product?.sku||row.dataset.sku||`${model} | ${size}`,name:model||'Architectural Film',detail:row.querySelector('small')?.textContent||'1.52 m × 30 m',qty:row.dataset.qty||'1'})});
  return items;
}

function dealerPriceForSku(sku){
  const key=String(sku||'').trim().toLowerCase(),products=(state?.products||[]).filter(product=>product.purchasable!==false);
  const exact=products.find(product=>[product.sku,product.model].some(value=>String(value||'').trim().toLowerCase()===key));
  if(exact)return exact;
  const suffixMatches=products.filter(product=>[product.sku,product.model].some(value=>String(value||'').trim().toLowerCase().endsWith(`-${key}`)));
  return suffixMatches.length===1?suffixMatches[0]:null;
}
function checkoutDeliveryProfile(){return {company:document.getElementById('checkoutCompany')?.value.trim()||'',recipient:document.getElementById('checkoutRecipient')?.value.trim()||'',phone:document.getElementById('checkoutPhone')?.value.trim()||'',street:document.getElementById('checkoutStreet')?.value.trim()||'',city:document.getElementById('checkoutCity')?.value.trim()||'',state:document.getElementById('checkoutState')?.value.split(' · ')[0].trim()||'',postalCode:document.getElementById('checkoutPostalCode')?.value.trim()||'',country:'US'}}
async function saveCheckoutDeliveryProfile(showStatus=true){
  if(!token||!state)return;
  const status=document.getElementById('checkoutAddressSaveStatus');
  try{
    if(showStatus&&status)status.textContent='Saving delivery information…';
    const result=await api('/api/customer/delivery-profile',{method:'POST',body:JSON.stringify(checkoutDeliveryProfile())});
    state.customer.deliveryProfile=result.deliveryProfile;
    if(status)status.textContent='✓ Delivery information saved for your next checkout.';
  }catch(error){if(status)status.textContent=`Delivery information could not be saved: ${error.message}`;throw error}
}
const checkoutAddressStatus=document.getElementById('checkoutAddressSaveStatus');
if(checkoutAddressStatus)checkoutAddressStatus.textContent='Delivery information is saved securely when you continue to payment.';
function dealerTierLabel(){const labels={standard:'Wholesale Price',bronze:'Bronze Dealer Price',silver:'Silver Dealer Price',gold:'Gold Dealer Price',strategic:'Strategic Partner Price'};return labels[state?.customer?.priceTier]||state?.customer?.priceTierName||'Dealer Price'}
function updateStripeEnvironmentLabel(){
  const live=state?.paymentEnvironment==='live';
  const note=dealerCheckout.querySelector('.checkout-summary>small');
  const intro=dealerCheckout.querySelector('.checkout-title p');
  if(note)note.textContent=live?'Stripe live mode is active. Confirming payment will create a real charge.':'Stripe test mode is active. No real charge will be made.';
  if(intro)intro.textContent=`After sign-in, the server verifies your dealer pricing and warehouse inventory before opening Stripe ${live?'Live':'Test'} Secure Checkout.`;
}
function dealerPriceHtml(item){
  if(!token||!state)return '<span class="checkout-price pending">Sign in to view your price</span>';
  const product=dealerPriceForSku(item.sku);
  if(!product||product.price===null)return '<span class="checkout-price pending">Server price verification</span>';
  const list=Number(product.listPrice),price=Number(product.price),hasList=Number.isFinite(list)&&list>0;
  const discount=hasList&&price<list?Math.round(price/list*100):100;
  const translate=value=>window.QuadI18n?.t(value)||value;
  return `<span class="checkout-price">${hasList?`<del>${esc(translate('Wholesale'))} $${list.toFixed(2)}</del>`:''}<small>${esc(translate(dealerTierLabel()))}${hasList&&price<list?` · ${discount}% ${esc(translate('of wholesale'))}`:''}</small><b>${esc(translate('Your Price'))} $${price.toFixed(2)}</b></span>`;
}

window.showDealerCheckout=function(){
  if(!token||!state?.customer){window.quadResumeDealerCheckout=true;showLogin();return}
  showOnlyCustomerScreen('dealerCheckout');
  const items=checkoutPreviewItems(),container=document.getElementById('checkoutItems');
  const unavailableCatalogItem=items.find(item=>item.type&&!dealerPriceForSku(item.sku));
  if(unavailableCatalogItem){alert('A selected model and size are no longer available. Please return to the product page and select again.');showOrderCenter();return}
  const translate=value=>window.QuadI18n?.t(value)||value;
  container.innerHTML=items.length?items.map((item,index)=>{const product=dealerPriceForSku(item.sku),resolvedSku=product?.sku||item.sku;return `<article class="checkout-item" data-sku="${esc(resolvedSku)}"><span>${String(index+1).padStart(2,'0')}</span><div><small>${esc(translate(item.category))}</small><b data-i18n-user-content>${esc(item.name)}</b><em data-i18n-user-content>${esc(item.detail)}</em></div><label>${esc(translate('Quantity'))}<input type="number" min="1" value="${item.qty}" onchange="updateCheckoutTotals()"></label>${dealerPriceHtml({...item,sku:resolvedSku})}<button aria-label="${esc(translate('Remove product'))}" onclick="this.closest('article').remove();updateCheckoutTotals()">×</button></article>`}).join(''):`<p>${esc(translate('Your cart is empty. Return to the product categories to select products.'))}</p>`;
  document.getElementById('dealerCheckout').classList.remove('hidden');
  document.getElementById('checkoutCustomerIdentity').textContent=state.customer.businessName||state.customer.contactName||state.customer.account||'';
  document.getElementById('checkoutCustomerAccount').textContent=[state.customer.contactName,state.customer.account].filter(Boolean).join(' · ');
  if(state?.customer){
    const saved=state.customer.deliveryProfile||{};
    document.getElementById('checkoutCompany').value=saved.company||state.customer.businessName||'';
    document.getElementById('checkoutRecipient').value=saved.recipient||state.customer.contactName||'';
    document.getElementById('checkoutPhone').value=saved.phone||state.customer.phone||'';
    document.getElementById('checkoutStreet').value=saved.street||'';
    document.getElementById('checkoutCity').value=saved.city||'';
    if(saved.state)document.getElementById('checkoutState').value=[...document.getElementById('checkoutState').options].find(option=>option.value.startsWith(saved.state))?.value||document.getElementById('checkoutState').value;
    document.getElementById('checkoutPostalCode').value=saved.postalCode||'';
  }
  updateDealerIdentity();
  updateStripeEnvironmentLabel();
  updateCheckoutTotals();window.scrollTo({top:0,behavior:'auto'});
};
window.closeDealerCheckout=function(){document.getElementById('dealerCheckout')?.classList.add('hidden');showOrderCenter()};
window.updateCheckoutTotals=function(){
  const rows=[...document.querySelectorAll('#checkoutItems .checkout-item')],count=rows.reduce((sum,row)=>sum+Math.max(1,Number(row.querySelector('input')?.value||1)),0),fulfillment=String(document.querySelector('input[name="shipping"]:checked')?.value||''),pickup=fulfillment.startsWith('pickup-'),button=document.querySelector('#dealerCheckout .checkout-summary button');
  let listSubtotal=0,agreementSubtotal=0,priced=Boolean(token&&state)&&rows.length>0;
  rows.forEach(row=>{const product=dealerPriceForSku(row.dataset.sku),qty=Math.max(1,Number(row.querySelector('input')?.value||1)),list=Number(product?.listPrice),price=Number(product?.price);if(!product||product.price===null||!Number.isFinite(price)){priced=false;return}agreementSubtotal+=price*qty;listSubtotal+=(Number.isFinite(list)&&list>0?list:price)*qty});
  const savings=Math.max(0,listSubtotal-agreementSubtotal),discount=listSubtotal>0?Math.round(agreementSubtotal/listSubtotal*100):100;
  document.getElementById('checkoutItemCount').textContent=`${count} ROLL${count===1?'':'S'}`;
  document.getElementById('checkoutListSubtotal').textContent=priced?`$${listSubtotal.toFixed(2)}`:'Server verification';
  document.getElementById('checkoutCustomerTier').textContent=token&&state?dealerTierLabel():'Please sign in';
  document.getElementById('checkoutDiscount').textContent=priced&&savings>0?`${discount}% of wholesale · Save $${savings.toFixed(2)}`:priced?'Wholesale price':'Calculated by server';
  document.getElementById('checkoutSubtotal').textContent=priced?`$${agreementSubtotal.toFixed(2)}`:'Server verification';
  document.querySelector('#dealerCheckout .checkout-total b').textContent=priced?`$${agreementSubtotal.toFixed(2)} + tax`:'Confirmed by Stripe';
  document.getElementById('checkoutShippingFee').textContent=pickup?'$0':'Pending';
  if(button)button.textContent=pickup?`CONTINUE TO STRIPE ${state?.paymentEnvironment==='live'?'LIVE':'TEST'} CHECKOUT`:'PAY FOR PRODUCTS (SHIPPING CONFIRMED LATER)';
  document.querySelectorAll('input[name="shipping"]').forEach(input=>input.closest('.checkout-choice')?.classList.toggle('selected',input.checked));
};
let dealerCheckoutSubmitting=false;
function dealerCheckoutProgress(step,text){
  const box=document.getElementById('checkoutProgress');
  if(!box)return;
  box.classList.toggle('hidden',!step);
  box.dataset.step=String(step||0);
  const label=box.querySelector('span');if(label&&text)label.textContent=text;
}
function stableDealerCheckoutRequestId(payload){
  const signature=JSON.stringify(payload);
  const storageKey='quadCustomer.checkoutRequest';
  try{
    const saved=JSON.parse(sessionStorage.getItem(storageKey)||'null');
    if(saved?.signature===signature&&saved?.requestId)return saved.requestId;
    const requestId=`customer-checkout-${Date.now()}-${Math.random().toString(36).slice(2,10)}`;
    sessionStorage.setItem(storageKey,JSON.stringify({signature,requestId}));
    return requestId;
  }catch{return `customer-checkout-${Date.now()}-${Math.random().toString(36).slice(2,10)}`}
}
window.previewCheckoutSubmit=async function(){
  const button=document.querySelector('#dealerCheckout .checkout-summary button');
  if(dealerCheckoutSubmitting)return;
  dealerCheckoutSubmitting=true;
  document.getElementById('dealerCheckout')?.classList.add('checkout-processing');
  if(button){button.disabled=true;button.textContent='PLEASE WAIT…'}
  dealerCheckoutProgress(1,'1/4 · Saving delivery information…');
  try{
    if(!token||!state?.customer){window.quadResumeDealerCheckout=true;showLogin();throw new Error('Please sign in with your dealer account. You will return to checkout after sign-in.')}
    const rows=[...document.querySelectorAll('#checkoutItems .checkout-item')];
    if(!rows.length)throw new Error('Your cart is empty. Please select a product first.');
    const grouped=new Map();
    rows.forEach(row=>{const sku=row.dataset.sku?.trim(),qty=Math.max(1,Math.floor(Number(row.querySelector('input')?.value||1)));if(sku)grouped.set(sku,(grouped.get(sku)||0)+qty)});
    if(!grouped.size)throw new Error('No valid purchasable SKU was found. Return to the product page and select a model again.');
    const fulfillment=document.querySelector('input[name="shipping"]:checked')?.value;
    if(!['delivery','pickup-las-vegas','pickup-los-angeles'].includes(fulfillment))throw new Error('Select shipment or warehouse pickup.');
    const shippingAddress=fulfillment==='delivery'?checkoutDeliveryProfile():null;
    if(shippingAddress&&(!shippingAddress.recipient||!shippingAddress.phone||!shippingAddress.street||!shippingAddress.city||!shippingAddress.state||!shippingAddress.postalCode))throw new Error('For shipment, enter the recipient, phone, street, city, state, and ZIP code.');
    dealerCheckoutProgress(2,'2/4 · Verifying price and inventory…');
    const locale=window.QuadI18n?.locale||localStorage.getItem('quadCustomer.locale')||'en';
    const checkoutPayload={items:[...grouped].map(([sku,qty])=>({sku,qty})),fulfillment,shippingAddress,notes:document.querySelector('.checkout-notes textarea')?.value||'',locale};
    checkoutPayload.requestId=stableDealerCheckoutRequestId(checkoutPayload);
    dealerCheckoutProgress(3,'3/4 · Creating secure Stripe payment…');
    const result=await api('/api/customer/checkout-session',{method:'POST',headers:{'Idempotency-Key':checkoutPayload.requestId},body:JSON.stringify(checkoutPayload),timeoutMs:60000});
    if(!result.checkoutUrl)throw new Error('Stripe Checkout did not return a secure payment URL.');
    dealerCheckoutProgress(4,'4/4 · Redirecting to Stripe. Please do not click again…');
    button.textContent='OPENING STRIPE…';
    window.location.assign(result.checkoutUrl);
  }catch(error){alert(error.message);dealerCheckoutSubmitting=false;document.getElementById('dealerCheckout')?.classList.remove('checkout-processing');dealerCheckoutProgress(0);if(button){button.disabled=false;updateCheckoutTotals()}}
};
window.previewWrapCheckout=window.showDealerCheckout;
window.previewWindowFilmCheckout=window.showDealerCheckout;

window.addEventListener('pageshow',event=>{
  if(!event.persisted)return;
  const productionPayButton=wrapProductionForm.querySelector('button');
  productionPayButton.disabled=false;
  wrapProductionForm.querySelector('[role="status"]').textContent='';
  dealerCheckoutSubmitting=false;
  document.getElementById('dealerCheckout')?.classList.remove('checkout-processing');
  dealerCheckoutProgress(0);
  const button=document.querySelector('#dealerCheckout .checkout-summary button');
  if(button){button.disabled=false;updateCheckoutTotals()}
});

const customerLoginWithoutResume=login;
login=async function(){
  await customerLoginWithoutResume();
  if(token&&state&&window.quadResumeCustomWrapPayment){window.quadResumeCustomWrapPayment=false;window.showColorWrapCatalog();setTimeout(()=>window.submitCustomPrintedFilmPayment(),0);return}
  if(token&&state&&window.quadResumeDealerCheckout){window.quadResumeDealerCheckout=false;window.showDealerCheckout()}
  if(token&&state){const resumeCatalog=sessionStorage.getItem('quadCustomer.resumeCatalog');if(resumeCatalog){sessionStorage.removeItem('quadCustomer.resumeCatalog');openProductCategory(resumeCatalog)}}
  if(token&&state&&new URLSearchParams(location.search).get('catalog')==='color-wrap'&&filmCutModel(new URLSearchParams(location.search).get('model')))window.showColorWrapCatalog();
  if(token&&state&&window.quadResumeWrapPurchase){
    window.quadResumeWrapPurchase=false;
    if(!wrapProductionForm.hidden)wrapProductionForm.requestSubmit();
  }
};

const showOrderCenterWithoutCheckout=window.showOrderCenter;
window.showOrderCenter=function(){document.getElementById('dealerCheckout')?.classList.add('hidden');showOrderCenterWithoutCheckout()};
if(new URLSearchParams(location.search).get('preview')==='checkout-cn-v1') setTimeout(()=>showDealerCheckout(),0);
if(new URLSearchParams(location.search).get('catalog')==='architectural-film') setTimeout(()=>showArchitecturalFilmCatalog(),0);
if(new URLSearchParams(location.search).get('catalog')==='color-wrap') setTimeout(()=>showColorWrapCatalog(),0);

const colorWrapVideo = document.querySelector('#orderCenter video source[src*="quad-color-wrap-loop-web.mp4"]')?.parentElement;
if (colorWrapVideo) {
  colorWrapVideo.poster = '/assets/quad-color-wrap-cover.jpg';
  colorWrapVideo.addEventListener('error', () => {
    const fallback = document.createElement('img');
    fallback.src = '/assets/quad-color-wrap-cover.jpg';
    fallback.alt = 'QUaD 汽车改色膜展示';
    colorWrapVideo.replaceWith(fallback);
  });
}
