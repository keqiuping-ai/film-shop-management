'use strict';

const { createHash } = require('node:crypto');

// Three deliberately separate units: server responses, consenting visits, and
// actual orders. Never infer a purchase or a unique person from a client event.
// Only these tagged links identify a free channel. Untagged visits, including
// those after a paid campaign ended, stay in "other".
const freeChannels = new Map([
  ['org_fb',      ['facebook', 'organic_social']],
  ['org_ig',      ['instagram','organic_social']],
  ['org_fbc',     ['facebook', 'organic_social']],
  ['org_igc',     ['instagram','organic_social']],
  ['org_tiktok',  ['tiktok',   'organic_social']],
  ['org_yt',      ['youtube',  'organic_social']],
  ['org_pin',     ['pinterest','organic_social']],
  ['org_home',    ['quad',     'organic']],
  ['org_share',   ['referral', 'organic']],
  ['org_store',   ['store',    'qr']],
  ['org_groomer', ['groomer',  'qr']],
  ['org_group',   ['facebook', 'organic_social']]
]);
const freeLabels = Object.freeze([...freeChannels.keys()]);
const paidLabels = ['meta_duo01','meta_duo02','meta_duo01_tryon','meta_duo02_tryon','meta_duo03_tryon','meta_duo04_tryon','tt_duo01','tt_duo02'];
const creatives = [...paidLabels,...freeLabels,'other','demo'];
const levels = new Map([['view',1], ['configure',2], ['select',2],
  ['preview_open',2], ['preview_ready',2], ['checkout',3], ['error',3], ['redirect',4]]);
