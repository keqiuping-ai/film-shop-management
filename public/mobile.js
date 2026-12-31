const APP_TIMEZONE = 'America/Los_Angeles';
let token = localStorage.getItem('filmShopCloud.token') || '';
let state = null;
let user = null;
let tab = 'home';
let activeUserId = '';
let chatListMode = true;
let syncTimer = null;
let eventSource = null;
let syncInFlight = false;
let realtimeRetryTimer = null;
let realtimeConnected = false;
let lastDataRevision = '';
let deferredDataSyncTimer = null;
let lastRenderSnapshot = '';
let lastUserInputAt = 0;
let markReadTimer = null;
const chatDrafts = new Map();
const mobileAttachmentDrafts = new Map();
const mobileQuoteDrafts = new Map();
const mobileHistory = new Map();
const mobileDeletedMessages = new Set();
const mobileMessageUploadQueue = new Map();
// Text sends must survive background bootstrap/read refreshes just like file
// uploads. Keep them outside `state` until the server confirms the message.
const mobileMessageSendQueue = new Map();
let leaveDraft = {};
let reimbursementDraft = {};
let reimbursementAttachments = [];
let deferredInstall = null;
let messageRecorder = null;
let messageAudioChunks = [];
let messageRecordingStream = null;
let messageVoiceHeld = false;
let messageVoiceCancelled = false;
let messageVoiceStarting = false;
let messageVoiceStartedAt = 0;
let messageVoiceTimer = null;
let messageVoiceFeedbackTimer = null;
let supervisionRecorder = null;
let supervisionAudioChunks = [];
let supervisionRecordingStream = null;
let supervisionStopRequested = false;
let lang = localStorage.getItem('filmShopCloud.lang') || 'zh';
const MAX_MESSAGE_ATTACHMENT_BYTES = 8 * 1024 * 1024;
const GROUP_CHAT_ID = '__all_staff__';
const CUSTOMER_CODEX_ID = 'customer-codex';
const CUSTOMER_CODEX_GROUP_ID = 'customer-codex-room';
let lastChatUserId = '';
let noteSaving = false;
let activeMobileNoteId = '';
let mobileNoteListMode = true;
let supervisionReminderTimer = null;
let supervisionReminderSessionUserId = '';
let supervisionReminderActivityCheckAt = 0;
let salesScreen = 'home';
let salesSelectedAccountIds = [];
let salesPlanDate = '';
let salesNearbyOrigin = null;
let salesActiveAccountId = '';
let salesSelectedRegion = '';
let salesSelectedCity = '';
let salesSelectedCountry = 'existing';
let salesSelectedCustomerCategory = 'automotive';
let salesCustomerView = 'browse';
let salesInventoryPricingQuery = '';
let salesInventoryPricingResults = [];
let salesInventoryPricingLoading = false;
let salesLiveCameraStream = null;
let salesLiveCameraFile = null;
let salesLiveCameraCapturedAt = '';
let salesNewCustomerPhotoFile = null;

const I18N = {
  zh: {
    languageToggle: 'English',
    loginTitle: 'QUAD FILM 员工端',
    loginSub: '聊天、记事本、打卡、请假审批',
    email: '邮箱',
    password: '密码',
    login: '登录',
    loginHint: '手机浏览器打开后，可添加到主屏幕作为客户端使用。',
    employeeApp: '员工端',
    employee: '员工',
    refresh: '刷新',
    chat: '留言',
    notes: '记事本',
    sales: '业务',
    clock: '打卡',
    leave: '请假',
    reimbursement: '报销',
    me: '我的',
    requestFailed: '请求失败',
    inventoryPricing: '库存与报价',
    inventoryPricingSub: '查询仓库可用库存与授权价格',
    inventoryPricingSearch: '输入 SKU、型号、规格或产品名称',
    search: '搜索',
    searching: '正在搜索…',
    inventoryPricingHint: '请输入产品信息开始查询。只显示您已获授权的数据。',
    noInventoryPricingResults: '没有找到匹配的产品。',
    availableInventory: '可用库存',
    authorizedPrices: '授权报价',
    lasVegasWarehouse: '拉斯维加斯仓库',
    losAngelesWarehouse: '洛杉矶仓库',
    wholesalePriceTier: '批发价',
    firstOrderPriceTier: '首次进货价',
    bronzePriceTier: '铜牌价',
    silverPriceTier: '银牌价',
    goldPriceTier: '金牌价',
    strategicPriceTier: '超级战略合作伙伴价',
    priceUnavailable: '暂无价格',
    activeTrip: '未结束行程',
    tripStartedAt: '开始时间',
    tripStatus: '状态',
    cancelOldTrip: '取消本次行程',
    abandonOldTrip: '放弃旧行程',
    activeTripConflict: '您还有一段未结束行程。请先到店打卡，或取消旧行程后再出发。',
    cancelTripTitle: '取消或放弃行程',
    cancelTripReason: '请填写取消原因',
    cancelTripReasonRequired: '请填写取消或放弃这段行程的原因。',
    cancellingTrip: '正在取消…',
    confirmDeparture: '确认出发',
    locatingDeparture: '正在记录出发位置…',
    enRouteStatus: '前往中',
    tripCancelFailed: '取消行程失败，请检查网络后重试。',
    noStaff: '还没有可留言的员工账号。',
    noMessages: '还没有留言。',
    image: '图片',
    file: '文件',
    voice: '语音',
    video: '视频',
    stop: '停止',
    send: '发送',
    messagePlaceholder: '输入留言内容...',
    read: '已读',
    unread: '未读',
    sent: '已发送',
    imageSent: '图片已发送并显示在聊天中',
    self: '我',
    play: '播放',
    pause: '暂停',
    voiceMessage: '语音留言',
    filePrefix: '文件：',
    close: '关闭',
    confirmDeleteMessage: '确定删除这条留言？删除后所有参与者都将看不到。',
    fileReadFailed: '读取文件失败',
    attachmentLimit: '附件不能超过 8MB。',
    voiceLimit: '语音不能超过 8MB。',
    micDenied: '无法录音，请确认手机浏览器允许麦克风权限。',
    mobileClock: '手机定位打卡',
    clockConsent: '我同意本次打卡使用手机定位',
    clockPrivacy: '系统只在你主动点击“上班打卡/下班打卡”时获取一次定位，用于核对是否在公司附近打卡；不会后台持续跟踪。',
    clockBrowserHint: '浏览器还会弹出系统定位权限提示；如果不同意，系统不会打卡。',
    clockIn: '上班打卡',
    clockOut: '下班打卡',
    clockRecords: '打卡记录',
    noClockRecords: '暂无打卡记录',
    clockInShort: '上班',
    clockOutShort: '下班',
    accuracy: '精度',
    insideOffice: '公司范围内',
    outsideOffice: '公司范围外',
    distanceOffice: '距公司',
    meter: '米',
    distanceUnknown: '未计算公司距离',
    viewMap: '查看地图位置',
    noGeolocation: '这台手机不支持定位',
    needConsent: '请先勾选同意本次打卡使用手机定位。',
    clockInSuccess: '上班打卡成功',
    clockOutSuccess: '下班打卡成功',
    locationFailed: '定位失败，请确认浏览器允许定位权限',
    submitLeave: '提交请假',
    leaveType: '请假类型',
    personalLeave: '事假',
    sickLeave: '病假',
    compLeave: '调休',
    annualLeave: '年假',
    startDate: '开始日期',
    startTime: '开始时间',
    endDate: '结束日期',
    endTime: '结束时间',
    leaveHours: '请假小时数',
    reason: '原因',
    reasonPlaceholder: '请填写请假原因',
    leaveApprovals: '请假审批/记录',
    myLeaveRecords: '我的请假记录',
    noLeaveRecords: '暂无请假记录',
    approved: '已批准',
    rejected: '已拒绝',
    pendingApproval: '待审批',
    approve: '批准',
    reject: '拒绝',
    reviewedBy: '审批人：',
    hoursUnit: '小时',
    to: '至',
    leaveSubmitted: '请假申请已提交',
    reviewNotePrompt: '审批备注（可空）：',
    myAccount: '我的账号',
    mobileUrl: '手机端地址',
    installDesktop: '安装到桌面',
    installHint: '安装后手机桌面会显示 QUAD FILM 图标，打开直接进入员工端。',
    logout: '退出登录',
    iosInstall: 'iPhone/iPad 安装方法：点击 Safari 底部“分享”按钮，然后选择“添加到主屏幕”。图标会使用 QUAD FILM 黑色品牌标。',
    browserInstall: '如果浏览器没有弹出安装窗口，请打开浏览器菜单，选择“安装应用”或“添加到主屏幕”。'
    ,groupChat: '全体员工群聊', myNotes: '我的记事本', notesPrivate: '包含自己的记事和别人分享给你的内容；只有原作者能修改。', newMemo: '新建备忘录', newTask: '新建待办', memo: '备忘', todo: '待办', completed: '已完成', finish: '办完了', edit: '编辑', delete: '删除', noteTitle: '标题', noteContent: '详细内容（可不填）', remindAt: '提醒时间', save: '保存', cancel: '取消', noteTitleRequired: '请填写标题', noteTimeRequired: '请选择提醒日期和时间', confirmDeleteNote: '确定删除这条记事吗？', noNotes: '还没有记事或待办。', due: '提醒', attachmentSending: '正在发送附件…', submitClaim: '提交报销', expenseDate: '消费日期', category: '报销类别', vendor: '商家（可不填）', purpose: '费用用途', amount: '金额', paymentMethod: '付款方式（可不填）', claimNotes: '备注（没有小票时必须说明）', receipt: '拍照或上传小票', receiptHint: '支持照片或 PDF，单个不超过 5MB', myClaims: '我的报销记录', noClaims: '暂无报销记录', claimSubmitted: '报销申请已提交', uploadingReceipt: '正在上传凭证…', remove: '删除', noClaimPermission: '当前账号没有提交报销的权限。', receiptCount: '个凭证', supervision: '督办', supervisionTitle: '智能督办中心', holdToSpeak: '按住说话', releaseToCreate: '松开后 AI 生成任务确认单', manualAssignment: '手动交办', noSupervisionTasks: '还没有与你相关的督办任务。', aiProcessing: 'AI 正在整理任务…', recording: '正在录音，松开结束', transcribeFailed: '语音识别失败', draftFailed: '任务分析失败'
  },
  en: {
    languageToggle: '中文',
    loginTitle: 'QUAD FILM Staff',
    loginSub: 'Messages, notes, clock-in, leave approval',
    email: 'Email',
    password: 'Password',
    login: 'Log In',
    loginHint: 'Open this in your phone browser and add it to the Home Screen.',
    employeeApp: 'Staff App',
    employee: 'Staff',
    refresh: 'Refresh',
    chat: 'Messages',
    notes: 'Notes',
    sales: 'Sales',
    clock: 'Clock',
    leave: 'Leave',
    reimbursement: 'Expense',
    me: 'Me',
    requestFailed: 'Request failed',
    inventoryPricing: 'Inventory & Pricing',
    inventoryPricingSub: 'Check available warehouse stock and authorized prices',
    inventoryPricingSearch: 'Enter SKU, model, specification, or product name',
    search: 'Search',
    searching: 'Searching…',
    inventoryPricingHint: 'Enter product information to search. Only authorized data is shown.',
    noInventoryPricingResults: 'No matching products found.',
    availableInventory: 'Available Inventory',
    authorizedPrices: 'Authorized Pricing',
    lasVegasWarehouse: 'Las Vegas Warehouse',
    losAngelesWarehouse: 'Los Angeles Warehouse',
    wholesalePriceTier: 'Wholesale Price',
    firstOrderPriceTier: 'First-order Price',
    bronzePriceTier: 'Bronze Price',
    silverPriceTier: 'Silver Price',
    goldPriceTier: 'Gold Price',
    strategicPriceTier: 'Strategic Partner Price',
    priceUnavailable: 'Price unavailable',
    activeTrip: 'Unfinished Trip',
    tripStartedAt: 'Started',
    tripStatus: 'Status',
    cancelOldTrip: 'Cancel This Trip',
    abandonOldTrip: 'Abandon Old Trip',
    activeTripConflict: 'You already have an unfinished trip. Check in on arrival, or cancel the old trip before departing again.',
    cancelTripTitle: 'Cancel or Abandon Trip',
    cancelTripReason: 'Enter the cancellation reason',
    cancelTripReasonRequired: 'Enter a reason for cancelling or abandoning this trip.',
    cancellingTrip: 'Cancelling…',
    confirmDeparture: 'Confirm Departure',
    locatingDeparture: 'Recording departure location…',
    enRouteStatus: 'En Route',
    tripCancelFailed: 'Could not cancel the trip. Check the network and try again.',
    noStaff: 'No staff accounts are available for messaging.',
    noMessages: 'No messages yet.',
    image: 'Image',
    file: 'File',
    voice: 'Voice',
    video: 'Video',
    stop: 'Stop',
    send: 'Send',
    messagePlaceholder: 'Type a message...',
    read: 'Read',
    unread: 'Unread',
    sent: 'Sent',
    imageSent: 'Image sent and shown in the chat',
    self: 'Me',
    play: 'Play',
    pause: 'Pause',
    voiceMessage: 'Voice message',
    filePrefix: 'File: ',
    close: 'Close',
    confirmDeleteMessage: 'Delete this message for everyone in the conversation?',
    fileReadFailed: 'Failed to read file',
    attachmentLimit: 'Attachment cannot exceed 8MB.',
    voiceLimit: 'Voice message cannot exceed 8MB.',
    micDenied: 'Cannot record. Please allow microphone access in your mobile browser.',
    mobileClock: 'Mobile Location Clock',
    clockConsent: 'I agree to use my phone location for this clock record',
    clockPrivacy: 'The system only gets your location once when you tap Clock In/Clock Out to verify whether you are near the company. It does not track location in the background.',
    clockBrowserHint: 'Your browser will also ask for location permission. If you do not allow it, the clock record will not be submitted.',
    clockIn: 'Clock In',
    clockOut: 'Clock Out',
    clockRecords: 'Clock Records',
    noClockRecords: 'No clock records',
    clockInShort: 'In',
    clockOutShort: 'Out',
    accuracy: 'Accuracy',
    insideOffice: 'Inside company area',
    outsideOffice: 'Outside company area',
    distanceOffice: 'Distance to company',
    meter: 'm',
    distanceUnknown: 'Company distance not calculated',
    viewMap: 'View map location',
    noGeolocation: 'This phone does not support location',
    needConsent: 'Please check the location consent box first.',
    clockInSuccess: 'Clock-in successful',
    clockOutSuccess: 'Clock-out successful',
    locationFailed: 'Location failed. Please allow browser location permission.',
    submitLeave: 'Submit Leave',
    leaveType: 'Leave Type',
    personalLeave: 'Personal',
    sickLeave: 'Sick',
    compLeave: 'Comp Time',
    annualLeave: 'Annual',
    startDate: 'Start Date',
    startTime: 'Start Time',
    endDate: 'End Date',
    endTime: 'End Time',
    leaveHours: 'Leave Hours',
    reason: 'Reason',
    reasonPlaceholder: 'Enter leave reason',
    leaveApprovals: 'Leave Approval / Records',
    myLeaveRecords: 'My Leave Records',
    noLeaveRecords: 'No leave records',
    approved: 'Approved',
    rejected: 'Rejected',
    pendingApproval: 'Pending',
    approve: 'Approve',
    reject: 'Reject',
    reviewedBy: 'Reviewed by: ',
    hoursUnit: 'hours',
    to: 'to',
    leaveSubmitted: 'Leave request submitted',
    reviewNotePrompt: 'Review note (optional): ',
    myAccount: 'My Account',
    mobileUrl: 'Mobile URL',
    installDesktop: 'Install to Home Screen',
    installHint: 'After installation, your phone Home Screen will show the QUAD FILM icon and open directly to the staff app.',
    logout: 'Log Out',
    iosInstall: 'iPhone/iPad: tap the Safari Share button, then choose Add to Home Screen. The icon will use the black QUAD FILM brand icon.',
    browserInstall: 'If the install prompt does not appear, open the browser menu and choose Install App or Add to Home Screen.'
    ,groupChat: 'All Staff', myNotes: 'My Notes', notesPrivate: 'Includes your notes and notes shared with you; only authors can edit.', newMemo: 'New Memo', newTask: 'New Task', memo: 'Memo', todo: 'To-do', completed: 'Completed', finish: 'Done', edit: 'Edit', delete: 'Delete', noteTitle: 'Title', noteContent: 'Details (optional)', remindAt: 'Reminder', save: 'Save', cancel: 'Cancel', noteTitleRequired: 'Enter a title', noteTimeRequired: 'Choose a reminder date and time', confirmDeleteNote: 'Delete this note?', noNotes: 'No notes or tasks yet.', due: 'Reminder', attachmentSending: 'Sending attachment…', submitClaim: 'Submit Expense', expenseDate: 'Expense Date', category: 'Category', vendor: 'Vendor (optional)', purpose: 'Business Purpose', amount: 'Amount', paymentMethod: 'Payment Method (optional)', claimNotes: 'Notes (required without a receipt)', receipt: 'Take Photo or Upload Receipt', receiptHint: 'Photo or PDF, up to 5MB each', myClaims: 'My Expense Claims', noClaims: 'No expense claims', claimSubmitted: 'Expense claim submitted', uploadingReceipt: 'Uploading receipt…', remove: 'Remove', noClaimPermission: 'This account cannot submit expense claims.', receiptCount: 'receipt(s)', supervision: 'Tasks', supervisionTitle: 'Smart Supervision', holdToSpeak: 'Hold to speak', releaseToCreate: 'Release for AI task draft', manualAssignment: 'Manual task', noSupervisionTasks: 'No supervision tasks related to you.', aiProcessing: 'AI is preparing the task…', recording: 'Recording — release to finish', transcribeFailed: 'Transcription failed', draftFailed: 'Task analysis failed'
  }
};

function t(key) {
  return I18N[lang]?.[key] || I18N.zh[key] || key;
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function applyLanguage() {
  document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
  document.title = t('loginTitle');
  setText('loginLangToggle', t('languageToggle'));
  setText('appLangToggle', t('languageToggle'));
  setText('loginTitle', t('loginTitle'));
  setText('loginSub', t('loginSub'));
  setText('emailLabel', t('email'));
  setText('passwordLabel', t('password'));
  setText('loginButton', t('login'));
  setText('loginHint', t('loginHint'));
  setText('refreshButton', t('refresh'));
  setText('tabChat', t('chat'));
  setText('tabNotes', t('notes'));
  setText('tabSales', t('sales'));
  setText('tabClock', t('clock'));
  setText('tabSupervision', t('supervision'));
  setText('tabLeave', t('leave'));
  setText('tabReimbursement', t('reimbursement'));
  setText('tabMe', t('me'));
  if (!user) setText('userName', t('employeeApp'));
}

function toggleLanguage() {
  lang = lang === 'zh' ? 'en' : 'zh';
  localStorage.setItem('filmShopCloud.lang', lang);
  applyLanguage();
  renderAuth();
  render();
}

function translateStatus(value) {
  if (lang !== 'en') return value;
  return { '已批准': t('approved'), '已拒绝': t('rejected'), '待审批': t('pendingApproval') }[value] || value;
}

function leaveTypeOptions(selected = '事假') {
  return [
    ['事假', t('personalLeave')],
    ['病假', t('sickLeave')],
    ['调休', t('compLeave')],
    ['年假', t('annualLeave')]
  ].map(([value, label]) => `<option value="${value}" ${value === selected ? 'selected' : ''}>${label}</option>`).join('');
}

function translateLeaveType(value) {
  if (lang !== 'en') return value;
  return {
    '事假': t('personalLeave'),
    '病假': t('sickLeave'),
    '调休': t('compLeave'),
    '年假': t('annualLeave'),
    '请假': t('leave')
  }[value] || value;
}

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  deferredInstall = event;
});

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

function fmtDateTime(value) {
  if (!value) return '';
  return new Date(value).toLocaleString([], { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

async function api(path, options = {}) {
  const { timeoutMs = 30000, ...fetchOptions } = options;
  const connectivity = window.QuadConnectivity?.begin({ language: lang, slowMs: 12000 });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res;
  try {
    res = await fetch(path, {
    ...fetchOptions,
    signal: fetchOptions.signal || controller.signal,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {})
    }
    });
  } catch (error) {
    const message = window.QuadConnectivity?.networkMessage({ language: lang, timedOut: error?.name === 'AbortError' })
      || (lang === 'zh' ? '无法连接服务器，请检查网络后重试。' : 'Cannot reach the server. Check the network and try again.');
    connectivity?.failure(message);
    throw new Error(message);
  } finally {
    clearTimeout(timer);
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) logout(false);
    const routeFailure = [502, 503, 504].includes(res.status);
    const requestError = new Error(routeFailure
      ? (window.QuadConnectivity?.serverMessage(lang) || t('requestFailed'))
      : (body.error || t('requestFailed')));
    if (routeFailure) connectivity?.failure(requestError.message);
    else connectivity?.success();
    requestError.code = String(body.code || '');
    requestError.status = res.status;
    requestError.details = body;
    throw requestError;
  }
  connectivity?.success();
  const revision = String(res.headers.get('x-data-revision') || '');
  // sync-status must compare the server revision with the revision from the
  // last actual snapshot. Updating it here first would hide every change.
  if (revision && path !== '/api/sync-status' && !path.startsWith('/api/messages?')) lastDataRevision = revision;
  return body;
}

async function login() {
  try {
    const body = await api('/api/login', {
      method: 'POST',
      body: JSON.stringify({
        email: document.getElementById('email').value.trim(),
        password: document.getElementById('password').value
      })
    });
    token = body.token;
    localStorage.setItem('filmShopCloud.token', token);
    lastUserInputAt = 0;
    await sync({ force: true });
  } catch (err) {
    alert(err.message);
  }
}

function logout(clear = true) {
  if (clear) api('/api/logout', { method: 'POST' }).catch(() => {});
  token = '';
  chatDrafts.clear();
  mobileHistory.clear();
  mobileMessageSendQueue.clear();
  for (const pending of mobileMessageUploadQueue.values()) URL.revokeObjectURL(pending.localUrl);
  mobileMessageUploadQueue.clear();
  mobileQuoteDrafts.clear();
  mobileDeletedMessages.clear();
  for (const files of mobileAttachmentDrafts.values()) files.forEach(file => { if (file.preview) URL.revokeObjectURL(file.preview); });
  mobileAttachmentDrafts.clear();
  document.getElementById('mobileChatSearch')?.remove();
  localStorage.removeItem('filmShopCloud.token');
  state = null;
  user = null;
  if (syncTimer) clearInterval(syncTimer);
  syncTimer = null;
  stopRealtimeSync();
  stopSupervisionReminderLoop();
  renderAuth();
}

async function sync(options = {}) {
  if (syncInFlight) return;
  if (!token) return renderAuth();
  if (document.hidden && !options.force) return;
  try {
    syncInFlight = true;
    const nextState = await api('/api/mobile/bootstrap');
    state = preserveMobileMessageSnapshot(nextState, activeUserId);
    user = state.user;
    renderAuth();
    render({ preserveActiveInput: !options.force });
    ensureSyncTimer();
    startRealtimeSync();
    startSupervisionReminderLoop();
  } catch (err) {
    console.warn(err);
  } finally {
    syncInFlight = false;
  }
}

window.addEventListener('quad-connectivity-retry', () => {
  if (token) sync({ force: true });
  else login();
});

function ensureSyncTimer() {
  if (syncTimer) return;
  syncTimer = setInterval(() => {
    if (!document.hidden) checkServerDataRevision();
  }, 30000);
}

async function checkServerDataRevision() {
  if (!token || syncInFlight || document.hidden) return;
  try {
    const body = await api('/api/sync-status', { timeoutMs: 10000 });
    const revision = String(body.revision || '');
    if (revision && lastDataRevision && revision !== lastDataRevision) {
      await sync();
      return;
    }
    if (revision) lastDataRevision = revision;
  } catch {}
}

function queueDataRevisionCheck(revision = '') {
  if (revision && lastDataRevision && revision === lastDataRevision) return;
  if (deferredDataSyncTimer) clearTimeout(deferredDataSyncTimer);
  deferredDataSyncTimer = setTimeout(() => {
    deferredDataSyncTimer = null;
    checkServerDataRevision();
  }, 1200);
}

function startRealtimeSync() {
  if (eventSource || !token || !window.EventSource || document.hidden) return;
  eventSource = new EventSource(`/api/events?token=${encodeURIComponent(token)}`);
  eventSource.addEventListener('ready', () => { realtimeConnected = true; });
  eventSource.addEventListener('data-changed', event => {
    let payload = {};
    try {
      payload = JSON.parse(event.data || '{}');
      if (String(payload.action || '').startsWith('voice-call-')) {
        window.dispatchEvent(new CustomEvent('quad-voice-call', { detail: payload }));
        return;
      }
    } catch {}
    queueDataRevisionCheck(String(payload.revision || ''));
  });
  eventSource.onerror = () => {
    realtimeConnected = false;
    stopRealtimeSync();
    if (realtimeRetryTimer) clearTimeout(realtimeRetryTimer);
    realtimeRetryTimer = setTimeout(() => {
      realtimeRetryTimer = null;
      if (token && !document.hidden) startRealtimeSync();
    }, 1000);
  };
}

function stopRealtimeSync() {
  realtimeConnected = false;
  if (eventSource) eventSource.close();
  eventSource = null;
  if (realtimeRetryTimer) clearTimeout(realtimeRetryTimer);
  realtimeRetryTimer = null;
  if (deferredDataSyncTimer) clearTimeout(deferredDataSyncTimer);
  deferredDataSyncTimer = null;
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stopRealtimeSync();
    return;
  }
  queueDataRevisionCheck();
  checkSupervisionReminder();
});
window.addEventListener('focus', () => { if (token) checkSupervisionReminder(); });
['pointerdown','keydown','touchstart'].forEach(eventName => {
  window.addEventListener(eventName, checkSupervisionReminderAfterActivity, { passive:true });
});

document.addEventListener('focusin', event => {
  if (isEditableElement(event.target)) markUserInput();
});
document.addEventListener('input', event => {
  if (isEditableElement(event.target)) markUserInput();
});
document.addEventListener('compositionstart', event => {
  if (isEditableElement(event.target)) markUserInput();
});
document.addEventListener('compositionend', event => {
  if (isEditableElement(event.target)) markUserInput();
});

function markUserInput() {
  lastUserInputAt = Date.now();
}

function userRecentlyEditing() {
  return Date.now() - lastUserInputAt < 120000;
}

function isEditableElement(element) {
  return element && ['INPUT', 'SELECT', 'TEXTAREA'].includes(element.tagName);
}

function saveActiveChatDraft() {
  const input = document.getElementById('messageText');
  if (input?.dataset.threadId) chatDrafts.set(input.dataset.threadId, input.value);
}

function chatDraft(userId) {
  return chatDrafts.get(userId) || '';
}

function hasActiveDraft() {
  return (tab === 'chat' && activeUserId && Boolean(chatDraft(activeUserId))) || (tab === 'leave' && hasLeaveDraft()) || (tab === 'reimbursement' && hasReimbursementDraft());
}

function saveLeaveDraft() {
  const fields = ['leaveType', 'startDate', 'startTime', 'endDate', 'endTime', 'hours', 'reason'];
  const next = {};
  fields.forEach(id => {
    const element = document.getElementById(id);
    if (element) next[id] = element.value;
  });
  if (Object.keys(next).length) leaveDraft = { ...leaveDraft, ...next };
}

function leaveDraftValue(id, fallback = '') {
  return leaveDraft[id] ?? fallback;
}

function hasLeaveDraft() {
  return Object.values(leaveDraft || {}).some(value => String(value || '').trim());
}

function clearLeaveDraft() {
  leaveDraft = {};
}

function saveActiveDrafts() {
  saveActiveChatDraft();
  saveLeaveDraft();
  saveReimbursementDraft();
}

function saveReimbursementDraft() {
  const fields = ['claimDate', 'claimCategory', 'claimVendor', 'claimPurpose', 'claimAmount', 'claimPaymentMethod', 'claimNotes'];
  const next = {};
  fields.forEach(id => { const element = document.getElementById(id); if (element) next[id] = element.value; });
  if (Object.keys(next).length) reimbursementDraft = { ...reimbursementDraft, ...next };
}

function reimbursementDraftValue(id, fallback = '') { return reimbursementDraft[id] ?? fallback; }
function hasReimbursementDraft() { return reimbursementAttachments.length > 0 || Object.values(reimbursementDraft).some(value => String(value || '').trim()); }

function scheduleActiveConversationRead() {
  if (isMobileChatViewport() && chatListMode) return;
  if (tab !== 'chat' || !activeUserId || !unreadFrom(activeUserId)) return;
  if (markReadTimer) clearTimeout(markReadTimer);
  markReadTimer = setTimeout(() => {
    markReadTimer = null;
    if (tab === 'chat' && activeUserId) markRead(activeUserId);
  }, 250);
}

function renderAuth() {
  const loggedIn = Boolean(user && state);
  window.WebsiteStaff?.updateAccess?.();
  document.getElementById('login').classList.toggle('hidden', loggedIn);
  document.getElementById('app').classList.toggle('hidden', !loggedIn);
  if (!loggedIn) return;
  document.getElementById('userName').textContent = user.name || user.email;
  document.getElementById('userRole').textContent = user.role || t('employee');
  const badge = document.getElementById('messageBadge');
  const unread = Number(state.unread || 0);
  const mentionedMe = mobileUnreadMentionForUser(user);
  badge.textContent = mentionedMe ? '@' : (unread > 99 ? '99+' : String(unread));
  badge.classList.toggle('mention', mentionedMe);
  badge.classList.toggle('hidden', unread <= 0);
}

function setTab(next) {
  if (next === 'chat') chatListMode = true;
  if (next === 'notes') mobileNoteListMode = true;
  tab = next;
  document.getElementById('app')?.classList.toggle('module-open', tab !== 'home');
  document.querySelectorAll('.tabs button').forEach(button => button.classList.toggle('active', button.dataset.tab === tab));
  render();
}

function closeMobileModule() {
  saveActiveDrafts();
  tab = 'home';
  chatListMode = true;
  mobileNoteListMode = true;
  document.getElementById('app')?.classList.remove('module-open');
  document.querySelectorAll('.tabs button').forEach(button => button.classList.remove('active'));
  render();
}

function moduleBar(title, extra = '') {
  return `<div class="mobile-module-bar"><button type="button" class="mobile-back" onclick="closeMobileModule()" aria-label="${lang === 'zh' ? '返回功能首页' : 'Back to home'}">‹</button><strong>${escapeHtml(title)}</strong>${extra || '<span></span>'}</div>`;
}

function homeHtml() {
  const items = [
    ['chat', '💬', t('chat'), Number(state?.unread || 0)],
    ['notes', '📝', t('notes'), 0],
    ['sales', '🧭', t('sales'), 0],
    ['clock', '📍', t('clock'), 0],
    ['supervision', '🧠', t('supervision'), 0],
    ['leave', '🗓️', t('leave'), 0],
    ['reimbursement', '🧾', t('reimbursement'), 0],
    ['me', '👤', t('me'), 0]
  ];
  return `<section class="mobile-home">
    <div class="mobile-home-hero"><small>QUAD FILM</small><h1>${lang === 'zh' ? '员工工作台' : 'Staff Workspace'}</h1><p>${lang === 'zh' ? '选择一项功能进入全屏操作' : 'Choose a module to open it full screen'}</p></div>
    <div class="mobile-home-grid">${items.map(([id, icon, label, count]) => `<button type="button" class="home-app home-app-${id}" onclick="setTab('${id}')"><i>${icon}</i><strong>${escapeHtml(label)}</strong>${count ? `<b>${count > 99 ? '99+' : count}</b>` : ''}</button>`).join('')}</div>
  </section>`;
}

function keepMobileChatAtLatest() {
  if (tab !== 'chat' || chatListMode) return;
  const thread = document.getElementById('thread');
  if (!thread) return;
  const conversationId = activeUserId;
  let following = true;
  thread.addEventListener('scroll', () => {
    following = thread.scrollHeight - thread.scrollTop - thread.clientHeight < 80;
  });
  const scrollToLatest = () => {
    if (!following || !thread.isConnected || tab !== 'chat' || chatListMode || activeUserId !== conversationId) return;
    thread.scrollTop = thread.scrollHeight;
  };

  scrollToLatest();
  requestAnimationFrame(() => {
    scrollToLatest();
    requestAnimationFrame(scrollToLatest);
  });
  [60, 180, 500, 1000].forEach(delay => setTimeout(scrollToLatest, delay));

  thread.querySelectorAll('img, video').forEach(media => {
    if (media.tagName === 'IMG' && media.complete) return;
    media.addEventListener('load', scrollToLatest, { once: true });
    media.addEventListener('loadedmetadata', scrollToLatest, { once: true });
    media.addEventListener('error', scrollToLatest, { once: true });
  });
}

function render(options = {}) {
  if (!state) return;
  const view = document.getElementById('view');
  saveActiveDrafts();
  const active = document.activeElement;
  const userIsEditing = options.preserveActiveInput && (
    (active && view.contains(active) && isEditableElement(active)) ||
    userRecentlyEditing() ||
    hasActiveDraft()
  );
  const snapshot = renderSnapshot();
  if ((messageRecorder || messageVoiceStarting) && view.childElementCount > 0) {
    lastRenderSnapshot = snapshot;
    return;
  }
  if (userIsEditing && view.childElementCount > 0) {
    lastRenderSnapshot = snapshot;
    return;
  }
  const oldThread = document.getElementById('thread');
  const preservePosition = tab === 'chat' && !chatListMode && oldThread?.dataset.threadId === activeUserId
    && oldThread.scrollHeight - oldThread.clientHeight - oldThread.scrollTop >= 80;
  const previousTop = oldThread?.scrollTop;
  view.classList.toggle('chat-view', tab === 'chat');
  document.getElementById('app')?.classList.toggle('module-open', tab !== 'home');
  if (tab === 'home') view.innerHTML = homeHtml();
  if (tab === 'chat') view.innerHTML = chatHtml();
  if (tab === 'notes') view.innerHTML = moduleBar(t('notes')) + notesHtml();
  if (tab === 'sales' && !(salesScreen === 'ai-assistant' && state?.fieldSales?.enabled && view.querySelector('iframe[data-voice-agent]'))) view.innerHTML = (salesScreen === 'home' ? moduleBar(t('sales')) : '') + salesHtml();
  if (tab === 'clock') view.innerHTML = moduleBar(t('clock')) + clockHtml();
  if (tab === 'supervision') view.innerHTML = moduleBar(t('supervision')) + supervisionHtml();
  if (tab === 'leave') view.innerHTML = moduleBar(t('leave')) + leaveHtml();
  if (tab === 'reimbursement') view.innerHTML = moduleBar(t('reimbursement')) + reimbursementHtml();
  if (tab === 'me') view.innerHTML = moduleBar(t('me')) + meHtml();
  lastRenderSnapshot = snapshot;
  if (tab === 'chat') {
    if (preservePosition) document.getElementById('thread').scrollTop = previousTop;
    else keepMobileChatAtLatest();
    scheduleActiveConversationRead();
  }
}

function renderSnapshot() {
  return JSON.stringify({
    tab,
    userId: user?.id || '',
    unread: state?.unread || 0,
    activeUserId,
    messageCount: (state?.messages || []).length,
    noteCount: (state?.personalNotes || []).length,
    salesAccountCount: (state?.fieldSales?.accounts || []).length,
    leaveCount: (state?.leaveRequests || []).length,
    clockCount: (state?.clockRecords || []).length,
    supervisionCount: (state?.aiBossTasks || []).length,
    reimbursementCount: (state?.reimbursements || []).length
  });
}

function staffUsers() {
  return (state.users || []).filter(item => item.id !== user?.id && item.active !== false);
}

