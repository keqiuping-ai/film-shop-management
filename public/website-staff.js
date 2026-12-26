(() => {
  let rows = [],
    active = "",
    loading = false;
  let residential = false;
  const isSecurity = row => row.desk === "security";
  const visibleRows = () => rows.filter(row => isSecurity(row) === residential);
  let accountId = "";
  let observedGuestIds = null;
  let savingReads = false;
  const drafts = new Map();
  const emailDrafts = new Map();
  const incomingTranslations = new Map();
  const replyTranslations = new Map();
  let replyTranslationBusy = false;
  let inboxRevision = 0;
  let deleting = false;
  const esc = (s) =>
    String(s || "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const auth = () => localStorage.getItem("filmShopCloud.token") || "";
  const currentUser = () => window.getQuadCallContext?.()?.user;
  const isOwner = () => currentUser()?.role === "owner";
  function canAccess() {
    const user = currentUser();
    return Boolean(auth() && (user?.role === "owner" || user?.permissions?.websiteMessagesReceive === true));
  }
  function readLocal(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  const readKey = (id) => `quad.website-read.${accountId}.${id}`;
  const messageIndex = (row, id) => row.messages.findIndex((message) => message.id === id);
  function readIndex(row) {
    return Math.max(messageIndex(row, row.readThroughMessageId), messageIndex(row, row.localReadThrough));
  }
  const unreadMessages = (row) => row.messages.slice(readIndex(row) + 1).filter((message) => message.role === "guest");
  const unread = (row) => unreadMessages(row).length;
  function restoreLocalReads() {
    let legacySeen = {};
    try {
      legacySeen = JSON.parse(readLocal("quad.website-seen." + auth().slice(-20)) || "{}") || {};
    } catch {}
    for (const row of rows) {
      const stored = messageIndex(row, readLocal(readKey(row.id)));
      const legacyTime = legacySeen[row.id];
      const legacy = legacyTime ? row.messages.findLastIndex(
        (message) => message.role === "guest" && message.createdAt <= legacyTime,
      ) : -1;
      const latest = Math.max(readIndex(row), stored, legacy);
      if (latest >= 0) row.localReadThrough = row.messages[latest].id;
    }
  }
  function markRead(row) {
    const latest = unreadMessages(row).at(-1);
    if (!latest) return;
    row.localReadThrough = latest.id;
    try {
      localStorage.setItem(readKey(row.id), latest.id);
    } catch {}
  }
  async function syncReadCursors() {
    if (savingReads || !canAccess()) return;
    const cursors = Object.fromEntries(rows.filter((row) =>
      messageIndex(row, row.localReadThrough) > messageIndex(row, row.readThroughMessageId),
    ).map((row) => [row.id, row.localReadThrough]));
    if (!Object.keys(cursors).length) return;
    const userId = accountId;
    savingReads = true;
    try {
      await request({ cursors }, "/api/website-messages/read");
      if (accountId !== userId) return;
      for (const row of rows) {
        const id = cursors[row.id];
        if (messageIndex(row, id) > messageIndex(row, row.readThroughMessageId)) row.readThroughMessageId = id;
      }
    } catch {
      // Keep local read state and retry on the next refresh.
    } finally {
      savingReads = false;
    }
  }
  const containsChinese = (value) =>
    /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/u.test(String(value || ""));
  const emailFor = (row) =>
    String(row?.email || row?.contact || "").match(
      /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
    )?.[0]?.toLowerCase() || "";
  const incomingTranslationEligible = (message) => {
    if (message?.role !== "guest" || !message?.text) return false;
    const probe = String(message.text).replace(
      /(?:https?:\/\/|www\.)\S+|\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b/gi,
      "",
    );
    return /[^\p{Script=Han}\P{L}]/u.test(probe);
  };
  async function request(body, path = "/api/website-messages", method = body ? "POST" : "GET") {
    const token = auth();
    if (!canAccess()) throw Error("当前账号没有网站客户留言权限");
    const r = await fetch(path, {
      method,
      headers: {
        Authorization: "Bearer " + token,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      cache: "no-store",
    });
    const data = await r.json();
    if (token !== auth() || !canAccess()) throw Error("登录状态已变更");
    if (!r.ok) throw Error(data.error || "Unable to load messages");
    return data;
  }
  function translationHtml(message) {
    if (!incomingTranslationEligible(message)) return "";
    const state = incomingTranslations.get(message.id);
    const text = message.translationZh || state?.text || "";
    const status = text
      ? esc(text)
      : state?.error
        ? "翻译暂不可用，稍后会自动重试"
        : "翻译中…";
    return `<div class="website-message-translation" data-website-translation="${esc(message.id)}"><span>AI 中文</span><small>${status}</small></div>`;
  }
  async function translateIncomingMessages(row) {
    if (!row) return;
    for (const message of row.messages || []) {
      if (!incomingTranslationEligible(message) || message.translationZh) continue;
      let state = incomingTranslations.get(message.id);
      if (state?.pending || (state?.error && Date.now() - state.at < 60_000)) continue;
      state = { pending: true };
      incomingTranslations.set(message.id, state);
      try {
        const result = await request(
          { id: row.id, messageId: message.id },
          "/api/website-messages/translate-message",
        );
        state.text = String(result.translation || "");
        message.translationZh = state.text;
        message.translationSourceText = message.text;
      } catch (error) {
        state.error = true;
        state.at = Date.now();
      } finally {
        state.pending = false;
      }
      if (active !== row.id) continue;
      const node = document.querySelector(
        `[data-website-translation="${CSS.escape(message.id)}"] small`,
      );
      if (node)
        node.textContent =
          state.text || (state.error ? "翻译暂不可用，稍后会自动重试" : "");
    }
  }
  function updateComposer() {
    const panel = document.getElementById("websiteStaffPanel");
    if (!panel) return;
    const input = panel.querySelector("[data-text]");
    const sendButton = panel.querySelector("[data-send]");
    const translateButton = panel.querySelector("[data-translate-reply]");
    const warning = panel.querySelector("[data-language-warning]");
    const preview = panel.querySelector("[data-translation-preview]");
    const text = String(input?.value || "");
    const blocked = containsChinese(text);
    if (sendButton) sendButton.disabled = blocked || replyTranslationBusy;
    if (translateButton) {
      translateButton.disabled = replyTranslationBusy || !text.trim();
      translateButton.textContent = replyTranslationBusy
        ? "正在翻译…"
        : "🌐 中英AI翻译";
    }
    if (warning) {
      warning.hidden = !blocked;
      warning.textContent = blocked
        ? "检测到中文：为防止误发，当前不能发送。请先点击“中英AI翻译”，确认输入框已变成英文。"
        : "";
    }
    const translated = replyTranslations.get(active);
    if (preview) {
      const show = translated && translated.englishText === text.trim();
      preview.hidden = !show;
      preview.innerHTML = show
        ? `<div><strong>中文原文</strong><p>${esc(translated.chineseText)}</p></div><div><strong>英文发送内容</strong><p>${esc(translated.englishText)}</p></div>`
        : "";
    }
  }
  function badge() {
    window.QuadSecurity?.sync();
    const n = rows.filter(row => !isSecurity(row)).reduce((sum, r) => sum + unread(r), 0);
    document
      .querySelectorAll("[data-website-count]")
      .forEach((e) => (e.textContent = n || ""));
    const b = document.getElementById("websiteStaffLaunch");
    if (b) b.textContent = "🌐 网站客户留言" + (n ? " (" + n + ")" : "");
    const notice = document.getElementById("websiteStaffNotice");
    if (notice && !rows.some((row) => row.id === notice.dataset.conversationId
      && unreadMessages(row).some((message) => message.id === notice.dataset.messageId))) {
      notice.remove();
      launch.style.background = "#e4f4f6";
      launch.title = "";
    }
  }
  function draw() {
    const panel = document.getElementById("websiteStaffPanel");
    if (!panel) return;
    const r = visibleRows().find((row) => row.id === active);
    if (r && document.visibilityState === "visible") markRead(r);
    const list = panel.querySelector("[data-list]");
    list.innerHTML =
      visibleRows()
        .map(
          (r) =>
            `<button data-id="${esc(r.id)}" style="display:block;width:100%;padding:12px;text-align:left;background:${active === r.id ? "#e4f4f6" : "white"};border:1px solid #dae3e6;color:#17212b">${esc(r.name)} ${unread(r) ? "<b>● " + unread(r) + "</b>" : ""}<small style="display:block">${esc(r.messages.at(-1)?.text.slice(0, 65))}</small></button>`,
        )
        .join("") || "暂无网站客户留言";
    list.querySelectorAll("[data-id]").forEach(
      (b) =>
        (b.onclick = () => {
          const input = panel.querySelector("[data-text]");
          drafts.set(active, input.value);
          panel.querySelector("[data-email-form]").hidden = true;
          active = b.dataset.id;
          input.value = drafts.get(active) || "";
          draw();
        }),
    );
    panel.querySelector("[data-delete]").hidden = !r || !isOwner();
    panel.querySelector("[data-delete]").disabled = deleting;
    panel.querySelector("[data-form]").hidden = !r;
    panel.querySelector("[data-title]").textContent = r
      ? r.name + " · " + r.contact
      : "请选择客户会话";
    const emailButton = panel.querySelector("[data-email-toggle]");
    const customerEmail = emailFor(r);
    if (emailButton) {
      emailButton.hidden = !r || !isOwner();
      emailButton.disabled = !customerEmail;
      emailButton.textContent = customerEmail ? "✉️ 发邮件" : "无有效邮箱";
      emailButton.title = customerEmail || "该客户没有有效邮箱";
    }
    const history = panel.querySelector("[data-history]");
    const signature = JSON.stringify(r?.messages || []);
    if (history.dataset.signature !== signature) {
      history.dataset.signature = signature;
      const bottom =
        history.scrollHeight - history.clientHeight - history.scrollTop < 80;
      history.innerHTML = (r?.messages || [])
        .map(
          (m) =>
            `<article class="website-staff-message ${m.role === "guest" ? "guest" : "staff"} ${m.channel === "email" ? "email" : ""}"><b>${m.channel === "email" ? "✉️ 邮件 · " : ""}${esc(m.name)} · ${esc(new Date(m.createdAt).toLocaleString())}</b>${m.channel === "email" ? `<small>收件人：${esc(m.emailTo)} · 主题：${esc(m.subject)}</small>` : ""}<p>${esc(m.text)}</p>${translationHtml(m)}</article>`,
        )
        .join("");
      if (bottom) history.scrollTop = history.scrollHeight;
    }
    updateComposer();
    void translateIncomingMessages(r);
    badge();
    void syncReadCursors();
  }
  async function refresh() {
    if (!canAccess() || loading || deleting || document.hidden) return;
    loading = true;
    const revision = inboxRevision;
    try {
      const incoming = await request();
      if (revision !== inboxRevision || deleting) return;
      const previousReads = new Map(rows.map((row) => [row.id, row.localReadThrough]));
      rows = incoming;
      for (const row of rows) row.localReadThrough = previousReads.get(row.id);
      restoreLocalReads();
      const fresh = observedGuestIds && rows.find((row) =>
        unreadMessages(row).some((message) => !observedGuestIds.has(message.id)),
      );
      const freshMessage = fresh && unreadMessages(fresh).findLast((message) => !observedGuestIds.has(message.id));
      observedGuestIds ||= new Set();
      for (const row of rows) {
        for (const message of row.messages) {
          if (message.role === "guest") observedGuestIds.add(message.id);
        }
      }
      if (!visibleRows().some((row) => row.id === active)) {
        active = (visibleRows().find((row) => unread(row)) || visibleRows()[0])?.id || "";
        syncSelectedDraft(document.getElementById("websiteStaffPanel"));
      }
      badge();
      draw();
      void syncReadCursors();
      if (freshMessage && !document.getElementById("websiteStaffPanel")) {
        const toast = document.getElementById("websiteStaffLaunch");
        toast.style.background = "#ffe17b";
        toast.title = "有新的网站客户留言，点击查看";
        let notice = document.getElementById("websiteStaffNotice");
        if (!notice) {
          notice = document.createElement("button");
          notice.id = "websiteStaffNotice";
          notice.style =
            "position:fixed;top:22px;right:22px;z-index:10030;max-width:320px;padding:18px;background:#fff2bd;color:#17212b;border:1px solid #dab54a;border-radius:12px;box-shadow:0 3px 20px #0003;cursor:pointer";
          notice.onclick = () => {
            const conversationId = notice.dataset.conversationId;
            notice.remove();
            open(conversationId);
          };
          document.body.append(notice);
          setTimeout(() => notice.remove(), 12000);
        }
        notice.dataset.conversationId = fresh.id;
        notice.dataset.messageId = freshMessage.id;
        notice.textContent = (isSecurity(fresh) ? "住宅防侵入膜新咨询：" : "新的网站客户留言：") + fresh.name + " · 点击回复";
      }
    } catch (e) {
      const status = document.querySelector("#websiteStaffPanel [data-status]");
      if (status) status.textContent = e.message;
    } finally {
      loading = false;
    }
  }
  function syncSelectedDraft(panel) {
    if (!panel) return;
    panel.querySelector("[data-text]").value = drafts.get(active) || "";
    panel.querySelector("[data-email-form]").hidden = true;
  }
  function open(conversationId = "", security = false) {
    if (!canAccess() || document.getElementById("websiteStaffPanel")) return;
    document.getElementById("websiteStaffNotice")?.remove();
    document.getElementById("websiteStaffLaunch").style.background = "#e4f4f6";
    launch.title = "";
    const targetRow = rows.find(row => row.id === conversationId);
    residential = targetRow ? isSecurity(targetRow) : security;
    const choices = visibleRows();
    active =
      (
        targetRow ||
        choices.find((r) => unread(r)) ||
        choices.find((r) => r.id === active) ||
        choices[0]
      )?.id || "";
    const p = document.createElement("section");
    p.id = "websiteStaffPanel";
    p.style =
      "position:fixed;inset:5vh 3vw;z-index:10020;background:#f7fafb;color:#17212b;border:1px solid #cddde2;border-radius:14px;padding:18px;box-shadow:0 5px 30px #0005;display:flex;flex-direction:column;font:16px system-ui";
    p.innerHTML = `<header style="display:flex;justify-content:space-between;align-items:center;gap:8px"><div style="display:flex;align-items:center;flex-wrap:wrap;gap:8px"><strong>网站客户留言</strong><button class="btn" type="button" data-manage-access hidden>管理接收权限</button></div><button class="btn" data-close>关闭 ×</button></header><div class="website-staff-layout"><div data-list class="website-staff-list"></div><div class="website-staff-conversation"><div class="website-customer-head"><b data-title style="overflow-wrap:anywhere"></b><div style="display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px"><button class="btn website-email-toggle" type="button" data-email-toggle hidden>✉️ 发邮件</button><button class="btn danger" type="button" data-delete hidden>删除会话</button></div></div><form data-email-form class="website-email-form" hidden><div><strong>直接发送邮件</strong><small>收件人：<span data-email-to></span></small></div><label>主题<input data-email-subject maxlength="200" required placeholder="请输入邮件主题"></label><label>正文<textarea data-email-text maxlength="8000" required rows="5" placeholder="请输入邮件正文…"></textarea></label><div class="website-email-actions"><span data-email-status role="status"></span><button class="btn" type="button" data-email-cancel>取消</button><button class="btn primary" type="submit" data-email-send>发送邮件</button></div></form><div data-history class="website-staff-history" aria-live="polite"></div><form data-form class="website-staff-form"><div data-translation-preview class="website-reply-translation" hidden></div><div class="website-staff-translate-row"><button class="btn" type="button" data-translate-reply>🌐 中英AI翻译</button><span data-status role="status"></span></div><textarea data-text maxlength="4000" required rows="3" placeholder="可以先输入中文，翻译成英文后再发送…"></textarea><div data-language-warning class="website-language-warning" role="alert" hidden></div><button class="btn primary" data-send type="submit">发送回复</button></form></div></div>`;
    if (residential) p.querySelector("header strong").textContent = "防侵入膜 · 网站咨询";
    if (residential) {
      const tip=document.createElement("small");
      tip.textContent="仅书面核实后报价。禁承诺阻入、时长、保险或隔热效果。事故转主管。";
      p.querySelector("[data-form]").prepend(tip);
    }
    document.body.append(p);
    p.querySelector("[data-close]").onclick = () => p.remove();
    const manageAccess = p.querySelector("[data-manage-access]");
    manageAccess.hidden = !isOwner() || typeof window.setPage !== "function";
    manageAccess.onclick = () => {
      if (!isOwner()) return;
      p.remove();
      window.closeModal?.();
      window.setPage("users");
    };
    const emailForm = p.querySelector("[data-email-form]");
    const closeEmail = () => {
      emailForm.hidden = true;
      p.querySelector("[data-email-status]").textContent = "";
    };
    p.querySelector("[data-email-toggle]").onclick = () => {
      const row = rows.find((item) => item.id === active);
      const email = emailFor(row);
      if (!email) return;
      const saved = emailDrafts.get(active) || {};
      p.querySelector("[data-email-to]").textContent = email;
      p.querySelector("[data-email-subject]").value = saved.subject || "Message from QUAD FILM";
      p.querySelector("[data-email-text]").value = saved.text || "";
      emailForm.hidden = false;
      p.querySelector("[data-email-text]").focus();
    };
    p.querySelector("[data-email-cancel]").onclick = closeEmail;
    ["[data-email-subject]", "[data-email-text]"].forEach((selector) => {
      p.querySelector(selector).addEventListener("input", () => {
        emailDrafts.set(active, {
          subject: p.querySelector("[data-email-subject]").value,
          text: p.querySelector("[data-email-text]").value,
        });
      });
    });
    emailForm.onsubmit = async (event) => {
      event.preventDefault();
      const target = active;
      const subject = p.querySelector("[data-email-subject]").value.trim();
      const text = p.querySelector("[data-email-text]").value.trim();
      const button = p.querySelector("[data-email-send]");
      const status = p.querySelector("[data-email-status]");
      if (!target || !subject || !text) return;
      button.disabled = true;
      status.textContent = "正在发送邮件…";
      try {
        await request(
          { id: target, subject, text, requestId: crypto.randomUUID() },
          "/api/website-messages/send-email",
        );
        emailDrafts.delete(target);
        status.textContent = "邮件发送成功，已保留记录。";
        await refresh();
        setTimeout(() => {
          if (active === target) closeEmail();
        }, 1200);
      } catch (error) {
        status.textContent = error.message;
      } finally {
        button.disabled = false;
      }
    };
    const replyInput = p.querySelector("[data-text]");
    syncSelectedDraft(p);
    p.querySelector("[data-delete]").onclick = async () => {
      const row = rows.find((item) => item.id === active);
      if (!isOwner() || !row || deleting || !confirm(`从网站留言列表删除「${row.name}」的整段会话？客户再次留言时会重新显示。`)) return;
      deleting = true;
      inboxRevision++;
      p.querySelector("[data-delete]").disabled = true;
      try {
        await request(null, `/api/website-messages/${encodeURIComponent(row.id)}`, "DELETE");
        rows = rows.filter((item) => item.id !== row.id);
        drafts.delete(row.id);
        emailDrafts.delete(row.id);
        replyTranslations.delete(row.id);
        for (const message of row.messages) incomingTranslations.delete(message.id);
        if (active === row.id) {
          active = visibleRows()[0]?.id || "";
          syncSelectedDraft(document.getElementById("websiteStaffPanel"));
        }
      } catch (error) {
        alert(error.message);
      } finally {
        deleting = false;
        badge();
        draw();
        void refresh();
      }
    };
    replyInput.addEventListener("input", () => {
      drafts.set(active, replyInput.value);
      const translated = replyTranslations.get(active);
      if (translated && translated.englishText !== replyInput.value.trim())
        replyTranslations.delete(active);
      updateComposer();
    });
    p.querySelector("[data-translate-reply]").onclick = async () => {
      const sourceText = String(replyInput.value || "").trim();
      const target = active;
      const status = p.querySelector("[data-status]");
      if (!target || !sourceText) return;
      if (!containsChinese(sourceText)) {
        status.textContent = "输入框里没有检测到中文，无需翻译。";
        return;
      }
      if (replyTranslationBusy) return;
      replyTranslationBusy = true;
      status.textContent = "正在翻译为客户可读的英文…";
      updateComposer();
      try {
        const result = await request(
          { id: target, text: sourceText },
          "/api/website-messages/translate-reply",
        );
        if (active !== target || String(replyInput.value || "").trim() !== sourceText)
          return;
        const translated = {
          chineseText: result.chineseText || sourceText,
          englishText: String(result.englishText || "").trim(),
        };
        replyTranslations.set(target, translated);
        drafts.set(target, translated.englishText);
        replyInput.value = translated.englishText;
        status.textContent = "翻译完成，请确认英文内容后点击“发送回复”。";
      } catch (error) {
        status.textContent = error.message;
      } finally {
        replyTranslationBusy = false;
        updateComposer();
        replyInput.focus();
      }
    };
    p.querySelector("[data-form]").onsubmit = async (e) => {
      e.preventDefault();
      const input = p.querySelector("[data-text]"),
        button = p.querySelector("[data-send]"),
        status = p.querySelector("[data-status]");
      if (!active || !input.value.trim()) return;
      if (containsChinese(input.value)) {
        status.textContent =
          "检测到中文，系统已锁定发送。请先点击“中英AI翻译”。";
        updateComposer();
        return;
      }
      const target = active;
      button.disabled = true;
      try {
        await request({
          id: target,
          text: input.value,
          requestId: crypto.randomUUID(),
        });
        drafts.delete(target);
        replyTranslations.delete(target);
        if (active === target) input.value = "";
        status.textContent = "";
        await refresh();
      } catch (e) {
        status.textContent = e.message;
      } finally {
        button.disabled = false;
      }
    };
    draw();
    refresh();
  }
  const launch = document.createElement("button");
  launch.id = "websiteStaffLaunch";
  launch.style =
    "position:fixed;bottom:16px;right:18px;z-index:8000;padding:12px;border:1px solid #96c5ce;border-radius:22px;background:#e4f4f6;color:#145363;cursor:pointer";
  launch.textContent = "🌐 网站客户留言";
  launch.hidden = true;
  launch.onclick = () => open();
  document.body.append(launch);
  function updateAccess() {
    launch.hidden = !canAccess();
    const nextAccountId = launch.hidden ? "" : currentUser().id;
    if (nextAccountId === accountId) return;
    accountId = nextAccountId;
    inboxRevision++;
    document.getElementById("websiteStaffPanel")?.remove();
    document.getElementById("websiteStaffNotice")?.remove();
    rows = [];
    active = "";
    observedGuestIds = null;
    launch.style.background = "#e4f4f6";
    launch.title = "";
    drafts.clear();
    emailDrafts.clear();
    incomingTranslations.clear();
    replyTranslations.clear();
    badge();
  }
  window.WebsiteStaff = { open, updateAccess,
    securityRows: () => canAccess() && currentUser()?.id === accountId
      ? rows.filter(isSecurity).map(r => ({id:r.id,name:r.name,callback:r.callback,unread:unread(r),preview:r.messages.at(-1)?.text,updated:r.updatedAt})) : []
  };
  updateAccess();
  setInterval(() => {
    updateAccess();
    refresh();
  }, 3000);
})();
