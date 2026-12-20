'use strict';

const path = require('node:path');
const { Worker, isMainThread, workerData, parentPort } = require('node:worker_threads');
const { readReport, freeLabels } = require('./funnel');
const { reportBucket } = require('./s3');

const ads = ['all','meta_duo01_tryon','meta_duo02_tryon','meta_duo03_tryon','meta_duo04_tryon','meta_duo01','meta_duo02','tt_duo01','tt_duo02',...freeLabels,'other'];
const fields = ('responses loads views configure select previewOpen previewReady checkout errors redirect ' +
  'dropView dropConfigure dropCheckout active orders sessions waiting cancels paid refunded netCents ' +
  'previewOrders previewSessions previewPaid previewNetCents').split(' ');
const days = 14;
const interval = 10 * 60 * 1000;
const calendar = new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'});

function localDate(at) {
  const p = Object.fromEntries(calendar.formatToParts(at).map(part => [part.type,part.value]));
  return [p.year,p.month,p.day].join('-');
}

function check(ok) {
  if (!ok) throw new Error('Incomplete or stale report');
}

// Both writer and reader project onto this same allowlist. No arbitrary
// labels, order identifiers, visit hashes, URL parameters or customer data.
function project(input, now) {
  const {at,since} = input;
  check(typeof since === 'string' && new Date(since).toISOString() === since);
  check(input.version === 1 && Number.isSafeInteger(at) && at <= now + 30000 &&
    now - at <= interval + 300000 && localDate(at) === localDate(now));
  check(Array.isArray(input.daily) && input.daily.length === days);
  const midnight = Date.parse(localDate(at)+'T00:00:00Z');
  const daily = input.daily.map(({from,to,rows},i) => {
    check(from === to && from === new Date(midnight-i*86400000).toISOString().slice(0,10));
    const counters = ads.map(ad => {
      const matches = rows.filter(r => r.ad === ad);
      check(matches.length === 1);
      const row = {ad};
      for (const k of fields) {
        const value = matches[0][k];
        check(Number.isSafeInteger(value) && value >= 0);
        row[k] = value;
      }
      return row;
    });
    return {from,to,rows:counters};
  });
  return {version:1,at,since,daily};
}

function snapshot(db, at = Date.now()) {
  const daily = Array.from({length:days},(_,i) => readReport(db,1,i,() => at));
  return project({version:1,at,since:daily[0].since,daily},at);
}

function enabled(env) {
  return env.RAILWAY_ENVIRONMENT_NAME === 'production' && env.RAILWAY_SERVICE_NAME === 'film-shop-management'
    && env.PET_ORDERS_MODE === 'live' && env.PET_STOREFRONT_ENABLED === 'true'
    && env.PET_S3_ENABLED === 'true' && !!env.PET_S3_ENCRYPTION_KEY
    && env.PET_REPORT_SNAPSHOT !== 'off' && path.isAbsolute(env.DATA_DIR || '');
}

async function publish(env) {
  check(enabled(env));
  const storage = reportBucket(env);
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(path.join(env.DATA_DIR,'pet-orders','orders.sqlite'),{readOnly:true});
  let summary;
  try {
    db.exec('PRAGMA query_only=ON; PRAGMA busy_timeout=100; BEGIN');
    summary = snapshot(db);
    db.exec('ROLLBACK');
  } finally { db.close(); }
  await storage.write(Buffer.from(JSON.stringify(summary)));
}

// Run off the request thread and close SQLite before doing any network I/O.
// Never retry in a tight loop or hold up payments, shutdown or startup.
function startSnapshots() {
  if (!isMainThread || !enabled(process.env)) return;
  function tick() {
    // Align with clock boundaries so a new Pacific day becomes available
    // promptly. Skip a too-close boundary after a restart.
    const retry = () => {
      const remaining = interval - Date.now() % interval;
      const delay = remaining < 30000 && localDate(Date.now()) === localDate(Date.now()+remaining)
        ? remaining+interval : remaining;
      setTimeout(tick,delay+500).unref();
    };
    let worker;
    try { worker = new Worker(__filename,{workerData:'pet-summary'}); }
    catch { console.warn('Pet report worker unavailable.'); return retry(); }
    let saved = false;
    const limit = setTimeout(() => worker.terminate().catch(()=>{}),30000).unref();
    worker.once('message',result => { saved = result === true; });
    worker.once('error',() => { saved = false; });
    worker.once('exit',() => {
      clearTimeout(limit);
      if (!saved) console.warn('Pet report refresh unavailable.');
      retry();
    });
    worker.unref();
  }
  setTimeout(tick,10000).unref();
}
if (!isMainThread && workerData === 'pet-summary') {
  publish(process.env).then(() => parentPort.postMessage(true),() => parentPort.postMessage(false));
}

module.exports = { snapshot, project, startSnapshots, enabled };