// Track each actual event separately. A late redirect can arrive before a
// checkout click or without it, and must never fabricate earlier observations.
const bits = {view:1,configure:2,checkout:4,redirect:8,preview_open:16,preview_ready:32};
const idleMs = 30 * 60 * 1000;
const dayMs = 86400000;
const calendar = new Intl.DateTimeFormat('en-CA',{ timeZone:'America/Los_Angeles', year:'numeric',month:'2-digit',day:'2-digit' });
function day(ms) {
  const parts = Object.fromEntries(calendar.formatToParts(ms).map(p => [p.type,p.value]));
  return [parts.year,parts.month,parts.day].join('-');
}
function shift(date, n) {
  return new Date(Date.parse(date+'T00:00:00Z') + n*dayMs).toISOString().slice(0,10);
}
// Pacific midnight expressed in UTC, including on short and long DST days.
function midnight(date) {
  const seven = Date.parse(date+'T07:00:00Z');
  return new Date(day(seven) === date ? seven : seven+3600000).toISOString();
}
function classify(source,medium,campaign,content) {
  if (campaign === 'pets_us_free') {
    const channel = freeChannels.get(content);
    return channel && channel[0] === source && channel[1] === medium ? content : 'other';
  }
  if (campaign !== 'pets_us_2612' || medium !== 'paid_social' || !paidLabels.includes(content)) return 'other';
  return (source === 'meta' && content.startsWith('meta_')) ||
    (source === 'tiktok' && content.startsWith('tt_')) ? content : 'other';
}
const ignored = /bot\b|crawler|spider|headless|facebookexternalhit|facebookcatalog|meta-external|preview|prerender|lighthouse|curl\/|wget\/|^node$|python-|uptimerobot|pingdom|monitoring|httpclient/i;
function skip(headers) {
  return headers.dnt === '1' || headers['sec-gpc'] === '1' ||
    /prefetch|prerender/i.test([headers.purpose,headers['sec-purpose'],headers['x-purpose']].join(' ')) ||
    ignored.test(headers['user-agent'] || '');
}
function delivery(req) {
  if (req.method !== 'GET' || skip(req.headers)) return;
  const [path] = req.url.split('?',1);
  if (path === '/pets/api/config') {
    const ad = req.headers['x-pet-entry'];
    if (creatives.includes(ad)) return {ad,kind:'loads'};
    return;
  }
  if (path !== '/pets/' && path !== '/pets/index.html') return;
  if (req.headers['sec-fetch-dest'] && req.headers['sec-fetch-dest'] !== 'document') return;
  const q = new URL(req.url,'https://store.invalid').searchParams;
  if (path === '/pets/' && q.size === 5 && q.get('qa') === 'funnel' &&
      q.get('utm_source') === 'meta' && q.get('utm_medium') === 'paid_social' &&
      q.get('utm_campaign') === 'pets_us_2612' && q.get('utm_content') === 'meta_duo02')
    return {ad:'demo',kind:'responses'};
  for (const [key,value] of q) {
    if (/^(token|session_id|order|checkout|qa|qa_only|test|internal|preview|debug|sandbox)$/i.test(key) ||
        (/^(utm_\w+|mode)$/i.test(key) && /(^|[\s._-])(test|qa|internal|sandbox|checkout_check)([\s._-]|$)/i.test(value))) return;
  }
  const only = k => q.getAll(k).length === 1 ? q.get(k).trim() : '';
  const source = only('utm_source').toLowerCase(), campaign = only('utm_campaign');
  return { ad:classify(source,only('utm_medium').toLowerCase(),campaign,only('utm_content')),kind:'responses' };
}
function validEvent(data) {
  return !!data && typeof data === 'object' && !Array.isArray(data) && Object.keys(data).length === 3 &&
    typeof data.visit === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(data.visit) &&
    creatives.includes(data.ad) && levels.has(data.step);
}
const schema = `
CREATE TABLE IF NOT EXISTS pet_shop_counter (
  day TEXT NOT NULL, ad TEXT NOT NULL, responses INTEGER NOT NULL DEFAULT 0,
  loads INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(day,ad)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS pet_shop_visit (
  digest BLOB PRIMARY KEY, ad TEXT NOT NULL, day TEXT NOT NULL, last_ms INTEGER NOT NULL,
  stage INTEGER NOT NULL, selected INTEGER NOT NULL, has_error INTEGER NOT NULL, seen INTEGER
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS pet_shop_visit_day ON pet_shop_visit(day,ad);
CREATE TABLE IF NOT EXISTS pet_shop_return (
  order_id TEXT PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE, observed_ms INTEGER NOT NULL
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS pet_shop_start (singleton INTEGER PRIMARY KEY CHECK(singleton=1), since TEXT NOT NULL);
`;
function base(ad) {
  return {ad,responses:0,loads:0,views:0,configure:0,select:0,checkout:0,redirect:0,errors:0,
    dropView:0,dropConfigure:0,dropCheckout:0,active:0,orders:0,sessions:0,waiting:0,
    cancels:0,paid:0,refunded:0,netCents:0,
    previewOpen:0,previewReady:0,previewOrders:0,previewSessions:0,previewPaid:0,previewNetCents:0};
}
function openFunnel(sql, now=Date.now) {
  sql.exec(schema);
  // NULL is the legacy cohort, which kept only the furthest stage.
  if (!sql.prepare('PRAGMA table_info(pet_shop_visit)').all().some(c=>c.name==='seen'))
    sql.exec('ALTER TABLE pet_shop_visit ADD COLUMN seen INTEGER');
  sql.prepare('INSERT OR IGNORE INTO pet_shop_start VALUES(1,?)').run(new Date(now()).toISOString());
  const count = sql.prepare(`INSERT INTO pet_shop_counter(day,ad,responses,loads) VALUES(?,?,?,?)
    ON CONFLICT(day,ad) DO UPDATE SET responses=responses+excluded.responses,loads=loads+excluded.loads`);
  const write = sql.prepare(`INSERT INTO pet_shop_visit(digest,ad,day,last_ms,stage,selected,has_error,seen)
    VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(digest) DO UPDATE SET
      seen=seen | excluded.seen,
      last_ms=max(last_ms,excluded.last_ms),stage=max(stage,excluded.stage),
      selected=max(selected,excluded.selected),has_error=max(has_error,excluded.has_error)
    WHERE pet_shop_visit.ad=excluded.ad`);
  let nextCleanup = 0;
  function prune() {
    const t = now();
    if (t < nextCleanup) return;
    const cutoff = shift(day(t),-29);
    sql.prepare('DELETE FROM pet_shop_visit WHERE day < ?').run(cutoff);
    sql.prepare('DELETE FROM pet_shop_counter WHERE day < ?').run(cutoff);
    sql.prepare('DELETE FROM pet_shop_return WHERE observed_ms < ?').run(t - 30*dayMs);
    nextCleanup = Math.min(t+3600000, Date.parse(midnight(shift(day(t),1))));
  }
  function served(info) {
    if (!info || !creatives.includes(info.ad) || !['responses','loads'].includes(info.kind)) return;
    prune();
    count.run(day(now()),info.ad,Number(info.kind==='responses'),Number(info.kind==='loads'));
  }
  function event(data) {
    if (!validEvent(data)) return false;
    prune();
    const t = now();
    // No contact fields, order references, URLs, click IDs, IPs or browser IDs.
    write.run(createHash('sha256').update(data.visit).digest(),data.ad,day(t),t,levels.get(data.step),
      Number(data.step==='select'),Number(data.step==='error'),bits[data.step] || 0);
    return true;
  }
  function returned(row) {
    if (row.payment_status !== 'unpaid' || !row.checkout_session_id?.startsWith('cs_live_')) return;
    prune();
    sql.prepare('INSERT OR IGNORE INTO pet_shop_return(order_id,observed_ms) VALUES(?,?)').run(row.id,now());
  }
  function report(days,offset) {
    prune();
    return readReport(sql,days,offset,now);
  }
  return {served,event,returned,report};
}

