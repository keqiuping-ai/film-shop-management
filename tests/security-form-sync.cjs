const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const root = process.cwd();
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'quad-meta-webhook-'));
const port = 45000 + Math.floor(Math.random() * 1000);
const baseUrl = `http://127.0.0.1:${port}`;
const verifyToken = 'quad-meta-test-token';
const appSecret = 'quad-meta-test-secret';
const mediaPort = port + 1000;
const mediaUrl = `http://127.0.0.1:${mediaPort}/customer-photo.png`;
const testPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAF/gL+XwX9WQAAAABJRU5ErkJggg==', 'base64');
let output = '';

async function waitForServer() {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) return;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(`Test server did not start.\n${output}`);
}

async function postWebhook(pathname, payload) {
  const rawBody = JSON.stringify(payload);
  const signature = crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex');
  const response = await fetch(`${baseUrl}${pathname}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': `sha256=${signature}` },
    body: rawBody
  });
  const body = await response.json().catch(() => ({}));
  return { response, body };
}

function readDb() {
  return JSON.parse(fs.readFileSync(path.join(dataDir, 'db.json'), 'utf8'));
}

async function run() {
  const mediaServer = http.createServer((req, res) => {
    if(req.url.includes('/1191740383352205/leads?')) return res.end(JSON.stringify({data:[{id:'123456',created_time:'2026-12-26T17:51:50-08:00',field_data:[{name:'phone_number',values:['+17025550101']},{name:'full_name',values:['Mock Home']},{name:'property',values:['Home']}]}]}));
    if(req.url.includes('/475145269022890?')) return res.end(JSON.stringify({access_token:'mock'}));
    if(req.url.includes('/lead-1?'))return res.end(JSON.stringify({id:'lead-1',ad_id:'111111',field_data:[{name:'phone_number',values:['+17025550101']},{name:'full_name',values:['Test Survey']},{name:'where_would_you_consider_security_window_film',values:['Home']}]}));
    if (req.url !== '/customer-photo.png') {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': testPng.length });
    res.end(testPng);
  });
  await new Promise((resolve, reject) => mediaServer.listen(mediaPort, '127.0.0.1', error => error ? reject(error) : resolve()));
  const child = spawn(process.execPath, ['server.js'], {
    cwd: root,
    env: {
      ...process.env,
      META_AUTO_SUBSCRIBE_PAGE_IDS:'475145269022890',
      DATA_DIR: dataDir,
      PORT: String(port),
      HOST: '127.0.0.1',
      ENABLE_CLOUD_DAILY_BACKUPS: 'false',
      META_WEBHOOK_VERIFY_TOKEN: verifyToken,
      META_PAGE_ACCESS_TOKEN: 'local-test', META_GRAPH_API_BASE_URL: 'http://127.0.0.1:'+mediaPort,
      FACEBOOK_PAGE_ACCESS_TOKEN: '',
      META_APP_SECRET: appSecret,
      TWILIO_WEBHOOK_BASE_URL: baseUrl,
      META_MEDIA_ALLOWED_HOSTS: '127.0.0.1',
      META_MEDIA_ALLOW_HTTP: 'true'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  child.stdout.on('data', chunk => { output += chunk; });
  child.stderr.on('data', chunk => { output += chunk; });

  try {
    await waitForServer();

    const leadgen = await postWebhook('/api/meta/webhook', {
      object: 'page',
      entry: [{ id: 'page-1', changes: [{ field: 'leadgen', value: { leadgen_id: 'lead-1', page_id: 'page-1' } }] }]
    });

    assert.equal(leadgen.response.status,200,leadgen.body.error);
    let item=readDb().customerConversations.find(r=>r.externalId==='meta-leadgen:lead-1');
    assert(item && item.phone.includes('5550101') && item.need.includes('Home'));
    await new Promise(resolve=>setTimeout(resolve,4800));
    const matches=readDb().customerConversations.filter(r=>r.phone?.includes('5550101'));
    assert.equal(matches.length,2);
    assert.equal(matches.filter(r=>require(process.cwd()+'/public/security-routing').findAds(r)==='G4').length,1);
    console.log('Security form polling and same-phone business separation OK')
  } finally {
    child.kill('SIGTERM');
    if (child.exitCode === null) await new Promise(resolve => child.once('exit', resolve));
    await new Promise(resolve => mediaServer.close(resolve));
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
}

run().catch(error => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