function mobileMessageUsers() {
  return (state.messageUsers || state.users || []).filter(item =>
    item.id !== user?.id &&
    item.active !== false &&
    (item.id !== 'customer-codex' || Boolean(user?.permissions?.customerCodexChat))
  );
}

function unreadFrom(userId) {
  if (userId === GROUP_CHAT_ID) {
    return (state.messages || []).filter(message => message.groupId === 'all-staff' && message.fromUserId !== user?.id && !(message.readByUserIds || []).includes(user?.id)).length;
  }
  if (userId === CUSTOMER_CODEX_ID) {
    return (state.messages || []).filter(message =>
      (message.groupId === CUSTOMER_CODEX_GROUP_ID || message.fromUserId === CUSTOMER_CODEX_ID || message.toUserId === CUSTOMER_CODEX_ID) &&
      message.fromUserId !== user?.id &&
      !(message.readByUserIds || []).includes(user?.id) &&
      !message.readAt
    ).length;
  }
  return (state.messages || []).filter(message => message.fromUserId === userId && message.toUserId === user?.id && !message.readAt).length;
}

function mobileMessageMentionsUser(message, targetUser) {
  const text = String(message?.text || '');
  const name = String(targetUser?.name || '').trim();
  if (!text || !name) return false;
  const aliases = [name, name.split(/\s+/)[0]].filter((item, index, all) => item && all.indexOf(item) === index);
  return aliases.some(alias => text.toLocaleLowerCase().includes(`@${alias.toLocaleLowerCase()}`));
}

function mobileUnreadMentionForUser(targetUser) {
  return (state.messages || []).some(message =>
    message.scope === 'group' && message.fromUserId !== targetUser?.id &&
    !(message.readByUserIds || []).includes(targetUser?.id) && mobileMessageMentionsUser(message, targetUser)
  );
}

function unreadChatUsers() {
  return [{ id: GROUP_CHAT_ID }, ...mobileMessageUsers()].filter(item => unreadFrom(item.id) > 0);
}

function selectNextUnreadConversation() {
  const unreadUsers = unreadChatUsers();
  if (!unreadUsers.length) return;
  const currentIndex = unreadUsers.findIndex(item => item.id === activeUserId);
  const nextIndex = currentIndex >= 0 ? (currentIndex + 1) % unreadUsers.length : 0;
  activeUserId = unreadUsers[nextIndex].id;
}

function conversation(otherUserId) {
  const queued = [...mobileMessageSendQueue.values(), ...mobileMessageUploadQueue.values()];
  const withQueued = messages => {
    const persistedRequestIds = new Set(messages.map(message => String(message.clientRequestId || '')).filter(Boolean));
    return [...messages, ...queued.filter(message => {
      if (persistedRequestIds.has(String(message.clientRequestId || message.id || ''))) return false;
      if (otherUserId === GROUP_CHAT_ID) return message.groupId === 'all-staff';
      if (otherUserId === CUSTOMER_CODEX_ID) return message.groupId === CUSTOMER_CODEX_GROUP_ID;
      return message.toUserId === otherUserId;
    })];
  };
  if (otherUserId === GROUP_CHAT_ID) {
    return withQueued((state.messages || []).filter(message => message.groupId === 'all-staff'))
      .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
  }
  if (otherUserId === CUSTOMER_CODEX_ID) {
    return withQueued((state.messages || []).filter(message =>
      message.groupId === CUSTOMER_CODEX_GROUP_ID ||
      message.fromUserId === CUSTOMER_CODEX_ID ||
      message.toUserId === CUSTOMER_CODEX_ID
    )).sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
  }
  return withQueued((state.messages || []).filter(message =>
    (message.fromUserId === user?.id && message.toUserId === otherUserId) ||
    (message.fromUserId === otherUserId && message.toUserId === user?.id)
  )).sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
}

function isMobileChatViewport() {
  return window.matchMedia ? window.matchMedia('(max-width: 759px)').matches : window.innerWidth < 760;
}

function messagePreview(message) {
  if (!message) return lang === 'zh' ? '还没有消息' : 'No messages yet';
  const text = String(message.text || '').replace(/\s+/g, ' ').trim();
  if (text) return text;
  const labels = { image: t('image'), video: t('video'), file: t('file'), audio: t('voice') };
  return `[${labels[message.attachment?.kind] || t('file')}]`;
}

function conversationTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  if (sameDay) return new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'en-US', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: APP_TIMEZONE }).format(date);
  return new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'en-US', { month: '2-digit', day: '2-digit', timeZone: APP_TIMEZONE }).format(date);
}

function chatListUsers() {
  return [{ id: GROUP_CHAT_ID, name: t('groupChat'), group: true }, ...mobileMessageUsers()]
    .map(item => {
      const messages = conversation(item.id);
      return { ...item, latest: messages[messages.length - 1] || null };
    })
    .sort((a, b) => String(b.latest?.createdAt || '').localeCompare(String(a.latest?.createdAt || '')));
}

function mobileThreadMessages(id) {
  const current = conversation(id);
  const seen = new Set(current.map(message => message.id));
  const earlier = (mobileHistory.get(id)?.messages || []).filter(message => !seen.has(message.id));
  return [...earlier, ...current].filter(message => !mobileDeletedMessages.has(message.id))
    .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
}

function mobileHistoryButton(id) {
  const page = mobileHistory.get(id);
  if (!(page ? page.hasMore : state.historyThreads?.includes(id))) return '';
  return `<button type="button" class="mobile-chat-more" onclick="loadMobileHistory()">${lang === 'zh' ? '加载更早消息' : 'Load earlier messages'}</button>`;
}

async function loadMobileHistory() {
  const id = activeUserId;
  const button = document.querySelector('#thread .mobile-chat-more');
  if (!button || button.disabled) return;
  button.disabled = true;
  const previous = mobileHistory.get(id);
  const before = previous?.nextBefore || conversation(id).find(message => !message.pending)?.id;
  const query = new URLSearchParams({threadId:id});
  if (before) query.set('before', before);
  try {
    const page = await api('/api/messages?' + query);
    if (!state || activeUserId !== id || !button.isConnected) return;
    const thread = document.getElementById('thread');
    const oldHeight = thread.scrollHeight;
    const oldTop = thread.scrollTop;
    mobileHistory.set(id, {...page, messages:[...page.messages, ...(previous?.messages || [])]});
    const messages = mobileThreadMessages(id);
    const index = new Map(messages.map(message => [message.id, message]));
    thread.innerHTML = mobileHistoryButton(id) + messages.map(message => messageHtml(message, index)).join('');
    thread.scrollTop = oldTop + thread.scrollHeight - oldHeight;
  } catch (err) {
    alert(err.message);
  } finally {
    button.disabled = false;
  }
}

function openMobileChatSearch() {
  const dialog = document.createElement('dialog');
  dialog.id = 'mobileChatSearch';
  dialog.innerHTML = `<form>
    <input type="search" required placeholder="${lang === 'zh' ? '搜消息或文件名' : 'Search messages or files'}">
    <button type="submit">${lang === 'zh' ? '搜索' : 'Search'}</button>
    <button type="button" onclick="this.closest('dialog').close()">${lang === 'zh' ? '关闭' : 'Close'}</button>
  </form><div class="mobile-chat-results"></div>`;
  const threadId = activeUserId;
  const results = dialog.querySelector('.mobile-chat-results');
  let requestNumber = 0;
  async function search(keyword, before = '') {
    const request = ++requestNumber;
    if (!before) results.textContent = lang === 'zh' ? '搜索中…' : 'Searching…';
    const query = new URLSearchParams({threadId, q:keyword});
    if (before) query.set('before', before);
    try {
      const page = await api('/api/messages?' + query);
      if (!dialog.isConnected || request !== requestNumber) return;
      if (!before) results.replaceChildren();
      results.querySelector('.mobile-chat-more')?.remove();
      results.insertAdjacentHTML('beforeend', page.messages.reverse().map(message => messageHtml(message)).join(''));
      if (!results.childElementCount) results.textContent = lang === 'zh' ? '没有匹配的消息' : 'No matches';
      if (page.hasMore) {
        const more = document.createElement('button');
        more.className = 'mobile-chat-more';
        more.textContent = lang === 'zh' ? '更多结果' : 'More results';
        more.onclick = () => {
          more.disabled = true;
          search(keyword, page.nextBefore);
        };
        results.append(more);
      }
    } catch (err) {
      if (dialog.isConnected && request === requestNumber) results.textContent = err.message;
    }
  }
  dialog.querySelector('form').onsubmit = event => {
    event.preventDefault();
    const keyword = dialog.querySelector('input').value.trim();
    if (keyword) search(keyword);
  };
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
}

function chatHtml() {
  const users = chatListUsers();
  activeUserId = activeUserId || GROUP_CHAT_ID;
  const active = users.find(item => item.id === activeUserId) || users[0];
  if (!active) return `<div class="panel"><div class="panel-body">${t('noStaff')}</div></div>`;
  activeUserId = active.id;
  const thread = mobileThreadMessages(activeUserId);
  const threadIndex = new Map(thread.map(message => [message.id, message]));
  return `<div class="chat-layout ${chatListMode ? 'list-mode' : 'detail-mode'}">
    <section class="wechat-list-pane">
      ${moduleBar(lang === 'zh' ? '消息' : 'Messages')}
      <div class="wechat-search"><span>⌕</span><input type="search" placeholder="${lang === 'zh' ? '搜索' : 'Search'}" oninput="filterChatList(this.value)" /></div>
      <div class="people">
      ${users.map(item => {
        const mentioned = item.id === GROUP_CHAT_ID ? mobileUnreadMentionForUser(user) : mobileUnreadMentionForUser(item);
        const unread = unreadFrom(item.id);
        const preview = `${item.latest?.fromUserId === user?.id ? (lang === 'zh' ? '我：' : 'Me: ') : ''}${messagePreview(item.latest)}`;
        const search = `${item.name || item.email || ''} ${preview}`.toLocaleLowerCase();
        return `<button class="person ${item.id === activeUserId ? 'active' : ''}" data-chat-search="${escapeHtml(search)}" onclick="selectChatUser('${item.id}')">
          <span class="mobile-avatar-badge-wrap">${avatarHtml(item)}${mentioned ? `<i class="mobile-at-badge">@</i>` : ''}</span>
          <span class="wechat-conversation-copy"><strong>${escapeHtml(item.name || item.email)}</strong><small>${escapeHtml(preview)}</small></span>
          <span class="wechat-conversation-meta"><time>${conversationTime(item.latest?.createdAt)}</time>${unread ? `<b>${unread > 99 ? '99+' : unread}</b>` : ''}</span>
        </button>`;
      }).join('')}
      </div>
    </section>
    <section class="wechat-chat-pane">
      <div class="mobile-chat-head"><button type="button" class="mobile-back" onclick="showChatList()" aria-label="${lang === 'zh' ? '返回消息列表' : 'Back to conversations'}">‹</button><span>${avatarHtml(active)}<strong>${escapeHtml(active.name || active.email)}</strong></span>${active.id === GROUP_CHAT_ID || (active.virtual !== true && active.voiceCallEnabled !== false) ? `<button class="chat-call-head" type="button" onclick="QuadCalls.enableNotifications(); ${active.id === GROUP_CHAT_ID ? 'QuadCalls.startGroup()' : `QuadCalls.startDirect('${active.id}')`}">📞</button>` : ''}</div>
      <div class="thread" id="thread" data-thread-id="${escapeHtml(activeUserId)}">
      ${mobileHistoryButton(activeUserId)}
      ${thread.length ? thread.map(message => messageHtml(message, threadIndex)).join('') : `<p class="hint">${t('noMessages')}</p>`}
      </div>
      <div class="chat-tools">
      <button type="button" onclick="openMobileChatSearch()">${lang === 'zh' ? '查记录' : 'Search chat'}</button>
      <button onclick="document.getElementById('mobileImageInput').click()">${t('image')}</button>
      <button onclick="document.getElementById('mobileVideoInput').click()">${t('video')}</button>
      <button onclick="document.getElementById('mobileFileInput').click()">${t('file')}</button>
      <button id="mobileVoiceBtn" class="mobile-hold-voice" type="button"
        onpointerdown="startVoiceMessage(event)"
        onpointerup="finishVoiceMessage(event)"
        onpointercancel="cancelVoiceMessage(event)"
        onlostpointercapture="cancelVoiceMessage(event)"
        oncontextmenu="event.preventDefault()"
        aria-label="${lang === 'zh' ? '按住说话，松开发送' : 'Hold to talk, release to send'}">${lang === 'zh' ? '🎙️ 按住说话' : '🎙️ Hold to talk'}</button>
      <button class="message-ai-button" type="button" onclick="openMobileMessageAnalysis()">✨ ${lang === 'zh' ? 'AI 分析' : 'AI analysis'}</button>
      <input class="hidden" id="mobileImageInput" type="file" accept="image/*" multiple onchange="stageMobileAttachments([...this.files], 'image'); this.value='';" />
      <input class="hidden" id="mobileVideoInput" type="file" accept="video/*" multiple onchange="stageMobileAttachments([...this.files], 'video'); this.value='';" />
      <input class="hidden" id="mobileFileInput" type="file" multiple onchange="stageMobileAttachments([...this.files], 'file'); this.value='';" />
      </div>
      <div id="mobileAttachmentDraft">${mobileAttachmentDraftHtml()}</div>
      <div class="chat-send">
      <textarea id="messageText" data-thread-id="${escapeHtml(activeUserId)}" placeholder="${t('messagePlaceholder')}" oninput="saveActiveChatDraft(); markUserInput();" oncompositionstart="markUserInput();" oncompositionend="saveActiveChatDraft(); markUserInput();">${escapeHtml(chatDraft(activeUserId))}</textarea>
      <button class="primary" onclick="sendMessage()">${t('send')}</button>
      </div>
    </section>
  </div>`;
}

function currentMobileMessageAnalysis() {
  return (state?.messageAnalyses || []).filter(item => item.threadId === activeUserId).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))[0] || null;
}

function mobileAnalysisList(items) {
  const rows = Array.isArray(items) ? items.filter(Boolean) : [];
  return rows.length ? `<ul>${rows.map(item => `<li>${escapeHtml(typeof item === 'string' ? item : (item.title || item.text || item.description || JSON.stringify(item)))}</li>`).join('')}</ul>` : `<p class="hint">${lang === 'zh' ? '暂无' : 'None'}</p>`;
}

function renderMobileMessageAnalysis(analysis = currentMobileMessageAnalysis(), busyText = '') {
  let layer = document.getElementById('messageAiAnalysisLayer');
  if (!layer) { layer = document.createElement('div'); layer.id = 'messageAiAnalysisLayer'; document.body.appendChild(layer); }
  const task = analysis?.suggestedTask || {};
  layer.innerHTML = `<div class="message-ai-analysis-backdrop"><section class="message-ai-analysis-card"><button class="message-ai-close" onclick="closeMobileMessageAnalysis()">×</button>
    <h2>✨ ${lang === 'zh' ? '聊天 AI 分析' : 'Chat AI analysis'}</h2>
    ${busyText ? `<div class="message-ai-busy">${escapeHtml(busyText)}</div>` : ''}
    ${analysis ? `<div class="message-ai-meta">${escapeHtml(analysis.threadName || '')} · ${escapeHtml(analysis.date || '')}</div>
      <section><h3>${lang === 'zh' ? '摘要' : 'Summary'}</h3><p>${escapeHtml(analysis.summary || '')}</p></section>
      <section><h3>${lang === 'zh' ? '重点' : 'Key points'}</h3>${mobileAnalysisList(analysis.keyPoints)}</section>
      <section><h3>${lang === 'zh' ? '决定' : 'Decisions'}</h3>${mobileAnalysisList(analysis.decisions)}</section>
      <section><h3>${lang === 'zh' ? '行动项' : 'Action items'}</h3>${mobileAnalysisList(analysis.actionItems)}</section>
      ${task.title ? `<section class="message-ai-task"><h3>${lang === 'zh' ? '任务建议（尚未创建）' : 'Suggested task (not created)'}</h3><strong>${escapeHtml(task.title)}</strong><p>${escapeHtml(task.description || '')}</p></section>` : ''}
      <footer><button onclick="runMobileMessageAnalysis()">${lang === 'zh' ? '重新分析当天聊天' : 'Analyze today again'}</button>${task.title ? `<button class="primary" ${analysis.taskId ? 'disabled' : ''} onclick="createTaskFromMobileMessageAnalysis('${analysis.id}')">${analysis.taskId ? (lang === 'zh' ? '督办任务已生成' : 'Task created') : (lang === 'zh' ? '确认生成督办任务' : 'Create task')}</button>` : ''}</footer>`
      : `<p>${lang === 'zh' ? '这里保存当天聊天的 AI 摘要。分析不会自动生成任务。' : 'AI summaries for today are saved here. Analysis does not create tasks.'}</p><footer><button class="primary" onclick="runMobileMessageAnalysis()">${lang === 'zh' ? 'AI 分析当天聊天' : 'Analyze today'}</button></footer>`}
  </section></div>`;
}

function openMobileMessageAnalysis() { renderMobileMessageAnalysis(); }
function closeMobileMessageAnalysis() { document.getElementById('messageAiAnalysisLayer')?.remove(); }

async function runMobileMessageAnalysis() {
  renderMobileMessageAnalysis(currentMobileMessageAnalysis(), lang === 'zh' ? '正在分析并保存…' : 'Analyzing and saving…');
  try {
    const result = await api('/api/messages/analysis', { method:'POST', body:JSON.stringify({ threadId:activeUserId }) });
    if (result.data) state = result.data;
    renderMobileMessageAnalysis(result.analysis);
  } catch (error) { renderMobileMessageAnalysis(currentMobileMessageAnalysis()); alert(error.message || error); }
}

async function createTaskFromMobileMessageAnalysis(id) {
  if (!confirm(lang === 'zh' ? '确认根据这份聊天分析生成督办任务？' : 'Create a task from this chat analysis?')) return;
  renderMobileMessageAnalysis(currentMobileMessageAnalysis(), lang === 'zh' ? '正在生成督办任务…' : 'Creating task…');
  try {
    const result = await api(`/api/messages/analysis/${encodeURIComponent(id)}/task`, { method:'POST', body:'{}' });
    if (result.data) state = result.data;
    renderMobileMessageAnalysis(result.analysis);
  } catch (error) { renderMobileMessageAnalysis(currentMobileMessageAnalysis()); alert(error.message || error); }
}

function filterChatList(value) {
  const query = String(value || '').trim().toLocaleLowerCase();
  document.querySelectorAll('[data-chat-search]').forEach(item => {
    item.hidden = Boolean(query) && !String(item.dataset.chatSearch || '').includes(query);
  });
}

function showChatList() {
  saveActiveChatDraft();
  chatListMode = true;
  render();
}

function openActiveChatDetail() {
  chatListMode = false;
  render();
}

async function selectChatUser(id) {
  saveActiveChatDraft();
  activeUserId = id;
  chatListMode = false;
  render();
  await markRead(id);
}

/*
  The mobile chat intentionally uses a list/detail flow. Keeping this marker
  close to the renderer makes future realtime refresh changes less likely to
  reintroduce the old cramped horizontal contact strip.
*/

window.getQuadCallContext = () => ({ user, state });
window.setQuadCallState = value => { state = value; };

function messageHtml(message, threadIndex) {
  const quote = threadIndex?.get(message.replyToId);
  const quoteText = quote ? `${quote.fromName || ''} ${messagePreview(quote)}` : (lang === 'zh' ? '原消息不可见' : 'Original message unavailable');
  const mine = message.fromUserId === user?.id;
  const readers = new Set((message.readByUserIds || []).filter(id => id !== message.fromUserId)).size;
  const groupRead = lang === 'zh' ? `已读 ${readers} 人` : `Read by ${readers}`;
  const read = mine ? ` · ${message.scope === 'group' ? groupRead : (message.readAt ? t('read') : t('unread'))}` : '';
  const sender = (state.messageUsers || state.users || []).find(item => item.id === message.fromUserId) || { name: message.fromName || '' };
  const aiTranslation = String(message.aiTranslation?.text || '').trim();
  const translationLanguage = message.aiTranslation?.targetLanguage === 'en' ? 'en' : 'zh-CN';
  const translationLabel = message.aiTranslation?.targetLanguage === 'en'
    ? (lang === 'zh' ? 'AI 英文' : 'AI English')
    : (lang === 'zh' ? 'AI 中文' : 'AI Chinese');
  return `<div class="message-line ${mine ? 'mine' : ''}">${!mine ? avatarHtml(sender) : ''}<div class="bubble ${mine ? 'mine' : ''}">
    ${message.pending && message.failed ? `<button class="mobile-message-retry" onclick="${message.queueType === 'text' ? 'retryMobileMessageSend' : 'retryMobileMessageUpload'}('${message.id}')">${lang === 'zh' ? '重试' : 'Retry'}</button>` : ''}
    ${threadIndex && !message.pending && state.canDeleteInternalMessages === true ? `<button class="delete" aria-label="${lang === 'zh' ? '删除消息' : 'Delete message'}" onclick="deleteMessage('${escapeHtml(message.id)}')">×</button>` : ''}
    ${message.replyToId ? `<div class="mobile-message-quote">${escapeHtml(quoteText)}</div>` : ''}
    ${message.text ? `<div class="mobile-message-text">${escapeHtml(message.text || '')}</div>` : ''}
    ${aiTranslation ? `<div class="mobile-message-ai-translation" lang="${translationLanguage}"><span>${translationLabel}</span>${escapeHtml(aiTranslation)}</div>` : ''}
    ${messageAttachmentHtml(message.attachment)}
    ${threadIndex && !message.pending ? `<div class="mobile-message-actions" data-id="${escapeHtml(message.id)}">
      <button type="button" onclick="quoteMobileMessage(this.parentNode.dataset.id)">${lang === 'zh' ? '引用' : 'Reply'}</button>
      ${!message.attachment?.expired ? `<button type="button" onclick="forwardMobileMessage(this.parentNode.dataset.id)">${lang === 'zh' ? '转发' : 'Forward'}</button>` : ''}
    </div>` : ''}
    <small>${mine ? t('self') : escapeHtml(message.fromName || '')} · ${fmtDateTime(message.createdAt)}${message.pending ? ` · ${message.failed ? (lang === 'zh' ? '发送失败，可重试' : 'Failed, tap retry') : (message.queueType === 'upload' ? (lang === 'zh' ? '正在上传并发送…' : 'Uploading and sending…') : (lang === 'zh' ? '正在发送…' : 'Sending…'))}` : read}</small>
  </div>${mine ? avatarHtml(user) : ''}</div>`;
}

function avatarHtml(item) {
  if (item?.group) return '<span class="avatar group-avatar">群</span>';
  const name = String(item?.name || item?.email || '?').trim();
  const avatar = item?.id === 'customer-codex'
    ? '/quad-film-icon-192.png'
    : item?.avatarDataUrl;
  if (avatar) return `<img class="avatar" src="${escapeHtml(avatar)}" alt="${escapeHtml(name)}" />`;
  return `<span class="avatar">${escapeHtml(name.slice(0, 1).toUpperCase())}</span>`;
}

function messageAttachmentHtml(attachment) {
  const src = escapeHtml(attachment?.url || attachment?.dataUrl || '');
  if (!src) return '';
  const name = escapeHtml(attachment.name || 'attachment');
  if (attachment.kind === 'image') {
    return `<img class="message-image" src="${src}" alt="${name}" onclick="openImagePreview(this.src, this.alt)" />`;
  }
  if (attachment.kind === 'video') {
    return `<video class="message-video" src="${src}" controls preload="metadata" playsinline></video>`;
  }
  if (attachment.kind === 'audio') {
    const audioId = `audio-${Math.random().toString(36).slice(2)}`;
    return `<div class="message-audio">
      <button onclick="toggleAudio('${audioId}', this)" type="button">${t('play')}</button>
      <span>${t('voiceMessage')}</span>
      <audio id="${audioId}" preload="metadata" src="${src}" onended="resetAudioButton(this)"></audio>
    </div>`;
  }
  return `<a class="message-file" href="${src}" download="${name}">${t('filePrefix')}${name}</a>`;
}

function openImagePreview(src, title = '') {
  const overlay = document.createElement('div');
  overlay.className = 'image-preview';
  overlay.innerHTML = `<button type="button">${t('close')}</button><img src="${src}" alt="${escapeHtml(title || 'image')}" />`;
  overlay.onclick = event => {
    if (event.target === overlay || event.target.tagName === 'BUTTON') overlay.remove();
  };
  document.body.appendChild(overlay);
}

function toggleAudio(audioId, button) {
  const audio = document.getElementById(audioId);
  if (!audio) return;
  document.querySelectorAll('.message-audio audio').forEach(item => {
    if (item !== audio) {
      item.pause();
      const otherButton = item.closest('.message-audio')?.querySelector('button');
      if (otherButton) otherButton.textContent = t('play');
    }
  });
  if (audio.paused) {
    audio.play().then(() => { button.textContent = t('pause'); }).catch(() => {});
  } else {
    audio.pause();
    button.textContent = t('play');
  }
}

function resetAudioButton(audio) {
  const button = audio.closest('.message-audio')?.querySelector('button');
  if (button) button.textContent = t('play');
}

async function markRead(fromUserId) {
  if (!fromUserId || !unreadFrom(fromUserId)) return;
  try {
    const body = await api('/api/messages/read', {
      method: 'PUT',
      body: JSON.stringify(fromUserId === GROUP_CHAT_ID
        ? { groupId: 'all-staff' }
        : (fromUserId === CUSTOMER_CODEX_ID ? { groupId: CUSTOMER_CODEX_GROUP_ID } : { fromUserId }))
    });
    state = preserveMobileMessageSnapshot({ ...state, ...body }, fromUserId);
    renderAuth();
    render({ preserveActiveInput: true });
  } catch (err) {
    console.warn(err);
  }
}

async function sendMessage() {
  const input = document.getElementById('messageText');
  const text = input.value.trim();
  const draftUserId = activeUserId;
  const senderId = user?.id;
  const files = mobileAttachmentDrafts.get(draftUserId) || [];
  if (!draftUserId || (!text && !files.length)) return;
  if (text.length > 2000) return alert(lang === 'zh' ? '留言不能超过 2000 个字' : 'Maximum 2,000 characters');
  const replyToId = mobileQuoteDrafts.get(draftUserId)?.id;
  input.value = '';
  chatDrafts.delete(draftUserId);
  lastUserInputAt = 0;
  mobileQuoteDrafts.delete(draftUserId);
  mobileAttachmentDrafts.delete(draftUserId);
  if (!files.length) return queueMobileTextMessage(text, draftUserId, replyToId);
  for (const [index, item] of files.entries()) {
    if (item.preview) URL.revokeObjectURL(item.preview);
    if (user?.id !== senderId) continue;
    const pendingId = queueMobileMessageUpload(item.file, item.kind, draftUserId,
      index === 0 ? text : '', index === 0 ? replyToId : undefined);
    await runMobileMessageUpload(pendingId);
  }
}

function mobileMessagesForState(snapshot, otherUserId) {
  const messages = Array.isArray(snapshot?.messages) ? snapshot.messages : [];
  if (!otherUserId) return [];
  if (otherUserId === GROUP_CHAT_ID) return messages.filter(message => message.groupId === 'all-staff');
  if (otherUserId === CUSTOMER_CODEX_ID) return messages.filter(message =>
    message.groupId === CUSTOMER_CODEX_GROUP_ID ||
    message.fromUserId === CUSTOMER_CODEX_ID ||
    message.toUserId === CUSTOMER_CODEX_ID
  );
  return messages.filter(message =>
    (message.fromUserId === user?.id && message.toUserId === otherUserId) ||
    (message.fromUserId === otherUserId && message.toUserId === user?.id)
  );
}

function preserveMobileMessageSnapshot(nextState, threadId = activeUserId) {
  if (!state || !nextState || !threadId) return nextState;
  if (mobileDeletedMessages.size) nextState.messages = (nextState.messages || []).filter(message => !mobileDeletedMessages.has(message.id));
  const visibleBefore = mobileMessagesForState(state, threadId).filter(message => !mobileDeletedMessages.has(message.id));
  const visibleAfter = mobileMessagesForState(nextState, threadId);
  if (!visibleBefore.length) return nextState;
  // Upload and background refresh requests can overlap on mobile networks. A
  // refresh that started before the upload was saved must not replace the
  // confirmed image with an older, otherwise non-empty thread snapshot.
  const nextMessages = Array.isArray(nextState.messages) ? nextState.messages : [];
  const nextKeys = new Set(nextMessages.flatMap(message => [message.id, message.clientRequestId].map(String).filter(Boolean)));
  const recentConfirmedOutgoing = visibleBefore.filter(message => {
    if (message.fromUserId !== user?.id || message.pending || !message.clientRequestId) return false;
    const createdAt = Date.parse(message.createdAt || '');
    if (!Number.isFinite(createdAt) || Date.now() - createdAt > 5 * 60 * 1000) return false;
    return ![message.id, message.clientRequestId].map(String).filter(Boolean).some(key => nextKeys.has(key));
  });
  if (visibleAfter.length && !recentConfirmedOutgoing.length) return nextState;
  if (visibleAfter.length && recentConfirmedOutgoing.length) {
    return {
      ...nextState,
      messages: [...nextMessages, ...recentConfirmedOutgoing]
        .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')))
    };
  }
  return {
    ...nextState,
    messages: (state.messages || []).filter(message => !mobileDeletedMessages.has(message.id)),
    messageUsers: Array.isArray(nextState.messageUsers) && nextState.messageUsers.length
      ? nextState.messageUsers
      : state.messageUsers
  };
}

function queueMobileTextMessage(text, targetUserId, replyToId, attachment = null) {
  if ((!String(text || '').trim() && !attachment) || !targetUserId) return;
  const isGroup = targetUserId === GROUP_CHAT_ID || targetUserId === CUSTOMER_CODEX_ID;
  const groupId = targetUserId === CUSTOMER_CODEX_ID ? CUSTOMER_CODEX_GROUP_ID : 'all-staff';
  const pendingId = `mobile-text-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  mobileMessageSendQueue.set(pendingId, {
    id: pendingId, clientRequestId: pendingId, queueType: 'text', pending: true, failed: false,
    scope: isGroup ? 'group' : 'direct', groupId: isGroup ? groupId : '',
    fromUserId: user?.id, fromName: user?.name || user?.email || '',
    toUserId: isGroup ? '' : targetUserId, text: String(text || '').trim(), replyToId, attachment,
    createdAt: new Date().toISOString(), readAt: '', readByUserIds: isGroup ? [user?.id] : []
  });
  render({ preserveActiveInput: false });
  void runMobileMessageSend(pendingId);
}

async function runMobileMessageSend(pendingId) {
  const queued = mobileMessageSendQueue.get(pendingId);
  if (!queued) return;
  queued.failed = false;
  queued.error = '';
  if (tab === 'chat' && !chatListMode) render({ preserveActiveInput: false });
  try {
    const result = await api('/api/messages', {
      method: 'POST',
      body: JSON.stringify(queued.scope === 'group'
        ? { groupId: queued.groupId, text: queued.text, attachment: queued.attachment, replyToId: queued.replyToId, clientRequestId: pendingId }
        : { toUserId: queued.toUserId, text: queued.text, attachment: queued.attachment, replyToId: queued.replyToId, clientRequestId: pendingId })
    });
    const threadId = queued.scope === 'group'
      ? (queued.groupId === CUSTOMER_CODEX_GROUP_ID ? CUSTOMER_CODEX_ID : GROUP_CHAT_ID)
      : queued.toUserId;
    if (mobileMessageSendQueue.get(pendingId) !== queued) return;
    state = preserveMobileMessageSnapshot({ ...state, ...result }, threadId);
    mobileMessageSendQueue.delete(pendingId);
    renderAuth();
    if (tab === 'chat' && !messageRecorder && !messageVoiceStarting) render({ preserveActiveInput: false });
    showMobileVoiceFeedback(t('sent'));
  } catch (err) {
    queued.failed = true;
    queued.error = String(err?.message || err || '');
    if (tab === 'chat' && !chatListMode) render({ preserveActiveInput: false });
  }
}

function retryMobileMessageSend(pendingId) {
  const queued = mobileMessageSendQueue.get(pendingId);
  if (!queued) return;
  queued.failed = false;
  render({ preserveActiveInput: false });
  void runMobileMessageSend(pendingId);
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error(t('fileReadFailed')));
    reader.readAsDataURL(file);
  });
}

async function optimizeMobileImage(file) {
  if (!String(file?.type || '').startsWith('image/') || file.size <= 850 * 1024) return file;
  const source = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(source.width, source.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
  if (source.close) source.close();
  let quality = .82;
  let blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
  while (blob && blob.size > 850 * 1024 && quality > .42) {
    quality -= .1;
    blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
  }
  if (!blob) throw new Error(t('fileReadFailed'));
  return new File([blob], String(file.name || 'image').replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
}

async function postMessage({ text = '', attachment = null }, targetUserId = activeUserId) {
  const isGroup = targetUserId === GROUP_CHAT_ID || targetUserId === CUSTOMER_CODEX_ID;
  const groupId = targetUserId === CUSTOMER_CODEX_ID ? CUSTOMER_CODEX_GROUP_ID : 'all-staff';
  await api('/api/messages', {
    method: 'POST',
    body: JSON.stringify(isGroup ? { groupId, text, attachment } : { toUserId: targetUserId, text, attachment })
  });
  state = await api('/api/mobile/bootstrap');
  renderAuth();
  if (!messageRecorder && !messageVoiceStarting) render({ preserveActiveInput: false });
}

function updateMobileAttachmentDraft() {
  const panel = document.getElementById('mobileAttachmentDraft');
  if (panel) panel.innerHTML = mobileAttachmentDraftHtml();
}

function quoteMobileMessage(id) {
  const message = mobileThreadMessages(activeUserId).find(row => row.id === id);
  if (!message) return;
  mobileQuoteDrafts.set(activeUserId, message);
  updateMobileAttachmentDraft();
  document.getElementById('messageText')?.focus();
}

function forwardMobileMessage(id) {
  const message = mobileThreadMessages(activeUserId).find(row => row.id === id);
  if (!message || message.attachment?.expired) return;
  const dialog = document.createElement('dialog');
  dialog.id = 'mobileChatSearch';
  const people = chatListUsers();
  dialog.innerHTML = `<form>
    <select required aria-label="${lang === 'zh' ? '转发给' : 'Forward to'}">
      <option value="">${lang === 'zh' ? '选择接收人' : 'Select recipient'}</option>
      ${people.map(person => `<option value="${escapeHtml(person.id)}">${escapeHtml(person.name || person.email)}</option>`).join('')}
    </select>
    <button type="submit">${lang === 'zh' ? '转发' : 'Forward'}</button>
    <button type="button" onclick="this.closest('dialog').close()">${lang === 'zh' ? '取消' : 'Cancel'}</button>
  </form><p class="mobile-message-text">${escapeHtml(message.text || message.attachment?.name || messagePreview(message))}</p>`;
  dialog.querySelector('form').onsubmit = event => {
    event.preventDefault();
    const target = people.find(person => person.id === dialog.querySelector('select').value);
    if (!target) return;
    const name = target.name || target.email;
    if (!confirm(lang === 'zh' ? `确认转发这条消息给“${name}”？` : `Forward this message to ${name}?`)) return;
    dialog.close();
    queueMobileTextMessage(message.text, target.id, undefined, message.attachment);
  };
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
}

function mobileAttachmentDraftHtml() {
  const quote = mobileQuoteDrafts.get(activeUserId);
  const files = mobileAttachmentDrafts.get(activeUserId) || [];
  return `${quote ? `<div class="mobile-message-quote">
    <span>${escapeHtml(quote.fromName || '')} ${escapeHtml(messagePreview(quote))}</span>
    <button type="button" onclick="mobileQuoteDrafts.delete(activeUserId);updateMobileAttachmentDraft()">×</button>
  </div>` : ''}
  ${files.map((item, index) => `<div class="mobile-file-preview">
    ${item.preview ? `<img src="${escapeHtml(item.preview)}" alt="">` : ''}
    <span>${escapeHtml(item.file.name)}</span>
    <button type="button" onclick="removeMobileAttachment(${index})" aria-label="${lang === 'zh' ? '移除附件' : 'Remove attachment'}">×</button>
  </div>`).join('')}`;
}

function removeMobileAttachment(index) {
  const files = mobileAttachmentDrafts.get(activeUserId);
  const item = files?.splice(index, 1)[0];
  if (item?.preview) URL.revokeObjectURL(item.preview);
  updateMobileAttachmentDraft();
}

async function stageMobileAttachments(files, kind) {
  const id = activeUserId;
  const userId = user?.id;
  if (!id || !userId) return;
  for (let file of files) {
    if (kind === 'image') {
      try { file = await optimizeMobileImage(file); }
      catch (err) { alert(err.message); continue; }
    }
    if (user?.id !== userId) return;
    const max = kind === 'video' ? 50 * 1024 * 1024 : kind === 'file' ? 5 * 1024 * 1024 : MAX_MESSAGE_ATTACHMENT_BYTES;
    if (file.size > max) {
      alert(t('attachmentLimit'));
      continue;
    }
    const draft = mobileAttachmentDrafts.get(id) || [];
    draft.push({file, kind, preview: kind === 'image' ? URL.createObjectURL(file) : ''});
    mobileAttachmentDrafts.set(id, draft);
    if (id === activeUserId) updateMobileAttachmentDraft();
  }
}

function queueMobileMessageUpload(file, kind, targetUserId, text, replyToId) {
  if (!file || !targetUserId) return;
  const isGroup = targetUserId === GROUP_CHAT_ID || targetUserId === CUSTOMER_CODEX_ID;
  const groupId = targetUserId === CUSTOMER_CODEX_ID ? CUSTOMER_CODEX_GROUP_ID : 'all-staff';
  const pendingId = `mobile-upload-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const localUrl = URL.createObjectURL(file);
  mobileMessageUploadQueue.set(pendingId, {
    id: pendingId, clientRequestId: pendingId, queueType: 'upload', pending: true, failed: false, file, kind, localUrl,
    scope: isGroup ? 'group' : 'direct', groupId: isGroup ? groupId : '',
    fromUserId: user?.id, fromName: user?.name || user?.email || '',
    toUserId: isGroup ? '' : targetUserId, text, replyToId,
    attachment: { kind, name: file.name || kind, type: file.type || 'application/octet-stream', size: file.size, url: localUrl },
    createdAt: new Date().toISOString(), readAt: '', readByUserIds: isGroup ? [user?.id] : []
  });
  // The file input's change event counts as active editing. Clear that guard
  // so the optimistic image and its confirmed replacement render immediately.
  lastUserInputAt = 0;
  render({ preserveActiveInput: false });
  return pendingId;
}

