'use strict';

const { createHash, createHmac, createCipheriv, createDecipheriv, randomBytes } = require('node:crypto');
const { setTimeout: sleep } = require('node:timers/promises');

const OBJECT = /^orders\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(?:jpg|png|webp)$/;
const MAX = 10 * 1024 * 1024;
const MAGIC = Buffer.from('QPG1');
const OVERHEAD = MAGIC.length + 12 + 16;
const digest = value => createHash('sha256').update(value).digest('hex');
const hmac = (key, value) => createHmac('sha256', key).update(value).digest();

function unavailable(code = 'PET_S3_UNAVAILABLE') {
  return Object.assign(new Error('Private photo storage unavailable'), { code });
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
  const encryption = get('ENCRYPTION_KEY');
  let endpoint;
  try { endpoint = new URL(get('ENDPOINT')); }
  catch { throw unavailable('PET_S3_CONFIG'); }
  if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password ||
      endpoint.search || endpoint.hash || endpoint.pathname !== '/' ||
      !/^[a-z0-9.-]+$/.test(endpoint.hostname) ||
      !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket) ||
      !/^[a-z0-9-]{1,64}$/.test(region) || !/^[A-Za-z0-9_.-]{1,192}$/.test(id) ||
      !secret || !['', 'true', 'false'].includes(pathStyle) ||
      (encryption && !/^[0-9a-f]{64}$/i.test(encryption))) throw unavailable('PET_S3_CONFIG');
  if (pathStyle === 'true') endpoint.pathname = '/' + bucket + '/';
  else endpoint.hostname = bucket + '.' + endpoint.hostname;
  return { id, secret, region, base: endpoint.href, key: encryption ? Buffer.from(encryption, 'hex') : null };
}

// Optional application-level encryption. Back up the separate key securely before use.
// AAD binds each ciphertext to its original order and file identifier.
function encode(key, object, bytes) {
  if (!key) return bytes;
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(object));
  const encrypted = Buffer.concat([cipher.update(bytes), cipher.final()]);
  return Buffer.concat([MAGIC, iv, cipher.getAuthTag(), encrypted]);
}
function decode(key, object, bytes) {
  const encrypted = bytes.subarray(0, MAGIC.length).equals(MAGIC);
  if (!encrypted && !key) return bytes;
  if (!encrypted || !key || bytes.length <= OVERHEAD) throw unavailable('PET_S3_INTEGRITY');
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(4, 16));
    decipher.setAAD(Buffer.from(object));
    decipher.setAuthTag(bytes.subarray(16, OVERHEAD));
    return Buffer.concat([decipher.update(bytes.subarray(OVERHEAD)), decipher.final()]);
  } catch { throw unavailable('PET_S3_INTEGRITY'); }
}

async function readLimited(response, limit) {
  const length = response.headers.get('content-length');
  if (!response.body || (length !== null && (!/^\d+$/.test(length) || Number(length) > limit))) {
    await response.body?.cancel().catch(() => {});
    throw unavailable('PET_S3_INTEGRITY');
  }
  let total = 0;
  const chunks = [];
  for await (const chunk of response.body) {
    total += chunk.byteLength;
    if (total > limit) throw unavailable('PET_S3_INTEGRITY');
    chunks.push(chunk);
  }
  if (!total || (length !== null && Number(length) !== total)) throw unavailable('PET_S3_INTEGRITY');
  return Buffer.concat(chunks, total);
}

function petPhotoBucket(localBucket, env = process.env, request = globalThis.fetch) {
  const config = s3Config(env);
  if (!config) return localBucket;
  function objectName(key) {
    if (typeof key !== 'string' || !OBJECT.test(key)) throw new TypeError('Invalid pet file key');
    return 'quad-pets/v1/' + key;
  }
  async function transfer(method, object, bytes) {
    const url = new URL(object, config.base);
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await request(url.href, {
          method, body: bytes, redirect: 'error', signal: AbortSignal.timeout(15000),
          headers: signedHeaders(method, url, bytes, config, new Date())
        });
        if (method === 'GET' && res.status === 200) {
          return await readLimited(res, MAX + (config.key ? OVERHEAD : 0));
        }
        await res.body?.cancel().catch(() => {});
        if (res.status === 404 && method !== 'PUT') return null;
        if (method !== 'GET' && [200, 204].includes(res.status)) return;
        if (![408, 429, 500, 502, 503, 504].includes(res.status)) throw unavailable();
      } catch (error) {
        if (error?.code === 'PET_S3_UNAVAILABLE' || error?.code === 'PET_S3_INTEGRITY') throw error;
      }
      if (!attempt) await sleep(150 + Math.floor(Math.random() * 100));
    }
    throw unavailable();
  }
  return {
    remote: true,
    async put(key, data) {
      const object = objectName(key);
      if (!(data instanceof ArrayBuffer || ArrayBuffer.isView(data)) ||
          !data.byteLength || data.byteLength > MAX) throw new TypeError('Invalid pet file size or type');
      if (await localBucket.get(key)) throw unavailable('PET_S3_KEY_CONFLICT');
      const bytes = data instanceof ArrayBuffer ? Buffer.from(data) :
        Buffer.from(data.buffer, data.byteOffset, data.byteLength);
      await transfer('PUT', object, encode(config.key, object, bytes));
    },
    async get(key) {
      const object = objectName(key);
      const local = await localBucket.get(key);
      if (local) return local;
      const data = await transfer('GET', object);
      if (data === null) return null;
      return { body: decode(config.key, object, data) };
    },
    async delete(key) {
      // Called for uncommitted writes only. Never delete a legacy local photo.
      await transfer('DELETE', objectName(key));
    }
  };
}

// A single replaceable, authenticated report. Independent of both storefront
// assets and order files. There is no client-supplied key or public URL.
function reportBucket(env = process.env, request = globalThis.fetch) {
  const config = s3Config(env);
  if (!config?.key) throw unavailable('PET_S3_CONFIG');
  const object = 'quad-pets/reports/v1/summary.bin';
  const url = new URL(object, config.base);
  const max = 128 * 1024;
  async function transfer(method, body) {
    const res = await request(url.href, {
      method, body, redirect:'error', signal:AbortSignal.timeout(10000),
      headers:signedHeaders(method,url,body,config,new Date())
    });
    if (method === 'GET' && res.status === 200)
      return decode(config.key,object,await readLimited(res,max+OVERHEAD));
    await res.body?.cancel().catch(() => {});
    if (method !== 'PUT' || ![200,204].includes(res.status)) throw unavailable();
  }
  return {
    read: () => transfer('GET'),
    write: bytes => {
      if (!Buffer.isBuffer(bytes) || !bytes.length || bytes.length > max)
        throw new TypeError('Invalid report size');
      return transfer('PUT',encode(config.key,object,bytes));
    }
  };
}

module.exports = { petPhotoBucket, reportBucket };
