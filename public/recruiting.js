/* Private recruiting workspace. Candidate records are fetched independently of bootstrap. */
(() => {
  'use strict';
  const TZ = 'America/Los_Angeles';
  const DEFAULT_ADDRESS = '3212 Santa Monica Blvd, Santa Monica, CA 90404';
  const candidateStates = [
    ['new', '新申请', 'New'], ['reviewing', '待审核', 'Reviewing'], ['contacted', '已联系', 'Contacted'],
    ['invited', '已邀请', 'Invited'], ['confirmed', '已确认面试', 'Confirmed'], ['interviewed', '已面试', 'Interviewed'],
    ['on_hold', '待跟进', 'On hold'], ['hired', '已录用', 'Hired'], ['not_suitable', '暂不适合', 'Not suitable']
  ];
  const interviewStates = [
    ['scheduled', '拟定时间·待对方确认', 'Proposed · awaiting confirmation'], ['confirmed', '对方已确认', 'Candidate confirmed'],
    ['arrived', '已加入 / 已到场', 'Joined / arrived'], ['completed', '面试完成', 'Completed'], ['cancelled', '已取消', 'Cancelled'], ['no_show', '未到场', 'No-show']
  ];
  const dimensions = [
    ['sales', '销售能力', 'Sales skills'], ['dealershipNetwork', '经销商资源', 'Dealership network'],
    ['plan', '第一周开发计划', 'First-week plan'], ['communication', '业务沟通', 'Business communication'],
    ['execution', '执行力与案例', 'Execution and evidence'], ['fit', '通勤、到岗及岗位匹配', 'Availability and job fit']
  ];
  let data = null, identity = '', loadedAt = 0, loading = null, error = '';
  let query = '', status = '', tab = 'candidates', scope = '', candidateSort = 'applied', busy = false;
  let composeContext = null;
  let emailComposeContext = null;
  let sharedPhoneTestContext = null;
  const translationCache = new Map(), translationPending = new Map();
  const readingRequests = new WeakMap();
  const READING_CHUNK_SIZE = 2400, READING_START_INTERVAL = 5100;
  let translationQueue = Promise.resolve(), translationCacheSize = 0, translationLastStartedAt = null;
  const hasHan = text => /\p{Script=Han}/u.test(String(text || ''));
  const phoneKey = phone => { const digits = String(phone || '').replace(/\D/g, ''); return digits.length === 10 ? `1${digits}` : digits; };
  const emailKey = email => String(email || '').trim().toLowerCase();
  const validEmail = email => typeof email === 'string' && email.length <= 254 && /^[^\s@<>,;:"\\]+@[^\s@<>,;:"\\]+\.[^\s@<>,;:"\\]+$/.test(email.trim()) && !/[\r\n]/.test(email);
  const tr = (zh, en) => lang === 'zh' ? zh : en;
  const h = value => escapeHtml(value);
  const label = (list, value) => { const item = list.find(row => row[0] === value); return item ? tr(item[1], item[2]) : value || '—'; };
  const canEdit = () => hasPerm('recruitingEdit');
  const canManageSmsTest = () => user?.role === 'owner' && canEdit();
  const candidates = () => data?.candidates || [];
  const interviews = () => data?.interviews || [];
  const interviewKits = () => data?.interviewKits || [];
  const findCandidate = id => candidates().find(item => item.id === id);
  const findInterviewKit = id => interviewKits().find(item => item.id === id);
  const el = id => document.getElementById(id);
  const value = id => String(el(id)?.value || '').trim();
  const action = (name, id = '', text = '', primary = false) => `<button type="button" class="btn${primary ? ' primary' : ''}" data-rec-action="${h(name)}" data-rec-id="${h(id)}">${h(text)}</button>`;
  const options = (rows, selected) => rows.map(row => `<option value="${h(row[0])}" ${row[0] === selected ? 'selected' : ''}>${h(row.length > 2 ? tr(row[1], row[2]) : row[1])}</option>`).join('');
  const input = (id, name, content = '', type = 'text', extra = '') => `<label for="${id}">${h(name)}<input id="${id}" type="${type}" value="${h(content)}" ${extra}></label>`;
  const textarea = (id, name, content = '', limit = 8000) => `<label class="rec-wide" for="${id}">${h(name)}<textarea id="${id}" maxlength="${limit}">${h(content)}</textarea></label>`;
  const select = (id, name, rows, selected) => `<label for="${id}">${h(name)}<select id="${id}">${options(rows, selected)}</select></label>`;
  const pill = (value, list = candidateStates) => {
    const color = ['confirmed', 'arrived', 'hired', 'completed'].includes(value) ? 'good' : ['new', 'contacted', 'invited'].includes(value) ? 'blue' : ['on_hold', 'scheduled'].includes(value) ? 'warn' : ['no_show', 'not_suitable'].includes(value) ? 'bad' : '';
    return `<span class="rec-pill ${color}">${h(label(list, value))}</span>`;
  };

  function translationKey(candidateId, text, targetLanguage) {
    return JSON.stringify([candidateId, targetLanguage, text]);
  }

  function translationUnavailable() {
    return !canEdit() ? tr('需要招聘编辑权限才能使用 AI 翻译。', 'Recruiting edit permission is required for AI translation.') : !data?.translation?.configured ? tr('AI 翻译尚未配置。原文仍可阅读；英文草稿可直接生成预览。', 'AI translation is not configured. Originals remain available, and English drafts can still be previewed.') : '';
  }

  function cacheTranslation(key, translated) {
    const size = JSON.parse(key)[2].length + translated.length;
    if (translationCache.has(key)) {
      translationCacheSize -= JSON.parse(key)[2].length + translationCache.get(key).length;
      translationCache.delete(key);
    }
    while (translationCache.size && (translationCache.size >= 100 || translationCacheSize + size > 500000)) {
      const oldest = translationCache.keys().next().value;
      translationCacheSize -= JSON.parse(oldest)[2].length + translationCache.get(oldest).length;
      translationCache.delete(oldest);
    }
    if (size <= 500000) { translationCache.set(key, translated); translationCacheSize += size; }
  }

  async function requestTranslation(candidateId, text, targetLanguage, stillWanted, onState = () => {}, paced = false) {
    if (!checkIdentity()) throw new Error(tr('请重新登录。', 'Please sign in again.'));
    const unavailable = translationUnavailable();
    if (unavailable) throw new Error(unavailable);
    if (!text.trim() || text.length > 60000) throw new Error(tr('翻译原文需为 1–60000 字符，请分段处理过长内容。', 'Translation input must contain 1–60,000 characters. Split longer content.'));
    const key = translationKey(candidateId, text, targetLanguage);
    if (translationCache.has(key)) return translationCache.get(key);
    const requestedIdentity = identity;
    const subscriber = { stillWanted, onState };
    let entry = translationPending.get(key);
    if (!entry) {
      entry = { state:'queued', subscribers:new Set(), promise:null };
      const wanted = () => checkIdentity() && identity === requestedIdentity && [...entry.subscribers].some(item => item.stillWanted());
      const announce = state => {
        entry.state = state;
        for (const item of entry.subscribers) if (item.stillWanted()) item.onState(state);
      };
      entry.promise = translationQueue.catch(() => {}).then(async () => {
        if (!wanted()) throw new Error(tr('已取消过期的翻译请求。', 'The outdated translation request was cancelled.'));
        // Reading chunks are paced against all starts, keeping a long resume below
        // the server's 12 requests/minute budget. SMS previews remain atomic.
        const delay = paced && translationLastStartedAt !== null ? Math.max(0, READING_START_INTERVAL - (Date.now() - translationLastStartedAt)) : 0;
        if (delay) { announce('waiting'); await new Promise(resolve => setTimeout(resolve, delay)); }
        if (!wanted()) throw new Error(tr('已取消过期的翻译请求。', 'The outdated translation request was cancelled.'));
        translationLastStartedAt = Date.now(); announce('running');
        const result = await api('/api/recruiting/translate', { method: 'POST', body: JSON.stringify({ text, targetLanguage }), timeoutMs: 110000 });
        if (!checkIdentity() || identity !== requestedIdentity) throw new Error(tr('登录状态已改变，请重新打开档案。', 'Your sign-in changed. Reopen the profile.'));
        if (result.targetLanguage !== targetLanguage || typeof result.text !== 'string' || !result.text.trim() || (targetLanguage === 'en' && hasHan(result.text))) throw new Error(tr('未获得完整、有效的翻译，请重试并核对原文。', 'A complete valid translation was not returned. Retry and compare the original.'));
        const translated = result.text.trim();
        cacheTranslation(key, translated);
        return translated;
      });
      translationPending.set(key, entry);
      // All requests remain serialized; independent subscribers let a reopened
      // profile reuse an in-flight request without inheriting a stale DOM owner.
      translationQueue = entry.promise.catch(() => {});
    }
    entry.subscribers.add(subscriber);
    if (stillWanted()) onState(entry.state);
    try { return await entry.promise; }
    finally {
      entry.subscribers.delete(subscriber);
      if (translationPending.get(key) === entry) translationPending.delete(key);
    }
  }

  function readingChunks(text) {
    const chunks = [];
    for (let offset = 0; offset < text.length;) {
      let end = Math.min(offset + READING_CHUNK_SIZE, text.length);
      if (end < text.length) {
        const piece = text.slice(offset, end), minimum = Math.floor(READING_CHUNK_SIZE / 2);
        const paragraph = piece.lastIndexOf('\n\n'), line = piece.lastIndexOf('\n'), space = piece.lastIndexOf(' ');
        const boundary = paragraph >= minimum ? paragraph + 2 : line >= minimum ? line + 1 : space >= minimum ? space + 1 : 0;
        if (boundary) end = offset + boundary;
        else if (/[\uD800-\uDBFF]/.test(text[end - 1])) end--;
      }
      chunks.push(text.slice(offset, end)); offset = end;
    }
    return chunks;
  }

  function readingSnapshot(candidateId, text, targetLanguage) {
    const complete = translationCache.get(translationKey(candidateId, text, targetLanguage));
    const chunks = readingChunks(text), translated = [];
    if (complete) return { text:complete, done:chunks.length, total:chunks.length, complete:true };
    for (const chunk of chunks) {
      const cached = chunk.trim() ? translationCache.get(translationKey(candidateId, chunk, targetLanguage)) : '';
      if (chunk.trim() && !cached) break;
      translated.push(cached);
    }
    return { text:translated.filter(Boolean).join('\n\n'), done:translated.length, total:chunks.length, complete:translated.length === chunks.length };
  }

  function readingLabel(snapshot) {
    return snapshot.complete ? tr('译文已完成 · 请核对数字及联系方式', 'Translation complete · verify numbers and contacts') : snapshot.done ? tr(`部分译文 · 已完成 ${snapshot.done}/${snapshot.total} 段`, `Partial translation · ${snapshot.done}/${snapshot.total} parts complete`) : '';
  }

  function showReadingTranslation(block, text) {
    const output = block.querySelector('.rec-translated-text'), pane = block.querySelector('.rec-translation-pane');
    output.textContent = text;
    output.hidden = !text;
    if (pane) pane.hidden = block.dataset.recSource === 'resume' ? false : !text;
    const grid = block.querySelector('.rec-bilingual-grid');
    if (grid) grid.dataset.recHasTranslation = text ? 'true' : 'false';
  }

  function bilingualBlock(candidateId, title, original, preferredLanguage = '') {
    const text = String(original || '');
    if (!text.trim()) return `<section class="rec-profile-section"><h3>${h(title)}</h3><p class="rec-missing">${tr('尚未提供，需向候选人核实。', 'Not provided. Confirm with the candidate.')}</p></section>`;
    const targetLanguage = preferredLanguage || (hasHan(text) && !/[A-Za-z]/.test(text) ? 'en' : 'zh');
    const snapshot = readingSnapshot(candidateId, text, targetLanguage);
    const unavailable = translationUnavailable();
    return `<section class="rec-profile-section" data-rec-translation-block data-rec-id="${h(candidateId)}" data-rec-language="${targetLanguage}"><h3>${h(title)}</h3><div class="rec-translation-toolbar"><label class="rec-translation-language">${tr('译为', 'Translate to')}<select data-rec-translation-language aria-label="${tr('翻译目标语言', 'Translation language')}">${options([['zh', '中文 / Chinese'], ['en', '英文 / English']], targetLanguage)}</select></label><button class="btn" type="button" data-rec-action="translate-reading" ${unavailable ? 'disabled' : ''}>${snapshot.done && !snapshot.complete ? tr('继续翻译', 'Continue translation') : snapshot.complete ? tr('查看已完成译文', 'Show completed translation') : tr('AI 翻译', 'AI translation')}</button><span class="rec-note rec-translation-status" role="status">${h(unavailable || readingLabel(snapshot))}</span></div><div class="rec-bilingual-grid" data-rec-has-translation="${snapshot.text ? 'true' : 'false'}"><div><h4>${tr('原始资料 · 原文保留', 'Original · unchanged')}</h4><div class="rec-readable-text rec-original-text" dir="auto">${h(text)}</div></div><div class="rec-translation-pane" ${snapshot.text ? '' : 'hidden'}><h4 class="rec-translation-title">${targetLanguage === 'zh' ? '中文对照 / Chinese translation' : '英文对照 / English translation'}</h4><div class="rec-readable-text rec-translated-text" dir="auto" aria-live="polite" ${snapshot.text ? '' : 'hidden'}>${h(snapshot.text)}</div></div></div></section>`;
  }

  async function translateReading(button) {
    if (!checkIdentity()) return;
    const block = button.closest('[data-rec-translation-block]');
    if (!block || button.disabled) return;
    const text = block.querySelector('.rec-original-text')?.textContent || '';
    const candidateId = block.dataset.recId, targetLanguage = block.dataset.recLanguage;
    const requestedIdentity = identity, request = {};
    readingRequests.set(block, request);
    const active = () => readingRequests.get(block) === request && block.isConnected && el('modal')?.classList.contains('open') && identity === requestedIdentity && block.dataset.recId === candidateId && block.dataset.recLanguage === targetLanguage && block.querySelector('.rec-original-text')?.textContent === text;
    const note = block.querySelector('.rec-translation-status'), chunks = readingChunks(text), translated = [];
    button.disabled = true;
    try {
      const cached = translationCache.get(translationKey(candidateId, text, targetLanguage));
      if (cached) { showReadingTranslation(block, cached); note.textContent = readingLabel({ complete:true }); return; }
      if (!text.trim() || text.length > 60000) throw new Error(tr('资料须为 1–60000 字符。', 'The document must contain 1–60,000 characters.'));
      for (let index = 0; index < chunks.length; index++) {
        if (!active()) return;
        const report = state => {
          if (!active()) return;
          const progress = tr(`第 ${index + 1}/${chunks.length} 段`, `Part ${index + 1}/${chunks.length}`);
          note.textContent = `${progress} · ${state === 'running' ? tr('正在翻译', 'Translating') : state === 'waiting' ? tr('短暂间隔，避免请求过快', 'Brief pause to avoid rate limits') : tr('等待前一项完成', 'Waiting for the previous request')}${translated.length ? tr(' · 下方为部分译文', ' · Partial translation below') : ''}`;
        };
        const result = chunks[index].trim() ? await requestTranslation(candidateId, chunks[index], targetLanguage, active, report, true) : '';
        if (!active()) return;
        translated.push(result);
        showReadingTranslation(block, translated.filter(Boolean).join('\n\n'));
        note.textContent = readingLabel({ complete:index === chunks.length - 1, done:index + 1, total:chunks.length });
      }
      cacheTranslation(translationKey(candidateId, text, targetLanguage), translated.filter(Boolean).join('\n\n'));
    } catch (err) {
      if (active()) note.textContent = `${err.message} ${translated.length ? tr(`已保留 ${translated.length}/${chunks.length} 段，点击继续翻译重试。`, `${translated.length}/${chunks.length} parts kept. Continue to retry.`) : tr('原文保留，可点击重试。', 'Original preserved. Click to retry.')}`;
    } finally {
      if (active()) {
        button.disabled = Boolean(translationUnavailable());
        const snapshot = readingSnapshot(candidateId, text, targetLanguage);
        button.textContent = snapshot.complete ? tr('查看已完成译文', 'Show completed translation') : snapshot.done ? tr('继续翻译', 'Continue translation') : tr('重试翻译', 'Retry translation');
        readingRequests.delete(block);
      }
    }
  }

  function changeReadingLanguage(selectElement) {
    const block = selectElement.closest('[data-rec-translation-block]');
    if (!block || block.dataset.recSource === 'resume' || !['zh', 'en'].includes(selectElement.value)) return;
    readingRequests.delete(block);
    block.dataset.recLanguage = selectElement.value;
    const original = block.querySelector('.rec-original-text')?.textContent || '';
    const snapshot = readingSnapshot(block.dataset.recId, original, selectElement.value);
    block.querySelector('.rec-translation-title').textContent = selectElement.value === 'zh' ? '中文对照 / Chinese translation' : '英文对照 / English translation';
    showReadingTranslation(block, snapshot.text);
    block.querySelector('.rec-translation-status').textContent = translationUnavailable() || readingLabel(snapshot);
    const button = block.querySelector('[data-rec-action="translate-reading"]');
    button.disabled = Boolean(translationUnavailable());
    button.textContent = snapshot.complete ? tr('查看已完成译文', 'Show completed translation') : snapshot.done ? tr('继续翻译', 'Continue translation') : tr('AI 翻译', 'AI translation');
  }

  function localParts(instant) {
    const date = new Date(instant);
    if (!Number.isFinite(date.getTime())) return { date: '', time: '' };
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date).map(item => [item.type, item.value]));
    return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
  }

  // Compare both Pacific offsets to reject spring-forward gaps and expose fall-back ambiguity.
  function localToInstants(date, time) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return [];
    const nominal = Date.parse(`${date}T${time}:00Z`);
    if (!Number.isFinite(nominal)) return [];
    return [7, 8].map(hours => new Date(nominal + hours * 3600000).toISOString()).filter(instant => {
      const parts = localParts(instant);
      return parts.date === date && parts.time === time;
    });
  }

  function when(instant, english = false) {
    const date = new Date(instant);
    if (!Number.isFinite(date.getTime())) return '—';
    return new Intl.DateTimeFormat(english ? 'en-US' : (lang === 'zh' ? 'zh-CN' : 'en-US'), {
      timeZone: TZ, month: 'short', day: 'numeric', weekday: 'short', hour: 'numeric', minute: '2-digit', timeZoneName: 'short'
    }).format(date);
  }

  function parseApplicationDate(raw) {
    const text = String(raw || '').trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
      const instant = Date.parse(`${text}T00:00:00Z`);
      if (!Number.isFinite(instant) || new Date(instant).toISOString().slice(0, 10) !== text) return null;
      return { raw: text, date: text, precision: 'date', instant: null };
    }
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(text)) {
      const instant = Date.parse(text);
      if (!Number.isFinite(instant) || new Date(instant).toISOString().slice(0, 19) !== text.slice(0, 19)) return null;
      return { raw: text, date: localParts(instant).date, precision: 'instant', instant };
    }
    return null;
  }

  function applicationInfo(candidate) {
    const parsed = parseApplicationDate(candidate.appliedAt);
    const source = String(candidate.applicationDateNote || '').trim();
    return { ...parsed, source, verified: Boolean(parsed && source) };
  }

  function recordedWhen(instant) {
    if (!instant || !Number.isFinite(Date.parse(instant))) return tr('未记录', 'Not recorded');
    return new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'en-US', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' }).format(new Date(instant));
  }

  function applicationWhen(info) {
    if (!info.verified) return tr('申请时间未核实', 'Application date unverified');
    return info.precision === 'date' ? `${info.date} · ${tr('仅日期，时刻未知', 'date only, time unknown')}` : recordedWhen(info.raw);
  }

  function compareCandidates(a, b) {
    const created = (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0);
    if (candidateSort === 'created') return created;
    const left = applicationInfo(a), right = applicationInfo(b);
    if (left.verified !== right.verified) return left.verified ? -1 : 1;
    if (!left.verified) return created;
    const byDay = right.date.localeCompare(left.date);
    if (byDay) return byDay;
    // Date-only records have no time. Never invent midnight to mix them with exact instants.
    if (left.precision !== right.precision) return left.precision === 'instant' ? -1 : 1;
    if (left.precision === 'instant' && left.instant !== right.instant) return right.instant - left.instant;
    return created;
  }

  function applicationDatesHtml(candidate) {
    const info = applicationInfo(candidate);
    return `<section class="rec-application-dates"><h3>${tr('申请与录入时间 · 洛杉矶', 'Application and entry dates · Los Angeles')}</h3><dl><div><dt>申请时间 / Applied</dt><dd class="${info.verified ? '' : 'rec-unverified-date'}">${h(applicationWhen(info))}</dd></div><div><dt>录入系统时间 / Entered in system</dt><dd>${h(recordedWhen(candidate.createdAt))}</dd></div><div class="rec-wide"><dt>申请日期依据 / Application date source</dt><dd>${h(info.source || tr('尚无可核实的来源记录。', 'No verified source recorded.'))}</dd></div></dl><p class="rec-note">${tr('录入时间是档案进入本系统的时间，不代表投递时间。仅有相对时间或备注时，申请日期保留“未核实”，不会自动推算。', 'Entry time is when this record was added to our system, not when the candidate applied. Relative dates or notes are not automatically converted into an application date.')}</p></section>`;
  }

  function average(candidate) {
    const scores = dimensions.map(([key]) => candidate.scores?.[key]).filter(score => Number.isFinite(score) && score >= 1 && score <= 10);
    return scores.length ? { number: (scores.reduce((sum, score) => sum + score, 0) / scores.length).toFixed(1), count: scores.length } : null;
  }

  function videoRecords(candidateId) {
    return interviews().filter(row => row.candidateId === candidateId && row.aiInterview)
      .sort((a, b) => Date.parse(b.startsAt || 0) - Date.parse(a.startsAt || 0));
  }

  function savedVideoStatus(candidateId) {
    const person = findCandidate(candidateId);
    if (person?.interviewScorecards?.some(card => Object.values(card.scores || {}).some(value => Number.isFinite(value) && value >= 1 && value <= 10))) return tr('已有逐题人工评分 · 点开查看', 'Human question scores saved · open to review');
    const records = videoRecords(candidateId);
    const scored = records.find(row => Object.values(row.aiInterview.analysis?.scores || {}).some(value => Number.isFinite(value)));
    if (scored) return tr('已有 AI 参考评分 · 点开查看', 'AI advisory scores saved · open to review');
    if (records.some(row => row.aiInterview.transcript?.some(item => item.speaker === 'candidate'))) return tr('回答已保存 · 待生成评分', 'Answers saved · scoring pending');
    if (records.length) return tr('尚无候选人回答', 'No candidate answers saved');
    return tr('尚未评分', 'Not rated');
  }

  function videoRecordsHtml(candidate) {
    const records = videoRecords(candidate.id);
    if (!records.length) return '';
    const scoreLabels = { technicalSkill:'施工技术 / Technical skill', salesAbility:'销售能力 / Sales ability', communication:'业务沟通 / Communication', problemSolving:'问题解决 / Problem solving', execution:'执行力 / Execution', roleFit:'岗位匹配 / Role fit' };
    const list = values => (values || []).map(value => `<li>${h(value)}</li>`).join('');
    return `<section class="rec-profile-section"><h3>${tr('已保存的视频面试记录与 AI 参考评分', 'Saved video interview records & AI advisory scores')}</h3><p class="rec-note">${tr('回答原文、中文译文和 AI 分析分开展示；AI 评分不会覆盖人工评分。这里保存的是转写文字，不是可回放的录音。', 'Original answers, translations and AI analysis are separate. AI scores never replace human scores. These are saved transcripts, not playable audio recordings.')}</p>${records.map(meeting => {
      const state = meeting.aiInterview, rows = state.transcript || [], analysis = state.analysis;
      return `<details class="rec-profile-fold" open><summary>${h(when(meeting.startsAt))} · ${rows.length} ${tr('条文字记录', 'transcript entries')}</summary><div class="rec-profile-fold-body"><h4>${tr('AI 分析（不是候选人原话）', 'AI analysis (not candidate wording)')}</h4>${analysis ? `<p class="rec-note">${h(recordedWhen(analysis.generatedAt))} · ${h(analysis.generatedBy || '')} · ${analysis.mode === 'next' ? tr('阶段分析', 'Interim analysis') : tr('总结分析', 'Summary analysis')}</p><div class="rec-readable-text">${h(analysis.summary || '')}</div><div class="rec-score-grid">${Object.entries(scoreLabels).map(([key, title]) => `<div>${h(title)}: <strong>${Number.isFinite(analysis.scores?.[key]) ? h(analysis.scores[key]) + ' / 10' : tr('证据不足，未评分', 'Insufficient evidence; not scored')}</strong></div>`).join('')}</div><ul>${list(analysis.evidence)}</ul><h4>${tr('待核实事项', 'Open questions')}</h4><ul>${list(analysis.openQuestions)}</ul><ul>${list(analysis.limitations)}</ul>${(analysis.questionReviews || []).map(review => `<details><summary>${h(review.question || review.turnId)} · ${review.score == null ? tr('未评分', 'Not scored') : h(review.score) + ' / 10'}</summary><p>${h(review.answerSummary)}</p><ul>${list(review.evidence)}${list(review.strengths)}${list(review.openQuestions)}</ul></details>`).join('')}` : `<p class="rec-note">${tr('尚未生成 AI 评分；不代表记录丢失。', 'AI scoring has not been generated; this does not mean records were lost.')}</p>`}<p class="rec-note">${tr('文字记录已在服务器保存，可刷新后重新打开。', 'Transcript entries are saved on the server and can be reopened after refresh.')}</p>${rows.length ? `<details><summary>${tr('查看全部原文与中文译文', 'View all originals and Chinese translations')}</summary>${rows.map(row => `<article class="rec-internal-record"><h4>${h(row.speakerName || '')} · ${h(row.speaker === 'candidate' ? tr('候选人回答', 'Candidate answer') : ['ai', 'assistant'].includes(row.speaker) || row.source === 'openai_speech' ? tr('AI 提问（不计入回答）', 'AI question (not an answer)') : tr('面试官', 'Interviewer'))} · ${h(recordedWhen(row.createdAt))}</h4>${row.questionText ? `<p>${h(row.questionText)}</p>` : ''}<div class="rec-readable-text">${h(row.text || '')}</div>${row.translationZh ? `<p class="rec-note">${tr('中文译文', 'Chinese translation')}</p><div class="rec-readable-text">${h(row.translationZh)}</div>` : ''}</article>`).join('')}</details>` : `<p class="rec-missing">${tr('这场面试没有已保存的回答。不能据此生成评分。', 'No saved answers for this interview. Scores cannot be generated from missing answers.')}</p>`}</div></details>`;
    }).join('')}</section>`;
  }

  function videoReviewActions(candidate) {
    if (!canEdit()) return '';
    return videoRecords(candidate.id).filter(row => row.aiInterview.transcript?.some(item => item.speaker === 'candidate' && item.text?.trim()))
      .map(row => `<p>${h(when(row.startsAt))} ${action('analyze-saved-interview', row.id, tr('根据已保存回答生成 / 更新 AI 评分', 'Generate / update AI scores from saved answers'))}</p>`).join('');
  }

  async function analyzeSavedInterview(id, button) {
    const meeting = interviews().find(row => row.id === id);
    if (!meeting || !canEdit() || !checkIdentity() || busy) return;
    const requestedIdentity = identity;
    busy = true; button.disabled = true;
    button.textContent = tr('正在分析已保存回答…', 'Analyzing saved answers…');
    try {
      await api(`/api/recruiting/interviews/${encodeURIComponent(id)}/video-analyze`, { method:'POST', body:JSON.stringify({ mode:'final' }), timeoutMs:180000 });
      if (!checkIdentity() || identity !== requestedIdentity) return;
      const refreshed = await load(true);
      if (!refreshed) throw new Error(tr('分析请求已完成，但刷新失败，请重新打开档案核实。', 'Analysis completed but refresh failed. Reopen the profile to verify.'));
      if (document.querySelector('[data-rec-dialog="profile"]')?.dataset.recId === meeting.candidateId) openCandidateProfile(meeting.candidateId);
    } catch (cause) {
      if (identity === requestedIdentity) dialogError(cause.message || tr('分析未完成；原文保留，请刷新查看后重试。', 'Analysis incomplete; original answers are preserved. Refresh before retrying.'));
    } finally { busy = false; button.disabled = false; button.textContent = tr('根据已保存回答生成 / 更新 AI 评分', 'Generate / update AI scores from saved answers'); }
  }

  function nextInterview(candidateId, mode = '') {
    const live = interviews().filter(item => item.candidateId === candidateId && (!mode || interviewMode(item) === mode) && ['scheduled', 'confirmed', 'arrived'].includes(item.status));
    const upcoming = live.filter(item => Date.parse(item.startsAt) >= Date.now()).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
    return upcoming[0] || live.sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt))[0] || null;
  }

  // Missing mode on historical appointments means in-person, never online.
  function interviewMode(meeting) { return meeting?.mode === 'online' ? 'online' : 'in_person'; }

  function interviewPlace(meeting) { return interviewMode(meeting) === 'online' ? tr('线上视频面试 · 使用单独发送的面试链接', 'Online video interview · use the separately shared link') : meeting?.address || DEFAULT_ADDRESS; }

  function onlineWorkflowHtml(person) {
    const meeting = nextInterview(person.id, 'online'), inPerson = nextInterview(person.id, 'in_person');
    const blockers = smsContactBlockers(person), latest = orderedMessages(person).at(-1), edit = canEdit();
    const emailFirst = !person.phone?.trim() && validEmail(person.email);
    const smsInvite = action('invite-online', person.id, tr('短信邀请', 'Invite by SMS'), !emailFirst);
    const emailInvite = action('invite-online-email', person.id, tr('邮件邀请', 'Invite by email'), emailFirst);
    const step = (number, title, description, buttons, primary = false) => `<article class="rec-workflow-step${primary ? ' rec-workflow-primary' : ''}"><span class="rec-step-number">${number}</span><h4>${h(title)}</h4><p>${description}</p><div class="rec-actions">${buttons}</div></article>`;
    return `<section class="rec-online-workflow" aria-label="${tr('线上面试流程', 'Online interview workflow')}">
      <div class="rec-workflow-heading"><div><span class="rec-eyebrow">ONLINE INTERVIEW</span><h3>${tr('先邀约，再在线见面', 'Invite first. Meet online.')}</h3><p class="rec-note">${tr('以线上面试为主；所有时间均为洛杉矶时间。', 'Online interviews first. All times are in Los Angeles time.')}</p></div>${latest ? `<span class="rec-pill">${latest.direction === 'inbound' ? tr('最近收到回复', 'Latest: reply received') : tr('最近短信：', 'Latest SMS: ') + h(messageStatus(latest.status))}</span>` : `<span class="rec-pill">${tr('暂无短信记录', 'No SMS history')}</span>`}</div>
      <div class="rec-workflow-grid">
        ${step('01', tr('发送邀约', 'Send an invitation'), h(tr('选择邮件或短信，先询问线上面试意愿和时间。只打开草稿，不会直接发送。', 'Choose email or SMS to ask about an online interview and availability. Opens a draft only.')), edit ? (emailFirst ? emailInvite + smsInvite : smsInvite + emailInvite) : action('messages', person.id, tr('短信记录', 'SMS history')) + action('email-messages', person.id, tr('邮件记录', 'Email history')), true)}
        ${step('02', tr('确认时间', 'Confirm a time'), meeting ? `${h(when(meeting.startsAt))}<br>${pill(meeting.status, interviewStates)}` : h(tr('收到回复后保存预约；对方明确同意后再标记“已确认”。', 'Save a time after their reply. Mark confirmed only after explicit agreement.')), edit ? action(meeting ? 'edit-interview' : 'schedule', meeting?.id || person.id, meeting ? tr('查看 / 修改线上时间', 'Review online schedule') : tr('安排线上时间', 'Schedule online')) : '')}
        ${step('03', tr('线上面试', 'Meet online'), h(tr('保存预约后生成专属链接，用英文邮件或短信发给对方；到点进入面试室。', 'Save the appointment, create a private link, and send it in a reviewed English email or SMS.')), edit ? action(meeting ? 'edit-interview' : 'schedule', meeting?.id || person.id, tr('链接 / 线上面试室', 'Link / interview room')) : '')}
        ${step('04', tr('记录与评分', 'Notes & scores'), h(tr('按销售案例、经销商资源和开发计划记录证据，供人工判断。', 'Record evidence of sales skills, dealership contacts and outreach plans for human review.')), edit ? action('interview-kit', person.id, tr('面试问题与评分', 'Questions & scoring')) : '')}
      </div>
      ${blockers.length ? `<details class="rec-invite-blockers"><summary>${tr('短信暂不能发送 · 查看原因', 'SMS blocked · see why')} (${blockers.length})</summary><ul>${blockers.map(reason => `<li>${h(reason)}</li>`).join('')}</ul>${edit ? action('candidate', person.id, tr('核实联系方式 / 同意记录', 'Review contacts / consent')) : ''}</details>` : `<p class="rec-note">${tr('短信联系条件已具备；英文预览与人工确认仍是发送前必需步骤。', 'SMS contact checks pass. English preview and explicit review are still required before sending.')}</p>`}
      <details class="rec-secondary-interview"><summary>${tr('到店面试（备用）', 'In-person interview (optional)')}${inPerson ? ` · ${h(when(inPerson.startsAt))}` : ''}</summary><p class="rec-note">${tr('仅在双方另行约定到店时使用；不会更改现有预约。', 'Use only when an in-person meeting is agreed. Existing appointments are not changed.')}${inPerson ? ` ${h(inPerson.address || DEFAULT_ADDRESS)} · ${h(label(interviewStates, inPerson.status))}` : ''}</p>${edit ? action(inPerson ? 'edit-interview' : 'schedule-in-person', inPerson?.id || person.id, inPerson ? tr('查看原到店预约', 'Review in-person appointment') : tr('另行安排到店面试', 'Schedule in-person')) : ''}</details>
    </section>`;
  }

  function needsReply(candidate) {
    const messages = orderedMessages(candidate);
    if (!messages.length || messages[messages.length - 1].direction !== 'inbound') return false;
    return !(messages[messages.length - 1].readByUserIds || []).includes(user?.id);
  }

  function orderedMessages(candidate) {
    return [...(candidate.messages || [])].sort((a, b) => Date.parse(a.timestamp || a.createdAt) - Date.parse(b.timestamp || b.createdAt));
  }

  function checkIdentity() {
    const next = user && token && hasPerm('recruitingView') ? `${user.id}:${token}` : '';
    if (identity !== next) {
      if (document.querySelector('[data-rec-dialog]') && identity) closeModal();
      identity = next; data = null; loadedAt = 0; loading = null; error = ''; query = ''; status = ''; scope = ''; candidateSort = 'applied';
      composeContext = null; emailComposeContext = null; sharedPhoneTestContext = null; translationCache.clear(); translationPending.clear(); translationCacheSize = 0;
      translationQueue = Promise.resolve(); translationLastStartedAt = null;
    }
    return Boolean(next);
  }

  async function load(force = false) {
    if (!checkIdentity()) return;
    if (loading) {
      await loading;
      return force ? load(true) : data;
    }
    if (!force && data && Date.now() - loadedAt < 30000) return data;
    const requestedIdentity = identity;
    loading = (async () => {
      try {
        const result = await api('/api/recruiting', { timeoutMs: 20000 });
        if (!checkIdentity() || identity !== requestedIdentity) return;
        data = result; loadedAt = Date.now(); error = '';
        updateOpenMessageThread();
        updateOpenEmailThread();
      } catch (err) {
        if (identity === requestedIdentity) error = err?.message || tr('无法读取最新招聘资料，请刷新后重试。', 'Could not read the latest recruiting records. Refresh and retry.');
        return null;
      } finally {
        if (identity === requestedIdentity) { loading = null; if (current === 'recruiting') repaint(); }
      }
      return data;
    })();
    return loading;
  }

  function repaint() {
    if (!checkIdentity()) return;
    const root = el('recRoot');
    if (root) root.outerHTML = renderPage(false);
  }

  function filteredCandidates() {
    const needle = query.toLocaleLowerCase();
    return candidates().filter(item => {
      if (status && item.status !== status) return false;
      if (scope === 'reply' && !needsReply(item)) return false;
      return !needle || [item.name, item.phone, item.email, item.position, item.source, item.location, item.experience, item.dealershipResources].join(' ').toLocaleLowerCase().includes(needle);
    }).sort(compareCandidates);
  }

  function candidateTable() {
    const rows = filteredCandidates();
    if (!rows.length) return empty(candidates().length ? tr('没有匹配的应聘者', 'No matching candidates') : tr('邀请下一位合适的人，先在线聊聊', 'Invite your next candidate to meet online'), candidates().length ? tr('调整搜索或状态筛选后再试。', 'Try another search or status.') : tr('新增应聘者后，可以保存简历、联系候选人、安排面试，并在这里跟进每一步。', 'Add a candidate to keep resumes, conversations, interviews and evaluation together.'), !candidates().length);
    return `<p class="rec-order-note">${candidateSort === 'created' ? tr('按录入系统时间最近优先；录入时间不代表申请时间。', 'Sorted by latest system entry, not application date.') : tr('已核实申请日期最近优先；同日先列已知时刻，只有日期不推算时刻。申请日期未核实者单独列后，按录入时间最近优先。', 'Verified application dates, newest first. Within a day, known times appear first; date-only records have no assumed time. Unverified applications follow, sorted by latest system entry.')}</p><div class="rec-table-scroll"><table class="rec-table"><thead><tr><th>${tr('应聘者', 'Candidate')}</th><th>${tr('岗位 / 来源', 'Position / source')}</th><th>${tr('进展', 'Progress')}</th><th>${tr('申请时间 · 洛杉矶', 'Applied · Pacific')}</th><th>${tr('录入系统 · 洛杉矶', 'Entered · Pacific')}</th><th>${tr('面试时间 · 洛杉矶', 'Interview · Pacific')}</th><th>${tr('评分', 'Score')}</th><th>${tr('操作', 'Actions')}</th></tr></thead><tbody>${rows.map((item, index) => {
      const meeting = nextInterview(item.id), score = average(item), info = applicationInfo(item);
      const unknownBoundary = candidateSort === 'applied' && !info.verified && (index === 0 || applicationInfo(rows[index - 1]).verified);
      return `${unknownBoundary ? `<tr class="rec-date-group"><th colspan="8">${tr('以下申请时间尚未核实 · 按录入系统时间排序，不代表最近投递', 'Application dates below are unverified · sorted by system entry, not recent application')}</th></tr>` : ''}<tr class="rec-candidate-row" tabindex="0" data-rec-action="profile" data-rec-id="${h(item.id)}" aria-label="${h(tr('查看应聘者档案：', 'View candidate profile: ') + item.name)}" aria-haspopup="dialog"><td><div class="rec-person"><span class="rec-avatar">${h(String(item.name || '?').trim().split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase())}</span><div><button type="button" data-rec-action="profile" data-rec-id="${h(item.id)}">${h(item.name)}</button><span class="rec-muted">${h(item.phone || item.email || tr('联系方式待补充', 'Contact details needed'))}</span>${needsReply(item) ? `<span class="rec-pill warn">${tr('有新回复', 'Reply received')}</span>` : ''}</div></div></td><td>${h(item.position || '—')}<span class="rec-muted">${h(item.source || '—')}${item.location ? ` · ${h(item.location)}` : ''}</span></td><td>${pill(item.status)}</td><td class="rec-date-cell">${info.verified ? `<time datetime="${h(info.raw)}">${h(applicationWhen(info))}</time><span class="rec-muted">${tr('有来源依据', 'Source recorded')}</span>` : `<span class="rec-unverified-date">${tr('申请时间未核实', 'Application date unverified')}</span><span class="rec-muted">${tr('仅按录入时间辅助排序', 'System entry used for ordering only')}</span>`}</td><td class="rec-date-cell"><time datetime="${h(item.createdAt || '')}">${h(recordedWhen(item.createdAt))}</time><span class="rec-muted">${tr('录入 ≠ 投递', 'Entry ≠ application')}</span></td><td>${meeting ? `${h(when(meeting.startsAt))}<span class="rec-muted">${h(label(interviewStates, meeting.status))}</span>` : '<span class="rec-muted">—</span>'}</td><td>${score ? `<span class="rec-score">${score.number}<small> / 10</small></span><span class="rec-muted">${score.count}/6 ${tr('项已评', 'rated')}</span>` : `<span class="rec-muted">${h(savedVideoStatus(item.id))}</span>`}</td><td><div class="rec-actions"><button class="rec-text-button" data-rec-action="messages" data-rec-id="${h(item.id)}">${tr('短信', 'SMS')}</button><button class="rec-text-button" data-rec-action="email-messages" data-rec-id="${h(item.id)}">${tr('邮件', 'Email')}</button>${canEdit() ? `<button class="rec-text-button" data-rec-action="${meeting ? 'edit-interview' : 'schedule'}" data-rec-id="${h(meeting?.id || item.id)}">${meeting ? tr('查看预约', 'Review interview') : tr('预约', 'Schedule')}</button>` : ''}</div></td></tr>`;
    }).join('')}</tbody></table></div>`;
  }

  function scheduleList() {
    const today = localParts(Date.now()).date;
    const rows = interviews().filter(item => {
      if (scope === 'today') return localParts(item.startsAt).date === today && item.status !== 'cancelled';
      if (scope === 'no_show') return item.status === 'no_show';
      if (scope === 'upcoming') return ['scheduled', 'confirmed'].includes(item.status) && Date.parse(item.startsAt) >= Date.now();
      return true;
    }).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
    if (!rows.length) return empty(tr('这里还没有面试安排', 'No interviews in this view'), tr('在应聘者档案中点击“预约”，保存日期、时间和面试官。', 'Select Schedule on a candidate to choose the date, time and interviewer.'));
    return `<div class="rec-timeline">${rows.map(item => {
      const person = findCandidate(item.candidateId);
      const overdue = ['confirmed', 'scheduled'].includes(item.status) && Date.parse(item.startsAt) < Date.now();
      return `<article class="rec-appointment ${overdue ? 'past' : ''}"><div class="rec-appointment-time">${h(localParts(item.startsAt).date)}<span class="rec-muted">${h(localParts(item.startsAt).time)} · ${Number(item.durationMinutes) || 30} min</span></div><div class="rec-appointment-main"><h3>${h(person?.name || tr('应聘者', 'Candidate'))} ${pill(item.status, interviewStates)}</h3><p class="rec-note">${h(interviewPlace(item))}</p><p class="rec-note">${tr('面试官', 'Interviewer')}: ${h(item.interviewerName || '—')} · ${h(when(item.startsAt))}${item.automaticReminders ? ` · ${tr('自动提醒已开启', 'Automatic reminders on')}` : ''}</p>${overdue ? `<span class="rec-muted">${tr('预约时间已到，请核实到场或改期情况。', 'Appointment time has passed. Check arrival or rescheduling.')}</span>` : ''}</div><div class="rec-actions">${action('messages', item.candidateId, tr('联系', 'Contact'))}${canEdit() ? action('edit-interview', item.id, tr('查看 / 改期', 'Review / reschedule')) : ''}</div></article>`;
    }).join('')}</div>`;
  }

  function empty(title, note, add = false) {
    return `<div class="rec-empty"><div class="rec-empty-symbol">♧</div><h3>${h(title)}</h3><p>${h(note)}</p>${add && canEdit() ? action('candidate', '', tr('新增第一位应聘者', 'Add your first candidate'), true) : ''}</div>`;
  }

  function quarantineHtml() {
    const rows = data?.quarantine || [];
    if (!rows.length) return '';
    return `<details class="rec-quarantine"><summary>${tr('同号短信待核对', 'Shared-number messages to review')} · ${rows.length}</summary><p class="rec-note">${tr('这些号码也关联其他档案，暂未自动分配。请核对发件人和上下文后跟进。', 'These numbers are shared with other records. Check the sender and context before following up.')}</p>${rows.map(message => `<article class="rec-quarantine-item"><strong>${h(message.from)}</strong><span class="rec-muted">${h(when(message.timestamp))}</span><p>${h(message.text)}</p><div class="rec-actions">${(message.candidateIds || []).map(id => action('candidate', id, findCandidate(id)?.name || tr('查看应聘者', 'View candidate'))).join('')}</div></article>`).join('')}</details>`;
  }

  const sourceStates = {
    verify:'待核实', linked:'关联等待', waiting:'等待回复', replied:'已回复 · 待处理', talk:'洽谈中',
    hired:'确认录用', partner:'确认合作', paused:'暂停', declined:'已拒绝', bounce:'退信', stop:'拒联', closed:'已结束'
  };
  let tabFromLink = true;
  let sourceFilter = 'all';
  const prospects = () => data?.sourcing || [];
  const sourceNav = () => `<button class="rec-tab ${tab==='sourcing'?'active':''}" data-rec-action="tab" data-rec-id="sourcing">${tr('主动猎聘','Sourcing')} · ${prospects().length}</button>`;
  function sourcingBoard(today) {
    const rows = prospects();
    const due = r => !!r.steps.length && r.steps[0][0]<=today;
    const filters = [
      ['all','全部',()=>true],['person','个人招聘',r=>r.kind==='person'],['partner','渠道合作',r=>r.kind==='partner'],
      ['waiting','等回复',r=>r.status==='waiting'],['replied','有回信',r=>r.messages.some(m=>!m.outgoing)],['due','今日及逾期',due]
    ];
    const filtered=rows.filter(filters.find(f=>f[0]===sourceFilter)[2]).sort((a,b)=>(a.steps[0]?.[0]||'9999').localeCompare(b.steps[0]?.[0]||'9999'));
    return `<section id="recRoot" class="rec-center">
      <header class="rec-hero"><div><div class="rec-eyebrow">QUAD FILM · LOS ANGELES</div><h2>主动猎聘</h2>
      <p>12 月 31 日目标 · 洛杉矶外勤销售 2 人　｜　渠道合作单独统计</p>
      <p>洛杉矶时间 · ${today}　按已导入的邮件统计，点击姓名查看原文</p></div>
      <div class="rec-actions">${action('refresh','','刷新')}${canEdit()?action('source-import','','导入记录')+action('source-new','','＋ 新增线索',true):''}</div></header>
      <div class="rec-stats">${[['已发邀约人数',rows.filter(r=>r.messages.some(m=>m.outgoing)).length],['已收回信',rows.flatMap(r=>r.messages).filter(m=>!m.outgoing).length],['确认录用',rows.filter(r=>r.status==='hired').length+' / 2'],['确认合作',rows.filter(r=>r.status==='partner').length]].map(([label,n])=>`<div class="rec-stat"><small>${label}</small><strong>${n}</strong></div>`).join('')}</div>
      ${error?`<p class="rec-alert">${h(error)}</p>`:''}
      <div class="rec-board"><div class="rec-board-head"><div class="rec-tabs">${sourceNav()}<button class="rec-tab" data-rec-action="tab" data-rec-id="candidates">应聘者</button><button class="rec-tab" data-rec-action="tab" data-rec-id="interviews">面试日程</button></div></div>
      <div class="src-tools">${filters.map(([id,label,test])=>action('source-filter',id,label+' '+rows.filter(test).length,sourceFilter===id)).join('')}</div>
      ${filtered.map(r=>`<button type="button" class="src-line" data-rec-action="source-detail" data-rec-id="${h(r.id)}">
        <span><b>${h(r.name)}</b><small>${h(r.id)} · ${r.kind==='person'?'个人招聘':'渠道合作'}</small></span>
        <span>${h(r.company)}<small>${h(r.role)}</small></span>
        <span>${sourceStates[r.status]}<small>发 ${r.messages.filter(m=>m.outgoing).length}　收 ${r.messages.filter(m=>!m.outgoing).length}</small></span>
        <span class="${due(r)?'src-due':''}">${r.steps.length?h(r.steps[0][0]):'—'}<small>${h(r.steps[0]?.[1]||'未安排')}</small></span></button>`).join('')||'<p class="src-tools">暂无符合条件的记录</p>'}</div></section>`;
  }
  function sourceDialog(id,bulk=false) {
    const r=prospects().find(x=>x.id===id);
    const edit=canEdit();
    if ((id&&!r)||(!edit&&!r)) return;
    const info=r?`<div><b>${h(r.company)} · ${h(r.role)}</b><p>${h(r.email||'未核实直邮')} · <a href="${h(r.source)}" target="_blank" rel="noopener noreferrer">来源资料 ↗</a></p>${h(r.note)}</div>
      <section><b>下一步 · 洛杉矶时间</b>${r.steps.map(([d,t])=>`<p>${d}　${h(t)}</p>`).join('')||'　未安排'}</section>
      <section><b>邮件往来 · ${r.messages.length}</b>
      ${[...r.messages].reverse().map(m=>`<details class="src-mail"><summary>${m.outgoing?'发出':'收到'} · ${h(when(m.at))} · ${h(m.subject)}</summary>
        <p>${h(m.from)} → ${h(m.to)}</p><a href="https://mail.google.com/mail/u/0/#all/${h(m.id)}" target="_blank" rel="noopener noreferrer">Gmail 原件 ↗</a><pre>${h(m.body)}</pre></details>`).join('')}</section>
      <details><summary>操作记录 · 版本  ${r.history.length}</summary>${[...r.history].reverse().map(v=>`<p>${h(when(v.at))} · ${h(v.by)} · ${sourceStates[v.status]}　${h(v.memo)}<br>${h(v.steps.map(s=>s.join(' ')).join(' / '))}</p>`).join('')}</details>`:'';
    const fields=bulk?`<label>选择 JSON 文件（rows 数组）<input type="file" id="srcFile" accept=".json"></label><label>或粘贴 JSON · 按编号增补邮件，重复邮件自动跳过<textarea id="srcJson"></textarea></label>`:
      `${r?'':`<label>类型<select id="srcKind"><option value="person">个人招聘</option><option value="partner">渠道合作</option></select></label>
      ${['编号','姓名','公司','职位与地区','来源网址 https://','备注'].map((k,i)=>`<label>${k}<input id="srcF${i}"></label>`).join('')}`}
      ${r?.email?'':'<label>核实的直邮（可留空）<input id="srcEmail" type="email"></label>'}
      <label>进度<select id="srcStatus">${Object.entries(sourceStates).map(([k,v])=>`<option value="${k}" ${r?.status===k?'selected':''}>${v}</option>`).join('')}</select></label>
      <label>跟进计划 · 每行「YYYY-MM-DD 事项」，暂停或结束会清空计划<textarea id="srcSteps">${h((r?.steps||[]).map(s=>s.join(' ')).join('\n'))}</textarea></label>
      <label>追加沟通记录<textarea id="srcMemo"></textarea></label>`;
    openRecruitingModal(bulk?'导入猎聘记录':r?.name||'新增猎聘线索',`<div class="rec-dialog" data-rec-dialog="sourcing"><div id="recDialogError" role="alert"></div>${info}${edit?fields+'<small>只记录信息，不会发送邮件。拒联不可撤销。</small>':''}</div>`,edit?async()=>{
      try {
        let rows;
        if(bulk){
          const file=el('srcFile').files[0];
          const doc=JSON.parse(file?await file.text():el('srcJson').value);
          rows=doc.rows||doc;
        } else {
          const item=r?{id,revision:r.history.length}:{kind:el('srcKind').value,revision:0};
          if(!r) ['id','name','company','role','source','note'].forEach((k,i)=>item[k]=el('srcF'+i).value.trim());
          item.status=el('srcStatus').value;
          item.email=r?.email||el('srcEmail').value.trim();
          item.steps=el('srcSteps').value.split('\n').map(x=>x.trim()).filter(Boolean).map(x=>[x.slice(0,10),x.slice(10).trim()]);
          item.memo=el('srcMemo').value.trim();
          rows=[item];
        }
        return await saveMutation('/api/recruiting/sourcing',{rows});
      } catch(e){dialogError(e.message);return false;}
    }:closeModal);
    if(!edit) el('modalSave').hidden=true;
  }

  function renderPage(fetchData = true) {
    if (!checkIdentity()) return `<div id="recRoot" class="rec-center"><p>${tr('没有查看招聘资料的权限。', 'Recruiting access is required.')}</p></div>`;
    if (fetchData && tabFromLink && typeof location!=='undefined') {
      if (new URLSearchParams(location.search).get('view')==='sourcing') tab='sourcing';
      tabFromLink=false;
    }
    if (fetchData) setTimeout(() => load(), 0);
    if (tab === 'sourcing') return sourcingBoard(localParts(Date.now()).date);
    const today = localParts(Date.now()).date;
    const counts = [
      ['today', tr('今日面试', 'Today’s interviews'), interviews().filter(item => localParts(item.startsAt).date === today && item.status !== 'cancelled').length, tr('洛杉矶当地时间', 'Los Angeles local time')],
      ['reply', tr('短信未读回复', 'Unread SMS replies'), candidates().filter(needsReply).length, tr('最新短信回复尚未查看；邮件回复请查回信邮箱', 'Latest SMS reply not viewed; check email replies in the reply mailbox')],
      ['upcoming', tr('即将到来的面试', 'Upcoming interviews'), interviews().filter(item => ['scheduled', 'confirmed'].includes(item.status) && Date.parse(item.startsAt) >= Date.now()).length, tr('含等待确认的预约', 'Includes proposed appointments')],
      ['no_show', tr('未到场待跟进', 'No-show follow-up'), interviews().filter(item => item.status === 'no_show').length, tr('已人工标记未到场', 'Marked as no-show')]
    ];
    return `<section id="recRoot" class="rec-center">${data?.settings?.preview ? `<div class="rec-banner">${tr('本地演示环境 · 示例资料仅用于验证，短信不会发送。', 'Local preview · Sample records are for verification; SMS is not sent.')}</div>` : ''}<header class="rec-hero"><div><div class="rec-eyebrow">QUAD FILM · PEOPLE</div><h2>${tr('短信邀约，线上面试', 'Invite by SMS. Interview online.')}</h2><p>${tr('汽车膜销售与业务开发优先 · 经销商合作 / 膜材批发', 'Automotive film sales & business development · Dealership partnerships / wholesale')}</p><p>${tr('短信邀请 → 确认时间 → 线上面试 → 记录评分', 'SMS invitation → confirm time → meet online → record scores')}</p></div><div class="rec-actions">${action('refresh', '', tr('刷新', 'Refresh'))}${canEdit() ? action('candidate', '', tr('＋ 新增应聘者', '+ Add candidate'), true) : ''}</div></header><div class="rec-stats">${counts.map(([key, title, count, note]) => `<button class="rec-stat ${scope === key ? 'selected' : ''}" data-rec-action="scope" data-rec-id="${key}"><small>${h(title)}</small><strong>${count}</strong><span>${h(note)}</span></button>`).join('')}</div>${error ? `<div class="rec-alert">${h(error)} ${tr('请点击刷新重试。', 'Select Refresh to retry.')}</div>` : ''}<div class="rec-board"><div class="rec-board-head"><div class="rec-tabs">${sourceNav()}<button class="rec-tab ${tab === 'candidates' ? 'active' : ''}" data-rec-action="tab" data-rec-id="candidates">${tr('应聘者', 'Candidates')} · ${candidates().length}</button><button class="rec-tab ${tab === 'interviews' ? 'active' : ''}" data-rec-action="tab" data-rec-id="interviews">${tr('面试日程', 'Interviews')}</button></div>${tab === 'candidates' ? `<div class="rec-filters"><input id="recSearch" aria-label="${tr('搜索应聘者', 'Search candidates')}" placeholder="${tr('搜索姓名、电话、经验…', 'Search name, phone, experience…')}" value="${h(query)}"><select id="recStatusFilter" aria-label="${tr('招聘状态', 'Recruiting status')}">${options([['', '全部状态', 'All statuses'], ...candidateStates], status)}</select><select id="recCandidateSort" aria-label="${tr('应聘者排序', 'Candidate ordering')}">${options([['applied', '申请时间最近 · 未核实置后', 'Latest application · unverified last'], ['created', '录入系统时间最近', 'Latest system entry']], candidateSort)}</select></div>` : `<button class="rec-text-button" data-rec-action="scope" data-rec-id="">${tr('显示全部日程', 'Show all interviews')}</button>`}</div><div id="recResults">${!data && loading ? empty(tr('正在读取招聘资料…', 'Loading recruiting records…'), '') : tab === 'candidates' ? candidateTable() : scheduleList()}</div></div><p class="rec-footer-note">${tr('短信通道', 'SMS channel')}: ${data?.sms?.configured ? tr('已配置', 'Configured') : tr('尚未配置或本地环境已关闭', 'Not configured or disabled locally')} · ${tr('评分仅作为人工招聘决策的参考；空白项表示尚未核实。', 'Scores support human review; blank dimensions have not been verified.')}${loadedAt ? ` · ${tr('更新于', 'Updated')} ${h(when(loadedAt))}` : ''}</p>${quarantineHtml()}</section>`;
  }

  function dialogError(message, ok = false) {
    const box = el('recDialogError');
    if (box) { box.className = ok ? 'rec-ok' : 'rec-alert'; box.textContent = message || ''; }
  }

  function openRecruitingModal(title, html, onSave) {
    openModal(title, html, onSave);
    const content = document.querySelector('[data-rec-dialog]'), modal = el('modal'), shell = modal?.querySelector('.dialog');
    if (shell) { shell.scrollTop = 0; shell.setAttribute('role', 'dialog'); shell.setAttribute('aria-modal', 'true'); shell.setAttribute('aria-labelledby', 'modalTitle'); }
    if (el('modalBody')) el('modalBody').scrollTop = 0;
    if (modal) modal.scrollTop = 0;
    requestAnimationFrame(() => {
      if (!content?.isConnected || !modal?.classList.contains('open')) return;
      if (shell) shell.scrollTop = 0;
      content.setAttribute('tabindex', '-1'); content.focus({ preventScroll: true });
    });
  }

  async function saveMutation(path, body) {
    if (busy) return false;
    busy = true; dialogError('');
    const dialog = document.querySelector('[data-rec-dialog]');
    const button = el('modalSave'); if (button) button.disabled = true;
    try {
      await api(path, { method: path.endsWith('/candidates') || path.endsWith('/interviews') || path.endsWith('/scorecard') ? 'POST' : 'PATCH', body: JSON.stringify(body), timeoutMs: 20000 });
      if (dialog?.isConnected) closeModal();
      await load(true);
      return true;
    } catch (err) { if (dialog?.isConnected) dialogError(err.message); return false; }
    finally { busy = false; if (button && dialog?.isConnected) button.disabled = false; }
  }

  function scorecardAverage(card, kit = findInterviewKit(card?.templateId)) {
    const values = (kit?.questions || []).map(question => card?.scores?.[question.id]).filter(score => Number.isInteger(score) && score >= 1 && score <= 10);
    return { completed:values.length, total:kit?.questions?.length || 0, average:values.length ? values.reduce((sum, score) => sum + score, 0) / values.length : null };
  }

  function interviewScorecardsHtml(candidate) {
    const cards = (candidate.interviewScorecards || []).map(card => {
      const kit = findInterviewKit(card.templateId); if (!kit) return '';
      const summary = scorecardAverage(card, kit);
      return `<button type="button" class="rec-kit-saved" data-rec-action="interview-kit" data-rec-id="${h(candidate.id)}" data-rec-template-id="${h(kit.id)}"><strong>${h(tr(kit.titleZh, kit.titleEn))}</strong><span>${summary.average === null ? tr('尚未评分', 'Not scored') : `${summary.average.toFixed(1)} / 10`} · ${summary.completed}/${summary.total}</span></button>`;
    }).join('');
    return `<section class="rec-profile-section rec-kit-summary"><div class="rec-section-heading"><div><h3>${tr('面试题库与逐题评分', 'Interview kits & question scores')}</h3><p class="rec-note">${tr('可选择快速版或完整版；每套题单独保存，不覆盖原六维评分。', 'Choose a quick or full kit. Each kit is saved separately from the six-dimension scorecard.')}</p></div>${canEdit() ? action('interview-kit', candidate.id, tr('选择题库 / 开始评分', 'Choose kit / start scoring'), true) : ''}</div>${cards || `<p class="rec-missing">${tr('尚未保存逐题面试记录。', 'No question-level interview record has been saved.')}</p>`}</section>`;
  }

  function suggestedKit(candidate) {
    const text = `${candidate?.position || ''} ${candidate?.experience || ''}`.toLowerCase();
    if (/技师|installer|安装|施工/.test(text)) return 'installer_quick_6';
    if (/4s|经销商|dealer|外跑|地推/.test(text)) return 'dealer_quick_8';
    if (/网络|remote|客服|online/.test(text)) return 'remote_quick_6';
    return 'wholesale_quick_6';
  }

  function interviewKitCopyText(kit, language = 'zh') {
    if (!kit) return '';
    const zh = language !== 'en';
    const title = zh ? kit.titleZh : kit.titleEn;
    const description = zh ? kit.descriptionZh : kit.descriptionEn;
    const scoreLine = zh ? '评分：____ / 10    记录：________________' : 'Score: ____ / 10    Notes: ________________';
    return [`QUAD FILM — ${title}`, description, '', ...kit.questions.flatMap((question, index) => zh ? [
      `${index + 1}. ${question.zh}`, `观察重点: ${question.focus}`, `高分参考: ${question.strong}`, scoreLine, ''
    ] : [
      `${index + 1}. ${question.en}`, scoreLine, ''
    ])].join('\n').trim();
  }

  function updateInterviewKitScore() {
    const dialog = document.querySelector('[data-rec-dialog="interview-kit"]'); if (!dialog) return;
    const kit = findInterviewKit(dialog.dataset.recTemplateId); if (!kit) return;
    const values = kit.questions.map(question => Number(el(`recKitScore_${question.id}`)?.value)).filter(score => Number.isInteger(score) && score >= 1 && score <= 10);
    const average = values.length ? values.reduce((sum, score) => sum + score, 0) / values.length : null;
    const target = el('recKitTotal');
    if (target) target.textContent = average === null ? tr(`已评分 0 / ${kit.questions.length}`, `Scored 0 / ${kit.questions.length}`) : tr(`平均 ${average.toFixed(1)} / 10 · 已评分 ${values.length} / ${kit.questions.length}`, `Average ${average.toFixed(1)} / 10 · scored ${values.length} / ${kit.questions.length}`);
  }

  function openInterviewKit(candidateId, requestedTemplateId = '') {
    if (!checkIdentity()) return;
    const candidate = findCandidate(candidateId); if (!candidate) return;
    const saved = candidate.interviewScorecards || [];
    const templateId = requestedTemplateId || saved[0]?.templateId || suggestedKit(candidate);
    const kit = findInterviewKit(templateId) || interviewKits()[0]; if (!kit) return;
    const card = saved.find(item => item.templateId === kit.id) || { scores:{}, notes:{}, overallNote:'' };
    const kitOptions = interviewKits().map(item => `<option value="${h(item.id)}" ${item.id === kit.id ? 'selected' : ''}>${h(tr(item.titleZh, item.titleEn))}</option>`).join('');
    const questions = kit.questions.map((question, index) => `<article class="rec-kit-question" data-rec-question-id="${h(question.id)}"><div class="rec-kit-question-head"><span>${index + 1}</span><div><h3>${h(question.zh)}</h3><p>${h(question.en)}</p></div>${question.critical ? `<em>${tr('关键题', 'Critical')}</em>` : ''}</div><div class="rec-kit-evidence"><p><strong>${tr('观察重点', 'Focus')}</strong>${h(question.focus)}</p><p><strong>${tr('高分参考', 'Strong evidence')}</strong>${h(question.strong)}</p></div><div class="rec-kit-record"><label>${tr('评分 1–10', 'Score 1–10')}<input class="rec-kit-score" id="recKitScore_${h(question.id)}" type="number" min="1" max="10" step="1" value="${h(card.scores?.[question.id] ?? '')}"></label><label>${tr('回答证据 / 面试记录', 'Answer evidence / notes')}<textarea id="recKitNote_${h(question.id)}" maxlength="1200">${h(card.notes?.[question.id] || '')}</textarea></label></div></article>`).join('');
    const html = `<div class="rec-dialog rec-interview-kit" data-rec-dialog="interview-kit" data-rec-id="${h(candidate.id)}" data-rec-template-id="${h(kit.id)}"><div id="recDialogError" class="rec-alert" role="alert"></div><header class="rec-person-summary"><div><h2>${h(candidate.name)}</h2><p>${h(candidate.position || tr('岗位待确认', 'Position to confirm'))}</p></div><strong id="recKitTotal"></strong></header><div class="rec-kit-layout"><aside class="rec-kit-sidebar"><label>${tr('选择面试模板', 'Choose interview kit')}<select id="recInterviewKitSelect">${kitOptions}</select></label><h3>${h(tr(kit.titleZh, kit.titleEn))}</h3><p>${h(tr(kit.descriptionZh, kit.descriptionEn))}</p><div class="rec-actions"><button type="button" class="btn" data-rec-action="copy-interview-kit-zh" data-rec-id="${h(kit.id)}">${tr('复制中文题单', 'Copy Chinese')}</button><button type="button" class="btn" data-rec-action="copy-interview-kit-en" data-rec-id="${h(kit.id)}">${tr('复制英文题单', 'Copy English')}</button></div><p class="rec-kit-rubric">${tr('统一评分：1–3 无证据；4–6 部分符合；7–8 有清晰案例；9–10 有强证据、量化结果并高度匹配。', 'Rubric: 1–3 no evidence; 4–6 partial; 7–8 clear example; 9–10 strong evidence, measurable result, and excellent fit.')}</p><label>${tr('总体结论 / 下一步', 'Overall conclusion / next step')}<textarea id="recKitOverallNote" maxlength="8000">${h(card.overallNote || '')}</textarea></label></aside><div class="rec-kit-questions">${questions}</div></div></div>`;
    openRecruitingModal(tr('面试题库与评分', 'Interview kit & scoring'), html, canEdit() ? async () => {
      const scores = {}, notes = {};
      for (const question of kit.questions) {
        const raw = value(`recKitScore_${question.id}`);
        if (raw && (!/^\d+$/.test(raw) || Number(raw) < 1 || Number(raw) > 10)) { dialogError(tr('每道题评分请填写 1–10 的整数，未提问可留空。', 'Use whole-number scores from 1 to 10, or leave unanswered questions blank.')); return; }
        scores[question.id] = raw ? Number(raw) : null;
        notes[question.id] = value(`recKitNote_${question.id}`);
      }
      await saveMutation(`/api/recruiting/candidates/${encodeURIComponent(candidate.id)}/scorecard`, { templateId:kit.id, scores, notes, overallNote:value('recKitOverallNote') });
    } : null);
    if (!canEdit()) el('modalSave').hidden = true;
    updateInterviewKitScore();
  }

  async function copyInterviewKit(button, language) {
    const text = interviewKitCopyText(findInterviewKit(button.dataset.recId), language); if (!text) return;
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
      else { const area = document.createElement('textarea'); area.value = text; area.style.position = 'fixed'; area.style.opacity = '0'; document.body.appendChild(area); area.select(); document.execCommand('copy'); area.remove(); }
      dialogError(tr('题单已复制，可直接粘贴使用。', 'Interview questions copied and ready to paste.'), true);
    } catch { dialogError(tr('浏览器未允许自动复制，请手动选择题目。', 'The browser blocked copying. Select the questions manually.')); }
  }

  // Resume source and its translation stay separate from internal notes and scores.
  // Never substitute an imported summary for missing original resume text.
  function resumeComparisonHtml(c) {
    const text = String(c.resumeText || ''), hasText = Boolean(text.trim());
    const snapshot = hasText ? readingSnapshot(c.id, text, 'zh') : { text:'', done:0, complete:false };
    const unavailable = hasText ? translationUnavailable() : tr('补充简历原文后可翻译。', 'Add the original resume text to translate.');
    let resumeLink = '';
    try {
      const url = new URL(c.resumeUrl);
      if (url.protocol === 'https:') resumeLink = `<a class="btn" href="${h(url.href)}" target="_blank" rel="noopener noreferrer">${tr('打开简历 / 作品来源', 'Open resume / portfolio source')}</a>`;
    } catch {}
    const attachments = `<div class="rec-attachment">${c.resume ? `${action('view-resume', c.id, tr('查看 PDF 原件', 'View original PDF'))}<span class="rec-note">${h(c.resume.name)}</span>` : `<span class="rec-note">${tr('尚无 PDF 附件', 'No PDF attachment')}</span>`}${resumeLink}</div>`;
    const source = hasText ? `<div class="rec-readable-text rec-original-text" dir="auto">${h(text)}</div>` : `<p class="rec-note">${c.resume
      ? tr('已上传 PDF，但尚未提取文字，暂不能生成全文对照。可查看 PDF 原件；编辑档案可补充提取后的原文。', 'A PDF is uploaded, but text has not been extracted, so full-text translation is unavailable. View the PDF or add its extracted text through Edit profile.')
      : tr('尚无简历原文。经验摘要不能替代完整简历，请补充原文或附件。', 'Original resume text is missing. The experience summary is not a full resume. Add the original text or an attachment.')}</p>`;
    const buttonText = snapshot.complete ? tr('查看已完成译文', 'Show completed translation') : snapshot.done ? tr('继续翻译', 'Continue translation') : tr('AI 翻译', 'AI translation');
    return `<section class="rec-profile-section rec-resume-section" data-rec-source="resume" ${hasText ? `data-rec-translation-block data-rec-id="${h(c.id)}" data-rec-language="zh"` : ''}>
      <div class="rec-bilingual-grid rec-resume-comparison" data-rec-has-translation="${snapshot.text ? 'true' : 'false'}">
        <div class="rec-resume-source"><div class="rec-resume-column-heading"><h3>${tr('简历原文', 'Original resume')}</h3><p class="rec-note">${tr('已保存的简历文本 · 原文保留', 'Saved resume text · original wording preserved')}</p></div>${attachments}${source}</div>
        <div class="rec-translation-pane"><div class="rec-resume-column-heading"><h3 class="rec-translation-title">${tr('AI 中文翻译', 'AI Chinese translation')}</h3><p class="rec-note">${tr('仅翻译左侧简历，不是 AI 分析或评分。', 'Translation of the resume on the left, not AI analysis or scoring.')}</p></div>
          <div class="rec-translation-toolbar"><button class="btn" type="button" ${hasText ? 'data-rec-action="translate-reading"' : ''} ${unavailable ? 'disabled' : ''}>${buttonText}</button><span class="rec-note rec-translation-status" role="status">${h(unavailable || readingLabel(snapshot))}</span></div>
          <div class="rec-readable-text rec-translated-text" dir="auto" aria-live="polite" ${snapshot.text ? '' : 'hidden'}>${h(snapshot.text)}</div>
        </div>
      </div>
    </section>`;
  }

  function internalCandidateNotesHtml(c) {
    const fields = [
      ['experience', tr('经历整理（内部摘要）', 'Experience summary (internal)')],
      ['dealershipResources', tr('经销商资源与开发计划（内部记录）', 'Dealership resources & outreach plan (internal)')],
      ['notes', tr('跟进备注（内部记录）', 'Follow-up notes (internal)')]
    ];
    const records = fields.filter(([key]) => String(c[key] || '').trim()).map(([key, title]) =>
      `<section class="rec-internal-record" data-rec-record="${key}"><h4>${h(title)}</h4><div class="rec-readable-text" dir="auto">${h(c[key])}</div></section>`).join('');
    return `<details class="rec-profile-fold"><summary>${tr('内部整理与跟进（非简历原文）', 'Internal notes (not the resume)')}</summary><div class="rec-profile-fold-body"><p class="rec-note">${tr('这里保留已有整理与跟进记录，不属于简历原文或逐字译文；未标明来源的内容不推定为候选人原话或 AI 分析。', 'These saved summaries and follow-up notes are not the original resume or a literal translation. Unattributed content is not assumed to be candidate wording or AI analysis.')}</p>${records || `<p class="rec-note">${tr('暂无内部记录。', 'No internal notes yet.')}</p>`}</div></details>`;
  }

  function internalInterviewRecordsHtml(c) {
    return videoRecordsHtml(c) + videoReviewActions(c) + manualInterviewRecordsHtml(c);
  }

  function manualInterviewRecordsHtml(c) {
    const scores = dimensions.filter(([key]) => c.scores?.[key] != null).map(([key, zh, en]) =>
      `<div class="rec-score-row"><span>${h(tr(zh, en))}</span><strong>${h(c.scores[key])} / 10</strong></div>`).join('');
    return `<details class="rec-profile-fold"><summary>${tr('面试记录与评分（内部参考）', 'Interview records & scores (internal reference)')}</summary><div class="rec-profile-fold-body"><p class="rec-note">${tr('评分和面试记录独立于简历及译文，仅供人工招聘决策参考。', 'Interview notes and scores are separate from the resume and translation, and are advisory for human review.')}</p>${interviewScorecardsHtml(c)}${scores ? `<section class="rec-internal-record"><h4>${tr('已保存的六维评分', 'Saved six-dimension scores')}</h4>${scores}</section>` : ''}${String(c.scoreNotes || '').trim() ? `<section class="rec-internal-record"><h4>${tr('评分依据与待核实事项', 'Score evidence & items to verify')}</h4><div class="rec-readable-text" dir="auto">${h(c.scoreNotes)}</div></section>` : ''}</div></details>`;
  }

  function openCandidateProfile(id) {
    if (!checkIdentity()) return;
    const c = findCandidate(id); if (!c) return;
    const missing = tr('尚未提供 / 待核实', 'Not provided / unverified');
    const employment = label([['full_time', '全职', 'Full-time'], ['part_time', '兼职', 'Part-time'], ['flexible', '均可', 'Flexible']], c.employmentType);
    const facts = [
      ['电话 / Phone', c.phone], ['邮箱 / Email', c.email], ['所在地 / Location', c.location],
      ['来源 / Source', c.source], ['应聘岗位 / Position', c.position], ['最早到岗 / Availability', c.availability],
      ['工作意愿 / Employment', c.employmentType ? employment : ''], ['薪酬匹配 / Compensation fit', c.compensation]
    ];
    const phoneLink = /^[+\d\s().-]+$/.test(c.phone || '') ? `<a class="btn" href="tel:${h(c.phone.replace(/[^+\d]/g, ''))}">${tr('拨打电话', 'Call')}</a>` : '';
    const emailLink = action('email-messages', id, tr('邮件邀约 / 记录', 'Email invitation / history'));
    const html = `<div class="rec-dialog rec-profile" data-rec-dialog="profile" data-rec-id="${h(id)}"><div id="recDialogError" class="rec-alert" role="alert"></div><header class="rec-person-summary"><div><h2>${h(c.name)}</h2><p>${h(c.position || missing)}</p>${pill(c.status)}</div><div class="rec-actions">${action('messages', id, tr('短信往来 / 查看回复', 'Messages / replies'))}${canEdit() ? action('candidate', id, tr('编辑基本资料', 'Edit profile')) : ''}</div></header>${onlineWorkflowHtml(c)}<div class="rec-profile-section-title"><h3>${tr('候选人资料', 'Candidate profile')}</h3><span>${tr('基本信息 · 中英文简历 · 面试记录', 'Contact details · bilingual resume · interview notes')}</span></div><dl class="rec-profile-facts">${facts.map(([name, content]) => `<div class="rec-profile-fact"><dt>${h(name)}</dt><dd class="${content ? '' : 'rec-missing rec-profile-fact-missing'}">${h(content || missing)}</dd></div>`).join('')}</dl>${applicationDatesHtml(c)}<div class="rec-profile-contact-row"><div class="rec-actions">${phoneLink}${emailLink}</div><p class="rec-note">${tr('联系方式按档案原文显示；Indeed 转发邮箱不是候选人的私人邮箱。打开邮件客户端不会自动发信。', 'Contact details are shown as recorded. An Indeed relay address is not a personal email. Opening an email app does not send email.')}</p></div>${resumeComparisonHtml(c)}${internalCandidateNotesHtml(c)}${internalInterviewRecordsHtml(c)}<p class="rec-note">${tr('短信联系', 'SMS contact')}: ${c.smsOptedOut ? tr('已退订 · 禁止发送', 'Opted out · blocked') : c.smsConsent ? tr('已有同意记录', 'Consent recorded') : tr('尚无同意记录 · 不能发送', 'No consent recorded · cannot send')} ${h(c.smsConsentNote || '')}</p></div>`;
    openRecruitingModal(tr('应聘者 · 线上邀约与面试', 'Candidate · online interview'), html, null);
    el('modalSave').hidden = true;
  }

  function openCandidate(id = '') {
    if (!checkIdentity()) return;
    const item = findCandidate(id);
    if (id && !item) return;
    if (!item && !canEdit()) return;
    const c = item || { position: tr('汽车膜销售 / 业务开发', 'Automotive film sales / Business development'), source: 'Indeed', status: 'new' };
    const initialApplied = parseApplicationDate(c.appliedAt), initialAppliedDate = initialApplied?.date || '';
    const edit = canEdit();
    const currentMeeting = item ? nextInterview(item.id) : null;
    const emailOptOutControls = `<fieldset ${edit ? '' : 'disabled'}><label class="rec-check"><input type="checkbox" id="recEmailOptedOut" ${c.emailOptedOut ? 'checked' : ''}>${tr('候选人要求停止邮件联系（仅记录真实请求）', 'Candidate requested no further email contact (record actual requests only)')}</label>${input('recEmailOptOutNote', tr('停止／恢复邮件联系的依据与日期', 'Source and date of email opt-out / renewed permission'), c.emailOptOutNote, 'text', 'maxlength="2000"')}<p class="rec-note">${tr('此设置独立于短信授权；不要为发邀请而删除候选人的拒收记录。', 'This is separate from SMS consent. Do not remove a candidate’s opt-out just to send an invitation.')}</p></fieldset>`;
    const phoneLink = /^[+\d\s().-]+$/.test(c.phone || '') ? `<a href="tel:${h(c.phone.replace(/[^+\d]/g, ''))}" class="btn">${tr('拨打电话', 'Call')}</a>` : '';
    const emailLink = action('email-messages', id, tr('邮件邀约 / 记录', 'Email invitation / history'));
    const html = `<div class="rec-dialog" data-rec-dialog="candidate" data-rec-id="${h(id)}"><div id="recDialogError" class="rec-alert" role="alert"></div>${item ? `<div class="rec-person-summary"><div><strong>${h(c.name)}</strong><p>${h(c.phone || '')} ${h(c.email || '')}</p>${pill(c.status)}</div><div class="rec-actions">${phoneLink}${emailLink}${action('messages', id, tr('短信记录', 'Messages'))}${edit ? currentMeeting ? action('edit-interview', currentMeeting.id, tr('查看预约', 'Review interview'), true) : action('schedule', id, tr('安排面试', 'Schedule'), true) : ''}</div></div>` : ''}<fieldset ${edit ? '' : 'disabled'}><div class="rec-form-grid">${input('recName', tr('姓名 *', 'Name *'), c.name, 'text', 'maxlength="160" required')}${input('recPosition', tr('应聘岗位', 'Position'), c.position, 'text', 'maxlength="160"')}${input('recPhone', tr('手机号', 'Phone'), c.phone, 'tel', 'maxlength="40"')}${input('recEmail', tr('邮箱', 'Email'), c.email, 'email', 'maxlength="254"')}${input('recSource', tr('来源平台', 'Source'), c.source, 'text', 'maxlength="100" list="recSources"')}<datalist id="recSources"><option>Indeed</option><option>Craigslist</option><option>Handshake</option><option>Referral</option><option>Walk-in</option><option>Email</option></datalist>${select('recStatus', tr('招聘状态', 'Recruiting status'), candidateStates, c.status)}${input('recAppliedDate', tr('已核实申请日期（未知请留空）', 'Verified application date (leave blank if unknown)'), initialAppliedDate, 'date', `max="${localParts(Date.now()).date}"`)}${input('recApplicationDateNote', tr('申请日期依据（填写日期时必填）', 'Application date source (required with a date)'), c.applicationDateNote, 'text', 'maxlength="1000"')}<div class="rec-wide rec-date-edit-note"><p class="rec-note">${tr('仅填写来自原始申请或邮件的可核实日期，不要根据录入时间或“几天前”自动推算。清空日期会标记未核实。', 'Use a verifiable date from the original application or email. Do not infer it from system entry or relative dates. Clearing the date marks it unverified.')}${initialApplied?.precision === 'instant' ? ` ${tr('当前保存的精确申请时间：', 'Saved exact application time: ')}${h(recordedWhen(initialApplied.raw))}${tr('；日期不变时保留原始精确时刻，改日期后只保存日期。', '. Keeping the date preserves the exact time; changing it saves a date only.')}` : ''}</p><p class="rec-note">${tr('录入系统时间（只读，不是申请时间）：', 'System entry time (read-only; not application time): ')}${h(item ? recordedWhen(c.createdAt) : tr('将在首次保存时记录', 'Recorded on first save'))}</p></div>${input('recLocation', tr('所在地 / 通勤情况', 'Location / commute'), c.location, 'text', 'maxlength="240"')}${input('recAvailability', tr('最早到岗 / 可工作时间', 'Start date / work availability'), c.availability, 'text', 'maxlength="2000"')}${select('recEmployment', tr('全职 / 兼职意愿', 'Employment preference'), [['', '待确认', 'To confirm'], ['full_time', '全职', 'Full-time'], ['part_time', '兼职', 'Part-time'], ['flexible', '均可', 'Flexible']], c.employmentType || '')}${input('recCompensation', tr('对已发布薪资的匹配情况', 'Fit with published compensation'), c.compensation, 'text', 'maxlength="2000"')}${textarea('recExperience', tr('汽车 / 贴膜 / 销售经验及可核实业绩', 'Automotive / film / sales experience and verifiable results'), c.experience)}${textarea('recResources', tr('经销商资源及第一周开发计划', 'Dealership relationships and first-week outreach plan'), c.dealershipResources)}${textarea('recNotes', tr('跟进备注', 'Follow-up notes'), c.notes)}</div></fieldset><details ${!item ? 'open' : ''}><summary>${tr('简历与附件', 'Resume & attachment')}</summary><fieldset ${edit ? '' : 'disabled'}><div class="rec-form-grid">${input('recResumeUrl', tr('简历 / 作品链接（https://）', 'Resume / portfolio URL (https://)'), c.resumeUrl, 'url', 'maxlength="2000"')}${textarea('recResumeText', tr('简历文本', 'Resume text'), c.resumeText, 60000)}</div></fieldset>${item ? `<div class="rec-attachment">${c.resume ? `<span class="rec-note">${h(c.resume.name)}</span>${action('view-resume', id, tr('查看 PDF', 'View PDF'))}` : `<span class="rec-note">${tr('尚未上传 PDF 简历', 'No PDF uploaded')}</span>`}${edit ? `<label class="btn">${tr('上传 PDF（≤5 MB）', 'Upload PDF (≤5 MB)')}<input type="file" id="recResumeFile" data-rec-id="${h(id)}" accept="application/pdf,.pdf" hidden></label>` : ''}</div>` : `<p class="rec-note">${tr('先保存应聘者档案，即可上传私有 PDF 简历。', 'Save the candidate first to upload a private PDF resume.')}</p>`}</details><details><summary>${tr('面试评分与证据', 'Interview scorecard & evidence')}</summary><fieldset ${edit ? '' : 'disabled'}><p class="rec-note" style="margin-bottom:12px">${tr('1 分为证据弱，10 分为证据充分且匹配度高。未核实请留空；请记录具体案例。', '1 = weak evidence, 10 = strong verified fit. Leave unverified dimensions blank and record examples.')}</p><div class="rec-score-grid">${dimensions.map(([key, zh, en]) => input(`recScore_${key}`, tr(zh, en), c.scores?.[key] ?? '', 'number', 'min="1" max="10" step="1"')).join('')}</div>${textarea('recScoreNotes', tr('评分依据 / 优势 / 待核实事项', 'Evidence / strengths / open questions'), c.scoreNotes)}</fieldset></details><fieldset ${edit ? '' : 'disabled'}><label class="rec-check"><input type="checkbox" id="recConsent" ${c.smsConsent ? 'checked' : ''} ${c.smsOptedOut ? 'disabled' : ''}>${tr('已获得候选人同意，通过短信联系本次招聘和面试安排', 'Candidate agreed to receive recruiting and interview SMS')}</label>${input('recConsentNote', tr('同意来源与日期（勾选时必填）', 'Consent source and date (required when checked)'), c.smsConsentNote, 'text', 'maxlength="2000"')}${c.smsOptedOut ? `<p class="rec-alert">${tr('候选人已退订短信。系统会阻止发送，请通过其他已授权方式联系。', 'Candidate opted out of SMS. Sending is blocked; use another authorized channel.')}</p>` : ''}</fieldset>${emailOptOutControls}<p class="rec-note">${tr('保存资料不会发送邀请。邮件和短信需分别生成英文预览并人工发送。', 'Saving a profile sends no invitation. Email and SMS each require an English preview and a separate manual send.')}</p></div>`;
    openRecruitingModal(item ? tr('应聘者档案', 'Candidate profile') : tr('新增应聘者', 'Add candidate'), html, async () => {
      if (!edit) return;
      const name = value('recName');
      if (!name) { dialogError(tr('请填写应聘者姓名。', 'Please enter the candidate’s name.')); return; }
      if (!el('recEmail').checkValidity() || !el('recResumeUrl').checkValidity()) { dialogError(tr('请检查邮箱和简历链接格式。', 'Please check the email and resume URL.')); return; }
      const scores = {};
      for (const [key] of dimensions) {
        const raw = value(`recScore_${key}`);
        if (raw && (!/^\d+$/.test(raw) || Number(raw) < 1 || Number(raw) > 10)) { dialogError(tr('评分请填 1–10 的整数，未评项留空。', 'Use whole-number scores from 1 to 10, or leave blank.')); return; }
        scores[key] = raw ? Number(raw) : null;
      }
      if (el('recConsent').checked && !value('recConsentNote')) { dialogError(tr('请记录短信同意的来源和日期。', 'Record how and when SMS consent was obtained.')); return; }
      const appliedDate = value('recAppliedDate'), applicationDateNote = value('recApplicationDateNote');
      if (appliedDate && (!parseApplicationDate(appliedDate) || !el('recAppliedDate').checkValidity() || appliedDate > localParts(Date.now()).date)) { dialogError(tr('请填写真实有效且不晚于今天的洛杉矶申请日期；未知请留空。', 'Enter a valid Los Angeles application date no later than today, or leave it blank if unknown.')); return; }
      if (appliedDate && !applicationDateNote) { dialogError(tr('请填写申请日期的来源依据，例如平台申请记录或原始邮件时间。', 'Provide the application date source, such as the platform application record or original email.')); return; }
      const appliedAt = !appliedDate ? '' : appliedDate === initialAppliedDate && initialApplied ? initialApplied.raw : appliedDate;
      const body = { name, phone: value('recPhone'), email: value('recEmail'), source: value('recSource'), position: value('recPosition'), location: value('recLocation'), experience: value('recExperience'), dealershipResources: value('recResources'), availability: value('recAvailability'), employmentType: value('recEmployment'), compensation: value('recCompensation'), notes: value('recNotes'), resumeText: value('recResumeText'), resumeUrl: value('recResumeUrl'), status: value('recStatus'), scores, scoreNotes: value('recScoreNotes'), smsConsent: el('recConsent').checked, smsConsentNote: value('recConsentNote') };
      body.appliedAt = appliedAt; body.applicationDateNote = applicationDateNote;
      body.emailOptedOut = el('recEmailOptedOut').checked; body.emailOptOutNote = value('recEmailOptOutNote');
      await saveMutation(`/api/recruiting/candidates${id ? `/${encodeURIComponent(id)}` : ''}`, body);
    });
    if (!edit) el('modalSave').hidden = true;
  }

  function openInterview(candidateId, interviewId = '', preferredMode = 'online') {
    if (!checkIdentity() || !canEdit()) return;
    const meeting = interviewId ? interviews().find(item => item.id === interviewId) : null;
    const person = findCandidate(meeting?.candidateId || candidateId); if (!person) return;
    const mode = meeting ? interviewMode(meeting) : preferredMode;
    const initial = meeting?.startsAt ? localParts(meeting.startsAt) : { date: localParts(Date.now()).date, time: '10:00' };
    const controls = `<section class="rec-interview-control"><div><strong>${tr('QUAD 一站式面试控制台', 'QUAD one-stop interview console')}</strong><p class="rec-note">${tr('先核对上方时间，再生成候选人链接。生成链接不会发送；可选择英文邮件或短信，核对后再发送。', 'Review the time before creating a candidate link. Link creation sends nothing; choose email or SMS and review before sending.')}</p></div><div id="recOnlineControls"><div class="rec-interview-control-grid">${action('save-create-video-invite', meeting?.id || '', tr('1 · 保存并生成面试链接', '1 · Save & create interview link'), true)}${action('save-join-video-interview', meeting?.id || '', tr('2 · 进入线上面试室', '2 · Enter online interview room'))}</div><p class="rec-note">${tr('重新生成链接会使旧链接失效。请先生成并发送链接，再进入面试室。', 'Generating a new link invalidates the previous one. Create and share the link before entering the room.')}</p><div id="recVideoInviteResult" class="rec-video-invite-result"></div></div><div class="rec-actions">${action('save-open-interview-kit', person.id, tr('面试问题 / 记录评分', 'Interview questions / scoring'))}${action('profile', person.id, tr('返回应聘者', 'Back to candidate'))}</div><p id="recInterviewSaveState" class="rec-note" role="status">${meeting ? tr('当前预约已保存；修改表单后点击任一入口会先保存最新内容。', 'This appointment is saved. Any action saves current changes first.') : tr('尚未保存；点击任一入口会自动创建预约。', 'Not saved yet. Any action automatically creates the appointment.')}</p></section>`;
    const html = `<div class="rec-dialog" data-rec-dialog="interview" data-rec-id="${h(person.id)}" data-rec-interview-id="${h(meeting?.id || '')}"><div id="recDialogError" class="rec-alert" role="alert"></div><div class="rec-person-summary"><strong>${h(person.name)}</strong>${pill(person.status)}</div><p class="rec-note">${tr('所有预约均使用洛杉矶时间（PST / PDT），与本机时区无关。邮件和短信邀请都须生成英文预览后单独发送。', 'All appointments use Los Angeles time (PST / PDT), regardless of this computer’s time zone. Email and SMS invitations each require an English preview and a separate send action.')}</p><div class="rec-form-grid">${select('recInterviewMode', tr('面试方式', 'Interview format'), [['online', '线上视频面试（优先）', 'Online video interview (preferred)'], ['in_person', '到店面试（备用）', 'In-person interview (optional)']], mode)}${input('recInterviewDate', tr('面试日期 *', 'Interview date *'), initial.date, 'date', 'required')}${input('recInterviewTime', tr('面试时间 *', 'Interview time *'), initial.time, 'time', 'required')}<div id="recTimeAmbiguity" class="rec-wide"></div>${input('recDuration', tr('时长（分钟）', 'Duration (minutes)'), meeting?.durationMinutes || 30, 'number', 'min="15" max="180" step="5"')}${input('recInterviewer', tr('面试官', 'Interviewer'), meeting?.interviewerName || user?.name || '', 'text', 'maxlength="160" list="recInterviewers"')}<datalist id="recInterviewers">${(data?.interviewers || []).map(person => `<option>${h(person.name)}</option>`).join('')}</datalist><div id="recInterviewAddressField" ${mode === 'online' ? 'hidden' : ''}>${input('recInterviewAddress', tr('到店地址 *', 'In-person address *'), meeting?.address || data?.settings?.address || DEFAULT_ADDRESS, 'text', `maxlength="500" ${mode === 'in_person' ? 'required' : ''}`)}</div>${select('recInterviewStatus', tr('预约状态', 'Appointment status'), interviewStates, meeting?.status || 'scheduled')}${textarea('recInterviewNotes', tr('面试备注', 'Interview notes'), meeting?.notes)}</div>${controls}<label class="rec-check"><input type="checkbox" id="recCandidateConfirmed" ${['confirmed', 'arrived', 'completed'].includes(meeting?.status) ? 'checked' : ''}>${tr('我已收到候选人对日期、时间及面试方式的明确确认', 'I have the candidate’s explicit confirmation of this date, time and interview format')}</label><label class="rec-check"><input type="checkbox" id="recAutoReminders" ${meeting?.automaticReminders ? 'checked' : ''} ${data?.settings?.remindersEnabled === false ? 'disabled' : ''}>${tr('开启本次面试的自动短信提醒（24 小时 / 2 小时前）', 'Enable automatic SMS reminders for this interview (24 hours / 2 hours before)')}</label><p class="rec-note">${data?.settings?.remindersEnabled === false ? tr('本地环境已关闭自动发送。', 'Automatic sending is disabled in this environment.') : tr('自动提醒需要短信同意且预约已确认；取消或改期后按最新安排处理。', 'Automatic reminders require SMS consent and a confirmed appointment. Cancellation or rescheduling uses the latest appointment.')}</p></div>`;
    openRecruitingModal(meeting ? tr('查看 / 修改面试安排', 'Review / reschedule interview') : mode === 'online' ? tr('安排线上面试', 'Schedule online interview') : tr('安排到店面试（备用）', 'Schedule in-person (optional)'), html, async () => { await saveOpenInterview(true); });
    updateAmbiguity(meeting?.startsAt);
    updateInterviewMode();
  }

  function updateInterviewMode() {
    const online = value('recInterviewMode') === 'online';
    const address = el('recInterviewAddress'), field = el('recInterviewAddressField');
    if (field) field.hidden = online;
    if (address) address.required = !online;
    const controls = el('recOnlineControls'); if (controls) controls.hidden = !online;
  }

  function invalidateInterviewConfirmation() {
    if (!document.querySelector('[data-rec-dialog="interview"]')) return;
    if (el('recCandidateConfirmed')) el('recCandidateConfirmed').checked = false;
    if (['confirmed', 'arrived', 'completed'].includes(value('recInterviewStatus'))) el('recInterviewStatus').value = 'scheduled';
    if (el('recAutoReminders')) el('recAutoReminders').checked = false;
    if (el('recVideoInviteResult')) el('recVideoInviteResult').textContent = '';
    const notice = el('recInterviewSaveState');
    if (notice) { notice.className = 'rec-note'; notice.textContent = tr('时间或面试方式已修改。请重新取得候选人确认；如需链接，请保存后重新生成并发送。', 'Time or interview details changed. Obtain fresh candidate confirmation. Save and regenerate the link before sharing it.'); }
  }

  function interviewSubmission() {
    const dialog = document.querySelector('[data-rec-dialog="interview"]'); if (!dialog) return null;
    const person = findCandidate(dialog.dataset.recId); if (!person) return null;
    const interviewId = dialog.dataset.recInterviewId || '';
    const meeting = interviewId ? interviews().find(item => item.id === interviewId) : null;
    const valid = localToInstants(value('recInterviewDate'), value('recInterviewTime'));
    if (!valid.length) { dialogError(tr('该洛杉矶日期或时间无效（可能处于夏令时跳转空档）。请重新选择。', 'That Los Angeles date/time is invalid or falls in a daylight-saving gap. Choose another time.')); return null; }
    const startsAt = valid.length === 1 ? valid[0] : value('recTimeFold');
    if (!startsAt || !valid.includes(startsAt)) { dialogError(tr('请选择夏令时回拨时段中的具体时间。', 'Choose which repeated daylight-saving time you mean.')); return null; }
    const nextStatus = value('recInterviewStatus');
    if (['confirmed', 'arrived', 'completed'].includes(nextStatus) && !el('recCandidateConfirmed').checked) { dialogError(tr('请先确认候选人明确同意此预约；否则保留“拟定时间”。', 'Confirm the candidate agreed to this appointment, or leave it proposed.')); return null; }
    const mode = value('recInterviewMode');
    if (!['online', 'in_person'].includes(mode)) { dialogError(tr('请选择面试方式。', 'Choose an interview format.')); return null; }
    const durationMinutes = Number(value('recDuration'));
    if (!Number.isInteger(durationMinutes) || durationMinutes < 15 || durationMinutes > 180 || (mode === 'in_person' && !value('recInterviewAddress'))) { dialogError(tr('时长需为 15–180 分钟；到店面试还需填写地址。', 'Duration must be 15–180 minutes. In-person interviews also need an address.')); return null; }
    if (el('recAutoReminders').checked && (!person.smsConsent || person.smsOptedOut)) { dialogError(tr('自动短信提醒需要有效的短信同意，且候选人没有退订。', 'Automatic SMS requires valid consent and no opt-out.')); return null; }
    if (el('recAutoReminders').checked && nextStatus !== 'confirmed') { dialogError(tr('请将预约标记为“对方已确认”，再开启自动提醒。', 'Mark the appointment Candidate confirmed before enabling reminders.')); return null; }
    const interviewerName = value('recInterviewer');
    return { dialog, person, interviewId, body:{ candidateId:person.id, startsAt, durationMinutes, mode, timeZone:TZ, address:mode === 'online' ? '' : value('recInterviewAddress'), interviewerName, interviewerId:(data?.interviewers || []).find(item => item.name === interviewerName)?.id || (interviewerName === meeting?.interviewerName ? meeting?.interviewerId || '' : ''), status:nextStatus, notes:value('recInterviewNotes'), automaticReminders:el('recAutoReminders').checked } };
  }

  async function saveOpenInterview(closeAfter = false) {
    if (!checkIdentity() || !canEdit() || busy) return null;
    const submission = interviewSubmission(); if (!submission) return null;
    const { dialog, interviewId, body } = submission;
    const requestedIdentity = identity;
    busy = true; dialogError('');
    const saveButton = el('modalSave'); if (saveButton) saveButton.disabled = true;
    const controls = [...document.querySelectorAll('.rec-interview-control [data-rec-action]')]; controls.forEach(button => { button.disabled = true; });
    const fields = [...dialog.querySelectorAll('input, select, textarea')].map(field => [field, field.disabled]);
    fields.forEach(([field]) => { field.disabled = true; });
    const state = el('recInterviewSaveState'); if (state) state.textContent = tr('正在保存当前安排…', 'Saving the current schedule…');
    try {
      const path = `/api/recruiting/interviews${interviewId ? `/${encodeURIComponent(interviewId)}` : ''}`;
      const result = await api(path, { method:interviewId ? 'PATCH' : 'POST', body:JSON.stringify(body), timeoutMs:20000 });
      if (!checkIdentity() || identity !== requestedIdentity || !dialog.isConnected) return null;
      const saved = result.interview; if (!saved?.id) throw new Error(tr('预约已返回异常结果，请刷新后重试。', 'The saved appointment returned an invalid result. Refresh and retry.'));
      const index = interviews().findIndex(item => item.id === saved.id);
      if (index >= 0) interviews()[index] = saved; else interviews().unshift(saved);
      dialog.dataset.recInterviewId = saved.id;
      if (state) { state.textContent = tr('已保存最新安排。可直接继续生成链接、进入视频室或打开面试题库。', 'Latest schedule saved. Continue with the link, video room, or interview kit.'); state.className = 'rec-ok'; }
      if (closeAfter) { if (dialog.isConnected) closeModal(); await load(true); }
      return saved;
    } catch (err) { if (dialog.isConnected) dialogError(err.message); if (state) state.textContent = tr('保存失败，尚未执行下一步。', 'Save failed; the next action was not performed.'); return null; }
    finally { busy = false; if (saveButton && dialog.isConnected) saveButton.disabled = false; controls.forEach(button => { if (button.isConnected) button.disabled = false; }); fields.forEach(([field, disabled]) => { if (field.isConnected) field.disabled = disabled; }); }
  }

  async function saveAndOpenInterviewKit() {
    const saved = await saveOpenInterview(false); if (saved) openInterviewKit(saved.candidateId);
  }

  async function saveAndCreateVideoInvite() {
    if (value('recInterviewMode') !== 'online') { dialogError(tr('请先选择线上视频面试。', 'Choose online video interview first.')); return; }
    const saved = await saveOpenInterview(false); if (saved) await createVideoInvite(saved.id);
  }

  async function saveAndJoinVideoInterview() {
    if (value('recInterviewMode') !== 'online') { dialogError(tr('请先选择线上视频面试。', 'Choose online video interview first.')); return; }
    const saved = await saveOpenInterview(false);
    if (!saved) return;
    window.location.assign(`/recruiting-interview.html?interview=${encodeURIComponent(saved.id)}`);
  }

  async function createVideoInvite(interviewId) {
    if (!checkIdentity() || !canEdit() || !interviewId || busy || !el('recVideoInviteResult')) return;
    const box = el('recVideoInviteResult'), dialog = document.querySelector('[data-rec-dialog="interview"]'), requestedIdentity = identity;
    if (dialog?.dataset.recInterviewId !== interviewId || value('recInterviewMode') !== 'online') return;
    const scheduleKey = () => ['recInterviewMode', 'recInterviewDate', 'recInterviewTime', 'recTimeFold', 'recDuration'].map(value).join('|');
    const requestedSchedule = scheduleKey();
    busy = true; dialogError('');
    box.textContent = tr('正在生成新链接，请稍候；旧链接不可再从此处发送。', 'Creating a new link. Please wait; the previous link can no longer be sent from here.');
    try {
      const result = await api(`/api/recruiting/interviews/${encodeURIComponent(interviewId)}/video-invite`, { method:'POST', body:'{}', timeoutMs:20000 });
      if (!checkIdentity() || identity !== requestedIdentity || !box.isConnected || !dialog.isConnected || dialog.dataset.recInterviewId !== interviewId || scheduleKey() !== requestedSchedule) return;
      box.innerHTML = `<label>${tr('一次性候选人链接（仅显示一次）', 'One-time candidate link (shown once)')}<input id="recVideoInviteUrl" readonly value="${h(result.joinUrl)}"></label><div class="rec-actions">${action('compose-video-invite', interviewId, tr('用英文短信发送链接', 'Prepare link SMS'), true)}${action('compose-video-invite-email', interviewId, tr('用英文邮件发送链接', 'Prepare link email'))}${action('copy-video-invite', interviewId, tr('复制链接', 'Copy link'))}</div><p class="rec-note">${tr('失效时间：', 'Expires: ')}${h(when(result.expiresAt, true))}</p>`;
    } catch (err) { if (box.isConnected && dialog.isConnected) { box.textContent = tr('未取得新链接，请核实后重试。', 'No new link was received. Verify and retry.'); dialogError(err.message); } }
    finally { busy = false; }
  }

  function composeVideoInvite(interviewId, channel = 'sms') {
    const meeting = interviews().find(item => item.id === interviewId);
    const dialog = document.querySelector('[data-rec-dialog="interview"]');
    const url = value('recVideoInviteUrl');
    if (!checkIdentity() || !canEdit() || busy || !meeting || interviewMode(meeting) !== 'online' || !url || dialog?.dataset.recInterviewId !== interviewId) return;
    const person = findCandidate(meeting.candidateId); if (!person) return;
    if (channel === 'email') openEmailMessages(person.id, template(person, 'online-link', meeting, url, 'online', 'email'), 'QUAD FILM - Your Online Interview Link', 'online');
    else openMessages(person.id, template(person, 'online-link', meeting, url), 'online');
  }

  async function copyVideoInvite() {
    const url = value('recVideoInviteUrl'); if (!url) return;
    try { await navigator.clipboard.writeText(url); dialogError(tr('链接已复制。', 'Link copied.')); }
    catch { el('recVideoInviteUrl')?.select(); dialogError(tr('请按 Command+C 复制选中的链接。', 'Press Command+C to copy the selected link.')); }
  }

  function joinVideoInterview(interviewId) {
    window.location.assign(`/recruiting-interview.html?interview=${encodeURIComponent(interviewId)}`);
  }

  function updateAmbiguity(selected = '') {
    const box = el('recTimeAmbiguity'); if (!box) return;
    const instants = localToInstants(value('recInterviewDate'), value('recInterviewTime'));
    box.innerHTML = instants.length > 1 ? select('recTimeFold', tr('该时间出现两次，请选择', 'This time occurs twice; choose one'), [['', tr('请选择', 'Choose a time')], ...instants.map(instant => [instant, when(instant, true)])], selected) : '';
  }

  function template(person, kind, selectedMeeting = null, joinUrl = '', preferredMode = '', channel = 'sms') {
    const onlineInvite = kind === 'online-invitation' || kind === 'online-link';
    let meeting = selectedMeeting || nextInterview(person.id, onlineInvite ? 'online' : kind === 'invitation' ? 'in_person' : preferredMode);
    if (kind === 'online-invitation' && meeting && Date.parse(meeting.startsAt) <= Date.now()) meeting = null;
    const greeting = `Hi ${person.name}, this is QUAD FILM.`;
    const address = meeting?.address || data?.settings?.address || DEFAULT_ADDRESS;
    const time = meeting ? when(meeting.startsAt, true) : '';
    const optOut = channel === 'email' ? '\n\nIf you no longer wish to be contacted by email about this application, please let us know.\n\nQUAD FILM Recruiting Team' : ' Reply STOP to opt out.';
    if (kind === 'online-invitation') return `${greeting} Thank you for applying. We would like to invite you to an online video interview for the position you applied for. ${meeting ? `Would ${time} work for you? Please reply to confirm or suggest another time.` : 'Which dates and times would work for you? Please include your time zone.'} No trip to our shop is needed. We will send a private interview link separately once the time is agreed.${optOut}`;
    if (kind === 'online-link') return meeting && joinUrl ? `${greeting} ${['confirmed', 'arrived'].includes(meeting.status) ? 'Your online video interview is scheduled' : 'We would like to propose an online video interview'} for ${time}. Join using your private link: ${joinUrl} Please use a device with a camera and microphone. No trip to our shop is needed. Please reply to confirm or let us know if you need another time.${optOut}` : '';
    if (kind === 'invitation') return `${greeting} Thank you for applying. We would like to invite you to an in-person interview at ${address}. ${meeting ? `Would ${time} work for you?` : 'Which dates and times work for you?'} Please reply to confirm or suggest another time. Thank you!${optOut}`;
    if (!meeting) return '';
    const online = interviewMode(meeting) === 'online';
    const format = online ? 'online video interview' : 'in-person interview';
    const place = online ? ' Please use the private interview link sent separately; no trip to our shop is needed.' : ` The location is ${address}.`;
    if (kind === 'confirm') return `${greeting} Please confirm your availability for an ${format} on ${time}.${place} Reply YES to confirm or suggest another time. Thank you!${optOut}`;
    if (kind === 'reminder') return `${greeting} A reminder about your ${format} on ${time}.${place} Please let us know if your availability has changed.${optOut}`;
    return `${greeting} We were expecting you for your ${format} on ${time}. ${online ? 'Are you having trouble joining? Please let us know if you need help with the link or would like to reschedule.' : 'Are you still on your way? Please let us know your estimated arrival time, or if you need to reschedule.'} Thank you.${optOut}`;
  }

  function threadHtml(person) {
    const list = orderedMessages(person);
    return list.length ? list.map(message => `<div class="rec-bubble ${message.direction === 'outbound' ? 'outbound' : ''}">${bilingualBlock(person.id, message.direction === 'outbound' ? tr('我们发送的短信', 'Our SMS') : tr('候选人回复', 'Candidate reply'), message.text)}<small>${h(when(message.timestamp || message.createdAt))} · ${h(message.direction === 'outbound' ? tr('我们', 'Us') : person.name)} · ${h(messageStatus(message.status))}${message.errorCode ? ` · ${h(message.errorCode)}` : ''}</small></div>`).join('') : `<p class="rec-note">${tr('暂无短信记录。选择模板，检查内容后再发送。', 'No SMS yet. Choose a template, review the text, then send.')}</p>`;
  }

  function messageStatus(value) {
    const labels = {
      pending: ['提交中', 'Submitting'], accepted: ['已受理', 'Accepted'], queued: ['排队中', 'Queued'],
      sending: ['发送中', 'Sending'], sent: ['已发送，未确认送达', 'Sent, delivery unconfirmed'],
      delivered: ['已送达', 'Delivered'], read: ['已读', 'Read'], failed: ['发送失败', 'Sending failed'],
      undelivered: ['未送达', 'Not delivered'], send_unknown: ['发送结果待核实', 'Sending result unconfirmed'],
      received: ['已收到', 'Received'], receiving: ['接收中', 'Receiving'], canceled: ['已取消', 'Canceled'],
      cancelled: ['已取消', 'Canceled'], scheduled: ['待定时发送', 'Scheduled to send']
    };
    const pair = labels[value];
    return pair ? tr(pair[0], pair[1]) : value || '';
  }

  function emailContactBlockers(person) {
    const reasons = [];
    if (!validEmail(person?.email)) reasons.push(tr('尚无有效邮箱，请先在档案中核实；不需要填写手机号。', 'No valid email address. Verify it in the profile; a phone number is not required.'));
    if (person?.emailOptedOut) reasons.push(tr('已记录停止邮件联系，系统直发和邮箱草稿入口均已停止。', 'Email contact is stopped. Both direct sending and the email-app draft are blocked.'));
    if (person?.doNotContact) reasons.push(tr('已记录禁止联系，不能发送邮件或打开邀约草稿。', 'Do not contact is recorded. Sending email and opening an invitation draft are blocked.'));
    if (validEmail(person?.email) && candidates().filter(candidate => emailKey(candidate.email) === emailKey(person.email)).length !== 1) reasons.push(tr('此邮箱关联多个或未知档案，请先核实收件人，不能发送邀约。', 'This email is linked to multiple or unknown profiles. Verify the recipient before inviting.'));
    return reasons;
  }

  function emailThreadHtml(person) {
    const list = [...(person?.emailMessages || [])].sort((a, b) => Date.parse(a.timestamp || a.createdAt) - Date.parse(b.timestamp || b.createdAt));
    return list.length ? list.map(message => `<article class="rec-email-record"><strong>${h(message.subject || tr('无主题', 'No subject'))}</strong><p class="rec-note">${h(message.to || person.email || '')} · ${h(when(message.timestamp || message.createdAt))} · ${h(messageStatus(message.status))}${message.status === 'accepted' ? ` · ${tr('邮件服务已受理，不代表已送达或对方已确认', 'Accepted by the mail service, not proof of delivery or interview confirmation')}` : ''}</p>${bilingualBlock(person.id, tr('邮件正文', 'Email body'), message.text)}</article>`).join('') : `<p class="rec-note">${tr('暂无系统邮件发送记录。外部邮箱草稿和已发送邮件不会自动导入。', 'No system email history. External email drafts and sent mail are not imported automatically.')}</p>`;
  }

  function emailSenderKey() { return JSON.stringify([data?.email?.from || '', data?.email?.replyTo || '']); }

  function emailSetupNotice() {
    const configuration = data?.email?.configuration;
    const missing = configuration ? [['providerConfigured',tr('邮件服务','email service')],['senderConfigured',tr('发件地址','sender address')],['replyToConfigured',tr('回复邮箱','reply mailbox')]].filter(([key]) => configuration[key] === false).map(([, title]) => title) : [];
    return tr('系统邮件直发尚未配置。', 'Direct email is not configured.') + (missing.length ? tr(` 缺少：${missing.join('、')}。`, ` Missing: ${missing.join(', ')}.`) : '');
  }

  function openEmailMessages(id, initialDraft = '', initialSubject = '', preferredMode = '') {
    if (!checkIdentity()) return;
    const person = findCandidate(id); if (!person) return;
    const relay = /@(?:[^@.]+\.)?indeedemail\.com$/i.test(person.email || '');
    const draft = initialDraft || template(person, 'online-invitation', null, '', 'online', 'email');
    const html = `<div class="rec-dialog rec-email-dialog" data-rec-dialog="email-messages" data-rec-id="${h(id)}"><header class="rec-person-summary"><div><strong>${h(person.name)}</strong><p>${h(person.email || tr('尚无邮箱', 'No email address'))}</p>${relay ? `<span class="rec-note">${tr('Indeed 中转邮箱，不是候选人的私人邮箱；送达取决于平台转发。', 'Indeed relay address, not a personal mailbox; delivery depends on the platform forwarding it.')}</span>` : ''}</div><div class="rec-actions">${action('refresh-email-messages', id, tr('刷新发送记录', 'Refresh sent history'))}${action('profile', id, tr('返回档案', 'Back to profile'))}</div></header><p id="recEmailSender" class="rec-note"></p><p class="rec-note">${tr('本页尚未自动同步邮件回复，请到配置的回信邮箱查看。邮件提交不代表对方确认面试；需收到明确回复后再确认预约。', 'Replies are not synced here automatically. Check the configured reply mailbox. Submitting an email does not confirm an interview; wait for an explicit reply.')}</p><div id="recDialogError" class="rec-alert" role="alert"></div><details class="rec-email-history"><summary id="recEmailHistorySummary">${tr('系统邮件记录', 'System email history')} · ${(person.emailMessages || []).length}</summary><div id="recEmailThreads">${emailThreadHtml(person)}</div></details>${canEdit() ? `<div class="rec-templates">${[['online-invitation','线上邀约','Online invitation'],['confirm','确认时间','Confirm time'],['reminder','面试提醒','Reminder'],['late','未加入跟进','Joining check']].map(([kind, zh, en]) => `<button type="button" data-rec-action="email-template" data-rec-id="${kind}">${tr(zh, en)}</button>`).join('')}</div><div class="rec-email-compose-grid"><section class="rec-compose-step">${input('recEmailSubjectDraft', tr('① 邮件主题（中文或英文）', '① Subject draft (Chinese or English)'), initialSubject || 'QUAD FILM - Online Interview Invitation', 'text', 'maxlength="200"')}${textarea('recEmailDraft', tr('邮件正文（中文或英文）', 'Message draft (Chinese or English)'), draft, 10000)}<div class="rec-actions">${action('preview-email', id, tr('生成完整英文预览', 'Generate full English preview'))}</div></section><section class="rec-compose-step">${input('recEmailSubjectPreview', tr('② 核对英文主题', '② Review English subject'), '', 'text', 'readonly')}${textarea('recEmailBodyPreview', tr('核对英文正文（实际发送内容）', 'Review English body (actual message)'), '', 10000)}<p id="recEmailPreviewState" class="rec-note" role="status">${tr('先生成预览；主题与正文都完整生成后才能发送。', 'Generate a preview first. Both subject and body must be complete before sending.')}</p></section></div><div class="rec-recipient">${tr('收件人', 'Recipient')}: <strong>${h(person.name)}</strong> · ${h(person.email || '—')}<span class="rec-muted">${tr('只发送上方核对后的英文主题和正文。AI 翻译、打开草稿、保存预约均不会发送邮件。', 'Only the reviewed English subject and body are sent. Translation, opening a draft and saving an appointment do not send email.')}</span></div><div class="rec-actions"><button id="recSendEmail" class="btn primary" type="button" data-rec-action="send-email" data-rec-id="${h(id)}" disabled>${tr('③ 确认发送英文邮件', '③ Send reviewed English email')}</button><button id="recOpenEmailApp" class="btn" type="button" data-rec-action="open-email-app" data-rec-id="${h(id)}" disabled>${tr('在邮箱中打开英文邀请草稿', 'Open reviewed English draft in email app')}</button><span id="recEmailCount" class="rec-note"></span></div><p id="recEmailSendState" class="rec-note" role="status" aria-live="polite"></p>` : ''}</div>`;
    openRecruitingModal(tr('邮件邀约与发送记录', 'Email invitations & sent history'), html, null);
    el('modalSave').hidden = true;
    if (el('recEmailBodyPreview')) el('recEmailBodyPreview').readOnly = true;
    emailComposeContext = { id, identity, dialog:document.querySelector('[data-rec-dialog="email-messages"]'), recipientEmail:person.email || '', senderKey:emailSenderKey(), interviewMode:preferredMode || 'online', version:0, pending:false, ready:false, sourceSubject:'', sourceText:'', previewSubject:'', previewText:'', requestId:'', requestPayload:'' };
    updateEmailComposeControls();
  }

  function activeEmailComposer(context = emailComposeContext) {
    return Boolean(user && token && hasPerm('recruitingView') && context && context === emailComposeContext && context.dialog?.isConnected && el('modal')?.classList.contains('open') && context.identity === identity && context.identity === `${user.id}:${token}` && context.dialog.dataset.recId === context.id);
  }

  function emailPreviewReady(context) {
    return Boolean(context?.ready && context.sourceSubject === value('recEmailSubjectDraft') && context.sourceText === value('recEmailDraft') && context.previewSubject === value('recEmailSubjectPreview') && context.previewText === value('recEmailBodyPreview') && context.previewSubject && context.previewText && context.previewSubject.length <= 200 && context.previewText.length <= 10000 && !/[\r\n]/.test(context.previewSubject) && !hasHan(context.previewSubject + context.previewText));
  }

  function emailComposeBlockers(context, direct = true) {
    const person = findCandidate(context?.id), reasons = emailContactBlockers(person);
    if (!canEdit()) reasons.push(tr('需要招聘编辑权限。', 'Recruiting edit permission is required.'));
    if (emailKey(person?.email) !== emailKey(context?.recipientEmail)) reasons.push(tr('收件邮箱已改变，请重新打开并核对。', 'Recipient email changed. Reopen and review it.'));
    if (direct && !data?.email?.configured) reasons.push(emailSetupNotice() + tr(' 可在生成并核对英文预览后使用邮箱草稿入口。', ' After reviewing an English preview, use the email-app draft instead.'));
    if (direct && context?.senderKey !== emailSenderKey()) reasons.push(tr('发件配置已改变，请重新打开并核对。', 'Sender configuration changed. Reopen and review it.'));
    if (busy) reasons.push(tr('正在提交，请勿重复操作。', 'Submitting; do not repeat the action.'));
    else if (context?.pending) reasons.push(tr('正在生成完整英文预览，请稍候。', 'Generating the full English preview. Please wait.'));
    else if (!emailPreviewReady(context)) reasons.push(tr('请先生成当前主题与正文的完整英文预览。', 'Generate the current subject and body as a complete English preview first.'));
    return reasons;
  }

  function updateEmailComposeControls() {
    const context = emailComposeContext; if (!activeEmailComposer(context)) return;
    const sender = data?.email;
    if (el('recEmailSender')) el('recEmailSender').textContent = sender?.configured ? `${tr('系统发件：', 'System sender: ')}${sender.from || '—'} · ${tr('回信邮箱：', 'Reply mailbox: ')}${sender.replyTo || sender.from || '—'}` : emailSetupNotice() + tr(' 备用入口会打开本机默认邮箱，实际发件账号请在邮箱中核对。', ' The fallback opens this computer’s email app; check the actual sender account there.');
    const reasons = emailComposeBlockers(context), fallbackReasons = emailComposeBlockers(context, false);
    if (el('recSendEmail')) { el('recSendEmail').disabled = reasons.length > 0; el('recSendEmail').className = sender?.configured ? 'btn primary' : 'btn'; }
    if (el('recOpenEmailApp')) { el('recOpenEmailApp').disabled = fallbackReasons.length > 0; el('recOpenEmailApp').className = sender?.configured ? 'btn' : 'btn primary'; }
    const previewButton = context.dialog.querySelector('[data-rec-action="preview-email"]');
    if (previewButton) previewButton.disabled = busy || context.pending || !canEdit() || !value('recEmailSubjectDraft') || !value('recEmailDraft');
    if (el('recEmailSendState')) { el('recEmailSendState').textContent = reasons.length ? reasons.join(' ') : tr('请核对收件人、英文主题、正文与面试时间／链接，再点击确认发送。', 'Review the recipient, English subject and body, and interview time/link, then click Send.'); el('recEmailSendState').className = reasons.length ? 'rec-banner' : 'rec-note'; }
    if (el('recEmailCount')) el('recEmailCount').textContent = tr(`主题 ${value('recEmailSubjectPreview').length}/200 · 正文 ${value('recEmailBodyPreview').length}/10000 字符`, `Subject ${value('recEmailSubjectPreview').length}/200 · Body ${value('recEmailBodyPreview').length}/10000 characters`);
  }

  function invalidateEmailPreview() {
    if (!activeEmailComposer()) return;
    Object.assign(emailComposeContext, { version:emailComposeContext.version + 1, ready:false, sourceSubject:'', sourceText:'', previewSubject:'', previewText:'' });
    if (el('recEmailSubjectPreview')) el('recEmailSubjectPreview').value = '';
    if (el('recEmailBodyPreview')) el('recEmailBodyPreview').value = '';
    if (el('recEmailPreviewState')) el('recEmailPreviewState').textContent = tr('草稿已改变，请重新生成完整英文预览。', 'Draft changed. Generate a new full English preview.');
    updateEmailComposeControls();
  }

  async function makeEmailPreview() {
    const context = emailComposeContext;
    if (!checkIdentity() || !canEdit() || !activeEmailComposer(context) || context.pending || busy) return;
    const subject = value('recEmailSubjectDraft'), text = value('recEmailDraft');
    if (!subject || !text || subject.length > 200 || text.length > 10000 || /[\r\n]/.test(subject)) { dialogError(tr('主题需为 1–200 字符且不能换行，正文需为 1–10000 字符。', 'Use a one-line subject of 1–200 characters and a body of 1–10,000 characters.')); return; }
    invalidateEmailPreview(); const version = context.version;
    const active = () => activeEmailComposer(context) && canEdit() && context.version === version && value('recEmailSubjectDraft') === subject && value('recEmailDraft') === text;
    context.pending = true; updateEmailComposeControls(); dialogError('');
    el('recEmailPreviewState').textContent = tr('正在生成完整英文主题及正文；不会发送邮件…', 'Preparing the complete English subject and body. No email will be sent…');
    try {
      const previewSubject = hasHan(subject) ? await requestTranslation(context.id, subject, 'en', active) : subject;
      if (!active()) return;
      const previewText = hasHan(text) ? await requestTranslation(context.id, text, 'en', active) : text;
      if (!active()) return;
      if (!previewSubject.trim() || !previewText.trim() || previewSubject.length > 200 || previewText.length > 10000 || /[\r\n]/.test(previewSubject) || hasHan(previewSubject + previewText)) throw new Error(tr('未得到完整有效的英文邮件，不能发送；请检查内容和长度后重试。', 'The English email is incomplete or invalid. Check content and length, then retry.'));
      Object.assign(context, { ready:true, sourceSubject:subject, sourceText:text, previewSubject:previewSubject.trim(), previewText:previewText.trim() });
      el('recEmailSubjectPreview').value = context.previewSubject; el('recEmailBodyPreview').value = context.previewText;
      el('recEmailPreviewState').textContent = tr('完整预览已生成，尚未发送。请人工确认内容为英文并核对收件人、时间和链接。', 'Full preview ready, not sent. Confirm the wording is English and review the recipient, time and link.');
    } catch (err) { if (active()) { dialogError(err.message); el('recEmailPreviewState').textContent = tr('未生成完整预览，不能发送；原草稿已保留。', 'No complete preview. Sending is blocked; the draft is preserved.'); } }
    finally { if (activeEmailComposer(context)) { context.pending = false; updateEmailComposeControls(); } }
  }

  async function sendEmail(id) {
    if (!checkIdentity() || !canEdit() || busy) return;
    const context = emailComposeContext;
    if (!activeEmailComposer(context) || context.id !== id || context.pending) return;
    const reasons = emailComposeBlockers(context);
    if (reasons.length) { updateEmailComposeControls(); dialogError(reasons.join(' ')); return; }
    const subject = value('recEmailSubjectPreview'), text = value('recEmailBodyPreview');
    const payloadKey = JSON.stringify([emailKey(context.recipientEmail), subject, text]);
    if (!context.requestId || context.requestPayload !== payloadKey) { context.requestId = window.crypto.randomUUID(); context.requestPayload = payloadKey; }
    const sentVersion = context.version;
    busy = true; updateEmailComposeControls(); dialogError('');
    try {
      const result = await api(`/api/recruiting/candidates/${encodeURIComponent(id)}/email-messages`, { method:'POST', body:JSON.stringify({ subject, text, expectedEmail:context.recipientEmail, clientMessageId:context.requestId }), timeoutMs:30000 });
      if (!checkIdentity() || identity !== context.identity) return;
      if (activeEmailComposer(context)) {
        const status = result.message?.status, failed = ['failed','undelivered','bounced','rejected','canceled','cancelled'].includes(status), uncertain = !failed && !['accepted','sent','delivered'].includes(status);
        if (!failed && !uncertain && context.version === sentVersion && emailPreviewReady(context)) {
          el('recEmailDraft').value = ''; invalidateEmailPreview(); context.requestId = ''; context.requestPayload = '';
          el('recEmailPreviewState').textContent = tr('邮件已提交。新邮件需重新生成预览；送达和候选人确认尚未核实。', 'Email submitted. Generate a new preview for a new message. Delivery and candidate confirmation are not verified.');
        }
        dialogError(uncertain ? tr('发送结果待核实，草稿已保留。请刷新记录；重复提交同一内容不会重复发送。', 'Sending is unconfirmed. Draft preserved. Refresh history; retrying the same content will not send it twice.') : failed ? tr('邮件发送失败，草稿已保留，请查看记录后处理。', 'Email sending failed. Draft preserved; review the history.') : tr('邮件服务已受理或提交发送，不代表送达、已读或对方确认。请到回信邮箱查看回复。', 'The mail service accepted or submitted the message. This does not prove delivery, reading or interview confirmation. Check the reply mailbox.'), !failed && !uncertain);
      }
      await load(true);
    } catch (err) { if (activeEmailComposer(context)) dialogError(`${err.message} ${tr('草稿已保留，请先刷新发送记录核实。', 'Draft preserved. Refresh sent history to verify first.')}`); }
    finally { busy = false; updateEmailComposeControls(); }
  }

  async function openReviewedEmailApp(id) {
    if (!checkIdentity() || !canEdit() || busy) return;
    const context = emailComposeContext;
    if (!activeEmailComposer(context) || context.id !== id || context.pending) return;
    const reasons = emailComposeBlockers(context, false);
    if (reasons.length) { updateEmailComposeControls(); dialogError(reasons.join(' ')); return; }
    const version = context.version;
    busy = true; updateEmailComposeControls(); dialogError('');
    try {
      const refreshed = await load(true);
      if (!activeEmailComposer(context) || context.version !== version) return;
      if (!refreshed || error) throw new Error(tr('无法核实最新联系方式和停止联系记录，未打开邮箱。请刷新后重试。', 'Could not verify the latest contact details and opt-out records. The email app was not opened. Refresh and retry.'));
      // Unlike direct sending, mailto has no backend send guard; re-read the
      // authorized snapshot and fail closed before handing off a reviewed draft.
      busy = false;
      const latestReasons = emailComposeBlockers(context, false);
      if (latestReasons.length) { dialogError(latestReasons.join(' ')); return; }
      const url = `mailto:${encodeURIComponent(context.recipientEmail.trim())}?subject=${encodeURIComponent(context.previewSubject)}&body=${encodeURIComponent(context.previewText)}`;
      window.location.assign(url);
      dialogError(tr('已请求在邮箱中打开英文草稿，请核对实际发件账号和完整正文后，在邮箱中点击发送。邮件客户端可能限制长草稿。系统没有发送、记录为已发或确认预约。', 'Requested opening an English draft in your email app. Check the actual sender and complete body, then click Send there. Email apps may limit long drafts. The system has not sent or recorded an email, or confirmed an appointment.'), true);
    } catch (err) { if (activeEmailComposer(context)) dialogError(err.message); }
    finally { busy = false; updateEmailComposeControls(); }
  }

  function updateOpenEmailThread() {
    if (!activeEmailComposer()) return;
    const person = findCandidate(emailComposeContext.id), thread = el('recEmailThreads');
    if (!person || !thread) return;
    if (el('recEmailHistorySummary')) el('recEmailHistorySummary').textContent = `${tr('系统邮件记录', 'System email history')} · ${(person.emailMessages || []).length}`;
    const html = emailThreadHtml(person); if (thread.dataset.rendered !== html) { thread.innerHTML = html; thread.dataset.rendered = html; }
    updateEmailComposeControls();
  }

  async function refreshEmailMessages(id) {
    const context = emailComposeContext;
    if (!activeEmailComposer(context) || context.id !== id || busy) return;
    await load(true);
    if (activeEmailComposer(context) && error) dialogError(error);
  }

  function sharedPhoneTestActive(person) {
    const saved = person?.smsSharedPhoneTest;
    return person?.smsSharedPhoneTestActive === true && saved?.enabled === true && saved.candidateId === person.id
      && phoneKey(saved.phoneKey) === phoneKey(person.phone) && Date.parse(saved.expiresAt) > Date.now();
  }

  function sharedPhoneTestHtml(person) {
    const saved = person?.smsSharedPhoneTest, active = sharedPhoneTestActive(person);
    if (!person?.smsCustomerPhoneConflict && !saved) return '';
    const heading = active ? tr('自有号码测试已开启 · 仅招聘收件', 'Own-number test active · Recruiting-only replies')
      : person.smsCustomerPhoneConflict ? tr('此号码也关联客户档案，已启用同号保护', 'This number is also linked to a customer; shared-number protection applies')
        : tr('自有号码测试记录', 'Own-number test record');
    const savedStatus = active ? `${tr('有效至', 'Expires')} ${recordedWhen(saved.expiresAt)} · ${tr('洛杉矶时间', 'Los Angeles time')}`
      : saved ? tr('测试未生效、已关闭或已到期；不会放宽发送保护。', 'The test is inactive, revoked or expired; sending safeguards remain in place.') : '';
    const controls = canManageSmsTest() ? `${!active && person.smsCustomerPhoneConflict ? action('enable-shared-phone-test', person.id, tr('开启本人号码测试', 'Enable own-number test')) : ''}${saved?.enabled ? action('revoke-shared-phone-test', person.id, tr('关闭测试', 'Revoke test')) : ''}` : '';
    return `<section class="rec-compose-step"><strong>${h(heading)}</strong><p class="rec-note">${h(person.name)} · ${h(person.phone || '—')}</p>${savedStatus ? `<p class="rec-note" role="status">${h(savedStatus)}</p>` : ''}<p class="rec-note">${tr('仅老板可批准本人自有号码测试。有效期内，仅新的回复进入本应聘者的招聘短信记录，不进入客户交流；既有客户历史和旧短信、待核对短信不会迁移。', 'Only the owner can approve testing with their own number. While active, only new replies go to this candidate’s recruiting messages, not customer communication. Existing customer history, old messages and quarantined messages are not moved.')}</p><p class="rec-note">${tr('这不会自动发送短信，也不会替代真实短信同意。退订、权限、收件人和英文预览校验仍然有效。', 'This never sends SMS automatically or substitutes for actual SMS consent. Opt-out, permissions, recipient and English-preview checks still apply.')}</p>${controls ? `<div class="rec-actions">${controls}</div>` : ''}</section>`;
  }

  function updateSharedPhoneTestNotice(person) {
    const box = el('recSharedPhoneTest'); if (!box) return;
    const html = sharedPhoneTestHtml(person);
    if (box.dataset.rendered !== html) { box.innerHTML = html; box.dataset.rendered = html; }
    box.hidden = !html;
    box.querySelectorAll('button').forEach(button => { button.disabled = busy || Boolean(composeContext?.pending)
      || (button.dataset.recAction === 'enable-shared-phone-test' && Boolean(person?.smsCustomerOptedOut)); });
  }

  function openSharedPhoneTest(id, enabled) {
    if (!checkIdentity() || !canManageSmsTest() || busy || !activeComposer() || composeContext.id !== id || composeContext.pending) return;
    const person = findCandidate(id), previous = composeContext;
    if (!person || phoneKey(person.phone) !== phoneKey(previous.recipientPhone)) { dialogError(tr('手机号已变更，请重新打开短信窗口核对。', 'The phone changed. Reopen Messages and verify the number.')); return; }
    if (enabled && person.smsCustomerOptedOut) { dialogError(tr('同号客户资料存在退订记录，测试开关不能解除退订。', 'The customer record for this number has an opt-out. The test switch cannot override it.')); return; }
    if (enabled ? !person.smsCustomerPhoneConflict || sharedPhoneTestActive(person) : !person.smsSharedPhoneTest?.enabled) return;
    const hours = Number(data?.settings?.smsSharedPhoneTestHours) || 24;
    const reason = enabled ? tr('本人自有号码，用于招聘短信收发测试。', 'This is my own number, used to test recruiting SMS sending and replies.') : tr('结束本人自有号码的招聘短信测试。', 'End the recruiting SMS test with my own number.');
    const snapshot = { ...previous, draft:value('recSmsDraft'), preview:value('recSmsBody') };
    const html = `<div class="rec-dialog" data-rec-dialog="shared-phone-test" data-rec-id="${h(id)}"><div class="rec-person-summary"><div><strong>${h(person.name)}</strong><p>${h(person.phone || '—')}</p></div></div><p class="rec-banner">${enabled ? tr(`确认此号码为你本人所有，仅为这位应聘者开启 ${hours} 小时测试。不得用于绕过真实候选人的同意或同号保护。`, `Confirm that you own this number. Enable a ${hours}-hour test for this candidate only, not a bypass for real candidates’ consent or shared-number safeguards.`) : tr('确认关闭此候选人及号码的测试例外，同号发送保护随即恢复。', 'Revoke this candidate/number test exception and restore shared-number sending protection.')}</p><p class="rec-note">${tr('有效期内，仅新回复写入这位应聘者的招聘短信，不写入客户交流。既有客户历史、旧短信和待核对短信均不迁移。', 'During the test, only new replies are written to this candidate’s recruiting messages, not customer communication. Existing customer history, old messages and quarantined messages are not moved.')}</p><p class="rec-note">${tr('此操作不会发送短信。仍需真实短信同意及来源、未退订，并生成和核对英文预览后另行点击发送。', 'This operation sends no SMS. Actual SMS consent and its source, no opt-out, and a reviewed English preview are still required before separately clicking Send.')}</p>${textarea('recSmsTestReason', tr('测试原因 / 关闭原因（必填）', 'Test / revocation reason (required)'), reason, 500)}<div id="recDialogError" class="rec-alert" role="alert"></div><div class="rec-actions">${action('cancel-shared-phone-test', id, tr('取消并返回短信', 'Cancel and return to messages'))}</div></div>`;
    openRecruitingModal(enabled ? tr('确认开启自有号码测试', 'Confirm own-number test') : tr('确认关闭测试', 'Confirm test revocation'), html, saveSharedPhoneTest);
    sharedPhoneTestContext = { id, enabled, identity, expectedPhone:person.phone, snapshot, dialog:document.querySelector('[data-rec-dialog="shared-phone-test"]') };
    el('modalSave').textContent = enabled ? tr('确认开启测试（不发短信）', 'Enable test (no SMS sent)') : tr('确认关闭测试', 'Revoke test');
  }

  function activeSharedPhoneTest(context = sharedPhoneTestContext) {
    return Boolean(context && context === sharedPhoneTestContext && user && token && canManageSmsTest()
      && context.identity === identity && context.identity === `${user.id}:${token}` && context.dialog?.isConnected
      && el('modal')?.classList.contains('open') && context.dialog.dataset.recId === context.id);
  }

  function returnFromSharedPhoneTest(context = sharedPhoneTestContext) {
    if (!activeSharedPhoneTest(context)) return;
    sharedPhoneTestContext = null;
    const person = findCandidate(context.id); if (!person) { closeModal(); return; }
    const previous = context.snapshot;
    openMessages(context.id, previous.draft, previous.interviewMode);
    if (!activeComposer() || phoneKey(person.phone) !== phoneKey(previous.recipientPhone)) return;
    // Preserve a prior request ID so an uncertain SMS cannot become a new send after this settings dialog.
    Object.assign(composeContext, { requestId:previous.requestId, requestText:previous.requestText, version:previous.version });
    if (previous.ready && previous.sourceText === previous.draft && previous.previewText === previous.preview && previous.preview && !hasHan(previous.preview) && previous.preview.length <= 1600) {
      Object.assign(composeContext, { ready:true, sourceText:previous.sourceText, previewText:previous.previewText });
      el('recSmsBody').value = previous.preview;
      el('recPreviewState').textContent = tr('原英文预览已保留，尚未因本次设置操作发送；请核对后另行点击发送。', 'Your English preview was preserved. This settings action sent no SMS; review before separately clicking Send.');
    }
    updateComposeControls();
  }

  async function saveSharedPhoneTest() {
    const context = sharedPhoneTestContext;
    if (!checkIdentity() || !activeSharedPhoneTest(context) || busy) return;
    const person = findCandidate(context.id), reason = value('recSmsTestReason');
    if (!person || phoneKey(person.phone) !== phoneKey(context.expectedPhone)) { dialogError(tr('手机号已改变，未保存。请返回短信窗口并重新核对。', 'The phone changed; nothing was saved. Return to Messages and verify it.')); return; }
    if (!reason || reason.length > 500) { dialogError(tr('请填写 1–500 字符的真实测试原因。', 'Enter an accurate reason of 1–500 characters.')); return; }
    if (context.enabled && person.smsCustomerOptedOut) { dialogError(tr('同号客户资料存在退订记录，测试开关不能解除退订。', 'The customer record for this number has an opt-out. The test switch cannot override it.')); return; }
    if (context.enabled && (person.smsOptedOut || !person.smsConsent || !String(person.smsConsentNote || '').trim())) { dialogError(tr('必须先有实际取得的短信同意及来源，且不能已退订。此测试不会代填或绕过同意。', 'Actual SMS consent and its source are required, with no opt-out. This test does not create or bypass consent.')); return; }
    busy = true; dialogError('');
    const controls = [el('modalSave'), ...context.dialog.querySelectorAll('button, textarea')].filter(Boolean);
    const disabled = controls.map(control => control.disabled); controls.forEach(control => { control.disabled = true; });
    try {
      const result = await api(`/api/recruiting/candidates/${encodeURIComponent(context.id)}/test-sms`, { method:'POST', body:JSON.stringify({ enabled:context.enabled, expectedPhone:context.expectedPhone, reason }), timeoutMs:20000 });
      if (!checkIdentity() || identity !== context.identity) return;
      if (!result.candidate || result.candidate.id !== context.id) throw new Error(tr('未收到匹配的保存结果，请刷新核实。', 'No matching saved result was returned. Refresh to verify.'));
      const index = candidates().findIndex(item => item.id === context.id);
      if (index >= 0) data.candidates[index] = result.candidate;
      if (activeSharedPhoneTest(context)) {
        returnFromSharedPhoneTest(context);
        dialogError(context.enabled ? tr('测试设置已保存，没有发送短信。请核对有效期及英文预览后再决定发送。', 'Test settings saved; no SMS was sent. Check the expiry and English preview before deciding to send.') : tr('测试已关闭，没有发送短信。', 'Test revoked; no SMS was sent.'), true);
      }
      repaint();
    } catch (err) { if (activeSharedPhoneTest(context)) dialogError(`${err.message} ${tr('请刷新核实测试状态；此操作不会发送短信。', 'Refresh to verify test status. This operation does not send SMS.')}`); }
    finally {
      busy = false;
      if (activeSharedPhoneTest(context)) controls.forEach((control, index) => { control.disabled = disabled[index]; });
      updateComposeControls();
    }
  }

  function smsContactBlockers(person) {
    const reasons = [];
    if (!person?.phone?.trim()) reasons.push(tr('未填写手机号，请先在档案中补充；只有邮箱不能发送短信。', 'No phone number. Add it to the profile; an email address cannot receive SMS.'));
    else if (!/^[+()\d\s.-]+$/.test(person.phone) || !/^1\d{10}$/.test(phoneKey(person.phone))) reasons.push(tr('手机号格式无效，请在档案中核实美国手机号。', 'Invalid phone number. Verify the US phone number in the profile.'));
    if (person?.smsOptedOut) reasons.push(tr('候选人已退订短信，请改用其他已授权方式联系。', 'Candidate opted out of SMS. Use another authorized contact method.'));
    else if (!person?.smsConsent || !String(person.smsConsentNote || '').trim()) reasons.push(tr('尚无完整的短信同意记录，请先在档案中记录实际取得的同意及来源。', 'SMS consent is incomplete. Record the consent actually obtained and its source in the profile.'));
    if (person?.smsCustomerOptedOut) reasons.push(tr('同号客户资料存在退订记录，测试开关不能解除退订。', 'The customer record for this number has an opt-out. The test switch cannot override it.'));
    if (person?.smsCustomerPhoneConflict && !sharedPhoneTestActive(person)) reasons.push(tr('该号码也关联客户档案，招聘短信已拦截；仅老板可为本人自有号码批准限时测试。', 'This number is also linked to a customer. Recruiting SMS is blocked; only the owner may approve a time-limited test with their own number.'));
    if (!data?.sms?.configured) reasons.push(tr('当前环境短信通道尚未启用。', 'SMS is not enabled in this environment.'));
    return reasons;
  }

  function openMessages(id, initialDraft = '', preferredMode = '') {
    if (!checkIdentity()) return;
    const person = findCandidate(id); if (!person) return;
    const blocker = smsContactBlockers(person).join(' ');
    const templateMeeting = nextInterview(id, preferredMode);
    const html = `<div class="rec-dialog" data-rec-dialog="messages" data-rec-id="${h(id)}"><div class="rec-person-summary"><div><strong>${h(person.name)}</strong><p>${h(person.phone || tr('没有手机号', 'No phone number'))}</p></div><div class="rec-actions">${action('refresh-messages', id, tr('刷新回复', 'Refresh replies'))}${action('profile', id, tr('查看档案', 'Profile'))}</div></div><div id="recSharedPhoneTest"></div><div id="recThreads" class="rec-threads">${threadHtml(person)}</div><div id="recDialogError" class="rec-alert" role="alert"></div>${canEdit() ? `${blocker ? `<p class="rec-banner">${h(blocker)}</p>` : ''}<p class="rec-note">${tr('时间类模板依据：', 'Time-based templates use: ')}${templateMeeting ? `${h(interviewPlace(templateMeeting))} · ${h(when(templateMeeting.startsAt))}` : tr('尚未保存本次面试时间；请先询问意愿，再安排预约。', 'No appointment saved for this format. Ask about availability before scheduling.')}</p><div class="rec-templates">${[['online-invitation', '线上面试邀请', 'Online invitation'], ['confirm', '确认时间', 'Confirm time'], ['reminder', '面试提醒', 'Reminder'], ['late', '未加入 / 未到场', 'Joining / arrival check'], ['invitation', '到店邀请（备用）', 'In-person (optional)']].map(([kind, zh, en]) => `<button type="button" data-rec-action="template" data-rec-id="${kind}">${tr(zh, en)}</button>`).join('')}</div><section class="rec-compose-step"><label for="recSmsDraft">${tr('① 中文起草（也可输入英文）', '① Draft in Chinese or English')}<textarea id="recSmsDraft" class="rec-sms-compose" maxlength="1600" placeholder="${tr('用中文写想说的话，或选择上方英文模板。这里的草稿不会直接发送。', 'Write your message or choose a template. This draft is never sent directly.')}"></textarea></label><div class="rec-actions"><button id="recMakePreview" type="button" class="btn" data-rec-action="preview-sms">${tr('生成英文预览', 'Generate English preview')}</button><span class="rec-note">${tr('内容不为空即可，几个字也可以；中文先翻译成英文，核对后发送。', 'No minimum length beyond a non-empty message. Translate Chinese to English and review before sending.')}</span></div><p class="rec-note">${h(translationUnavailable())}</p></section><section class="rec-compose-step"><label for="recSmsBody">${tr('② 核对英文预览（实际发送内容）', '② Review English preview (actual message)')}<textarea id="recSmsBody" class="rec-sms-compose" readonly aria-describedby="recPreviewState" placeholder="${tr('先生成预览。修改上方草稿后需要重新生成。', 'Generate a preview first. Draft edits require a new preview.')}"></textarea></label><p id="recPreviewState" class="rec-note" role="status">${tr('尚未生成英文预览。', 'No English preview yet.')}</p><div class="rec-recipient">${tr('收件人', 'Recipient')}: <strong>${h(person.name)}</strong> · ${h(person.phone || '—')}<span class="rec-muted">${tr('只会发送这里的英文预览。AI 翻译和保存预约均不会发送短信。', 'Only this English preview will be sent. AI translation and saving an appointment do not send SMS.')}</span></div><p id="recSmsConfirmationNote" class="rec-note">${tr('请核对收件人、英文内容、日期、时间及面试链接或地址。点击下方“确认发送英文短信”即确认并发送，无需再次勾选。', 'Check the recipient, English wording, date, time and interview link or address. Clicking Send confirms and sends this preview; no extra checkbox is required.')}</p><div class="rec-actions"><button id="recSendSms" aria-describedby="recSmsConfirmationNote recSmsCount recSmsSendState" class="btn primary" type="button" data-rec-action="send-sms" data-rec-id="${h(id)}" disabled>${tr('③ 确认发送英文短信', '③ Send reviewed English SMS')}</button><span class="rec-note" id="recSmsCount"></span></div><p id="recSmsSendState" class="rec-note" role="status" aria-live="polite"></p></section>` : ''}</div>`;
    openRecruitingModal(tr('应聘者短信', 'Candidate SMS'), html, null); el('modalSave').hidden = true;
    const initialBlocker = document.querySelector('[data-rec-dialog="messages"] > p.rec-banner'); if (initialBlocker) initialBlocker.id = 'recInitialSmsBlockers';
    composeContext = { dialog: document.querySelector('[data-rec-dialog="messages"]'), id, identity, recipientPhone: person.phone || '', interviewMode: preferredMode, version: 0, pending: false, ready: false, sourceText: '', previewText: '', requestId: '', requestText: '' };
    if (canEdit() && initialDraft && el('recSmsDraft')) el('recSmsDraft').value = initialDraft;
    updateComposeControls();
    const thread = el('recThreads'); thread.dataset.rendered = threadHtml(person); thread.scrollTop = thread.scrollHeight;
    markMessagesRead(id);
  }

  async function markMessagesRead(id) {
    if (!checkIdentity()) return;
    const person = findCandidate(id);
    if (!person || !needsReply(person)) return;
    const requestedIdentity = identity;
    try {
      const result = await api(`/api/recruiting/candidates/${encodeURIComponent(id)}/messages-read`, { method:'POST', body:'{}', timeoutMs:20000 });
      if (!checkIdentity() || identity !== requestedIdentity || !result.candidate) return;
      const index = candidates().findIndex(item => item.id === id);
      if (index >= 0) data.candidates[index] = result.candidate;
      if (el('recResults')) el('recResults').innerHTML = candidateTable();
      updateOpenMessageThread();
    } catch (err) {
      if (document.querySelector(`[data-rec-dialog="messages"][data-rec-id="${CSS.escape(id)}"]`)) dialogError(err.message);
    }
  }

  function activeComposer(context = composeContext) {
    return Boolean(user && token && hasPerm('recruitingView') && context && context === composeContext && context.dialog?.isConnected && el('modal')?.classList.contains('open') && context.identity === identity && context.identity === `${user.id}:${token}` && context.dialog.dataset.recId === context.id);
  }

  function updateComposeControls() {
    const context = composeContext; if (!activeComposer(context)) return;
    const person = findCandidate(context.id);
    updateSharedPhoneTestNotice(person);
    const sameRecipient = person && phoneKey(person.phone) === phoneKey(context.recipientPhone);
    const ready = context.ready && context.sourceText === value('recSmsDraft') && context.previewText === value('recSmsBody') && Boolean(context.previewText) && !hasHan(context.previewText) && context.previewText.length <= 1600;
    if (el('recMakePreview')) el('recMakePreview').disabled = busy || context.pending || !value('recSmsDraft');
    const reasons = smsContactBlockers(person);
    if (el('recInitialSmsBlockers')) { el('recInitialSmsBlockers').textContent = reasons.join(' '); el('recInitialSmsBlockers').hidden = !reasons.length; }
    if (!canEdit()) reasons.push(tr('需要招聘编辑权限。', 'Recruiting edit permission is required.'));
    if (!sameRecipient) reasons.push(tr('收件人的手机号已更新，请重新打开短信窗口并核对新号码。', 'The recipient phone changed. Reopen Messages and review the new number.'));
    if (busy) reasons.push(tr('正在提交，请勿重复发送。', 'Submitting; do not send again.'));
    else if (context.pending) reasons.push(tr('正在生成英文预览，请稍候。', 'Generating the English preview; please wait.'));
    else if (!value('recSmsDraft')) reasons.push(tr('请输入非空内容，几个字也可以。', 'Enter a non-empty message; a few characters are enough.'));
    else if (!ready) reasons.push(tr('请先生成当前草稿的有效英文预览。', 'Generate a valid English preview of the current draft first.'));
    if (el('recSendSms')) el('recSendSms').disabled = reasons.length > 0;
    if (el('recSmsSendState')) {
      el('recSmsSendState').textContent = reasons.length ? `${tr('暂不能发送：', 'Cannot send yet: ')}${reasons.join(' ')}` : tr('英文预览已就绪。核对后点击“确认发送英文短信”即可，无需勾选。', 'English preview ready. Review it, then click Send to confirm and send. No extra checkbox.');
      el('recSmsSendState').className = reasons.length ? 'rec-banner' : 'rec-note';
    }
    if (el('recSmsCount')) el('recSmsCount').textContent = tr(`英文预览 ${value('recSmsBody').length} 个字符；最多 1600 个字符，不用写满。`, `English preview: ${value('recSmsBody').length} characters; maximum 1,600, not a minimum.`);
  }

  function invalidatePreview() {
    if (!activeComposer()) return;
    composeContext.version += 1; composeContext.ready = false; composeContext.sourceText = ''; composeContext.previewText = '';
    if (el('recSmsBody')) el('recSmsBody').value = '';
    if (el('recPreviewState')) el('recPreviewState').textContent = tr('草稿已修改，请重新生成英文预览并核对后再发送。', 'Draft changed. Generate and review a new English preview before sending.');
    updateComposeControls();
  }

  async function makeSmsPreview() {
    const context = composeContext;
    if (!checkIdentity() || !canEdit() || !activeComposer(context) || context.pending || busy) return;
    const draft = value('recSmsDraft');
    if (!draft) { dialogError(tr('请先输入草稿。', 'Enter a draft first.')); return; }
    invalidatePreview();
    const version = context.version;
    const active = () => activeComposer(context) && context.version === version && value('recSmsDraft') === draft;
    context.pending = true; updateComposeControls(); dialogError('');
    el('recPreviewState').textContent = tr('正在生成英文预览，不会发送短信…', 'Generating an English preview. No SMS will be sent…');
    try {
      const preview = hasHan(draft) ? await requestTranslation(context.id, draft, 'en', active) : draft;
      if (!active()) return;
      if (hasHan(preview) || !preview.trim()) throw new Error(tr('预览仍含中文或为空，已阻止发送，请重新翻译。', 'The preview is empty or still contains Chinese. Sending is blocked; translate again.'));
      if (preview.length > 1600) throw new Error(tr('英文译文超过 1600 字符，请缩短草稿后重新生成。', 'English translation exceeds 1,600 characters. Shorten the draft and regenerate.'));
      context.sourceText = draft; context.previewText = preview.trim(); context.ready = true;
      el('recSmsBody').value = context.previewText;
      el('recPreviewState').textContent = hasHan(draft) ? tr('AI 英文预览已准备好。请核对收件人、日期、时间及链接或地址，再点击发送；尚未发送。', 'AI English preview ready, not sent. Check the recipient, date, time and link or address, then click Send.') : tr('草稿未含汉字，已按原文预览，未自动判断其他语言。请人工确认内容为英文并核对姓名、日期、时间及地址；尚未发送。', 'No Han characters found: previewing the original without detecting other languages. Confirm it is English and check names, dates, times and addresses. Not sent.');
    } catch (err) { if (active()) { dialogError(err.message); el('recPreviewState').textContent = tr('未生成有效预览，短信不会发送。请检查草稿或稍后重试。', 'No valid preview was generated. Nothing will be sent. Check the draft or retry later.'); } }
    finally { if (activeComposer(context)) { context.pending = false; updateComposeControls(); } }
  }

  async function refreshMessages(id) {
    const dialog = document.querySelector('[data-rec-dialog="messages"]'), requestedIdentity = identity;
    await load(true);
    if (!dialog?.isConnected || identity !== requestedIdentity || dialog.dataset.recId !== id) return;
    if (error) { dialogError(error); return; }
    const person = findCandidate(id); if (!person) return;
    await markMessagesRead(id);
    updateOpenMessageThread();
    el('recThreads').scrollTop = el('recThreads').scrollHeight;
    if (person.smsOptedOut && el('recSendSms')) { el('recSendSms').disabled = true; dialogError(tr('候选人已退订，短信发送已停止。', 'Candidate opted out; SMS sending is blocked.')); }
  }

  function updateOpenMessageThread() {
    const dialog = document.querySelector('[data-rec-dialog="messages"]');
    if (!dialog || !el('recThreads')) return;
    const person = findCandidate(dialog.dataset.recId); if (!person) return;
    const thread = el('recThreads');
    const nearBottom = thread.scrollHeight - thread.scrollTop - thread.clientHeight < 45;
    const previousScroll = thread.scrollTop;
    const html = threadHtml(person);
    if (thread.dataset.rendered !== html) { thread.innerHTML = html; thread.dataset.rendered = html; }
    thread.scrollTop = nearBottom ? thread.scrollHeight : previousScroll;
    updateComposeControls();
    if (person.smsOptedOut) dialogError(tr('候选人已退订，短信发送已停止。', 'Candidate opted out; SMS sending is blocked.'));
  }

  async function sendSms(id) {
    if (!checkIdentity() || !canEdit() || busy) return;
    const context = composeContext;
    if (!activeComposer(context) || context.id !== id || context.pending) return;
    const text = value('recSmsBody');
    if (!text) { dialogError(tr('请先填写短信内容。', 'Enter a message first.')); return; }
    if (text.length > 1600) { dialogError(tr('短信不能超过 1600 字符。', 'Message must be at most 1600 characters.')); return; }
    if (hasHan(text)) { dialogError(tr('短信不能包含中文。请重新生成并核对英文预览。', 'SMS must not contain Chinese. Generate and review an English preview.')); return; }
    if (!context.ready || context.sourceText !== value('recSmsDraft') || context.previewText !== text) { dialogError(tr('请先生成当前草稿的有效英文预览，核对后再点击发送。', 'Generate a valid English preview of the current draft, then review it before clicking Send.')); return; }
    const person = findCandidate(id);
    if (phoneKey(person?.phone) !== phoneKey(context.recipientPhone)) { updateComposeControls(); return; }
    const contactBlockers = smsContactBlockers(person);
    if (contactBlockers.length) { updateComposeControls(); dialogError(contactBlockers.join(' ')); return; }
    if (!context.requestId || context.requestText !== text) { context.requestId = window.crypto.randomUUID(); context.requestText = text; }
    const requestId = context.requestId, sentVersion = context.version;
    busy = true; updateComposeControls(); dialogError('');
    try {
      const result = await api(`/api/recruiting/candidates/${encodeURIComponent(id)}/messages`, { method: 'POST', body: JSON.stringify({ text, clientMessageId: requestId, expectedPhone: context.recipientPhone }), timeoutMs: 30000 });
      if (activeComposer(context)) {
        const sentStatus = result.message?.status;
        const failed = ['failed', 'undelivered'].includes(sentStatus);
        const uncertain = !sentStatus || ['send_unknown', 'pending'].includes(sentStatus);
        if (!failed && !uncertain && context.version === sentVersion && value('recSmsBody') === text) {
          el('recSmsDraft').value = ''; invalidatePreview(); context.requestId = ''; context.requestText = '';
          el('recPreviewState').textContent = tr('本条短信已提交。新的草稿需要重新生成预览。', 'This message was submitted. A new draft needs a new preview.');
        }
        dialogError(uncertain ? tr('发送状态尚未确认，草稿已保留。请刷新记录核实，重复点击不会再次发送。', 'Sending is not yet confirmed; the draft was preserved. Refresh to check. Retrying this draft will not send it twice.') : failed ? tr('短信未送达，请检查状态后再决定是否重试。', 'Message failed. Review its status before retrying.') : tr('短信已提交，送达情况以短信记录状态为准。', 'Message submitted; the message status shows delivery progress.'), !failed && !uncertain);
      }
      await load(true);
    } catch (err) { if (activeComposer(context)) dialogError(`${err.message} ${tr('草稿已保留，请刷新短信记录核实后再决定是否重试。', 'Draft preserved. Refresh the message history and verify the status before retrying.')}`); }
    finally {
      busy = false;
      updateComposeControls();
    }
  }

  async function uploadResume(file, id) {
    if (!file || !canEdit()) return;
    if (file.size > 5 * 1024 * 1024 || !/\.pdf$/i.test(file.name)) { dialogError(tr('请选择不超过 5 MB 的 PDF 文件。', 'Choose a PDF file no larger than 5 MB.')); return; }
    const upload = el('recResumeFile'); if (upload) upload.disabled = true;
    try {
      const base64 = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(',')[1]); reader.onerror = () => reject(new Error(tr('无法读取文件。', 'Unable to read file.'))); reader.readAsDataURL(file); });
      const result = await api(`/api/recruiting/candidates/${encodeURIComponent(id)}/resume`, { method: 'POST', body: JSON.stringify({ name: file.name, type: 'application/pdf', data: base64 }), timeoutMs: 30000 });
      const person = findCandidate(id); if (person && result.candidate) person.resume = result.candidate.resume;
      if (document.querySelector('[data-rec-dialog="candidate"]')?.dataset.recId === id) {
        dialogError(tr('PDF 已安全上传；其他未保存的档案内容仍保留。', 'PDF uploaded. Other unsaved profile changes are still here.'), true);
        const attachments = document.querySelector('.rec-attachment');
        if (attachments && !attachments.querySelector('[data-rec-action="view-resume"]')) attachments.insertAdjacentHTML('afterbegin', action('view-resume', id, tr('查看 PDF', 'View PDF')));
      }
      await load(true);
    } catch (err) { dialogError(err.message); }
    finally { if (upload?.isConnected) { upload.disabled = false; upload.value = ''; } }
  }

  async function viewResume(id) {
    if (!checkIdentity()) return;
    try {
      const response = await fetch(`/api/recruiting/candidates/${encodeURIComponent(id)}/resume`, { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) { const body = await response.json().catch(() => ({})); throw new Error(body.error || tr('无法读取简历。', 'Unable to load the resume.')); }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a'); link.href = url; link.target = '_blank'; link.rel = 'noopener'; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) { dialogError(err.message); }
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('[data-rec-action]'); if (!button || button.disabled) return;
    const row = button.closest('.rec-candidate-row');
    if (row && button.dataset.recAction === 'profile') {
      const selection = window.getSelection?.();
      if (selection && !selection.isCollapsed && (row.contains(selection.anchorNode) || row.contains(selection.focusNode))) return;
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    }
    if (!checkIdentity()) return;
    const id = button.dataset.recId || '';
    switch (button.dataset.recAction) {
      case 'refresh': load(true); break;
      case 'source-detail': sourceDialog(id); break;
      case 'source-new': sourceDialog(''); break;
      case 'source-import': sourceDialog('',true); break;
      case 'source-filter': sourceFilter=id; repaint(); break;
      case 'candidate': openCandidate(id); break;
      case 'profile': openCandidateProfile(id); break;
      case 'analyze-saved-interview': analyzeSavedInterview(id, button); break;
      case 'interview-kit': openInterviewKit(id, button.dataset.recTemplateId || ''); break;
      case 'copy-interview-kit-zh': copyInterviewKit(button, 'zh'); break;
      case 'copy-interview-kit-en': copyInterviewKit(button, 'en'); break;
      case 'schedule': openInterview(id); break;
      case 'schedule-in-person': openInterview(id, '', 'in_person'); break;
      case 'invite-online': { const person = findCandidate(id); if (person && canEdit()) openMessages(id, template(person, 'online-invitation'), 'online'); break; }
      case 'invite-online-email': { const person = findCandidate(id); if (person && canEdit()) openEmailMessages(id, template(person, 'online-invitation', null, '', 'online', 'email'), 'QUAD FILM - Online Interview Invitation', 'online'); break; }
      case 'compose-video-invite': composeVideoInvite(id); break;
      case 'compose-video-invite-email': composeVideoInvite(id, 'email'); break;
      case 'edit-interview': openInterview('', id); break;
      case 'save-open-interview-kit': saveAndOpenInterviewKit(); break;
      case 'save-create-video-invite': saveAndCreateVideoInvite(); break;
      case 'save-join-video-interview': saveAndJoinVideoInterview(); break;
      case 'create-video-invite': createVideoInvite(id); break;
      case 'copy-video-invite': copyVideoInvite(); break;
      case 'join-video-interview': joinVideoInterview(id); break;
      case 'messages': openMessages(id); break;
      case 'refresh-messages': refreshMessages(id); break;
      case 'email-messages': openEmailMessages(id); break;
      case 'refresh-email-messages': refreshEmailMessages(id); break;
      case 'preview-email': makeEmailPreview(); break;
      case 'send-email': sendEmail(id); break;
      case 'open-email-app': openReviewedEmailApp(id); break;
      case 'email-template': {
        if (!activeEmailComposer() || busy) break;
        const person = findCandidate(emailComposeContext.id); if (!person) break;
        const content = template(person, id, null, '', emailComposeContext.interviewMode, 'email');
        if (!content) { dialogError(tr('请先保存面试日期和时间。', 'Save an interview date and time first.')); break; }
        el('recEmailDraft').value = content;
        el('recEmailSubjectDraft').value = id === 'online-invitation' ? 'QUAD FILM - Online Interview Invitation' : 'QUAD FILM - Interview Follow-up';
        invalidateEmailPreview(); dialogError(''); break;
      }
      case 'view-resume': viewResume(id); break;
      case 'send-sms': sendSms(id); break;
      case 'preview-sms': makeSmsPreview(); break;
      case 'enable-shared-phone-test': openSharedPhoneTest(id, true); break;
      case 'revoke-shared-phone-test': openSharedPhoneTest(id, false); break;
      case 'cancel-shared-phone-test': if (!busy) returnFromSharedPhoneTest(); break;
      case 'translate-reading': translateReading(button); break;
      case 'tab': tab = id; scope = ''; repaint(); break;
      case 'scope': scope = scope === id ? '' : id; tab = id === 'reply' ? 'candidates' : 'interviews'; status = ''; repaint(); break;
      case 'template': {
        const candidateId = document.querySelector('[data-rec-dialog="messages"]')?.dataset.recId;
        const person = findCandidate(candidateId); if (!person) break;
        const content = template(person, id, null, '', composeContext?.interviewMode || '');
        if (!content) { dialogError(tr('请先保存面试日期和时间，再使用此模板。', 'Save an interview date and time before using this template.')); break; }
        if (!activeComposer() || busy) break;
        dialogError(''); el('recSmsDraft').value = content; invalidatePreview(); break;
      }
    }
  });
  document.addEventListener('input', event => {
    if (['recInterviewDate', 'recInterviewTime', 'recInterviewAddress', 'recDuration'].includes(event.target.id)) invalidateInterviewConfirmation();
    if (event.target.id === 'recSearch') { query = event.target.value; el('recResults').innerHTML = candidateTable(); }
    if (event.target.id === 'recSmsDraft') invalidatePreview();
    if (event.target.id === 'recSmsBody') invalidatePreview();
    if (['recEmailSubjectDraft','recEmailDraft','recEmailSubjectPreview','recEmailBodyPreview'].includes(event.target.id)) invalidateEmailPreview();
    if (event.target.matches('.rec-kit-score')) updateInterviewKitScore();
  });
  document.addEventListener('keydown', event => {
    if (!['Enter', ' '].includes(event.key) || !event.target.matches('.rec-candidate-row')) return;
    event.preventDefault();
    openCandidateProfile(event.target.dataset.recId);
  });
  document.addEventListener('change', event => {
    if (event.target.id === 'recInterviewMode') { updateInterviewMode(); invalidateInterviewConfirmation(); }
    if (['recInterviewDate', 'recInterviewTime', 'recTimeFold'].includes(event.target.id)) invalidateInterviewConfirmation();
    if (event.target.id === 'recStatusFilter') { status = event.target.value; el('recResults').innerHTML = candidateTable(); }
    if (event.target.id === 'recCandidateSort') { candidateSort = event.target.value === 'created' ? 'created' : 'applied'; el('recResults').innerHTML = candidateTable(); }
    if (event.target.id === 'recInterviewKitSelect') {
      const candidateId = document.querySelector('[data-rec-dialog="interview-kit"]')?.dataset.recId;
      if (candidateId) openInterviewKit(candidateId, event.target.value);
    }
    if (event.target.matches('[data-rec-translation-language]')) changeReadingLanguage(event.target);
    if (['recInterviewDate', 'recInterviewTime', 'recInterviewAddress'].includes(event.target.id)) { if (el('recCandidateConfirmed')) el('recCandidateConfirmed').checked = false; updateAmbiguity(); }
    if (event.target.id === 'recResumeFile') uploadResume(event.target.files?.[0], event.target.dataset.recId);
    if (event.target.id === 'recInterviewStatus' && event.target.value !== 'confirmed' && el('recAutoReminders')) el('recAutoReminders').checked = false;
  });
  // Clear private cache as soon as logout/authentication changes, even if another module is open.
  const authObserver = new MutationObserver(() => {
    if (!user || !token || !hasPerm('recruitingView')) checkIdentity();
  });
  if (el('app')) authObserver.observe(el('app'), { attributes: true, attributeFilter: ['class'] });
  setInterval(() => { if (!document.hidden && !busy && current === 'recruiting' && checkIdentity()) load(true); }, 30000);
  window.Recruiting = Object.freeze({ render: renderPage, openCandidate, openCandidateProfile, openInterviewKit, refresh: () => load(true), onAuthChanged: checkIdentity, localToInstants, localParts });
  if (state && current === 'recruiting') render();
})();
