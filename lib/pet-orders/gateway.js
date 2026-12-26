'use strict';

const { createHash, createHmac, timingSafeEqual } = require('node:crypto');

const MAX_BODY = 70 * 1024 * 1024;
const WINDOW = 300; // Seconds of clock skew allowed in either direction.
const ORDER = /^\/api\/pet\/orders\/[a-f0-9]{8}-[a-f0-9]{4}-7[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}(?:\/(approve|checkout|photos|files\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}))?$/;
const SHA256 = /^[a-f0-9]{64}$/;
// Link previews and indexing can follow the purchase flow. Keep the full
// catalog readable but don't let declared crawlers create commercial records.
// Absence of a marker does not prove that the request came from a person.
const crawler = /(?:^|[\s(;])(?:meta-external(?:ads|agent|fetcher)|facebookexternalhit|facebookcatalog|googlebot(?:-image|-video)?|adsbot-google(?:-mobile)?|bingbot|duckduckbot|applebot|gptbot|oai-searchbot|slackbot-linkexpanding|twitterbot|linkedinbot|discordbot)(?=$|[\/\s;,)])/i;
function isAutomatedRead(headers) {
  return crawler.test(headers['user-agent'] || '') ||
    [headers['sec-purpose'], headers.purpose].some(value => /\b(?:prefetch|prerender)\b/i.test(value || ''));
}
const nonces = new Map();
let nextPrune = 0;

function reject(status = 403, code = 'forbidden', message = 'Request denied.') {
  throw new Response(JSON.stringify({ error: { code, message } }), {
    status, headers: { 'content-type': 'application/json', 'cache-control': 'private, no-store' },
  });
}

// Single-process replay protection. Use a shared atomic nonce store if scaling
// this gateway to multiple QUAD processes.
function reserveNonce(nonce, timestamp, now) {
  if (now >= nextPrune) {
    for (const [key, until] of nonces) if (until < now) nonces.delete(key);
    nextPrune = now + 10;
  }
  if (nonces.has(nonce)) reject();
  if (nonces.size >= 50000) reject(503, 'gateway_busy', 'Please try again later.');
  nonces.set(nonce, timestamp + WINDOW);
}

function tooLarge() {
  reject(413, 'upload_too_large', 'The upload is too large.');
}

async function readBody(req, max, digest) {
  const header = req.headers['content-length'];
  if (header && (!/^\d+$/.test(header) || Number(header) > max)) tooLarge();
  const hash = createHash('sha256');
  const chunks = [];
  let size = 0;
  try {
    for await (const chunk of req) {
      size += chunk.byteLength;
      if (size > max) tooLarge();
      hash.update(chunk);
      if (chunk.byteLength) chunks.push(chunk);
    }
  } catch (error) {
    if (error instanceof Response) throw error;
    reject(400, 'invalid_body', 'Unable to read request.');
  }
  if ((header && Number(header) !== size) || (digest && hash.digest('hex') !== digest)) reject();
  if (!size) return null;
  let index = 0;
  return new ReadableStream({
    pull(controller) {
      if (index === chunks.length) controller.close();
      else controller.enqueue(chunks[index++]);
    },
  });
}

// Keep telemetry throttles separate: a noisy visit must not lock out a buyer.
const visitWindows = new Map();
function checkVisitWindow(ip) {
  const now = Date.now();
  let row = visitWindows.get(ip);
  if (!row || row.until <= now) {
    if (visitWindows.size >= 4096) {
      for (const [key,v] of visitWindows) if (v.until<=now) visitWindows.delete(key);
      if (visitWindows.size >= 4096) reject(429, 'busy', 'Please try later.');
    }
    visitWindows.set(ip,row={until:now+60000,count:0});
  }
  if (++row.count>120) reject(429,'rate_limit','Please try later.');
}
const uploads = new Map();
function checkUploadWindow(ip) {
  const now = Date.now();
  let window = uploads.get(ip);
  if (!window || window.until <= now) {
    if (uploads.size >= 4096) {
      for (const [key, value] of uploads) if (value.until <= now) uploads.delete(key);
      if (uploads.size >= 4096) reject(429, 'busy', 'Please try again later.');
    }
    uploads.set(ip, window = { until: now + 60000, count: 0 });
  }
  if (++window.count > 15) reject(429, 'rate_limit', 'Please wait a minute before trying again.');
}