async function runMobileMessageUpload(pendingId) {
  const queued = mobileMessageUploadQueue.get(pendingId);
  if (!queued?.file) return;
  queued.failed = false;
  if (tab === 'chat' && !chatListMode) render({ preserveActiveInput: true });
  try {
    const uploaded = await api('/api/message-media/upload', {
      method: 'POST', timeoutMs: 120000,
      headers: {
        'Content-Type': queued.file.type || 'application/octet-stream',
        'X-File-Name': encodeURIComponent(queued.file.name || 'attachment')
      },
      body: queued.file
    });
    if (mobileMessageUploadQueue.get(pendingId) !== queued) return;
    const attachment = {
      kind: queued.kind, name: uploaded.name || queued.file.name || queued.kind,
      type: uploaded.type || queued.file.type || 'application/octet-stream',
      size: uploaded.size || queued.file.size, url: uploaded.url
    };
    const sentState = await api('/api/messages', {
      method: 'POST',
      body: JSON.stringify(queued.scope === 'group'
        ? { groupId: queued.groupId, attachment, text:queued.text, replyToId:queued.replyToId, clientRequestId: pendingId }
        : { toUserId: queued.toUserId, attachment, text:queued.text, replyToId:queued.replyToId, clientRequestId: pendingId })
    });
    const threadId = queued.scope === 'group'
      ? (queued.groupId === CUSTOMER_CODEX_GROUP_ID ? CUSTOMER_CODEX_ID : GROUP_CHAT_ID)
      : queued.toUserId;
    if (mobileMessageUploadQueue.get(pendingId) !== queued) return;
    state = preserveMobileMessageSnapshot({ ...state, ...sentState }, threadId);
    URL.revokeObjectURL(queued.localUrl);
    mobileMessageUploadQueue.delete(pendingId);
    renderAuth();
    if (tab === 'chat' && !messageRecorder && !messageVoiceStarting) render({ preserveActiveInput: false });
    showMobileVoiceFeedback(queued.kind === 'image' ? t('imageSent') : t('sent'));
  } catch (err) {
    queued.failed = true;
    queued.error = String(err?.message || err || '');
    if (tab === 'chat' && !chatListMode) render({ preserveActiveInput: false });
  }
}

function retryMobileMessageUpload(pendingId) {
  const queued = mobileMessageUploadQueue.get(pendingId);
  if (!queued) return;
  queued.failed = false;
  render({ preserveActiveInput: true });
  void runMobileMessageUpload(pendingId);
}

function updateMobileVoiceButton(mode = 'idle', label = '') {
  const button = document.getElementById('mobileVoiceBtn');
  if (!button) return;
  button.classList.toggle('recording', mode === 'recording' || mode === 'starting');
  button.classList.toggle('sending', mode === 'sending');
  button.textContent = label || (lang === 'zh' ? '🎙️ 按住说话' : '🎙️ Hold to talk');
}

function showMobileVoiceFeedback(message, mode = 'success') {
  let feedback = document.getElementById('mobileVoiceFeedback');
  if (!feedback) {
    feedback = document.createElement('div');
    feedback.id = 'mobileVoiceFeedback';
    feedback.className = 'mobile-voice-feedback';
    feedback.setAttribute('role', 'status');
    document.body.appendChild(feedback);
  }
  clearTimeout(messageVoiceFeedbackTimer);
  feedback.className = `mobile-voice-feedback ${mode} show`;
  feedback.textContent = message;
  messageVoiceFeedbackTimer = setTimeout(() => feedback.classList.remove('show'), mode === 'sending' ? 5000 : 1800);
}

function updateMobileVoiceTimer() {
  if (messageRecorder?.state !== 'recording') return;
  const seconds = Math.min(60, Math.floor((Date.now() - messageVoiceStartedAt) / 1000));
  updateMobileVoiceButton('recording', lang === 'zh'
    ? `🔴 正在说话 ${seconds}秒 · 松开发送`
    : `🔴 Recording ${seconds}s · Release to send`);
  if (seconds >= 60) finishVoiceMessage();
}

function stopMobileVoiceTimer() {
  clearInterval(messageVoiceTimer);
  messageVoiceTimer = null;
  messageVoiceStartedAt = 0;
}

async function startVoiceMessage(event) {
  event?.preventDefault?.();
  if (messageRecorder || messageVoiceStarting) return;
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    alert(lang === 'zh' ? '这个浏览器不支持语音录制。' : 'This browser does not support voice recording.');
    return;
  }
  messageVoiceCancelled = false;
  messageVoiceHeld = true;
  messageVoiceStarting = true;
  try { event?.currentTarget?.setPointerCapture?.(event.pointerId); } catch {}
  updateMobileVoiceButton('starting', lang === 'zh' ? '🎙️ 正在打开麦克风…' : '🎙️ Opening microphone…');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    messageVoiceStarting = false;
    if (!messageVoiceHeld) {
      stream.getTracks().forEach(track => track.stop());
      updateMobileVoiceButton();
      return;
    }
    const targetUserId = activeUserId;
    messageRecordingStream = stream;
    messageAudioChunks = [];
    const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(type => MediaRecorder.isTypeSupported(type)) || '';
    messageRecorder = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), audioBitsPerSecond: 24000 });
    messageRecorder.ondataavailable = event => {
      if (event.data?.size) messageAudioChunks.push(event.data);
    };
    messageRecorder.onstop = async () => {
      stream.getTracks().forEach(track => track.stop());
      const type = messageRecorder?.mimeType || messageAudioChunks[0]?.type || 'audio/webm';
      const blob = new Blob(messageAudioChunks, { type });
      messageRecorder = null;
      messageRecordingStream = null;
      messageVoiceStarting = false;
      messageVoiceHeld = false;
      stopMobileVoiceTimer();
      if (messageVoiceCancelled || !blob.size) {
        updateMobileVoiceButton();
        return;
      }
      if (blob.size > MAX_MESSAGE_ATTACHMENT_BYTES) {
        updateMobileVoiceButton();
        alert(t('voiceLimit'));
        return;
      }
      updateMobileVoiceButton('sending', lang === 'zh' ? '⏳ 正在发送…' : '⏳ Sending…');
      showMobileVoiceFeedback(lang === 'zh' ? '录音完成，正在发送…' : 'Recording complete. Sending…', 'sending');
      navigator.vibrate?.(35);
      try {
        const extension = type.includes('mp4') ? 'mp4' : type.includes('ogg') ? 'ogg' : 'webm';
        const dataUrl = await fileToDataUrl(blob);
        await postMessage({
          attachment: {
            kind: 'audio',
            name: `voice-${Date.now()}.${extension}`,
            type,
            size: blob.size,
            dataUrl
          }
        }, targetUserId);
        showMobileVoiceFeedback(lang === 'zh' ? '✓ 语音已发送' : '✓ Voice message sent');
        navigator.vibrate?.([35, 30, 70]);
      } catch (err) {
        showMobileVoiceFeedback(lang === 'zh' ? '发送失败，请重试' : 'Send failed. Please retry.', 'error');
        alert(err.message);
      } finally {
        if (!messageRecorder && !messageVoiceStarting) updateMobileVoiceButton();
      }
    };
    messageRecorder.start(100);
    messageVoiceStartedAt = Date.now();
    updateMobileVoiceTimer();
    messageVoiceTimer = setInterval(updateMobileVoiceTimer, 250);
  } catch {
    messageVoiceHeld = false;
    messageVoiceStarting = false;
    messageRecordingStream?.getTracks().forEach(track => track.stop());
    messageRecordingStream = null;
    updateMobileVoiceButton();
    alert(t('micDenied'));
  }
}

function finishVoiceMessage(event) {
  event?.preventDefault?.();
  if (!messageVoiceHeld) return;
  messageVoiceHeld = false;
  if (messageRecorder?.state === 'recording') messageRecorder.stop();
}

function cancelVoiceMessage(event) {
  if (!messageVoiceHeld) return;
  messageVoiceCancelled = true;
  finishVoiceMessage(event);
}

async function deleteMessage(messageId) {
  if (state?.canDeleteInternalMessages !== true || !confirm(t('confirmDeleteMessage'))) return;
  try {
    await api(`/api/messages/${encodeURIComponent(messageId)}`, { method: 'DELETE' });
    mobileDeletedMessages.add(messageId);
    if (mobileQuoteDrafts.get(activeUserId)?.id === messageId) mobileQuoteDrafts.delete(activeUserId);
    state = await api('/api/mobile/bootstrap');
    renderAuth();
    render();
  } catch (err) {
    alert(err.message);
  }
}

function notesHtml() {
  const notes = [...(state.personalNotes || [])].sort((a, b) => {
    if (a.status !== b.status) return a.status === 'pending' ? -1 : 1;
    return String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''));
  });
  if (!notes.some(item => item.id === activeMobileNoteId)) activeMobileNoteId = notes[0]?.id || '';
  const selected = notes.find(item => item.id === activeMobileNoteId);
  const list = notes.map(noteListItemHtml).join('');
  return `<div class="mobile-notes-browser ${mobileNoteListMode ? 'list-mode' : 'detail-mode'}">
    <section class="mobile-notes-list-pane">
      <div class="notes-head"><div><strong>${t('myNotes')}</strong><p>${t('notesPrivate')}</p></div><div><button onclick="openNoteEditor('', 'memo')">＋ ${t('newMemo')}</button><button class="primary-inline" onclick="openNoteEditor('', 'task')">＋ ${t('newTask')}</button></div></div>
      <label class="mobile-notes-search"><span>⌕</span><input type="search" placeholder="${lang === 'zh' ? '搜索备忘录' : 'Search notes'}" oninput="filterMobileNotes(this.value)"></label>
      <div class="mobile-note-list">${list || `<div class="panel-body hint">${t('noNotes')}</div>`}</div>
    </section>
    <section class="mobile-notes-detail-pane">${selected ? mobileNoteDetailHtml(selected) : `<div class="mobile-note-empty">${t('noNotes')}</div>`}</section>
  </div>`;
}

function noteListItemHtml(item) {
  const preview = String(item.content || '').replace(/\s+/g, ' ').trim();
  const completed = item.status === 'completed';
  const search = [item.title, item.content, item.ownerName, item.type === 'task' ? t('todo') : t('memo')].filter(Boolean).join(' ');
  return `<button type="button" class="mobile-note-list-item ${item.id === activeMobileNoteId ? 'active' : ''} ${completed ? 'completed' : ''}" data-search="${escapeHtml(search)}" onclick="selectMobileNote('${item.id}')">
    <span class="mobile-note-list-icon">${item.type === 'task' ? '✓' : '▤'}</span>
    <span class="mobile-note-list-copy"><strong>${escapeHtml(item.title || (lang === 'zh' ? '未命名' : 'Untitled'))}</strong><span>${escapeHtml(preview || (item.type === 'task' ? t('todo') : t('memo')))}</span><small>${fmtDateTime(item.updatedAt || item.createdAt || item.remindAt)}</small></span>
    <b>›</b>
  </button>`;
}

function mobileNoteDetailHtml(item) {
  const completed = item.status === 'completed';
  const canEdit = item.canEdit !== false && (!item.ownerUserId || item.ownerUserId === user?.id);
  const share = item.shareScope === 'all' ? (lang === 'zh' ? '👥 全体员工' : '👥 All staff') : item.shareScope === 'users' ? (lang === 'zh' ? '↗ 指定员工' : '↗ Selected staff') : (lang === 'zh' ? '🔒 仅自己' : '🔒 Private');
  return `<article class="mobile-note-detail ${completed ? 'completed' : ''} ${(item.attachments || []).length ? 'has-photos' : ''}">
    <header><button type="button" class="mobile-note-detail-back" onclick="showMobileNoteList()">‹ ${lang === 'zh' ? '记事本' : 'Notes'}</button><div>${canEdit ? `${item.type === 'task' && !completed ? `<button onclick="finishNote('${item.id}')">${t('finish')}</button>` : ''}<button onclick="openNoteEditor('${item.id}')">✎</button><button class="danger-text" onclick="deleteNote('${item.id}')">×</button>` : `<span>${lang === 'zh' ? '只读' : 'Read only'}</span>`}</div></header>
    <div class="mobile-note-paper">
      <small>${fmtDateTime(item.updatedAt || item.createdAt || item.remindAt)}</small>
      <h2>${escapeHtml(item.title || (lang === 'zh' ? '未命名' : 'Untitled'))}</h2>
      ${item.type === 'task' ? `<time>${completed ? '✓ ' + t('completed') : '⏰ ' + t('due') + ' ' + fmtDateTime(item.snoozedUntil || item.remindAt)}</time>` : ''}
      <div class="mobile-note-content">${item.content ? escapeHtml(item.content).replace(/\n/g, '<br>') : `<span>${lang === 'zh' ? '没有更多内容' : 'No additional details'}</span>`}</div>
      ${mobileNotePhotosHtml(item.attachments)}
      <footer>${canEdit ? '' : `${lang === 'zh' ? '来自' : 'From'} ${escapeHtml(item.ownerName || '')} · `}${share}</footer>
    </div>
  </article>`;
}

function mobileNotePhotosHtml(attachments = []) {
  const photos = Array.isArray(attachments) ? attachments.filter(item => String(item?.type || '').startsWith('image/') && item.url) : [];
  if (!photos.length) return '';
  return `<div class="mobile-note-photos">${photos.map(photo => `<button type="button" onclick="openImagePreview(this.dataset.url,this.dataset.name)" data-url="${escapeHtml(photo.url)}" data-name="${escapeHtml(photo.name || '')}"><img src="${escapeHtml(photo.url)}" alt="${escapeHtml(photo.name || '')}" loading="lazy"></button>`).join('')}</div>`;
}

function selectMobileNote(noteId) {
  activeMobileNoteId = noteId || '';
  mobileNoteListMode = false;
  render();
}

function showMobileNoteList() {
  mobileNoteListMode = true;
  render();
}

function filterMobileNotes(value = '') {
  const keyword = String(value || '').trim().toLowerCase();
  document.querySelectorAll('.mobile-note-list-item').forEach(button => {
    button.hidden = Boolean(keyword) && !String(button.dataset.search || '').toLowerCase().includes(keyword);
  });
}

function openNoteEditor(noteId = '', type = 'memo') {
  const item = (state.personalNotes || []).find(note => note.id === noteId);
  if (item && item.canEdit === false) return alert(lang === 'zh' ? '别人分享的记事只能查看。' : 'Shared notes are read-only.');
  const nextType = item?.type || type;
  const shareScope = ['all', 'users'].includes(item?.shareScope) ? item.shareScope : 'private';
  const staff = (state.users || []).filter(row => row.active !== false && row.id !== user?.id);
  const overlay = document.createElement('div');
  overlay.className = 'mobile-modal';
  const localDate = item?.remindAt ? new Date(new Date(item.remindAt).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';
  overlay.innerHTML = `<div class="mobile-dialog"><div class="dialog-head"><strong>${item ? t('edit') : (nextType === 'task' ? t('newTask') : t('newMemo'))}</strong><button onclick="this.closest('.mobile-modal').remove()">×</button></div>
    <label>${t('noteTitle')}<input id="noteEditorTitle" value="${escapeHtml(item?.title || '')}" /></label>
    <label>${t('noteContent')}<textarea id="noteEditorContent">${escapeHtml(item?.content || '')}</textarea></label>
    ${nextType === 'task' ? `<label>${t('remindAt')}<input id="noteEditorRemindAt" type="datetime-local" value="${escapeHtml(localDate)}" /></label>` : ''}
    <label>${lang === 'zh' ? '分享范围' : 'Sharing'}<select id="noteEditorShareScope" onchange="this.closest('.mobile-dialog').querySelector('#noteEditorRecipients').classList.toggle('hidden',this.value!=='users')"><option value="private" ${shareScope === 'private' ? 'selected' : ''}>${lang === 'zh' ? '仅自己可见' : 'Private'}</option><option value="all" ${shareScope === 'all' ? 'selected' : ''}>${lang === 'zh' ? '全体员工' : 'All staff'}</option><option value="users" ${shareScope === 'users' ? 'selected' : ''}>${lang === 'zh' ? '指定员工' : 'Selected staff'}</option></select></label>
    <div id="noteEditorRecipients" class="note-recipient-list ${shareScope === 'users' ? '' : 'hidden'}">${staff.map(row => `<label><input type="checkbox" value="${escapeHtml(row.id)}" ${(item?.sharedUserIds || []).includes(row.id) ? 'checked' : ''}>${escapeHtml(row.name || row.email)}</label>`).join('')}</div>
    <div class="dialog-actions"><button onclick="this.closest('.mobile-modal').remove()">${t('cancel')}</button><button class="primary-inline" onclick="saveNote('${noteId}', '${nextType}', this)">${t('save')}</button></div></div>`;
  document.body.appendChild(overlay);
  setTimeout(() => overlay.querySelector('#noteEditorTitle')?.focus(), 20);
}

async function saveNote(noteId, type, button) {
  if (noteSaving) return;
  const overlay = button.closest('.mobile-modal');
  const title = overlay.querySelector('#noteEditorTitle').value.trim();
  const content = overlay.querySelector('#noteEditorContent').value.trim();
  const rawTime = overlay.querySelector('#noteEditorRemindAt')?.value || '';
  const shareScope = overlay.querySelector('#noteEditorShareScope').value;
  const sharedUserIds = [...overlay.querySelectorAll('#noteEditorRecipients input:checked')].map(input => input.value);
  if (!title) return alert(t('noteTitleRequired'));
  if (type === 'task' && !rawTime) return alert(t('noteTimeRequired'));
  if (shareScope === 'users' && !sharedUserIds.length) return alert(lang === 'zh' ? '请至少选择一名接收员工' : 'Choose at least one recipient');
  noteSaving = true;
  button.disabled = true;
  const existing = (state.personalNotes || []).find(note => note.id === noteId);
  const body = { ...(existing || {}), type, title, content, remindAt: rawTime ? new Date(rawTime).toISOString() : '', status: existing?.status || 'pending', shareScope, sharedUserIds, requestId: existing?.requestId || `mobile-${Date.now()}-${Math.random().toString(36).slice(2)}` };
  overlay.remove();
  try {
    const result = await api(`/api/personal-notes${noteId ? `/${noteId}` : ''}`, { method: noteId ? 'PUT' : 'POST', body: JSON.stringify(body) });
    const list = (state.personalNotes || []).filter(note => note.id !== result.item.id && note.id !== noteId);
    state.personalNotes = [result.item, ...list];
    activeMobileNoteId = result.item.id;
    mobileNoteListMode = false;
    render();
  } catch (err) { alert(err.message); }
  finally { noteSaving = false; }
}

async function finishNote(noteId) {
  const item = (state.personalNotes || []).find(note => note.id === noteId);
  if (!item) return;
  state.personalNotes = state.personalNotes.map(note => note.id === noteId ? { ...note, status: 'completed' } : note);
  render();
  try {
    const result = await api(`/api/personal-notes/${noteId}`, { method: 'PUT', body: JSON.stringify({ ...item, status: 'completed' }) });
    state.personalNotes = state.personalNotes.map(note => note.id === noteId ? result.item : note);
  } catch (err) { state.personalNotes = state.personalNotes.map(note => note.id === noteId ? item : note); render(); alert(err.message); }
}

async function deleteNote(noteId) {
  if (!confirm(t('confirmDeleteNote'))) return;
  const before = [...(state.personalNotes || [])];
  state.personalNotes = before.filter(note => note.id !== noteId);
  if (activeMobileNoteId === noteId) activeMobileNoteId = state.personalNotes[0]?.id || '';
  mobileNoteListMode = true;
  render();
  try { await api(`/api/personal-notes/${noteId}`, { method: 'DELETE' }); }
  catch (err) { state.personalNotes = before; render(); alert(err.message); }
}

function salesLocalDate(offsetDays = 0) {
  const date = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat('en-CA', { timeZone:APP_TIMEZONE, year:'numeric', month:'2-digit', day:'2-digit' }).format(date);
}

function openSalesScreen(screen) {
  salesScreen = screen || 'home';
  window.scrollTo({ top:0, behavior:'smooth' });
  render();
}

const SALES_CITY_LABELS = {
  'los-angeles': { zh:'洛杉矶', en:'Los Angeles' },
  'las-vegas': { zh:'拉斯维加斯', en:'Las Vegas' },
  'san-francisco': { zh:'旧金山', en:'San Francisco' },
  seattle: { zh:'西雅图', en:'Seattle' }, phoenix: { zh:'凤凰城', en:'Phoenix' }, vancouver: { zh:'温哥华', en:'Vancouver' }, 'mexico-city': { zh:'墨西哥城', en:'Mexico City' }
};
const SALES_REGION_ENGLISH = {
  '西区／圣莫尼卡':'Westside / Santa Monica','南湾／长滩':'South Bay / Long Beach','洛杉矶中心／东南区':'Central Los Angeles / Southeast LA','圣费尔南多谷／文图拉走廊':'San Fernando Valley / Ventura Corridor','圣克拉丽塔／羚羊谷':'Santa Clarita / Antelope Valley','圣盖博谷／内陆东区':'San Gabriel Valley / Inland East','橙县':'Orange County',
  '公司周边／中南区':'Near Company / South Central','西区／Summerlin':'Westside / Summerlin','北区／北拉斯维加斯':'North / North Las Vegas','中心／东区':'Central / Eastside','亨德森':'Henderson','博尔德城':'Boulder City','外围50–100公里／Pahrump':'Outer 50–100 km / Pahrump',
  '旧金山及半岛北部':'San Francisco / North Peninsula','半岛及硅谷西北':'Peninsula / Northwest Silicon Valley','南湾及圣何塞':'South Bay / San Jose','奥克兰、伯克利及东湾内侧':'Oakland / Berkeley / Inner East Bay','海沃德及弗里蒙特走廊':'Hayward / Fremont Corridor','东湾内陆及三谷区':'Inland East Bay / Tri-Valley','北湾、纳帕及索拉诺':'North Bay / Napa / Solano',
  '西雅图及中心走廊':'Seattle / Central Corridor','东区、贝尔维尤及雷德蒙德':'Eastside / Bellevue / Redmond','北部及斯诺霍米什县':'North / Snohomish County','金县南部':'South King County','塔科马及皮尔斯县':'Tacoma / Pierce County','奥林匹亚及瑟斯顿走廊':'Olympia / Thurston Corridor','基萨普及岛屿渡轮路线':'Kitsap / Islands Ferry Route',
  '凤凰城中心区':'Central Phoenix','斯科茨代尔及东北区':'Scottsdale / Northeast','格伦代尔及西北区':'Glendale / Northwest','西谷地区':'West Valley','坦佩、梅萨及东区':'Tempe / Mesa / East Valley','钱德勒、吉尔伯特及东南区':'Chandler / Gilbert / Southeast',
  '温哥华市':'Vancouver City','列治文及三角洲市':'Richmond / Delta','本拿比及新西敏':'Burnaby / New Westminster','北岸及海天走廊':'North Shore / Sea-to-Sky Corridor','三联市及枫树岭':'Tri-Cities / Maple Ridge','素里、兰里及菲沙河谷':'Surrey / Langley / Fraser Valley','温哥华岛及阳光海岸':'Vancouver Island / Sunshine Coast',
  '洛杉矶地区':'Los Angeles Area','橙县地区':'Orange County Area','拉斯维加斯地区':'Las Vegas Area','其他地区':'Other Area',
  'Google 已确认新增／待规划':'Google Verified Additions / Route Pending','北区／Google 已确认新增':'North / Google Verified Additions','亨德森／Google 已确认新增':'Henderson / Google Verified Additions','南湾／长滩／Google 已确认新增':'South Bay / Long Beach / Google Verified Additions','西区／Google 已确认新增':'Westside / Google Verified Additions','东湾／Google 已确认新增':'East Bay / Google Verified Additions','南湾／Google 已确认新增':'South Bay / Google Verified Additions','大温南区／Google 已确认新增':'South Metro Vancouver / Google Verified Additions'
};
const SALES_STATUS_ENGLISH = {'待拜访':'To Visit','拜访中':'In Progress','持续跟进':'Follow-up','已成交':'Closed Won','暂不跟进':'On Hold','待出发':'Not Started','前往中':'En Route','进行中':'In Progress','已完成':'Completed','已取消':'Canceled'};
const SALES_CUSTOMER_TYPE_ENGLISH = {'汽车贴膜门店':'Automotive Film Shop','汽车改色店':'Vehicle Wrap Shop','汽车美容店':'Auto Detailing Shop','建筑膜客户':'Architectural Film Customer','经销商':'Dealer','其他':'Other'};
function salesCityLabel(city) { return SALES_CITY_LABELS[city]?.[lang === 'en' ? 'en' : 'zh'] || String(city || ''); }
function salesRegionLabel(region) {
  const value = String(region || '').trim();
  if (lang !== 'en' || !value) return value;
  if (SALES_REGION_ENGLISH[value]) return SALES_REGION_ENGLISH[value];
  return value.replace(/^旧金山\s*·\s*建筑膜路线\s*/i, 'San Francisco · Architectural Film Route ').replace(/^西雅图\s*·\s*建筑膜路线\s*/i, 'Seattle · Architectural Film Route ').replace(/^凤凰城\s*·\s*建筑膜路线\s*/i, 'Phoenix · Architectural Film Route ').replace(/^温哥华\s*·\s*建筑膜路线\s*/i, 'Vancouver · Architectural Film Route ');
}
function salesStatusLabel(status) { const value = String(status || ''); return lang === 'en' ? (SALES_STATUS_ENGLISH[value] || value) : value; }
function salesRouteStopLabel(stop) { return lang === 'en' ? `Stop ${Number(stop)}` : `第 ${Number(stop)} 站`; }
function salesCustomerTypeLabel(type) { const value = String(type || ''); return lang === 'en' ? (SALES_CUSTOMER_TYPE_ENGLISH[value] || value) : value; }
function salesCustomerTypeValue(type) {
  const value = String(type || '');
  if (lang !== 'en') return value;
  return Object.entries(SALES_CUSTOMER_TYPE_ENGLISH).find(([, label]) => label === value)?.[0] || value;
}
function salesAccountCategory(account) {
  if (String(account?.customerSegment || '') === 'chinese-service' || account?.chineseServiceVerified === true) return 'chinese-service';
  if (account?.marketId === 'mexico-city') return account.customerSegment === 'wholesale' ? 'wholesale' : 'retail';
  const interests = Array.isArray(account?.interestedProducts) ? account.interestedProducts : [];
  const architectural = String(account?.customerType || '') === '建筑膜客户'
    || Boolean(String(account?.architecturalServices || '').trim())
    || interests.some(value => String(value || '').includes('建筑玻璃膜'));
  return architectural ? 'architectural' : 'automotive';
}
function salesCategoryLabel(category) {
  if (category === 'wholesale') return lang === 'en' ? 'Wholesale Film Suppliers' : '汽车膜批发商';
  if (category === 'retail') return lang === 'en' ? 'Retail & Installation' : '零售贴膜店';
  if (category === 'chinese-service') return lang === 'en' ? 'Chinese-Speaking Film Shops' : '中文服务贴膜店';
  if (category === 'architectural') return lang === 'en' ? 'Architectural Film' : '建筑膜';
  return lang === 'en' ? 'Automotive Film' : '汽车膜';
}
function salesSystemDataLabel(value) {
  const text = String(value || '');
  if (lang !== 'en') return text;
  if (text === '公开客户资料导入') return 'Public Prospect Import';
  return text.replace(/资料照片\s*(\d+)/g, 'Reference Photo $1');
}

function salesLocalizedHtml(html) {
  if (lang !== 'en') return html;
  const phrases = {
    '客户拜访':'Customer Visits','选择区域和客户，拍照定位，填写结果':'Choose an area and customer, take a location-tagged photo, and record the result',
    '选择城市':'Select City','各城市客资、方向和路线独立显示':'Customers, areas, and routes are organized separately by city',
    '选择客户类型':'Select Customer Type','汽车膜、建筑膜与中文服务门店分开显示':'Automotive, architectural, and Chinese-speaking film shops are shown separately',
    '汽车膜':'Automotive Film','建筑膜':'Architectural Film','中文服务贴膜店':'Chinese-Speaking Film Shops',
    '选择拜访区域':'Select Visit Area','点击客户即可拍照定位并开始拜访':'Select a customer to take a location-tagged photo and start the visit',
    '搜索客户、地址或联系人':'Search customer, address, or contact','这个城市还没有客户资料。':'No customers are available in this city yet.',
    '这个区域还没有客户。':'No customers are available in this area.','这个类型还没有客户资料。':'No customers are available in this category yet.','选择客户':'Select Customer','暂无资料照片':'No profile photo',
    '公共待认领客户':'Unassigned Shared Lead','拍照拜访':'Photo Check-in','库存与报价':'Inventory & Pricing',
    '填写后即可拜访':'Complete this form to start a visit','城市 / 区域':'City / Area','公司网站':'Company Website','保存客户':'Save Customer',
    '保存后回到区域客户列表，可直接拍照拜访。':'After saving, return to the area customer list and start a photo check-in.',
    '客户需求、主营业务或其他重要信息':'Customer needs, main business, or other important information',
    '业务员管理中心':'Field Sales Center','客户 · 计划 · 拜访 · 总结':'Customers · Plans · Visits · Reports',
    '标准业务流程':'Standard Sales Workflow','6 个连续步骤':'6 connected steps','建立客户资料':'Create customer profile',
    '记录门店、联系人与业务机会':'Store contacts and sales opportunities','安排拜访计划':'Schedule a visit',
    '选择客户、日期、顺序和时间':'Choose customer, date, sequence, and time','到店并记录证据':'Check in and capture evidence',
    '保存现场照片、时间和 GPS':'Save photos, time, and GPS','沟通与现场订单':'Discuss and create an order',
    '记录需求、样品、价格与收款':'Capture needs, samples, pricing, and payment','创建下一次跟进':'Schedule the next follow-up',
    '设置回访、收款或测试提醒':'Set visit, payment, or trial reminders','自动汇总工作日报':'Generate the daily report',
    '用正式业务记录形成当日总结':'Summarize the day from verified records','常用功能':'Quick Actions','点击进入独立页面':'Open a dedicated page',
    '新增客户':'Add Customer','录入新客户资料':'Create a customer profile','客户列表':'Customers','查看全部共享客户':'View all shared customers',
    '我的私有客户':'My Private Customers','我新增的客户':'My Added Customers','仅你和管理人员可见':'Visible only to you and managers','查看我的客户':'View My Customers',
    '我新增和已成交的客户':'Customers you added or closed','成交后自动退出公共客户池':'Closed customers automatically leave the shared lead pool',
    '返回区域客户':'Back to Area Customers','这里集中显示你自己建立并负责的全部客户':'All customers created and owned by you are shown here',
    '还没有自己新增的客户。':'You have not added any customers yet.','新增时间：':'Added: ',
    '谷歌已确认':'Google Verified','待谷歌核验':'Pending Google Verification','现场新增客户':'Add Customer On Site','仅归当前业务员，待谷歌核验':'Assigned only to you · Pending Google verification',
    '拍摄门店照片 *':'Take Storefront Photo *','请在客户门口直接拍摄，保存现场定位':'Take the photo at the storefront; the current location will be saved',
    '现场门店照片':'On-site Storefront Photo','保存时自动取得当前 GPS 位置。':'Current GPS location will be captured when you save.',
    '保存新增客户':'Save New Customer','保存后可立即拜访；核验通过后显示“谷歌已确认”。':'You can visit immediately after saving. The Google Verified badge appears after review.',
    '今日拜访':'Today\'s Visits','今天计划与进行中':'Today\'s plan and visits','计划拜访':'Plan Visits','选择客户并安排时间':'Choose customers and schedule time',
    '工作日报':'Daily Report','记录今天完成事项':'Record today\'s completed work','附近客户':'Nearby Customers','洛杉矶 / 拉斯维加斯':'Los Angeles / Las Vegas',
    '今日概览':'Today at a Glance','只显示数量':'Counts only','已经完成':'Completed','待跟进':'Follow-ups Due','等待拜访':'Awaiting Visit',
    '返回业务首页':'Back to Sales Home','查看资料':'View Profile','加入拜访计划':'Add to Visit Plan','已选择':'Selected',
    '安排拜访客户':'Customers to Visit','公司共享客户':'Shared Company Customers','所有业务员均可查看和拜访':'Visible to all authorized sales staff',
    '搜索名称、地址、电话或联系人':'Search name, address, phone, or contact','全部客户':'All Customers','距离⌄':'Distance⌄','＋ 新增':'＋ New','10 mi 内':'Within 10 mi','未拜访⌄':'Not Visited⌄',
    '还没有共享客户':'No shared customers yet','已经选择 ':'Selected ',' 位客户':' customers','下一步：安排顺序和时间':'Next: Schedule Route and Time',
    '客户基本资料':'Customer Details','也可以手动填写':'Manual entry is also available','客户或门店名称 *':'Customer or Store Name *','客户地址 *':'Customer Address *',
    '现场定位':'On-site Location','已到客户门口？获取当前位置':'At the customer location? Get GPS','联系电话':'Phone','电子邮箱':'Email','客户类型':'Customer Type',
    '客户来源':'Lead Source','客户备注':'Customer Notes','保存到客户列表':'Save Customer','安排顺序和时间':'Route and Schedule',
    '拜访路线':'Visit Route','计划日期':'Visit Date','开始时间':'Start Time','预计停留':'Estimated Duration','计划到店':'Planned Arrival',
    '确认并保存拜访计划':'Save Visit Plan','请先选择客户':'Select customers first','下一位客户':'Next Customer','准备出发':'Start Trip','已到店 · 拍照打卡':'Arrived · Photo Check-in',
    '继续拜访':'Continue Visit','今天还没有拜访计划，请先到“计划拜访”安排。':'No visits scheduled today. Use Plan Visits to create one.',
    '拜访执行':'Visit Workspace','已到店':'Arrived','到店打卡已完成':'Arrival verified','GPS 位置与客户地址匹配 · 门头照片已上传':'GPS matches the customer address · Storefront photo uploaded',
    '现场照片':'On-site Photos','门店、样品和陈列照片':'Store, samples, and displays','沟通记录':'Conversation Notes','录音转文字并由 AI 总结':'Transcribe audio and create an AI summary',
    '样品 / 放货':'Samples / Consignment','记录型号、数量和约定价格':'Record model, quantity, and agreed price','现场订单':'On-site Order','直接建立客户销售订单':'Create a customer sales order',
    '客户签收':'Customer Acceptance','英文签收单和手写签名':'English receipt and signature','下次跟进':'Next Follow-up','设置日期、原因和收款提醒':'Set date, reason, and payment reminder',
    '完成本次拜访':'Complete Visit','完成拜访':'Complete Visit','跟进方式':'Follow-up Method','任务类型':'Task Type','跟进时间':'Follow-up Time','跟进原因':'Reason',
    '保存跟进任务':'Save Follow-up','取消':'Cancel','创建现场订单':'Create Order','订单类型':'Order Type','出货仓库':'Fulfillment Warehouse','产品 SKU':'Product SKU',
    '成交单价':'Unit Price','本次已收':'Amount Paid','余款到期日':'Balance Due Date','付款方式':'Payment Method','可选可填':'Optional',
    '门头照片':'Storefront Photo','证明业务员已到达客户门店':'Verifies arrival at the customer location','继续拍照':'Take Photo',
    '照片时间和现场 GPS 位置已保存':'Photo time and on-site GPS saved','店内环境':'Store Interior','记录门店规模、施工区和陈列情况':'Document store size, installation bays, and displays',
    '拍摄店内':'Photograph Interior','产品 / 样品':'Products / Samples','记录展示样品及客户感兴趣的产品':'Document samples and products of interest','添加照片':'Add Photo','保存照片并返回拜访':'Save Photos and Return',
    '现场会议纪要':'On-site Meeting Notes','回顾会议':'Review Recording','继续记录':'Continue Recording','会议文字记录':'Meeting Transcript','自动转写':'Auto Transcription',
    '录音后自动生成会议文字记录':'A transcript will be generated after recording','AI 中文分析':'AI Analysis','可修改':'Editable','客户需求':'Customer Needs',
    '客户希望测试的产品和采购需求':'Products to test and purchasing needs','本次结果':'Outcome','本次沟通达成的结果':'Result of this conversation','价格反馈':'Pricing Feedback',
    '价格接受程度和反馈':'Pricing acceptance and feedback','客户异议':'Customer Concerns','客户关注和异议':'Questions and objections','后续行动计划':'Next action plan',
    '人工补充':'Additional Notes','补充会议中需要记录的重要信息……':'Add other important meeting notes…','确认并保存沟通记录':'Save Conversation Notes',
    '资料完成情况':'Visit Record Status','全部完成':'Complete','会议纪要':'Meeting Notes','收款提醒':'Payment Reminder','AI 拜访总结':'AI Visit Summary',
    'AI 总结可修改':'AI summary can be edited','完成拜访并前往下一家':'Complete Visit and Continue','本次拜访':'Current Visit','必拍':'Required','选填':'Optional',
    '保存订单后自动生成':'Generated after saving the order','确认签收并生成英文签收单':'Confirm Receipt and Generate English Form',
    '签名、签收时间、GPS 位置、产品和欠款信息将一并保存。':'Signature, receipt time, GPS, products, and balance due will be saved together.',
    '今日工作总结':'Today\'s Summary','家已完成':' completed','客户拜访':'Customer Visits','今日收款':'Payments Collected','新增跟进任务':'New Follow-ups',
    'AI 工作总结':'AI Work Summary','客户问题／需要公司协助':'Customer Issues / Company Support Needed','确认并提交今日工作日报':'Submit Daily Report',
    '所有数字来自当天正式业务记录，AI 只负责整理总结。':'All figures come from today\'s verified business records; AI only organizes the summary.',
    '当前位置周边客户':'Customers Near Current Location','GPS 已定位':'GPS Located','请先更新位置':'Update location first','更新位置':'Refresh Location','还没有客户':'No customers yet',
    '当前账号没有业务员管理权限。':'This account does not have Field Sales access.',
    '联系人：':'Contact: ','尚未填写联系人':'No contact entered','城市':'City','联系人':'Contact',
    '📷 拍照，AI 自动识别':'📷 Photograph and Auto-fill','识别店名、地址、电话和邮箱，并自动填入下方':'Recognize the store name, address, phone, and email and fill them below',
    '贴膜门店':'Film Shop','汽车改色店':'Vehicle Wrap Shop','汽车美容店':'Auto Detailing Shop','其他':'Other',
    'Google 搜集':'Google Research','Yelp 搜集':'Yelp Research','业务员发现':'Sales Discovery','客户介绍':'Customer Referral',
    '新增客户时不安排拜访时间，保存后再到“计划拜访”选择。':'Save the customer first, then schedule the visit from Plan Visits.',
    '定位已取得，请确认并填写完整门牌地址。':'Location captured. Please verify and enter the complete street address.',
    '分钟':'minutes','保存后将进入“今日拜访”，出发时重新使用地图更新实时路况。':'After saving, the route appears under Today’s Visits. Refresh the map when departing for current traffic.',
    '待出发':'Not Started','前往中':'En Route','拜访中':'In Progress','已完成':'Completed','已取消':'Canceled',
    '订单号':'Order Number','业务员 · 可选可填':'Sales Representative · Optional','订单类型 · 可选可填':'Order Type · Optional','出货仓库 · 可选可填':'Fulfillment Warehouse · Optional',
    '批发订单':'Wholesale Order','洛杉矶仓':'Los Angeles Warehouse','拉斯维加斯仓':'Las Vegas Warehouse','订单产品':'Order Products','＋ 选择或输入产品':'＋ Select or Enter Product',
    '产品型号':'Product Model','系统产品库':'Product Catalog','数量':'Quantity','折扣':'Discount','交付与付款':'Delivery and Payment','交付方式 · 可选可填':'Delivery Method · Optional',
    '现场交货':'On-site Delivery','仓库自提':'Warehouse Pickup','快递配送':'Carrier Shipping','交付日期':'Delivery Date','信用卡':'Credit Card','现金':'Cash','支票':'Check',
    '税务状态':'Tax Status','批发免税':'Wholesale Tax Exempt','应税':'Taxable','订单备注':'Order Notes','补充配送、价格或客户要求……':'Add delivery, pricing, or customer requirements…',
    '订单金额':'Order Amount','产品小计':'Product Subtotal','订单折扣':'Order Discount','销售税':'Sales Tax','订单总额':'Order Total','已收':'Paid','欠款':'Balance Due','产品':'Products','卷':'rolls',
    '创建订单并进入客户签收':'Create Order and Continue to Acceptance','创建后自动生成库存出库、收款记录和客户应收账款。':'Saving creates inventory, payment, and customer receivable records.',
    '到店拜访':'On-site Visit','电话跟进':'Phone Follow-up','邮件跟进':'Email Follow-up','样品测试回访':'Sample Trial Follow-up','收款跟进':'Payment Follow-up','报价跟进':'Quote Follow-up',
    '到店打卡':'Arrival Check-in','下一步':'Next Step','今日完成 ':'Completed ',' 家客户拜访，现场订单 ':' customer visits, on-site orders ','，收款 ':'; payments ','，已建立 ':'; created ',' 项后续跟进。':' follow-up tasks.',
    '新增客户':'Add Customer','客户问题／需要公司协助':'Customer Issues / Support Needed',
    '保存并完成拜访':'Save and Complete Visit','记录拜访':'Visit Notes','本次拜访记录':'Current Visit Record','一次填写并保存':'Complete once and save',
    '见到的人的情况与细节':'Person Met and Details','对方职务、决策权、关注点和现场情况':'Role, decision authority, interests, and on-site details',
    '当时谈了什么 *':'What Was Discussed *','客户需求、沟通情况和本次结果':'Customer needs, discussion, and outcome','下一步要做什么':'Next Action',
    '回访、报价、送样或收款安排':'Follow-up, quote, sample, or payment plan','成交 / 报价记录':'Sale / Quote Record','没有成交可以留空':'Leave blank if no sale was made',
    '产品型号或名称':'Product Model or Name','搜索或直接填写产品':'Search or enter a product','补充现场照片':'Additional On-site Photos',
    '保存后资料会立即同步到主系统。':'The record will sync to the main system immediately after saving.'
  };
  const translate = text => Object.entries(phrases)
    .sort((a,b)=>b[0].length-a[0].length)
    .reduce((out,[from,to])=>out.split(from).join(to), text);
  return String(html).split(/(<[^>]*>)/g).map(part => {
    if (!part.startsWith('<')) return translate(part);
    return part.replace(/\b(placeholder|aria-label)="([^"]*)"/g, (_, attr, value) => `${attr}="${translate(value)}"`);
  }).join('');
}

