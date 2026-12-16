'use strict';

const path = require('node:path');
const fs = require('node:fs');
const { randomUUID } = require('node:crypto');
const fsp = fs.promises;

// Same column names and constraints as the pet storefront's initial D1 schema.
// Hosted on a single persistent QUAD volume, outside the static website tree.
const SCHEMA = `
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY NOT NULL,
  client_id TEXT NOT NULL,
  access_token_hash TEXT NOT NULL,
  data TEXT NOT NULL,
  status TEXT NOT NULL,
  payment_status TEXT DEFAULT 'unpaid' NOT NULL,
  subtotal INTEGER, payment_total INTEGER, checkout_session_id TEXT, checkout_url TEXT,
  shipping_address TEXT, tracking_carrier TEXT, tracking_number TEXT,
  latest_proof_id TEXT, approved_proof_id TEXT, approved_at TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS orders_client_id_unique ON orders(client_id);
CREATE INDEX IF NOT EXISTS orders_created_idx ON orders(created_at);
CREATE TABLE IF NOT EXISTS order_files (
  id TEXT PRIMARY KEY NOT NULL,
  order_id TEXT NOT NULL REFERENCES orders(id),
  kind TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  file_name TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS order_files_order_idx ON order_files(order_id);
CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY NOT NULL,
  count INTEGER NOT NULL,
  reset_at INTEGER NOT NULL
);`;

function databaseAdapter(sql) {
  // A batch must never yield between BEGIN and COMMIT on this shared connection.
  const executions = new WeakMap();
  function statement(query, values) {
    function execute() {
      const info = sql.prepare(query).run(...values);
      return { success: true, results: [], meta: { changes: Number(info.changes), last_row_id: Number(info.lastInsertRowid) } };
    }
    const bound = {
      bind(...args) { return statement(query, args); },
      async first(column) {
        const row = sql.prepare(query).get(...values);
        if (!row) return null;
        return column === undefined ? row : row[column];
      },
      async all() { return { success: true, results: sql.prepare(query).all(...values) }; },
      async run() { return execute(); }
    };
    executions.set(bound, execute);
    return bound;
  }
  return {
    prepare(query) { return statement(query, []); },
    async batch(statements) {
      sql.exec('BEGIN IMMEDIATE');
      try {
        const results = statements.map(s => {
          const execute = executions.get(s);
          if (!execute) throw new TypeError('Expected a statement from this pet store');
          return execute();
        });
        sql.exec('COMMIT');
        return results;
      } catch (error) {
        try { sql.exec('ROLLBACK'); } catch { /* SQLite may have rolled back already. */ }
        throw error;
      }
    }
  };
}

const KEY = /^orders\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(?:jpg|png|webp))$/;
const MAX_FILE = 10 * 1024 * 1024;

function privateDirectory(dir) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  if (!fs.lstatSync(dir).isDirectory()) throw new Error('Expected a private pet store directory');
}

