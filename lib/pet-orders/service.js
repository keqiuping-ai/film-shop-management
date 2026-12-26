"use strict";
const { z } = require("zod");
const { createHmac } = require("node:crypto");
const { createNotifications, verifySender } = require("./notifications");
const { statfsSync } = require("node:fs");
const { Readable } = require("node:stream");
const { openPetStore } = require("./store");
const { customerRequest } = require("./gateway");
// Only the authenticated QUAD server can grant staff access.
// Stripe transport and signature verification stay in the host application.
module.exports = function createPetService({ dataDir, stripeFormRequest, stripeGetRequest, sendEmail, verifyEmail }) {
  const store = openPetStore(dataDir);
  const storage = () => store;
  const { sql } = store;
  // Optional, lazy counters must not affect checkout or fulfilment.
  const traffic = require('./funnel');
  let counter, retryAt = 0;
  function funnel() {
    if (!counter && Date.now() >= retryAt) {
      try { counter = traffic.openFunnel(sql); }
      catch { retryAt = Date.now()+60000; console.warn('Pet counters unavailable'); }
    }
    return counter;
  }
  function recordDelivery(info) {
    try { funnel()?.served(info); } catch { /* best effort */ }
  }
  const staff = new WeakSet();
  const owners = new WeakSet();
  const e = process.env;
  const replyTo = String(e.CUSTOMER_SERVICE_REPLY_TO_EMAIL || e.GMAIL_SMTP_USER || "")
    .trim()
    .toLowerCase();
  // A public support address must not change SMTP identity or redirect private order replies.
  const contact = String(e.PET_PUBLIC_CONTACT_EMAIL || replyTo).trim().toLowerCase();
  const sender = String(e.GMAIL_SMTP_USER || "")
    .trim()
    .toLowerCase();
  const origin = e.PET_SITE_ORIGIN;
  const linkKey = e.PET_ORDER_LINK_KEY || "";
  const mailReady = Boolean(
    sender &&
      sender === replyTo &&
      (e.PET_GMAIL_APP_PASSWORD || e.GMAIL_SMTP_APP_PASSWORD) &&
      /^[0-9a-f]{64}$/.test(linkKey),
  );
  // A private checkout link can be reissued to the original payer by the owner
  // independently of email enrollment. Only its digest is persisted.
  const linkReady = /^[0-9a-f]{64}$/.test(linkKey);
  const tokenFor = (id) =>
    createHmac("sha256", Buffer.from(linkKey, "hex"))
      .update("order-link-v1:" + id)
      .digest("hex");
  const mailRequested =
    e.PET_ORDERS_MODE === "live" &&
    e.STRIPE_SECRET_KEY?.startsWith("sk_live_") &&
    e.STRIPE_CUSTOMER_ORDER_LIVE_ENABLED === "true" &&
    e.PET_STOREFRONT_ENABLED === "true" && sender && sender === replyTo &&
    e.PET_EMAIL_ENABLED === "on_verify";
  const mailOptions = {
    sql,
    siteOrigin: origin,
    send: sendEmail,
    orderLink: (row) => origin + "/#order=" + row.id + "&token=" + tokenFor(row.id),
  };
  let notices = createNotifications(mailOptions);
  if (mailRequested) {
    const activate = async (attempt = 0) => {
      let outcome;
      try {
        outcome = await verifySender({sql, sender, verify:verifyEmail, send:sendEmail,
          ready:mailReady, authorizedId:e.PET_EMAIL_SELF_TEST_ID});
        if (mailReady && ["verified","accepted"].includes(outcome)) {
          const active = createNotifications({...mailOptions, enabled:true});
          if (active.enabled) {
            await notices.close();
            notices = active;
          } else outcome = "configuration_error";
        }
      } catch { outcome = "review"; }
      // Do not print addresses, SMTP diagnostics, credentials or order links.
      console.log("Pet mail verification " + outcome);
      if (outcome === "unavailable" && attempt < 3)
        setTimeout(() => activate(attempt+1), [30000,120000,600000][attempt]).unref();
    };
    void activate();
  }
  const isAdmin = (req) => staff.has(req);
  const shippingCents = 1995;
  // "both" is one set of two decals. Never multiply this amount by door or pet count.
  const legacyPrices = Object.freeze({ driver: 16900, passenger: 16900, both: 20000 });
  // Only new pay-first drafts use the current offer. Existing payments and
  // refunds are always validated against their own stored subtotal.
  const pricesCents = Object.freeze({ driver: 6900, passenger: 6900, both: 9900 });
  const cloud = Boolean(store.bucket.remote);
  const cloudGB = Number(process.env.PET_S3_MAX_GB || 50);
  const validCloudLimit = Number.isInteger(cloudGB) && cloudGB > 0 && cloudGB <= 50;
  const maxBytes = cloud ? (validCloudLimit ? cloudGB * 1000 ** 3 : 0) : 512 * 1024 ** 2;
  // Last line of defense at commit time, including simultaneous writes on separate connections.
  // The quota is based on indexed photo bytes, not a provider billing guarantee.
  sql.exec(`CREATE TEMP TRIGGER IF NOT EXISTS pet_photo_quota BEFORE INSERT ON order_files
    WHEN NEW.size + 32 + (SELECT coalesce(sum(size+32),0) FROM order_files) > ${maxBytes}
    BEGIN SELECT RAISE(ABORT, 'PET_PHOTO_QUOTA'); END;`);
  const reserved = new WeakMap();
  const reserve = 1024 ** 3;
  let inFlight = 0;
  function capacity(req) {
    const disk = statfsSync(dataDir);
    const used = sql.prepare("SELECT coalesce(sum(size+32),0) AS bytes FROM order_files").get().bytes;
    // Preserve free space for all existing ledgers even with photos off volume.
    const free = disk.bavail * disk.bsize - reserve;
    if (free < 16 * 1024 ** 2) return 0;
    const remaining = cloud ? maxBytes - used : Math.min(maxBytes - used, free);
    return remaining - inFlight + (reserved.get(req) || 0);
  }
  // UUIDv7 keeps older v4 receipt links on the original storefront.
  function orderId() {
    const time = Date.now().toString(16).padStart(12, "0");
    const random = crypto.randomUUID();
    return time.slice(0, 8) + "-" + time.slice(8) + "-7" + random.slice(15);
  }
  const publicShop = (req) => req.headers.get("x-pet-public") === "1";
  const standalone = e.PET_STOREFRONT_ENABLED === "true" && origin?.endsWith("/pets");
  function config(req) {
    const e = process.env;
    const site = e.PET_SITE_ORIGIN || "";
    const gatewayReady = Boolean(
      e.PET_GATEWAY_SECRET?.length >= 32 || (e.NODE_ENV === "test" && e.PET_TEST_LOCAL === "true"),
    );
    const key = e.STRIPE_SECRET_KEY || "";
    const live =
      e.PET_ORDERS_MODE === "live" &&
      e.STRIPE_CUSTOMER_ORDER_LIVE_ENABLED === "true" &&
      key.startsWith("sk_live_");
    const sandbox = e.PET_ORDERS_MODE === "test" && key.startsWith("sk_test_");
    const checkoutReady = Boolean(
      (live || sandbox) &&
        e.STRIPE_CUSTOMER_ORDER_WEBHOOK_SECRET &&
        /^https:\/\/[a-z0-9.-]+(?:\/pets)?$/.test(site),
    );
    // A private preview cannot create a second intake path once the standalone shop takes over.
    const first = publicShop(req) || (isAdmin(req) && standalone);
    const legacyReadOnly = standalone && !first;
    const commerce = isAdmin(req) ? (!standalone || e.PET_STOREFRONT_COMMERCE === "true")
                                 : req.headers.get("x-pet-commerce") === "true";
    const paymentsEnabled = checkoutReady && commerce && !legacyReadOnly;
    return {
      payFirst: !!first,
      pricesCents: first ? pricesCents : legacyPrices,
      paymentsEnabled,
      live: paymentsEnabled && live,
      acceptingOrders: !legacyReadOnly && (!first || paymentsEnabled) && gatewayReady && capacity(req) >= MAX_BODY,
      emailEnabled: notices.enabled && paymentsEnabled,
      ...(isAdmin(req)
        ? {
            mailReady,
            storageMode: cloud ? "cloud" : "local",
            storageLimit: maxBytes,
            storageUsed: sql.prepare("SELECT coalesce(sum(size+32),0) AS bytes FROM order_files").get().bytes,
          }
        : {}),
      shippingCents,
      contactEmail: z.string().email().safeParse(contact).success ? contact : null,
    };
  }
  const MAX_FILE = 10 * 1024 * 1024;
  const MAX_BODY = 70 * 1024 * 1024;
  const states = [
    "AL",
    "AK",
    "AZ",
    "AR",
    "CA",
    "CO",
    "CT",
    "DE",
    "DC",
    "FL",
    "GA",
    "HI",
    "ID",
    "IL",
    "IN",
    "IA",
    "KS",
    "KY",
    "LA",
    "ME",
    "MD",
    "MA",
    "MI",
    "MN",
    "MS",
    "MO",
    "MT",
    "NE",
    "NV",
    "NH",
    "NJ",
    "NM",
    "NY",
    "NC",
    "ND",
    "OH",
    "OK",
    "OR",
    "PA",
    "RI",
    "SC",
    "SD",
    "TN",
    "TX",
    "UT",
    "VT",
    "VA",
    "WA",
    "WV",
    "WI",
    "WY",
  ];
  const textField = (max) => z.string().trim().min(1).max(max);
  const optionalText = (max) => z.string().trim().max(max).optional().default("");
  // Reject unrecognized ad tags silently so tracking never blocks an order.
  const campaignLabel = z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/)
    .optional()
    .catch(undefined);
  const vehicleFields = z.object({
    vehicleYear: z.coerce
      .number()
      .int()
      .min(1900)
      .max(new Date().getUTCFullYear() + 2),
    vehicleMake: textField(60),
    vehicleModel: textField(80),
    vehicleTrim: optionalText(80),
    vehicleColor: textField(60),
  });
  const orderFields = z
    .object({
      utm_source: z
        .string()
        .trim()
        .toLowerCase()
        .regex(/^(tiktok|meta|facebook|instagram|fb|ig|tt|youtube|pinterest|quad|referral|store|groomer)$/)
        .optional()
        .catch(undefined),
      utm_medium: z
        .string()
        .trim()
        .toLowerCase()
        .regex(/^(paid_social|organic_social|social|paid|organic|cpc|video|bio|spark|reels|qr)$/)
        .optional()
        .catch(undefined),
      utm_campaign: campaignLabel,
      utm_content: campaignLabel,
      mode: z.enum(["template", "custom"]),
      template: z.enum(["portrait", "retro", "pop", "tribute"]),
      coverage: z.enum(["driver", "passenger", "both"]),
      size: z.enum(["vehicle_fit", "standard", "extended"]),
      petName: textField(60),
      petCount: z.union([z.literal(1), z.literal(2), z.enum(["1", "2"]).transform(Number)]),
      color: z.string().regex(/^#[a-fA-F0-9]{6}$/),
      finish: z.enum(["gloss", "matte"]),
      deferPhotos: z.boolean().default(false),
      ...vehicleFields.partial().shape,
      width: z.union([z.coerce.number().positive().max(300), z.literal("")]).optional(),
      height: z.union([z.coerce.number().positive().max(100), z.literal("")]).optional(),
      needMeasureHelp: z.boolean().default(false),
      notes: optionalText(2500),
      name: textField(100),
      email: z
        .string()
        .trim()
        .email()
        .max(254)
        .transform((v) => v.toLowerCase()),
      phone: optionalText(30),
      address1: optionalText(150),
      address2: optionalText(150),
      city: optionalText(100),
      state: z.string().refine((v) => states.includes(v), "Select a valid US state"),
      zip: z.string().regex(/^\d{5}(-\d{4})?$/, "Enter a valid US ZIP code"),
      consent: z.literal(true),
      marketingConsent: z.boolean().default(false),
      clientId: z.string().uuid(),
    });
  const draftSchema = orderFields.pick({
    template: true, coverage: true, clientId: true,
    utm_source: true, utm_medium: true, utm_campaign: true, utm_content: true,
  }).extend({
    flow: z.literal("pay_first"), expectedSubtotal: z.number().int().positive(),
    previewed: z.literal(true).optional(),
  }).strict();
  const customization = vehicleFields.extend({
    ...orderFields.pick({ color:true, notes:true, consent:true }).shape,
    petCount: z.union([z.number().int().min(1).max(4), z.enum(["1","2","3","4"]).transform(Number)]),
    petName: textField(249).optional(),
    petGroups: z.array(z.object({
      name: textField(60),
      photoCount: z.number().int().min(1).max(5),
    }).strict()).min(1).max(4).optional(),
    finish: z.literal("gloss").default("gloss"),
  }).strict().refine(d => d.petGroups
    ? d.petGroups.length === d.petCount
    : d.petCount <= 2 && !!d.petName && d.petName.length <= 60);
  const orderSchema = orderFields.superRefine((d, ctx) => {
      if (d.deferPhotos && (d.mode !== "template" || d.size !== "vehicle_fit"))
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Only current template orders can add photos later.",
          path: ["deferPhotos"],
        });
      if (!d.deferPhotos && !vehicleFields.safeParse(d).success)
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Complete the vehicle details.",
          path: ["vehicleYear"],
        });
      if (d.size !== "vehicle_fit" && !d.needMeasureHelp && (!d.width || !d.height))
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Enter width and height, or request measurement help",
          path: ["width"],
        });
    });
  function requiresSizingReview(d) {
    return (
      d.size !== "vehicle_fit" &&
      Boolean(
        d.needMeasureHelp ||
          Number(d.width) > (d.size === "extended" ? 36 : 24) ||
          Number(d.height) > (d.size === "extended" ? 30 : 24),
      )
    );
  }
  function calculateSubtotal(d) {
    if (d.mode === "custom" || requiresSizingReview(d)) return null;
    return (d.flow === "pay_first" ? pricesCents : legacyPrices)[d.coverage];
  }
  class ApiError extends Error {
    status;
    code;
    fields;
    constructor(status, code, message, fields) {
      super(message);
      this.status = status;
      this.code = code;
      this.fields = fields;
    }
  }
  function json(data, status = 200) {
    return new Response(JSON.stringify(data), {
      status,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }
  // A callback storage problem must not make checkout or order access unavailable.
  let callbacks;
  function callbackQueue() {
    return callbacks ||= require('./callbacks').createCallbacks(sql, { ApiError, readJson, json });
  }
  if (standalone) {
    try { callbackQueue(); } catch { console.warn('Pet callback queue unavailable'); }
  }

  function callbackAdmin(incoming, url) {
    const {headers, method} = incoming;
    const site = headers['sec-fetch-site'];
    const proto = String(headers['x-forwarded-proto'] || (incoming.socket?.encrypted ? 'https' : 'http')).split(',')[0].trim();
    const origin = proto + '://' + headers.host;
    if ((site && site !== 'same-origin' && site !== 'none') ||
        ((headers.origin || method === 'PATCH') && headers.origin !== origin))
      throw new ApiError(403,'invalid_origin','Use the staff application.');
    if (method === 'GET' && url.pathname === '/api/pet/admin/callbacks')
      return callbackQueue().list(url.searchParams);
    const match = url.pathname.match(/^\/api\/pet\/admin\/callbacks\/([0-9a-f-]{36})$/);
    if (method !== 'PATCH' || !match || url.search)
      throw new ApiError(404,'not_found','Endpoint not found.');
    if (!/^application\/json(?:;\s*charset=utf-8)?$/i.test(headers['content-type'] || '') || headers['content-encoding'])
      throw new ApiError(415,'invalid_type','JSON required.');
    const req = new Request(url,{method,body:Readable.toWeb(incoming),duplex:'half'});
    return callbackQueue().done(match[1],req);
  }
  function checkOrigin(req) {
    const origin = req.headers.get("origin");
    if (req.headers.get("sec-fetch-site") === "cross-site" || (origin && origin !== new URL(req.url).origin))
      throw new ApiError(403, "invalid_origin", "Please submit from this website.");
  }
  function requireAdmin(req) {
    if (!isAdmin(req))
      throw new ApiError(403, "admin_required", "Sign in with the shop owner's account to view orders.");
  }
  const hex = (bytes) => Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
  const hash = async (value) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
  function constantEqual(a, b) {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }
  async function rateLimit(req, kind, limit = 8, seconds = 900) {
    const { db } = storage();
    const now = Math.floor(Date.now() / 1000);
    sql.prepare("DELETE FROM rate_limits WHERE reset_at <= ?").run(now);
    const ip = req.headers.get("cf-connecting-ip") || "anonymous";
    const key = await hash(`${kind}:${ip}`);
    const r = await db
      .prepare(
        "INSERT INTO rate_limits (key,count,reset_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN reset_at<=? THEN 1 ELSE count+1 END,reset_at=CASE WHEN reset_at<=? THEN ? ELSE reset_at END RETURNING count",
      )
      .bind(key, now + seconds, now, now, now + seconds)
      .first();
    if ((r?.count || 0) > limit)
      throw new ApiError(429, "rate_limited", "Too many attempts. Please wait a few minutes and try again.");
  }
  async function readForm(req, max = MAX_BODY) {
    if (Number(req.headers.get("content-length") || 0) > max)
      throw new ApiError(413, "upload_too_large", "The upload is too large.");
    if (!req.headers.get("content-type")?.startsWith("multipart/form-data") || !req.body)
      throw new ApiError(400, "invalid_form", "Use a multipart upload.");
    let total = 0;
    let tooLarge = false;
    const body = req.body.pipeThrough(
      new TransformStream({
        transform(chunk, controller) {
          total += chunk.byteLength;
          if (total > max) {
            tooLarge = true;
            throw new Error("body_limit");
          }
          controller.enqueue(chunk);
        },
      }),
    );
    try {
      return await new Response(body, {
        headers: { "Content-Type": req.headers.get("content-type") },
      }).formData();
    } catch {
      throw new ApiError(
        tooLarge ? 413 : 400,
        tooLarge ? "upload_too_large" : "invalid_form",
        tooLarge
          ? "The upload is too large."
          : "The upload could not be read. Please select the files again.",
      );
    }
  }
  async function readJson(req, max = 12000) {
    if (Number(req.headers.get("content-length") || 0) > max)
      throw new ApiError(413, "body_too_large", "Request is too large.");
    const reader = req.body?.getReader();
    if (!reader) throw new ApiError(400, "invalid_json", "Request data is required.");
    const chunks = [];
    let size = 0;
    while (true) {
      const item = await reader.read();
      if (item.done) break;
      size += item.value.length;
      if (size > max) {
        await reader.cancel();
        throw new ApiError(413, "body_too_large", "Request is too large.");
      }
      chunks.push(item.value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const c of chunks) {
      bytes.set(c, offset);
      offset += c.length;
    }
    try {
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      throw new ApiError(400, "invalid_json", "Request data could not be read.");
    }
  }
  async function fileInfo(file, kind, orderId) {
    if (typeof file === "string" || !file.size || file.size > MAX_FILE)
      throw new ApiError(400, "invalid_photo", "Each photo must be a JPG, PNG, or WebP file under 10 MB.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    let mime = "";
    if (bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) mime = "image/jpeg";
    else if (bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((b, i) => bytes[i] === b))
      mime = "image/png";
    else if (
      bytes.length >= 12 &&
      String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
    )
      mime = "image/webp";
    if (!mime)
      throw new ApiError(400, "invalid_photo", "Only genuine JPG, PNG, and WebP images are accepted.");
    const id = crypto.randomUUID();
    const extension = mime === "image/jpeg" ? "jpg" : mime === "image/png" ? "png" : "webp";
    return {
      bytes,
      id,
      kind,
      key: `orders/${orderId}/${id}.${extension}`,
      name: file.name.replace(/[\r\n\x00-\x1f\\/]/g, "_").slice(0, 180) || `photo.${extension}`,
      mime,
      size: file.size,
    };
  }
  async function findOrder(id) {
    const row = await storage().db.prepare("SELECT * FROM orders WHERE id=?").bind(id).first();
    if (!row) throw new ApiError(404, "order_not_found", "Order not found.");
    return row;
  }
  async function authorize(req, row) {
    if (isAdmin(req)) return;
    const token = req.headers.get("x-order-token") || "";
    if (!/^[a-f0-9]{64}$/.test(token) || !constantEqual(await hash(token), row.access_token_hash))
      throw new ApiError(404, "order_not_found", "Order not found.");
  }
  async function orderView(row, admin = false) {
    const files = await storage()
      .db.prepare("SELECT * FROM order_files WHERE order_id=? ORDER BY created_at,id")
      .bind(row.id)
      .all();
    const d = JSON.parse(row.data);
    const emailNoticesEnabled = row.payment_status === "paid" && !["canceled","completed"].includes(row.status) &&
      d.flow === "pay_first" && d.utm_campaign?.toLowerCase() !== "qa_only" && !!d._notify &&
      notices.marker(row.id, d.email) === d._notify && notices.enrolled(row.id);
    const moneyFields = admin
      ? {
          notifications: notices.status(row.id),
          shippingCents: d._payment?.shippingCents ?? null,
          taxCents: d._payment?.taxCents ?? null,
          refundedCents: d._payment?.refundedCents ?? 0,
        }
      : {};
    delete d._payment;
    delete d._notify;
    delete d._noticePending;
    const petByFileId = d._petByFileId;
    delete d._petByFileId;
    const petLabel = f => {
      const petIndex = f.kind === "pet" && petByFileId?.[f.id];
      const group = petIndex && d.petGroups?.[petIndex - 1];
      return group ? { petIndex, petName: group.name } : {};
    };
    // Stripe contact data belongs in the staff view. A pre-checkout receipt must not
    // reveal the address/email supplied by the person who ultimately paid.
    const privateContact = !admin && d.flow === "pay_first";
    if (privateContact) {
      for (const key of ["email","phone","name","address1","address2","city","state","zip","clientId"])
        delete d[key];
    }
    const shipping = !privateContact && row.shipping_address ? JSON.parse(row.shipping_address) : null;
    return {
      ...d,
      ...moneyFields,
      emailNoticesEnabled,
      ...(shipping ? shippingFields(shipping) : {}),
      id: row.id,
      status: row.status,
      paymentStatus: row.payment_status,
      subtotal: row.subtotal,
      paymentTotal: row.payment_total,
      currency: "usd",
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      shippingAddress: shipping,
      trackingCarrier: row.tracking_carrier,
      trackingNumber: row.tracking_number,
      latestProofId: row.latest_proof_id,
      approvedProofId: row.approved_proof_id,
      approvedAt: row.approved_at,
      checkoutUrl: null,
      files: files.results.map((f) => ({
        id: f.id,
        kind: f.kind,
        ...petLabel(f),
        fileName: f.file_name,
        contentType: f.content_type,
        size: f.size,
        createdAt: f.created_at,
        url: `${privateContact ? "/pets" : ""}/api/${admin ? "pet/admin/" : ""}orders/${row.id}/files/${f.id}`,
      })),
    };
  }
  async function stripeRequest(path, form, idempotencyKey) {
    try {
      return form
        ? await stripeFormRequest(path, Object.fromEntries(form), { idempotencyKey })
        : await stripeGetRequest(path);
    } catch {
      throw new ApiError(
        502,
        "checkout_unavailable",
        "Checkout could not be opened. Your order is saved. Please check your payment status before retrying.",
      );
    }
  }
  async function startCheckout(req, row) {
    if (!config(req).paymentsEnabled || row.subtotal === null || requiresSizingReview(JSON.parse(row.data)))
      throw new ApiError(
        409,
        "payments_unavailable",
        "This order is a design inquiry and is not ready for payment.",
      );
    if (row.payment_status !== "unpaid" || row.status !== "awaiting_payment")
      throw new ApiError(409, "checkout_not_available", "Checkout is not available for this order.");
    const selection = JSON.parse(row.data);
    if (selection.flow === "pay_first" && row.subtotal !== pricesCents[selection.coverage])
      throw new ApiError(409, "price_changed", "This unpaid order has an earlier price. Review your selection again before checkout.");
    if (row.checkout_session_id) {
      const existing = await stripeRequest(
        `checkout/sessions/${encodeURIComponent(row.checkout_session_id)}`,
      );
      validateSession(row, existing);
      if (existing.payment_status === "paid") {
        await verifyPayment(row, existing);
        throw new ApiError(409, "already_paid", "This order is already paid.");
      }
      if (existing.payment_status === "unpaid" && existing.status === "open" && existing.url)
        return existing.url;
      // Complete + unpaid can still settle. Never supersede a pending attempt.
      if (
        (existing.status !== "expired" && JSON.parse(row.data)._payment?.failedSession !== existing.id) ||
        existing.payment_status !== "unpaid"
      )
        throw new ApiError(
          409,
          "payment_pending",
          "Payment is being verified. Please do not pay again. Refresh your order or contact QUAD.",
        );
    }
    const data = JSON.parse(row.data);
    const origin = process.env.PET_SITE_ORIGIN;
    const returnQuery = `order=${encodeURIComponent(row.id)}`;
    const params = new URLSearchParams({
      mode: "payment",
      success_url: `${origin}/?${returnQuery}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/?${returnQuery}&checkout=canceled`,
      ...(data.flow === "pay_first" ? {} : { customer_email: data.email }),
      "metadata[order_id]": row.id,
      client_reference_id: row.id,
      "automatic_tax[enabled]": "true",
      // The storefront ships to a US address. Let hosted Checkout ask for
      // additional billing details only when needed for payment or tax.
      billing_address_collection: data.flow === "pay_first" ? "auto" : "required",
      "shipping_address_collection[allowed_countries][0]": "US",
      "line_items[0][quantity]": "1",
      "line_items[0][price_data][currency]": "usd",
      "line_items[0][price_data][unit_amount]": String(row.subtotal),
      "line_items[0][price_data][tax_behavior]": "exclusive",
      "line_items[0][price_data][product_data][name]":
        data.flow === "pay_first"
          ? (data.coverage === "both" ? "QUAD Custom Pet Decals – Mirrored Pair (2)" : "QUAD Custom Pet Decal – One Front Door")
          : data.petCount === 1
          ? "QUAD Christmas Single-Pet Door Decal"
          : "QUAD Christmas Connected Two-Pet Door Decal",
      "line_items[0][price_data][product_data][description]": `${data.template} / ${data.coverage} / ${data.size}`,
      "shipping_options[0][shipping_rate_data][type]": "fixed_amount",
      "shipping_options[0][shipping_rate_data][display_name]": "US shipping",
      "shipping_options[0][shipping_rate_data][fixed_amount][amount]": String(shippingCents),
      "shipping_options[0][shipping_rate_data][fixed_amount][currency]": "usd",
      "shipping_options[0][shipping_rate_data][tax_behavior]": "exclusive",
    });
    if (data.flow === "pay_first") {
      // Mark the isolated walkthrough on the hosted page too. It uses
      // the ordinary Stripe checkout and must stop before payment.
      if (data.utm_campaign === "qa_only" && data.utm_content === "demo_meta_duo02" &&
          data.utm_source === "meta" && data.utm_medium === "paid_social") {
        const key = "line_items[0][price_data][product_data][name]";
        params.set(key, "DEMO - DO NOT PAY | " + params.get(key));
      }
      params.set("phone_number_collection[enabled]", "true");
      // Hosted Checkout can collapse the required phone field until address entry.
      params.set("custom_text[shipping_address][message]",
        "Confirm your delivery address and phone number for this order.");
      const names = {portrait:"Santa Pet Portraits",retro:"Christmas Pet Portraits",pop:"Christmas Record Design",tribute:"Baseball Pet Design"};
      const doors = {
        driver: "One driver-side front door decal",
        passenger: "One passenger-side front door decal",
        both: "Two mirrored decals, one per front door. Text reads normally on both sides",
      };
      params.set("line_items[0][price_data][product_data][description]",
        names[data.template] + " · " + doors[data.coverage] + " · Up to 4 pets in one design. Upload photos and vehicle details after payment.");
    }
    if (data.coverage === "both" && data.flow !== "pay_first") {
      params.set("line_items[0][price_data][product_data][name]", "QUAD Custom Pet Decals – Mirrored Pair (2)");
      params.set("line_items[0][price_data][product_data][description]", "Two mirrored decals, one per front door. Text reads normally on both sides.");
    }
    // Stripe copies PaymentIntent metadata to its charge; this also lets us reconcile
    // a refund delivered before the paid webhook has populated the local reference.
    params.set("metadata[quad_pet_order_id]", row.id);
    params.set("metadata[flow]", "pet_decal");
    params.set("payment_intent_data[metadata][flow]", "pet_decal");
    params.set("payment_intent_data[metadata][quad_pet_order_id]", row.id);
    const session = await stripeRequest(
      "checkout/sessions",
      params,
      `${row.id}-${row.checkout_session_id || "first"}`,
    );
    if (!session.url || !session.id)
      throw new ApiError(502, "checkout_unavailable", "Checkout could not be opened. Your order is saved.");
    const updated = await storage()
      .db.prepare(
        `
        UPDATE orders SET checkout_session_id=?,checkout_url=?,updated_at=?
        WHERE id=? AND payment_status='unpaid' AND status='awaiting_payment' AND checkout_session_id IS ?
    `,
      )
      .bind(session.id, session.url, new Date().toISOString(), row.id, row.checkout_session_id)
      .run();
    if (!updated.meta.changes)
      throw new ApiError(409, "checkout_changed", "Your order changed. Please refresh it before continuing.");
    return session.url;
  }
  function isLive() {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key || !/^(?:sk|rk)_(?:live|test)_/.test(key))
      throw new ApiError(503, "payments_unavailable", "Payment verification is not configured.");
    return /^(?:sk|rk)_live_/.test(key);
  }
  function intentId(value) {
    const id = typeof value === "string" ? value : value?.id;
    return typeof id === "string" && /^pi_[a-zA-Z0-9_]+$/.test(id) ? id : null;
  }
  function validateSession(row, s) {
    if (
      !row.checkout_session_id ||
      s.id !== row.checkout_session_id ||
      s.metadata?.order_id !== row.id ||
      s.mode !== "payment" ||
      s.currency !== "usd" ||
      !row.subtotal ||
      s.amount_subtotal !== row.subtotal ||
      s.livemode !== isLive() ||
      s.metadata.quad_pet_order_id !== row.id ||
      s.client_reference_id !== row.id
    )
      throw new ApiError(400, "payment_mismatch", "Payment details do not match this order.");
  }
  async function verifyPayment(row, s) {
    validateSession(row, s);
    if (s.payment_status !== "paid") return;
    const intent = intentId(s.payment_intent);
    if (
      (s.metadata?.quad_pet_order_id && !intent) ||
      !Number.isSafeInteger(s.amount_total) ||
      s.amount_total < row.subtotal
    )
      throw new ApiError(400, "payment_mismatch", "Payment details do not match this order.");
    const details = s.total_details;
    const ship = details?.amount_shipping,
      tax = details?.amount_tax,
      discount = details?.amount_discount ?? 0;
    if (
      !details ||
      ship !== shippingCents ||
      ![ship, tax, discount].every((n) => Number.isSafeInteger(n) && n >= 0) ||
      discount !== 0 ||
      row.subtotal + ship + tax !== s.amount_total
    )
      throw new ApiError(400, "payment_mismatch", "Payment breakdown needs review.");
    const draft = JSON.parse(row.data);
    const shipping = s.collected_information?.shipping_details || s.shipping_details;
    const contactPatch = {};
    if (draft.flow === "pay_first") {
      const address = shipping?.address;
      const receiptEmail = orderFields.shape.email.safeParse(s.customer_details?.email);
      if (!receiptEmail.success || address?.country !== "US" ||
          ![shipping?.name,address?.line1,address?.city,address?.state,address?.postal_code]
            .every(v => typeof v === "string" && v.trim() && v.length <= 256))
        throw new ApiError(400, "payment_mismatch", "Checkout contact or shipping details need review.");
      // A paid order with an unusual destination remains paid. Hold fulfillment for staff review.
      contactPatch.shippingReview = !orderFields.shape.state.safeParse(address.state).success ||
        !orderFields.shape.zip.safeParse(address.postal_code).success;
      contactPatch.email = receiptEmail.data;
      contactPatch.name = shipping.name.trim();
      // Older Checkout sessions may have been created before phone collection.
      const phone = s.customer_details?.phone;
      if (typeof phone === "string" && /^\+?[0-9 ().-]{6,30}$/.test(phone.trim()))
        contactPatch.phone = phone.trim();
      if (draft._noticePending && draft.utm_campaign?.toLowerCase() !== "qa_only" && s.livemode && notices.enabled && constantEqual(row.access_token_hash, await hash(tokenFor(row.id)))) {
        const stamp = notices.marker(row.id, receiptEmail.data);
        if (stamp) contactPatch._notify = stamp;
      }
    } else if (s.customer_details?.email && s.customer_details.email.trim().toLowerCase() !== draft.email)
      throw new ApiError(400, "payment_mismatch", "Contact email needs review.");
    // Use an internal digest only. orderView strips _payment; CSV columns are allowlisted.
    await storage()
      .db.prepare(
        `
        UPDATE orders SET payment_status='paid', payment_total=?, shipping_address=?,
            data=json_set(json_patch(data,?),'$._payment.intentHash',?,'$._payment.shippingCents',?,'$._payment.taxCents',?),
            status=CASE WHEN status='awaiting_payment' THEN 'photos_under_review' ELSE status END,updated_at=?
        WHERE id=? AND payment_status='unpaid' AND checkout_session_id=?
    `,
      )
      .bind(
        s.amount_total,
        shipping ? JSON.stringify(shipping) : null,
        JSON.stringify(contactPatch),
        intent ? await hash(intent) : null,
        ship ?? null,
        tax ?? null,
        new Date().toISOString(),
        row.id,
        s.id,
      )
      .run();
  }
  async function recordRefund(charge) {
    const intent = intentId(charge?.payment_intent);
    if (!intent || charge.object !== "charge" || charge.currency !== "usd" || charge.livemode !== isLive())
      return;
    const amount = charge.amount,
      refunded = charge.amount_refunded;
    if (
      !amount ||
      !refunded ||
      !Number.isSafeInteger(amount) ||
      !Number.isSafeInteger(refunded) ||
      refunded <= 0 ||
      refunded > amount
    )
      throw new ApiError(400, "refund_mismatch", "Invalid refund amount.");
    const { db } = storage();
    const digest = await hash(intent);
    const hint = charge.metadata?.quad_pet_order_id;
    const row = hint
      ? await db.prepare("SELECT * FROM orders WHERE id=?").bind(hint).first()
      : await db
          .prepare("SELECT * FROM orders WHERE json_extract(data,'$._payment.intentHash')=?")
          .bind(digest)
          .first();
    if (!row?.checkout_session_id) return; // Unrelated charge on a shared Stripe account.
    const stored = JSON.parse(row.data)._payment?.intentHash;
    if (!stored) {
      // Never trust metadata alone. Verify the exact Stripe session and intent on an early refund.
      const session = await stripeRequest(`checkout/sessions/${encodeURIComponent(row.checkout_session_id)}`);
      validateSession(row, session);
      if (intentId(session.payment_intent) !== intent || session.amount_total !== amount)
        throw new ApiError(400, "refund_mismatch", "Refund does not match this order.");
    } else if (stored !== digest || row.payment_total !== amount) {
      throw new ApiError(400, "refund_mismatch", "Refund does not match this order.");
    }
    // amount_refunded is cumulative. Older or duplicate notices cannot lower it or clear a hold.
    const next = refunded === amount ? "refunded" : "partially_refunded";
    await db
      .prepare(
        `
        UPDATE orders SET payment_status=?, payment_total=?, checkout_url=NULL,
            data=json_set(data,'$._payment.intentHash',?,'$._payment.refundedCents',?),updated_at=?
        WHERE id=? AND checkout_session_id=? AND payment_status IN ('unpaid','paid','partially_refunded')
            AND COALESCE(json_extract(data,'$._payment.refundedCents'),0) < ?
    `,
      )
      .bind(
        next,
        amount,
        digest,
        refunded,
        new Date().toISOString(),
        row.id,
        row.checkout_session_id,
        refunded,
      )
      .run();
  }
  async function createDraft(req, form, input) {
    const options = config(req);
    if (!options.paymentsEnabled || !options.acceptingOrders)
      throw new ApiError(503, "checkout_unavailable", "Checkout is not open yet.");
    const parsed = draftSchema.safeParse(input);
    if (!parsed.success || [...form.keys()].some(key => key !== "data"))
      throw new ApiError(400, "invalid_draft", "Choose a style and door. Add photos and vehicle details after payment.");
    const { expectedSubtotal, ...info } = parsed.data;
    if (!Object.hasOwn(pricesCents, info.coverage) || expectedSubtotal !== pricesCents[info.coverage])
      throw new ApiError(409, "price_changed", "The price has changed. Refresh the page to review it before checkout.");
    const id = orderId();
    // Eligibility is resolved when Stripe verifies payment, not when a page is opened.
    const eligible = options.live && linkReady && info.utm_campaign?.toLowerCase() !== "qa_only";
    const token = linkReady ? tokenFor(id) : hex(crypto.getRandomValues(new Uint8Array(32)).buffer);
    const d = {
      ...info, productVersion:"door-pay-first-v2", mode:"template", size:"vehicle_fit",
      doorLayout: info.coverage === "both" ? "mirrored_pair" : "single",
      finish:"gloss", deferPhotos:true, marketingConsent:false, ...(eligible ? {_noticePending:true} : {}),
    };
    const subtotal = calculateSubtotal(d);
    const now = new Date().toISOString();
    const status = "awaiting_payment";
    const result = sql.prepare(
      "INSERT INTO orders (id,client_id,access_token_hash,data,status,payment_status,subtotal,created_at,updated_at) VALUES (?,?,?,?,?,'unpaid',?,?,?) ON CONFLICT(client_id) DO NOTHING",
    ).run(id,info.clientId,await hash(token),JSON.stringify(d),status,subtotal,now,now);
    if (!result.changes)
      throw new ApiError(409, "duplicate_request", "Checkout already started. Please reopen your saved order.");
    return json({ id, accessToken:token, status, subtotal },201);
  }
  async function createOrder(req) {
    checkOrigin(req);
    if (!config(req).acceptingOrders)
      throw new ApiError(503, "intake_paused", "Orders are temporarily paused.");
    await rateLimit(req, "create_order");
    const form = await readForm(req);
    const raw = form.get("data");
    if (typeof raw !== "string" || raw.length > 16000 || form.getAll("data").length !== 1)
      throw new ApiError(400, "invalid_data", "Order details are required.");
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new ApiError(400, "invalid_data", "Order details could not be read.");
    }
    if (publicShop(req)) return createDraft(req, form, parsed);
    if (parsed && typeof parsed === "object" && "deferPhotos" in parsed && parsed.deferPhotos === true) {
      const obj = parsed;
      for (const key of [...Object.keys(vehicleFields.shape), "width", "height", "needMeasureHelp"])
        delete obj[key];
    }
    const validation = orderSchema.safeParse(parsed);
    if (!validation.success)
      throw new ApiError(
        400,
        "invalid_order",
        "Please check your order details.",
        validation.error.flatten().fieldErrors,
      );
    const d = validation.data;
    if (config(req).paymentsEnabled && d.mode === "template" && (!d.address1 || !d.city))
      throw new ApiError(400, "invalid_address", "Enter your shipping address before checkout.");
    if (!config(req).paymentsEnabled || d.mode === "custom") {
      d.address1 = "";
      d.address2 = "";
      d.city = "";
    }
    if (d.size !== "vehicle_fit") d.needMeasureHelp = requiresSizingReview(d);
    const { db, bucket } = storage();
    if (await db.prepare("SELECT id FROM orders WHERE client_id=?").bind(d.clientId).first())
      throw new ApiError(
        409,
        "duplicate_request",
        "This request was already saved. Use your order confirmation to view it.",
      );
    const pets = form.getAll("petPhotos"),
      vehicles = form.getAll("vehiclePhotos");
    if (
      (pets.length < d.petCount && !(d.deferPhotos && pets.length === 0)) ||
      pets.length > 5 ||
      (d.deferPhotos ? vehicles.length !== 0 : vehicles.length < 1 || vehicles.length > 2)
    )
      throw new ApiError(
        400,
        "photos_required",
        `Upload ${d.petCount}–5 pet photos, including a clear photo of each pet, and 1–2 car-door photos.`,
      );
    for (const [key] of form.entries())
      if (!["data", "petPhotos", "vehiclePhotos"].includes(key))
        throw new ApiError(400, "invalid_form", "Unexpected upload field.");
    if (!d.deferPhotos && d.coverage === "both" && vehicles.length !== 2)
      throw new ApiError(
        400,
        "photos_required",
        "Upload one car-door photo from each side for both front doors.",
      );
    const id = orderId();
    const now = new Date().toISOString();
    const subtotal = calculateSubtotal(d);
    const status =
      d.mode === "template" && !requiresSizingReview(d) && config(req).paymentsEnabled
        ? "awaiting_payment"
        : "inquiry_received";
    const notification =
      config(req).live && status === "awaiting_payment" ? notices.marker(id, d.email) : null;
    const accessToken = notification ? tokenFor(id) : hex(crypto.getRandomValues(new Uint8Array(32)).buffer);
    const uploaded = [];
    try {
      const files = [];
      for (const [items, kind] of [
        [pets, "pet"],
        [vehicles, "vehicle"],
      ]) {
        for (const file of items) {
          const f = await fileInfo(file, kind, id);
          await bucket.put(f.key, f.bytes, { httpMetadata: { contentType: f.mime } });
          uploaded.push(f.key);
          files.push(f);
        }
      }
      const statements = [
        db
          .prepare(
            "INSERT INTO orders (id,client_id,access_token_hash,data,status,payment_status,subtotal,created_at,updated_at) VALUES (?,?,?,?,?,'unpaid',?,?,?)",
          )
          .bind(
            id,
            d.clientId,
            await hash(accessToken),
            JSON.stringify({
              ...d,
              doorLayout: d.coverage === "both" ? "mirrored_pair" : "single",
              ...(notification ? { _notify: notification } : {}),
              productVersion:
                d.petCount === 1 ? "door-solo-v1" : d.size === "vehicle_fit" ? "door-duo-v2" : "door-duo-v1",
            }),
            status,
            subtotal,
            now,
            now,
          ),
        ...files.map((f) =>
          db
            .prepare(
              "INSERT INTO order_files (id,order_id,kind,storage_key,file_name,content_type,size,created_at) VALUES (?,?,?,?,?,?,?,?)",
            )
            .bind(f.id, id, f.kind, f.key, f.name, f.mime, f.size, now),
        ),
      ];
      await db.batch(statements);
    } catch (error) {
      await Promise.allSettled(uploaded.map((k) => bucket.delete(k)));
      throw error;
    }
    // Wait for explicit checkout after the customer can save a private receipt.
    return json({ id, accessToken, status, subtotal }, 201);
  }
  // A single submission fills the missing photos. Do not allow an order's price,
  // sides, existing photos, contact or payment fields to be edited here.
  async function completePhotos(req, id) {
    checkOrigin(req);
    await rateLimit(req, "complete_photos", 15, 900);
    const row = await findOrder(id);
    await authorize(req, row);
    const d = JSON.parse(row.data);
    const first = d.flow === "pay_first";
    if ((first || standalone || publicShop(req)) &&
        (row.payment_status !== "paid" || row.status !== "photos_under_review"))
      throw new ApiError(409, "payment_required", "Photo upload opens after confirmed payment.");
    if (
      d.deferPhotos !== true ||
      row.latest_proof_id ||
      !["inquiry_received", "awaiting_payment", "photos_under_review"].includes(row.status) ||
      !["paid", "unpaid"].includes(row.payment_status)
    )
      throw new ApiError(
        409,
        "photos_locked",
        "This order is not waiting for more photos. Refresh your order.",
      );
    const form = await readForm(req);
    const raw = form.get("data");
    if (
      typeof raw !== "string" ||
      raw.length > (first ? 8192 : 4000) ||
      form.getAll("data").length !== 1 ||
      [...form.keys()].some((k) => !["data", "petPhotos", "vehiclePhotos"].includes(k))
    )
      throw new ApiError(400, "invalid_form", "Check your vehicle details and photo fields.");
    let input;
    try {
      input = JSON.parse(raw);
    } catch {
      throw new ApiError(400, "invalid_data", "Check your vehicle details.");
    }
    if (first && input?.finish === "matte")
      throw new ApiError(409, "finish_changed", "These decals now come in a gloss finish. Please refresh the order and check the finish before submitting. No new payment is needed.");
    const fit = (first ? customization : vehicleFields.extend({ consent: z.literal(true) }).strict()).safeParse(input);
    if (!fit.success)
      throw new ApiError(
        400,
        "invalid_vehicle",
        first ? "Check your pet, design and vehicle details and confirm photo permission."
              : "Confirm permission and enter your vehicle year, make, model and color.",
      );
    const { db, bucket } = storage();
    const existing = await db
      .prepare("SELECT COUNT(*) AS n FROM order_files WHERE order_id=? AND kind='pet'")
      .bind(id)
      .first();
    const pets = form.getAll("petPhotos"),
      cars = form.getAll("vehiclePhotos");
    const count = first ? fit.data.petCount : d.petCount;
    const groups = first && fit.data.petGroups;
    if (groups && groups.reduce((n, group) => n + group.photoCount, 0) !== pets.length)
      throw new ApiError(400, "pet_photos", "Match the photos to each pet and try again.");
    if (existing?.n ? pets.length !== 0 : pets.length < count || pets.length > 5)
      throw new ApiError(
        400,
        "pet_photos",
        existing?.n
          ? "We already have your pet photos."
          : "Include a clear photo of each pet (5 photos maximum).",
      );
    if (cars.length < (d.coverage === "both" ? 2 : 1) || cars.length > 2)
      throw new ApiError(400, "vehicle_photos", "Upload a photo of each selected front door.");
    const files = [];
    const now = new Date().toISOString();
    let committed = false;
    try {
      for (const [items, kind] of [
        [pets, "pet"],
        [cars, "vehicle"],
      ]) {
        for (const file of items) {
          const f = await fileInfo(file, kind, id);
          await bucket.put(f.key, f.bytes, { httpMetadata: { contentType: f.mime } });
          const { bytes: unused, ...meta } = f;
          files.push(meta);
        }
      }
      // Conditional batch handles simultaneous uploads, cancellation and
      // payment updates. Only the winning batch may index its unique files.
      // Multipart order determines ownership once. SQL may return a different
      // file order, so persist the association using only server-issued IDs.
      if (groups) {
        fit.data.petName = groups.map(group => group.name).join(" & ");
        const petIds = files.filter(f => f.kind === "pet").map(f => f.id);
        let offset = 0;
        fit.data._petByFileId = {};
        groups.forEach((group, index) => {
          for (let n = 0; n < group.photoCount; n++)
            fit.data._petByFileId[petIds[offset++]] = index + 1;
        });
      }
      const next = JSON.stringify({ ...d, ...fit.data, deferPhotos: false, photoSubmissionId: files[0].id });
      const result = await db.batch([
        db
          .prepare(
            "UPDATE orders SET data=?,updated_at=? WHERE id=? AND data=? AND status IN ('inquiry_received','awaiting_payment','photos_under_review') AND payment_status IN ('unpaid','paid') AND latest_proof_id IS NULL",
          )
          .bind(next, now, id, row.data),
        ...files.map((f) =>
          db
            .prepare(
              "INSERT INTO order_files (id,order_id,kind,storage_key,file_name,content_type,size,created_at) SELECT ?,id,?,?,?,?,?,? FROM orders WHERE id=? AND data=?",
            )
            .bind(f.id, f.kind, f.key, f.name, f.mime, f.size, now, id, next),
        ),
      ]);
      if (result[0].meta.changes !== 1)
        throw new ApiError(409, "order_changed", "The order changed. Please refresh before continuing.");
      committed = true;
    } finally {
      if (!committed) await Promise.allSettled(files.map((f) => bucket.delete(f.key)));
    }
    return json(await orderView(await findOrder(id), isAdmin(req)));
  }
  // The existing QUAD callback passes only events verified against its Stripe signing secret.
  async function webhook(event) {
    try {
      if (event?.livemode !== undefined && event.livemode !== isLive())
        throw new ApiError(400, "payment_mismatch", "Payment mode does not match this store.");
      if (event?.type === "charge.refunded") {
        await recordRefund(event.data?.object);
      } else if (event?.type === "checkout.session.async_payment_failed") {
        // Only a signed final failure for this exact attempt permits a fresh checkout.
        const session = event.data?.object;
        const row = sql
          .prepare("SELECT * FROM orders WHERE id=?")
          .get(session?.metadata?.quad_pet_order_id || "");
        if (
          row &&
          row.checkout_session_id === session.id &&
          row.payment_status === "unpaid" &&
          session.payment_status === "unpaid" &&
          session.status === "complete"
        ) {
          validateSession(row, session);
          sql
            .prepare(
              "UPDATE orders SET data=json_set(data,'$._payment.failedSession',?),checkout_url=NULL,updated_at=? WHERE id=? AND payment_status='unpaid' AND checkout_session_id=?",
            )
            .run(session.id, new Date().toISOString(), row.id, session.id);
        }
      } else if (
        ["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(event?.type)
      ) {
        const s = event.data?.object;
        if (s?.metadata?.quad_pet_order_id) {
          const row = await storage()
            .db.prepare("SELECT * FROM orders WHERE id=?")
            .bind(s.metadata.quad_pet_order_id)
            .first();
          if (row) await verifyPayment(row, s);
        }
      }
      return json({ received: true });
    } catch (error) {
      return failure(error);
    }
  }
  const trackingSchema = z.object({
    status: z
      .enum(["designing", "awaiting_approval", "in_production", "shipped", "completed", "canceled"])
      .optional(),
    trackingCarrier: optionalText(80),
    trackingNumber: optionalText(120),
  });
  async function adminUpdate(req, id) {
    requireAdmin(req);
    checkOrigin(req);
    const input = trackingSchema.safeParse(await readJson(req));
    if (!input.success) throw new ApiError(400, "invalid_update", "Invalid order update.");
    const row = await findOrder(id);
    const d = input.data;
    const status = d.status || row.status;
    const transitions = {
      inquiry_received: ["canceled"],
      photos_under_review: ["designing"],
      approved: ["in_production"],
      in_production: ["shipped"],
      shipped: ["completed"],
    };
    if (
      !transitions[row.status]?.includes(status) ||
      (status !== "canceled" && row.payment_status !== "paid") ||
      ["partially_refunded", "refunded"].includes(row.payment_status)
    )
      throw new ApiError(409, "order_locked", "The order cannot advance in its current state.");
    if (
      (row.status === "awaiting_payment" || row.status === "canceled") &&
      status !== row.status &&
      status !== "canceled"
    )
      throw new ApiError(409, "order_locked", "An unpaid or canceled order cannot advance.");
    if (JSON.parse(row.data).shippingReview && ["in_production", "shipped", "completed"].includes(status))
      throw new ApiError(409, "shipping_review", "The shipping address requires review before production.");
    if (JSON.parse(row.data).deferPhotos && status !== "canceled" && status !== row.status)
      throw new ApiError(409, "missing_photos", "Wait for the customer's photos and vehicle details.");
    if (
      ["in_production", "shipped", "completed"].includes(status) &&
      (!row.approved_proof_id ||
        row.approved_proof_id !== row.latest_proof_id ||
        row.payment_status !== "paid")
    )
      throw new ApiError(
        409,
        "approval_required",
        "Payment and approval of the latest proof are required before production.",
      );
    if (status === "awaiting_approval" && !row.latest_proof_id)
      throw new ApiError(409, "proof_required", "Upload a proof before requesting approval.");
    if (status === "shipped" && (!d.trackingNumber || !d.trackingCarrier))
      throw new ApiError(
        400,
        "tracking_required",
        "Enter a tracking number before marking the order shipped.",
      );
    // Guard the write too: a refund or new proof can arrive after the initial read.
    const updated = await storage()
      .db.prepare(
        `
        UPDATE orders SET status=?,tracking_carrier=?,tracking_number=?,updated_at=?
        WHERE id=? AND status=? AND payment_status=? AND latest_proof_id IS ? AND approved_proof_id IS ?
    `,
      )
      .bind(
        status,
        status === "shipped" ? d.trackingCarrier : row.tracking_carrier,
        status === "shipped" ? d.trackingNumber : row.tracking_number,
        new Date().toISOString(),
        id,
        row.status,
        row.payment_status,
        row.latest_proof_id,
        row.approved_proof_id,
      )
      .run();
    if (!updated.meta.changes)
      throw new ApiError(409, "order_changed", "Your order changed. Please refresh it before continuing.");
    return json(await orderView(await findOrder(id), true));
  }
  async function uploadProof(req, id) {
    requireAdmin(req);
    checkOrigin(req);
    const row = await findOrder(id);
    if (row.payment_status !== "paid")
      throw new ApiError(409, "proof_locked", "Wait until the payment has cleared.");
    if (JSON.parse(row.data).deferPhotos)
      throw new ApiError(409, "missing_photos", "Wait for the customer's photos and vehicle details.");
    if (["in_production", "shipped", "completed", "canceled"].includes(row.status))
      throw new ApiError(409, "proof_locked", "This order cannot receive a new proof in its current status.");
    const form = await readForm(req, MAX_FILE + 65536);
    const item = form.get("file");
    if (!item) throw new ApiError(400, "proof_required", "Select a proof image.");
    const f = await fileInfo(item, "proof", id);
    const { db, bucket } = storage();
    const now = new Date().toISOString();
    await bucket.put(f.key, f.bytes, { httpMetadata: { contentType: f.mime } });
    try {
      const result = await db.batch([
        db
          .prepare(
            "UPDATE orders SET latest_proof_id=?,approved_proof_id=NULL,approved_at=NULL,status='awaiting_approval',updated_at=? WHERE id=? AND status=? AND latest_proof_id IS ? AND payment_status='paid'",
          )
          .bind(f.id, now, id, row.status, row.latest_proof_id),
        db
          .prepare(
            "INSERT INTO order_files (id,order_id,kind,storage_key,file_name,content_type,size,created_at) SELECT ?,id,'proof',?,?,?,?,? FROM orders WHERE id=? AND latest_proof_id=?",
          )
          .bind(f.id, f.key, f.name, f.mime, f.size, now, id, f.id),
      ]);
      if (!result[0].meta.changes)
        throw new ApiError(409, "order_changed", "Refresh the order to upload a new proof.");
    } catch (e) {
      await bucket.delete(f.key);
      throw e;
    }
    return json(await orderView(await findOrder(id), true));
  }
  async function approve(req, id) {
    checkOrigin(req);
    await rateLimit(req, "approve", 30, 600);
    const row = await findOrder(id);
    await authorize(req, row);
    const input = await readJson(req);
    if (input.consent !== true || input.proofId !== row.latest_proof_id || !row.latest_proof_id)
      throw new ApiError(400, "invalid_approval", "Review and explicitly approve the latest proof.");
    if (row.status !== "awaiting_approval" || ["refunded", "partially_refunded"].includes(row.payment_status))
      throw new ApiError(409, "approval_unavailable", "This order is not awaiting proof approval.");
    const now = new Date().toISOString();
    const updated = await storage()
      .db.prepare(
        "UPDATE orders SET approved_proof_id=?,approved_at=?,status='approved',updated_at=? WHERE id=? AND latest_proof_id=? AND status='awaiting_approval' AND payment_status NOT IN ('refunded','partially_refunded')",
      )
      .bind(input.proofId, now, now, id, input.proofId)
      .run();
    if (!updated.meta.changes)
      throw new ApiError(409, "proof_changed", "The proof changed. Refresh and review the latest version.");
    return json(await orderView(await findOrder(id), isAdmin(req)));
  }
  async function adminList(req) {
    requireAdmin(req);
    const params = new URL(req.url).searchParams;
    const offset = Math.min(100000, Math.max(0, parseInt(params.get("offset"), 10) || 0));
    const q = (params.get("q") || "").trim().toLowerCase().slice(0, 120);
    const filter = params.get("filter") || "all";
    const clauses = [],
      args = [];
    if (q) {
      const fields = [
        "id",
        "tracking_number",
        ...["petName", "name", "email", "phone", "utm_campaign", "utm_source", "utm_content"].map(
          (k) => "json_extract(data, '$." + k + "')",
        ),
      ];
      clauses.push("(" + fields.map((f) => "instr(lower(" + f + "),?)>0").join(" OR ") + ")");
      args.push(...fields.map(() => q));
    }
    if (filter === "refunded") clauses.push("payment_status IN ('partially_refunded','refunded')");
    else if (filter === "awaiting_photos")
      clauses.push("json_extract(data,'$.deferPhotos')=1 AND status!='canceled' AND payment_status='paid'");
    else if (filter !== "all") {
      clauses.push("status=?");
      args.push(filter);
      if (filter === "photos_under_review")
        clauses.push("json_extract(data,'$.deferPhotos')=0 AND payment_status='paid'");
    }
    const query =
      "SELECT * FROM orders " +
      (clauses.length ? " WHERE " + clauses.join(" AND ") : "") +
      " ORDER BY created_at DESC,id DESC LIMIT 51 OFFSET ?";
    const rows = sql.prepare(query).all(...args, offset);
    return json({
      orders: await Promise.all(rows.slice(0, 50).map((r) => orderView(r, true))),
      nextOffset: rows.length > 50 ? offset + 50 : null,
      config: config(req),
    });
  }
  function shippingFields(s) {
    return {
      name: s.name,
      address1: s.address?.line1,
      address2: s.address?.line2,
      city: s.address?.city,
      state: s.address?.state,
      zip: s.address?.postal_code,
    };
  }
  async function getFile(req, orderId, fileId) {
    const row = await findOrder(orderId);
    await authorize(req, row);
    const f = await storage()
      .db.prepare("SELECT * FROM order_files WHERE id=? AND order_id=?")
      .bind(fileId, orderId)
      .first();
    if (!f) throw new ApiError(404, "file_not_found", "File not found.");
    const object = await storage().bucket.get(f.storage_key);
    if (!object) throw new ApiError(404, "file_not_found", "File not found.");
    return new Response(object.body, {
      headers: {
        "Content-Type": f.content_type,
        "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(f.file_name)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
      },
    });
  }
  async function handleApi(req) {
    try {
      const path = new URL(req.url).pathname;
      const method = req.method;
      if (path === "/api/config" && method === "GET") return json(config(req));
      if (path === "/api/orders" && method === "POST") return await createOrder(req);
      if (path === "/api/admin/orders" && method === "GET") return await adminList(req);
      let match = path.match(/^\/api\/admin\/orders\/([a-f0-9-]{36})\/customer-link$/);
      if (match && method === "POST") {
        checkOrigin(req);
        if (!owners.has(req)) throw new ApiError(403, "owner_required", "Owner account required.");
        const row = await findOrder(match[1]);
        const d = JSON.parse(row.data);
        if (!standalone || !linkReady || row.payment_status !== "paid" ||
            ["completed", "canceled"].includes(row.status) || d.flow !== "pay_first" ||
            !d.email || !constantEqual(row.access_token_hash, await hash(tokenFor(row.id))))
          throw new ApiError(409, "link_unavailable", "Customer link unavailable for this order.");
        return json({id:row.id, link:origin + "/#order=" + row.id + "&token=" + tokenFor(row.id)});
      }
      match = path.match(/^\/api\/admin\/orders\/([a-f0-9-]{36})(\/proof)?$/);
      if (match) {
        if (match[2] && method === "POST") return await uploadProof(req, match[1]);
        if (!match[2] && method === "PATCH") return await adminUpdate(req, match[1]);
      }
      match = path.match(
        /^\/api\/orders\/([a-f0-9-]{36})(?:\/(approve|checkout|files|photos)(?:\/([a-f0-9-]{36}))?)?$/,
      );
      if (match) {
        const id = match[1];
        if (match[2] === "photos" && !match[3] && method === "POST") return await completePhotos(req, id);
        if (match[2] === "files" && match[3] && method === "GET") return await getFile(req, id, match[3]);
        if (match[2] === "approve" && method === "POST") return await approve(req, id);
        if (match[2] === "checkout" && method === "POST") {
          checkOrigin(req);
          await rateLimit(req, "checkout", 15, 900);
          const row = await findOrder(id);
          await authorize(req, row);
          return json({ checkoutUrl: await startCheckout(req, row) });
        }
        if (!match[2] && method === "GET") {
          let row = await findOrder(id);
          await authorize(req, row);
          if (publicShop(req) && req.headers.get('x-pet-checkout-return')==='cancel') {
            try { funnel()?.returned(row); } catch { /* never block receipt */ }
          }
          const url = new URL(req.url);
          const sessionId = url.searchParams.get("session_id");
          if (sessionId && sessionId === row.checkout_session_id && row.payment_status === "unpaid") {
            const session = await stripeRequest(`checkout/sessions/${encodeURIComponent(sessionId)}`);
            await verifyPayment(row, session);
            row = await findOrder(id);
          }
          return json(await orderView(row, isAdmin(req)));
        }
      }
      throw new ApiError(404, "not_found", "Endpoint not found.");
    } catch (error) {
      return failure(error);
    }
  }
  function failure(error) {
    if (error instanceof Response) return error;
    if (error?.code?.startsWith?.("PET_S3_") || error?.message?.includes("PET_PHOTO_QUOTA"))
      return json(
        {
          error: {
            code: "storage_unavailable",
            message: "Photos are temporarily unavailable. Please retry later.",
          },
        },
        503,
      );
    if (error?.message?.includes("UNIQUE constraint failed: orders.client_id"))
      return json({ error: { code: "duplicate_request", message: "This order was already saved." } }, 409);
    if (error instanceof ApiError)
      return json(
        {
          error: {
            code: error.code,
            message: error.message,
            ...(error.fields ? { fields: error.fields } : {}),
          },
        },
        error.status,
      );
    console.error("QUAD API request failed", error instanceof Error ? error.name : "unknown");
    return json(
      { error: { code: "server_error", message: "The request could not be completed. Please try again." } },
      500,
    );
  }
  async function handle(incoming, staffAccess) {
    let allocation = 0;
    try {
      const path = new URL(incoming.url, "https://internal.invalid").pathname;
      const upload = incoming.method === "POST" && /\/(orders|photos|proof)$/.test(path);
      if (upload) {
        const limit = path === "/pets/api/orders" ? 16384 : path.endsWith("/proof") ? MAX_FILE + 65536 : MAX_BODY;
        if (capacity() < limit || inFlight + limit > 2 * MAX_BODY)
          throw new ApiError(503, "intake_paused", "Please retry your upload later.");
        allocation = limit;
        inFlight += allocation;
      }
      let req;
      if (path.startsWith("/api/pet/admin/")) {
        if (!staffAccess) throw new ApiError(403, "admin_required", "Sign in with an authorized account.");
        const url = new URL(incoming.url, "https://internal.invalid");
        if (path === '/api/pet/admin/callbacks' || path.startsWith('/api/pet/admin/callbacks/'))
          return await callbackAdmin(incoming, url);
        if (path === '/api/pet/admin/orders/funnel' && incoming.method === 'GET') {
          const days = url.searchParams.get('days') ?? '1';
          const offset = url.searchParams.get('offset') ?? '0';
          if (!['1','3','7'].includes(days) || !['0','1'].includes(offset) ||
              [...url.searchParams.keys()].some(k=>!['days','offset'].includes(k) || url.searchParams.getAll(k).length!==1))
            throw new ApiError(400,'invalid_period','Invalid reporting period.');
          const stats = funnel();
          if (!stats) throw new ApiError(503,'unavailable','Report not available.');
          return json(stats.report(Number(days),Number(offset)));
        }
        if (!/^\/api\/pet\/admin\/orders(?:\/[0-9a-f-]{36}(?:\/proof|\/customer-link|\/files\/[0-9a-f-]{36})?)?$/.test(path))
          throw new ApiError(404, "not_found", "Endpoint not found.");
        url.pathname = path.replace("/api/pet/", "/api/");
        if (incoming.method === "GET" && path.includes("/orders/"))
          url.pathname = url.pathname.replace("/admin/", "/");
        const headers = new Headers();
        for (const key of ["content-type", "content-length", "sec-fetch-site"])
          if (incoming.headers[key]) headers.set(key, incoming.headers[key]);
        req = new Request(url, {
          method: incoming.method,
          headers,
          ...(["PATCH", "POST"].includes(incoming.method)
            ? { body: Readable.toWeb(incoming), duplex: "half" }
            : {}),
        });
        staff.add(req);
        if (staffAccess === "owner") owners.add(req);
      } else req = await customerRequest(incoming);
      if (path === '/pets/api/callbacks' && incoming.method === 'POST' && publicShop(req)) {
        await rateLimit(req,'manual_callback',5,900);
        return await callbackQueue().submit(req);
      }
      if (path === '/pets/api/visit' && incoming.method === 'POST' && publicShop(req)) {
        if (!traffic.skip(incoming.headers)) {
          const data = await req.json().catch(()=>null);
          if (!traffic.validEvent(data)) throw new ApiError(400,'invalid_event','Invalid shop event.');
          if (!funnel()?.event(data)) throw new ApiError(503,'unavailable','Metrics unavailable.');
        }
        return new Response(null,{status:204});
      }
      if (allocation) reserved.set(req, allocation);
      return await handleApi(req);
    } catch (error) {
      return failure(error);
    } finally {
      inFlight -= allocation;
    }
  }
  async function ownsCharge(charge) {
    const intent = intentId(charge?.payment_intent);
    if (!intent) return false;
    return Boolean(
      sql
        .prepare("SELECT 1 FROM orders WHERE json_extract(data,'$._payment.intentHash')=? LIMIT 1")
        .get(await hash(intent)),
    );
  }
  return { handle, webhook, ownsCharge, recordDelivery };
};
