'use strict';

const path = require('node:path');
const crypto = require('node:crypto');
const identity = require('../customer-identity');
const { checkTwilioHistory, hasPetLink, isOptOut } = require('./sms-history');

const BODY = 'QUAD Film: Choose your pet car decal design and order here:\nhttps://quadfilmus.com/pets/\nUpload photos after checkout. Reply STOP to opt out.';
const AGE_LIMIT = 15 * 60000;
const graphId = id => /^\d{5,30}$/.test(String(id || ''));
const local = url => /^http:\/\/127\.0\.0\.1:\d+$/.test(url);

function config(env = process.env) {
  const page = env.PET_LEAD_SMS_PAGE_ID;
  const form = env.PET_LEAD_SMS_FORM_ID;
  const key = env.PET_LEAD_SMS_CHECKBOX_KEY;
  const start = Date.parse(env.PET_LEAD_SMS_START_AT);
  const enabled = env.PET_LEAD_SMS_ENABLED === 'true' && graphId(page) && graphId(form)
    && /^[a-zA-Z0-9_-]{1,96}$/.test(key || '') && Number.isFinite(start);
  const test = env.NODE_ENV === 'test' && local(env.TWILIO_API_BASE_URL) && local(env.META_GRAPH_API_BASE_URL);
  return { page, form, key, start, enabled, test, delay: test ? 50 : 20000 };
}

function phoneNumber(value) {
  const raw = String(value || '').trim();
  if (!/^\+?[0-9(). -]+$/.test(raw)) return '';
  const p = require('libphonenumber-js/max').parsePhoneNumberFromString(raw, 'US');
  if (!p || p.country !== 'US' || !p.isValid() || !['MOBILE', 'FIXED_LINE_OR_MOBILE'].includes(p.getType())) return '';
  return p.number.slice(1) === identity.phoneKey(raw) ? p.number : '';
}

// Only called for a validated Meta signature and a fresh Graph API lookup.
// Never infer consent from sharing a phone number, answering another question,
// the lead source, or a previous purchase.
function candidate(settings, lead, change, now = Date.now()) {
  if (!settings.enabled || change.page_id !== settings.page || change.form_id !== settings.form ||
      change.entryPage !== settings.page || !graphId(lead.id) || lead.id !== change.leadgen_id ||
      lead.form_id !== settings.form || !graphId(lead.ad_id) ||
      (change.ad_id && String(lead.ad_id) !== String(change.ad_id)) ||
      (lead.page_id && lead.page_id !== settings.page) || lead.is_test || lead.is_organic) return null;
  const created = Date.parse(lead.created_time);
  if (!Number.isFinite(created) || created < settings.start || created > now + 60000 || now - created > AGE_LIMIT) return null;
  const answers = lead.custom_disclaimer_responses;
  if (!Array.isArray(answers)) return null;
  const matching = answers.filter(x => x?.checkbox_key === settings.key);
  if (matching.length !== 1 || !['1', true, 1].includes(matching[0].is_checked)) return null;
  if (!Array.isArray(lead.field_data)) return null;
  const fields = lead.field_data.filter(f => f && Array.isArray(f.values) && f.values.some(v => String(v || '').trim()));
  if (fields.some(f => /^(?:e_?mail|work_email|messenger|psid|instagram|whatsapp|ig_username)$/i.test(f.name))) return null;
  const phones = fields.filter(f => /^(?:phone_number|phone|mobile_phone|mobile_phone_number)$/i.test(f.name));
  if (phones.length !== 1 || phones[0].values.length !== 1) return null;
  const to = phoneNumber(phones[0].values[0]);
  if (!to) return null;
  return { to, created, leadId: lead.id, adId: String(lead.ad_id) };
}