function salesPage(title, body, action = '') {
  return salesLocalizedHtml(`<section class="sales-page"><header class="sales-page-head"><button type="button" aria-label="返回业务首页" onclick="openSalesScreen('home')">‹</button><strong>${escapeHtml(title)}</strong>${action || '<span></span>'}</header>${body}</section>`);
}

const SALES_PRICE_TIER_LABEL_KEYS = {
  standard: 'wholesalePriceTier',
  'first-order': 'firstOrderPriceTier',
  bronze: 'bronzePriceTier',
  silver: 'silverPriceTier',
  gold: 'goldPriceTier',
  strategic: 'strategicPriceTier'
};

function canViewSalesInventoryPricing() {
  const permissions = user?.permissions || {};
  return Boolean(permissions.fieldSalesInventoryView || Object.values({
    standard: permissions.fieldSalesPriceWholesale,
    firstOrder: permissions.fieldSalesPriceFirstOrder,
    bronze: permissions.fieldSalesPriceBronze,
    silver: permissions.fieldSalesPriceSilver,
    gold: permissions.fieldSalesPriceGold,
    strategic: permissions.fieldSalesPriceStrategic
  }).some(Boolean));
}

function salesInventoryPricingCard(item) {
  const inventory = item.inventory;
  const prices = item.prices || {};
  const inventoryHtml = inventory ? `<section><b>${t('availableInventory')}</b><div class="sales-inventory-warehouses"><p><span>${t('lasVegasWarehouse')}</span><strong>${Number(inventory['las-vegas'] || 0).toLocaleString()} ${escapeHtml(item.unit || '')}</strong></p><p><span>${t('losAngelesWarehouse')}</span><strong>${Number(inventory['los-angeles'] || 0).toLocaleString()} ${escapeHtml(item.unit || '')}</strong></p></div></section>` : '';
  const priceRows = Object.entries(prices).map(([tierId, price]) => `<p><span>${t(SALES_PRICE_TIER_LABEL_KEYS[tierId] || tierId)}</span><strong>${Number.isFinite(Number(price)) && Number(price) > 0 ? Number(price).toLocaleString(undefined, { style:'currency', currency:'USD' }) : t('priceUnavailable')}</strong></p>`).join('');
  const pricesHtml = priceRows ? `<section><b>${t('authorizedPrices')}</b><div class="sales-authorized-prices">${priceRows}</div></section>` : '';
  return `<article class="sales-inventory-card"><header><div><small>SKU · ${escapeHtml(item.sku)}</small><h3>${escapeHtml(item.name || item.model || item.sku)}</h3></div></header><p>${[item.model, item.specification].filter(Boolean).map(escapeHtml).join(' · ')}</p>${inventoryHtml}${pricesHtml}</article>`;
}

function salesInventoryPricingHtml() {
  const results = salesInventoryPricingResults || [];
  const content = salesInventoryPricingLoading
    ? `<p class="sales-inventory-message">${t('searching')}</p>`
    : results.length
      ? results.map(salesInventoryPricingCard).join('')
      : `<p class="sales-inventory-message">${salesInventoryPricingQuery ? t('noInventoryPricingResults') : t('inventoryPricingHint')}</p>`;
  return salesPage(t('inventoryPricing'), `<form class="sales-inventory-search" onsubmit="searchSalesInventoryPricing(event)"><input id="salesInventoryPricingQuery" value="${escapeHtml(salesInventoryPricingQuery)}" placeholder="${t('inventoryPricingSearch')}" maxlength="120"><button type="submit" ${salesInventoryPricingLoading ? 'disabled' : ''}>${salesInventoryPricingLoading ? t('searching') : t('search')}</button></form><div class="sales-inventory-results">${content}</div>`);
}

async function searchSalesInventoryPricing(event) {
  event?.preventDefault();
  const query = String(document.getElementById('salesInventoryPricingQuery')?.value || '').trim();
  salesInventoryPricingQuery = query;
  salesInventoryPricingResults = [];
  if (!query) return render();
  salesInventoryPricingLoading = true;
  render();
  try {
    const result = await api(`/api/field-sales/inventory-pricing?q=${encodeURIComponent(query)}`);
    salesInventoryPricingResults = result.products || [];
  } catch (error) {
    alert(error.message || t('requestFailed'));
  } finally {
    salesInventoryPricingLoading = false;
    render();
  }
}

function salesHomeHtml() {
  const sales = state.fieldSales || {};
  const accounts = sales.accounts || [];
  const myPrivateAccounts = accounts
    .filter(account => account.active !== false
      && account.googleVerificationStatus !== 'rejected'
      && account.leadPool !== true
      && String(account.assignedUserId || '') === String(user?.id || ''))
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  const cityOrder = salesSelectedCountry === 'mexico' ? ['mexico-city'] : ['los-angeles', 'las-vegas', 'san-francisco', 'seattle', 'phoenix', 'vancouver'];
  const cityGroups = cityOrder.reduce((groups, city) => ({ ...groups, [city]:[] }), {});
  accounts.forEach(account => (cityGroups[salesAccountMarket(account)] ||= []).push(account));
  if (!salesSelectedCity || !cityOrder.includes(salesSelectedCity)) {
    const preferredCity = salesAccountMarket({ branchId:user?.defaultBranchId || '' });
    salesSelectedCity = cityGroups[preferredCity]?.length ? preferredCity : (cityOrder.find(city => cityGroups[city]?.length) || 'los-angeles');
  }
  const cityAccounts = cityGroups[salesSelectedCity] || [];
  const categoryGroups = { automotive:[], architectural:[], 'chinese-service':[], wholesale:[], retail:[] };
  cityAccounts.forEach(account => categoryGroups[salesAccountCategory(account)].push(account));
  const availableCategories = salesSelectedCity === 'mexico-city' ? ['wholesale','retail','chinese-service'] : salesSelectedCity === 'los-angeles' ? ['automotive','architectural','chinese-service'] : ['automotive','architectural'];
  if (!availableCategories.includes(salesSelectedCustomerCategory)) salesSelectedCustomerCategory = availableCategories[0];
  const categoryAccounts = categoryGroups[salesSelectedCustomerCategory] || [];
  const regionGroups = categoryAccounts.reduce((groups, account) => {
    const region = salesAccountRegion(account);
    (groups[region] ||= []).push(account);
    return groups;
  }, {});
  const preferredRegions = ['西区／圣莫尼卡', '南湾／长滩', '洛杉矶中心／东南区', '圣费尔南多谷／文图拉走廊', '圣克拉丽塔／羚羊谷', '圣盖博谷／内陆东区', '橙县', '公司周边／中南区', '西区／Summerlin', '北区／北拉斯维加斯', '中心／东区', '亨德森', '博尔德城', '外围50–100公里／Pahrump', '洛杉矶地区', '橙县地区', '拉斯维加斯地区', '其他地区'];
  const routeForRegion = region => [...(regionGroups[region] || [])].map(account => String(account.visitRoute || '')).filter(Boolean).sort((a, b) => a.localeCompare(b, undefined, { numeric:true }))[0] || '';
  const regions = Object.keys(regionGroups).sort((a, b) => {
    const routeA = routeForRegion(a);
    const routeB = routeForRegion(b);
    if (routeA || routeB) return routeA && routeB ? routeA.localeCompare(routeB, undefined, { numeric:true }) : routeA ? -1 : 1;
    const preferredA = preferredRegions.indexOf(a);
    const preferredB = preferredRegions.indexOf(b);
    return (preferredA < 0 ? 999 : preferredA) - (preferredB < 0 ? 999 : preferredB) || a.localeCompare(b);
  });
  if (!salesSelectedRegion || !regionGroups[salesSelectedRegion]) salesSelectedRegion = regions[0] || '';
  const visibleAccounts = [...(regionGroups[salesSelectedRegion] || [])]
    .filter(account => account.active !== false && account.googleVerificationStatus !== 'rejected')
    .sort((a, b) => String(a.visitBatch || '').localeCompare(String(b.visitBatch || ''), undefined, { numeric:true }) || Number(a.visitStop || 0) - Number(b.visitStop || 0));
  const secondary = [
    `<button onclick="openSalesScreen('ai-assistant')">✦ ${lang === 'en' ? 'AI Search & Calls' : 'AI查找与电话'}</button>`,
    `<button onclick="openSalesScreen('add')">＋ 新增客户</button>`,
    canViewSalesInventoryPricing() ? `<button onclick="openSalesScreen('inventory-pricing')">▦ 库存与报价</button>` : '',
    `<button onclick="openSalesScreen('report')">▤ 工作日报</button>`
  ].filter(Boolean).join('');
  const myCustomersPanel = `<section class="sales-my-customers-summary"><div><small>仅你和管理人员可见</small><b>我的私有客户</b><span>${myPrivateAccounts.length} ${lang === 'en' ? 'customers' : '位客户'} · 成交后自动退出公共客户池</span></div><div><button onclick="openSalesMyCustomers()">查看我的客户</button><button class="primary" onclick="openSalesScreen('add')">＋ 新增客户</button></div></section>`;
  if (salesCustomerView === 'mine') {
    return salesLocalizedHtml(`<div class="sales-design-home sales-simple-home">
      <section class="sales-design-hero"><small>QUaD FIELD SALES</small><h2>我的私有客户</h2><p>我新增和已成交的客户</p></section>
      <nav class="sales-my-customers-toolbar"><button onclick="openSalesAreaCustomers()">‹ 返回区域客户</button><button class="primary" onclick="openSalesScreen('add')">＋ 新增客户</button></nav>
      <section class="sales-simple-step sales-my-customers-list"><header><i>${myPrivateAccounts.length}</i><div><b>我的私有客户</b><span>仅你和管理人员可见</span></div></header><label class="sales-search">⌕<input placeholder="搜索客户、地址或联系人" oninput="filterSalesCards(this.value)"></label><div id="salesCustomerCards" class="sales-simple-customers">${myPrivateAccounts.map(account => salesSimpleCustomerCard(account, true)).join('') || '<p class="hint">还没有自己新增的客户。</p>'}</div></section>
    </div>`);
  }
  return salesLocalizedHtml(`<div class="sales-design-home sales-simple-home">
    <section class="sales-design-hero"><small>QUaD FIELD SALES</small><h2>客户拜访</h2><p>选择区域和客户，拍照定位，填写结果</p></section>
    <nav class="sales-simple-secondary sales-simple-secondary-top" aria-label="${lang === 'en' ? 'Quick actions' : '常用功能'}">${secondary}</nav>
    ${myCustomersPanel}
    <section class="sales-simple-step"><header><div><b>${lang === 'en' ? 'Country / market' : '国家／市场'}</b></div></header><div class="sales-city-grid"><button class="${salesSelectedCountry === 'existing' ? 'active' : ''}" onclick="selectSalesCountry('existing')">${lang === 'en' ? 'US / Canada' : '美国／加拿大'}</button><button class="${salesSelectedCountry === 'mexico' ? 'active' : ''}" onclick="selectSalesCountry('mexico')">${lang === 'en' ? 'Mexico' : '墨西哥'}</button></div></section>
    <section class="sales-simple-step"><header><i>1</i><div><b>选择城市</b><span>各城市客资、方向和路线独立显示</span></div></header><div class="sales-city-grid">${cityOrder.map(city => `<button class="${city === salesSelectedCity ? 'active' : ''}" onclick="selectSalesCity('${city}')"><b>${escapeHtml(salesCityLabel(city))}</b><span>${cityGroups[city]?.length || 0} ${lang === 'en' ? 'customers' : '位客户'}</span></button>`).join('')}</div></section>
    <section class="sales-simple-step"><header><i>2</i><div><b>选择客户类型</b><span>汽车膜、建筑膜与中文服务门店分开显示</span></div></header><div class="sales-category-grid">${availableCategories.map(category => `<button class="${category === salesSelectedCustomerCategory ? 'active' : ''}" onclick="selectSalesCustomerCategory('${category}')"><b>${escapeHtml(salesCategoryLabel(category))}</b><span>${categoryGroups[category].length} ${lang === 'en' ? 'customers' : '位客户'}</span></button>`).join('')}</div></section>
    <section class="sales-simple-step"><header><i>3</i><div><b>选择拜访区域</b><span>${lang === 'en' ? `Only show ${escapeHtml(salesCategoryLabel(salesSelectedCustomerCategory).toLowerCase())} customers in ${escapeHtml(salesCityLabel(salesSelectedCity))}` : `只显示${escapeHtml(salesCityLabel(salesSelectedCity))}的${escapeHtml(salesCategoryLabel(salesSelectedCustomerCategory))}客户`}</span></div></header><div class="sales-region-grid">${regions.map(region => `<button class="${region === salesSelectedRegion ? 'active' : ''}" onclick="selectSalesRegion('${region}')"><b>${escapeHtml(salesRegionLabel(region))}</b><span>${regionGroups[region].length} ${lang === 'en' ? 'customers' : '位客户'}</span></button>`).join('') || '<p class="hint">这个类型还没有客户资料。</p>'}</div></section>
    <section class="sales-simple-step"><header><i>4</i><div><b>${escapeHtml(salesSelectedRegion ? salesRegionLabel(salesSelectedRegion) : (lang === 'en' ? 'Select Customer' : '选择客户'))}</b><span>点击客户即可拍照定位并开始拜访</span></div></header><label class="sales-search">⌕<input placeholder="搜索客户、地址或联系人" oninput="filterSalesCards(this.value)"></label><div id="salesCustomerCards" class="sales-simple-customers">${visibleAccounts.map(salesSimpleCustomerCard).join('') || '<p class="hint">这个区域还没有客户。</p>'}</div></section>
  </div>`);
}

function salesAccountMarket(account) {
  const marketId = String(account.marketId || '').toLowerCase();
  if (['los-angeles', 'las-vegas', 'san-francisco', 'seattle', 'phoenix', 'vancouver','mexico-city'].includes(marketId)) return marketId;
  const branchId = String(account.branchId || '').toLowerCase();
  const value = `${account.city || ''} ${account.address || ''}`.toLowerCase();
  if (branchId.includes('vegas') || /las vegas|henderson|north las vegas|nevada|\bnv\b/.test(value)) return 'las-vegas';
  if (branchId.includes('san-francisco') || /san francisco|oakland|san jose|bay area|\bsf\b/.test(value)) return 'san-francisco';
  if (/seattle|bellevue|tacoma|washington|\bwa\b/.test(value)) return 'seattle';
  if (/phoenix|scottsdale|tempe|mesa|arizona|\baz\b/.test(value)) return 'phoenix';
  if (/vancouver|burnaby|surrey|richmond, bc|british columbia|\bbc\b|canada/.test(value)) return 'vancouver';
  return 'los-angeles';
}

function salesAccountRegion(account) {
  if (String(account.visitRegion || '').trim()) return String(account.visitRegion).trim();
  const value = `${account.city || ''} ${account.address || ''}`.toLowerCase();
  if (/las vegas|henderson|north las vegas|nevada|\bnv\b/.test(value)) return '拉斯维加斯地区';
  if (/santa ana|anaheim|orange,|orange county|irvine|costa mesa|fullerton|yorba linda|buena park|garden grove/.test(value)) return '橙县地区';
  if (/los angeles|santa monica|glendale|pasadena|burbank|torrance|inglewood|long beach|hollywood|california|\bca\b/.test(value)) return '洛杉矶地区';
  return '其他地区';
}

function selectSalesRegion(region) {
  salesCustomerView = 'browse';
  salesSelectedRegion = region;
  render();
}

function selectSalesCustomerCategory(category) {
  salesCustomerView = 'browse';
  salesSelectedCustomerCategory = ['automotive', 'architectural', 'chinese-service','wholesale','retail'].includes(category) ? category : 'automotive';
  salesSelectedRegion = '';
  render();
}

function selectSalesCity(city) {
  salesCustomerView = 'browse';
  salesSelectedCity = city;
  salesSelectedCustomerCategory = 'automotive';
  salesSelectedRegion = '';
  render();
}

function selectSalesCountry(country) {
  salesSelectedCountry = country === 'mexico' ? 'mexico' : 'existing';
  selectSalesCity(salesSelectedCountry === 'mexico' ? 'mexico-city' : 'los-angeles');
}

function openSalesMyCustomers() {
  salesCustomerView = 'mine';
  render();
  requestAnimationFrame(() => window.scrollTo({ top:0, behavior:'smooth' }));
}

function openSalesAreaCustomers() {
  salesCustomerView = 'browse';
  render();
  requestAnimationFrame(() => window.scrollTo({ top:0, behavior:'smooth' }));
}

function salesSimpleCustomerCard(account, showCreatedAt = false) {
  const contact = [account.contactName, account.phone].filter(Boolean).map(escapeHtml).join(' · ');
  const photo = (account.referencePhotoUrls || [])[0];
  const route = [account.visitBatch, account.visitStop ? salesRouteStopLabel(account.visitStop) : ''].filter(Boolean).join(' · ');
  const verificationStatus = String(account.googleVerificationStatus || 'pending');
  const verification = verificationStatus === 'confirmed'
    ? `<em class="sales-google-status confirmed">✓ ${lang === 'en' ? 'Google Verified' : '谷歌已确认'}</em>`
    : verificationStatus === 'needs_review'
      ? `<em class="sales-google-status unconfirmed">? ${lang === 'en' ? 'Unverified' : '未确认'}</em>`
      : verificationStatus === 'rejected'
        ? `<em class="sales-google-status rejected">✕ ${lang === 'en' ? 'Invalid customer' : '无效客户'}</em>`
        : `<em class="sales-google-status pending">⌛ ${lang === 'en' ? 'Pending review' : '待确认'}</em>`;
  const accountVisits = (state.fieldSales?.visits || []).filter(item => item.accountId === account.id);
  const activeVisit = accountVisits.find(item => item.status === '进行中');
  const completedVisit = accountVisits.find(item => item.status === '已完成');
  const visitStatus = activeVisit
    ? `<em class="sales-visit-status active">● ${lang === 'en' ? 'In progress' : '拜访中'}</em>`
    : completedVisit
      ? `<em class="sales-visit-status visited">✓ ${lang === 'en' ? 'Visited' : '已拜访'}</em>`
      : `<em class="sales-visit-status not-visited">○ ${lang === 'en' ? 'Not visited' : '未拜访'}</em>`;
  const nextVisitTime = account.nextVisitAt ? new Date(account.nextVisitAt) : null;
  const nextVisit = nextVisitTime && Number.isFinite(nextVisitTime.getTime()) && nextVisitTime.getTime() > Date.now()
    ? `<em class="sales-visit-status scheduled">◷ ${lang === 'en' ? 'Next' : '已预约'} ${escapeHtml(formatMobileDateTime(account.nextVisitAt))}</em>`
    : '';
  const intent = ['高意向','普通','低意向'].includes(account.intentLevel) ? account.intentLevel : '普通';
  const intentLabel = value => lang === 'en' ? ({'高意向':'High intent','普通':'Medium intent','低意向':'Low intent'}[value]) : value;
  const createdAt = showCreatedAt && account.createdAt ? `<small class="sales-created-at">${lang === 'en' ? 'Added: ' : '新增时间：'}${escapeHtml(formatMobileDateTime(account.createdAt))}</small>` : '';
  return `<article class="sales-simple-customer"><div class="sales-simple-customer-photo-column">${photo ? `<div class="sales-simple-customer-photo"><img src="${escapeHtml(photo)}" alt="${escapeHtml(account.businessName)}"></div>` : `<div class="sales-simple-customer-photo empty">${lang === 'en' ? 'No reference photo' : '暂无资料照片'}</div>`}<div class="sales-card-statuses">${verification}${visitStatus}${nextVisit}</div></div><div class="sales-simple-customer-main"><b>${escapeHtml(account.businessName)}</b><p>${escapeHtml(account.address || '')}</p>${contact ? `<small>${contact}</small>` : ''}${route ? `<small>${escapeHtml(route)}</small>` : ''}${createdAt}${account.leadPool ? `<em>${lang === 'en' ? 'Shared lead' : '公共待认领客户'}</em>` : ''}</div><div class="sales-simple-customer-actions"><button class="primary-inline" onclick="openSalesReviewDialog('${account.id}')">${lang === 'en' ? 'Profile & Visit' : '资料与拜访'}</button><select class="sales-intent-quick ${intent === '高意向' ? 'high' : intent === '低意向' ? 'low' : ''}" aria-label="${lang === 'en' ? 'Customer intent' : '客户意向'}" onchange="saveSalesCustomerIntent(this,'${account.id}')">${['高意向','普通','低意向'].map(value => `<option value="${value}" ${intent === value ? 'selected' : ''}>${intentLabel(value)}</option>`).join('')}</select></div></article>`;
}

async function saveSalesCustomerIntent(select, accountId) {
  const previous = (state.fieldSales?.accounts || []).find(item => item.id === accountId)?.intentLevel || '普通';
  try {
    select.disabled = true;
    state = await api(`/api/field-sales/accounts/${accountId}`, { method:'PUT', body:JSON.stringify({ intentLevel:select.value }) });
    user = state.user;
    render();
  } catch (error) {
    select.value = previous;
    select.disabled = false;
    alert(error.message || (lang === 'en' ? 'Could not update customer intent.' : '客户意向更新失败。'));
  }
}

function salesCustomerMiniCard(account, selectMode = false) {
  const selected = salesSelectedAccountIds.includes(account.id);
  const distance = salesDistanceMiles(account);
  const type = account.customerType ? salesCustomerTypeLabel(account.customerType) : (account.stage ? salesStatusLabel(account.stage) : (lang === 'en' ? 'Customer' : '客户'));
  const contact = account.contactName ? `${lang === 'en' ? 'Contact: ' : '联系人：'}${escapeHtml(account.contactName)}` : (lang === 'en' ? 'No contact entered' : '尚未填写联系人');
  return `<article class="sales-customer-mini ${selected ? 'selected' : ''}"><div class="sales-customer-icon">🏪</div><div><b>${escapeHtml(account.businessName)}</b><p>${escapeHtml(account.address || '')}</p><small>${escapeHtml(type)} · ${contact}${distance !== null ? ` · ${distance.toFixed(1)} mi` : ''}</small></div><div class="sales-card-actions"><button onclick="openSalesReviewDialog('${account.id}')">查看资料</button><button class="primary-inline" onclick="${selectMode ? `toggleSalesPlanAccount('${account.id}')` : `quickPlanSalesAccount('${account.id}')`}">${selectMode ? (selected ? (lang === 'en' ? 'Selected' : '已选择') : (lang === 'en' ? 'Select' : '选择')) : '加入拜访计划'}</button></div></article>`;
}

function salesCustomersHtml(selectMode = false) {
  const accounts = state.fieldSales?.accounts || [];
  const title = selectMode ? '计划拜访' : '客户列表';
  const body = `<section class="sales-share-banner"><b>${selectMode ? '安排拜访客户' : '公司共享客户'}</b><span>${selectMode ? (salesPlanDate || salesLocalDate(1)) : '所有业务员均可查看和拜访'}</span></section><label class="sales-search">⌕<input placeholder="搜索名称、地址、电话或联系人" oninput="filterSalesCards(this.value)"></label><div class="sales-filter-row"><button>全部客户</button><button>城市⌄</button><button>距离⌄</button></div><div id="salesCustomerCards" class="sales-customer-list">${accounts.map(item => salesCustomerMiniCard(item,selectMode)).join('') || '<p class="hint">还没有共享客户</p>'}</div>${selectMode ? `<div class="sales-sticky-action"><span>已经选择 <b>${salesSelectedAccountIds.length}</b> 位客户</span><button onclick="openSalesScreen('schedule')">下一步：安排顺序和时间</button></div>` : ''}`;
  return salesPage(title, body, selectMode ? '' : '<button class="sales-head-add" onclick="openSalesScreen(\'add\')">＋ 新增</button>');
}

function filterSalesCards(value) {
  const query = String(value || '').trim().toLowerCase();
  document.querySelectorAll('#salesCustomerCards .sales-customer-mini, #salesCustomerCards .sales-simple-customer').forEach(card => { card.hidden = query && !card.textContent.toLowerCase().includes(query); });
}

function toggleSalesPlanAccount(id) {
  salesSelectedAccountIds = salesSelectedAccountIds.includes(id) ? salesSelectedAccountIds.filter(x => x !== id) : [...salesSelectedAccountIds,id];
  render();
}

function quickPlanSalesAccount(id) { salesSelectedAccountIds = [id]; salesPlanDate = salesLocalDate(1); openSalesScreen('schedule'); }

function salesAddCustomerHtml() {
  salesNewCustomerPhotoFile = null;
  return salesPage('新增客户', `<section class="sales-form-card"><div class="sales-section-title"><b>现场新增客户</b><span>仅归当前业务员，待谷歌核验</span></div><label class="sales-new-customer-camera">📷<span><b>拍摄门店照片 *</b><small>请在客户门口直接拍摄，保存现场定位</small></span><input id="salesNewCustomerPhoto" type="file" accept="image/*" capture="environment" onchange="prepareSalesNewCustomerPhoto(this)"></label><img id="salesNewCustomerPreview" class="sales-new-customer-preview" alt="现场门店照片" hidden><p id="salesNewCustomerLocation" class="sales-page-note">保存时自动取得当前 GPS 位置。</p><label>客户或门店名称 *<input id="salesBusinessName"></label><label>客户地址 *<textarea id="salesAddress"></textarea></label><div class="sales-two"><label>城市 / 区域<input id="salesCity" placeholder="Los Angeles"></label><label>联系电话<input id="salesPhone" type="tel"></label></div><div class="sales-two"><label>联系人<input id="salesContact"></label><label>电子邮箱<input id="salesEmail" type="email"></label></div><label>公司网站<input id="salesWebsite" type="url" placeholder="https://"></label><label>客户备注<textarea id="salesNote" placeholder="客户需求、主营业务或其他重要信息"></textarea></label></section><button class="sales-page-primary" onclick="createSalesAccountFromPage(this)">保存新增客户</button><p class="sales-page-note">保存后可立即拜访；核验通过后显示“谷歌已确认”。</p>`);
}

function prepareSalesNewCustomerPhoto(input) {
  salesNewCustomerPhotoFile = input?.files?.[0] || null;
  const preview = document.getElementById('salesNewCustomerPreview');
  if (!preview || !salesNewCustomerPhotoFile) return;
  preview.src = URL.createObjectURL(salesNewCustomerPhotoFile);
  preview.hidden = false;
}

async function fillSalesCurrentLocation() {
  try { const p=await getPosition(); salesNearbyOrigin={lat:p.coords.latitude,lng:p.coords.longitude}; alert(lang === 'en' ? 'Location captured. Please confirm and enter the complete street address.' : '定位已取得，请确认并填写完整门牌地址。'); } catch(e) { alert(e.message || t('locationFailed')); }
}

