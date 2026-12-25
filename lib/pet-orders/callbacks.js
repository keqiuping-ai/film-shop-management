'use strict';

// Manual callbacks only. This queue is independent of orders, advertising,
// SMS leads and the payment / customer notification workflows.
const { createHmac, randomUUID } = require('node:crypto');
const { z } = require('zod');

const DAY = 86400000;
// "This is my number. I’d like a QUAD team member to call me once about my pet decals."
const CONSENT = 'one-manual-pet-callback-v1';
const request = z.object({
  consent: z.literal(true),
  phone: z.string().trim().min(1).max(32),
  entry: z.enum(['home', 'checkout', 'preview']),
  coverage: z.enum(['driver', 'passenger', 'both']).optional(),
  template: z.enum(['portrait', 'retro', 'pop', 'tribute']).optional(),
}).strict();
const completed = z.object({ status: z.literal('done') }).strict();

function usPhone(input) {
  if (!/^\+?[0-9 ().-]+$/.test(input)) return null;
  const compact = input.replace(/[ ().-]/g, '');
  if (!/^(?:\+?1)?[2-9][0-9]{9}$/.test(compact)) return null;
  const p = require('libphonenumber-js/max').parsePhoneNumberFromString(compact, { defaultCountry:'US', extract:false });
  if (p?.country !== 'US' || !p.isValid() ||
      !['FIXED_LINE', 'FIXED_LINE_OR_MOBILE', 'MOBILE', 'VOIP'].includes(p.getType())) return null;
  return p.number;
}

// A completed request may be less than a day old when its 30-day contact
// retention expires. Only a keyed, one-day throttle needs to survive that gap.
function cooldown(phone) {
  return 'pet-callback:' + createHmac('sha256',process.env.PET_GATEWAY_SECRET)
    .update('pet-callback:' + phone).digest('hex');
}

function createCallbacks(sql, { ApiError, readJson, json }) {
  sql.exec(`
    CREATE TABLE IF NOT EXISTS pet_callbacks (
      seq INTEGER PRIMARY KEY AUTOINCREMENT,
      id TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      consent_version TEXT NOT NULL,
      entry TEXT NOT NULL, coverage TEXT, template TEXT,
      created_ms INTEGER NOT NULL, handled_ms INTEGER
    );
    CREATE UNIQUE INDEX IF NOT EXISTS pet_callbacks_pending ON pet_callbacks(phone) WHERE handled_ms IS NULL;
    CREATE INDEX IF NOT EXISTS pet_callbacks_age ON pet_callbacks(created_ms);
  `);
  const purge = sql.prepare('DELETE FROM pet_callbacks WHERE created_ms <= ?');
  function prune() {
    purge.run(Date.now() - 30 * DAY);
    sql.prepare("DELETE FROM rate_limits WHERE key GLOB 'pet-callback:*' AND reset_at <= ?").run(Math.floor(Date.now()/1000));
  }
  prune();
  setInterval(() => {
    try { prune(); } catch { console.warn('Pet callback expiry unavailable'); }
  }, 3600000).unref();

  async function submit(req) {
    const parsed = request.safeParse(await readJson(req,512));
    if (!parsed.success) throw new ApiError(400,'invalid_callback','Please confirm your callback request.');
    const { entry, coverage, template } = parsed.data;
    const phone = usPhone(parsed.data.phone);
    if (!phone) throw new ApiError(400,'invalid_phone','Please enter a valid US phone number.');
    prune();
    const now = Date.now();
    // A single SQLite write serializes concurrent submissions. Repeated requests
    // return exactly the same public response and never extend consent.
    sql.prepare(`INSERT INTO pet_callbacks(id,phone,consent_version,entry,coverage,template,created_ms)
      SELECT ?,?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM rate_limits WHERE key=? AND reset_at>?)
      ON CONFLICT(phone) WHERE handled_ms IS NULL DO NOTHING`)
      .run(randomUUID(),phone,CONSENT,entry,coverage || null,template || null,now,cooldown(phone),Math.floor(now/1000));
    return json({ok:true});
  }

  function list(params) {
    const countOnly = params.get('count') === '1' && params.size === 1;
    const status = params.get('status') ?? 'pending';
    const limit = params.get('limit') ?? '50';
    const cursor = params.get('cursor') ?? String(Number.MAX_SAFE_INTEGER);
    if (!countOnly && (
      [...params.keys()].some(k=>!['status','limit','cursor'].includes(k) || params.getAll(k).length !== 1) ||
      !['pending','done','all'].includes(status) || !/^[1-9]\d{0,2}$/.test(limit) || Number(limit)>100 ||
      !/^[1-9]\d{0,15}$/.test(cursor) || !Number.isSafeInteger(Number(cursor))
    )) throw new ApiError(400,'invalid_query','Invalid callback filters.');
    prune();
    const pendingCount = sql.prepare('SELECT count(*) AS n FROM pet_callbacks WHERE handled_ms IS NULL').get().n;
    if (countOnly) return json({pendingCount});
    const filter = status==='all' ? '' : status==='pending' ? 'AND handled_ms IS NULL' : 'AND handled_ms IS NOT NULL';
    const rows = sql.prepare(`SELECT seq,id,
      CASE WHEN handled_ms IS NULL THEN phone ELSE substr(phone,-4) END AS phone,
      entry,coverage,template,created_ms,handled_ms
      FROM pet_callbacks WHERE seq < ? ${filter} ORDER BY seq DESC LIMIT ?`).all(Number(cursor),Number(limit)+1);
    const nextCursor = rows.length > Number(limit) ? String(rows[Number(limit)-1].seq) : null;
    const callbacks = rows.slice(0,Number(limit)).map(({seq,created_ms,handled_ms,...row}) => ({
      ...row, createdAt:new Date(created_ms).toISOString(), status:handled_ms===null?'pending':'done',
      handledAt:handled_ms===null?null:new Date(handled_ms).toISOString()
    }));
    return json({pendingCount,callbacks,nextCursor});
  }

  async function done(id,req) {
    if (!completed.safeParse(await readJson(req,64)).success)
      throw new ApiError(400,'invalid_status','Invalid callback status.');
    prune();
    const now = Date.now();
    sql.exec('BEGIN IMMEDIATE');
    try {
      const row = sql.prepare('UPDATE pet_callbacks SET handled_ms=? WHERE id=? AND handled_ms IS NULL RETURNING phone').get(now,id);
      if (row) {
        sql.prepare('INSERT OR REPLACE INTO rate_limits(key,count,reset_at) VALUES (?,1,?)')
          .run(cooldown(row.phone), Math.ceil((now + DAY)/1000));
      } else if (!sql.prepare('SELECT 1 FROM pet_callbacks WHERE id=?').get(id)) {
        throw new ApiError(404,'not_found','Callback request not found.');
      }
      sql.exec('COMMIT');
    } catch (error) {
      sql.exec('ROLLBACK');
      throw error;
    }
    return json({ok:true});
  }
  return { submit, list, done };
}

module.exports = { createCallbacks };
