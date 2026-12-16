'use strict';

// Metadata diagnostics only. Never request a lead, follow Graph's paging URLs,
// expose free text, or treat visible disclaimer text as a lead's consent.
const FORM_FIELDS = 'id,name,status,questions,legal_content';
const BASIC_FIELDS = 'id,name,status';
const APP_FIELDS = 'id,name,subscribed_fields';
const idPattern = /^\d{5,30}$/;
const number = value => /^\d{1,10}$/.test(String(value)) ? Number(value) : 0;
const status = () => ({ status: 0, code: 0, subcode: 0, complete: false });
const list = data => Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : null;

function graphOrigin(value) {
  const base = new URL(value);
  if (base.username || base.password || base.search || base.hash || base.pathname !== '/') return '';
  if (base.origin === 'https://graph.facebook.com') return base.origin;
  return ['localhost', '127.0.0.1', '[::1]'].includes(base.hostname)
    && ['http:', 'https:'].includes(base.protocol) ? base.origin : '';
}

function mentionsSms(value, depth = 0) {
  if (depth > 8 || !value) return false;
  if (typeof value === 'string') {
    return /\b(?:sms|mms|texts|texting|text\s+(?:me|messages?|alerts?|updates?)|via\s+text|mensajes?\s+de\s+texto)\b|短信/i
      .test(value.replace(/https?:\/\/\S+/gi, ' '));
  }
  return typeof value === 'object' && Object.entries(value).some(([key, child]) =>
    !/^(?:key|id|type|url|link|privacy_policy|checkbox_key)$/i.test(key) && mentionsSms(child, depth + 1));
}

function formInfo(form, basic) {
  const id = String(form?.id || '');
  if (!idPattern.test(id) || (typeof form.id === 'number' && !Number.isSafeInteger(form.id))) return null;
  const questions = basic ? null : list(form.questions);
  const subject = [form.name, ...(questions || []).map(q => [q?.label, q?.key].join(' '))]
    .join(' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ');
  if (!/\b(?:pets?|dogs?|cats?|paw[s]?|pupp(?:y|ies)|kittens?|christmas|x-?mas|santa|holidays?|festival|mascotas?|navidad)\b|宠物|聖誕|圣诞|节日|毛孩/i.test(subject)) return null;
  const legal = !basic && form.legal_content;
  const legalVisible = !!legal && typeof legal === 'object' && Object.keys(legal).length > 0;
  const boxes = list(legal?.custom_disclaimer?.checkboxes || legal?.checkboxes);
  return {
    id, active: form.status ? form.status === 'ACTIVE' : null,
    legalVisible, smsMentioned: legalVisible ? mentionsSms(legal) : null,
    checkboxCount: boxes ? boxes.length : null,
    smsCheckboxCount: boxes ? boxes.filter(box => mentionsSms(box)).length : null,
    phoneField: questions ? questions.some(q => [q?.type, q?.key].some(value =>
      /^(?:phone(?:_number)?|mobile(?:_phone)?(?:_number)?|contact_phone_number)$/i.test(String(value)))) : null
  };
}

async function checkPage({ config, pageId, resolveMetaPageAccessToken, metaGraphAccessParams } = {}) {
  const subscriptions = { ...status(), leadgen: false, quadCrmLeadgen: false };
  const forms = { ...status(), detailsStatus: 0, detailsCode: 0, detailsSubcode: 0, items: [] };
  const summary = { subscriptions, forms };
  try {
    const origin = graphOrigin(config.graphBaseUrl);
    if (!origin || !idPattern.test(String(pageId)) || !/^v\d{1,3}\.\d{1,2}$/.test(config.graphVersion)) return summary;
    const graph = { ...config, graphBaseUrl: origin };
    const options = { method: 'GET', redirect: 'error', signal: AbortSignal.timeout(10000) };
    const token = await Promise.race([
      resolveMetaPageAccessToken(graph, String(pageId), options),
      new Promise(resolve => options.signal.addEventListener('abort', () => resolve(''), { once: true }))
    ]);
    if (!token || options.signal.aborted) return summary;
    const params = new URLSearchParams(metaGraphAccessParams(graph, token));
    const endpoint = origin + '/' + graph.graphVersion + '/' + pageId + '/';

    // Only cursor data is copied. The destination, edge, fields and auth never
    // come from the provider's next URL. Report incomplete scans explicitly.
    async function scan(edge, fields, result, consume) {
      const url = new URL(endpoint + edge);
      url.search = params.toString();
      url.searchParams.set('fields', fields);
      url.searchParams.set('limit', '100');
      const seen = new Set();
      try {
        for (let i = 0; i < 5; i++) {
          const reply = await fetch(url, options);
          result.status = reply.status;
          const body = await reply.json();
          if (!reply.ok || body?.error) {
            result.code = number(body?.error?.code);
            result.subcode = number(body?.error?.error_subcode);
            return i === 0 && reply.status === 400 &&
              ([100, 12].includes(result.code) || /legal_content|questions|unknown field/i.test(body?.error?.message || ''));
          }
          if (!Array.isArray(body?.data)) return false;
          body.data.forEach(consume);
          if (!body.paging?.next) {
            result.complete = true;
            return false;
          }
          const after = body.paging?.cursors?.after;
          if (typeof after !== 'string' || !after || after.length > 4096 || seen.has(after)) return false;
          seen.add(after);
          url.searchParams.set('after', after);
        }
      } catch {
        result.status = 0;
      }
      return false;
    }

    const byId = new Map();
    function addForm(row, basic = false) {
      const item = formInfo(row, basic);
      if (item) byId.set(item.id, item);
    }
    await Promise.all([
      scan('subscribed_apps', APP_FIELDS, subscriptions, app => {
        if (!Array.isArray(app?.subscribed_fields) || !app.subscribed_fields.includes('leadgen')) return;
        subscriptions.leadgen = true;
        const name = String(app.name || '').replace(/_/g, ' ');
        if (/\bquad(?:\b|film|crm)/i.test(name) && /crm\b/i.test(name)) subscriptions.quadCrmLeadgen = true;
      }),
      (async () => {
        const details = status();
        const fallback = await scan('leadgen_forms', FORM_FIELDS, details, row => addForm(row));
        forms.detailsStatus = details.status;
        forms.detailsCode = details.code;
        forms.detailsSubcode = details.subcode;
        if (fallback) await scan('leadgen_forms', BASIC_FIELDS, forms, row => addForm(row, true));
        else Object.assign(forms, details);
      })()
    ]);
    forms.items = [...byId.values()];
  } catch {
    // Access-token/Graph errors can include URL parameters. Fail closed.
  }
  return summary;
}

module.exports = { checkPage };