async function customerRequest(req) {
  const { method, headers } = req;
  // Only the dedicated storefront path accepts browser requests. It cannot
  // reach admin routes, override the commerce switch or pass user sessions.
  const direct = req.url.startsWith('/pets/api/');
  const url = direct ? '/api/pet/' + req.url.slice('/pets/api/'.length) : req.url;
  const signature = headers['x-pet-signature'];
  const local = signature === undefined && process.env.NODE_ENV === 'test' &&
    process.env.PET_TEST_LOCAL === 'true' &&
    ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket?.remoteAddress);
  const path = url.split('?')[0];
  const match = path.match(ORDER);
  const action = match?.[1];
  const create = path === '/api/pet/orders' && method === 'POST';
  const config = path === '/api/pet/config' && method === 'GET';
  const resource = match && method === (!action || action.startsWith('files/') ? 'GET' : 'POST');
  const visit = direct && path === '/api/pet/visit' && method === 'POST';
  const callback = direct && path === '/api/pet/callbacks' && method === 'POST';
  if (!callback && !visit && !config && !create && !resource) reject(404, 'not_found', 'Endpoint not found.');
  if (url !== path && !(match && !action && /^\?session_id=cs_[A-Za-z0-9_]{1,250}$/.test(url.slice(path.length)))) reject();
  const token = headers['x-order-token'] || '';
  const contentType = headers['content-type'] || '';
  if (match ? !SHA256.test(token) : !!token) reject();
  if (!/^[\x20-\x7e]{0,512}$/.test(contentType) || headers['content-encoding']) reject();
  let ip;
  let commerce;
  let digest;
  if (direct) {
    if (process.env.PET_STOREFRONT_ENABLED !== 'true') reject(404);
    const shop = new URL(process.env.PET_SITE_ORIGIN);
    const origin = headers.origin;
    if (shop.pathname !== '/pets' || shop.protocol !== 'https:' ||
        (headers['sec-fetch-site'] && !['same-origin','none'].includes(headers['sec-fetch-site'])) ||
        ((origin || method !== 'GET') && origin !== shop.origin)) reject();
    if ((create || action === 'checkout' || callback) && isAutomatedRead(headers))
      reject(403, 'interactive_required', 'Open this page in your browser to continue.');
    // Use only the edge-added hop for coarse throttling. No raw IP is persisted.
    const address = (headers['x-forwarded-for'] || '').split(',').pop().trim() || req.socket.remoteAddress;
    ip = createHmac('sha256',process.env.PET_GATEWAY_SECRET).update('store:'+address).digest('hex');
    if (create || action === 'photos') checkUploadWindow(ip);
    if (visit || callback) {
      if (!/^application\/json(?:;\s*charset=utf-8)?$/i.test(contentType)) reject(415,'invalid_type','JSON required.');
      if (visit) checkVisitWindow(ip);
    }
    commerce = process.env.PET_STOREFRONT_COMMERCE === 'true' ? 'true' : 'false';
  } else if (local) {
    ip = createHash('sha256').update(req.socket.remoteAddress).digest('hex');
    commerce = headers['x-pet-commerce'] === 'false' ? 'false' : 'true';
  } else {
    const secret = process.env.PET_GATEWAY_SECRET;
    if (!secret || secret.length < 32) reject(503, 'gateway_unavailable', 'Order service is unavailable.');
    const now = Math.floor(Date.now() / 1000);
    const time = headers['x-pet-time'];
    const nonce = headers['x-pet-nonce'];
    digest = headers['x-pet-body'];
    ip = headers['x-pet-ip'];
    commerce = headers['x-pet-commerce'];
    if (!SHA256.test(signature) || !/^\d{10}$/.test(time) || Math.abs(Number(time) - now) > WINDOW ||
        !/^[a-f0-9]{32}$/.test(nonce) || !SHA256.test(digest) || !SHA256.test(ip) ||
        (commerce !== 'true' && commerce !== 'false')) reject();
    const canonical = ['pet-v1', time, nonce, method, url, token, contentType, ip, commerce, digest].join('\n');
    const expected = createHmac('sha256', secret).update(canonical).digest();
    if (!timingSafeEqual(expected, Buffer.from(signature, 'hex'))) reject();
    reserveNonce(nonce, Number(time), now);
  }
  if (action === 'checkout' && commerce !== 'true') reject(503, 'checkout_unavailable', 'Checkout is temporarily unavailable.');
  // The public checkout draft contains only style, selected door(s) and campaign tags.
  const max = callback ? 512 : visit ? 256 : direct && create ? 16384 : create || action === 'photos' ? MAX_BODY : action === 'approve' ? 12000 : 0;
  const body = await readBody(req, max, digest);
  const safe = new Headers({ 'cf-connecting-ip': ip, 'x-pet-commerce': commerce });
  // This marker is derived from the actual path and never copied from the visitor.
  if (direct) safe.set('x-pet-public', '1');
  if (direct && match && !action && url===path && method==='GET' &&
      headers['x-pet-checkout-return']==='cancel' && headers.dnt!=='1' && headers['sec-gpc']!=='1' &&
      !isAutomatedRead(headers))
    safe.set('x-pet-checkout-return','cancel');
  if (contentType) safe.set('content-type', contentType);
  if (token) safe.set('x-order-token', token);
  return new Request('https://quadfilmus.com/api' + url.slice('/api/pet'.length), {
    method, headers: safe, body, duplex: 'half',
  });
}

module.exports = { customerRequest };