function screen(db, ref, digest) {
  const records = [...(db.customerConversations || []), ...(db.prospects || [])];
  const item = records.find(x => x.id === ref.record);
  if (!item || !identity.identities(item).some(c => c.externalId === 'meta-leadgen:' + ref.lead && c.externalBusinessId === ref.page)) return { reason: 'identity' };
  const to = phoneNumber(item.phone);
  if (!to || digest(to) !== ref.recipient) return { reason: 'phone-changed' };
  const name = x => String(x.customer || '').trim().replace(/\s+/g, ' ').toLowerCase();
  for (const r of records) {
    const same = identity.phoneKey(r.phone) === to.slice(1);
    const chat = identity.identities(r).some(c => c.metaPsid) || (r.conversationMessages || [])
      .some(m => /^(meta-messenger|meta-instagram|messenger|instagram)$/i.test(m.provider || m.channel));
    // A native Messenger conversation may not have a phone attached yet.
    if (chat && (same || (name(item) && name(r) === name(item)))) return { reason: 'messaging' };
    if (!same) continue;
    if (r.marketingOptOutAt || r.deletedAt || r.status === '无效' || r.doNotContact) return { reason: 'opt-out' };
    if (r.email || r.promotedProspectId || r.convertedJobId) return { reason: 'other-contact' };
    if (hasPetLink(r.chatContext)) return { reason: 'prior-link' };
    for (const m of r.conversationMessages || []) {
      if (String(m.errorCode) === '21610' || ((m.direction === 'inbound' || m.speaker === 'customer') && isOptOut(m.text))) return { reason: 'opt-out' };
      if (hasPetLink(m.text) || hasPetLink(m.attachment?.url)) return { reason: 'prior-link' };
    }
  }
  return { to, item };
}

