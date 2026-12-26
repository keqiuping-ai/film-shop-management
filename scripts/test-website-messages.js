const { test } = require("node:test");
const assert = require("node:assert/strict");
const create = require("../lib/website-messages");
test("guest isolation, delegated inbox access, owner-only deletion, and retry deduplication", async () => {
  let db = { users: [
    { id: "owner", role: "owner", active: true },
    { id: "manager", role: "manager", active: true },
    { id: "sales", role: "sales", active: true },
    { id: "authorized-sales", role: "sales", active: true, permissions: { websiteMessagesReceive: true } },
    { id: "inactive", role: "sales", active: false, permissions: { websiteMessagesReceive: true } },
  ] },
    writes = 0,
    events = 0,
    incomingTranslationCalls = 0,
    emailCalls = 0;
  const route = create({
    readDb: () => db,
    writeDb: (value) => {
      db = JSON.parse(JSON.stringify(value));
      writes++;
    },
    readBody: async (req) => req.body,
    send: (res, status, body) => Object.assign(res, { status, body }),
    notifyDataChanged: (_action, _id, targets) => {
      const granted = db.users.find((user) => user.id === "authorized-sales").permissions.websiteMessagesReceive;
      assert.deepEqual(targets, granted ? ["owner", "authorized-sales"] : ["owner"]);
      events++;
    },
    translateIncoming: async (text) => {
      incomingTranslationCalls++;
      return { text: `中文译文：${text}` };
    },
    translateReply: async () => ({ englishText: "Hello, how can we help?" }),
    sendEmail: async (to, subject, text) => {
      emailCalls++;
      return { ok: true, configured: true, id: `${to}:${subject}:${text.length}` };
    },
  });
  async function call(
    path,
    method = "GET",
    body = {},
    secret = "",
    user = null,
  ) {
    const res = {};
    await route(
      {
        method,
        body,
        headers: { "x-website-chat-token": secret },
        socket: { remoteAddress: "test" },
      },
      res,
      new URL(path, "http://test"),
      user,
    );
    return res;
  }
  assert.equal((await call("/api/website-messages")).status, 403);
  assert.equal(
    (await call("/api/website-chat", "POST", { text: "Hi" })).status,
    400,
  );
  const a = await call("/api/website-chat", "POST", {
    name: "Alice",
    contact: "a@example.test",
    text: "Hello",
    requestId: "1",
  });
  assert.equal(a.status, 200);
  assert.ok(a.body.token);
  assert.equal(a.body.secretHash, undefined);
  const b = await call("/api/website-chat", "POST", {
    name: "Bob",
    contact: "b@example.test",
    text: "Question",
  });
  assert.notEqual(a.body.id, b.body.id);
  const read = await call("/api/website-chat", "GET", {}, a.body.token);
  assert.equal(read.body.messages.length, 1);
  assert.equal(read.body.name, "Alice");
  assert.equal(JSON.stringify(read.body).includes("Bob"), false);
  assert.equal(
    (await call("/api/website-chat", "GET", {}, "wrong")).status,
    404,
  );
  assert.equal(
    (await call("/api/website-chat", "POST", { text: "hack" }, "wrong")).status,
    404,
  );
  const staff = { id: "owner", name: "Owner" };
  for (const id of ["manager", "sales", "inactive"]) {
    const nonOwner = { id, role: "owner" };
    for (const [method, suffix] of [
      ["GET", ""], ["POST", ""], ["POST", "/send-email"],
      ["POST", "/read"],
      ["POST", "/translate-message"], ["POST", "/translate-reply"],
      ["DELETE", `/${a.body.id}`],
    ]) {
      assert.equal((await call("/api/website-messages" + suffix, method, { id: a.body.id }, "", nonOwner)).status, 403);
    }
  }
  const authorized = { id: "authorized-sales", name: "Sales" };
  assert.equal((await call("/api/website-messages", "GET", {}, "", authorized)).body.length, 2);
  assert.equal((await call(`/api/website-messages/${a.body.id}`, "DELETE", {}, "", authorized)).status, 403);
  assert.equal((await call("/api/website-messages/send-email", "POST", { id: a.body.id }, "", authorized)).status, 403);
  const list = await call("/api/website-messages", "GET", {}, "", staff);
  assert.equal(list.body.length, 2);
  assert.equal(JSON.stringify(list.body).includes("secretHash"), false);
  assert.equal(JSON.stringify(list.body).includes(a.body.token), false);
  const aliceMessageId = list.body.find((row) => row.id === a.body.id).messages[0].id;
  const translatedIncoming = await call(
    "/api/website-messages/translate-message",
    "POST",
    { id: a.body.id, messageId: aliceMessageId },
    "",
    staff,
  );
  assert.equal(translatedIncoming.status, 200);
  assert.equal(translatedIncoming.body.translation, "中文译文：Hello");
  const translatedIncomingCached = await call(
    "/api/website-messages/translate-message",
    "POST",
    { id: a.body.id, messageId: aliceMessageId },
    "",
    staff,
  );
  assert.equal(translatedIncomingCached.body.translation, "中文译文：Hello");
  assert.equal(incomingTranslationCalls, 1);
  const guestAfterTranslation = await call(
    "/api/website-chat",
    "GET",
    {},
    a.body.token,
  );
  assert.equal(JSON.stringify(guestAfterTranslation.body).includes("translationZh"), false);
  const staffAfterTranslation = await call(
    "/api/website-messages",
    "GET",
    {},
    "",
    staff,
  );
  assert.equal(
    staffAfterTranslation.body.find((row) => row.id === a.body.id).messages[0]
      .translationZh,
    "中文译文：Hello",
  );
  const translatedReply = await call(
    "/api/website-messages/translate-reply",
    "POST",
    { id: a.body.id, text: "你好，请问需要什么帮助？" },
    "",
    staff,
  );
  assert.equal(translatedReply.status, 200);
  assert.equal(translatedReply.body.englishText, "Hello, how can we help?");
  const blockedChinese = await call(
    "/api/website-messages",
    "POST",
    { id: a.body.id, text: "这段中文不能直接发出去" },
    "",
    staff,
  );
  assert.equal(blockedChinese.status, 400);
  assert.match(blockedChinese.body.error, /阻止发送/);
  await call(
    "/api/website-messages",
    "POST",
    { id: a.body.id, text: "Welcome", requestId: "reply1" },
    "",
    authorized,
  );
  await call(
    "/api/website-messages",
    "POST",
    { id: a.body.id, text: "Welcome", requestId: "reply1" },
    "",
    staff,
  );
  assert.equal(
    (await call("/api/website-chat", "GET", {}, a.body.token)).body.messages
      .length,
    2,
  );
  assert.equal(
    (await call("/api/website-chat", "GET", {}, b.body.token)).body.messages
      .length,
    1,
  );
  const sentEmail = await call(
    "/api/website-messages/send-email",
    "POST",
    {
      id: a.body.id,
      subject: "QUAD FILM information",
      text: "Here are the details you requested.",
      requestId: "email-1",
    },
    "",
    staff,
  );
  assert.equal(sentEmail.status, 200);
  assert.equal(sentEmail.body.email.to, "a@example.test");
  assert.equal(
    sentEmail.body.messages.at(-1).channel,
    "email",
  );
  const duplicateEmail = await call(
    "/api/website-messages/send-email",
    "POST",
    {
      id: a.body.id,
      subject: "QUAD FILM information",
      text: "Here are the details you requested.",
      requestId: "email-1",
    },
    "",
    staff,
  );
  assert.equal(duplicateEmail.body.email.duplicate, true);
  assert.equal(emailCalls, 1);
  const guestAfterEmail = await call(
    "/api/website-chat",
    "GET",
    {},
    a.body.token,
  );
  assert.equal(guestAfterEmail.body.messages.some((message) => message.channel === "email"), false);
  assert.equal(
    (
      await call(
        "/api/website-messages",
        "POST",
        { id: a.body.id, text: "x" },
        "",
        { id: "outsider" },
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await call(
        "/api/website-chat",
        "POST",
        { text: "x".repeat(4001) },
        a.body.token,
      )
    ).status,
    400,
  );
  assert.equal(writes, 5);
  assert.equal(events, 5);

  const deletePath = `/api/website-messages/${a.body.id}`;
  assert.equal((await call(deletePath, "DELETE", {}, "", staff)).status, 200);
  assert.equal((await call(deletePath, "DELETE", {}, "", staff)).status, 200);
  assert.equal(writes, 6);
  const remaining = await call("/api/website-messages", "GET", {}, "", staff);
  assert.deepEqual(remaining.body.map((row) => row.id), [b.body.id]);
  const guestHistory = await call("/api/website-chat", "GET", {}, a.body.token);
  assert.equal(guestHistory.body.messages.length, 2);
  assert.equal(guestHistory.body.removedFromInboxAt, undefined);
  db.users.find((user) => user.id === authorized.id).permissions.websiteMessagesReceive = false;
  assert.equal((await call("/api/website-messages", "GET", {}, "", authorized)).status, 403);
  await call("/api/website-chat", "POST", { text: "Hello", requestId: "1" }, a.body.token);
  assert.equal(writes, 6);
  await call("/api/website-chat", "POST", { text: "A new question", requestId: "2" }, a.body.token);
  const reopened = await call("/api/website-messages", "GET", {}, "", staff);
  assert.equal(reopened.body.find((row) => row.id === a.body.id).messages.at(-1).text, "A new question");
  assert.equal(writes, 7);
  assert.equal(events, 7);

  const current = reopened.body.find((row) => row.id === a.body.id);
  const latestGuestId = current.messages.at(-1).id;
  const readPath = "/api/website-messages/read";
  const markRead = (id) => call(readPath, "POST", { cursors: { [a.body.id]: id } }, "", staff);
  assert.equal((await markRead(latestGuestId)).status, 200);
  await markRead(aliceMessageId);
  await markRead(latestGuestId);
  assert.equal(writes, 8, "Read updates must be monotonic and idempotent");
  assert.equal(events, 7, "Marking read must not trigger a new message event");
  const ownerView = (await call("/api/website-messages", "GET", {}, "", staff)).body.find((row) => row.id === a.body.id);
  assert.equal(ownerView.readThroughMessageId, latestGuestId);
  assert.equal(ownerView.updatedAt, current.updatedAt);
  assert.equal(ownerView.staffReadThrough, undefined);
  db.users.find((user) => user.id === authorized.id).permissions.websiteMessagesReceive = true;
  const otherAccount = await call("/api/website-messages", "GET", {}, "", authorized);
  assert.equal(otherAccount.body.find((row) => row.id === a.body.id).readThroughMessageId, "");
  const guestView = await call("/api/website-chat", "GET", {}, a.body.token);
  assert.equal(guestView.body.readThroughMessageId, undefined);
  assert.equal(guestView.body.staffReadThrough, undefined);
  const nextMessage = await call("/api/website-chat", "POST", { text: "A later message" }, a.body.token);
  const after = (await call("/api/website-messages", "GET", {}, "", staff)).body.find((row) => row.id === a.body.id);
  assert.equal(after.readThroughMessageId, latestGuestId);
  assert.notEqual(nextMessage.body.messages.at(-1).id, after.readThroughMessageId);
});

test("residential and general guest threads cannot read or append across desks", async () => {
  let db = { users: [] };
  const route = create({
    readDb: () => db,
    writeDb: value => { db = value; },
    readBody: async req => req.body,
    send: (res, status, body) => Object.assign(res, {status, body}),
    notifyDataChanged: () => {},
  });
  async function call(path, token, method) {
    const res = {};
    await route({
      headers: {"x-website-chat-token": token}, method,
      socket: {remoteAddress: "test"},
      body: {name: "Test", contact: "user@example.test", text: "Quote"},
    }, res, new URL(path, "http://test"), null);
    return res;
  }
  const regular = "/api/website-chat";
  const security = regular + "?desk=security";
  for (const [path, other] of [[regular, security], [security, regular]]) {
    const {body, status} = await call(path, "", "POST");
    assert.equal(status, 200);
    assert.ok(body.token);
    for (const method of ["GET", "POST"]) {
      assert.equal((await call(other, body.token, method)).status, 404);
    }
    assert.equal((await call(path, body.token, "GET")).body.messages.length, 1);
  }
});
test("security desk checks staff claims without blocking inbound requests or other desks", async () => {
  const user={id:'owner',role:'owner',active:true};
  let db={users:[user]};
  const route=create({readDb:()=>db,writeDb:value=>{db=value},readBody:async req=>req.body,send:(res,status,body)=>Object.assign(res,{status,body}),notifyDataChanged:()=>{}});
  async function call(path,body,staff=null){
    const res={};await route({headers:{},method:'POST',socket:{remoteAddress:'test'},body},res,new URL(path,'http://test'),staff);return res;
  }
  const text="Our film stops intruders";
  const guest=await call('/api/website-chat?desk=security',{name:'Test',contact:'a@example.test',text});
  assert.equal(guest.status,200);
  const id=guest.body.id;
  assert.ok(id);
  assert.equal((await call('/api/website-messages',{id,text},user)).status,400);
  assert.equal((await call('/api/website-messages/send-email',{id,subject:text,text:'Hi'},user)).status,400);
  assert.equal((await call('/api/website-messages',{id,text:'Glass can still break. Entry is possible.'},user)).status,200);
});
