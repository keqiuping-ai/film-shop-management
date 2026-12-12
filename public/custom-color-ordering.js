(() => {
  const trigger = document.getElementById('openCustomColors');
  const panel = document.getElementById('customColorPicker');
  const search = document.getElementById('wrapColorSearch');
  let catalog;
  let sequence = 0;
  const zh = () => String(window.QuadI18n?.locale || localStorage.getItem('quadCustomer.locale')).startsWith('zh');
  const copy = (english, chinese) => zh() ? chinese : english;

  function parse(value) {
    return /^QD[-\s]?(\d{1,4})(?:\s+(MATTE|SILVER GLOSS|GLOSS))?$/i.exec(value.trim());
  }

  const vehicleImage = new Image();
  const paint = typeof Path2D === 'function' && new Path2D(
    'M24 297 Q44 262 75 245 Q111 219 193 215 Q207 214 233 223 Q262 236 299 241 ' +
    'L315 193 Q345 168 383 192 L409 218 Q432 232 427 268 L422 265 ' +
    'Q418 240 406 249 Q393 259 394 289 L381 307 Q348 332 295 358 ' +
    'Q304 300 278 289 Q247 280 222 318 Q214 337 209 359 L205 394 ' +
    'Q200 405 184 405 L155 407 Q144 408 141 402 L109 405 L90 400 L62 380 ' +
    'L46 362 L38 344 L57 349 L91 372 L109 377 L115 374 L77 348 Q46 340 24 320 Z ' +
    'M95 326 Q116 306 151 304 L181 300 Q168 317 145 336 Q109 353 95 326 Z ' +
    'M289 242 Q315 215 318 196 Q346 184 361 204 L372 221 Q361 235 347 242 L318 249 Z ' +
    'M351 239 Q364 233 375 222 Q369 205 357 195 Q378 191 395 207 L401 215 Q384 231 351 239 Z ' +
    'M290 253 Q298 235 320 238 Q336 245 323 251 L308 258 Z M123 397 L136 386 L147 377 L168 343 L202 333 L209 337 L188 395 L166 400 Z');
  let vehicleReady;
  function vehiclePreview(canvas, hex, finish) {
    if (!paint) return Promise.reject(new Error('Canvas preview unavailable.'));
    vehicleReady ||= new Promise((resolve, reject) => {
      vehicleImage.onload = resolve;
      vehicleImage.onerror = reject;
      vehicleImage.src = '/retail/assets/wrap-swatches/tpuqd56-thumb.webp';
    });
    return vehicleReady.then(() => {
      const ctx = canvas.getContext('2d');
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.drawImage(vehicleImage, 0, 0);
      ctx.save();
      ctx.clip(paint, 'evenodd');
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = '#' + hex;
      ctx.fillRect(0, 0, 450, 425);
      const shine = ctx.createLinearGradient(0, 190, 0, 390);
      shine.addColorStop(0, 'transparent');
      shine.addColorStop(.29, finish === 'matte' ? 'rgba(255,255,255,.04)' : 'rgba(255,255,255,.29)');
      shine.addColorStop(.52, 'transparent');
      shine.addColorStop(.78, finish === 'silver-gloss' ? 'rgba(255,255,255,.24)' : 'rgba(255,255,255,.05)');
      shine.addColorStop(1, 'transparent');
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = shine;
      ctx.fillRect(0, 0, 450, 425);
      ctx.restore();
    });
  }

  function showMessage(message) {
    panel.hidden = false;
    panel.textContent = message;
  }

  async function showColors(value, open = false) {
    const current = ++sequence;
    const match = parse(value);
    if (!open && !match && !/^QD-/i.test(value.trim())) {
      panel.hidden = true;
      return;
    }
    showMessage(copy('Loading color swatches…', '正在加载色块…'));
    try {
      catalog ||= api('/api/customer/custom-colors').catch(error => {
        catalog = null;
        throw error;
      });
      const { colors, finishes, meters } = await catalog;
      if (current !== sequence) return;
      const number = Number(match?.[1]);
      const hex = colors[number - 1];
      if (value.trim() && !hex && !open) {
        showMessage(copy('No matching custom color. Enter a paper swatch code from QD-0001 to QD-2000.', '找不到该定制色。请输入纸质色卡上的 QD-0001 至 QD-2000。'));
        return;
      }
      panel.innerHTML = `<h2>${copy('Custom Colors', '自选颜色')}</h2>
        <p>${copy('Made to order. Match the color code with your printed swatch.', '按单生产。请对照纸质色卡确认色号。')}</p>
        <div class="custom-color-results"></div><p role="status"></p>`;
      const results = panel.querySelector('.custom-color-results');
      if (!hex) {
        search.focus();
        const picker = document.createElement('input');
        picker.type = 'number';
        picker.min = '1';
        picker.max = String(colors.length);
        picker.placeholder = '1–2000';
        picker.setAttribute('aria-label', copy('Swatch number', '色号数字'));
        picker.onchange = () => {
          if (!picker.checkValidity() || !picker.value) return;
          search.value = 'QD-' + picker.value.padStart(4, '0');
          showColors(search.value);
        };
        results.append(picker);
        return;
      }
      const code = 'QD-' + String(number).padStart(4, '0');
      results.innerHTML = `<div class="custom-color-chip" style="background:#${hex}" role="img" aria-label="${code}"></div>
        <div><strong>${code}</strong><p>${copy('Digital preview. Confirm the finish against the physical swatch.', '屏幕色块供预览，实际表面效果以实物色卡为准。')}</p></div>`;
      const options = document.createElement('select');
      options.setAttribute('aria-label', copy('Finish', '表面效果'));
      const status = panel.querySelector('[role="status"]');
      options.add(new Option(copy('Choose a finish', '请选择表面效果'), ''));
      finishes.forEach(finish => options.add(new Option(
        `${zh() ? finish.zh : finish.en} · $${finish.price.toLocaleString('en-US')} USD`,
        finish.id
      )));
      if (!finishes.length) return;
      const size = document.createElement('p');
      size.textContent = `1.52 m × ${meters} m · ${copy('1 roll', '1 卷')}`;
      results.append(size);
      const preferred = { MATTE: 'matte', 'SILVER GLOSS': 'silver-gloss', GLOSS: 'gloss' }[match[2]?.toUpperCase()];
      const pending = sessionStorage.getItem('quadCustomer.customColorFinish');
      if (finishes.some(finish => finish.id === preferred || finish.id === pending)) options.value = pending || preferred;
      sessionStorage.removeItem('quadCustomer.customColorFinish');
      const preview = document.createElement('details');
      preview.className = 'custom-color-preview';
      preview.innerHTML = `<summary>${copy('Preview on a sample vehicle', '在示例车辆上预览')}</summary>
        <canvas width="450" height="425" role="img" aria-label="${copy('Vehicle color simulation', '车辆改色模拟')}"></canvas>
        <p>${copy('Illustration only. Use the physical swatch to confirm color and finish.', '效果仅供示意，请以实物色卡确认颜色和表面效果。')}</p>`;
      const updatePreview = () => {
        if (preview.open) vehiclePreview(preview.querySelector('canvas'), hex, options.value).catch(() => {
          preview.querySelector('p').textContent = copy('Vehicle preview could not load.', '车辆预览暂时无法加载。');
        });
      };
      preview.ontoggle = updatePreview;
      options.onchange = () => {
        button.disabled = !options.value;
        updatePreview();
      };
      const button = document.createElement('button');
      button.type = 'button';
      button.disabled = !options.value;
      button.textContent = copy('Continue to secure payment', '继续安全付款');
      const requestIds = new Map();
      button.onclick = async () => {
        if (!requireDealerForCatalogOrder('color-wrap')) {
          sessionStorage.setItem('quadCustomer.customColorFinish', options.value);
          sessionStorage.setItem('quadCustomer.customColorSearch', value);
          return;
        }
        button.disabled = true;
        options.disabled = true;
        status.textContent = copy('Opening secure payment…', '正在打开安全付款…');
        try {
          const requestId = requestIds.get(options.value) || crypto.randomUUID();
          requestIds.set(options.value, requestId);
          const order = await api('/api/customer/custom-printed-film/checkout-session', {
            method: 'POST', timeoutMs: 60000,
            body: JSON.stringify({ requestId, customColorCode: code, customColorFinish: options.value, locale: window.QuadI18n?.locale })
          });
          if (!order.checkoutUrl) throw new Error(copy('Payment page unavailable.', '付款页面暂时无法打开。'));
          window.location.assign(order.checkoutUrl);
        } catch (error) {
          status.textContent = error.message;
          button.disabled = false;
          options.disabled = false;
        }
      };
      results.append(options, button);
      panel.append(preview);
    } catch {
      if (current === sequence) showMessage(copy('Could not load custom colors. Please try again.', '定制色加载失败，请重试。'));
    }
  }

  const orderSearch = window.searchWrapColors;
  window.searchWrapColors = value => {
    orderSearch(value);
    showColors(value);
  };
  trigger.onclick = () => showColors(search.value, true);
  const openWrapCatalog = window.showColorWrapCatalog;
  window.showColorWrapCatalog = (...args) => {
    const result = openWrapCatalog(...args);
    const pending = sessionStorage.getItem('quadCustomer.customColorSearch');
    if (pending) {
      sessionStorage.removeItem('quadCustomer.customColorSearch');
      search.value = pending;
      window.searchWrapColors(search.value);
      panel.scrollIntoView({ block: 'center' });
    }
    return result;
  };
  window.addEventListener('pageshow', event => {
    if (event.persisted && !panel.hidden) showColors(search.value, true);
  });
})();