async function createSalesAccountFromPage(button) {
  if (!salesNewCustomerPhotoFile) return alert(lang === 'en' ? 'Take a storefront photo first.' : '请先在现场拍摄门店照片。');
  try {
    button.disabled = true;
    button.textContent = lang === 'en' ? 'Locating…' : '正在定位…';
    const position = await getPosition();
    document.getElementById('salesNewCustomerLocation').textContent = lang === 'en' ? 'Location captured. Uploading photo…' : '现场定位已取得，正在上传照片……';
    button.textContent = lang === 'en' ? 'Uploading…' : '正在上传…';
    const uploaded = await uploadSalesPhoto(salesNewCustomerPhotoFile);
    state = await api('/api/field-sales/accounts',{method:'POST',body:JSON.stringify({businessName:document.getElementById('salesBusinessName').value,address:document.getElementById('salesAddress').value,city:document.getElementById('salesCity').value,phone:document.getElementById('salesPhone').value,email:document.getElementById('salesEmail').value,website:document.getElementById('salesWebsite').value,contactName:document.getElementById('salesContact').value,note:document.getElementById('salesNote').value,lat:position.coords.latitude,lng:position.coords.longitude,accuracy:position.coords.accuracy,storefrontPhotoUrl:uploaded.url,capturedAt:new Date().toISOString(),source:'业务员现场新增',onsiteCapture:true})});
    user=state.user; salesNewCustomerPhotoFile=null; salesScreen='home'; render(); alert(lang === 'en' ? 'Customer saved and queued for Google verification.' : '客户已保存，已进入谷歌核验队列，可以立即开始拜访。');
  } catch(e){ alert(e.message); button.disabled=false; button.textContent=lang === 'en' ? 'Save Customer' : '保存新增客户'; }
}

function salesScheduleHtml() {
  const accounts=(state.fieldSales?.accounts || []).filter(item=>salesSelectedAccountIds.includes(item.id));
  if(!salesPlanDate) salesPlanDate=salesLocalDate(1);
  return salesPage('安排顺序和时间', `<section class="sales-route-hero"><small>拜访路线</small><h3>${escapeHtml(salesPlanDate)}</h3><b>${accounts.length} 位客户</b></section><section class="sales-form-card"><label>计划日期<input id="salesPlanDate" type="date" value="${escapeHtml(salesPlanDate)}" onchange="salesPlanDate=this.value"></label><div class="sales-two"><label>开始时间<input id="salesPlanStart" type="time" value="09:30"></label><label>预计停留<input id="salesPlanStay" type="number" value="45" min="15"> 分钟</label></div></section><div class="sales-route-list">${accounts.map((item,index)=>`<article><i>${index+1}</i><div><b>${escapeHtml(item.businessName)}</b><p>${escapeHtml(item.address)}</p><small>计划到店 ${String(9+Math.floor((30+index*65)/60)).padStart(2,'0')}:${String((30+index*65)%60).padStart(2,'0')}</small></div><span>≡</span></article>`).join('') || '<p class="hint">请先选择客户</p>'}</div><button class="sales-page-primary" onclick="saveSalesVisitPlan(this)">确认并保存拜访计划</button><p class="sales-page-note">保存后将进入“今日拜访”，出发时重新使用地图更新实时路况。</p>`);
}

async function saveSalesVisitPlan(button){ if(!salesSelectedAccountIds.length)return alert(lang==='en'?'Select customers first':'请先选择客户'); const [h,m]=(document.getElementById('salesPlanStart').value||'09:30').split(':').map(Number); try{button.disabled=true;state=await api('/api/field-sales/visit-plans',{method:'POST',body:JSON.stringify({accountIds:salesSelectedAccountIds,date:document.getElementById('salesPlanDate').value,startMinutes:h*60+m,stayMinutes:Number(document.getElementById('salesPlanStay').value||45)})});user=state.user;salesSelectedAccountIds=[];salesScreen='today';render();}catch(e){alert(e.message);button.disabled=false;}}

function salesPlanAction(plan){if(plan.status==='前往中')return `openSalesStartDialog('${plan.accountId}')`;if(plan.status==='拜访中')return `openSalesExecution('${plan.accountId}')`;return `openSalesDepartureDialog('${plan.accountId}')`;}
function salesActiveTripCard(trip, conflict = false) {
  return `<section class="sales-trip-active ${conflict ? 'conflict' : ''}"><div><small>${t('activeTrip')}</small><strong>${escapeHtml(trip.businessName || '')}</strong><p>📍 ${escapeHtml(trip.destination?.address || '')}</p></div><div class="sales-trip-details"><span>${t('tripStartedAt')}<b>${escapeHtml(formatMobileDateTime(trip.departedAt) || '—')}</b></span><span>${t('tripStatus')}<b>${t('enRouteStatus')}</b></span></div><div class="sales-trip-actions"><button onclick="openSalesStartDialog('${trip.accountId}')">${lang === 'en' ? 'Arrived · Check In' : '已到店 · 拍照打卡'}</button><button class="danger-outline" onclick="openCancelSalesTripDialog('${trip.id}')">${conflict ? t('abandonOldTrip') : t('cancelOldTrip')}</button></div></section>`;
}

function salesTodayHtml(){
  const today=salesLocalDate();
  const plans=(state.fieldSales?.visitPlans||[]).filter(item=>item.date===today&&item.userId===user?.id);
  const activeTrip=(state.fieldSales?.trips||[]).find(item=>item.status==='前往中'&&item.userId===user?.id);
  const completed=plans.filter(p=>p.status==='已完成').length;
  const next=plans.find(p=>p.status!=='已完成');
  return salesPage('今日拜访', `<section class="sales-today-stats"><p><b>${plans.length}</b><span>计划拜访</span></p><p><b>${completed}</b><span>已经完成</span></p><p><b>${Math.max(0,plans.length-completed)}</b><span>等待拜访</span></p></section>${activeTrip?salesActiveTripCard(activeTrip):''}${next?`<section class="sales-next-card"><small>下一位客户</small><h3>${escapeHtml(next.businessName)}</h3><p>${escapeHtml(next.address)}</p><div><button onclick="openSalesReviewDialog('${next.accountId}')">查看资料</button><button onclick="${salesPlanAction(next)}">${next.status==='前往中'?'已到店 · 拍照打卡':next.status==='拜访中'?'继续拜访':'准备出发'}</button></div></section>`:''}<div class="sales-timeline">${plans.map(p=>`<article onclick="${p.status==='拜访中'?`openSalesExecution('${p.accountId}')`:''}"><time>${new Date(p.plannedAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</time><div><b>${escapeHtml(p.businessName)}</b><p>${escapeHtml(p.address)}</p></div><span>${escapeHtml(p.status||'待出发')}</span></article>`).join('')||'<p class="hint">今天还没有拜访计划，请先到“计划拜访”安排。</p>'}</div>`);
}

function openSalesExecution(accountId){salesActiveAccountId=accountId;salesScreen='execution';render();}
function openSalesVisitScreen(screen){salesScreen=screen;window.scrollTo({top:0});render();if(screen==='signature')requestAnimationFrame(setupSalesSignaturePad);}
function salesActiveContext(){const sales=state.fieldSales||{};const account=(sales.accounts||[]).find(x=>x.id===salesActiveAccountId);const visit=(sales.visits||[]).find(x=>x.accountId===salesActiveAccountId&&x.userId===user?.id&&x.status==='进行中');const trip=(sales.trips||[]).find(x=>x.accountId===salesActiveAccountId&&x.userId===user?.id);return{sales,account,visit,trip};}
function salesConfirmedProductOptions(){return (state.fieldSales?.products||[]).map(item=>`<option value="${escapeHtml(item.sku)}">${escapeHtml(item.name||item.sku)}</option>`).join('');}
function salesConsignmentPageHtml(account,visit,head){return salesPage('样品 / 放货',`${head}<div class="sales-choice-tabs"><button>免费样品</button><button class="active">试用放货</button></div><div class="sales-linked-data"><b>⛓ 关联正式产品、库存和客户应收</b><span>每项产品和金额都会独立保存为系统数据</span></div><section class="sales-tool-card"><h3>产品明细 <button type="button" onclick="addSalesTrialRow()">＋ 添加产品</button></h3>${salesProductDatalist()}<div id="salesTrialRows">${salesTrialRowHtml({productSku:'QD15-BLK-15218',quantity:2,singlePrice:350})}${salesTrialRowHtml({productSku:'QD35-SAMPLE',quantity:5,singlePrice:0})}</div></section><section class="sales-tool-card"><h3>试用与收款约定</h3><div class="sales-two"><label>出货仓库<input id="salesConsignWarehouse" value="洛杉矶业务车库存"></label><label>收款状态<select id="salesConsignStatus"><option>部分收款</option><option>未收款</option><option>已付清</option></select></label></div><div class="sales-two"><label>试用截止日期<input id="salesTrialFollowUp" type="date" value="${salesLocalDate(7)}"></label><label>预计收款日期<input id="salesPaymentDueAt" type="date" value="${salesLocalDate(8)}"></label></div><div class="sales-two"><label>本次已收金额<input id="salesAmountPaid" type="number" value="100"></label><label>付款方式<input id="salesConsignPayment" value="现金"></label></div><label>补充备注<textarea id="salesConsignNote" placeholder="记录特殊价格、退换条件或其他约定……"></textarea></label></section><section class="sales-tool-card"><h3>放货凭证</h3><label class="sales-proof-upload">📷<span><b>拍摄货物留店照片</b><small>照片保存时间、GPS 位置和产品信息</small></span><input id="salesEvidencePhotos" type="file" accept="image/*" capture="environment" multiple></label></section><div class="sales-money-summary"><p><span>货品总额</span><b>$700</b></p><p><span>本次已收</span><b>$100</b></p><p><span>客户欠款</span><b>$600</b></p></div><p class="sales-page-note">保存后自动生成库存出库、客户欠款和预计收款任务。</p><button class="sales-page-primary" onclick="openSalesVisitScreen('signature')">保存并进入客户签收</button>`);}
function salesOrderPageHtml(account,visit,head){const products=state.fieldSales?.products||[];const p1=products[0]||{sku:'QD15-BLK-15218',name:'QD15 陶瓷隔热膜'};return salesPage('现场订单',`${head}<section class="sales-order-data"><label>订单号<input readonly placeholder="保存后自动生成"></label><label>业务员 · 可选可填<input value="${escapeHtml(user?.name||'')}"></label><label>订单类型<select id="salesOrderType"><option value="批发订单">批发订单</option></select></label><label>出货仓库<select id="salesOrderWarehouse"><option value="洛杉矶仓">洛杉矶仓</option><option value="拉斯维加斯仓">拉斯维加斯仓</option></select></label></section><section class="sales-tool-card"><h3>订单产品 <button type="button">＋ 选择或输入产品</button></h3>${salesProductDatalist()}<article class="sales-order-product"><label>产品型号<input id="salesOrderSku" list="salesProductModels" value="${escapeHtml(p1.sku||'')}"></label><small>${escapeHtml(p1.name||p1.sku||'')} · 系统产品库</small><div class="sales-order-values"><label>数量<input id="salesOrderQty" type="number" value="6"></label><label>成交单价<input id="salesOrderPrice" type="number" value="340"></label><label>折扣<input id="salesOrderDiscount" type="number" value="60"></label></div></article></section><section class="sales-tool-card"><h3>交付与付款</h3><div class="sales-two"><label>交付方式<select id="salesDeliveryMethod"><option value="现场交货">现场交货</option><option value="仓库自提">仓库自提</option><option value="快递配送">快递配送</option></select></label><label>交付日期<input type="date" value="${salesLocalDate()}"></label></div><div class="sales-two"><label>本次已收<input id="salesOrderPaid" type="number" value="1000"></label><label>付款方式<select id="salesOrderPayment"><option value="信用卡">信用卡</option><option value="现金">现金</option><option value="支票">支票</option></select></label></div><div class="sales-two"><label>余款到期日<input id="salesOrderDue" type="date" value="${salesLocalDate(8)}"></label><label>税务状态<select id="salesOrderTax"><option value="批发免税">批发免税</option><option value="应税">应税</option></select></label></div><label>订单备注<textarea id="salesOrderNote" placeholder="补充配送、价格或客户要求……"></textarea></label></section><section class="sales-tool-card"><h3>订单金额</h3><div class="sales-order-total"><p>产品小计 <b>$2,040.00</b></p><p>订单折扣 <b>− $60.00</b></p><p>销售税 <b>$0.00</b></p><p>订单总额 <b>$1,980.00</b></p></div><div class="sales-receipt-totals"><p>已收<b>$1,000</b></p><p>欠款<b>$980</b></p><p>产品<b>6 卷</b></p></div></section><button class="sales-page-primary" onclick="saveSalesFieldOrder(this,'${account.id}','${visit?.id||''}')">创建订单并进入客户签收</button><p class="sales-page-note">创建后自动生成库存出库、收款记录和客户应收账款。</p>`);}
function salesExecutionHtml(){
  const {account,visit}=salesActiveContext();
  if(!account||!visit)return salesHomeHtml();
  return salesPage('记录拜访', `<section class="sales-tool-customer"><h2>${escapeHtml(account.businessName)}</h2><span>${escapeHtml(account.address || '')}</span></section><section class="sales-check-ok">✓ 门头照片、时间和现场定位已保存</section><section class="sales-form-card sales-simple-visit-form"><div class="sales-section-title"><b>本次拜访记录</b><span>一次填写并保存</span></div><div class="sales-two"><label>见到什么人<input id="salesSimpleContact" value="${escapeHtml(visit.contactMet || account.contactName || '')}" placeholder="姓名和职务"></label><label>联系电话<input value="${escapeHtml(account.phone || '')}" readonly></label></div><label class="sales-main-note">见到的人的情况与细节<textarea id="salesSimpleContactDetails" placeholder="对方职务、决策权、关注点和现场情况">${escapeHtml(visit.contactMetDetails || '')}</textarea></label><label class="sales-main-note">当时谈了什么 *<textarea id="salesSimpleReport" placeholder="客户需求、沟通情况和本次结果"></textarea></label><label class="sales-main-note">下一步要做什么<textarea id="salesSimpleNextAction" placeholder="回访、报价、送样或收款安排"></textarea></label><div class="sales-section-title"><b>成交 / 报价记录</b><span>没有成交可以留空</span></div>${salesProductDatalist()}<label>产品型号或名称<input id="salesSimpleProduct" list="salesProductModels" placeholder="搜索或直接填写产品"></label><div class="sales-two"><label>数量<input id="salesSimpleQuantity" type="number" min="0" step="1" value="0"></label><label>成交单价<input id="salesSimplePrice" type="number" min="0" step="0.01" value="0"></label></div><label>补充现场照片<input id="salesSimplePhotos" type="file" accept="image/*" capture="environment" multiple></label></section><button class="sales-page-primary" onclick="completeSimpleSalesVisit(this,'${visit.id}')">保存并完成拜访</button><p class="sales-page-note">保存后资料会立即同步到主系统，并自动生成中英文对照。</p>`);
}

async function completeSimpleSalesVisit(button, visitId) {
  const reportText = String(document.getElementById('salesSimpleReport')?.value || '').trim();
  if (!reportText) return alert(lang === 'en' ? 'Enter the visit notes first.' : '请填写当时谈了什么和本次结果。');
  try {
    button.disabled = true;
    button.textContent = lang === 'en' ? 'Saving…' : '正在保存…';
    const evidencePhotoUrls = [];
    for (const file of [...(document.getElementById('salesSimplePhotos')?.files || [])].slice(0, 12)) {
      evidencePhotoUrls.push((await uploadSalesPhoto(file)).url);
    }
    const product = String(document.getElementById('salesSimpleProduct')?.value || '').trim();
    const quantity = Math.max(0, Number(document.getElementById('salesSimpleQuantity')?.value || 0));
    const unitPrice = Math.max(0, Number(document.getElementById('salesSimplePrice')?.value || 0));
    state = await api(`/api/field-sales/visits/${visitId}/complete`, { method:'PUT', body:JSON.stringify({
      reportText,
      nextAction:document.getElementById('salesSimpleNextAction')?.value || '',
      contactMet:document.getElementById('salesSimpleContact')?.value || '',
      contactMetDetails:document.getElementById('salesSimpleContactDetails')?.value || '',
      outcome:product && quantity > 0 ? '已成交' : '继续跟进',
      evidencePhotoUrls,
      soldItems:product && quantity > 0 ? [{ product, quantity, unitPrice }] : []
    }) });
    user = state.user;
    const savedVisit = (state.fieldSales?.visits || []).find(item => item.id === visitId);
    if (savedVisit && savedVisit.aiStatus === '待分析') {
      button.textContent = lang === 'en' ? 'Translating…' : '正在生成中英文对照…';
      try {
        state = await api(`/api/field-sales/visits/${visitId}/analyze`, { method:'POST', body:JSON.stringify({}) });
        user = state.user;
      } catch (analysisError) {
        console.warn('Field-sales bilingual analysis failed after save', analysisError);
      }
    }
    salesActiveAccountId = '';
    salesScreen = 'home';
    render();
    alert(lang === 'en' ? 'Visit saved successfully.' : '拜访资料已保存并同步到主系统。');
  } catch (error) {
    alert(error.message || (lang === 'en' ? 'Save failed.' : '保存失败。'));
    button.disabled = false;
    button.textContent = lang === 'en' ? 'Save and finish' : '保存并完成拜访';
  }
}

function salesVisitToolHtml(screen){const {account,visit}=salesActiveContext();if(!account)return salesTodayHtml();const head=`<section class="sales-tool-customer"><h2>${escapeHtml(account.businessName)}</h2><span>本次拜访 · ${visit?.startedAt?new Date(visit.startedAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):'已到店'}</span></section>`;
  if(screen==='photos')return salesPage('现场照片',`${head}<section class="sales-tool-card"><h3>🏪 门头照片 <em>必拍</em></h3><p>证明业务员已到达客户门店</p><label class="sales-photo-slot">＋<b>继续拍照</b><input type="file" accept="image/*" capture="environment"></label><div class="sales-tool-ok">✓ 照片时间和现场 GPS 位置已保存</div></section><section class="sales-tool-card"><h3>▣ 店内环境 <em>选填</em></h3><p>记录门店规模、施工区和陈列情况</p><label class="sales-photo-slot">＋<b>拍摄店内</b><input type="file" accept="image/*" capture="environment"></label></section><section class="sales-tool-card"><h3>▥ 产品 / 样品 <em>选填</em></h3><p>记录展示样品及客户感兴趣的产品</p><label class="sales-photo-slot">＋<b>添加照片</b><input type="file" accept="image/*" capture="environment"></label></section><button class="sales-page-primary" onclick="openSalesVisitScreen('execution')">保存照片并返回拜访</button>`);
  if(screen==='conversation')return salesPage('沟通记录',`${head}<section class="sales-talk-recorder"><div><strong>现场会议纪要</strong><b>00:00</b></div><label class="sales-talk-wave">▂▅▃▇▅▆▂▆▃▇▅▃<input type="file" accept="audio/*" capture onchange="transcribeSalesVisitAudio(this)"></label><div><button>▶ 回顾会议</button><button class="primary-inline">＋ 继续记录</button></div></section><section class="sales-tool-card"><h3>会议文字记录 <em>自动转写</em></h3><textarea id="salesReportText" placeholder="录音后自动生成会议文字记录"></textarea></section><section class="sales-tool-card"><h3>AI 中文分析 <em>可修改</em></h3><div class="sales-ai-analysis"><label>客户需求<textarea placeholder="客户希望测试的产品和采购需求"></textarea></label><label>本次结果<textarea placeholder="本次沟通达成的结果"></textarea></label><label>价格反馈<textarea placeholder="价格接受程度和反馈"></textarea></label><label>客户异议<textarea placeholder="客户关注和异议"></textarea></label><label>下一步<textarea placeholder="后续行动计划"></textarea></label></div></section><section class="sales-tool-card"><h3>人工补充 <em>选填</em></h3><textarea placeholder="补充会议中需要记录的重要信息……"></textarea></section><button class="sales-page-primary" onclick="openSalesVisitScreen('execution')">确认并保存沟通记录</button>`);
  if(screen==='consignment')return salesConsignmentPageHtml(account,visit,head);
  if(screen==='order')return salesOrderPageHtml(account,visit,head);
  if(screen==='signature'){const order=(state.fieldSales?.fieldOrders||[]).find(x=>x.accountId===account.id);const total=Number(order?.total||0),paid=Number(order?.amountPaid||0),balance=Math.max(0,total-paid);return salesPage('客户签收',`${head}<section class="sales-tool-card"><h3>Delivery Receipt <em>English</em></h3><div class="sales-receipt-lines"><p><span>Order Number</span><b>${escapeHtml(order?.orderNumber||'保存订单后自动生成')}</b></p><p><span>Delivery Date</span><b>${new Date().toLocaleDateString('en-US')}</b></p><p><span>Sales Representative</span><b>${escapeHtml(user?.name||'')}</b></p><p><span>Delivery Location</span><b>${escapeHtml(account.businessName)}</b></p></div></section><section class="sales-tool-card"><h3>Products Received <em>${(order?.items||[]).reduce((s,x)=>s+Number(x.quantity||0),0)} rolls</em></h3><div class="sales-received-products">${(order?.items||[]).map(x=>`<p><b>${escapeHtml(x.sku||x.name||'Product')}</b><span>${Number(x.quantity||0)} rolls</span><span>$${Number(x.total||Number(x.quantity||0)*Number(x.unitPrice||0)).toLocaleString()}</span></p>`).join('')||'<p><b>Products from current visit</b></p>'}</div><div class="sales-receipt-totals"><p>Total<b>$${total.toLocaleString()}</b></p><p>Paid<b>$${paid.toLocaleString()}</b></p><p>Balance<b>$${balance.toLocaleString()}</b></p></div></section><section class="sales-tool-card"><h3>Customer Confirmation</h3><label class="sales-confirm-line"><input type="checkbox" checked> I confirm that the products and quantities listed above have been received in good condition.</label><label class="sales-confirm-line"><input type="checkbox" checked> I acknowledge the remaining balance shown above.</label></section><section class="sales-tool-card"><h3>Customer Signature <em>Required</em></h3><div class="sales-two"><label>Printed Name<input id="salesSignedBy"></label><label>Title<input id="salesSignerTitle"></label></div><canvas id="salesCustomerSignature" width="600" height="220"></canvas><button onclick="clearSalesSignature()">Clear Signature</button></section><button class="sales-page-primary">确认签收并生成英文签收单</button><p class="sales-page-note">签名、签收时间、GPS 位置、产品和欠款信息将一并保存。</p>`);}
  if(screen==='followup')return salesPage('下次跟进',`${head}<section class="sales-form-card"><label>跟进方式<select><option value="到店拜访">到店拜访</option><option value="电话跟进">电话跟进</option><option value="邮件跟进">邮件跟进</option></select></label><label>任务类型<select><option value="样品测试回访">样品测试回访</option><option value="收款跟进">收款跟进</option><option value="报价跟进">报价跟进</option></select></label><label>跟进时间<input type="datetime-local" value="${localDateTimeValue(new Date(Date.now()+7*86400000).toISOString())}"></label><label>跟进原因<textarea></textarea></label></section><button class="sales-page-primary" onclick="openSalesFollowUp('${account.id}')">保存跟进任务</button>`);
  return salesPage('完成拜访',`${head}<section class="sales-complete-summary"><h3>资料完成情况 <b>全部完成</b></h3><div>${['到店打卡','现场照片','会议纪要','样品 / 放货','现场订单','客户签收','下次跟进','收款提醒'].map(x=>`<p><i>✓</i><span>${x}</span></p>`).join('')}</div></section><section class="sales-tool-card"><h3>AI 拜访总结</h3><textarea id="salesReportText" placeholder="AI 总结可修改"></textarea></section><button class="sales-page-primary" onclick="openSalesCompleteDialog('${visit?.id||''}')">完成拜访并前往下一家</button>`);
}

function openSalesFollowUp(accountId){const overlay=document.createElement('div');overlay.className='mobile-modal';overlay.innerHTML=salesLocalizedHtml(`<div class="mobile-dialog"><div class="dialog-head"><strong>下次跟进</strong><button onclick="this.closest('.mobile-modal').remove()">×</button></div><label>跟进方式<select id="salesFollowMethod"><option value="到店拜访">到店拜访</option><option value="电话跟进">电话跟进</option><option value="邮件跟进">邮件跟进</option></select></label><label>任务类型<select id="salesFollowType"><option value="样品测试回访">样品测试回访</option><option value="收款跟进">收款跟进</option><option value="报价跟进">报价跟进</option></select></label><label>跟进时间<input id="salesFollowDue" type="datetime-local" value="${localDateTimeValue(new Date(Date.now()+7*86400000).toISOString())}"></label><label>跟进原因<textarea id="salesFollowReason"></textarea></label><div class="dialog-actions"><button onclick="this.closest('.mobile-modal').remove()">取消</button><button class="primary" onclick="saveSalesFollowUp(this,'${accountId}')">保存跟进任务</button></div></div>`);document.body.appendChild(overlay);}
async function saveSalesFollowUp(button,accountId){try{button.disabled=true;state=await api('/api/field-sales/follow-ups',{method:'POST',body:JSON.stringify({accountId,method:document.getElementById('salesFollowMethod').value,type:document.getElementById('salesFollowType').value,dueAt:document.getElementById('salesFollowDue').value,reason:document.getElementById('salesFollowReason').value})});user=state.user;button.closest('.mobile-modal').remove();render();}catch(e){alert(e.message);button.disabled=false;}}

function openSalesFieldOrder(accountId,visitId){const overlay=document.createElement('div');overlay.className='mobile-modal';overlay.innerHTML=salesLocalizedHtml(`<div class="mobile-dialog"><div class="dialog-head"><strong>现场订单</strong><button onclick="this.closest('.mobile-modal').remove()">×</button></div><label>订单类型<select id="salesOrderType"><option value="批发订单">批发订单</option></select></label><label>出货仓库<select id="salesOrderWarehouse"><option value="洛杉矶仓">洛杉矶仓</option><option value="拉斯维加斯仓">拉斯维加斯仓</option></select></label><label>产品 SKU<input id="salesOrderSku" list="salesProductModels"></label>${salesProductDatalist()}<div class="sales-two"><label>数量<input id="salesOrderQty" type="number" min="1" value="1"></label><label>成交单价<input id="salesOrderPrice" type="number" min="0"></label></div><div class="sales-two"><label>本次已收<input id="salesOrderPaid" type="number" min="0" value="0"></label><label>余款到期日<input id="salesOrderDue" type="date" value="${salesLocalDate(7)}"></label></div><label>付款方式<select id="salesOrderPayment"><option value="信用卡">信用卡</option><option value="现金">现金</option><option value="支票">支票</option></select></label><div class="dialog-actions"><button onclick="this.closest('.mobile-modal').remove()">取消</button><button class="primary" onclick="saveSalesFieldOrder(this,'${accountId}','${visitId}')">创建现场订单</button></div></div>`);document.body.appendChild(overlay);}
async function saveSalesFieldOrder(button,accountId,visitId){try{button.disabled=true;state=await api('/api/field-sales/orders',{method:'POST',body:JSON.stringify({accountId,visitId,type:document.getElementById('salesOrderType').value,warehouse:document.getElementById('salesOrderWarehouse').value,items:[{sku:document.getElementById('salesOrderSku').value,quantity:Number(document.getElementById('salesOrderQty').value),unitPrice:Number(document.getElementById('salesOrderPrice').value)}],amountPaid:Number(document.getElementById('salesOrderPaid').value),paymentDueAt:document.getElementById('salesOrderDue').value,paymentMethod:document.getElementById('salesOrderPayment').value,deliveryMethod:document.getElementById('salesDeliveryMethod')?.value||'现场交货',note:document.getElementById('salesOrderNote')?.value||''})});user=state.user;button.closest('.mobile-modal')?.remove();salesScreen='signature';render();requestAnimationFrame(setupSalesSignaturePad);}catch(e){alert(e.message);button.disabled=false;}}

function salesDistanceMiles(account){ if(!salesNearbyOrigin||!Number.isFinite(Number(account.lat))||!Number.isFinite(Number(account.lng)))return null; const rad=x=>x*Math.PI/180; const dLat=rad(account.lat-salesNearbyOrigin.lat),dLng=rad(account.lng-salesNearbyOrigin.lng); const a=Math.sin(dLat/2)**2+Math.cos(rad(salesNearbyOrigin.lat))*Math.cos(rad(account.lat))*Math.sin(dLng/2)**2; return 3958.8*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a)); }
async function locateSalesNearby(){try{const p=await getPosition();salesNearbyOrigin={lat:p.coords.latitude,lng:p.coords.longitude};render();}catch(e){alert(e.message||t('locationFailed'));}}
function salesNearbyHtml(){const accounts=[...(state.fieldSales?.accounts||[])].sort((a,b)=>(salesDistanceMiles(a)??9999)-(salesDistanceMiles(b)??9999));return salesPage('附近客户', `<section class="sales-nearby-hero"><b>当前位置周边客户</b><span>${salesNearbyOrigin?'GPS 已定位':'请先更新位置'}</span><button onclick="locateSalesNearby()">更新位置</button></section><div class="sales-filter-row"><button>10 mi 内</button><button>未拜访⌄</button><button>客户类型⌄</button></div><div class="sales-customer-list">${accounts.map((a,i)=>`<div class="sales-nearby-rank"><i>${i+1}</i>${salesCustomerMiniCard(a,false)}</div>`).join('')||'<p class="hint">还没有客户</p>'}</div>`);}

function salesReportHtml(){const today=salesLocalDate();const sales=state.fieldSales||{};const visits=(sales.visits||[]).filter(v=>v.userId===user?.id&&v.status==='已完成'&&String(v.completedAt||'').slice(0,10)===today);const trials=(sales.trialRolls||[]).filter(x=>x.userId===user?.id&&String(x.createdAt||'').slice(0,10)===today);const orders=(sales.fieldOrders||[]).filter(x=>x.userId===user?.id&&String(x.createdAt||'').slice(0,10)===today);const follow=(sales.followUps||[]).filter(x=>x.userId===user?.id&&String(x.createdAt||'').slice(0,10)===today);const total=orders.reduce((s,o)=>s+Number(o.total||0),0);const paid=orders.reduce((s,o)=>s+Number(o.amountPaid||0),0);const added=(sales.accounts||[]).filter(x=>x.createdByUserId===user?.id&&String(x.createdAt||'').slice(0,10)===today).length;const unit=lang==='en'?'customers':'家';const taskUnit=lang==='en'?'tasks':'项';const summary=lang==='en'?`Completed ${visits.length} customer visits today, with $${total.toLocaleString()} in on-site orders, $${paid.toLocaleString()} collected, and ${follow.length} follow-up tasks created.`:`今日完成 ${visits.length} 家客户拜访，现场订单 $${total.toLocaleString()}，收款 $${paid.toLocaleString()}，已建立 ${follow.length} 项后续跟进。`;return salesPage('工作日报', `<section class="sales-report-hero"><small>今日工作总结</small><h3>${today} · ${escapeHtml(user?.name||'')}</h3><b>${visits.length} ${unit}</b></section><section class="sales-auto-summary"><div><i>＋</i><span>新增客户</span><b>${added} ${unit}</b></div><div><i>⌖</i><span>客户拜访</span><b>${visits.length} ${unit}</b></div><div><i>▦</i><span>样品 / 放货</span><b>${trials.reduce((s,x)=>s+Number(x.quantity||0),0)}</b></div><div><i>＄</i><span>现场订单</span><b>$${total.toLocaleString()}</b></div><div><i>✓</i><span>今日收款</span><b>$${paid.toLocaleString()}</b></div><div><i>⌚</i><span>新增跟进任务</span><b>${follow.length} ${taskUnit}</b></div></section><section class="sales-form-card"><label>AI 工作总结<textarea id="salesDailySummary">${escapeHtml(summary)}</textarea></label><label>客户问题／需要公司协助<textarea id="salesDailyBlockers"></textarea></label><label>人工补充<textarea id="salesDailyPlan"></textarea></label></section><button class="sales-page-primary" onclick="submitSalesDailyReport(this)">确认并提交今日工作日报</button><p class="sales-page-note">所有数字来自当天正式业务记录，AI 只负责整理总结。</p>`);}

function salesHtml() {
  const sales=state.fieldSales||{};
  if(!sales.enabled)return salesLocalizedHtml(`<div class="panel"><div class="panel-body hint">当前账号没有业务员管理权限。</div></div>`);
  if(salesScreen==='ai-assistant')return salesPage(lang==='en'?'AI Search & Calls':'AI查找与电话', '<iframe data-voice-agent title="AI查找与电话" src="/voice-agent.html?embedded=1" style="width:100%;height:calc(100dvh - 200px);min-height:500px;border:0;border-radius:12px"></iframe>');
  if(salesScreen==='add')return salesAddCustomerHtml();
  if(salesScreen==='customers')return salesCustomersHtml(false);
  if(salesScreen==='plan'){if(!salesPlanDate)salesPlanDate=salesLocalDate(1);return salesCustomersHtml(true);}
  if(salesScreen==='schedule')return salesScheduleHtml();
  if(salesScreen==='today')return salesTodayHtml();
  if(salesScreen==='inventory-pricing' && canViewSalesInventoryPricing())return salesInventoryPricingHtml();
  if(salesScreen==='nearby')return salesNearbyHtml();
  if(salesScreen==='report')return salesReportHtml();
  if(salesScreen==='execution')return salesExecutionHtml();
  if(['photos','conversation','consignment','order','signature','followup','complete'].includes(salesScreen))return salesVisitToolHtml(salesScreen);
  return salesHomeHtml();
}

