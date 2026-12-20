'use strict';
const { createHash, createHmac } = require('node:crypto');
const { setTimeout: sleep } = require('node:timers/promises');

// A read-only public route. No object path is derived from visitor input.
const MAX_FILE = 10 * 1024 ** 2, MAX_RELEASE = 50 * 1024 ** 2, MAX_COUNT = 1024;
const MAX_MANIFEST = 512 * 1024;
const SHA = /^[a-f0-9]{64}$/;
const TYPES = new Map(Object.entries({
  html:'text/html; charset=utf-8', js:'application/javascript; charset=utf-8',
  mjs:'application/javascript; charset=utf-8', css:'text/css; charset=utf-8',
  jpg:'image/jpeg', jpeg:'image/jpeg', png:'image/png', webp:'image/webp', svg:'image/svg+xml',
  avif:'image/avif', gif:'image/gif', ico:'image/x-icon', woff:'font/woff', woff2:'font/woff2'
}));
const digest = value => createHash('sha256').update(value).digest('hex');
const hmac = (key, value) => createHmac('sha256', key).update(value).digest();

function unavailable(code = 'SHOP_STORAGE') {
  return Object.assign(new Error('Storefront storage unavailable'), { code });
}

// All keys, paths and header values come from this service, never original filenames.
// Single-part AWS Signature V4 with signed payload, no query parameters or ACLs.
function signedHeaders(method, url, bytes, config, now) {
  const time = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const day = time.slice(0, 8);
  const scope = day + '/' + config.region + '/s3/aws4_request';
  const hash = digest(bytes || '');
  const headers = { host: url.host, 'x-amz-content-sha256': hash, 'x-amz-date': time };
  if (bytes) headers['content-type'] = 'application/octet-stream';
  const names = Object.keys(headers).sort();
  const signed = names.join(';');
  const canonical = names.map(name => name + ':' + headers[name] + '\n').join('');
  const request = [method, url.pathname, '', canonical, signed, hash].join('\n');
  const stringToSign = ['AWS4-HMAC-SHA256', time, scope, digest(request)].join('\n');
  const secret = hmac('AWS4' + config.secret, day);
  const signingKey = hmac(hmac(hmac(secret, config.region), 's3'), 'aws4_request');
  const signature = hmac(signingKey, stringToSign).toString('hex');
  headers.authorization = 'AWS4-HMAC-SHA256 Credential=' + config.id + '/' + scope +
    ', SignedHeaders=' + signed + ', Signature=' + signature;
  return headers;
}

function s3Config(env) {
  const get = name => String(env['PET_S3_' + name] || '').trim();
  const enabled = get('ENABLED');
  if (!enabled || enabled === 'false') return null;
  if (enabled !== 'true') throw unavailable('PET_S3_CONFIG');
  const id = get('ACCESS_KEY_ID'), secret = get('SECRET_ACCESS_KEY');
  const bucket = get('BUCKET'), region = get('REGION') || 'auto';
  const pathStyle = get('FORCE_PATH_STYLE');
  let endpoint;
  try { endpoint = new URL(get('ENDPOINT')); }
  catch { throw unavailable('PET_S3_CONFIG'); }
  if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password ||
      endpoint.search || endpoint.hash || endpoint.pathname !== '/' ||
      !/^[a-z0-9.-]+$/.test(endpoint.hostname) ||
      !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket) ||
      !/^[a-z0-9-]{1,64}$/.test(region) || !/^[A-Za-z0-9_.-]{1,192}$/.test(id) ||
      !secret || !['', 'true', 'false'].includes(pathStyle)) throw unavailable('PET_S3_CONFIG');
  if (pathStyle === 'true') endpoint.pathname = '/' + bucket + '/';
  else endpoint.hostname = bucket + '.' + endpoint.hostname;
  return { id, secret, region, base: endpoint.href };
}

async function readLimited(response, limit) {
  const length = response.headers.get('content-length');
  if (!response.body || (length !== null && (!/^\d+$/.test(length) || Number(length) > limit))) {
    await response.body?.cancel().catch(() => {});
    throw unavailable('SHOP_INTEGRITY');
  }
  let total = 0;
  const chunks = [];
  for await (const chunk of response.body) {
    total += chunk.byteLength;
    if (total > limit) throw unavailable('SHOP_INTEGRITY');
    chunks.push(chunk);
  }
  if (!total || (length !== null && Number(length) !== total)) throw unavailable('SHOP_INTEGRITY');
  return Buffer.concat(chunks, total);
}

