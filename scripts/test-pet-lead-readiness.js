'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { checkPage } = require('../lib/pet-orders/lead-readiness');

const pageId = '800000000000001';
const formId = '800000000000002';
const version = 'v23.0';
const prefix = '/' + version + '/' + pageId + '/';
const marker = 'PRIVATE_TEST_MARKER';

async function fixture(t, respond) {
  const requests = [];
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    requests.push({ url, method: req.method });
    const body = respond(url.pathname.slice(prefix.length), url.searchParams, res);
    if (body !== undefined) res.end(JSON.stringify(body));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => { server.close(); server.closeAllConnections(); });
  const config = {
    graphBaseUrl: 'http://127.0.0.1:' + server.address().port + '/',
    graphVersion: version, pageAccessToken: marker
  };
  const result = await checkPage({
    config, pageId,
    async resolveMetaPageAccessToken(graph, id, options) {
      assert.equal(id, pageId);
      assert.equal(options.redirect, 'error');
      assert.ok(options.signal instanceof AbortSignal);
      return 'resolved-' + marker;
    },
    metaGraphAccessParams(graph, token) {
      return new URLSearchParams({ access_token: token, appsecret_proof: 'proof-' + marker });
    }
  });
  for (const { url, method } of requests) {
    assert.equal(method, 'GET');
    assert.ok([prefix + 'subscribed_apps', prefix + 'leadgen_forms'].includes(url.pathname));
    assert.equal(url.searchParams.get('access_token'), 'resolved-' + marker);
    assert.equal(url.searchParams.get('appsecret_proof'), 'proof-' + marker);
    const fields = url.searchParams.get('fields');
    if (url.pathname.endsWith('/subscribed_apps')) assert.equal(fields, 'id,name,subscribed_fields');
    else assert.ok(['id,name,status,questions,legal_content', 'id,name,status'].includes(fields));
  }
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE_TEST_MARKER|https?:|leadgen_forms|subscribed_apps|555-01/);
  return { ...result, requests };
}

test('only safe page diagnostics and relevant form metadata survive', async t => {
  const { subscriptions, forms, requests } = await fixture(t, (edge, q) => {
    if (edge === 'subscribed_apps') return { data: [{ name: 'Quad Film Lead CRM ' + marker, subscribed_fields: ['leadgen'] }] };
    if (q.has('after')) return { data: [
      { id: '800000000000004', name: 'Holiday_Decals', status: 'ARCHIVED', questions: [{ type: 'EMAIL' }] },
      { id: 'not-numeric-' + marker, name: 'Holiday' }
    ] };
    return { data: [
      {
        id: formId, name: 'Custom_Pet_Decals ' + marker, status: 'ACTIVE',
        questions: [{ key: 'phone_number', label: '(415) 555-0102 ' + marker }],
        legal_content: { custom_disclaimer: { checkboxes: [
          { key: marker, text: 'Send me SMS messages about my pet decal.' },
          { key: marker, text: 'Send email.' }
        ] } }
      },
      { id: '800000000000003', name: 'Carpet Installation ' + marker, status: 'ACTIVE' }
    ], paging: { next: '/no-such-path?' + marker, cursors: { after: 'next-page' } } };
  });
  assert.equal(requests.length, 3);
  assert.equal(requests.find(r => r.url.searchParams.has('after')).url.searchParams.get('after'), 'next-page');
  assert.deepEqual(subscriptions, { status: 200, code: 0, subcode: 0, complete: true, leadgen: true, quadCrmLeadgen: true });
  assert.equal(forms.complete, true);
  assert.deepEqual(forms.items, [
    { id: formId, active: true, legalVisible: true, smsMentioned: true, checkboxCount: 2, smsCheckboxCount: 1, phoneField: true },
    { id: '800000000000004', active: false, legalVisible: false, smsMentioned: null, checkboxCount: null, smsCheckboxCount: null, phoneField: false }
  ]);
});

test('unsupported fields retry only basic metadata and preserve numeric failure diagnostics', async t => {
  const { forms, subscriptions, requests } = await fixture(t, (edge, q, res) => {
    if (edge === 'subscribed_apps') return { data: [
      { name: 'Quad Film CRM', subscribed_fields: ['messages'] },
      { name: 'Squad CRM ' + marker, subscribed_fields: ['leadgen'] }
    ] };
    if (q.get('fields').includes('legal_content')) {
      res.statusCode = 400;
      return { error: { code: 100, error_subcode: 104, message: 'Unsupported field legal_content ' + marker } };
    }
    return { data: [{ id: formId, name: 'Christmas ' + marker, status: 'ACTIVE' }] };
  });
  assert.equal(requests.length, 3);
  assert.equal(subscriptions.leadgen, true);
  assert.equal(subscriptions.quadCrmLeadgen, false);
  assert.deepEqual([forms.detailsStatus, forms.detailsCode, forms.detailsSubcode, forms.status], [400, 100, 104, 200]);
  assert.equal(forms.complete, true);
  assert.deepEqual(forms.items, [{ id: formId, active: true, legalVisible: false, smsMentioned: null,
    checkboxCount: null, smsCheckboxCount: null, phoneField: null }]);
});

test('no redirects, no permissions fallback, no raw errors', async t => {
  const { forms, subscriptions, requests } = await fixture(t, (edge, q, res) => {
    if (edge === 'subscribed_apps') {
      res.writeHead(302, { Location: '/redirected' });
      return {};
    }
    res.statusCode = 403;
    return { error: { message: marker, code: 200, error_subcode: marker } };
  });
  assert.equal(requests.length, 2);
  assert.equal(subscriptions.complete, false);
  assert.equal(forms.complete, false);
  assert.deepEqual([forms.status, forms.code, forms.subcode], [403, 200, 0]);
  assert.deepEqual(forms.items, []);
});

test('invalid targets are rejected before resolving any token', async () => {
  let calls = 0;
  for (const [base, id] of [
    ['https://graph.facebook.com.invalid', pageId], ['http://graph.facebook.com', pageId],
    ['http://127.0.0.1/other', pageId], ['https://user@graph.facebook.com', pageId],
    ['http://127.0.0.1', '12345/leads']
  ]) {
    const result = await checkPage({
      pageId: id, config: { graphBaseUrl: base, graphVersion: version },
      resolveMetaPageAccessToken: () => { calls++; throw new Error(marker); }
    });
    assert.equal(result.subscriptions.complete, false);
    assert.equal(result.forms.complete, false);
  }
  assert.equal(calls, 0);
});

test('resolver failures expose neither URLs nor token fragments', async () => {
  const summary = await checkPage({
    pageId, config: { graphBaseUrl: 'http://127.0.0.1', graphVersion: version },
    resolveMetaPageAccessToken: async () => { throw new Error('https://example.invalid/' + marker); }
  });
  assert.equal(summary.subscriptions.status, 0);
  assert.equal(summary.forms.complete, false);
  assert.doesNotMatch(JSON.stringify(summary), /PRIVATE_TEST_MARKER|https?:/);
});
