'use strict';

const UNAVAILABLE = 'history-unavailable';
const MAX_PAGES = 5;
const PAGE_SIZE = 100;

function hasPetLink(text) {
  // Messenger can wrap the original URL as an encoded redirect parameter.
  const value = String(text || '').normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/%25/gi, '%').replace(/%2f/gi, '/').replace(/%2e/gi, '.');
  return /(?:^|[^\w.-])(?:www\.)?quadfilmus\.com(?::443)?\/pets\b/i.test(value)
    || /(?:^|[\s"'(<>=])\/pets\b/i.test(value);
}

function isOptOut(text) {
  const s = String(text || '').normalize('NFKC').toLowerCase()
    .replace(/[‘’]/g, "'").replace(/[\s,!?;.:_-]+/g, ' ').trim();
  if (!s) return false;
  return /^(?:please |pls )?(?:stop|stopall|unsubscribe|cancel|end|quit|revoke|opt ?out|baja|cancelar|alto)\b/.test(s)
    || /\b(?:unsubscribe|opt(?:ing)? ?out|remove (?:me|my number)|leave me alone|wrong number|not interested)\b/.test(s)
    || /\b(?:please stop|stop (?:sending|contacting|messaging|texting|calling)|no more (?:texts?|messages?|sms))\b/.test(s)
    || /\b(?:do not|don'?t|never) (?:ever )?(?:contact|text|message|sms|call|send|want (?:any |to receive )?(?:texts?|messages?|sms))\b/.test(s)
    || /\bno (?:me |mas |más )?(?:env[ií]es|mandes|mensajes|contactes)\b/.test(s)
    || /退订|取消订阅|停止|不要再?(?:联系|发)|别再?(?:联系|发)|不用了|不需要/.test(s);
}

function validBase(base) {
  const local = ['127.0.0.1', '[::1]', 'localhost'].includes(base.hostname)
    && ['http:', 'https:'].includes(base.protocol);
  const official = base.protocol === 'https:' && base.origin === 'https://api.twilio.com';
  return (official || local)
    && !base.username && !base.password && base.pathname === '/' && !base.search && !base.hash;
}

function validPage(url, endpoint, key, phone) {
  if (url.origin !== endpoint.origin || url.pathname !== endpoint.pathname ||
      url.username || url.password || url.hash) return false;
  const q = url.searchParams;
  for (const name of q.keys()) {
    if (![key, 'PageSize', 'PageToken', 'Page'].includes(name) || q.getAll(name).length !== 1) return false;
  }
  return q.get(key) === phone && (!q.has('PageSize') || q.get('PageSize') === String(PAGE_SIZE));
}

async function scan(endpoint, account, phone, key, options) {
  const outbound = key === 'To';
  let url = new URL(endpoint);
  url.searchParams.set(key, phone);
  url.searchParams.set('PageSize', String(PAGE_SIZE));
  const seen = new Set();
  let result = '';
  for (let i = 0; i < MAX_PAGES; i++) {
    if (!validPage(url, endpoint, key, phone) || seen.has(url.href)) return UNAVAILABLE;
    seen.add(url.href);
    const response = await fetch(url, options);
    if (response.status !== 200) return UNAVAILABLE;
    const page = await response.json();
    if (!Array.isArray(page?.messages) || page.messages.length > PAGE_SIZE) return UNAVAILABLE;
    for (const row of page.messages) {
      if (row?.[key.toLowerCase()] !== phone || (row.account_sid && row.account_sid !== account)) return UNAVAILABLE;
      if (outbound ? !/^outbound(?:-api|-call|-reply)?$/.test(row.direction) : row.direction !== 'inbound') return UNAVAILABLE;
      if (String(row.error_code) === '21610' || (!outbound && isOptOut(row.body))) return 'opt-out';
      // An earlier link counts even when the delivery receipt is ambiguous.
      if (outbound && hasPetLink(row.body)) return 'prior-link';
      if (typeof row.body !== 'string' || !row.body.trim() || /^\[?redacted\]?$/i.test(row.body.trim())) result = UNAVAILABLE;
      if (outbound ? !['sent', 'delivered', 'read', 'undelivered', 'failed', 'canceled'].includes(row.status)
        : row.status !== 'received') result = UNAVAILABLE;
    }
    if (page.next_page_uri === null) return result;
    if (typeof page.next_page_uri !== 'string' || !page.next_page_uri.trim()) return UNAVAILABLE;
    url = new URL(page.next_page_uri, url);
  }
  return UNAVAILABLE; // Partial history cannot establish that this is the first link.
}

// Run both filters across all QUAD senders. No message text, phone, URL or
// provider exception should be included in the returned reason or any logs.
async function checkTwilioHistory(config, to) {
  try {
    const { accountSid, authToken, apiBaseUrl = 'https://api.twilio.com' } = config;
    if (!/^AC[\da-f]{32}$/i.test(accountSid) || !authToken ||
        !/^\+1[2-9]\d{2}[2-9]\d{6}$/.test(to)) return UNAVAILABLE;
    const base = new URL(apiBaseUrl);
    if (!validBase(base)) return UNAVAILABLE;
    const endpoint = new URL('/2010-04-01/Accounts/' + accountSid + '/Messages.json', base);
    const options = {
      method: 'GET', redirect: 'error', signal: AbortSignal.timeout(8000),
      headers: { Authorization: 'Basic ' + Buffer.from(accountSid + ':' + authToken).toString('base64'), Accept: 'application/json' }
    };
    const results = await Promise.all(['To', 'From'].map(key =>
      scan(endpoint, accountSid, to, key, options).catch(() => UNAVAILABLE)));
    return ['opt-out', 'prior-link', UNAVAILABLE].find(reason => results.includes(reason)) || '';
  } catch {
    return UNAVAILABLE;
  }
}

module.exports = { checkTwilioHistory, hasPetLink, isOptOut };
