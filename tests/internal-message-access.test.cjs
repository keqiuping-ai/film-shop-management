const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const server = fs.readFileSync(path.join(__dirname, '../server.js'), 'utf8');
const owner = { id: 'owner', role: 'owner' };
const staff = { id: 'staff', role: 'clerk' };
const other = { id: 'other', role: 'manager' };

function fixture() {
  const db = { users: [owner, staff, other], messages: [
    { id: 'private', fromUserId: staff.id, toUserId: other.id, text: 'Private' },
    { id: 'direct', fromUserId: staff.id, toUserId: owner.id, text: 'Direct' },
    { id: 'group', scope: 'group', groupId: 'all-staff', fromUserId: staff.id, text: 'Shared' }
  ] };
  const context = vm.createContext({
    db, path, CUSTOMER_CODEX_GROUP_ID: 'codex', CUSTOMER_CODEX_USER: { id: 'bot' },
    send: (_, status, data) => ({ status, data }), sanitizeDbForUser: () => ({}),
    readDb: () => db, readBody: () => context.body, sanitizeMessageAttachment: () => null,
    translateInternalMessageWithAi: () => null, id: () => 'new', audit() {}, writeDb() {}, notifyDataChanged() {}
  });
  const block = (start, end) => server.slice(server.indexOf(start), server.indexOf(end, server.indexOf(start)));
  vm.runInContext(block('function canDeleteInternalMessages', 'function voiceCallsForUser'), context);
  const routes = block("  if (url.pathname === '/api/messages')", "  if (req.method === 'POST' && url.pathname === '/api/realtime-translation/session')")
    + block("  if (req.method === 'DELETE' && url.pathname.startsWith('/api/messages/'))", "  if (req.method === 'POST' && url.pathname === '/api/import/prospects')");
  const request = vm.runInContext('(async (user, req, url, res) => {' + routes + '})', context);
  return { db, context, call: (user, method, suffix, body) => {
    context.body = body;
    return request(user, { method }, new URL('https://example.test/api/messages' + suffix), {});
  } };
}

test('only the unique active owner may delete visible internal messages', async () => {
  const { db, call } = fixture();
  for (const user of [staff, other]) assert.equal((await call(user, 'DELETE', '/private')).status, 403);
  assert.equal((await call(owner, 'DELETE', '/private')).status, 403);
  assert.equal((await call(owner, 'DELETE', '/direct')).status, 200);
  assert.equal((await call(owner, 'DELETE', '/group')).status, 200);
  assert.equal((await call(owner, 'DELETE', '/group')).status, 200);
  assert.deepEqual(db.messages.map(row => row.id), ['private']);
  db.users.push({ id: 'secondary', role: 'owner' });
  assert.equal((await call(owner, 'DELETE', '/group')).status, 403);
});

test('history keeps old direct chats, unread messages and attachment search scoped', async () => {
  const { db, context, call } = fixture();
  for (let index = 0; index < 5100; index++) {
    db.messages.push({ id: String(index), scope: 'group', groupId: 'all-staff', fromUserId: staff.id,
      readByUserIds: index === 3 ? [] : [owner.id], attachment: { name: 'Sample.png' } });
  }
  const snapshot = context.internalMessageSnapshot(db, owner);
  assert(snapshot.messages.some(row => row.id === 'direct'));
  assert(snapshot.messages.some(row => row.id === '3'));
  assert(!snapshot.messages.some(row => row.id === 'private'));
  const page = (await call(owner, 'GET', '?threadId=__all_staff__&q=sample')).data;
  assert.equal(page.messages.length, 50);
  assert.equal(page.hasMore, true);
  const older = (await call(owner, 'GET', '?threadId=__all_staff__&before=' + page.nextBefore)).data;
  assert.equal(older.messages.at(-1).id, '5049');
  assert.equal((await call(owner, 'GET', '?threadId=staff&before=private')).status, 400);
  assert.equal((await call(owner, 'GET', '?threadId=other')).data.messages.length, 0);
});

test('quoted replies cannot reference another conversation or copy private text', async () => {
  const { db, call } = fixture();
  for (const replyToId of ['private', 'group']) {
    assert.equal((await call(owner, 'POST', '', { toUserId: staff.id, text: 'Reply', replyToId })).status, 400);
  }
  assert.equal((await call(owner, 'POST', '', { toUserId: staff.id, text: 'Reply', replyToId: 'direct' })).status, 200);
  assert.equal(db.messages.at(-1).replyToId, 'direct');
  assert.equal(db.messages.at(-1).text, 'Reply');
});