function legacySalesHtml() {
  const sales = state.fieldSales || {};
  if (!sales.enabled) return `<div class="panel"><div class="panel-body hint">${lang === 'en' ? 'This account has no field sales access.' : '当前账号没有业务员管理权限。'}</div></div>`;
  const now = Date.now();
  const accounts = sales.accounts || [];
  const visits = sales.visits || [];
  const trips = sales.trips || [];
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: APP_TIMEZONE, year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
  const completedToday = visits.filter(item => item.status === '已完成' && item.completedAt && new Intl.DateTimeFormat('en-CA', { timeZone: APP_TIMEZONE, year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date(item.completedAt)) === today).length;
  const overdue = accounts.filter(item => item.nextVisitAt && new Date(item.nextVisitAt).getTime() < now).length;
  const active = visits.filter(item => item.status === '进行中' && item.userId === user?.id);
  const activeTrips = trips.filter(item => item.status === '前往中' && item.userId === user?.id);
  const latestReport = (sales.dailyReports || [])[0];
  const reportAnalysis = latestReport?.aiAnalysis || {};
  const latestLocationIssues = latestReport
    ? (sales.checkInAttempts || []).filter(item => (latestReport.checkInAttemptIds || []).includes(item.id))
    : [];
  return `<section class="sales-hero">
    <div><small>QUaD FIELD SALES</small><h2>${lang === 'en' ? 'Field Sales Center' : '业务员管理中心'}</h2><p>${lang === 'en' ? 'Visit, check in, follow up, and convert.' : '到店有定位、拜访有过程、跟进有结果'}</p></div>
    <div class="sales-actions"><button onclick="openSalesAccountDialog()">＋ ${lang === 'en' ? 'Customer' : '新增客户'}</button><button onclick="openSalesDailyReport()">📝 ${lang === 'en' ? 'Daily report' : '工作日报'}</button></div>
  </section>
  <div class="sales-kpis"><div><b>${accounts.length}</b><span>${lang === 'en' ? 'Customers' : '负责客户'}</span></div><div><b>${completedToday}</b><span>${lang === 'en' ? 'Visits today' : '今日拜访'}</span></div><div class="${overdue ? 'danger' : ''}"><b>${overdue}</b><span>${lang === 'en' ? 'Overdue' : '逾期回访'}</span></div></div>
  ${activeTrips.length ? activeTrips.map(trip => `<div class="sales-trip-active"><div><small>${lang === 'en' ? 'ON THE WAY' : '正在前往'}</small><strong>${escapeHtml(trip.businessName)}</strong><p>📍 ${escapeHtml(trip.destination?.address || '')}</p></div><div class="sales-trip-stats"><span>${lang === 'en' ? 'Distance' : '预计距离'}<b>${(Number(trip.estimatedDistanceMeters || 0) / 1609.344).toFixed(1)} mi</b></span><span>${lang === 'en' ? 'Time' : '预计用时'}<b>${Number(trip.estimatedMinutes || 0)} ${lang === 'en' ? 'min' : '分钟'}</b></span></div><button onclick="openSalesStartDialog('${trip.accountId}')">${lang === 'en' ? 'Arrived · check in' : '已到店 · 拍照打卡'}</button></div>`).join('') : ''}
  ${active.length ? `<div class="sales-active"><strong>${lang === 'en' ? 'Active visit' : '正在拜访'}</strong>${active.map(item => `<button onclick="openSalesCompleteDialog('${item.id}')">${escapeHtml(item.businessName)} · ${lang === 'en' ? 'Finish report' : '结束并提交报告'}</button>`).join('')}</div>` : ''}
  ${latestReport ? `<div class="sales-active"><strong>${lang === 'en' ? 'Latest daily report' : '最近工作日报'} · AI ${escapeHtml(latestReport.aiStatus || '—')}</strong>${latestLocationIssues.length ? `<p class="bad-text">⚠️ ${lang === 'en' ? `${latestLocationIssues.length} rejected location check-in(s) were recorded.` : `发现 ${latestLocationIssues.length} 次打卡位置与客户地址不符，已写入 AI 工作报告。`}</p>` : ''}${reportAnalysis.performanceSummaryZh ? `<p>${escapeHtml(lang === 'en' ? reportAnalysis.performanceSummaryEn : reportAnalysis.performanceSummaryZh)}</p>` : ''}</div>` : ''}
  <div class="sales-list">${accounts.length ? accounts.map(salesAccountCard).join('') : `<div class="panel-body hint">${lang === 'en' ? 'No field customers yet.' : '还没有外勤客户，点击“新增客户”开始。'}</div>`}</div>`;
}

function salesAccountCard(account) {
  const visit = (state.fieldSales?.visits || []).find(item => item.accountId === account.id && item.status === '进行中' && item.userId === user?.id);
  const trip = (state.fieldSales?.trips || []).find(item => item.accountId === account.id && item.status === '前往中' && item.userId === user?.id);
  const dueAt = account.nextVisitAt ? new Date(account.nextVisitAt) : null;
  const overdue = dueAt && Number.isFinite(dueAt.getTime()) && dueAt.getTime() < Date.now();
  const latestTrial = (state.fieldSales?.trialRolls || []).find(item => item.accountId === account.id);
  const latestVisit = (state.fieldSales?.visits || []).find(item => item.accountId === account.id && item.status === '已完成');
  return `<article class="sales-card ${overdue ? 'overdue' : ''}">
    <header><div><small>${escapeHtml(account.stage || '待拜访')}</small><h3>${escapeHtml(account.businessName)}</h3></div><span>${escapeHtml(account.assignedUserName || '')}</span></header>
    <p>📍 ${escapeHtml(account.address || '')}</p>
    ${account.contactName || account.phone ? `<p>👤 ${escapeHtml(account.contactName || '')} ${escapeHtml(account.phone || '')}</p>` : ''}
    <div class="sales-meta"><span>${lang === 'en' ? 'Next' : '下次'}：<b class="${overdue ? 'bad-text' : ''}">${escapeHtml(formatMobileDateTime(account.nextVisitAt) || '—')}</b></span><span>${lang === 'en' ? 'Cycle' : '周期'}：${Number(account.cadenceDays || 7)} ${lang === 'en' ? 'days' : '天'}</span>${latestTrial ? `<span>${lang === 'en' ? 'Trial' : '试用'}：${escapeHtml(latestTrial.status)}</span>` : ''}${latestVisit ? `<span>AI：${escapeHtml(latestVisit.aiStatus || '—')}</span>` : ''}</div>
    <footer><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(account.address || '')}" target="_blank">${lang === 'en' ? 'Map' : '导航'}</a><button class="sales-review-button" onclick="openSalesReviewDialog('${account.id}')">📋 ${lang === 'en' ? 'Review' : '复盘'}</button>${visit ? `<button class="primary-inline" onclick="openSalesCompleteDialog('${visit.id}')">${lang === 'en' ? 'Finish visit' : '结束拜访'}</button>` : trip ? `<button class="primary-inline" onclick="openSalesStartDialog('${account.id}')">${lang === 'en' ? 'Arrived' : '到店打卡'}</button>` : `<button class="primary-inline" onclick="openSalesDepartureDialog('${account.id}')">${lang === 'en' ? 'Depart' : '准备出发'}</button>`}</footer>
  </article>`;
}

function salesReviewTrialHtml(item) {
  const price = value => Number(value || 0).toLocaleString(undefined, { style:'currency', currency:'USD', maximumFractionDigits:2 });
  return `<div class="sales-review-trial">
    <strong>${escapeHtml(item.productSku || item.productName || (lang === 'en' ? 'Trial product' : '试用产品'))}</strong>
    ${item.productName && item.productName !== item.productSku ? `<span>${escapeHtml(item.productName)}</span>` : ''}
    <span>${lang === 'en' ? 'Delivered' : '交付'}：${Number(item.quantity || 0)} · ${lang === 'en' ? 'Single' : '单卷'} ${price(item.singlePrice)}</span>
    <span>${lang === 'en' ? 'Wholesale' : '批发'}：${Number(item.bulkQuantity || 0)} × ${price(item.bulkUnitPrice)} · ${escapeHtml(item.status || '')}</span>
  </div>`;
}

function salesReviewConsignmentHtml(item) {
  const money = value => Number(value || 0).toLocaleString(undefined, { style:'currency', currency:'USD' });
  return `<section class="sales-consignment-review"><b>${lang === 'en' ? 'Signed consignment receipt' : '客户签收放货单'} · ${escapeHtml(item.receiptNumber || '')}</b><p>${(item.items || []).map(row => `${escapeHtml(row.productSku || row.productName || '')} × ${Number(row.quantity || 0)} · ${money(row.lineTotal)}`).join('<br>')}</p><p><strong>${lang === 'en' ? 'Received by' : '签收人'}：</strong>${escapeHtml(item.signedBy || '')} · <strong>${lang === 'en' ? 'Balance due' : '欠款'}：</strong>${money(item.amountDue)} · ${escapeHtml(formatMobileDateTime(item.paymentDueAt) || '')}</p>${item.signatureUrl ? `<img class="sales-signature-preview" src="${escapeHtml(item.signatureUrl)}" alt="signature">` : ''}</section>`;
}

function salesReviewField(label, value, { wide = false, href = '' } = {}) {
  const shown = String(value ?? '').trim();
  const content = shown
    ? (href ? `<a href="${escapeHtml(href)}">${escapeHtml(shown)}</a>` : `<strong>${escapeHtml(shown)}</strong>`)
    : `<strong class="sales-review-missing">${lang === 'en' ? 'Not entered' : '未填写'}</strong>`;
  return `<div class="sales-review-field ${wide ? 'wide' : ''}"><small>${escapeHtml(label)}</small>${content}</div>`;
}

function salesReviewAttachmentHtml(item) {
  const type = String(item.contentType || '');
  const name = salesSystemDataLabel(item.fileName || (lang === 'en' ? 'Attachment' : '附件'));
  const isImage = type.startsWith('image/');
  const values = Object.entries(item.artifactValues || {}).filter(([, value]) => String(value ?? '').trim());
  return `<article class="sales-review-attachment ${isImage ? 'has-image' : 'file-only'}">
    ${isImage && item.url ? `<a class="sales-review-attachment-image" href="${escapeHtml(item.url)}" target="_blank"><img src="${escapeHtml(item.url)}" alt="${escapeHtml(name)}"></a>` : ''}
    <div><b>${escapeHtml(name)}</b><small>${escapeHtml(formatMobileDateTime(item.createdAt) || '')}${type ? ` · ${escapeHtml(type)}` : ''}</small>${item.referenceMaterial ? `<em>${lang === 'en' ? 'Public reference photo; location unverified' : '公开资料照片；拍摄地点未核实'}</em>` : ''}
      ${!isImage && item.url ? `<a class="sales-review-file-link" href="${escapeHtml(item.url)}" target="_blank">${lang === 'en' ? 'Open attachment' : '打开附件'}</a>` : ''}
      ${item.transcript ? `<p><strong>${lang === 'en' ? 'Conversation transcript' : '沟通文字记录'}：</strong>${escapeHtml(item.transcript)}</p>` : ''}
      ${item.analysis ? `<p><strong>${lang === 'en' ? 'Analysis' : '分析'}：</strong>${escapeHtml(item.analysis)}</p>` : ''}
      ${values.filter(([key]) => !['transcript', 'analysis'].includes(key)).map(([key, value]) => `<p><strong>${escapeHtml(key)}：</strong>${escapeHtml(value)}</p>`).join('')}
    </div>
  </article>`;
}

function salesReviewOrderHtml(item) {
  const money = value => Number(value || 0).toLocaleString(undefined, { style:'currency', currency:'USD' });
  return `<article class="sales-review-order"><header><b>${escapeHtml(item.orderNumber || (lang === 'en' ? 'On-site order' : '现场订单'))}</b><span>${escapeHtml(item.status || '')}</span></header><p>${(item.items || []).map(row => `${escapeHtml(row.sku || row.name || '')} × ${Number(row.quantity || 0)} · ${money(row.lineTotal)}`).join('<br>')}</p><p><strong>${lang === 'en' ? 'Total' : '总额'}：</strong>${money(item.total)} · <strong>${lang === 'en' ? 'Paid' : '已收'}：</strong>${money(item.amountPaid)} · <strong>${lang === 'en' ? 'Due' : '欠款'}：</strong>${money(item.amountDue)}</p>${item.note ? `<p><strong>${lang === 'en' ? 'Notes' : '订单备注'}：</strong>${escapeHtml(item.note)}</p>` : ''}</article>`;
}

function salesReviewFollowUpHtml(item) {
  return `<article class="sales-review-follow-up"><header><b>${escapeHtml(item.type || (lang === 'en' ? 'Follow-up' : '客户回访'))}</b><span>${escapeHtml(item.status || '')}</span></header><p><strong>${lang === 'en' ? 'Due' : '跟进时间'}：</strong>${escapeHtml(formatMobileDateTime(item.dueAt) || '—')} · <strong>${lang === 'en' ? 'Method' : '方式'}：</strong>${escapeHtml(item.method || '—')}</p><p>${escapeHtml(item.reason || (lang === 'en' ? 'No reason entered.' : '未填写跟进原因。'))}</p>${item.assignedUserName ? `<p><strong>${lang === 'en' ? 'Assigned to' : '负责人'}：</strong>${escapeHtml(item.assignedUserName)}</p>` : ''}</article>`;
}

function salesReviewPhotoGallery(urls, label) {
  const photos = [...new Set((urls || []).filter(Boolean))];
  if (!photos.length) return '';
  return `<section><b>${escapeHtml(label)}</b><div class="sales-evidence-grid">${photos.map((url, index) => `<a href="${escapeHtml(url)}" target="_blank"><img src="${escapeHtml(url)}" alt="${escapeHtml(label)} ${index + 1}"></a>`).join('')}</div></section>`;
}

function salesReviewBilingualField(label, source, zh, en) {
  const original = String(source || '').trim();
  const chinese = String(zh || '').trim();
  const english = String(en || '').trim();
  if (!original && !chinese && !english) return '';
  const translated = chinese || english;
  return `<section class="sales-review-bilingual"><b>${escapeHtml(label)}</b>${original ? `<p class="sales-review-original">${escapeHtml(original)}</p>` : ''}${translated ? `<div><small>中文</small><p>${escapeHtml(chinese || original)}</p><small>English</small><p>${escapeHtml(english || original)}</p></div>` : `<p class="hint">${lang === 'en' ? 'Translation is being generated.' : '中英文对照正在生成。'}</p>`}</section>`;
}

function salesReviewVisitHtml(visit, trials, consignments, attachments = [], orders = [], followUps = []) {
  const analysis = visit.aiAnalysis || {};
  const summary = lang === 'en' ? analysis.summaryEn : analysis.summaryZh;
  const needs = lang === 'en' ? analysis.customerNeedsEn : analysis.customerNeedsZh;
  const advice = lang === 'en' ? analysis.managerAdviceEn : analysis.managerAdviceZh;
  const checkIn = visit.checkIn || {};
  const matched = checkIn.locationMatched;
  const photoUrls = [
    checkIn.photoUrl,
    visit.ownerPhotoUrl,
    ...(visit.evidencePhotoUrls || []),
    ...consignments.flatMap(item => item.proofPhotoUrls || []),
    ...attachments.filter(item => String(item.contentType || '').startsWith('image/')).map(item => item.url)
  ];
  return `<article class="sales-review-visit">
    <header><div><small>${escapeHtml(visit.outcome || visit.status || '')}</small><h4>${escapeHtml(formatMobileDateTime(visit.completedAt || visit.startedAt) || '—')}</h4></div><div class="sales-review-visit-actions"><span>${escapeHtml(visit.userName || '')}</span><button type="button" onclick="openSalesVisitEditDialog('${visit.id}')">${lang === 'en' ? 'Edit record' : '修改本次记录'}</button></div></header>
    <div class="sales-review-visit-times">
      ${salesReviewField(lang === 'en' ? 'Started' : '开始时间', formatMobileDateTime(visit.startedAt) || '')}
      ${salesReviewField(lang === 'en' ? 'Completed' : '完成时间', formatMobileDateTime(visit.completedAt) || '')}
      ${salesReviewField(lang === 'en' ? 'Sales representative' : '拜访业务员', visit.userName || '')}
      ${salesReviewField(lang === 'en' ? 'Person met' : '现场联系人', visit.contactMet || '')}
      ${salesReviewField(lang === 'en' ? 'Person and meeting details' : '见到的人的情况与细节', visit.contactMetDetails || '', { wide:true })}
    </div>
    <div class="sales-review-facts">
      <span>📍 ${matched === true ? (lang === 'en' ? 'Location verified' : '定位已核验') : matched === false ? (lang === 'en' ? 'Outside location range' : '超出门店定位范围') : (lang === 'en' ? 'No location result' : '无定位结果')}</span>
      ${Number.isFinite(Number(checkIn.distanceToAccountMeters)) ? `<span>${lang === 'en' ? 'Distance' : '距离门店'}：${Math.round(Number(checkIn.distanceToAccountMeters))}m</span>` : ''}
      ${visit.travel ? `<span>🚗 ${lang === 'en' ? 'Travel' : '行程用时'}：${Number(visit.travel.actualMinutes || 0)} / ${Number(visit.travel.estimatedMinutes || 0)} ${lang === 'en' ? 'min' : '分钟'}</span><span class="${visit.travel.routeStatus === '用时异常待说明' ? 'bad-text' : ''}">${escapeHtml(visit.travel.routeStatus || '')}</span>` : ''}
    </div>
    <section class="sales-review-location"><b>${lang === 'en' ? 'Check-in and location' : '到店与定位明细'}</b><p><strong>${lang === 'en' ? 'Customer address' : '客户登记地址'}：</strong>${escapeHtml(visit.customerAddress || '—')}</p><p><strong>${lang === 'en' ? 'Check-in address' : '现场定位地址'}：</strong>${escapeHtml(checkIn.address || '—')}</p>${checkIn.accuracy ? `<p><strong>GPS ${lang === 'en' ? 'accuracy' : '精度'}：</strong>${Math.round(Number(checkIn.accuracy))}m</p>` : ''}${checkIn.mapUrl ? `<a href="${escapeHtml(checkIn.mapUrl)}" target="_blank">${lang === 'en' ? 'Open check-in map' : '打开现场定位地图'}</a>` : ''}</section>
    ${checkIn.photoUrl ? `<button type="button" class="sales-review-photo" onclick="openSalesVisitPhoto('${visit.accountId}','${visit.id}')"><img src="${escapeHtml(checkIn.photoUrl)}" alt="${lang === 'en' ? 'Storefront check-in' : '到店打卡照片'}"><span>${lang === 'en' ? 'Open full check-in photo and location details' : '打开完整门头照片和定位凭证'}</span></button>` : ''}
    ${salesReviewBilingualField(lang === 'en' ? 'Person met' : '见到什么人', visit.contactMet, analysis.contactMetZh, analysis.contactMetEn)}
    ${salesReviewBilingualField(lang === 'en' ? 'Person and meeting details' : '见到的人的情况与细节', visit.contactMetDetails, analysis.contactMetDetailsZh, analysis.contactMetDetailsEn)}
    ${salesReviewBilingualField(lang === 'en' ? 'Visit report and full conversation' : '当时谈了什么', visit.reportText, analysis.reportTextZh, analysis.reportTextEn)}
    ${visit.customerNeeds ? `<section><b>${lang === 'en' ? 'Customer needs' : '客户需求'}</b><p>${escapeHtml(visit.customerNeeds)}</p></section>` : ''}
    ${visit.objections ? `<section><b>${lang === 'en' ? 'Customer questions and objections' : '客户关注和异议'}</b><p>${escapeHtml(visit.objections)}</p></section>` : ''}
    ${salesReviewBilingualField(lang === 'en' ? 'Next action' : '下一步要做什么', visit.nextAction, analysis.nextActionZh, analysis.nextActionEn)}
    ${visit.soldItems?.length ? `<section><b>${lang === 'en' ? 'Products and prices' : '成交产品与价格'}</b><div class="sales-review-orders">${visit.soldItems.map(item => `<article class="sales-review-order"><p><strong>${escapeHtml(item.product)}</strong> × ${Number(item.quantity || 0)} · ${money(item.unitPrice)} / ${lang === 'en' ? 'unit' : '件'} · ${lang === 'en' ? 'Total' : '合计'} ${money(item.total)}</p></article>`).join('')}</div></section>` : ''}
    ${visit.nextVisitAt ? `<p class="sales-review-next">⏰ ${lang === 'en' ? 'Next visit' : '下次回访'}：${escapeHtml(formatMobileDateTime(visit.nextVisitAt))}</p>` : ''}
    ${trials.length ? `<section><b>${lang === 'en' ? 'Products delivered' : '送出的试用产品'}</b><div class="sales-review-trials">${trials.map(salesReviewTrialHtml).join('')}</div></section>` : ''}
    ${consignments.length ? consignments.map(salesReviewConsignmentHtml).join('') : ''}
    ${salesReviewPhotoGallery(photoUrls, lang === 'en' ? 'All visit photos' : '本次拜访全部照片')}
    ${attachments.length ? `<section><b>${lang === 'en' ? 'Visit attachments and transcripts' : '本次拜访附件与沟通记录'}</b><div class="sales-review-attachments">${attachments.map(salesReviewAttachmentHtml).join('')}</div></section>` : ''}
    ${orders.length ? `<section><b>${lang === 'en' ? 'On-site orders' : '本次现场订单'}</b><div class="sales-review-orders">${orders.map(salesReviewOrderHtml).join('')}</div></section>` : ''}
    ${followUps.length ? `<section><b>${lang === 'en' ? 'Follow-up tasks' : '后续跟进任务'}</b><div class="sales-review-follow-ups">${followUps.map(salesReviewFollowUpHtml).join('')}</div></section>` : ''}
    ${summary || needs || advice ? `<section class="sales-review-ai"><b>AI ${lang === 'en' ? 'review' : '复盘分析'} · ${escapeHtml(visit.aiStatus || '')}</b>${summary ? `<p>${escapeHtml(summary)}</p>` : ''}${needs ? `<p><strong>${lang === 'en' ? 'Needs' : '客户需求'}：</strong>${escapeHtml(needs)}</p>` : ''}${advice ? `<p><strong>${lang === 'en' ? 'Advice' : '跟进建议'}：</strong>${escapeHtml(advice)}</p>` : ''}</section>` : `<p class="hint">AI：${escapeHtml(visit.aiStatus || (lang === 'en' ? 'Not analyzed' : '未分析'))}</p>`}
  </article>`;
}

function openSalesVisitPhoto(accountId, visitId) {
  const sales = state.fieldSales || {};
  const account = (sales.accounts || []).find(item => item.id === accountId);
  const visit = (sales.visits || []).find(item => item.id === visitId);
  const checkIn = visit?.checkIn || {};
  if (!visit || !checkIn.photoUrl) return;
  const customerMap = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(account?.address || visit.customerAddress || '')}`;
  const overlay = document.createElement('div');
  overlay.className = 'mobile-modal sales-photo-modal';
  overlay.innerHTML = `<div class="mobile-dialog sales-photo-dialog">
    <div class="dialog-head sales-photo-head"><div><small>${lang === 'en' ? 'Visit evidence' : '到店打卡凭证'}</small><strong>${escapeHtml(visit.businessName || account?.businessName || '')}</strong></div><button type="button" aria-label="${lang === 'en' ? 'Close' : '关闭'}" onclick="this.closest('.mobile-modal').remove()">×</button></div>
    <div class="sales-photo-body">
      <img src="${escapeHtml(checkIn.photoUrl)}" alt="${lang === 'en' ? 'Storefront check-in' : '到店打卡照片'}">
      <div class="sales-photo-location">
        <p><b>${lang === 'en' ? 'Customer address' : '客户登记地址'}</b><span>${escapeHtml(account?.address || visit.customerAddress || '—')}</span></p>
        <p><b>${lang === 'en' ? 'Photo GPS address' : '拍照定位地址'}</b><span>${escapeHtml(checkIn.address || (lang === 'en' ? 'GPS address unavailable' : '未取得定位文字地址'))}</span></p>
        <p><b>${lang === 'en' ? 'Distance' : '与客户地址距离'}</b><span>${Number.isFinite(Number(checkIn.distanceToAccountMeters)) ? `${Math.round(Number(checkIn.distanceToAccountMeters)).toLocaleString()} m` : '—'} · ${checkIn.locationMatched === true ? (lang === 'en' ? 'Verified' : '范围内') : checkIn.locationMatched === false ? (lang === 'en' ? 'Outside allowed range' : '超出允许范围') : (lang === 'en' ? 'Not verified' : '未核验')}</span></p>
      </div>
      <div class="sales-photo-actions">
        <a href="${escapeHtml(customerMap)}" target="_blank">${lang === 'en' ? 'Customer address map' : '查看客户地址地图'}</a>
        ${checkIn.mapUrl ? `<a href="${escapeHtml(checkIn.mapUrl)}" target="_blank">${lang === 'en' ? 'Photo location map' : '查看拍照位置地图'}</a>` : ''}
        <button type="button" onclick="this.closest('.mobile-modal').remove()">${lang === 'en' ? 'Back to visit review' : '返回拜访复盘'}</button>
      </div>
    </div>
  </div>`;
  overlay.addEventListener('click', event => { if (event.target === overlay) overlay.remove(); });
  document.body.appendChild(overlay);
}

function openSalesReviewDialog(accountId) {
  const sales = state.fieldSales || {};
  const account = (sales.accounts || []).find(item => item.id === accountId);
  if (!account) return;
  const visits = (sales.visits || [])
    .filter(item => item.accountId === accountId)
    .sort((a, b) => String(b.completedAt || b.startedAt || '').localeCompare(String(a.completedAt || a.startedAt || '')));
  const trials = sales.trialRolls || [];
  const consignments = sales.consignments || [];
  const attachments = (sales.attachments || []).filter(item => item.accountId === accountId);
  const orders = (sales.fieldOrders || []).filter(item => item.accountId === accountId);
  const followUps = (sales.followUps || []).filter(item => item.accountId === accountId);
  const accountAttachments = attachments.filter(item => !item.visitId);
  const assignedUser = (state.users || []).find(item => item.id === account.assignedUserId);
  const createdByUser = (state.users || []).find(item => item.id === account.createdByUserId);
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(account.address || '')}`;
  const overlay = document.createElement('div'); overlay.className = 'mobile-modal sales-review-modal';
  overlay.innerHTML = `<div class="mobile-dialog sales-review-dialog">
    <div class="dialog-head sales-review-head"><div><small>${lang === 'en' ? 'Complete customer profile and visit review' : '完整客户资料与拜访复盘'}</small><strong>${escapeHtml(account.businessName)}</strong><span>${escapeHtml(account.stage ? salesStatusLabel(account.stage) : (lang === 'en' ? 'No stage' : '未设置阶段'))}</span></div><button aria-label="${lang === 'en' ? 'Close' : '关闭'}" onclick="this.closest('.mobile-modal').remove()">×</button></div>
    <div class="sales-review-scroll">
      <section class="sales-review-profile">
        <div class="sales-review-section-heading"><div><small>${lang === 'en' ? 'CUSTOMER PROFILE' : '客户档案'}</small><h3>${lang === 'en' ? 'Customer details' : '客户详细资料'}</h3></div><div class="sales-review-profile-actions"><button class="sales-camera-shortcut" type="button" onclick="openSalesStartDialog('${account.id}')">📷 ${lang === 'en' ? 'Camera' : '拍照'}</button><a href="${escapeHtml(mapUrl)}" target="_blank">${lang === 'en' ? 'Open map' : '打开地图'}</a><button class="sales-profile-save" type="button" onclick="saveSalesCustomerProfile(this,'${account.id}')">${lang === 'en' ? 'Save' : '保存'}</button></div></div>
        ${salesInlineCustomerProfile(account, assignedUser, createdByUser)}
        <div class="sales-profile-bottom-save"><button class="primary" type="button" onclick="saveSalesCustomerProfile(this,'${account.id}')">${lang === 'en' ? 'Save customer profile' : '保存客户资料'}</button></div>
        ${accountAttachments.length ? `<div class="sales-review-account-files"><h4>${lang === 'en' ? 'Customer files and photos' : '客户档案附件与照片'}</h4><div class="sales-review-attachments">${accountAttachments.map(salesReviewAttachmentHtml).join('')}</div></div>` : ''}
        ${followUps.length ? `<div class="sales-review-account-files"><h4>${lang === 'en' ? 'All follow-up tasks' : '全部后续跟进任务'}</h4><div class="sales-review-follow-ups">${followUps.map(salesReviewFollowUpHtml).join('')}</div></div>` : ''}
        ${orders.filter(item => !item.visitId).length ? `<div class="sales-review-account-files"><h4>${lang === 'en' ? 'Customer orders not linked to a visit' : '未关联具体拜访的客户订单'}</h4><div class="sales-review-orders">${orders.filter(item => !item.visitId).map(salesReviewOrderHtml).join('')}</div></div>` : ''}
      </section>
      <div class="sales-review-title"><strong>${lang === 'en' ? 'Complete visit history' : '完整拜访记录'}</strong><span>${visits.length} ${lang === 'en' ? 'records' : '条记录'}</span></div>
      <div class="sales-review-list">${visits.length ? visits.map(visit => salesReviewVisitHtml(visit, trials.filter(item => item.visitId === visit.id), consignments.filter(item => item.visitId === visit.id), attachments.filter(item => item.visitId === visit.id), orders.filter(item => item.visitId === visit.id), followUps.filter(item => item.visitId === visit.id))).join('') : `<div class="sales-review-empty">${lang === 'en' ? 'No visit records yet. Completed reports, conversations, photos, and attachments will appear here.' : '还没有拜访记录。提交后的沟通内容、照片、附件和复盘会完整显示在这里。'}</div>`}</div>
    </div>
  </div>`;
  overlay.addEventListener('click', event => { if (event.target === overlay) overlay.remove(); });
  document.body.appendChild(overlay);
}

const SALES_PRODUCT_INTERESTS = ['汽车隔热膜','PPF 隐形车衣','彩色 PPF','改色膜／车身膜','建筑玻璃膜','陶瓷镀膜','工具与耗材','其他'];
const SALES_PRODUCT_INTEREST_ENGLISH = {'汽车隔热膜':'Automotive Window Film','PPF 隐形车衣':'Paint Protection Film (PPF)','彩色 PPF':'Colored PPF','改色膜／车身膜':'Color Change / Vehicle Wrap','建筑玻璃膜':'Architectural Window Film','陶瓷镀膜':'Ceramic Coating','工具与耗材':'Tools & Supplies','其他':'Other'};

function salesInterestOptions(selected = []) {
  const values = new Set(Array.isArray(selected) ? selected : []);
  return SALES_PRODUCT_INTERESTS.map(value => `<label><input type="checkbox" value="${escapeHtml(value)}" ${values.has(value) ? 'checked' : ''}>${escapeHtml(lang === 'en' ? SALES_PRODUCT_INTEREST_ENGLISH[value] : value)}</label>`).join('');
}

function salesInlineCustomerProfile(account, assignedUser, createdByUser) {
  const canAssign = state.fieldSales?.canManage === true;
  const analysis = account.aiAnalysis || {};
  return `<div class="sales-inline-profile-form">
    <div class="sales-two"><label>${lang === 'en' ? 'Store name' : '客户／门店名称'}<input id="salesEditBusinessName" value="${escapeHtml(account.businessName || '')}"></label><label>${lang === 'en' ? 'Customer type' : '客户类型'}<input id="salesEditCustomerType" value="${escapeHtml(salesCustomerTypeLabel(account.customerType || ''))}" placeholder="${lang === 'en' ? 'Tint shop, dealer…' : '贴膜店、改装店、经销商……'}"></label></div>
    <label>${lang === 'en' ? 'Address' : '门店地址'}<input id="salesEditAddress" value="${escapeHtml(account.address || '')}"></label>
    <div class="sales-two"><label>${lang === 'en' ? 'City / region' : '城市／区域'}<input id="salesEditCity" value="${escapeHtml(account.city || '')}"></label><label>${lang === 'en' ? 'Stage' : '客户阶段'}<select id="salesEditStage">${['待拜访','拜访中','持续跟进','已成交','暂不跟进'].map(value => `<option value="${value}" ${account.stage === value ? 'selected' : ''}>${escapeHtml(salesStatusLabel(value))}</option>`).join('')}</select></label></div>
    <div class="sales-two"><label>${lang === 'en' ? 'Contact name' : '联系人'}<input id="salesEditContactName" value="${escapeHtml(account.contactName || '')}"></label><label>${lang === 'en' ? 'Phone' : '电话'}<input id="salesEditPhone" inputmode="tel" value="${escapeHtml(account.phone || '')}"></label></div>
    <div class="sales-two"><label>Email<input id="salesEditEmail" type="email" value="${escapeHtml(account.email || '')}"></label><label>${lang === 'en' ? 'Website' : '网站'}<input id="salesEditWebsite" value="${escapeHtml(account.website || '')}"></label></div>
    ${canAssign ? `<label>${lang === 'en' ? 'Assigned sales representative' : '负责跟进的业务员'}<select id="salesEditAssignedUser"><option value="">${lang === 'en' ? 'Unassigned shared lead' : '公共待认领'}</option>${salesUserOptions(account.assignedUserId || '')}</select></label>` : `<div class="sales-profile-readonly"><small>${lang === 'en' ? 'Assigned sales representative' : '负责业务员'}</small><strong>${escapeHtml(account.assignedUserName || assignedUser?.name || assignedUser?.email || '—')}</strong></div>`}
    <label>${lang === 'en' ? 'Person met' : '本次／最近见到的人'}<input id="salesEditLastContact" value="${escapeHtml(account.lastContactMet || '')}"></label>
    ${salesReviewBilingualField(lang === 'en' ? 'Bilingual contact' : '联系人中英文对照', '', analysis.contactMetZh, analysis.contactMetEn)}
    <label>${lang === 'en' ? 'Who they are and meeting details' : '见到的人的情况与细节'}<textarea id="salesEditContactDetails" placeholder="${lang === 'en' ? 'Role, decision authority, interests and onsite details' : '对方职务、决策权、关注点、提出的要求和现场重要情况'}">${escapeHtml(account.lastContactDetails || '')}</textarea></label>
    ${salesReviewBilingualField(lang === 'en' ? 'Person and meeting details' : '见到的人的情况与细节', '', analysis.contactMetDetailsZh, analysis.contactMetDetailsEn)}
    <label>${lang === 'en' ? 'Products currently handled' : '客户目前在做什么产品'}<textarea id="salesEditCurrentProducts" placeholder="${lang === 'en' ? 'Brands, product categories and main business' : '品牌、产品类别、主要业务……'}">${escapeHtml(account.currentProducts || '')}</textarea></label>
    ${salesReviewBilingualField(lang === 'en' ? 'Bilingual product profile' : '主营产品中英文对照', '', analysis.currentProductsZh, analysis.currentProductsEn)}
    <fieldset class="sales-interest-field"><legend>${lang === 'en' ? 'Products of interest' : '客户对哪些产品感兴趣'}</legend><div id="salesEditInterests">${salesInterestOptions(account.interestedProducts)}</div><input id="salesEditInterestNote" value="${escapeHtml(account.interestedProductsNote || '')}" placeholder="${lang === 'en' ? 'Models, specifications or quantities' : '补充具体型号、规格或数量'}"></fieldset>
    <label>${lang === 'en' ? 'What was discussed' : '当时谈了什么情况'}<textarea id="salesEditDiscussion">${escapeHtml(account.discussionSummary || '')}</textarea></label>
    ${salesReviewBilingualField(lang === 'en' ? 'Bilingual discussion' : '沟通内容中英文对照', '', analysis.reportTextZh, analysis.reportTextEn)}
    <label>${lang === 'en' ? 'Next action' : '下一步要做什么'}<textarea id="salesEditNextAction">${escapeHtml(account.nextAction || '')}</textarea></label>
    ${salesReviewBilingualField(lang === 'en' ? 'Bilingual next action' : '下一步中英文对照', '', analysis.nextActionZh, analysis.nextActionEn)}
    <div class="sales-two"><label>${lang === 'en' ? 'Follow-up cycle (days)' : '回访周期（天）'}<input id="salesEditCadence" type="number" min="1" max="365" value="${Number(account.cadenceDays || 7)}"></label><label>${lang === 'en' ? 'Next visit' : '下次回访时间'}<input id="salesEditNextVisit" type="datetime-local" value="${escapeHtml(localDateTimeValue(account.nextVisitAt || ''))}"></label></div>
    <label>${lang === 'en' ? 'Customer notes' : '客户备注'}<textarea id="salesEditNote">${escapeHtml(account.note || '')}</textarea></label>
    <div class="sales-profile-readonly-grid">
      <div><small>${lang === 'en' ? 'Visit region' : '拜访区域'}</small><strong>${escapeHtml(salesRegionLabel(account.visitRegion) || '—')}</strong></div>
      <div><small>${lang === 'en' ? 'Route order' : '路线顺序'}</small><strong>${escapeHtml([account.visitBatch, account.visitStop ? salesRouteStopLabel(account.visitStop) : ''].filter(Boolean).join(' · ') || '—')}</strong></div>
      <div><small>${lang === 'en' ? 'Created by' : '建档人员'}</small><strong>${escapeHtml(salesSystemDataLabel(account.createdByName || createdByUser?.name || createdByUser?.email || '—'))}</strong></div>
      <div><small>${lang === 'en' ? 'Created at' : '建档时间'}</small><strong>${escapeHtml(formatMobileDateTime(account.createdAt) || '—')}</strong></div>
    </div>
  </div>`;
}