function privateBucket(root) {
  const orders = path.join(root, 'orders');
  privateDirectory(orders);
  async function locate(key, create = false) {
    const match = typeof key === 'string' && KEY.exec(key);
    if (!match) throw new TypeError('Invalid pet file key');
    const dir = path.join(orders, match[1]);
    if (!(await fsp.lstat(orders)).isDirectory()) throw new Error('Invalid pet files directory');
    if (create) {
      try { await fsp.mkdir(dir, { mode: 0o700 }); }
      catch (e) { if (e.code !== 'EEXIST') throw e; }
    }
    if (!(await fsp.lstat(dir)).isDirectory()) throw new Error('Invalid pet order directory');
    return path.join(dir, match[2]);
  }
  return {
    // File type and original name live in order_files. Paths use only server UUIDs.
    async put(key, bytes) {
      if (!(bytes instanceof ArrayBuffer || ArrayBuffer.isView(bytes)) ||
          !bytes.byteLength || bytes.byteLength > MAX_FILE) throw new TypeError('Invalid pet file size or type');
      const buffer = bytes instanceof ArrayBuffer ? Buffer.from(bytes) :
        Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      const dest = await locate(key, true);
      const temp = dest + '.' + randomUUID() + '.tmp';
      const file = await fsp.open(temp, 'wx', 0o600);
      try {
        try { await file.writeFile(buffer); await file.sync(); }
        finally { await file.close(); }
        await fsp.rename(temp, dest);
      } catch (error) {
        await fsp.unlink(temp).catch(() => {});
        throw error;
      }
    },
    async get(key) {
      try {
        const dest = await locate(key);
        const file = await fsp.open(dest, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
        try {
          const stats = await file.stat();
          if (!stats.isFile() || stats.size > MAX_FILE) throw new Error('Invalid stored pet file');
          return { body: await file.readFile() };
        } finally { await file.close(); }
      } catch (e) { if (e.code === 'ENOENT') return null; throw e; }
    },
    async delete(key) {
      try { await fsp.unlink(await locate(key)); }
      catch (e) { if (e.code !== 'ENOENT') throw e; }
    }
  };
}

function openPetStore(dataDir) {
  // Lazy import so installing the module cannot prevent QUAD startup on old Node.
  let DatabaseSync;
  try { ({ DatabaseSync } = require('node:sqlite')); }
  catch (cause) {
    const error = new Error('Pet order storage requires a Node build with node:sqlite (Node 22.13+).', { cause });
    error.code = 'PET_STORE_UNAVAILABLE';
    throw error;
  }
  if (typeof dataDir !== 'string' || !dataDir.trim()) throw new TypeError('Pet orders require a persistent data directory');
  const root = path.resolve(dataDir, 'pet-orders');
  privateDirectory(root);
  const bucket = require('./s3').petPhotoBucket(privateBucket(root));
  if (bucket.remote && process.env.NODE_ENV === 'production') {
    // Keep a wrapped recovery copy on the persistent volume, separate from the bucket.
    // The gateway secret is required to unwrap it. Never put raw keys in SQLite or logs.
    const {createHash, createCipheriv, randomBytes} = require('node:crypto');
    const secrets = [process.env.PET_S3_ENCRYPTION_KEY, process.env.PET_ORDER_LINK_KEY];
    const gateway = process.env.PET_GATEWAY_SECRET;
    if (!secrets.every(key => /^[0-9a-f]{64}$/.test(key || '')) || !gateway || gateway.length < 32)
      throw new Error('Private photo storage keys are missing');
    const wrapKey = createHash('sha256').update('quad-pet-recovery-v1:'+gateway).digest();
    const payload = secrets.join(':');
    const keyId = createHash('sha256').update(wrapKey).update(payload).digest('hex').slice(0,16);
    const backup = path.join(root, 'recovery-v1-'+keyId+'.enc');
    if (!fs.existsSync(backup)) {
      const iv = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm',wrapKey,iv);
      const data = Buffer.concat([cipher.update(payload,'utf8'),cipher.final()]);
      fs.writeFileSync(backup,Buffer.concat([iv,cipher.getAuthTag(),data]),{mode:0o600,flag:'wx',flush:true});
    }
  }
  const filename = path.join(root, 'orders.sqlite');
  const descriptor = fs.openSync(filename, fs.constants.O_CREAT | fs.constants.O_RDWR | fs.constants.O_NOFOLLOW, 0o600);
  fs.closeSync(descriptor);
  const sql = new DatabaseSync(filename);
  try {
    sql.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA synchronous=FULL;');
    if (sql.prepare('PRAGMA journal_mode=WAL').get().journal_mode !== 'wal') throw new Error('Pet store volume must support SQLite WAL');
    sql.exec('BEGIN IMMEDIATE;' + SCHEMA + 'COMMIT;');
    let closed = false;
    return {
      db: databaseAdapter(sql), bucket, sql,
      close() { if (!closed) { sql.close(); closed = true; } }
    };
  } catch (error) { sql.close(); throw error; }
}

module.exports = { openPetStore };