// Immutable object keys may only name hashes. current.json is the only moving reference.
function openShopBucket(env, request = globalThis.fetch) {
  const config = s3Config(env);
  if (!config) throw unavailable('SHOP_NOT_CONFIGURED');
  async function exchange(name, body) {
    if (!/^(?:current\.json|releases\/[a-f0-9]{64}\.json|blobs\/[a-f0-9]{64})$/.test(name)) throw unavailable('SHOP_KEY');
    const limit = name.startsWith('blobs/') ? MAX_FILE : MAX_MANIFEST;
    if (body !== undefined && (!Buffer.isBuffer(body) || !body.length || body.length > limit))
      throw unavailable('SHOP_SIZE');
    const method = body ? 'PUT' : 'GET';
    const url = new URL('storefront/' + name, config.base);
    for (let i = 0; i < 2; i++) {
      try {
        const response = await request(url.href, {
          method, headers: signedHeaders(method, url, body, config, new Date()),
          body, redirect:'error', signal:AbortSignal.timeout(15000)
        });
        if (!body && response.status === 200) return await readLimited(response, limit);
        await response.body?.cancel().catch(() => {});
        if (!body && response.status === 404) return null;
        if (body && [200, 204].includes(response.status)) return;
        if (![408, 429, 500, 502, 503, 504].includes(response.status))
          throw unavailable('SHOP_HTTP_' + response.status);
      } catch (err) {
        if (err?.code?.startsWith?.('SHOP_')) throw err;
      }
      if (i === 0) await sleep(150);
    }
    throw unavailable();
  }
  return {
    get: name => exchange(name),
    put: (name, data) => {
      if (!Buffer.isBuffer(data)) throw unavailable('SHOP_SIZE');
      return exchange(name, data);
    }
  };
}

function typeFor(name) {
  if (typeof name !== 'string' || !name || name.length > 240) return null;
  if (name === 'index.html') return TYPES.get('html');
  const parts = name.split('/');
  if (parts.length > 12 || !parts.every(p => /^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,119}$/.test(p) && !p.includes('..'))) return null;
  if (parts.length > 1 && !/^(assets|images|fonts|_next\/static)\//.test(name)) return null;
  if (parts.some(p => /^(?:api|admin|orders|quad-pets|storefront|releases|blobs|private|uploads)$/i.test(p))) return null;
  const ext = parts.at(-1).split('.').pop();
  return parts.at(-1).includes('.') && ext !== 'html' ? TYPES.get(ext) || null : null;
}

// One canonical byte representation gives the entire release its SHA-256 identity.
function buildManifest(list) {
  if (!Array.isArray(list) || !list.length || list.length > MAX_COUNT) throw unavailable('SHOP_FILE_COUNT');
  const files = new Map();
  let total = 0, previous = '';
  for (const entry of list) {
    if (!Array.isArray(entry) || entry.length !== 3) throw unavailable('SHOP_MANIFEST');
    const [name, hash, size] = entry;
    const type = typeFor(name);
    if (!type || name <= previous || typeof hash !== 'string' || !SHA.test(hash) ||
        !Number.isSafeInteger(size) || size < 1 || size > MAX_FILE || (total += size) > MAX_RELEASE)
      throw unavailable('SHOP_MANIFEST');
    previous = name;
    files.set(name, { hash, size, type });
  }
  if (!files.has('index.html')) throw unavailable('SHOP_NO_INDEX');
  const bytes = Buffer.from(JSON.stringify({ version:1, files:list }));
  if (bytes.length > MAX_MANIFEST) throw unavailable('SHOP_SIZE');
  return { id:digest(bytes), bytes, total, files };
}

function parseManifest(bytes, id) {
  if (!Buffer.isBuffer(bytes) || bytes.length > MAX_MANIFEST || !SHA.test(id) || digest(bytes) !== id)
    throw unavailable('SHOP_INTEGRITY');
  const result = buildManifest(JSON.parse(bytes).files);
  if (result.id !== id) throw unavailable('SHOP_MANIFEST');
  return result;
}

function parsePointer(bytes) {
  if (!Buffer.isBuffer(bytes) || bytes.length > 256) throw unavailable('SHOP_POINTER');
  const { release, version } = JSON.parse(bytes);
  if (version !== 1 || typeof release !== 'string' || !SHA.test(release)) throw unavailable('SHOP_POINTER');
  return release;
}

function checkBlob(file, data) {
  if (!Buffer.isBuffer(data) || data.length !== file.size || digest(data) !== file.hash)
    throw unavailable('SHOP_INTEGRITY');
  return data;
}

