// Lazy-load the staff desk only after an authorized account opens its home tile.
(() => {
  'use strict';
  if (window.QuadPetMenu) return;
  const version = '13';
  let scriptReady, styleReady;
  function identity() {
    const ctx = window.getQuadCallContext?.();
    const u = ctx?.user;
    if (!u?.id || !(u.role === 'owner' || u.permissions?.petOrdersManage === true || ctx.state?.permissions?.petOrdersManage === true)) return null;
    const token = localStorage.getItem('filmShopCloud.token');
    return token ? { userId: String(u.id), token, owner:u.role === 'owner' } : null;
  }
  function asset(kind) {
    return new Promise((resolve, reject) => {
      const js = kind === 'script';
      const tag = document.createElement(kind);
      if (js) tag.src = '/pet-orders.js?v=' + version;
      else { tag.rel = 'stylesheet'; tag.href = '/pet-orders.css?v=' + version; }
      tag.onload = resolve;
      tag.onerror = () => {
        tag.remove();
        if (js) scriptReady = null;
        else styleReady = null;
        reject(new Error('无法加载宠物订单工作台，请检查网络后重试。'));
      };
      document.head.append(tag);
    });
  }
  async function open() {
    if (!identity()) return;
    const tile = document.querySelector('[data-module="petOrders"]');
    if (tile) tile.disabled = true;
    try {
      await Promise.all([scriptReady ||= asset('script'), styleReady ||= asset('link')]);
      if (identity()) window.QuadPetOrders.open(identity);
    } catch (error) {
      if (identity()) window.alert(error.message);
    } finally {
      if (tile) tile.disabled = false;
    }
  }
  function sync() {
    window.QuadPetOrders?.checkAccount();
    const grid = document.querySelector('#view .module-grid');
    if (!grid) return;
    const existing = grid.querySelector('[data-module="petOrders"]');
    if (!identity()) { existing?.remove(); return; }
    if (existing) return;
    const tile = document.createElement('button');
    tile.className = 'module-tile';
    tile.type = 'button';
    tile.dataset.module = 'petOrders';
    tile.style.setProperty('--module-accent', '#087c74');
    tile.style.setProperty('--module-accent-2', '#43c8ae');
    tile.style.setProperty('--module-border', '#83cfc5');
    const icon = document.createElement('span');
    icon.className = 'module-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = '🐾';
    const name = document.createElement('strong');
    const caption = document.createElement('small');
    const en = document.documentElement.lang.startsWith('en') || document.querySelector('#langToggle')?.textContent.trim() === '中文';
    name.textContent = en ? 'Pet Decal Orders' : '宠物车贴订单';
    caption.textContent = en ? 'Callbacks, photos, proofs and shipping' : '客户回电、收图、样稿、付款与发货';
    tile.append(icon, name, caption);
    tile.addEventListener('click', open);
    const anchor = grid.querySelector('[data-module="orders"]') || grid.querySelector('[data-module="rollProduction"]');
    if (anchor) anchor.after(tile);
    else grid.append(tile);
  }
  window.QuadPetMenu = { open, sync };
  const observer = new MutationObserver(sync);
  const app = document.getElementById('app');
  const view = document.getElementById('view');
  if (app) observer.observe(app, { attributes: true, attributeFilter: ['class'] });
  if (view) observer.observe(view, { childList: true });
  window.addEventListener('storage', sync);
  window.addEventListener('pageshow', sync);
  sync();
})();