function openSalesCustomerEditDialog(accountId) {
  const account = (state.fieldSales?.accounts || []).find(item => item.id === accountId);
  if (!account) return;
  const canAssign = state.fieldSales?.canManage === true;
  const overlay = document.createElement('div');
  overlay.className = 'mobile-modal sales-profile-edit-modal';
  overlay.innerHTML = `<div class="mobile-dialog sales-profile-edit-dialog">
    <div class="dialog-head"><div><small>${lang === 'en' ? 'EDIT CUSTOMER PROFILE' : '编辑客户档案'}</small><strong>${escapeHtml(account.businessName)}</strong></div><button onclick="this.closest('.mobile-modal').remove()">×</button></div>
    <div class="sales-profile-edit-scroll">
      <div class="sales-two"><label>${lang === 'en' ? 'Store name' : '客户／门店名称'}<input id="salesEditBusinessName" value="${escapeHtml(account.businessName || '')}"></label><label>${lang === 'en' ? 'Customer type' : '客户类型'}<input id="salesEditCustomerType" value="${escapeHtml(salesCustomerTypeLabel(account.customerType || ''))}" placeholder="${lang === 'en' ? 'Tint shop, dealer…' : '贴膜店、改装店、经销商……'}"></label></div>
      <label>${lang === 'en' ? 'Address' : '门店地址'}<input id="salesEditAddress" value="${escapeHtml(account.address || '')}"></label>
      <div class="sales-two"><label>${lang === 'en' ? 'City / region' : '城市／区域'}<input id="salesEditCity" value="${escapeHtml(account.city || '')}"></label><label>${lang === 'en' ? 'Stage' : '客户阶段'}<select id="salesEditStage">${['待拜访','拜访中','持续跟进','已成交','暂不跟进'].map(value => `<option value="${value}" ${account.stage === value ? 'selected' : ''}>${escapeHtml(salesStatusLabel(value))}</option>`).join('')}</select></label></div>
      <div class="sales-two"><label>${lang === 'en' ? 'Contact name' : '联系人'}<input id="salesEditContactName" value="${escapeHtml(account.contactName || '')}"></label><label>${lang === 'en' ? 'Phone' : '电话'}<input id="salesEditPhone" inputmode="tel" value="${escapeHtml(account.phone || '')}"></label></div>
      <div class="sales-two"><label>Email<input id="salesEditEmail" type="email" value="${escapeHtml(account.email || '')}"></label><label>${lang === 'en' ? 'Website' : '网站'}<input id="salesEditWebsite" value="${escapeHtml(account.website || '')}"></label></div>
      ${canAssign ? `<label>${lang === 'en' ? 'Assigned sales representative' : '负责跟进的业务员'}<select id="salesEditAssignedUser"><option value="">${lang === 'en' ? 'Unassigned shared lead' : '公共待认领'}</option>${salesUserOptions(account.assignedUserId || '')}</select></label>` : ''}
      <label>${lang === 'en' ? 'Last person met' : '本次／最近见到的人'}<input id="salesEditLastContact" value="${escapeHtml(account.lastContactMet || '')}"></label>
      <label>${lang === 'en' ? 'Who they are and meeting details' : '见到的人的情况与细节'}<textarea id="salesEditContactDetails">${escapeHtml(account.lastContactDetails || '')}</textarea></label>
      <label>${lang === 'en' ? 'Products currently handled' : '客户目前在做什么产品'}<textarea id="salesEditCurrentProducts" placeholder="${lang === 'en' ? 'Brands, product categories and main business' : '品牌、产品类别、主要业务……'}">${escapeHtml(account.currentProducts || '')}</textarea></label>
      <fieldset class="sales-interest-field"><legend>${lang === 'en' ? 'Products of interest' : '客户对哪些产品感兴趣'}</legend><div id="salesEditInterests">${salesInterestOptions(account.interestedProducts)}</div><input id="salesEditInterestNote" value="${escapeHtml(account.interestedProductsNote || '')}" placeholder="${lang === 'en' ? 'Additional interest details' : '补充具体型号、规格或数量'}"></fieldset>
      <label>${lang === 'en' ? 'What was discussed' : '当时谈了什么情况'}<textarea id="salesEditDiscussion">${escapeHtml(account.discussionSummary || '')}</textarea></label>
      <label>${lang === 'en' ? 'Next action' : '下一步要做什么'}<textarea id="salesEditNextAction">${escapeHtml(account.nextAction || '')}</textarea></label>
      <div class="sales-two"><label>${lang === 'en' ? 'Follow-up cycle (days)' : '回访周期（天）'}<input id="salesEditCadence" type="number" min="1" max="365" value="${Number(account.cadenceDays || 7)}"></label><label>${lang === 'en' ? 'Next visit' : '下次回访时间'}<input id="salesEditNextVisit" type="datetime-local" value="${escapeHtml(localDateTimeValue(account.nextVisitAt || ''))}"></label></div>
      <label>${lang === 'en' ? 'Customer notes' : '客户备注'}<textarea id="salesEditNote">${escapeHtml(account.note || '')}</textarea></label>
    </div>
    <div class="dialog-actions"><button onclick="this.closest('.mobile-modal').remove()">${t('cancel')}</button><button class="primary" onclick="saveSalesCustomerProfile(this,'${account.id}')">${lang === 'en' ? 'Save profile' : '保存客户资料'}</button></div>
  </div>`;
  document.body.appendChild(overlay);
}

async function saveSalesCustomerProfile(button, accountId) {
  let translationReady = true;
  try {
    button.disabled = true;
    button.textContent = lang === 'en' ? 'Saving and translating…' : '正在保存并生成中英文…';
    const assigned = document.getElementById('salesEditAssignedUser');
    const body = {
      businessName:document.getElementById('salesEditBusinessName').value,
      customerType:salesCustomerTypeValue(document.getElementById('salesEditCustomerType').value),
      address:document.getElementById('salesEditAddress').value,
      city:document.getElementById('salesEditCity').value,
      stage:document.getElementById('salesEditStage').value,
      contactName:document.getElementById('salesEditContactName').value,
      phone:document.getElementById('salesEditPhone').value,
      email:document.getElementById('salesEditEmail').value,
      website:document.getElementById('salesEditWebsite').value,
      lastContactMet:document.getElementById('salesEditLastContact').value,
      lastContactDetails:document.getElementById('salesEditContactDetails').value,
      currentProducts:document.getElementById('salesEditCurrentProducts').value,
      interestedProducts:[...document.querySelectorAll('#salesEditInterests input:checked')].map(input => input.value),
      interestedProductsNote:document.getElementById('salesEditInterestNote').value,
      discussionSummary:document.getElementById('salesEditDiscussion').value,
      nextAction:document.getElementById('salesEditNextAction').value,
      cadenceDays:document.getElementById('salesEditCadence').value,
      nextVisitAt:document.getElementById('salesEditNextVisit').value,
      note:document.getElementById('salesEditNote').value
    };
    if (assigned) body.assignedUserId = assigned.value;
    state = await api(`/api/field-sales/accounts/${accountId}`, { method:'PUT', body:JSON.stringify(body) });
    user = state.user;
    if ([body.lastContactDetails, body.discussionSummary, body.nextAction].some(value => String(value || '').trim())) {
      try {
        state = await api(`/api/field-sales/accounts/${accountId}/analyze`, { method:'POST', body:'{}' });
        user = state.user;
      } catch (analysisError) {
        translationReady = false;
        console.warn('Customer profile bilingual analysis failed', analysisError);
      }
    }
    button.closest('.mobile-modal').remove();
    document.querySelector('.sales-review-modal')?.remove();
    render();
    openSalesReviewDialog(accountId);
    alert(translationReady
      ? (lang === 'en' ? 'Customer profile saved with Chinese-English translation.' : '客户资料已保存，并生成中英文对照。')
      : (lang === 'en' ? 'Customer profile saved. Translation is temporarily unavailable; please try Save again.' : '客户资料已保存；中英文对照暂时生成失败，请稍后再点一次保存。'));
  } catch (error) {
    alert(error.message || (lang === 'en' ? 'Save failed.' : '保存失败。'));
    button.disabled = false;
  }
}

function openSalesVisitEditDialog(visitId) {
  const visit = (state.fieldSales?.visits || []).find(item => item.id === visitId);
  if (!visit) return;
  const overlay = document.createElement('div');
  overlay.className = 'mobile-modal';
  overlay.innerHTML = `<div class="mobile-dialog"><div class="dialog-head"><strong>${lang === 'en' ? 'Edit visit record' : '修改本次拜访记录'}</strong><button onclick="this.closest('.mobile-modal').remove()">×</button></div>
    <label>${lang === 'en' ? 'Person met' : '本次见到的人'}<input id="salesVisitEditContact" value="${escapeHtml(visit.contactMet || '')}"></label>
    <label>${lang === 'en' ? 'Person and meeting details' : '见到的人的情况与细节'}<textarea id="salesVisitEditContactDetails">${escapeHtml(visit.contactMetDetails || '')}</textarea></label>
    <label>${lang === 'en' ? 'What was discussed' : '当时谈了什么情况'}<textarea id="salesVisitEditReport">${escapeHtml(visit.reportText || '')}</textarea></label>
    <label>${lang === 'en' ? 'Customer needs' : '客户需求'}<textarea id="salesVisitEditNeeds">${escapeHtml(visit.customerNeeds || '')}</textarea></label>
    <label>${lang === 'en' ? 'Questions / objections' : '客户关注和异议'}<textarea id="salesVisitEditObjections">${escapeHtml(visit.objections || '')}</textarea></label>
    <label>${lang === 'en' ? 'Next action' : '下一步要做什么'}<textarea id="salesVisitEditNext">${escapeHtml(visit.nextAction || '')}</textarea></label>
    <label>${lang === 'en' ? 'Outcome' : '本次结果'}<select id="salesVisitEditOutcome">${['继续跟进','已成交','送样测试','暂不跟进'].map(value => `<option ${visit.outcome === value ? 'selected' : ''}>${value}</option>`).join('')}</select></label>
    <div class="dialog-actions"><button onclick="this.closest('.mobile-modal').remove()">${t('cancel')}</button><button class="primary" onclick="saveSalesVisitEdit(this,'${visit.id}','${visit.accountId}')">${lang === 'en' ? 'Save record' : '保存本次记录'}</button></div></div>`;
  document.body.appendChild(overlay);
}

async function saveSalesVisitEdit(button, visitId, accountId) {
  try {
    button.disabled = true;
    state = await api(`/api/field-sales/visits/${visitId}`, { method:'PUT', body:JSON.stringify({
      contactMet:document.getElementById('salesVisitEditContact').value,
      contactMetDetails:document.getElementById('salesVisitEditContactDetails').value,
      reportText:document.getElementById('salesVisitEditReport').value,
      customerNeeds:document.getElementById('salesVisitEditNeeds').value,
      objections:document.getElementById('salesVisitEditObjections').value,
      nextAction:document.getElementById('salesVisitEditNext').value,
      outcome:document.getElementById('salesVisitEditOutcome').value
    }) });
    user = state.user;
    try {
      state = await api(`/api/field-sales/visits/${visitId}/analyze`, { method:'POST', body:'{}' });
      user = state.user;
    } catch (analysisError) {
      console.warn('Visit bilingual analysis failed', analysisError);
    }
    button.closest('.mobile-modal').remove();
    document.querySelector('.sales-review-modal')?.remove();
    openSalesReviewDialog(accountId);
    alert(lang === 'en' ? 'Visit record updated.' : '本次拜访记录已更新。');
  } catch (error) {
    alert(error.message || (lang === 'en' ? 'Save failed.' : '保存失败。'));
    button.disabled = false;
  }
}

function salesUserOptions(selectedId = '') {
  return (state.users || []).filter(item => item.active !== false).map(item => `<option value="${item.id}" ${item.id === selectedId ? 'selected' : ''}>${escapeHtml(item.name || item.email)}</option>`).join('');
}

function openSalesAccountDialog() {
  const sales = state.fieldSales || {};
  const overlay = document.createElement('div'); overlay.className = 'mobile-modal';
  overlay.innerHTML = `<div class="mobile-dialog"><div class="dialog-head"><strong>${lang === 'en' ? 'New field customer' : '新增业务客户'}</strong><button onclick="this.closest('.mobile-modal').remove()">×</button></div>
    <div class="sales-screenshot-import"><strong>📷 ${lang === 'en' ? 'Import from listing screenshot' : '上传客户截图自动识别'}</strong><p>${lang === 'en' ? 'Upload a Google or web listing screenshot. AI fills the form for your review.' : '上传 Google 或网页商家截图，AI 自动识别门店名称、地址和电话，保存前仍可修改。'}</p><label>${lang === 'en' ? 'Choose screenshot' : '选择客户截图'}<input id="salesScreenshot" type="file" accept="image/*" onchange="analyzeSalesCustomerScreenshot(this)"></label><span id="salesScreenshotStatus" class="hint"></span></div>
    <label>${lang === 'en' ? 'Business name' : '客户门店名称'}<input id="salesBusinessName"></label>
    <label>${lang === 'en' ? 'Address' : '门店地址'}<input id="salesAddress"></label>
    <label>${lang === 'en' ? 'Contact' : '联系人'}<input id="salesContact"></label>
    <label>${lang === 'en' ? 'Phone' : '电话'}<input id="salesPhone" inputmode="tel"></label>
    <label>Email<input id="salesEmail" type="email"></label>
    ${sales.canManage ? `<label>${lang === 'en' ? 'Salesperson' : '负责业务员'}<select id="salesAssignee">${salesUserOptions(user?.id)}</select></label>` : ''}
    <label>${lang === 'en' ? 'Visit every (days)' : '回访周期（天）'}<input id="salesCadence" type="number" min="1" value="7"></label>
    <label>${lang === 'en' ? 'Notes' : '客户备注'}<textarea id="salesNote"></textarea></label>
    <div class="dialog-actions"><button onclick="this.closest('.mobile-modal').remove()">${t('cancel')}</button><button class="primary" onclick="createSalesAccount(this)">${t('save')}</button></div></div>`;
  document.body.appendChild(overlay);
}

async function analyzeSalesCustomerScreenshot(input) {
  const file = input?.files?.[0];
  if (!file) return;
  const status = document.getElementById('salesScreenshotStatus');
  try {
    input.disabled = true;
    if (status) status.textContent = lang === 'en' ? 'Uploading and reading…' : '正在上传并识别截图…';
    const uploaded = await uploadSalesPhoto(file);
    const result = await api('/api/field-sales/accounts/extract-screenshot', { method:'POST', body:JSON.stringify({ mediaUrl:uploaded.url }) });
    const item = result.extracted || {};
    const values = {
      salesBusinessName:item.businessName,
      salesAddress:item.address,
      salesContact:item.contactName,
      salesPhone:item.phone,
      salesEmail:item.email
    };
    Object.entries(values).forEach(([id, value]) => { const field = document.getElementById(id); if (field && value) field.value = value; });
    const notes = [item.website ? `${lang === 'en' ? 'Website' : '网站'}：${item.website}` : '', item.sourceNote || ''].filter(Boolean).join('\n');
    if (notes) document.getElementById('salesNote').value = notes;
    if (status) status.textContent = lang === 'en' ? 'Recognition complete. Please verify before saving.' : '识别完成，请核对后再保存客户。';
  } catch (error) {
    if (status) status.textContent = '';
    alert(error.message || (lang === 'en' ? 'Screenshot recognition failed.' : '截图识别失败。'));
  } finally { input.disabled = false; }
}

async function createSalesAccount(button) {
  try {
    button.disabled = true;
    state = await api('/api/field-sales/accounts', { method:'POST', body:JSON.stringify({
      businessName: document.getElementById('salesBusinessName').value,
      address: document.getElementById('salesAddress').value,
      contactName: document.getElementById('salesContact').value,
      phone: document.getElementById('salesPhone').value,
      email: document.getElementById('salesEmail').value,
      assignedUserId: document.getElementById('salesAssignee')?.value || user?.id,
      cadenceDays: document.getElementById('salesCadence').value,
      note: document.getElementById('salesNote').value
    }) });
    button.closest('.mobile-modal').remove(); user = state.user; render();
  } catch (error) { alert(error.message); button.disabled = false; }
}

function openSalesDepartureDialog(accountId) {
  const account = (state.fieldSales?.accounts || []).find(item => item.id === accountId);
  if (!account) return;
  const overlay = document.createElement('div'); overlay.className = 'mobile-modal';
  overlay.innerHTML = `<div class="mobile-dialog"><div class="dialog-head"><strong>${lang === 'en' ? 'Start customer trip' : '准备出发拜访'}</strong><button onclick="this.closest('.mobile-modal').remove()">×</button></div>
    <div class="sales-departure-target"><small>${lang === 'en' ? 'TARGET CUSTOMER' : '本次目标客户'}</small><strong>${escapeHtml(account.businessName)}</strong><p>📍 ${escapeHtml(account.address)}</p></div>
    <p>${lang === 'en' ? 'The system will record this departure location and time, then compare estimated travel time with your actual arrival.' : '系统会记录本次出发位置和时间；到店打卡后自动比较预计用时与实际用时。'}</p>
    <label class="consent-row"><input id="salesTripLocationConsent" type="checkbox">${lang === 'en' ? 'I agree to use my location for this trip.' : '我同意本次行程使用手机实时定位'}</label>
    <p class="hint">${lang === 'en' ? 'Location is collected at departure and arrival only; it is not continuously tracked in the background.' : '只在出发和到店时各获取一次定位，不会在后台持续跟踪。'}</p>
    <div class="dialog-actions"><button onclick="this.closest('.mobile-modal').remove()">${t('cancel')}</button><button class="primary" onclick="startSalesTrip(this,'${account.id}')">${lang === 'en' ? 'Confirm departure' : '确认出发'}</button></div></div>`;
  document.body.appendChild(overlay);
}

function openCancelSalesTripDialog(tripId) {
  const trip = (state.fieldSales?.trips || []).find(item => item.id === tripId && item.status === '前往中');
  if (!trip) return;
  document.querySelector('.sales-trip-active.conflict')?.closest('.mobile-modal')?.remove();
  const overlay = document.createElement('div');
  overlay.className = 'mobile-modal';
  overlay.innerHTML = `<div class="mobile-dialog"><div class="dialog-head"><strong>${t('cancelTripTitle')}</strong><button onclick="this.closest('.mobile-modal').remove()">×</button></div><div class="sales-departure-target"><small>${t('activeTrip')}</small><strong>${escapeHtml(trip.businessName || '')}</strong><p>${t('tripStartedAt')} · ${escapeHtml(formatMobileDateTime(trip.departedAt) || '—')}</p></div><label>${t('cancelTripReason')}<textarea id="salesTripCancelReason" maxlength="500"></textarea></label><div class="dialog-actions"><button onclick="this.closest('.mobile-modal').remove()">${t('cancel')}</button><button class="danger-button" onclick="cancelSalesTrip(this,'${trip.id}')">${t('abandonOldTrip')}</button></div></div>`;
  document.body.appendChild(overlay);
}

function showSalesTripConflict(trip) {
  if (!trip?.id) return;
  const existingTrip = (state.fieldSales?.trips || []).find(item => item.id === trip.id);
  if (!existingTrip) state.fieldSales.trips.unshift(trip);
  const overlay = document.createElement('div');
  overlay.className = 'mobile-modal';
  overlay.innerHTML = `<div class="mobile-dialog"><div class="dialog-head"><strong>${t('activeTrip')}</strong><button onclick="this.closest('.mobile-modal').remove()">×</button></div><p>${t('activeTripConflict')}</p>${salesActiveTripCard(existingTrip || trip, true)}</div>`;
  document.body.appendChild(overlay);
}

async function cancelSalesTrip(button, tripId) {
  const reason = String(document.getElementById('salesTripCancelReason')?.value || '').trim();
  if (!reason) return alert(t('cancelTripReasonRequired'));
  const originalLabel = button.textContent;
  try {
    button.disabled = true;
    button.textContent = t('cancellingTrip');
    state = await api(`/api/field-sales/trips/${encodeURIComponent(tripId)}/cancel`, { method:'PUT', body:JSON.stringify({ reason }) });
    user = state.user;
    salesScreen = 'today';
    button.closest('.mobile-modal')?.remove();
    render();
  } catch (error) {
    alert(error.code ? t('tripCancelFailed') : (error.message || t('tripCancelFailed')));
  } finally {
    if (button.isConnected) {
      button.disabled = false;
      button.textContent = originalLabel;
    }
  }
}

async function startSalesTrip(button, accountId) {
  if (!document.getElementById('salesTripLocationConsent')?.checked) return alert(lang === 'en' ? 'Please agree to location use for this trip.' : '请先同意本次行程使用定位。');
  const originalLabel = button.textContent;
  try {
    button.disabled = true; button.textContent = t('locatingDeparture');
    const position = await getPosition();
    state = await api('/api/field-sales/trips/start', { method:'POST', body:JSON.stringify({
      accountId, locationConsent:true, lat:position.coords.latitude, lng:position.coords.longitude, accuracy:position.coords.accuracy
    }) });
    user = state.user; salesScreen = 'today'; button.closest('.mobile-modal').remove(); render();
  } catch (error) {
    if (error.code === 'ACTIVE_TRIP_EXISTS' && error.details?.activeTrip) {
      button.closest('.mobile-modal')?.remove();
      showSalesTripConflict(error.details.activeTrip);
    } else alert(error.message || t('locationFailed'));
  } finally {
    if (button.isConnected) {
      button.disabled = false;
      button.textContent = originalLabel || t('confirmDeparture');
    }
  }
}

function openSalesStartDialog(accountId) {
  const account = (state.fieldSales?.accounts || []).find(item => item.id === accountId);
  if (!account) return;
  stopSalesLiveCamera();
  salesLiveCameraFile = null;
  salesLiveCameraCapturedAt = '';
  const overlay = document.createElement('div'); overlay.className = 'mobile-modal';
  overlay.innerHTML = `<div class="mobile-dialog sales-live-checkin-dialog"><div class="dialog-head"><strong>${lang === 'en' ? 'Storefront camera' : '现场门头拍照'}</strong><button onclick="closeSalesStartDialog(this)">×</button></div>
    <p class="sales-live-customer"><b>${escapeHtml(account.businessName)}</b><span>${escapeHtml(account.address)}</span></p>
    <section class="sales-live-camera">
      <div class="sales-live-camera-stage">
        <video id="salesLiveCameraVideo" playsinline muted></video>
        <img id="salesLiveCameraPreview" alt="${lang === 'en' ? 'Live storefront capture' : '现场门店照片'}" hidden>
        <p id="salesLiveCameraPlaceholder">${lang === 'en' ? 'Take a new storefront photo here.' : '请现场拍摄门店门头。'}</p>
      </div>
      <div class="sales-live-camera-actions">
        <button id="salesOpenCameraButton" type="button" onclick="startSalesLiveCamera(this)">${lang === 'en' ? 'Open camera' : '打开相机'}</button>
        <button id="salesCaptureCameraButton" class="primary" type="button" onclick="captureSalesLivePhoto('${account.id}')" hidden>${lang === 'en' ? 'Take photo' : '拍照'}</button>
      </div>
      <small id="salesLiveCameraStatus">${lang === 'en' ? 'The photo uploads and checks you in automatically.' : '拍照后会自动上传、定位并完成到店打卡。'}</small>
    </section>
    <button class="sales-camera-cancel" type="button" onclick="closeSalesStartDialog(this)">${t('cancel')}</button></div>`;
  overlay.addEventListener('click', event => { if (event.target === overlay) closeSalesStartDialog(overlay); });
  document.body.appendChild(overlay);
}

function stopSalesLiveCamera() {
  if (salesLiveCameraStream) salesLiveCameraStream.getTracks().forEach(track => track.stop());
  salesLiveCameraStream = null;
  const video = document.getElementById('salesLiveCameraVideo');
  if (video) video.srcObject = null;
}

function closeSalesStartDialog(source) {
  stopSalesLiveCamera();
  salesLiveCameraFile = null;
  salesLiveCameraCapturedAt = '';
  const modal = source?.classList?.contains('mobile-modal') ? source : source?.closest?.('.mobile-modal');
  modal?.remove();
}

async function startSalesLiveCamera(button) {
  if (!navigator.mediaDevices?.getUserMedia) return alert(lang === 'en' ? 'This browser cannot open the live camera.' : '当前浏览器无法直接打开现场相机，请使用 Safari 或安装后的员工端。');
  try {
    if (button) button.disabled = true;
    stopSalesLiveCamera();
    salesLiveCameraStream = await navigator.mediaDevices.getUserMedia({ video:{ facingMode:{ ideal:'environment' }, width:{ ideal:1920 }, height:{ ideal:1080 } }, audio:false });
    const video = document.getElementById('salesLiveCameraVideo');
    if (!video) return stopSalesLiveCamera();
    video.srcObject = salesLiveCameraStream;
    await video.play();
    video.hidden = false;
    document.getElementById('salesLiveCameraPreview').hidden = true;
    document.getElementById('salesLiveCameraPlaceholder').hidden = true;
    document.getElementById('salesOpenCameraButton').hidden = true;
    document.getElementById('salesCaptureCameraButton').hidden = false;
    document.getElementById('salesLiveCameraStatus').textContent = lang === 'en' ? 'Camera is live. Point at the storefront and take the photo.' : '相机已打开，请对准门店后立即拍照。';
  } catch (error) {
    alert(lang === 'en' ? 'Camera permission was denied. Allow camera access in browser settings and retry.' : '无法打开相机。请在浏览器设置中允许相机权限后重试。');
    if (button) button.disabled = false;
  }
}

