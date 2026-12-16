'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { checkTwilioHistory, hasPetLink, isOptOut } = require('../lib/pet-orders/sms-history');

const to = '+12025550123';
const accountSid = 'AC' + '0'.repeat(32);
const path = '/2010-04-01/Accounts/' + accountSid + '/Messages.json';
const out = { account_sid:accountSid, to, direction:'outbound-api', status:'delivered', body:'Thanks for getting in touch.' };
const incoming = { account_sid:accountSid, from:to, direction:'inbound', status:'received', body:'When are you open?' };
const page = (messages = [], next_page_uri = null) => ({ messages, next_page_uri });

async function local(t) {
  const state = { requests:[], reply:() => page() };
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    state.requests.push({ url, method:req.method, authorized:req.headers.authorization ===
      'Basic ' + Buffer.from(accountSid + ':dummy').toString('base64') });
    const body = state.reply(url, res);
    if (body !== undefined) res.end(JSON.stringify(body));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => { server.close(); server.closeAllConnections(); });
  state.config = { accountSid, authToken:'dummy', apiBaseUrl:'http://127.0.0.1:' + server.address().port };
  state.check = () => checkTwilioHistory(state.config, to);
  return state;
}

test('Pet links include bare, tracked and Messenger-wrapped URLs', () => {
  for (const value of ['https://quadfilmus.com/pets/', 'www.QuadFilmUS.com/PETS?x=1',
    'Visit quadfilmus.com/pets', 'Open /pets/', 'https://example.invalid/?u=https%3A%2F%2Fquadfilmus.com%2Fpets%2F'])
    assert.equal(hasPetLink(value), true);
  for (const value of [null, 'https://quadfilmus.com/', 'pets', 'notquadfilmus.com/pets', 'quadfilmus.com/petshop'])
    assert.equal(hasPetLink(value), false);
});

test('Opt-out phrases include short commands and ordinary refusals', () => {
  for (const value of [' Stop! ', 'STOPALL', 'Unsubscribe', 'opt-out', 'End', 'Revoke', 'quit', 'Cancel',
    'Please stop texting me', 'Please don’t contact me again.', 'Remove my number', 'Wrong number', 'BAJA', '退订'])
    assert.equal(isOptOut(value), true);
  for (const value of ['', 'Thanks!', 'Do you stop printing at 5?', 'What is the price?'])
    assert.equal(isOptOut(value), false);
});

test('Two read-only, exact-number requests across different sender numbers', async t => {
  const fake = await local(t);
  assert.equal(await fake.check(), '');
  fake.reply = url => url.searchParams.has('To') ? page([{ ...out, from:'+12025550111' }]) : page([incoming]);
  assert.equal(await fake.check(), '');
  assert.equal(fake.requests.length, 4);
  for (const { url, method, authorized } of fake.requests) {
    assert.equal(method, 'GET');
    assert.equal(authorized, true);
    assert.equal(url.pathname, path);
    assert.equal(url.searchParams.get('PageSize'), '100');
    assert.equal(url.searchParams.get('To') || url.searchParams.get('From'), to);
    assert.equal(url.searchParams.has('To'), !url.searchParams.has('From'));
  }
  assert.equal(fake.requests.filter(r => r.url.searchParams.has('To')).length, 2);
});

test('Previous links block even without a final status. Inbound STOP takes priority.', async t => {
  const fake = await local(t);
  for (const status of ['sent', 'queued', 'delivered', 'undelivered', 'failed', undefined]) {
    fake.reply = url => url.searchParams.has('To') ? page([{ ...out, status, body:'Shop at quadfilmus.com/pets' }]) : page();
    assert.equal(await fake.check(), 'prior-link');
  }
  fake.reply = url => url.searchParams.has('To') ? page([{ ...out, body:'Visit /pets' }]) : page([{ ...incoming, body:'STOP' }]);
  assert.equal(await fake.check(), 'opt-out');
  fake.reply = url => url.searchParams.has('To') ? page([{ ...out, error_code:21610 }]) : page();
  assert.equal(await fake.check(), 'opt-out');
});

