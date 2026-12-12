(() => {
  const trigger = document.getElementById('openCustomColors');
  const panel = document.getElementById('customColorPicker');
  const search = document.getElementById('wrapColorSearch');
  const filter = trigger.closest('.wrap-filter');
  document.querySelector('.wrap-tools').after(panel);
  let catalog;
  let sequence = 0;
  let colorScrollObserver;
  let browsePosition;
  let pickerView;
  const zh = () => String(window.QuadI18n?.locale || localStorage.getItem('quadCustomer.locale')).startsWith('zh');
  const copy = (english, chinese) => zh() ? chinese : english;

  function parse(value) {
    return /^QD[-\s]?(\d{1,4})(?:\s+(MATTE|MAT|SILVER GLOSS|GLOSS))?$/i.exec(value.trim());
  }

  const vehicleImage = new Image();
  // Paintable panels traced against the full-size Ivory White photo, in 675 px coordinates.
  const bodyPanels = [
    'M32 450 C61 400 87 379 145 364 L262 333 C305 344 382 351 459 359 ' +
    'C471 338 477 304 493 287 C503 276 514 272 528 274 C552 274 573 286 586 303 ' +
    'C600 313 621 318 632 335 ' +
    'C637 344 640 356 639 370 C633 352 622 347 612 358 C600 371 593 406 589 438 ' +
    'L568 450 L432 535 C445 495 453 475 426 447 C410 431 389 434 367 454 ' +
    'C345 476 332 509 329 564 L326 605 Q312 612 283 615 L216 619 ' +
    'Q176 620 165 602 L147 575 L177 574 Q196 597 219 604 L258 602 ' +
    'Q271 589 265 575 Q249 546 227 542 Q203 538 184 549 ' +
    'Q165 538 148 520 Q132 502 107 491 Q78 472 58 466 Q42 461 32 450 Z',
    'M188 498 C219 471 275 448 318 442 Q338 439 333 450 ' +
    'C317 473 275 505 247 512 Q209 520 188 498 Z',
    'M478 349 Q488 310 509 292 Q528 275 553 290 Q576 301 581 311 ' +
    'Q568 329 536 340 L516 345 L503 346 Z',
    'M487 357 Q492 348 503 343 Q499 331 507 327 Q526 323 539 337 ' +
    'Q547 345 538 350 Q527 354 511 354 L500 362 Q491 368 487 357 Z',
    'M450 433 Q453 431 456 433 L467 475 Q468 480 463 480 Q455 471 450 433 Z'
  ].join(' ');
  // Narrow paint returns where the body meets the glass, rear wheel and splitter.
  const paintReturns = [
    'M458 360 C468 338 474 310 485 295 C493 283 506 274 519 274 L524 278 ' +
    'C505 282 491 296 486 317 C479 334 473 349 468 359 Z',
    'M585 305 Q597 314 614 320 Q630 326 635 342 L634 350 Q626 336 612 331 Q597 322 585 310 Z',
    'M586 445 C593 420 592 391 605 372 Q616 350 627 356 L625 360 ' +
    'Q615 357 608 375 C597 397 598 424 591 444 Z',
    'M276 615 Q297 612 321 603 L325 606 Q307 615 283 619 Z'
  ].join(' ');
  let vehicleReady;
  let sourcePixels;
  let maskPixels;

  function loadVehicle() {
    vehicleReady ||= new Promise((resolve, reject) => {
      vehicleImage.onload = () => {
        try {
          const layer = document.createElement('canvas');
          layer.width = 1080;
          layer.height = 1008;
          const ctx = layer.getContext('2d', { willReadFrequently: true });
          ctx.drawImage(vehicleImage, 0, 0);
          sourcePixels = ctx.getImageData(0, 0, layer.width, layer.height);
          ctx.clearRect(0, 0, layer.width, layer.height);
          ctx.scale(1.6, 1.6);
          ctx.fill(new Path2D(bodyPanels), 'evenodd');
          ctx.fill(new Path2D(paintReturns));
          maskPixels = ctx.getImageData(0, 0, layer.width, layer.height).data;
          resolve();
        } catch (error) { reject(error); }
      };
      vehicleImage.onerror = reject;
      vehicleImage.src = '/retail/assets/wrap-swatches/tpuqd56.webp';
    });
    return vehicleReady;
  }

  async function vehiclePreview(canvas, hex, finish) {
    await loadVehicle();
    const ctx = canvas.getContext('2d');
    const pixels = new ImageData(new Uint8ClampedArray(sourcePixels.data), sourcePixels.width, sourcePixels.height);
    const rgb = hex.match(/../g).map(channel => parseInt(channel, 16));
    const reflection = { matte: .09, gloss: .60, 'silver-gloss': .86 }[finish] ?? .30;
    for (let i = 0; i < pixels.data.length; i += 4) {
      if (!maskPixels[i + 3]) continue;
      const luminance = (pixels.data[i] * .2126 + pixels.data[i + 1] * .7152 + pixels.data[i + 2] * .0722) / 255;
      const coverage = maskPixels[i + 3] / 255 * Math.min(1, Math.max(0, (luminance - .12) / .30));
      const bodyLight = Math.pow(luminance, .7) * 1.04;
      const highlight = Math.pow(Math.max(0, (luminance - .71) / .29), 2) * reflection;
      for (let channel = 0; channel < 3; channel++) {
        const tint = rgb[channel] * bodyLight;
        const rendered = tint + (255 - tint) * highlight;
        pixels.data[i + channel] += (rendered - pixels.data[i + channel]) * coverage;
      }
    }
    ctx.putImageData(pixels, 0, 0);
  }

  function setPickerActive(active) {
    trigger.setAttribute('aria-expanded', String(active));
    trigger.classList.toggle('active', active);
    panel.hidden = !active;
    if (active) filter.querySelectorAll('button:not(#openCustomColors)').forEach(button => button.classList.remove('active'));
  }

  function browseColors(results, colors) {
    const grid = document.createElement('div');
    grid.className = 'custom-color-browser';
    const marker = document.createElement('div');
    marker.className = 'custom-color-more';
    marker.setAttribute('aria-hidden', 'true');
    const restore = browsePosition;
    browsePosition = undefined;
    let next = 0;
    function appendBatch() {
      const start = next;
      next = Math.min(start + 110, colors.length);
      grid.insertAdjacentHTML('beforeend', colors.slice(start, next).map((hex, index) => {
        const code = 'QD-' + String(start + index + 1).padStart(4, '0');
        return `<button type="button" class="custom-color-tile" data-code="${code}"><i style="background:#${hex}"></i><span>${code}</span></button>`;
      }).join(''));
      if (next === colors.length) {
        colorScrollObserver?.disconnect();
        marker.remove();
      }
    }
    grid.onclick = event => {
      const tile = event.target.closest('.custom-color-tile');
      if (!tile) return;
      browsePosition = { code: tile.dataset.code, offset: tile.getBoundingClientRect().top, loaded: next };
      search.value = tile.dataset.code;
      window.searchWrapColors(search.value);
      document.querySelector('.wrap-tools').scrollIntoView({ block: 'center' });
    };
    results.append(grid, marker);
    appendBatch();
    if (restore) {
      while (next < Math.min(restore.loaded, colors.length)) appendBatch();
      const tile = grid.querySelector(`[data-code="${restore.code}"]`);
      if (tile) {
        tile.focus({ preventScroll: true });
        window.scrollBy(0, tile.getBoundingClientRect().top - restore.offset);
      }
    }
    if (next < colors.length && 'IntersectionObserver' in window) {
      colorScrollObserver = new IntersectionObserver(entries => {
        if (marker.isConnected && entries.some(entry => entry.isIntersecting)) appendBatch();
      }, { rootMargin: '300px 0px' });
      colorScrollObserver.observe(marker);
    } else {
      while (next < colors.length) appendBatch();
    }
  }

  function showMessage(message) {
    panel.hidden = false;
    panel.textContent = message;
  }

  function returnToColorList() {
    search.value = '';
    orderSearch('');
    showColors('', true);
  }

  async function showColors(value, open = false) {
    const current = ++sequence;
    colorScrollObserver?.disconnect();
    const match = parse(value);
    if (!open && !match && !/^QD-/i.test(value.trim())) {
      if (!panel.hidden) filter.querySelector('button').classList.add('active');
      setPickerActive(false);
      pickerView = undefined;
      return;
    }
    pickerView = 'loading';
    setPickerActive(true);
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
        pickerView = 'detail';
        showMessage(copy('No matching custom color. Enter a paper swatch code from QD-0001 to QD-2000.', '找不到该定制色。请输入纸质色卡上的 QD-0001 至 QD-2000。'));
        return;
      }
      panel.innerHTML = `<h2>${copy('Custom Colors', '定制颜色')}</h2>
        <p>${copy('Made to order. Match the color code with your printed swatch.', '按单生产。请对照纸质色卡确认色号。')}</p>
        <div class="custom-color-results"></div><p role="status"></p>`;
      const results = panel.querySelector('.custom-color-results');
      if (!hex) {
        pickerView = 'list';
        browseColors(results, colors);
        return;
      }
      pickerView = 'detail';
      const back = document.createElement('button');
      back.type = 'button';
      back.className = 'custom-color-back';
      back.textContent = copy('← Back to color swatches', '← 返回色卡');
      back.onclick = returnToColorList;
      panel.prepend(back);
      const code = 'QD-' + String(number).padStart(4, '0');
      results.innerHTML = `<div class="custom-color-chip" style="--swatch-color:#${hex}" role="img" aria-label="${code}"></div>
        <div><strong class="custom-color-code">${code}</strong><p>${copy('Digital preview. Confirm the finish against the physical swatch.', '屏幕色块供预览，实际表面效果以实物色卡为准。')}</p></div>`;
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
      const preferred = { MATTE: 'matte', MAT: 'matte', 'SILVER GLOSS': 'silver-gloss', GLOSS: 'gloss' }[match[2]?.toUpperCase()];
      const pending = sessionStorage.getItem('quadCustomer.customColorFinish');
      if (finishes.some(finish => finish.id === preferred || finish.id === pending)) options.value = pending || preferred;
      sessionStorage.removeItem('quadCustomer.customColorFinish');
      const preview = document.createElement('details');
      preview.className = 'custom-color-preview';
      preview.innerHTML = `<summary>${copy('Preview on a sample vehicle', '在示例车辆上预览')}</summary>
        <canvas width="1080" height="1008" role="img" aria-label="${copy('Vehicle color simulation', '车辆改色模拟')}"></canvas>
        <p>${copy('Illustration only. Use the physical swatch to confirm color and finish.', '效果仅供示意，请以实物色卡确认颜色和表面效果。')}</p>`;
      const updateSample = () => {
        const finish = finishes.find(entry => entry.id === options.value);
        const chip = results.querySelector('.custom-color-chip');
        chip.dataset.finish = finish?.id || '';
        const label = finish ? (zh() ? finish.zh : finish.en) : '';
        const sample = label ? `${code} · ${label}` : code;
        results.querySelector('.custom-color-code').textContent = sample;
        chip.setAttribute('aria-label', sample);
      };
      updateSample();
      const updatePreview = () => {
        if (preview.open) vehiclePreview(preview.querySelector('canvas'), hex, options.value).catch(() => {
          preview.querySelector('p').textContent = copy('Vehicle preview could not load.', '车辆预览暂时无法加载。');
        });
      };
      preview.ontoggle = updatePreview;
      options.onchange = () => {
        button.disabled = !options.value;
        updateSample();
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
    showColors(value, !value.trim() && !panel.hidden);
  };
  trigger.onclick = returnToColorList;
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || pickerView !== 'detail' || panel.closest('[hidden], .hidden')) return;
    event.preventDefault();
    returnToColorList();
  });
  const stockOrder = window.addManualWrapColor;
  window.addManualWrapColor = (...args) => {
    const value = document.getElementById('manualWrapCode').value.trim();
    if (!parse(value) && !/^QD-/i.test(value)) return stockOrder(...args);
    search.value = value;
    window.searchWrapColors(value);
    document.querySelector('.wrap-tools').scrollIntoView({ block: 'center' });
  };
  const stockFilter = window.filterWrapSwatches;
  window.filterWrapSwatches = (finish, button) => {
    if (!panel.hidden) {
      sequence++;
      colorScrollObserver?.disconnect();
      search.value = '';
      setPickerActive(false);
      pickerView = undefined;
      browsePosition = undefined;
    }
    stockFilter(finish, button);
  };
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