// Scheduled read-only reports share this exact aggregation. No counters are
// initialized or pruned by the reader. Missing tables must surface as errors.
function readReport(sql,days,offset,now=Date.now) {
  const since = sql.prepare('SELECT since FROM pet_shop_start WHERE singleton=1').get().since;
  const t = now(), to = shift(day(t),-offset), from = shift(to,1-days);
  const rows = new Map(creatives.map(ad=>[ad,base(ad)]));
  for (const c of sql.prepare(`SELECT ad,sum(responses) AS responses,sum(loads) AS loads
          FROM pet_shop_counter WHERE day BETWEEN ? AND ? GROUP BY ad`).all(from,to)) {
    Object.assign(rows.get(c.ad),c);
  }
  // Cohort by first event day. Late retries do not move a visit backwards.
  const visits = sql.prepare(`SELECT ad,
    sum(coalesce((seen & ${bits.view})!=0,1)) AS views,
    sum(coalesce((seen & ${bits.configure})!=0,stage>=2)) AS configure,
    sum(selected) AS "select",
    sum(coalesce((seen & ${bits.preview_open})!=0,0)) AS previewOpen,
    sum(coalesce((seen & ${bits.preview_ready})!=0,0)) AS previewReady,
    sum(coalesce((seen & ${bits.checkout})!=0,stage>=3)) AS checkout,
    sum(coalesce((seen & ${bits.redirect})!=0,stage>=4)) AS redirect,
    sum(has_error) AS errors,sum(stage=1 AND last_ms<=?) AS dropView,
    sum(stage=2 AND last_ms<=?) AS dropConfigure,sum(stage=3 AND last_ms<=?) AS dropCheckout,
    sum(stage<4 AND last_ms>?) AS active FROM pet_shop_visit WHERE day BETWEEN ? AND ? GROUP BY ad`);
  const cutoff=t-idleMs;
  for (const v of visits.all(cutoff,cutoff,cutoff,cutoff,from,to)) Object.assign(rows.get(v.ad),v);
  // Select only fixed labels and verified financial facts. A cancel return
  // never changes an order and stops counting as unpaid once the buyer pays.
  const orders = sql.prepare(`SELECT json_extract(data,'$.utm_source') AS src,
    json_extract(data,'$.utm_medium') AS medium,json_extract(data,'$.utm_campaign') AS campaign,
    json_extract(data,'$.utm_content') AS creative,payment_status AS status,
    json_type(data,'$.previewed')='true' AS previewed,
    checkout_session_id IS NOT NULL AS has_session,r.order_id IS NOT NULL AS returned,
    payment_total AS total,json_extract(data,'$._payment.refundedCents') AS refunded
    FROM orders AS o LEFT JOIN pet_shop_return AS r ON r.order_id=o.id
    WHERE created_at>=? AND created_at<? AND json_extract(data,'$.flow')='pay_first'
      AND (checkout_session_id IS NULL OR substr(checkout_session_id,1,8)='cs_live_')`);
  for (const o of orders.iterate(midnight(from),midnight(shift(to,1)))) {
    const demo = o.campaign==='qa_only' && o.creative==='demo_meta_duo02' &&
      o.src==='meta' && o.medium==='paid_social';
    if (!demo && (/^(qa_only|checkout_check|internal|test)$/i.test(o.campaign || '') || o.src==='internal')) continue;
    const row = rows.get(demo ? 'demo' : classify(o.src,o.medium,o.campaign,o.creative));
    // The storefront only marks orders that followed a rendered preview.
    // This is an order subset, never a join to an anonymous visit or proof of payment.
    row.orders++;
    if (o.previewed) row.previewOrders++;
    if (!o.has_session) continue;
    row.sessions++;
    if (o.previewed) row.previewSessions++;
    if (o.status === 'paid' || o.status === 'partially_refunded') {
      const net = Math.max(0,(o.total||0)-(o.refunded||0));
      row.paid++;
      row.netCents+=net;
      if (o.previewed) {
        row.previewPaid++;
        row.previewNetCents+=net;
      }
    } else if (o.status === 'refunded') row.refunded++;
    else if (o.status === 'unpaid') { row.waiting++; if (o.returned) row.cancels++; }
  }
  const all = base('all');
  for (const row of rows.values()) {
    if (row.ad==='demo') continue;
    for (const k of Object.keys(all)) if (k!=='ad') all[k]+=row[k];
  }
  return {from,to,since,asOf:new Date(t).toISOString(),rows:[all,...rows.values()]};
}
module.exports = {openFunnel,readReport,delivery,skip,validEvent,freeLabels};