test('Pagination stays on the exact Twilio account, number and resource', async t => {
  const fake = await local(t);
  const next = path + '?Page=1&PageToken=demo&To=%2B12025550123&PageSize=100';
  fake.reply = url => !url.searchParams.has('To') ? page() :
    url.searchParams.has('PageToken') ? page([{ ...out, body:'https://quadfilmus.com/pets/' }]) : page([out], next);
  assert.equal(await fake.check(), 'prior-link');
  assert.equal(fake.requests.length, 3);
  for (const bad of ['http://127.0.0.1:1' + next, next.replace(accountSid, 'AC'+'a'.repeat(32)),
    next.replace('Messages', 'Calls'), next.replace('50123', '50124'), next + '&To=%2B12025550123',
    next.replace('To=', 'From='), next + '&DateSent=2026-12-01', next.replace(/&To=.*$/, '')]) {
    fake.requests.length = 0;
    fake.reply = url => url.searchParams.has('To') ? page([out], bad) : page();
    assert.equal(await fake.check(), 'history-unavailable');
    assert.equal(fake.requests.length, 2);
  }
  fake.requests.length = 0;
  fake.reply = url => url.searchParams.has('To') ? page([out], next.replace('demo','page' + fake.requests.length)) : page();
  assert.equal(await fake.check(), 'history-unavailable');
  assert.equal(fake.requests.length, 6);
});

test('No results can be inferred from malformed, incomplete, wrong-number or rejected reads', async t => {
  const fake = await local(t);
  for (const body of [null, {}, { messages:[] }, page('unexpected'), page([{ ...out, to:'+12025550124' }]),
    page([{ ...out, account_sid:'different' }]), page([{ ...out, direction:'inbound' }]),
    page([{ ...out, body:'' }]), page([{ ...out, status:'unknown' }])]) {
    fake.reply = url => url.searchParams.has('To') ? body : page();
    assert.equal(await fake.check(), 'history-unavailable');
  }
  fake.reply = url => url.searchParams.has('From') ? page([{ ...incoming, from:'+12025550124' }]) : page();
  assert.equal(await fake.check(), 'history-unavailable');
  for (const status of [302, 401, 429, 503]) {
    fake.reply = (url, res) => {
      if (url.searchParams.has('From')) res.writeHead(status, { Location:'/other' });
      return page();
    };
    assert.equal(await fake.check(), 'history-unavailable');
  }
  assert.equal(fake.requests.some(r => r.url.pathname !== path), false);
});

test('Invalid configuration and phone numbers never initiate a request', async t => {
  const fake = await local(t);
  const blocked = t.mock.method(globalThis, 'fetch', () => { throw new Error('Unexpected fetch'); });
  for (const patch of [{ accountSid:'invalid' }, { authToken:'' }, { apiBaseUrl:fake.config.apiBaseUrl+'/other' },
    { apiBaseUrl:'https://api.twilio.com.invalid' }, { apiBaseUrl:'http://api.twilio.com' }])
    assert.equal(await checkTwilioHistory({ ...fake.config, ...patch }, to), 'history-unavailable');
  for (const value of ['+442025550123', '', to + 'x123', '2025550123'])
    assert.equal(await checkTwilioHistory(fake.config, value), 'history-unavailable');
  assert.equal(fake.requests.length, 0);
  assert.equal(blocked.mock.callCount(), 0);
});

test('A single deadline covers both lookups, including incomplete responses', async t => {
  const fake = await local(t);
  fake.reply = (url, res) => { res.write('{"messages":['); };
  const timeout = AbortSignal.timeout.bind(AbortSignal);
  const timer = t.mock.method(AbortSignal, 'timeout', () => timeout(50));
  assert.equal(await fake.check(), 'history-unavailable');
  assert.equal(timer.mock.callCount(), 1);
  assert.ok(timer.mock.calls[0].arguments[0] <= 10000);
});
