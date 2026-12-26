const filmReview = require("./film-review");
const crypto = require("crypto");
const digest = (value) =>
  crypto.createHash("sha256").update(value).digest("hex");
module.exports = function createWebsiteMessages({
  readDb,
  writeDb,
  readBody,
  send,
  notifyDataChanged,
  translateIncoming = null,
  translateReply = null,
  sendEmail = null,
}) {
  const rates = new Map();
  function canReceive(user) {
    return Boolean(user && user.active !== false
      && (user.role === "owner" || user.permissions?.websiteMessagesReceive === true));
  }
  function notifyRecipients(db, action, rowId) {
    const recipients = (db.users || []).filter(canReceive).map((user) => user.id);
    if (recipients.length) notifyDataChanged(action, rowId, recipients);
  }
  const safe = (row, staffUserId = "") => {
    const { secretHash, removedFromInboxAt, removedFromInboxBy, staffReadThrough, ...rest } = row;
    return {
      ...rest,
      ...(staffUserId ? { readThroughMessageId: staffReadThrough?.[staffUserId] || "" } : {}),
      messages: (rest.messages || []).filter((message) => staffUserId || message.channel !== "email").map((message) => {
        if (staffUserId) return { ...message };
        const { translationZh, translationSourceText, ...publicMessage } = message;
        return publicMessage;
      }),
    };
  };
  return async function handle(req, res, url, user) {
    const residential = url.searchParams.get("desk") === "security";
    const guest = url.pathname === "/api/website-chat";
    const staff = url.pathname.startsWith("/api/website-messages");
    if (!guest && !staff) return false;
    const deleteMatch = staff && url.pathname.match(/^\/api\/website-messages\/([\w-]+)$/);
    const deleting = req.method === "DELETE" && Boolean(deleteMatch);
    if (!["GET", "POST"].includes(req.method) && !deleting) {
      send(res, 405, { error: "Method not allowed" });
      return true;
    }
    const body = req.method === "POST" ? await readBody(req) : {};
    // Read after the asynchronous request body, so concurrent writes are preserved.
    const db = readDb();
    const employee = staff && (db.users || []).find((u) => u.id === user?.id);
    if (staff && (!canReceive(employee) || (
      (deleting || url.pathname === "/api/website-messages/send-email") && employee.role !== "owner"
    ))) {
      send(res, 403, { error: "当前账号没有执行此网站客户留言操作的权限" });
      return true;
    }
    const rows = db.websiteMessages || [];
    if (deleting) {
      const row = rows.find((item) => item.id === deleteMatch[1]);
      if (row && !row.removedFromInboxAt) {
        row.removedFromInboxAt = new Date().toISOString();
        row.removedFromInboxBy = user.id;
        writeDb(db);
        notifyRecipients(db, "website-message-delete", row.id);
      }
      send(res, 200, { ok: true });
      return true;
    }
    const inbox = rows.filter((row) => !row.removedFromInboxAt);
    if (staff && url.pathname === "/api/website-messages/read") {
      if (req.method !== "POST") {
        send(res, 405, { error: "Method not allowed" });
        return true;
      }
      const cursors = body.cursors && typeof body.cursors === "object" ? body.cursors : {};
      let changed = false;
      for (const row of inbox) {
        if (!Object.hasOwn(cursors, row.id)) continue;
        const messageId = cursors[row.id];
        const messages = row.messages || [];
        const next = messages.findIndex((message) => message.role === "guest" && message.id === messageId);
        if (next < 0) continue;
        const previousId = row.staffReadThrough?.[employee.id];
        const previous = messages.findIndex((message) => message.id === previousId);
        if (next <= previous) continue;
        row.staffReadThrough = { ...row.staffReadThrough, [employee.id]: messageId };
        changed = true;
      }
      if (changed) writeDb(db);
      send(res, 200, { ok: true });
      return true;
    }
    if (staff && url.pathname === "/api/website-messages/send-email") {
      if (req.method !== "POST") {
        send(res, 405, { error: "Method not allowed" });
        return true;
      }
      const row = inbox.find((item) => item.id === String(body.id || ""));
      if (!row) {
        send(res, 404, { error: "找不到客户会话" });
        return true;
      }
      const emailMatch = String(row.email || row.contact || "").match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
      const email = String(emailMatch?.[0] || "").toLowerCase();
      const subject = String(body.subject || "").trim();
      const text = String(body.text || "").trim();
      const requestId = String(body.requestId || "").slice(0, 100);
      const warning = filmReview.check(row, subject + " " + text);
      if (warning) { send(res, 400, { error: warning }); return true; }
      if (!email) {
        send(res, 400, { error: "该客户没有有效邮箱，无法发送邮件" });
        return true;
      }
      if (!subject || subject.length > 200) {
        send(res, 400, { error: "请输入邮件主题（最多 200 个字符）" });
        return true;
      }
      if (!text || text.length > 8000) {
        send(res, 400, { error: "请输入邮件正文（最多 8000 个字符）" });
        return true;
      }
      const duplicate = requestId && (row.messages || []).find(
        (message) => message.channel === "email" && message.requestId === requestId,
      );
      if (duplicate) {
        send(res, 200, { ...safe(row, employee.id), email: { to: email, duplicate: true } });
        return true;
      }
      if (typeof sendEmail !== "function") {
        send(res, 503, { error: "邮件服务暂不可用" });
        return true;
      }
      const result = await sendEmail(email, subject, text);
      if (!result?.ok) {
        send(res, result?.configured === false ? 503 : 502, {
          error: result?.error || "邮件发送失败",
        });
        return true;
      }
      // Sending is complete. Re-read before saving the audit entry so a message
      // received while the provider request was in flight cannot be overwritten.
      const latestDb = readDb();
      const latestRow = (latestDb.websiteMessages || []).find((item) => item.id === row.id);
      if (!latestRow) {
        send(res, 409, { error: "客户会话已更新，请刷新后查看邮件记录" });
        return true;
      }
      latestRow.messages = latestRow.messages || [];
      latestRow.messages.push({
        id: crypto.randomUUID(),
        requestId,
        role: "staff",
        channel: "email",
        name: user.name || "QUAD FILM",
        emailTo: email,
        subject,
        text,
        providerId: String(result.id || ""),
        createdAt: new Date().toISOString(),
      });
      latestRow.updatedAt = new Date().toISOString();
      writeDb(latestDb);
      notifyRecipients(latestDb, "website-message-email", latestRow.id);
      send(res, 200, { ...safe(latestRow, employee.id), email: { to: email, id: result.id || "" } });
      return true;
    }
    if (staff && url.pathname === "/api/website-messages/translate-message") {
      if (req.method !== "POST") {
        send(res, 405, { error: "Method not allowed" });
        return true;
      }
      const row = inbox.find((item) => item.id === String(body.id || ""));
      const message = row?.messages?.find(
        (item) => item.id === String(body.messageId || "") && item.role === "guest",
      );
      if (!message) {
        send(res, 404, { error: "找不到这条客户留言" });
        return true;
      }
      if (
        message.translationZh &&
        message.translationSourceText === message.text
      ) {
        send(res, 200, { translation: message.translationZh });
        return true;
      }
      if (typeof translateIncoming !== "function") {
        send(res, 503, { error: "客户留言翻译暂不可用" });
        return true;
      }
      try {
        const translated = await translateIncoming(message.text);
        const translation = String(translated?.text || translated || "").trim();
        if (!translation) throw new Error("AI 没有返回中文译文");
        // The AI request is asynchronous. Re-read before writing so a new customer
        // message or staff reply cannot be lost while translation is in flight.
        const latestDb = readDb();
        const latestRow = (latestDb.websiteMessages || []).find(
          (item) => item.id === row.id,
        );
        const latestMessage = latestRow?.messages?.find(
          (item) => item.id === message.id,
        );
        if (!latestMessage || latestMessage.text !== message.text) {
          send(res, 409, { error: "留言已更新，请重新打开后翻译" });
          return true;
        }
        latestMessage.translationZh = translation.slice(0, 8000);
        latestMessage.translationSourceText = latestMessage.text;
        writeDb(latestDb);
        notifyRecipients(latestDb, "website-message-translation", row.id);
        send(res, 200, { translation: latestMessage.translationZh });
      } catch (error) {
        send(res, 502, { error: error.message || "客户留言翻译失败" });
      }
      return true;
    }
    if (staff && url.pathname === "/api/website-messages/translate-reply") {
      if (req.method !== "POST") {
        send(res, 405, { error: "Method not allowed" });
        return true;
      }
      const row = inbox.find((item) => item.id === String(body.id || ""));
      const text = String(body.text || "").trim();
      if (!row) {
        send(res, 404, { error: "找不到客户会话" });
        return true;
      }
      if (!text || text.length > 4000) {
        send(res, 400, { error: "请先输入需要翻译的中文回复" });
        return true;
      }
      if (!/[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/u.test(text)) {
        send(res, 400, { error: "输入框里没有检测到中文，无需翻译" });
        return true;
      }
      if (typeof translateReply !== "function") {
        send(res, 503, { error: "客户回复翻译暂不可用" });
        return true;
      }
      try {
        const translated = await translateReply(text);
        const englishText = String(
          translated?.englishText || translated?.text || translated || "",
        ).trim();
        if (!englishText) throw new Error("AI 没有返回英文译文");
        send(res, 200, { chineseText: text, englishText });
      } catch (error) {
        send(res, 502, { error: error.message || "客户回复翻译失败" });
      }
      return true;
    }
    if (staff && url.pathname !== "/api/website-messages") return false;
    const secret = String(req.headers["x-website-chat-token"] || "");
    let row = guest
      ? rows.find((r) => secret && r.secretHash === digest(secret) && (r.desk === "security") === residential)
      : inbox.find((r) => r.id === body.id);
    if (guest && req.method === "GET") {
      send(res, secret && !row ? 404 : 200, row ? safe(row) : { messages: [] });
      return true;
    }
    if (staff && req.method === "GET") {
      send(
        res,
        200,
        inbox
          .map((item) => safe(item, employee.id))
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
      );
      return true;
    }
    let text = String(body.text || "").trim();
    const warning = staff && filmReview.check(row, text);
    if (warning) { send(res, 400, { error: warning }); return true; }
    let callback;
    if (guest && residential && body.callback) {
      const {zip, time, consent} = body.callback;
      const digits = String(body.contact || "").replace(/[^0-9]/g,"").replace(/^1(?=\d{10}$)/,"");
      if (secret || typeof body.name !== "string" || !body.name.trim() || body.name.length>90 ||
          !/^[2-9]\d{2}[2-9]\d{6}$/.test(digits) || /^(.)\1{9}$/.test(digits) ||
          !/^\d{5}$/.test(zip) || !["9am–12pm","12pm–3pm","3pm–6pm"].includes(time) ||
          consent !== true || !/^[a-f0-9-]{36}$/i.test(body.requestId||"")) {
        send(res,400,{error:"Check your phone, ZIP, callback time and permission."});
        return true;
      }
      const phone = "+1"+digits;
      const receivedAt = new Date().toISOString();
      if (rows.some(r=>r.desk==="security" && r.callback?.phone===phone &&
          (r.messages[0]?.requestId===body.requestId || Date.now()-Date.parse(r.createdAt)<60000))) {
        send(res,200,{received:true});return true;
      }
      body.contact = phone;
      callback = {phone,zip,time,consent:true,receivedAt,source:"A-call",adId:"120251602105230061",
        permission:"I agree to a call from QUAD Film about this estimate."};
      text = "A2 · Callback requested · "+time+" Las Vegas time\nZIP "+zip+" · "+phone+"\n"+callback.permission;
    }
    if (!text || text.length > 4000) {
      send(res, 400, {
        error: "Please enter a message (maximum 4000 characters).",
      });
      return true;
    }
    if (
      staff &&
      /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/u.test(text)
    ) {
      send(res, 400, {
        error:
          "检测到中文，系统已阻止发送。请先点击“中英AI翻译”，确认输入框已变成英文。",
      });
      return true;
    }
    if (guest) {
      if (secret && !row) {
        send(res, 404, { error: "Conversation not found" });
        return true;
      }
      const ip = row
        ? `conversation:${row.id}`
        : `new:${String(
            req.headers["x-forwarded-for"] ||
              req.socket.remoteAddress ||
              "unknown",
          )
            .split(",")[0]
            .trim()}`;
      const now = Date.now();
      if (rates.size > 10000)
        for (const [key, value] of rates)
          if (now - value.at > 60000) rates.delete(key);
      const rate = rates.get(ip);
      if (rate && now - rate.at < 60000 && rate.count >= 30) {
        send(res, 429, {
          error: "Please wait a minute before sending more messages.",
        });
        return true;
      }
      rates.set(
        ip,
        !rate || now - rate.at >= 60000
          ? { at: now, count: 1 }
          : { ...rate, count: rate.count + 1 },
      );
    }
    let newSecret;
    if (!row) {
      if (staff) {
        send(res, 404, { error: "Conversation not found" });
        return true;
      }
      const name = String(body.name || "")
        .trim()
        .slice(0, 100);
      const contact = String(body.contact || "")
        .trim()
        .slice(0, 200);
      if (!name || !contact) {
        send(res, 400, { error: "Please enter your name and email or phone." });
        return true;
      }
      newSecret = crypto.randomBytes(32).toString("hex");
      row = {
        id: crypto.randomUUID(),
        secretHash: digest(newSecret),
        ...(callback ? {callback} : {}),
        ...(residential ? { desk: "security" } : {}),
        name,
        contact,
        createdAt: new Date().toISOString(),
        messages: [],
      };
      rows.push(row);
    }
    const requestId = String(body.requestId || "").slice(0, 100);
    if (
      !requestId ||
      !row.messages.some(
        (m) =>
          m.requestId === requestId && m.role === (guest ? "guest" : "staff"),
      )
    ) {
      if (guest) {
        delete row.removedFromInboxAt;
        delete row.removedFromInboxBy;
      }
      row.messages.push({
        id: crypto.randomUUID(),
        requestId,
        role: guest ? "guest" : "staff",
        name: guest ? row.name : user.name || "QUAD FILM",
        text,
        createdAt: new Date().toISOString(),
      });
      row.updatedAt = new Date().toISOString();
      db.websiteMessages = rows;
      writeDb(db);
      notifyRecipients(db, "website-message", row.id);
    }
    if(callback){ send(res,200,{received:true}); return true; }
    send(res, 200, {
      ...safe(row, employee?.id),
      ...(newSecret ? { token: newSecret } : {}),
    });
    return true;
  };
};