// Reject even a mistakenly enabled production configuration when its
// registered messaging service does not declare links.
async function serviceReady(twilio, test) {
  if (!twilio.authToken || !/^MG[0-9a-f]{32}$/i.test(twilio.messagingServiceSid)) return false;
  if (test && local(twilio.apiBaseUrl) && local(twilio.webhookBaseUrl)) return true;
  if (twilio.apiBaseUrl !== 'https://api.twilio.com' || !/^https:\/\/[^/?#]+$/.test(twilio.webhookBaseUrl)) return false;
  try {
    const response = await fetch('https://messaging.twilio.com/v1/Services/' + twilio.messagingServiceSid + '/Compliance/Usa2p', {
      headers: { Authorization: 'Basic ' + Buffer.from(twilio.accountSid + ':' + twilio.authToken).toString('base64') },
      redirect: 'error', signal: AbortSignal.timeout(7000)
    });
    const data = response.ok && await response.json();
    return Array.isArray(data?.compliance) && data.compliance.some(c =>
      c.campaign_status === 'VERIFIED' && c.has_embedded_links === true && c.messaging_service_sid === twilio.messagingServiceSid);
  } catch { return false; }
}

function createLeadSms({ dataDir, readDb, writeDb, notify, twilioConfig, sendSms, appendSms, candidatePhone, settings = config() }) {
  if (!settings.enabled) return null;
  const { DatabaseSync } = require('node:sqlite');
  const sql = new DatabaseSync(path.join(dataDir, 'pet-lead-sms.sqlite'));
  sql.exec(`
    PRAGMA busy_timeout=3000;
    PRAGMA synchronous=FULL;
    CREATE TABLE IF NOT EXISTS local_key(id INTEGER PRIMARY KEY, salt TEXT NOT NULL);
    INSERT OR IGNORE INTO local_key VALUES(1, hex(randomblob(32)));
    CREATE TABLE IF NOT EXISTS followups(
      recipient TEXT PRIMARY KEY, lead TEXT UNIQUE NOT NULL, record TEXT NOT NULL,
      page TEXT NOT NULL, form TEXT NOT NULL, ad TEXT NOT NULL,
      checkbox TEXT NOT NULL, consent_at INTEGER NOT NULL, due INTEGER NOT NULL,
      state TEXT NOT NULL DEFAULT 'waiting', sid TEXT, updated INTEGER
    );
  `);
  const salt = sql.prepare('SELECT salt FROM local_key WHERE id=1').get().salt;
  const digest = to => crypto.createHmac('sha256', salt).update(to).digest('hex');
  const add = sql.prepare('INSERT OR IGNORE INTO followups(recipient,lead,record,page,form,ad,checkbox,consent_at,due) VALUES(?,?,?,?,?,?,?,?,?)');
  const pending = sql.prepare("SELECT * FROM followups WHERE state='waiting' AND due<=? ORDER BY due LIMIT 20");
  const claim = sql.prepare("UPDATE followups SET state='sending',updated=? WHERE recipient=? AND state='waiting'");
  const finish = sql.prepare("UPDATE followups SET state=?,sid=?,updated=? WHERE recipient=? AND state='sending'");
  const block = sql.prepare("UPDATE followups SET state=?,updated=? WHERE recipient=? AND state='waiting'");
  const warning = reason => console.warn('Pet lead SMS held:', reason);
  const valid = row => row.page === settings.page && row.form === settings.form && row.checkbox === settings.key &&
    row.consent_at >= settings.start && Date.now() - row.consent_at <= AGE_LIMIT;
  const screenNow = row => {
    if (!valid(row)) return { reason: 'expired-or-reconfigured' };
    const db = readDb();
    const contact = screen(db, row, digest);
    if (contact.to && candidatePhone(db, contact.to)) return { reason: 'recruiting' };
    return contact;
  };
  let busy = false;
  const processing = new Set();
  async function dispatch(row) {
    const skip = reason => { block.run(reason, Date.now(), row.recipient); warning(reason); };
    const contact = screenNow(row);
    if (contact.reason) return skip(contact.reason);
    const twilio = twilioConfig();
    if (!await serviceReady(twilio, settings.test)) return skip('sms-registration');
    const reason = await checkTwilioHistory(twilio, contact.to);
    if (reason) return skip(reason);
    const fresh = screenNow(row);
    if (fresh.reason) return skip(fresh.reason);
    // This commit must precede the HTTP request. A crash or ambiguous
    // provider response must never turn into an automatic second attempt.
    if (!claim.run(Date.now(), row.recipient).changes) return;
    const timestamp = new Date().toISOString();
    let result, errorCode;
    processing.add(row.recipient);
    try {
      result = await sendSms({ to: fresh.to, body: BODY, purpose: 'pet-lead', statusCallback: twilio.webhookBaseUrl + '/api/twilio/status' });
    } catch (e) { errorCode = String(e?.twilioCode || '').replace(/\D/g, '').slice(0,8); }
    finally { processing.delete(row.recipient); }
    const sid = /^SM[\da-f]{32}$/i.test(result?.sid || '') ? result.sid : '';
    const status = sid ? result.status || 'accepted' : errorCode ? 'failed' : 'send_unknown';
    finish.run(status, sid || null, Date.now(), row.recipient);
    if (!sid) warning(status);
    const db = readDb();
    const item = [...(db.customerConversations || []), ...(db.prospects || [])].find(r =>
      r.id === row.record && identity.phoneKey(r.phone) === fresh.to.slice(1));
    if (!item) return warning('contact-moved');
    if (errorCode === '21610') item.marketingOptOutAt = timestamp;
    if (!sid || !(item.conversationMessages || []).some(m => m.providerSid === sid)) {
      appendSms(item, {
        id: 'pet-lead-' + row.lead, speaker: 'shop', speakerName: 'QUAD · 宠物表单自动短信',
        channel: 'sms', direction: 'outbound', provider: 'twilio', providerSid: sid,
        to: fresh.to, from: result?.from || twilio.fromNumber, status, errorCode, timestamp,
        text: BODY, clientRequestId: 'pet-lead-' + row.lead
      });
    }
    writeDb(db);
    notify('pet-lead-sms', item.id);
  }
  async function run() {
    if (busy) return;
    busy = true;
    try {
      for (const row of pending.all(Date.now())) {
        try { await dispatch(row); } catch { warning('processing-error'); }
      }
    } finally { busy = false; }
  }
  function tick() { run().catch(() => warning('queue-unavailable')); }
  setInterval(tick, settings.test ? 75 : 5000).unref();
  return {
    enqueue({ lead, change, record }) {
      const c = candidate(settings, lead, change);
      if (!c || !record) return;
      const hash = digest(c.to);
      if (!add.run(hash,c.leadId,record,settings.page,settings.form,c.adId,settings.key,c.created,Date.now()+settings.delay).changes) return;
      setTimeout(tick, settings.delay + 1).unref();
    },
    beforeOtherSend(to, text) {
      if (!hasPetLink(text)) return;
      const hash = digest(to);
      if (processing.has(hash)) throw new Error('宠物网站链接正在发送中，请勿重复发送');
      block.run('manual', Date.now(), hash);
    }
  };
}
module.exports = { createLeadSms, candidate, screen, phoneNumber, config, serviceReady, BODY };
