"use strict";

const { createHash, randomUUID } = require("node:crypto");

const LEASE = 120000;
const RETRY = [60000, 300000, 1800000, 7200000];
const hash = (value) => createHash("sha256").update(value).digest("hex");
const orderId = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const sitePattern = /^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/pets)?$/;

function recipientStamp(id, email) {
  if (
    !orderId.test(id) ||
    typeof email !== "string" ||
    email.length > 254 ||
    !/^[a-z0-9_+.%'-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email)
  )
    return null;
  const domain = email.split("@")[1];
  if (/(^|\.)(?:example\.(?:com|org|net)|invalid|test|localhost|example)$/.test(domain)) return null;
  return hash(["pet-notice-v1", id, email].join("\n"));
}

// Legacy orders enroll at creation. Pay-first orders have no email until a verified
// Stripe payment. Only the initial live transition of an eligible draft may enroll.
const schema = `
SAVEPOINT pet_notice_schema;
CREATE TABLE IF NOT EXISTS pet_notice_enrollment (
  order_id TEXT PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
  stamp TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS pet_notices (
  id INTEGER PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES pet_notice_enrollment(order_id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  revision TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT 'queued',
  attempts INTEGER NOT NULL DEFAULT 0,
  due INTEGER NOT NULL DEFAULT (unixepoch()*1000),
  updated INTEGER NOT NULL DEFAULT (unixepoch()*1000),
  lease TEXT, until_ms INTEGER,
  reason TEXT,
  UNIQUE(order_id,kind,revision)
);
CREATE INDEX IF NOT EXISTS pet_notices_due ON pet_notices(state,due);
CREATE TRIGGER IF NOT EXISTS pet_notice_enroll_v1 AFTER INSERT ON orders
WHEN NEW.status='awaiting_payment' AND NEW.payment_status='unpaid'
 AND length(json_extract(NEW.data,'$._notify'))=64
 AND json_extract(NEW.data,'$.consent')=1
 AND json_extract(NEW.data,'$.mode')='template'
BEGIN
  INSERT INTO pet_notice_enrollment(order_id,stamp)
  VALUES(NEW.id,json_extract(NEW.data,'$._notify'));
END;
CREATE TRIGGER IF NOT EXISTS pet_notice_checkout_v2 BEFORE UPDATE OF payment_status ON orders
WHEN OLD.status='awaiting_payment' AND OLD.payment_status='unpaid' AND NEW.payment_status='paid'
 AND OLD.checkout_session_id GLOB 'cs_live_*' AND NEW.checkout_session_id=OLD.checkout_session_id
 AND json_extract(OLD.data,'$.flow')='pay_first' AND json_extract(OLD.data,'$._noticePending')=1
 AND json_extract(OLD.data,'$._notify') IS NULL AND length(json_extract(NEW.data,'$._notify'))=64
BEGIN
  INSERT OR IGNORE INTO pet_notice_enrollment(order_id,stamp) VALUES(NEW.id,json_extract(NEW.data,'$._notify'));
END;
-- Replace the legacy four-event trigger on persistent volumes as well as new installs.
DROP TRIGGER IF EXISTS pet_notice_events_v1;
CREATE TRIGGER IF NOT EXISTS pet_notice_events_v3
AFTER UPDATE OF payment_status,status,latest_proof_id ON orders
WHEN NEW.payment_status='paid' AND NEW.checkout_session_id GLOB 'cs_live_*'
 AND EXISTS(SELECT 1 FROM pet_notice_enrollment WHERE order_id=NEW.id)
BEGIN
  INSERT OR IGNORE INTO pet_notices(order_id,kind)
    SELECT NEW.id,'confirmation' WHERE OLD.payment_status='unpaid';
  INSERT OR IGNORE INTO pet_notices(order_id,kind,revision)
    SELECT NEW.id,'proof',NEW.latest_proof_id
    WHERE NEW.status='awaiting_approval' AND NEW.latest_proof_id IS NOT NULL
      AND NEW.latest_proof_id IS NOT OLD.latest_proof_id;
END;
RELEASE pet_notice_schema;`;

function checkOrder(row, job) {
  // A pre-existing queue may still contain other kinds after a release.
  if (!["confirmation", "proof"].includes(job.kind)) return "notice_disabled";
  if (
    !row ||
    row.payment_status !== "paid" ||
    !/^cs_live_[a-zA-Z0-9_]+$/.test(row.checkout_session_id) ||
    !Number.isSafeInteger(row.payment_total) ||
    !row.subtotal ||
    row.payment_total < row.subtotal ||
    ![
      "photos_under_review",
      "designing",
      "awaiting_approval",
      "approved",
      "in_production",
      "shipped",
      "completed",
    ].includes(row.status)
  )
    return "inactive_order";
  const d = JSON.parse(row.data);
  if (
    (d.consent !== true && !(d.flow === "pay_first" && d.deferPhotos === true &&
      job.kind === "confirmation")) ||
    d.mode !== "template" ||
    !row.stamp ||
    d._notify !== row.stamp ||
    recipientStamp(row.id, d.email) !== row.stamp ||
    d.utm_campaign?.toLowerCase() === "qa_only"
  )
    return "recipient_changed";
  if (
    job.kind === "proof" &&
    (row.latest_proof_id !== job.revision ||
      row.status !== "awaiting_approval" ||
      row.approved_proof_id ||
      d.deferPhotos ||
      !row.proof_exists)
  )
    return "proof_superseded";
  if (job.kind === "confirmation" && ["shipped", "completed"].includes(row.status)) return "already_shipped";
  return null;
}

function message(job, row, link) {
  const d = JSON.parse(row.data);
  const ref = "QUAD " + row.id.slice(0, 8).toUpperCase();
  const payment = job.kind === "confirmation";
  const doors = d.coverage === "both" ? "one straight-on photo of each front door" : "a straight-on photo of the selected front door";
  const summary = payment
    ? "We received your payment of $" + (row.payment_total / 100).toFixed(2) + " USD. No additional payment is needed."
    : "Your latest design is ready to review. Please check the pet portraits, spelling, size and placement" +
      (d.coverage === "both" ? " on both front doors." : ".");
  const next = payment
    ? (d.deferPhotos
      ? "Upload a clear photo of each pet and " + doors + ". Enter the year, make, model and color of your vehicle, then select “Save photos and vehicle details”."
      : "Your photos and vehicle details are saved. We’ll email you when your design is ready to review.")
    : "Open the proof at full size. If everything looks right, tick the approval box and select “Approve final proof”. If you want changes, reply to this email before approving.";
  const action = payment ? (d.deferPhotos ? "Upload photos and vehicle details" : "View your order") : "Review your latest design";
  return {
    subject: (payment ? "Payment received for your pet decal" : "Your pet decal proof is ready") + " · " + ref,
    text: [summary, next, action + "\n" + link,
      "We print only after you approve the latest proof.",
      "Keep this link private. Anyone with it can view your photos and approve the artwork.",
      "Questions? Reply to this email and include " + ref + ".", "QUAD Film"].join("\n\n"),
  };
}

function createNotifications({
  sql,
  enabled = false,
  send,
  orderLink,
  siteOrigin,
  autoStart = true,
  now = Date.now,
}) {
  const active =
    enabled === true &&
    typeof send === "function" &&
    typeof orderLink === "function" &&
    typeof siteOrigin === "string" &&
    sitePattern.test(siteOrigin);
  try { sql.exec(schema); } catch (error) {
    try { sql.exec("ROLLBACK TO pet_notice_schema; RELEASE pet_notice_schema;"); } catch {}
    throw error;
  }
  const statusQuery = sql.prepare(
    "SELECT kind,revision,state,attempts,updated,reason FROM pet_notices WHERE order_id=? ORDER BY id DESC LIMIT 20",
  );
  const get = sql.prepare(
    "SELECT o.*,e.stamp, EXISTS(SELECT 1 FROM order_files f WHERE f.order_id=o.id AND f.id=o.latest_proof_id AND f.kind='proof') AS proof_exists FROM orders o JOIN pet_notice_enrollment e ON e.order_id=o.id WHERE o.id=?",
  );
  const claim = sql.prepare(
    "UPDATE pet_notices SET state='leased',lease=?,until_ms=?,updated=? WHERE id=(SELECT id FROM pet_notices WHERE state IN ('queued','retry') AND due<=? ORDER BY due,id LIMIT 1) RETURNING *",
  );
  const markSending = sql.prepare(
    "UPDATE pet_notices SET state='sending', attempts=attempts+1, updated=?, until_ms=? WHERE id=? AND state='leased' AND lease=? AND until_ms>?",
  );
  const finish = sql.prepare(
    "UPDATE pet_notices SET state=?,reason=?,updated=?,due=?,lease=NULL,until_ms=NULL WHERE id=? AND lease=?",
  );
  let timer,
    running,
    closed = false;

  async function deliver(job) {
    const done = (state, reason = null, due = 0) => finish.run(state, reason, now(), due, job.id, job.lease);
    const initial = get.get(job.order_id);
    const skip = checkOrder(initial, job);
    if (skip) return done("skipped", skip);
    const link = await orderLink(initial);
    const prefix = siteOrigin + "/#order=" + job.order_id + "&token=";
    const token = typeof link === "string" && link.startsWith(prefix) ? link.slice(prefix.length) : "";
    // Re-read after any async work. No gap between checking state and dispatch.
    const row = get.get(job.order_id);
    const stale = checkOrder(row, job);
    if (stale || closed) return closed ? done("queued", null, job.due) : done("skipped", stale);
    if (!/^[a-f0-9]{64}$/.test(token) || hash(token) !== row.access_token_hash)
      return done("review", "link_mismatch");
    const { subject, text } = message(job, row, link);
    const to = JSON.parse(row.data).email;
    const key = hash(["pet-mail", job.order_id, job.kind, job.revision].join("\n"));
    const t = now();
    if (!markSending.run(t, t + LEASE, job.id, job.lease, t).changes) return;
    let timeout, result;
    try {
      result = await Promise.race([
        send(to, subject, text, { idempotencyKey: key }),
        new Promise((resolve) => {
          timeout = setTimeout(() => resolve(null), 45000);
        }),
      ]);
    } finally {
      clearTimeout(timeout);
    }
    if (result?.ok === true) return done("accepted");
    // SMTP may have accepted the message before a timeout or crash. Never
    // automatically repeat an ambiguous send. The adapter must classify safe retries.
    if (result?.ok === false && (result.configured === false || result.retryable === true)) {
      const delay = RETRY[job.attempts];
      return delay ? done("retry", "temporary", now() + delay) : done("failed", "retry_limit");
    }
    if (result?.ok === false && result.retryable === false) return done("failed", "rejected");
    return done("review", "delivery_unknown");
  }

  async function run() {
    const t = now();
    sql
      .prepare(
        "UPDATE pet_notices SET state='queued',lease=NULL,until_ms=NULL,updated=? WHERE state='leased' AND until_ms<=?",
      )
      .run(t, t);
    sql
      .prepare(
        "UPDATE pet_notices SET state='review',reason='delivery_unknown',lease=NULL,until_ms=NULL,updated=? WHERE state='sending' AND until_ms<=?",
      )
      .run(t, t);
    for (let i = 0; i < 25 && !closed; i++) {
      const t = now();
      const job = claim.get(randomUUID(), t + LEASE, t, t);
      if (!job) break;
      try {
        await deliver(job);
      } catch {
        // Do not persist provider diagnostics. They can contain customer data or private links.
        finish.run("review", "delivery_unknown", now(), 0, job.id, job.lease);
      }
    }
  }

  function drain() {
    if (!active || closed) return Promise.resolve();
    if (!running)
      running = run().finally(() => {
        running = undefined;
      });
    return running;
  }
  if (active && autoStart) {
    timer = setInterval(() => {
      drain().catch(() => console.warn("Pet notification queue unavailable"));
    }, 5000);
    timer.unref();
  }
  return {
    enabled: active,
    marker: (id, email) => (active ? recipientStamp(id, email) : null),
    enrolled: (id) => active && !!get.get(id),
    status: (id) =>
      statusQuery.all(id).map(({ updated, ...r }) => ({ ...r, updatedAt: new Date(updated).toISOString() })),
    drain,
    close() {
      closed = true;
      clearInterval(timer);
      return running || Promise.resolve();
    },
  };
}
// Deployment-only check. There is no HTTP route or customer-supplied recipient.
// Persist the attempt before sending. A restart after an unknown SMTP result
// must never turn a single owner test into duplicate mail.
async function verifySender({sql, sender, authorizedId, verify, send, ready}) {
  if (typeof verify !== "function" || !sender) return "disabled";
  try {
    if (await verify(ready) !== true) return "unavailable";
  } catch { return "unavailable"; }
  if (!ready) return "awaiting_authorization";
  if (!authorizedId) return "verified";
  const match = /^([a-f0-9]{24}):([a-f0-9]{64})$/.exec(authorizedId);
  if (!match || hash(sender) !== match[2]) return "recipient_mismatch";
  sql.exec("CREATE TABLE IF NOT EXISTS pet_mail_check (id TEXT PRIMARY KEY, state TEXT NOT NULL)");
  const id = match[1];
  if (!sql.prepare("INSERT OR IGNORE INTO pet_mail_check(id,state) VALUES(?,'pending')").run(id).changes)
    return sql.prepare("SELECT state FROM pet_mail_check WHERE id=?").get(id)?.state || "review";
  let outcome = "review";
  try {
    const result = await send(sender, "QUAD Pet Decals · Delivery check " + id.slice(0,8).toUpperCase(),
      "This is the requested one-time QUAD Film email delivery check. No payment, order, customer data or private links are involved.");
    if (result?.ok === true) outcome = "accepted";
  } catch {}
  sql.prepare("UPDATE pet_mail_check SET state=? WHERE id=?").run(outcome,id);
  return outcome;
}
module.exports = { createNotifications, verifySender };