function captureSalesLivePhoto(accountId) {
  const video = document.getElementById('salesLiveCameraVideo');
  if (!video || !salesLiveCameraStream || !video.videoWidth) return alert(lang === 'en' ? 'Wait for the live camera image first.' : '请等待现场相机画面显示后再拍照。');
  const scale = Math.min(1, 1600 / Math.max(video.videoWidth, video.videoHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
  canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
  canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
  canvas.toBlob(async blob => {
    if (!blob) return alert(lang === 'en' ? 'The photo could not be captured. Please retry.' : '现场照片拍摄失败，请重试。');
    salesLiveCameraCapturedAt = new Date().toISOString();
    salesLiveCameraFile = new File([blob], `onsite-${Date.now()}.jpg`, { type:'image/jpeg', lastModified:Date.now() });
    const preview = document.getElementById('salesLiveCameraPreview');
    preview.src = URL.createObjectURL(blob);
    preview.hidden = false;
    video.hidden = true;
    const captureButton = document.getElementById('salesCaptureCameraButton');
    captureButton.disabled = true;
    captureButton.textContent = lang === 'en' ? 'Uploading…' : '正在自动上传…';
    document.getElementById('salesLiveCameraStatus').textContent = lang === 'en' ? 'Photo captured. Getting location and uploading…' : '照片已拍摄，正在定位并自动上传……';
    stopSalesLiveCamera();
    await startSalesVisit(captureButton, accountId, { keepProfile:true });
  }, 'image/jpeg', 0.86);
}

async function retakeSalesLivePhoto(button) {
  salesLiveCameraFile = null;
  salesLiveCameraCapturedAt = '';
  document.getElementById('salesLiveCameraPreview').hidden = true;
  document.getElementById('salesLiveCameraStatus').textContent = lang === 'en' ? 'Opening live camera…' : '正在重新打开现场相机…';
  await startSalesLiveCamera(button);
}

async function uploadSalesPhoto(file) {
  const optimized = await optimizeMobileImage(file);
  return api('/api/message-media/upload', { method:'POST', body:JSON.stringify({ name:optimized.name, type:optimized.type, dataUrl:await fileToDataUrl(optimized) }) });
}

async function startSalesVisit(button, accountId, options = {}) {
  const photo = salesLiveCameraFile;
  if (!photo) return alert(lang === 'en' ? 'Take a storefront photo first.' : '请先现场拍摄客户门店照片。');
  try {
    button.disabled = true; button.textContent = lang === 'en' ? 'Locating…' : '正在定位…';
    const position = await getPosition();
    button.textContent = lang === 'en' ? 'Uploading…' : '正在上传照片…';
    const uploaded = await uploadSalesPhoto(photo);
    state = await api('/api/field-sales/visits/start', { method:'POST', body:JSON.stringify({
      accountId, locationConsent:true, lat:position.coords.latitude, lng:position.coords.longitude,
      accuracy:position.coords.accuracy, photoUrl:uploaded.url,
      captureMode:'live-camera', capturedAt:salesLiveCameraCapturedAt,
      contactMet:document.getElementById('salesEditLastContact')?.value || '',
      contactMetDetails:document.getElementById('salesEditContactDetails')?.value || ''
    }) });
    user = state.user;
    salesActiveAccountId = accountId;
    if (options.keepProfile) {
      closeSalesStartDialog(button);
      document.querySelector('.sales-review-modal')?.remove();
      render();
      openSalesReviewDialog(accountId);
      alert(lang === 'en' ? 'Photo uploaded and visit check-in completed.' : '照片已自动上传，到店打卡已完成。');
    } else {
      salesScreen = 'execution'; closeSalesStartDialog(button); render();
    }
  } catch (error) {
    alert(error.message || t('locationFailed'));
    closeSalesStartDialog(button);
  }
}

function salesProductDatalist() {
  return `<datalist id="salesProductModels">${(state.fieldSales?.products || []).map(item =>
    `<option value="${escapeHtml(item.sku)}">${escapeHtml(item.name || '')}</option>`
  ).join('')}</datalist>`;
}

function salesTrialRowHtml(values = {}) {
  const campaign = state.fieldSales?.campaign || {};
  return `<div class="sales-trial-row">
    <label class="sales-trial-model">${lang === 'en' ? 'Product model' : '产品型号'}<input class="sales-trial-sku" list="salesProductModels" value="${escapeHtml(values.productSku || '')}" placeholder="${lang === 'en' ? 'Search or enter a model' : '搜索或直接填写型号'}"></label>
    <label>${lang === 'en' ? 'Qty' : '数量'}<input class="sales-trial-qty" type="number" min="1" value="${Number(values.quantity || 1)}"></label>
    <label>${lang === 'en' ? 'Single price' : '单卷价'}<input class="sales-trial-single" type="number" min="0" step="0.01" value="${Number(values.singlePrice ?? campaign.singlePrice ?? 800)}"></label>
    <label>${lang === 'en' ? 'Bulk qty' : '批发数量'}<input class="sales-trial-bulk-qty" type="number" min="1" value="${Number(values.bulkQuantity ?? campaign.bulkQuantity ?? 10)}"></label>
    <label>${lang === 'en' ? 'Bulk unit' : '批发单价'}<input class="sales-trial-bulk-price" type="number" min="0" step="0.01" value="${Number(values.bulkUnitPrice ?? campaign.bulkUnitPrice ?? 500)}"></label>
    <button class="sales-trial-remove" type="button" onclick="removeSalesTrialRow(this)" aria-label="${lang === 'en' ? 'Remove row' : '删除这一行'}">×</button>
  </div>`;
}

function addSalesTrialRow() {
  const rows = document.getElementById('salesTrialRows');
  if (!rows || rows.children.length >= 20) return;
  rows.insertAdjacentHTML('beforeend', salesTrialRowHtml());
}

function removeSalesTrialRow(button) {
  const rows = document.getElementById('salesTrialRows');
  button.closest('.sales-trial-row')?.remove();
  if (rows && !rows.children.length) addSalesTrialRow();
}

function readSalesTrialItems() {
  return [...document.querySelectorAll('#salesTrialRows .sales-trial-row')].map(row => ({
    productSku: row.querySelector('.sales-trial-sku')?.value.trim() || '',
    quantity: Number(row.querySelector('.sales-trial-qty')?.value || 1),
    singlePrice: Number(row.querySelector('.sales-trial-single')?.value || 0),
    bulkQuantity: Number(row.querySelector('.sales-trial-bulk-qty')?.value || 1),
    bulkUnitPrice: Number(row.querySelector('.sales-trial-bulk-price')?.value || 0)
  })).filter(item => item.productSku);
}

let salesSignatureHasInk = false;

function setupSalesSignaturePad() {
  const canvas = document.getElementById('salesCustomerSignature');
  if (!canvas) return;
  salesSignatureHasInk = false;
  const context = canvas.getContext('2d');
  context.lineWidth = 3; context.lineCap = 'round'; context.strokeStyle = '#17212b';
  let drawing = false;
  const point = event => { const rect = canvas.getBoundingClientRect(); return { x:(event.clientX - rect.left) * canvas.width / rect.width, y:(event.clientY - rect.top) * canvas.height / rect.height }; };
  canvas.addEventListener('pointerdown', event => { drawing = true; salesSignatureHasInk = true; canvas.setPointerCapture(event.pointerId); const p = point(event); context.beginPath(); context.moveTo(p.x,p.y); });
  canvas.addEventListener('pointermove', event => { if (!drawing) return; const p = point(event); context.lineTo(p.x,p.y); context.stroke(); });
  const stop = () => { drawing = false; };
  canvas.addEventListener('pointerup', stop); canvas.addEventListener('pointercancel', stop);
}

function clearSalesSignature() {
  const canvas = document.getElementById('salesCustomerSignature');
  canvas?.getContext('2d')?.clearRect(0,0,canvas.width,canvas.height); salesSignatureHasInk = false;
}

function salesSignatureFile() {
  const canvas = document.getElementById('salesCustomerSignature');
  if (!canvas || !salesSignatureHasInk) return Promise.resolve(null);
  return new Promise(resolve => canvas.toBlob(blob => resolve(blob ? new File([blob], `customer-signature-${Date.now()}.png`, { type:'image/png' }) : null), 'image/png'));
}

async function transcribeSalesVisitAudio(input) {
  const file = input?.files?.[0]; if (!file) return;
  const status = document.getElementById('salesAudioStatus');
  try {
    input.disabled = true; if (status) status.textContent = lang === 'en' ? 'Transcribing…' : '正在把拜访录音转成文字…';
    const result = await api('/api/ai-boss/transcribe', { method:'POST', body:JSON.stringify({ dataUrl:await fileToDataUrl(file), language:lang === 'en' ? 'en' : 'zh' }) });
    const report = document.getElementById('salesReportText');
    report.value = [report.value.trim(), result.text || ''].filter(Boolean).join('\n\n');
    if (status) status.textContent = lang === 'en' ? 'Transcript added below. Please verify it.' : '录音文字已填入下方，请核对和补充。';
  } catch (error) { if (status) status.textContent = ''; alert(`${t('transcribeFailed')}：${error.message}`); }
  finally { input.disabled = false; }
}

function openSalesCompleteDialog(visitId) {
  const visit = (state.fieldSales?.visits || []).find(item => item.id === visitId);
  if (!visit) return;
  const overlay = document.createElement('div'); overlay.className = 'mobile-modal';
  overlay.innerHTML = `<div class="mobile-dialog"><div class="dialog-head"><strong>${lang === 'en' ? 'Visit report' : '提交拜访结果'}</strong><button onclick="this.closest('.mobile-modal').remove()">×</button></div>
    <p><b>${escapeHtml(visit.businessName)}</b></p>
    <label>${lang === 'en' ? 'Visit audio (AI transcription)' : '拜访录音（AI 转文字）'}<input id="salesVisitAudio" type="file" accept="audio/*" capture onchange="transcribeSalesVisitAudio(this)"></label><span id="salesAudioStatus" class="hint"></span>
    <label>${lang === 'en' ? 'Visit result' : '拜访过程和结果'}<textarea id="salesReportText" placeholder="${lang === 'en' ? 'Customer needs, objections, decision maker, result…' : '客户需求、异议、决策人、沟通过程和结果…'}"></textarea></label>
    <label>${lang === 'en' ? 'Store, samples, and delivery photos' : '门店、样品和放货现场照片（可多选）'}<input id="salesEvidencePhotos" type="file" accept="image/*" multiple></label>
    <label>${lang === 'en' ? 'Outcome' : '本次结果'}<select id="salesOutcome"><option>继续跟进</option><option>已送试用</option><option>有采购意向</option><option>已成交</option><option>暂不需要</option></select></label>
    <label>${lang === 'en' ? 'Next action' : '下一步动作'}<textarea id="salesNextAction"></textarea></label>
    <label>${lang === 'en' ? 'Next visit' : '下次回访时间'}<input id="salesNextVisit" type="datetime-local" value="${localDateTimeValue()}"></label>
    <label class="consent-row"><input id="salesTrialDelivered" type="checkbox" onchange="document.getElementById('salesTrialFields').classList.toggle('hidden',!this.checked)">${lang === 'en' ? 'Trial roll delivered' : '本次已交付试用膜'}</label>
    <div id="salesTrialFields" class="hidden">${salesProductDatalist()}<div class="sales-trial-head"><strong>${lang === 'en' ? 'Trial products and pricing' : '试用型号与对应价格'}</strong><button type="button" onclick="addSalesTrialRow()">＋ ${lang === 'en' ? 'Add model' : '增加型号'}</button></div>
      <div id="salesTrialRows">${salesTrialRowHtml()}</div>
      <div class="sales-consignment-fields"><label>${lang === 'en' ? 'Amount paid now' : '本次已收款'}<input id="salesAmountPaid" type="number" min="0" step="0.01" value="0"></label><label>${lang === 'en' ? 'Balance due date' : '欠款到期时间'}<input id="salesPaymentDueAt" type="datetime-local" value="${localDateTimeValue(new Date(Date.now()+7*86400000).toISOString())}"></label><label>${lang === 'en' ? 'Received by' : '客户签收人'}<input id="salesSignedBy" placeholder="${lang === 'en' ? 'Customer name' : '客户姓名'}"></label></div>
      <div class="sales-signature-box"><div><strong>${lang === 'en' ? 'Customer signature' : '客户手写签名'}</strong><button type="button" onclick="clearSalesSignature()">${lang === 'en' ? 'Clear' : '清除'}</button></div><p>${lang === 'en' ? 'I acknowledge receipt of the listed products and agreed prices.' : '英文签收说明：客户确认收到上述产品，并认可所列数量与约定价格。'}</p><canvas id="salesCustomerSignature" width="600" height="180"></canvas></div>
    </div>
    <p class="hint">${lang === 'en' ? 'The report is saved immediately. AI bilingual analysis is queued when configured.' : '提交后立即保存；已配置 AI 时会进入中英文分析队列。'}</p>
    <div class="dialog-actions"><button onclick="this.closest('.mobile-modal').remove()">${t('cancel')}</button><button class="primary" onclick="completeSalesVisit(this,'${visit.id}')">${lang === 'en' ? 'Submit result' : '提交结果'}</button></div></div>`;
  document.body.appendChild(overlay); setupSalesSignaturePad();
}

async function completeSalesVisit(button, visitId) {
  try {
    const trialDelivered = document.getElementById('salesTrialDelivered').checked;
    const trialItems = readSalesTrialItems();
    if (trialDelivered && !trialItems.length) {
      return alert(lang === 'en' ? 'Add at least one trial product model.' : '请至少填写一个试用产品型号。');
    }
    button.disabled = true;
    button.textContent = lang === 'en' ? 'Uploading…' : '正在保存现场资料…';
    const evidencePhotoUrls = [];
    for (const file of [...(document.getElementById('salesEvidencePhotos')?.files || [])].slice(0,12)) {
      const uploaded = await uploadSalesPhoto(file); evidencePhotoUrls.push(uploaded.url);
    }
    let signatureUrl = '';
    if (trialDelivered) {
      const signature = await salesSignatureFile();
      if (!signature) { button.disabled = false; button.textContent = lang === 'en' ? 'Submit result' : '提交结果'; return alert(lang === 'en' ? 'Ask the customer to sign before submitting.' : '请客户先在签名框手写签名。'); }
      signatureUrl = (await uploadSalesPhoto(signature)).url;
    }
    state = await api(`/api/field-sales/visits/${visitId}/complete`, { method:'PUT', body:JSON.stringify({
      reportText:document.getElementById('salesReportText').value,
      outcome:document.getElementById('salesOutcome').value,
      nextAction:document.getElementById('salesNextAction').value,
      nextVisitAt:document.getElementById('salesNextVisit').value,
      trialDelivered,
      trialItems,
      evidencePhotoUrls,
      amountPaid:Number(document.getElementById('salesAmountPaid')?.value || 0),
      paymentDueAt:document.getElementById('salesPaymentDueAt')?.value || '',
      signedBy:document.getElementById('salesSignedBy')?.value || '',
      signatureUrl
    }) });
    user = state.user; button.closest('.mobile-modal')?.remove(); render();
    const savedVisit = (state.fieldSales?.visits || []).find(item => item.id === visitId);
    if (savedVisit?.aiStatus === '待分析') {
      api(`/api/field-sales/visits/${visitId}/analyze`, { method:'POST', body:'{}' })
        .then(next => { state = next; user = state.user; render(); })
        .catch(() => sync({ force:true }));
    }
  } catch (error) { alert(error.message); button.disabled = false; }
}

function openSalesDailyReport() {
  const overlay = document.createElement('div'); overlay.className = 'mobile-modal';
  overlay.innerHTML = `<div class="mobile-dialog"><div class="dialog-head"><strong>${lang === 'en' ? 'Daily sales report' : '业务员工作日报'}</strong><button onclick="this.closest('.mobile-modal').remove()">×</button></div>
    <label>${lang === 'en' ? 'Today summary' : '今天完成了什么'}<textarea id="salesDailySummary"></textarea></label>
    <label>${lang === 'en' ? 'Problems / support needed' : '客户问题／需要公司协助'}<textarea id="salesDailyBlockers"></textarea></label>
    <label>${lang === 'en' ? 'Tomorrow plan' : '下一步计划'}<textarea id="salesDailyPlan"></textarea></label>
    <div class="dialog-actions"><button onclick="this.closest('.mobile-modal').remove()">${t('cancel')}</button><button class="primary" onclick="submitSalesDailyReport(this)">${t('save')}</button></div></div>`;
  document.body.appendChild(overlay);
}

async function submitSalesDailyReport(button) {
  try {
    button.disabled = true;
    state = await api('/api/field-sales/daily-reports', { method:'POST', body:JSON.stringify({
      summary:document.getElementById('salesDailySummary').value,
      blockers:document.getElementById('salesDailyBlockers').value,
      plan:document.getElementById('salesDailyPlan').value
    }) });
    user = state.user; button.closest('.mobile-modal')?.remove(); render();
    const report = (state.fieldSales?.dailyReports || []).find(item => item.userId === user?.id);
    if (report?.aiStatus === '待分析') {
      api(`/api/field-sales/daily-reports/${report.id}/analyze`, { method:'POST', body:'{}' })
        .then(next => { state = next; user = state.user; render(); })
        .catch(() => sync({ force:true }));
    }
  } catch (error) { alert(error.message); button.disabled = false; }
}

function clockHtml() {
  const records = state.clockRecords || [];
  return `<div class="panel">
    <div class="panel-head">${t('mobileClock')}</div>
    <div class="panel-body">
      <label class="consent-row"><input id="locationConsent" type="checkbox" />${t('clockConsent')}</label>
      <p class="hint">${t('clockPrivacy')}</p>
      <div class="clock-actions">
        <button class="clock-in" onclick="clock('in')">${t('clockIn')}</button>
        <button class="clock-out" onclick="clock('out')">${t('clockOut')}</button>
      </div>
      <p class="hint">${t('clockBrowserHint')}</p>
    </div>
  </div>
  <div class="panel">
    <div class="panel-head">${t('clockRecords')}</div>
    ${records.length ? records.map(clockRecordHtml).join('') : `<div class="row"><span>${t('noClockRecords')}</span></div>`}
  </div>`;
}

function supervisionHtml() {
  const tasks = state.aiBossTasks || [];
  return `<section class="supervision-hero">
    <div><small>QUaD AI</small><h2>${t('supervisionTitle')}</h2><p>${t('releaseToCreate')}</p></div>
    <select id="supervisionProvider" aria-label="AI Provider"><option value="deepseek">DeepSeek</option><option value="openai">OpenAI</option></select>
    <button id="supervisionVoiceButton" class="supervision-voice" onpointerdown="startSupervisionVoice(event)" onpointerup="stopSupervisionVoice(event)" onpointercancel="stopSupervisionVoice(event)">🎙️ <strong>${t('holdToSpeak')}</strong></button>
    <button class="supervision-manual" onclick="manualSupervisionTask()">＋ ${t('manualAssignment')}</button>
    <div id="supervisionStatus" class="hint"></div>
  </section>
  <div class="supervision-list">${tasks.length ? tasks.map(supervisionTaskHtml).join('') : `<div class="panel-body hint">${t('noSupervisionTasks')}</div>`}</div>`;
}

function supervisionTaskIsOverdue(task) {
  const dueTime = new Date(task?.dueAt || '').getTime();
  const createdTime = new Date(task?.createdAt || '').getTime();
  if (!Number.isFinite(dueTime) || (Number.isFinite(createdTime) && dueTime < createdTime)) return false;
  return !['已完成','已取消','completed','cancelled','canceled'].includes(String(task.status || '').toLowerCase()) && dueTime < Date.now();
}

function supervisionTaskDueLabel(task) {
  const dueTime = new Date(task?.dueAt || '').getTime();
  const createdTime = new Date(task?.createdAt || '').getTime();
  if (!Number.isFinite(dueTime) || (Number.isFinite(createdTime) && dueTime < createdTime)) return '原自动时间无效，请重新设置';
  return formatMobileDateTime(task.dueAt) || '—';
}

function checkSupervisionReminder(options = {}) {
  if (!state?.aiBossTasks || document.hidden || !user?.id) return;
  const completedStatuses = ['已完成','已取消','待验收','completed','cancelled','canceled'];
  const candidates = state.aiBossTasks.filter(task => task.assigneeUserId === user.id && !completedStatuses.includes(String(task.status || '').toLowerCase()));
  if (!candidates.length || document.querySelector('.supervision-reminder.open')) return;
  const timeKey = `filmShopCloud.aiBossReminder.${user.id}`;
  const overdue = candidates.some(supervisionTaskIsOverdue);
  const interval = overdue ? 60 * 60 * 1000 : 2 * 60 * 60 * 1000;
  if (!options.force && Date.now() - Number(localStorage.getItem(timeKey) || 0) < interval) return;
  const sorted = [...candidates].sort((a,b) => Number(supervisionTaskIsOverdue(b)) - Number(supervisionTaskIsOverdue(a)) || String(a.dueAt || '').localeCompare(String(b.dueAt || '')));
  const taskKey = `filmShopCloud.aiBossReminder.lastTask.${user.id}`;
  const previousIndex = sorted.findIndex(task => task.id === (localStorage.getItem(taskKey) || ''));
  const task = sorted[previousIndex >= 0 ? (previousIndex + 1) % sorted.length : 0];
  const position = sorted.findIndex(row => row.id === task.id) + 1;
  let overlay = document.querySelector('.supervision-reminder');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.className = 'supervision-reminder';
    document.body.appendChild(overlay);
  }
  overlay.innerHTML = `<div class="supervision-reminder-card"><div class="supervision-reminder-icon">🧠</div><small>智能督办提醒 · ${supervisionTaskIsOverdue(task) ? '任务已逾期（每1小时提醒）' : `未完成任务（每2小时提醒 · ${position}/${sorted.length}）`}</small><h2>${escapeHtml(task.title || '')}</h2><p>${escapeHtml(task.description || '')}</p><time>截止：${escapeHtml(supervisionTaskDueLabel(task))}</time><footer><button onclick="closeSupervisionReminder()">稍后提醒</button><button class="primary" onclick="openSupervisionReminderTask()">立即处理</button></footer></div>`;
  overlay.classList.add('open');
  localStorage.setItem(timeKey, String(Date.now()));
  localStorage.setItem(taskKey, task.id);
}

function closeSupervisionReminder() { document.querySelector('.supervision-reminder')?.classList.remove('open'); }
function openSupervisionReminderTask() { closeSupervisionReminder(); setTab('supervision'); }
function checkSupervisionReminderAfterActivity() {
  if (!token || Date.now() - supervisionReminderActivityCheckAt < 60000) return;
  supervisionReminderActivityCheckAt = Date.now();
  checkSupervisionReminder();
}
function startSupervisionReminderLoop() {
  if (!supervisionReminderTimer) supervisionReminderTimer = setInterval(checkSupervisionReminder, 60000);
  if (!user?.id || supervisionReminderSessionUserId === user.id) return;
  supervisionReminderSessionUserId = user.id;
  setTimeout(() => checkSupervisionReminder({ force:true }), 800);
}
function stopSupervisionReminderLoop() {
  if (supervisionReminderTimer) clearInterval(supervisionReminderTimer);
  supervisionReminderTimer = null;
  supervisionReminderSessionUserId = '';
  supervisionReminderActivityCheckAt = 0;
  closeSupervisionReminder();
}

function supervisionTaskHtml(task) {
  const isManager = ['owner', 'manager'].includes(user?.role);
  const isAssignee = task.assigneeUserId === user?.id;
  const isCreator = task.createdByUserId === user?.id;
  const actions = [];
  if (task.status === '待接单' && (isAssignee || isManager)) actions.push(`<button onclick="updateSupervisionTask('${task.id}','accept')">接单</button>`);
  if (!['已完成','已取消','待验收'].includes(task.status) && (isAssignee || isManager)) {
    actions.push(`<button onclick="supervisionProgress('${task.id}')">报进度</button>`);
    actions.push(`<button onclick="supervisionResult('${task.id}')">交结果</button>`);
  }
  if (task.status === '待验收' && (isCreator || isManager)) {
    actions.push(`<button onclick="updateSupervisionTask('${task.id}','approve','',{qualityScore:90})">验收通过</button>`);
    actions.push(`<button onclick="supervisionReject('${task.id}')">退回</button>`);
  }
  return `<article class="supervision-card"><header><span>${escapeHtml(task.status || '')}</span><b>${escapeHtml(task.priority || '普通')}</b></header><h3>${escapeHtml(task.title || '')}</h3><p>${escapeHtml(task.description || '')}</p><dl><div><dt>负责人</dt><dd>${escapeHtml(task.assigneeName || '')}</dd></div><div><dt>截止</dt><dd>${escapeHtml(supervisionTaskDueLabel(task))}</dd></div><div><dt>进度</dt><dd>${Number(task.progress || 0)}%</dd></div></dl>${task.acceptanceCriteria ? `<aside><strong>验收：</strong>${escapeHtml(task.acceptanceCriteria)}</aside>` : ''}${task.result ? `<aside><strong>结果：</strong>${escapeHtml(task.result)}</aside>` : ''}<footer>${actions.join('')}</footer></article>`;
}

function formatMobileDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString(lang === 'en' ? 'en-US' : 'zh-CN', { timeZone: APP_TIMEZONE, month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit' });
}

async function startSupervisionVoice(event) {
  event?.preventDefault();
  if (supervisionRecorder?.state === 'recording') return;
  try {
    supervisionStopRequested = false;
    supervisionRecordingStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    supervisionAudioChunks = [];
    supervisionRecorder = new MediaRecorder(supervisionRecordingStream);
    supervisionRecorder.ondataavailable = item => { if (item.data?.size) supervisionAudioChunks.push(item.data); };
    supervisionRecorder.onstop = processSupervisionRecording;
    supervisionRecorder.start();
    if (supervisionStopRequested) supervisionRecorder.stop();
    document.getElementById('supervisionVoiceButton')?.classList.add('recording');
    const status = document.getElementById('supervisionStatus'); if (status) status.textContent = t('recording');
  } catch { alert(t('micDenied')); }
}

function stopSupervisionVoice(event) {
  event?.preventDefault();
  supervisionStopRequested = true;
  if (supervisionRecorder?.state === 'recording') supervisionRecorder.stop();
}

async function processSupervisionRecording() {
  const stream = supervisionRecordingStream;
  supervisionRecordingStream = null;
  stream?.getTracks().forEach(track => track.stop());
  const type = supervisionAudioChunks[0]?.type || 'audio/webm';
  const blob = new Blob(supervisionAudioChunks, { type });
  supervisionRecorder = null; supervisionAudioChunks = [];
  document.getElementById('supervisionVoiceButton')?.classList.remove('recording');
  if (!blob.size) return;
  if (blob.size > 12 * 1024 * 1024) return alert(t('voiceLimit'));
  const status = document.getElementById('supervisionStatus'); if (status) status.textContent = t('aiProcessing');
  try {
    const transcription = await api('/api/ai-boss/transcribe', { method:'POST', body:JSON.stringify({ dataUrl:await fileToDataUrl(blob), language:lang === 'en' ? 'en' : 'zh' }) });
    await analyzeSupervisionText(transcription.text);
  } catch (error) { alert(`${t('transcribeFailed')}：${error.message}`); if (status) status.textContent = ''; }
}

async function manualSupervisionTask() {
  const text = prompt(lang === 'en' ? 'Describe the task:' : '请说清楚或输入要交办的事情：');
  if (String(text || '').trim()) await analyzeSupervisionText(String(text).trim());
}

async function analyzeSupervisionText(text) {
  const provider = document.getElementById('supervisionProvider')?.value || 'deepseek';
  const status = document.getElementById('supervisionStatus'); if (status) status.textContent = t('aiProcessing');
  try {
    const result = await api('/api/ai-boss/draft', { method:'POST', body:JSON.stringify({ text, provider }) });
    openSupervisionDraft(result.draft || {}, result.sourceText || text, result.provider || provider);
  } catch (error) { alert(`${t('draftFailed')}：${error.message}`); }
  finally { if (status) status.textContent = ''; }
}

function supervisionUserOptions(selectedId) {
  return (state.users || []).filter(item => item.active !== false).map(item => `<option value="${item.id}" ${item.id === selectedId ? 'selected' : ''}>${escapeHtml(item.name || item.email)}</option>`).join('');
}

function localDateTimeValue(value) {
  const proposed = value ? new Date(value) : new Date('');
  const fallback = new Date(Date.now() + 24 * 60 * 60 * 1000); fallback.setHours(17,0,0,0);
  const date = Number.isFinite(proposed.getTime()) && proposed.getTime() > Date.now() ? proposed : fallback;
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone:APP_TIMEZONE, year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23' }).formatToParts(date).reduce((result,item)=>(result[item.type]=item.value,result),{});
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

function openSupervisionDraft(draft, sourceText, provider) {
  const minimumDue = localDateTimeValue(new Date(Date.now() + 60 * 1000).toISOString());
  const overlay = document.createElement('div'); overlay.className = 'mobile-modal';
  overlay.innerHTML = `<div class="mobile-dialog"><div class="dialog-head"><strong>AI 任务确认单</strong><button onclick="this.closest('.mobile-modal').remove()">×</button></div><p class="hint">${provider === 'openai' ? 'OpenAI' : 'DeepSeek'} 已整理，请确认后再正式派单。</p>
    <label>任务标题<input id="supervisionTitle" value="${escapeHtml(draft.title || '')}"></label>
    <label>具体要求<textarea id="supervisionDescription">${escapeHtml(draft.description || sourceText || '')}</textarea></label>
    <label>负责人<select id="supervisionAssignee"><option value="">请选择</option>${supervisionUserOptions(draft.assigneeUserId || '')}</select></label>
    <label>截止时间<input id="supervisionDueAt" type="datetime-local" min="${minimumDue}" value="${localDateTimeValue(draft.dueAt)}"></label>
    <label>优先级<select id="supervisionPriority">${['低','普通','高','紧急'].map(item=>`<option ${item===(draft.priority||'普通')?'selected':''}>${item}</option>`).join('')}</select></label>
    <label>验收标准<textarea id="supervisionCriteria">${escapeHtml(draft.acceptanceCriteria || '')}</textarea></label>
    <input id="supervisionSourceText" type="hidden" value="${escapeHtml(sourceText || '')}"><input id="supervisionDifficulty" type="hidden" value="${Number(draft.difficulty || 3)}">
    <div class="dialog-actions"><button onclick="this.closest('.mobile-modal').remove()">${t('cancel')}</button><button class="primary-inline" onclick="submitSupervisionDraft(this)">确认派单</button></div></div>`;
  document.body.appendChild(overlay);
}

async function submitSupervisionDraft(button) {
  const overlay = button.closest('.mobile-modal'); const value = id => String(overlay.querySelector(`#${id}`)?.value || '').trim();
  try {
    button.disabled = true;
    await api('/api/ai-boss/tasks', { method:'POST', body:JSON.stringify({ title:value('supervisionTitle'), description:value('supervisionDescription'), sourceText:value('supervisionSourceText'), assigneeUserId:value('supervisionAssignee'), dueAt:value('supervisionDueAt'), priority:value('supervisionPriority'), difficulty:Number(value('supervisionDifficulty') || 3), acceptanceCriteria:value('supervisionCriteria'), reminderHours:2 }) });
    overlay.remove(); state = await api('/api/mobile/bootstrap'); renderAuth(); render();
  } catch (error) { alert(error.message); button.disabled = false; }
}

async function updateSupervisionTask(id, action, note = '', extra = {}) {
  try { await api(`/api/ai-boss/tasks/${encodeURIComponent(id)}`, { method:'PUT', body:JSON.stringify({ action, note, ...extra }) }); state = await api('/api/mobile/bootstrap'); renderAuth(); render(); } catch (error) { alert(error.message); }
}
function supervisionProgress(id) { const progress=prompt('当前完成进度（1-99）：'); if(progress===null)return; const note=prompt('已经完成什么、下一步做什么：')||''; if(note) updateSupervisionTask(id,'progress',note,{progress:Number(progress)}); }
function supervisionResult(id) { const note=prompt('请提交最终结果和证据说明：')||''; if(note) updateSupervisionTask(id,'result',note); }
function supervisionReject(id) { const note=prompt('请说明退回原因和需要继续完成的内容：')||''; if(note) updateSupervisionTask(id,'reject',note); }

function clockRecordHtml(item) {
  const mapUrl = item.mapUrl || `https://www.google.com/maps?q=${encodeURIComponent(`${item.lat},${item.lng}`)}`;
  const address = item.address || `${Number(item.lat || 0).toFixed(6)}, ${Number(item.lng || 0).toFixed(6)}`;
  const hasDistance = Number.isFinite(Number(item.officeDistanceMeters));
  const matchText = hasDistance
    ? `${item.officeMatched ? t('insideOffice') : t('outsideOffice')}${item.officeLocationName ? ` · ${item.officeLocationName}` : ''} · ${t('distanceOffice')} ${Number(item.officeDistanceMeters).toLocaleString()} ${t('meter')}`
    : t('distanceUnknown');
  const matchClass = item.officeMatched ? 'approved' : 'rejected';
  return `<div class="row"><div>
    <strong>${escapeHtml(item.userName)} · ${item.type === 'in' ? t('clockInShort') : t('clockOutShort')}</strong>
    <span>${fmtDateTime(item.at)} · ${t('accuracy')} ${item.accuracy || 0}m</span>
    <span>${escapeHtml(address)}</span>
    <span><span class="status ${matchClass}">${escapeHtml(matchText)}</span></span>
    <span><a href="${mapUrl}" target="_blank" rel="noopener">${t('viewMap')}</a></span>
  </div></div>`;
}

function getPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error(t('noGeolocation')));
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
  });
}

async function clock(type) {
  try {
    const consent = document.getElementById('locationConsent')?.checked;
    if (!consent) {
      alert(t('needConsent'));
      return;
    }
    const pos = await getPosition();
    state = await api('/api/mobile/clock', {
      method: 'POST',
      body: JSON.stringify({
        type,
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
        locationConsent: true
      })
    });
    renderAuth();
    render();
    alert(type === 'in' ? t('clockInSuccess') : t('clockOutSuccess'));
  } catch (err) {
    alert(err.message || t('locationFailed'));
  }
}

function leaveHtml() {
  saveLeaveDraft();
  const requests = state.leaveRequests || [];
  return `<div class="panel">
    <div class="panel-head">${t('submitLeave')}</div>
    <div class="panel-body">
      <label>${t('leaveType')}<select id="leaveType" onchange="saveLeaveDraft(); markUserInput();">${leaveTypeOptions(leaveDraftValue('leaveType', '事假'))}</select></label>
      <label>${t('startDate')}<input id="startDate" type="date" value="${escapeHtml(leaveDraftValue('startDate'))}" oninput="saveLeaveDraft(); markUserInput();" onchange="saveLeaveDraft(); markUserInput();" /></label>
      <label>${t('startTime')}<input id="startTime" type="time" value="${escapeHtml(leaveDraftValue('startTime'))}" oninput="saveLeaveDraft(); markUserInput();" onchange="saveLeaveDraft(); markUserInput();" /></label>
      <label>${t('endDate')}<input id="endDate" type="date" value="${escapeHtml(leaveDraftValue('endDate'))}" oninput="saveLeaveDraft(); markUserInput();" onchange="saveLeaveDraft(); markUserInput();" /></label>
      <label>${t('endTime')}<input id="endTime" type="time" value="${escapeHtml(leaveDraftValue('endTime'))}" oninput="saveLeaveDraft(); markUserInput();" onchange="saveLeaveDraft(); markUserInput();" /></label>
      <label>${t('leaveHours')}<input id="hours" type="number" step="0.5" min="0.5" value="${escapeHtml(leaveDraftValue('hours'))}" oninput="saveLeaveDraft(); markUserInput();" onchange="saveLeaveDraft(); markUserInput();" /></label>
      <label>${t('reason')}<textarea id="reason" placeholder="${t('reasonPlaceholder')}" oninput="saveLeaveDraft(); markUserInput();" oncompositionstart="markUserInput();" oncompositionend="saveLeaveDraft(); markUserInput();">${escapeHtml(leaveDraftValue('reason'))}</textarea></label>
      <button class="primary" onclick="submitLeave()">${t('submitLeave')}</button>
    </div>
  </div>
  <div class="panel">
    <div class="panel-head">${state.canApproveLeave ? t('leaveApprovals') : t('myLeaveRecords')}</div>
    ${requests.length ? requests.map(leaveItemHtml).join('') : `<div class="row"><span>${t('noLeaveRecords')}</span></div>`}
  </div>`;
}

function leaveItemHtml(item) {
  const statusClass = item.status === '已批准' ? 'approved' : item.status === '已拒绝' ? 'rejected' : 'pending';
  const approve = state.canApproveLeave && item.status === '待审批'
    ? `<div class="approve-grid"><button onclick="reviewLeave('${item.id}', '已批准')">${t('approve')}</button><button onclick="reviewLeave('${item.id}', '已拒绝')">${t('reject')}</button></div>`
    : '';
  return `<div class="row"><div style="width:100%">
    <strong>${escapeHtml(item.userName)} · ${escapeHtml(translateLeaveType(item.leaveType || '请假'))} <span class="status ${statusClass}">${escapeHtml(translateStatus(item.status))}</span></strong>
    <span>${escapeHtml(item.startDate)} ${escapeHtml(item.startTime || '')} ${t('to')} ${escapeHtml(item.endDate)} ${escapeHtml(item.endTime || '')} · ${Number(item.hours || 0)} ${t('hoursUnit')}</span>
    <span>${escapeHtml(item.reason || '')}</span>
    ${item.reviewedBy ? `<span>${t('reviewedBy')}${escapeHtml(item.reviewedBy)} ${item.reviewNote ? `· ${escapeHtml(item.reviewNote)}` : ''}</span>` : ''}
    ${approve}
  </div></div>`;
}

async function submitLeave() {
  try {
    saveLeaveDraft();
    state = await api('/api/mobile/leave', {
      method: 'POST',
      body: JSON.stringify({
        leaveType: document.getElementById('leaveType').value,
        startDate: document.getElementById('startDate').value,
        startTime: document.getElementById('startTime').value,
        endDate: document.getElementById('endDate').value,
        endTime: document.getElementById('endTime').value,
        hours: document.getElementById('hours').value,
        reason: document.getElementById('reason').value
      })
    });
    clearLeaveDraft();
    lastUserInputAt = 0;
    renderAuth();
    render({ preserveActiveInput: false });
    alert(t('leaveSubmitted'));
  } catch (err) {
    alert(err.message);
  }
}

async function reviewLeave(id, status) {
  const reviewNote = prompt(`${t('reviewNotePrompt')}${translateStatus(status)}`) || '';
  try {
    state = await api(`/api/mobile/leave/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify({ status, reviewNote })
    });
    renderAuth();
    render();
  } catch (err) {
    alert(err.message);
  }
}

function reimbursementCategoryOptions(selected = '') {
  const options = lang === 'zh'
    ? ['交通/汽油', '停车/过路费', '餐饮', '办公用品', '工具/材料', '差旅/住宿', '广告/推广', '其他']
    : ['Transportation / Gas', 'Parking / Tolls', 'Meals', 'Office Supplies', 'Tools / Materials', 'Travel / Lodging', 'Advertising', 'Other'];
  return `<option value="">${lang === 'zh' ? '请选择' : 'Select'}</option>` + options.map(label => `<option value="${escapeHtml(label)}" ${label === selected ? 'selected' : ''}>${escapeHtml(label)}</option>`).join('');
}

function reimbursementStatus(value) {
  if (lang === 'zh') return value;
  return { '待审批': 'Pending', '已批准': 'Approved', '已驳回': 'Rejected', '已报销': 'Reimbursed' }[value] || value;
}

function reimbursementStatusClass(value) {
  return value === '已批准' || value === '已报销' ? 'approved' : value === '已驳回' ? 'rejected' : 'pending';
}

function reimbursementHtml() {
  saveReimbursementDraft();
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: APP_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const claims = state.reimbursements || [];
  const form = state.canCreateReimbursements ? `<div class="panel">
    <div class="panel-head">${t('submitClaim')}</div>
    <div class="panel-body reimbursement-form">
      <label>${t('expenseDate')}<input id="claimDate" type="date" value="${escapeHtml(reimbursementDraftValue('claimDate', today))}" oninput="saveReimbursementDraft(); markUserInput()"></label>
      <label>${t('category')}<select id="claimCategory" onchange="saveReimbursementDraft(); markUserInput()">${reimbursementCategoryOptions(reimbursementDraftValue('claimCategory'))}</select></label>
      <label>${t('vendor')}<input id="claimVendor" value="${escapeHtml(reimbursementDraftValue('claimVendor'))}" oninput="saveReimbursementDraft(); markUserInput()"></label>
      <label>${t('purpose')}<textarea id="claimPurpose" oninput="saveReimbursementDraft(); markUserInput()">${escapeHtml(reimbursementDraftValue('claimPurpose'))}</textarea></label>
      <label>${t('amount')}<input id="claimAmount" type="number" min="0.01" step="0.01" inputmode="decimal" value="${escapeHtml(reimbursementDraftValue('claimAmount'))}" oninput="saveReimbursementDraft(); markUserInput()"></label>
      <label>${t('paymentMethod')}<input id="claimPaymentMethod" value="${escapeHtml(reimbursementDraftValue('claimPaymentMethod'))}" oninput="saveReimbursementDraft(); markUserInput()"></label>
      <div class="reimbursement-upload"><label for="claimReceipts">📷 ${t('receipt')}</label><span class="hint">${t('receiptHint')}</span><input id="claimReceipts" type="file" accept="image/*,.pdf,application/pdf" capture="environment" multiple onchange="uploadReimbursementAttachments(this)"></div>
      <div id="claimReceiptList" class="receipt-list">${reimbursementAttachmentListHtml()}</div>
      <label>${t('claimNotes')}<textarea id="claimNotes" oninput="saveReimbursementDraft(); markUserInput()">${escapeHtml(reimbursementDraftValue('claimNotes'))}</textarea></label>
      <button id="submitClaimButton" class="primary" onclick="submitReimbursement()">${t('submitClaim')}</button>
    </div>
  </div>` : `<div class="panel"><div class="panel-body hint">${t('noClaimPermission')}</div></div>`;
  return `${form}<div class="panel"><div class="panel-head">${t('myClaims')}</div>${claims.length ? claims.map(reimbursementItemHtml).join('') : `<div class="row"><span>${t('noClaims')}</span></div>`}</div>`;
}

function reimbursementAttachmentListHtml() {
  return reimbursementAttachments.map((file, index) => `<div class="receipt-item"><span>📎 ${escapeHtml(file.name || t('receipt'))}</span><button type="button" onclick="removeReimbursementAttachment(${index})">×</button></div>`).join('');
}

function reimbursementItemHtml(item) {
  return `<div class="row"><div style="width:100%"><strong>${escapeHtml(item.reimbursementNo || '')} <span class="status ${reimbursementStatusClass(item.status)}">${escapeHtml(reimbursementStatus(item.status))}</span></strong><span>${escapeHtml(item.date || '')} · ${escapeHtml(item.category || '')}${item.vendor ? ` · ${escapeHtml(item.vendor)}` : ''}</span><span>${escapeHtml(item.purpose || '')}</span><div style="display:flex;justify-content:space-between;align-items:center;margin-top:7px"><strong class="claim-amount">$${Number(item.amount || 0).toFixed(2)}</strong><span>${(item.attachments || []).length} ${t('receiptCount')}</span></div></div></div>`;
}

function removeReimbursementAttachment(index) {
  reimbursementAttachments = reimbursementAttachments.filter((_, itemIndex) => itemIndex !== index);
  const list = document.getElementById('claimReceiptList');
  if (list) list.innerHTML = reimbursementAttachmentListHtml();
}

async function uploadReimbursementAttachments(input) {
  const files = [...(input?.files || [])];
  if (!files.length) return;
  try {
    input.disabled = true;
    for (let file of files) {
      if (String(file.type || '').startsWith('image/')) file = await optimizeMobileImage(file);
      if (file.size > 5 * 1024 * 1024) throw new Error(t('receiptHint'));
      const uploaded = await api('/api/reimbursement-media/upload', {
        method: 'POST',
        body: JSON.stringify({ name: file.name, type: file.type || 'application/octet-stream', dataUrl: await fileToDataUrl(file) })
      });
      reimbursementAttachments.push({ name: uploaded.name, type: uploaded.type, url: uploaded.url });
    }
    const list = document.getElementById('claimReceiptList');
    if (list) list.innerHTML = reimbursementAttachmentListHtml();
  } catch (err) {
    alert(err.message);
  } finally {
    input.disabled = false;
    input.value = '';
  }
}

async function submitReimbursement() {
  saveReimbursementDraft();
  const button = document.getElementById('submitClaimButton');
  try {
    if (button) button.disabled = true;
    await api('/api/reimbursements', {
      method: 'POST',
      body: JSON.stringify({
        requestId: `mobile-claim-${user.id}-${Date.now()}`,
        date: reimbursementDraftValue('claimDate'),
        category: reimbursementDraftValue('claimCategory'),
        vendor: reimbursementDraftValue('claimVendor'),
        purpose: reimbursementDraftValue('claimPurpose'),
        amount: reimbursementDraftValue('claimAmount'),
        paymentMethod: reimbursementDraftValue('claimPaymentMethod'),
        notes: reimbursementDraftValue('claimNotes'),
        attachments: reimbursementAttachments
      })
    });
    reimbursementDraft = {};
    reimbursementAttachments = [];
    lastUserInputAt = 0;
    state = await api('/api/mobile/bootstrap');
    renderAuth();
    render({ preserveActiveInput: false });
    alert(t('claimSubmitted'));
  } catch (err) {
    alert(err.message);
  } finally {
    if (button) button.disabled = false;
  }
}

function meHtml() {
  return `<div class="panel">
    <div class="panel-head">${t('myAccount')}</div>
    <div class="row"><div><strong>${escapeHtml(user.name || '')}</strong><span>${escapeHtml(user.email || '')}</span></div></div>
    <div class="row"><div><strong>${t('mobileUrl')}</strong><span>${location.origin}/mobile.html</span></div></div>
    <div class="panel-body">
      <button class="install-mobile-btn" onclick="installMobileApp()"><img src="/quad-film-icon.png" alt="" />${t('installDesktop')}</button>
      <p class="hint">${t('installHint')}</p>
      <button class="primary" onclick="logout()">${t('logout')}</button>
    </div>
  </div>`;
}

async function installMobileApp() {
  if (deferredInstall) {
    deferredInstall.prompt();
    try { await deferredInstall.userChoice; } catch {}
    deferredInstall = null;
    return;
  }
  const isiOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  if (isiOS) {
    alert(t('iosInstall'));
    return;
  }
  alert(t('browserInstall'));
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

applyLanguage();
sync({ force: true });