function createShopAssets(env = process.env, request = globalThis.fetch) {
  // No credential checks on unrelated QUAD requests. A failed refresh keeps the last good version briefly.
  let bucket, active, previous, expiry = 0, staleUntil = 0, refreshing;
  let cacheBytes = 0;
  const cache = new Map(), loading = new Map();
  const cacheLimit = 64 * 1024 ** 2;
  async function current() {
    const now = Date.now();
    if (now < expiry) {
      if (active && now < staleUntil) return active;
      throw unavailable();
    }
    if (!refreshing) {
      refreshing = (async () => {
        bucket ||= openShopBucket(env, request);
        const id = parsePointer(await bucket.get('current.json'));
        if (active?.id !== id) {
          const next = parseManifest(await bucket.get('releases/' + id + '.json'), id);
          previous = active;
          active = next;
        }
        expiry = Date.now() + 15000;
        staleUntil = Date.now() + 5 * 60000;
        return active;
      })().catch(() => {
        expiry = Date.now() + 3000;
        if (active && Date.now() < staleUntil) return active;
        throw unavailable();
      }).finally(() => { refreshing = null; });
    }
    return refreshing;
  }
  async function load(file) {
    const key = file.hash;
    const hit = cache.get(key);
    if (hit) {
      if (file.size !== hit.length) throw unavailable('SHOP_INTEGRITY');
      cache.delete(key);
      cache.set(key, hit);
      return hit;
    }
    if (!loading.has(key)) {
      const work = bucket.get('blobs/' + key).then(data => {
        const verified = checkBlob(file, data);
        while (cacheBytes + verified.length > cacheLimit) {
          const oldest = cache.keys().next().value;
          cacheBytes -= cache.get(oldest).length;
          cache.delete(oldest);
        }
        cache.set(key, verified);
        cacheBytes += verified.length;
        return verified;
      }).finally(() => loading.delete(key));
      loading.set(key, work);
    }
    const result = await loading.get(key);
    if (result.length !== file.size) throw unavailable('SHOP_INTEGRITY');
    return result;
  }
  const securityHeaders = (isIndex = false) => ({
    'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer',
    'Cross-Origin-Resource-Policy':'same-origin', 'X-Frame-Options':'DENY',
    'Content-Security-Policy':`default-src 'none'; base-uri 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:${isIndex ? ' https://www.facebook.com/tr/' : ''}; connect-src 'self'; font-src 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'`
  });
  const common = securityHeaders();
  const page = securityHeaders(true);
  async function handle(req, res) {
    function stop(status, extras = {}) {
      res.writeHead(status, { ...common, 'Cache-Control':'no-store', ...extras });
      res.end();
    }
    if (!['GET','HEAD'].includes(req.method)) return stop(405, { Allow:'GET, HEAD' });
    // Reject non-canonical encodings, alternate separators and dot segments before URL normalization.
    const path = String(req.url || '').split('?', 1)[0];
    // Only these two public paths lead to the free preview. Never forward
    // query strings or caller-provided destinations to the shop.
    if (path === '/pets/fb12' || path === '/pets/fb12/')
      return stop(302, { Location:'/pets/?tryon=1&utm_source=facebook&utm_medium=organic_social&utm_campaign=pets_us_free&utm_content=org_fbc' });
    if (path === '/pets/ig12' || path === '/pets/ig12/')
      return stop(302, { Location:'/pets/?tryon=1&utm_source=instagram&utm_medium=organic_social&utm_campaign=pets_us_free&utm_content=org_igc' });
    if (path === '/pets') {
      const q = req.url.slice(path.length);
      return stop(308, { Location:'/pets/' + (/^\?[\x21-\x7e]*$/.test(q) ? q : '') });
    }
    if (!path.startsWith('/pets/')) return stop(404);
    const name = path.slice(6) || 'index.html';
    if (!typeFor(name)) return stop(404);
    let file, data;
    const hashed = /[.-][a-zA-Z0-9_-]{8,}\.[a-z0-9]+$/.test(name) && (/^(?:assets|_next\/static)\//.test(name) || /^app\.[A-Z0-9]{8}\.(?:js|css)$/.test(name));
    try {
      const release = await current();
      file = release.files.get(name) || (hashed && previous?.files.get(name));
      if (!file) return stop(404);
      if (req.method !== 'HEAD') data = await load(file);
    } catch {
      return stop(503, { 'Retry-After':'5' });
    }
    const etag = '"' + file.hash + '"';
    const headers = {
      ...(name === 'index.html' ? page : common), 'Content-Type':file.type, ETag:etag,
      'Cache-Control':name === 'index.html' ? 'public, no-cache' :
        hashed ? 'public, max-age=31536000, immutable' : 'public, max-age=300, must-revalidate'
    };
    const tags = String(req.headers?.['if-none-match'] || '').split(',').map(t => t.trim().replace(/^W\//, ''));
    if (tags.includes(etag) || tags.includes('*')) {
      res.writeHead(304, headers);
      return res.end();
    }
    res.writeHead(200, { ...headers, 'Content-Length':file.size });
    res.end(data);
  }
  return { handle };
}

module.exports = { createShopAssets, openShopBucket, typeFor, buildManifest, parseManifest, parsePointer,
  checkBlob, digest, MAX_FILE, MAX_RELEASE, MAX_COUNT };
