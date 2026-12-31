const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const APP_TIMEZONE = 'America/Los_Angeles';
const CUSTOM_PRINTED_FILM_SKU = 'CUSTOM-PRINTED-FILM';
const today = () => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: APP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date()).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
};
const formatAppDateTime = value => {
  if (!value) return '';
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(String(value)) ? `${value}T00:00:00` : value;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return String(value);
  const parts = Object.fromEntries(new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'en-US', {
    timeZone: APP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(date).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
};
let token = localStorage.getItem('filmShopCloud.token') || '';
let state = null;
let user = null;
let current = 'modules';
let portalCustomerTab = 'customers';
let portalCustomerSearch = '';
let portalPriceMatrixSearch = '';
let imagePreviewHistoryPushed = false;
// Monotonically tracks user-visible navigation. A bootstrap response may arrive
// after the operator has moved to another module, conversation, or workspace;
// that older response may update data, but must never repaint the old screen.
let uiNavigationRevision = 0;
let inventorySearch = '';
let pendingStockOutSearch = '';
let stockOutDocumentSearch = '';
let stockInDocumentSearch = '';
let inventoryBranchFilter = localStorage.getItem('filmShopCloud.inventoryBranch') || 'las-vegas';
let rfidCatalogImportDraft = null;
let rfidCatalogPreview = null;
let rfidDeviceRows = [];
let ownerBranchFilter = localStorage.getItem('filmShopCloud.ownerBranch') || 'las-vegas';
if (!localStorage.getItem('filmShopCloud.branchScopeDefaultV2')) {
  ownerBranchFilter = 'las-vegas';
  inventoryBranchFilter = 'las-vegas';
  localStorage.setItem('filmShopCloud.ownerBranch', ownerBranchFilter);
  localStorage.setItem('filmShopCloud.inventoryBranch', inventoryBranchFilter);
  localStorage.setItem('filmShopCloud.branchScopeDefaultV2', 'las-vegas');
}
let jobSearch = '';
let salesOrderSearch = '';
let jobDatePreset = 'month';
let jobStartDate = '';
let jobEndDate = '';
let completedJobStartDate = '';
let completedJobEndDate = '';
let jobSourceFilter = '';
let jobPersonFilter = '';
let showDeletedJobs = false;
let showInactiveUsers = false;
let scheduleMonth = today().slice(0, 7);
let jobMonth = today().slice(0, 7);
let auditDate = today();
let workTimeDate = today();
let attendanceMonth = today().slice(0, 7);
let attendanceReport = null;
let attendanceReportKey = '';
let attendanceSelectedUserId = '';
let customerNurturePreview = [];
let customerNurtureSelected = new Set();
let customerNurturePreviewSummary = null;
let customerNurtureDraft = {
  inactiveDays: 30, services: [], vehicleTerms: '', yearMin: '', yearMax: '',
  campaignName: '', dailyLimit: 40, replyTemplateId: '', message: ''
};
let fieldSalesUserFilter = 'all';
let fieldSalesEmployeeDates = {};
let fieldSalesExpandedEmployeeId = '';
let fieldSalesEmployeeViewModes = {};
let fieldSalesUnassignedSearch = '';
let fieldSalesUnassignedCity = 'los-angeles';
let fieldSalesUnassignedType = 'automotive';
let fieldSalesUnassignedRegion = 'all';
let fieldSalesUnassignedExpanded = false;
let fieldSalesUnassignedSelected = new Set();
let fieldSalesUnassignedAssignee = '';
let fieldSalesRosterExpanded = false;
let activityHeartbeatTimer = null;
let lastEmployeeInteractionAt = Date.now();
let deferredInstall = null;
let lang = localStorage.getItem('filmShopCloud.lang') || 'zh';
let syncTimer = null;
let dataRevisionTimer = null;
let lastSyncAt = null;
let lastDataRevision = '';
let syncInFlight = false;
let eventSource = null;
let realtimeConnected = false;
let deferredDataSyncTimer = null;
let activeMessageUserId = '';
let messageThreadResizeObserver = null;
let messageThreadLatestTimers = [];
let internalMessageRefreshPromise = null;
let internalHistory = null;
let messageTimeZoneTimer = null;
let sidebarTimeZoneTimer = null;
const internalAttachmentDrafts = new Map();
const internalReplyDrafts = new Map();
let internalMessageDragDepth = 0;
// Attachments upload without holding the message window open. Queue entries
// stay separate from the server snapshot so realtime refreshes cannot make an
// in-flight upload disappear.
const internalMessageUploadQueue = new Map();
// Keep optimistic text sends outside the server snapshot. Bootstrap, read-state
// updates and message polling may replace `state` while a slow send is still in
// flight; a separate queue keeps the just-sent bubble visible until confirmed.
const internalMessageSendQueue = new Map();
// A delete can race with an older message poll or bootstrap request. Keep a
// session-local tombstone so an already deleted message can never be painted
// back onto the screen by that stale response.
const deletedInternalMessageIds = new Set();
let activeProspectWorkspaceId = '';
let prospectWorkspaceReadOnly = false;
let prospectWorkspaceSyncTimer = null;
let prospectPendingAttachment = null;
const customerAiMediaSelections = new Map();
const prospectReplyChannels = new Map();
let replyTemplatePendingAttachment = null;
let replyTemplateLibraryType = 'text';
let replyTemplateCategoryFilter = 'all';
let replyTemplatePickerContext = 'prospect';
let preserveProspectWorkspaceRender = false;
let prospectReplyRevision = 0;
let customerReplyAiBusy = false;
let customerCenterSearch = '';
let customerCenterPendingOnly = false;
let customerCenterShowInvalid = false;
let customerCenterRenderLimit = 200;
let customerCenterAllRowsCache = null;
const customerCenterRowsCache = new Map();
let aiCoachRecorder = null;
let aiCoachStream = null;
let aiCoachChunks = [];
let customerTaskFilter = 'all';
let prospectSearch = '';
let prospectFormExistingSelection = null;
let warrantySearch = '';
let warrantyDraftPhotos = [];
const prospectWorkspaceDrafts = new Map();
const prospectPendingLocalMessages = new Map();
let messageRecorder = null;
let messageAudioChunks = [];
let messageVoiceHeld = false;
let messageVoiceStarting = false;
let messageVoiceDiscard = false;
let messageVoiceStartedAt = 0;
let messageVoiceTimer = null;
let internalMessageComposing = false;
let knownUnreadMessageIds = null;
let messageAudioContext = null;
let personalReminderTimer = null;
let personalReminderSoundTimer = null;
let activePersonalReminderId = '';
let activeAppointmentReminderId = '';
let activePersistentAlertKind = '';
let activePersistentAlertIds = [];
let persistentAlertTimer = null;
let activePersonalNoteId = '';
let personalNoteSaving = false;
let personalNoteDraftAttachments = [];
const personalNoteUpdatingIds = new Set();
// SSE plus the lightweight revision check keep normal sessions current.  The
// full bootstrap is only a long-stop recovery path because it can be large on
// mature installations and re-rendering it too often interrupts active work.
const AUTO_SYNC_MS = 30 * 60 * 1000;
const DATA_REVISION_POLL_MS = 15 * 1000;
const PERSISTENT_ALERT_CHECK_MS = 60 * 1000;
const PERSISTENT_ALERT_REPEAT_MS = 60 * 60 * 1000;
const MAX_MESSAGE_ATTACHMENT_BYTES = 20 * 1024 * 1024;
const MAX_VOICE_MESSAGE_MS = 60 * 1000;
const MAX_CLOUD_VIDEO_BYTES = 200 * 1024 * 1024;
const MAX_CLOUD_IMAGE_BYTES = 20 * 1024 * 1024;
const GROUP_CHAT_ID = '__all_staff__';
const CUSTOMER_CODEX_ID = 'customer-codex';
const CUSTOMER_CODEX_GROUP_ID = 'customer-codex-room';
const replyTemplateCategories = [
  { id: 'uncategorized', zh: '未分类', en: 'Uncategorized' },
  { id: 'auto-window-film', zh: '汽车窗膜', en: 'Auto Window Tint' },
  { id: 'color-wrap', zh: '改色膜', en: 'Color Wrap' },
  { id: 'ppf', zh: 'PPF', en: 'PPF' },
  { id: 'architectural-film', zh: '建筑安全隔热膜', en: 'Architectural Film' },
  { id: 'shop-display', zh: '店面展示', en: 'Shop Display' },
  { id: 'brand-display', zh: '品牌展示', en: 'Brand Display' }
];
const vehicleClassOptions = () => [
  '小型轿车',
  '四门跑车',
  '中型SUV',
  '越野SUV',
  '皮卡',
  '超大型车'
];

const dict = {
  zh: {
    appTitle: 'QUAD 全球管理系统',
    loginSub: '联网版 · 多电脑 · iPad · 实时共用',
    email: '邮箱',
    password: '密码',
    login: '登录',
    firstLoginNote: '首次登录后请到“设置”修改默认密码。',
    refreshSync: '刷新同步',
    myMessages: '我的信息',
    autoSync: '自动同步',
    realtimeSync: '实时同步',
    lastSync: '上次同步',
    installDevice: '安装到桌面',
    addNew: '新增',
    modules: '功能模块',
    modulesSub: '每个业务模块独立入口，像桌面图标一样打开',
    clock: '员工打卡',
    clockSub: '电脑定位上下班打卡并查看打卡记录',
    leave: '请假',
    leaveSub: '提交请假申请、查看记录和审批',
    aiRules: 'AI客服规则中心',
    aiRulesSub: '统一管理AI接入、自动回复、产品知识和客服规则',
    dashboard: '仪表盘',
    dashboardSub: '收入、来源渠道和零售批发销售情况',
    jobs: '施工订单',
    jobsSub: '窗膜、TPU改色、Vinyl改色、PPF、建筑膜',
    warranties: '客户质保',
    warrantiesSub: '登记车辆施工、质保内容和客户查询资料',
    installers: '师傅工费',
    installersSub: '不同师傅、不同项目的工费公式',
    pricing: '车型定价',
    pricingSub: '车型级别、套餐、材料成本和工时',
    inventory: '库存管理',
    inventorySub: '卷料、零售品、批发库存和流水',
    workshopInventory: '贴膜间库存',
    workshopInventorySub: '从大仓领料到贴膜间，按米登记施工消耗',
    inventoryAlerts: '库存报警',
    inventoryAlertsSub: '低于最低数量的货物和补货建议',
    prospects: '预约到店客户',
    prospectsSub: '已预约或已到店客户及其到店时间',
    customerCenter: '客户交流中心',
    customerCenterSub: '集中查看所有客户聊天，已预约或已到店后加入预约到店客户',
    customerNurture: '未成交客户经营中心',
    customerNurtureSub: '筛选长期未成交客户，分批发送合适的短信或 Meta 私信',
    customerTasks: 'AI客服任务中心',
    customerTasksSub: '统一处理待回复、新客户首聊和到期跟进',
    aiBoss: '智能督办中心',
    aiBossSub: '语音交办、智能派单、过程催办、结果验收和月度排名',
    fieldSales: '业务员管理中心',
    fieldSalesSub: '按业务员管理客户分配、拜访计划、总结、录音和完整记录',
    replyLibrary: '云端回复素材库',
    replyLibrarySub: '统一上传和维护客服常用文字、图片和短视频',
    leads: '客资提成',
    leadsSub: '互联网客资、到店率、成交率和客服提成',
    orders: '零售批发',
    ordersSub: '客户订单、出货、收款和物流',
    rollProduction: '改色膜生产',
    rollProductionSub: '按色号生成 1510 毫米卷材打印稿',
    portalCustomers: 'B端客户与协议价',
    portalCustomersSub: '客户资料、价格等级、订单应收、质保与往来',
    shipments: '在途货物',
    shipmentsSub: '中国海运、空运到拉斯维加斯的货物跟踪',
    schedules: '员工调休',
    schedulesSub: '周末补班、调休休息、月度出勤和邮件提醒',
    workTime: '员工工作时间',
    workTimeSub: '每天生成员工系统活跃时段、八小时覆盖率和工作曲线',
    reports: '报表',
    reportsSub: '标准损益表、会计余额和成本附表',
    audit: '操作记录',
    auditSub: '查询新增、修改、删除记录',
    expenses: '运营成本',
    expensesSub: '房租、水电、保险、广告、软件和其他费用',
    reimbursements: '员工报销',
    reimbursementsSub: '费用申请、凭证、审批和A4报销单',
    users: '账号权限',
    usersSub: '老板、店长、前台、销售、文员、仓库、师傅、财务',
    settings: '设置',
    settingsSub: '店名、密码、联网安装说明',
    personalNotes: '我的记事本',
    personalNotesSub: '私人备忘、待办事项和定时提醒',
    tint: '窗膜',
    wrap: 'TPU改色',
    vinylWrap: 'Vinyl改色',
    ppf: 'PPF',
    ceramic: '建筑膜',
    owner: '老板',
    manager: '店长',
    frontdesk: '前台',
    sales: '销售',
    clerk: '文员',
    warehouse: '仓库',
    installer: '师傅',
    finance: '财务',
    addFrontdesk: '新增前台账号',
    addClerk: '新增文员账号',
    jobRevenue: '施工收入',
    jobGross: '施工毛利',
    salesRevenue: '零售批发销售',
    totalRevenue: '总收入',
    lowStockSku: '低库存SKU',
    recentJobs: '今日和近期施工',
    viewAll: '查看全部',
    stockAlert: '库存预警',
    processInventory: '处理库存',
    searchInventory: '搜索库存',
    searchInventoryPlaceholder: '输入 SKU、名称、类别、规格、仓位...',
    searchJobs: '搜索施工单',
    searchJobsPlaceholder: '输入客户、电话、平台、车型、师傅、接待人、跟单员...',
    quickDate: '快捷时间',
    lastWeek: '本周',
    lastMonth: '本月',
    lastYear: '本年',
    customRange: '自定义',
    startDate: '开始日期',
    endDate: '结束日期',
    filterPlatform: '筛选平台',
    filterPerson: '筛选人员',
    allPlatforms: '全部平台',
    allPeople: '全部人员',
    clearSearch: '清空',
    date: '日期',
    scheduleDate: '施工日期',
    customer: '客户',
    salesRep: '跟单员/业务员',
    source: '来源平台',
    appointmentAt: '预约到店',
    appointmentDate: '预约日期',
    appointmentTime: '预约时间',
    intentLevel: '意向等级',
    prospectStatus: '跟进状态',
    vehicleNeed: '车型/需求',
    chatContext: '聊天上下文',
    contactOwner: '跟进人员',
    leadGroupRep: '客资组人员',
    receptionRep: '接待人员',
    leadType: '客资类型',
    customerType: '客户类型',
    saleType: '销售类型',
    commissionPlan: '提成方案',
    leadStatus: '客资状态',
    customerService: '客服',
    arrivalRate: '到店率',
    closeRate: '到店成交率',
    inviteCommission: '到店提成',
    closeCommission: '成交提成',
    totalCommission: '总提成',
    target: '目标',
    result: '结果',
    leadsCount: '客资数',
    arrivedCount: '到店数',
    closedCount: '成交数',
    soldAmount: '成交金额',
    commissionBase: '提成基数',
    vehicle: '车型',
    service: '项目',
    tech: '师傅',
    status: '状态',
    quote: '报价',
    labor: '工费',
    gross: '毛利',
    name: '姓名',
    city: '地区',
    skills: '技能',
    mode: '模式',
    basePay: '底薪',
    vehicleClass: '车型级别',
    package: '套餐',
    basePrice: '基础价',
    materialCost: '材料成本',
    hours: '预计工时',
    sku: 'SKU',
    productName: '名称',
    category: '类别',
    stock: '库存',
    minStock: '最低数量',
    reorderQty: '建议补货',
    location: '仓位',
    noStockAlerts: '目前没有低库存报警。',
    cost: '成本',
    retailPrice: '零售价',
    wholesalePrice: '批发价',
    minSalePrice: '最低售价',
    type: '类型',
    qty: '数量',
    qtyMeters: '数量（米）',
    meter: '米',
    relatedOrder: '关联订单',
    scheduleType: '排班类型',
    shift: '班次',
    workDays: '上班天数',
    makeupDays: '补班天数',
    adjustedRestDays: '调休天数',
    sendTomorrowReminder: '发送明天提醒',
    note: '备注',
    paid: '已收',
    paymentStatus: '付款情况',
    paymentMethod: '付款方式',
    balance: '欠款',
    item: '商品',
    shipping: '物流/自提',
    orderTrackingNo: '快递单号',
    orderSalesRep: '销售员',
    preparedBy: '制表人',
    formFilledBy: '填表人',
    shipmentMethod: '运输方式',
    importShipmentFile: '导入Excel/CSV',
    photoRecognize: '拍照识别',
    shipmentItems: '货物内容',
    supplier: '卖货方',
    trackingNo: '柜号/单号',
    shipFrom: '发出地点',
    departDate: '发出时间',
    etaPort: '预计到港/下船',
    etaLasVegas: '预计到拉斯维加斯',
    arrivedDate: '到货时间',
    role: '角色',
    active: '状态',
    enabled: '启用',
    disabled: '停用',
    edit: '编辑',
    delete: '删除',
    save: '保存',
    cancel: '取消',
    logout: '退出登录',
    shopName: '店名',
    taxRate: '销售税率 %',
    monthlyCost: '月固定成本 $',
    expenseCategory: '费用类别',
    adPlacement: '投放位置/平台',
    adStartDate: '广告开始日期',
    adEndDate: '广告结束日期',
    adPeriod: '广告时长',
    vendor: '供应商/收款方',
    amount: '金额',
    recurring: '每月固定',
    oldPassword: '旧密码',
    newPassword: '新密码',
    saveSettings: '保存设置',
    changePassword: '修改密码',
    showVersion: '查看系统版本',
    checkUpdate: '检查升级',
    unassigned: '未分配',
    percent: '百分比',
    fixed: '固定金额',
    basePlus: '底薪加超产',
    in: '入库',
    out: '出库',
    retail: '零售',
    wholesale: '批发',
    retailUs: '零售-美国',
    retailNonUs: '零售-非美国',
    wholesaleUs: '批发-美国',
    wholesaleNonUs: '批发-非美国',
    lowStock: '低库存',
    watch: '需关注',
    normal: '正常',
    currentStock: '当前库存',
    overStockOut: '出库数量不能超过当前库存',
    mainWarehouseStock: '大仓库存',
    workshopStock: '贴膜间库存',
    workshopLedger: '贴膜间流水',
    workshopTransfer: '领料到贴膜间',
    workshopConsume: '贴膜间消耗',
    workshopUsage: '施工车辆/用途',
    operator: '经手人',
    workshopCurrentStock: '贴膜间当前库存'
  },
  en: {
    appTitle: 'QUAD Global Management System',
    loginSub: 'Cloud version · Mac · iPad · Shared data',
    email: 'Email',
    password: 'Password',
    login: 'Log In',
    firstLoginNote: 'After first login, change the default password in Settings.',
    refreshSync: 'Sync',
    myMessages: 'My Messages',
    autoSync: 'Auto Sync',
    realtimeSync: 'Realtime Sync',
    lastSync: 'Last Sync',
    installDevice: 'Install to Desktop',
    addNew: 'New',
    modules: 'Modules',
    modulesSub: 'Open each business area from a simple desktop-style grid',
    clock: 'Staff Clock',
    clockSub: 'Clock in or out with computer location and view records',
    leave: 'Leave',
    leaveSub: 'Submit, review, and approve leave requests',
    aiRules: 'AI Customer Rules',
    aiRulesSub: 'Manage AI access, auto replies, product knowledge, and service rules in one place',
    dashboard: 'Dashboard',
    dashboardSub: 'Revenue, source channels, and retail / wholesale sales',
    jobs: 'Job Orders',
    jobsSub: 'Window tint, TPU color change, vinyl color change, PPF, and architectural film',
    warranties: 'Customer Warranty',
    warrantiesSub: 'Register vehicle installation, coverage, and customer lookup details',
    installers: 'Installer Pay',
    installersSub: 'Different pay formulas by installer and service',
    pricing: 'Vehicle Pricing',
    pricingSub: 'Vehicle class, package, material cost, and labor hours',
    inventory: 'Inventory',
    inventorySub: 'Film rolls, retail items, wholesale stock, and movements',
    workshopInventory: 'Workshop Inventory',
    workshopInventorySub: 'Issue film from warehouse and track installer-room meter usage',
    inventoryAlerts: 'Stock Alerts',
    inventoryAlertsSub: 'Items below minimum stock and reorder suggestions',
    prospects: 'High-Intent Customers',
    prospectsSub: 'Mat, Yelp, and other appointment-ready customer leads',
    customerCenter: 'Customer Communication Center',
    customerCenterSub: 'Manage all customer conversations and promote qualified customers to high intent',
    customerNurture: 'Unconverted Customer Nurture',
    customerNurtureSub: 'Filter older unconverted leads and send controlled SMS or Meta follow-ups',
    customerTasks: 'AI Customer Service Center',
    customerTasksSub: 'Handle replies, first contact, and scheduled follow-ups in one queue',
    aiBoss: 'Smart Supervision Center',
    aiBossSub: 'Voice assignment, smart routing, follow-up, acceptance and monthly ranking',
    fieldSales: 'Field Sales Management Center',
    fieldSalesSub: 'Manage each salesperson’s customers, visit plans, summaries, recordings, and history',
    replyLibrary: 'Cloud Reply Library',
    replyLibrarySub: 'Manage shared reply text, images, and short videos',
    leads: 'Lead Commissions',
    leadsSub: 'Internet leads, arrival rate, close rate, and staff commissions',
    orders: 'Retail / Wholesale',
    ordersSub: 'Customer orders, shipping, payment, and balance',
    rollProduction: 'Wrap Production',
    rollProductionSub: 'Generate 1510 mm roll artwork by color code',
    portalCustomers: 'B2B Customers & Contract Pricing',
    portalCustomersSub: 'Customer profiles, price tiers, receivables, warranties, and communication',
    shipments: 'Inbound Shipments',
    shipmentsSub: 'China ocean and air freight tracking to Las Vegas',
    schedules: 'Staff Schedule',
    schedulesSub: 'Weekend makeup shifts, adjusted rest, monthly attendance, and email reminders',
    workTime: 'Employee Work Time',
    workTimeSub: 'Daily system-active periods, eight-hour coverage, and activity timeline',
    reports: 'Reports',
    reportsSub: 'Standard profit or loss, accounting balances, and cost schedules',
    audit: 'Activity Log',
    auditSub: 'Review create, edit, and delete history',
    expenses: 'Operating Costs',
    reimbursements: 'Employee Reimbursements',
    reimbursementsSub: 'Expense claims, receipts, approvals and A4 forms',
    expensesSub: 'Rent, utilities, insurance, ads, software, and other expenses',
    users: 'Users & Roles',
    usersSub: 'Owner, manager, front desk, sales, clerk, warehouse, installer, finance',
    settings: 'Settings',
    settingsSub: 'Shop name, password, and installation notes',
    personalNotes: 'My Notebook',
    personalNotesSub: 'Private memos, tasks, and scheduled reminders',
    tint: 'Window Tint',
    wrap: 'TPU Color Change',
    vinylWrap: 'Vinyl Color Change',
    ppf: 'PPF',
    ceramic: 'Architectural Film',
    owner: 'Owner',
    manager: 'Manager',
    frontdesk: 'Front Desk',
    sales: 'Sales',
    clerk: 'Clerk',
    warehouse: 'Warehouse',
    installer: 'Installer',
    finance: 'Finance',
    addFrontdesk: 'New Front Desk',
    addClerk: 'New Clerk',
    jobRevenue: 'Job Revenue',
    jobGross: 'Job Gross Profit',
    salesRevenue: 'Retail / Wholesale Sales',
    totalRevenue: 'Total Revenue',
    lowStockSku: 'Low Stock SKUs',
    recentJobs: 'Today & Recent Jobs',
    viewAll: 'View All',
    stockAlert: 'Stock Alerts',
    processInventory: 'Inventory',
    searchInventory: 'Search Inventory',
    searchInventoryPlaceholder: 'SKU, name, category, spec, location...',
    searchJobs: 'Search Jobs',
    searchJobsPlaceholder: 'Customer, phone, source, vehicle, installer, rep...',
    quickDate: 'Quick Date',
    lastWeek: 'This Week',
    lastMonth: 'This Month',
    lastYear: 'This Year',
    customRange: 'Custom',
    startDate: 'Start Date',
    endDate: 'End Date',
    filterPlatform: 'Platform',
    filterPerson: 'Person',
    allPlatforms: 'All Platforms',
    allPeople: 'All People',
    clearSearch: 'Clear',
    date: 'Date',
    scheduleDate: 'Install Date',
    customer: 'Customer',
    salesRep: 'Sales Rep',
    source: 'Source',
    appointmentAt: 'Appointment',
    appointmentDate: 'Appointment Date',
    appointmentTime: 'Appointment Time',
    intentLevel: 'Intent Level',
    prospectStatus: 'Follow-up Status',
    vehicleNeed: 'Vehicle / Need',
    chatContext: 'Chat Context',
    contactOwner: 'Owner',
    leadGroupRep: 'Lead Rep',
    receptionRep: 'Reception Rep',
    leadType: 'Lead Type',
    customerType: 'Customer Type',
    saleType: 'Sale Type',
    commissionPlan: 'Commission Plan',
    leadStatus: 'Lead Status',
    customerService: 'Rep',
    arrivalRate: 'Arrival Rate',
    closeRate: 'Close Rate',
    inviteCommission: 'Arrival Commission',
    closeCommission: 'Close Commission',
    totalCommission: 'Total Commission',
    target: 'Target',
    result: 'Result',
    leadsCount: 'Leads',
    arrivedCount: 'Arrived',
    closedCount: 'Closed',
    soldAmount: 'Sold Amount',
    commissionBase: 'Commission Base',
    vehicle: 'Vehicle',
    service: 'Service',
    tech: 'Installer',
    status: 'Status',
    quote: 'Quote',
    labor: 'Labor',
    gross: 'Gross',
    name: 'Name',
    city: 'Area',
    skills: 'Skills',
    mode: 'Mode',
    basePay: 'Base Pay',
    vehicleClass: 'Vehicle Class',
    package: 'Package',
    basePrice: 'Base Price',
    materialCost: 'Material Cost',
    hours: 'Hours',
    sku: 'SKU',
    productName: 'Name',
    category: 'Category',
    stock: 'Stock',
    minStock: 'Minimum',
    reorderQty: 'Reorder Qty',
    location: 'Location',
    noStockAlerts: 'No low stock alerts right now.',
    cost: 'Cost',
    retailPrice: 'Retail',
    wholesalePrice: 'Wholesale',
    minSalePrice: 'Minimum Sale Price',
    type: 'Type',
    qty: 'Qty',
    qtyMeters: 'Qty (m)',
    meter: 'm',
    relatedOrder: 'Related Order',
    scheduleType: 'Schedule Type',
    shift: 'Shift',
    workDays: 'Work Days',
    makeupDays: 'Makeup Days',
    adjustedRestDays: 'Adjusted Rest Days',
    sendTomorrowReminder: 'Send Tomorrow Reminder',
    note: 'Note',
    paid: 'Paid',
    paymentStatus: 'Payment',
    paymentMethod: 'Payment Method',
    balance: 'Balance',
    item: 'Item',
    shipping: 'Shipping / Pickup',
    orderTrackingNo: 'Tracking No.',
    orderSalesRep: 'Sales Rep',
    preparedBy: 'Prepared By',
    formFilledBy: 'Filled By',
    shipmentMethod: 'Shipping Method',
    importShipmentFile: 'Import Excel/CSV',
    photoRecognize: 'Photo OCR',
    shipmentItems: 'Items',
    supplier: 'Supplier',
    trackingNo: 'Container / Tracking No.',
    shipFrom: 'Ship From',
    departDate: 'Depart Date',
    etaPort: 'ETA Port / Arrival',
    etaLasVegas: 'ETA Las Vegas',
    arrivedDate: 'Arrived Date',
    role: 'Role',
    active: 'Status',
    enabled: 'Enabled',
    disabled: 'Disabled',
    edit: 'Edit',
    delete: 'Delete',
    save: 'Save',
    cancel: 'Cancel',
    logout: 'Log Out',
    shopName: 'Shop Name',
    taxRate: 'Sales Tax %',
    monthlyCost: 'Monthly Fixed Cost $',
    expenseCategory: 'Category',
    adPlacement: 'Ad Placement / Platform',
    adStartDate: 'Ad Start Date',
    adEndDate: 'Ad End Date',
    adPeriod: 'Ad Period',
    vendor: 'Vendor / Payee',
    amount: 'Amount',
    recurring: 'Monthly Recurring',
    oldPassword: 'Old Password',
    newPassword: 'New Password',
    saveSettings: 'Save Settings',
    changePassword: 'Change Password',
    showVersion: 'System Version',
    checkUpdate: 'Check Update',
    unassigned: 'Unassigned',
    percent: 'Percentage',
    fixed: 'Fixed Amount',
    basePlus: 'Base + Bonus',
    in: 'Stock In',
    out: 'Stock Out',
    retail: 'Retail',
    wholesale: 'Wholesale',
    retailUs: 'Retail - US',
    retailNonUs: 'Retail - Non-US',
    wholesaleUs: 'Wholesale - US',
    wholesaleNonUs: 'Wholesale - Non-US',
    lowStock: 'Low',
    watch: 'Watch',
    normal: 'Normal',
    currentStock: 'Current Stock',
    overStockOut: 'Stock out quantity cannot exceed current stock',
    mainWarehouseStock: 'Main Warehouse Stock',
    workshopStock: 'Workshop Stock',
    workshopLedger: 'Workshop Ledger',
    workshopTransfer: 'Issue to Workshop',
    workshopConsume: 'Workshop Usage',
    workshopUsage: 'Job / Usage',
    operator: 'Handled By',
    workshopCurrentStock: 'Workshop Current Stock'
  }
};

dict.zh.recruiting = '招聘与面试中心';
dict.zh.recruitingSub = '应聘者档案 · 短信 / 邮件邀约 · 面试预约与评分';
dict.en.recruiting = 'Recruiting & Interviews';
dict.en.recruitingSub = 'Candidates · SMS / email invitations · Interviews & scorecards';
const t = key => dict[lang]?.[key] || dict.zh[key] || key;
const serviceNames = new Proxy({}, { get: (_, key) => t(key) });
const roleNames = new Proxy({}, { get: (_, key) => t(key) });
const pages = [
  ['clock', 'clock', 'clockSub'],
  ['leave', 'leave', 'leaveSub'],
  ['dashboard', 'dashboard', 'dashboardSub'],
  ['jobs', 'jobs', 'jobsSub'],
  ['warranties', 'warranties', 'warrantiesSub'],
  ['installers', 'installers', 'installersSub'],
  ['pricing', 'pricing', 'pricingSub'],
  ['inventory', 'inventory', 'inventorySub'],
  ['workshopInventory', 'workshopInventory', 'workshopInventorySub'],
  ['inventoryAlerts', 'inventoryAlerts', 'inventoryAlertsSub'],
  ['customerTasks', 'customerTasks', 'customerTasksSub'],
  ['aiRules', 'aiRules', 'aiRulesSub'],
  ['aiBoss', 'aiBoss', 'aiBossSub'],
  ['fieldSales', 'fieldSales', 'fieldSalesSub'],
  ['customerCenter', 'customerCenter', 'customerCenterSub'],
  ['recruiting', 'recruiting', 'recruitingSub'],
  ['customerNurture', 'customerNurture', 'customerNurtureSub'],
  ['replyLibrary', 'replyLibrary', 'replyLibrarySub'],
  ['prospects', 'prospects', 'prospectsSub'],
  ['leads', 'leads', 'leadsSub'],
  ['orders', 'orders', 'ordersSub'],
  ['rollProduction', 'rollProduction', 'rollProductionSub'],
  ['portalCustomers', 'portalCustomers', 'portalCustomersSub'],
  ['shipments', 'shipments', 'shipmentsSub'],
  ['schedules', 'schedules', 'schedulesSub'],
  ['workTime', 'workTime', 'workTimeSub'],
  ['expenses', 'expenses', 'expensesSub'],
  ['reimbursements', 'reimbursements', 'reimbursementsSub'],
  ['reports', 'reports', 'reportsSub'],
  ['audit', 'audit', 'auditSub'],
  ['users', 'users', 'usersSub'],
  ['personalNotes', 'personalNotes', 'personalNotesSub'],
  ['settings', 'settings', 'settingsSub']
];

const pagePermissions = {
  clock: null,
  leave: null,
  dashboard: 'jobsView',
  jobs: ['jobsView', 'jobsCreate', 'jobsEdit', 'jobsDelete'],
  warranties: ['jobsView', 'jobsCreate', 'jobsEdit', 'jobsDelete'],
  installers: 'installerView',
  pricing: 'pricingView',
  inventory: 'inventoryView',
  workshopInventory: 'inventoryView',
  inventoryAlerts: 'inventoryView',
  customerTasks: 'prospectsView',
  aiRules: 'aiRulesEdit',
  aiBoss: null,
  fieldSales: 'fieldSalesManage',
  customerCenter: 'prospectsView',
  recruiting: 'recruitingView',
  customerNurture: 'prospectsView',
  replyLibrary: 'prospectsView',
  prospects: 'prospectsView',
  leads: 'leadsView',
  orders: 'ordersView',
  rollProduction: ['wrapProductionView', 'wrapProductionPrint'],
  portalCustomers: ['portalCustomersView', 'portalCustomersEdit', 'portalPricingEdit'],
  shipments: 'shipmentsView',
  schedules: 'schedulesView',
  workTime: ['reportsView', 'usersManage'],
  expenses: 'expensesView',
  reimbursements: 'reimbursementsView',
  reports: 'reportsView',
  audit: ['reportsView', 'usersManage'],
  users: 'usersManage',
  personalNotes: null,
  settings: null
};

const writePermissions = {
  dashboard: 'jobsCreate',
  jobs: 'jobsCreate',
  warranties: 'jobsCreate',
  installers: 'installerEdit',
  pricing: 'pricingEdit',
  inventory: 'inventoryEdit',
  workshopInventory: 'inventoryEdit',
  fieldSales: 'fieldSalesManage',
  customerTasks: 'prospectsEdit',
  customerCenter: 'prospectsEdit',
  recruiting: 'recruitingEdit',
  customerNurture: 'prospectsEdit',
  replyLibrary: 'prospectsEdit',
  prospects: 'prospectsEdit',
  leads: 'leadsEdit',
  orders: 'ordersEdit',
  portalCustomers: ['portalCustomersEdit', 'portalPricingEdit'],
  shipments: 'shipmentsEdit',
  schedules: 'schedulesEdit',
  expenses: 'expensesEdit',
  reimbursements: 'reimbursementsCreate',
  users: 'usersManage'
};

const ownerGrantedPermissions = ['websiteMessagesReceive', 'petOrdersManage', 'wrapProductionView', 'wrapProductionPrint'];
const permissionLabels = [
  ['jobsView', '浏览施工订单', 'Browse job orders'],
  ['jobsCreate', '新增施工订单', 'Create job orders'],
  ['jobsEdit', '修改施工订单', 'Edit job orders'],
  ['jobsDelete', '删除施工订单', 'Delete job orders'],
  ['pricingView', '查看车型定价', 'View vehicle pricing'],
  ['pricingEdit', '编辑车型定价', 'Edit vehicle pricing'],
  ['installerView', '查看师傅资料', 'View installers'],
  ['installerPayView', '查看施工工费', 'View installer labor pay'],
  ['installerEdit', '编辑师傅和工费', 'Edit installers and pay rules'],
  ['inventoryView', '查看库存', 'View inventory'],
  ['inventoryEdit', '编辑库存/出入库', 'Edit inventory / movements'],
  ['ordersView', '查看零售批发订单', 'View retail / wholesale orders'],
  ['ordersEdit', '编辑零售批发订单', 'Edit retail / wholesale orders'],
  ['portalCustomersView', '查看B端客户与协议价', 'View B2B customers and pricing'],
  ['portalCustomersEdit', '新增/修改B端客户账号和密码', 'Create / edit B2B customer accounts and passwords'],
  ['portalPricingEdit', '管理B端价格等级和协议价', 'Manage B2B price tiers and contract pricing'],
  ['shipmentsView', '查看在途货物', 'View inbound shipments'],
  ['shipmentsEdit', '录入/编辑在途货物', 'Create / edit inbound shipments'],
  ['schedulesView', '查看员工调休表', 'View staff schedule'],
  ['schedulesEdit', '录入/编辑员工调休表/发送提醒', 'Create / edit staff schedule / send reminders'],
  ['prospectsView', '查看预约到店客户', 'View appointment / arrival customers'],
  ['prospectsEdit', '录入/编辑预约到店客户', 'Create / edit appointment / arrival customers'],
  ['recruitingView', '查看应聘者、简历和面试日程', 'View candidates, resumes and interviews'],
  ['recruitingEdit', '管理招聘、预约和应聘者短信', 'Manage recruiting, interviews and candidate SMS'],
  ['leadsView', '查看客资', 'View leads'],
  ['leadsEdit', '录入/编辑客资', 'Create / edit leads'],
  ['commissionView', '查看客服提成', 'View customer service commissions'],
  ['commissionEdit', '编辑客服提成规则', 'Edit customer service commission rules'],
  ['expensesView', '查看运营成本', 'View operating costs'],
  ['reimbursementsView', '查看员工报销', 'View reimbursements'],
  ['reimbursementsCreate', '提交员工报销', 'Submit reimbursements'],
  ['reimbursementsApprove', '审批员工报销', 'Approve reimbursements'],
  ['fieldSalesView', '查看本人业务客户和拜访', 'View own field-sales accounts and visits'],
  ['fieldSalesEdit', '执行外勤拜访和提交日报', 'Perform field visits and submit reports'],
  ['fieldSalesManage', '查看和管理业务员管理中心', 'View and manage Field Sales Management Center'],
  ['fieldSalesInventoryView', '业务员手机端查看仓库库存', 'View warehouse inventory in field sales mobile'],
  ['fieldSalesPriceWholesale', '业务员手机端查看批发价', 'View wholesale pricing in field sales mobile'],
  ['fieldSalesPriceFirstOrder', '业务员手机端查看首次进货价', 'View first-order pricing in field sales mobile'],
  ['fieldSalesPriceBronze', '业务员手机端查看铜牌价', 'View bronze pricing in field sales mobile'],
  ['fieldSalesPriceSilver', '业务员手机端查看银牌价', 'View silver pricing in field sales mobile'],
  ['fieldSalesPriceGold', '业务员手机端查看金牌价', 'View gold pricing in field sales mobile'],
  ['fieldSalesPriceStrategic', '业务员手机端查看超级战略合作伙伴价', 'View strategic partner pricing in field sales mobile'],
  ['expensesEdit', '编辑运营成本', 'Edit operating costs'],
  ['reportsView', '查看报表', 'View reports'],
  ['fullFinanceView', '查看完整财报/成本/利润', 'View full financials / costs / profit'],
  ['usersManage', '管理员工账号和权限', 'Manage users and permissions'],
  ['wrapProductionView', '查看定制膜生产订单', 'View custom wrap production orders'],
  ['wrapProductionPrint', '生成生产打印稿（含查看订单）', 'Generate production artwork (includes order access)'],
  ['petOrdersManage', '管理宠物车贴订单、原图、样稿和发货', 'Manage pet decal orders, photos, proofs and shipping'],
  ['websiteMessagesReceive', '接收网站客户留言（查看、提醒和回复）', 'Receive website customer messages (view, notifications, and replies)'],
  ['customerCodexChat', '允许与客服 Codex 沟通', 'Communicate with Customer Service Codex'],
  ['aiRulesEdit', '管理AI客服（含API、自动回复和全部规则）', 'Manage AI service, API, auto reply, and all rules'],
  ['settingsEdit', '修改系统设置/检查升级', 'Edit settings / check updates']
];

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  deferredInstall = event;
});

function setLanguage(nextLang) {
  lang = nextLang;
  localStorage.setItem('filmShopCloud.lang', lang);
  document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
  applyStaticTranslations();
  render();
}

function toggleLanguage() {
  setLanguage(lang === 'zh' ? 'en' : 'zh');
}

function applyStaticTranslations() {
  document.title = t('appTitle');
  document.querySelectorAll('[data-i18n]').forEach(el => {
    el.textContent = t(el.dataset.i18n);
  });
  const langToggle = document.getElementById('langToggle');
  if (langToggle) langToggle.textContent = lang === 'zh' ? 'English' : '中文';
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

async function api(path, options = {}) {
  const defaultTimeoutMs = String(options.method || 'GET').toUpperCase() === 'GET' ? 30000 : 45000;
  const timeoutMs = Math.max(0, Number(options.timeoutMs ?? defaultTimeoutMs));
  const fetchOptions = { ...options };
  delete fetchOptions.timeoutMs;
  const connectivity = window.QuadConnectivity?.begin({ language: lang, slowMs: 12000 });
  const controller = timeoutMs ? new AbortController() : null;
  const upstreamSignal = fetchOptions.signal;
  let timeoutId = null;
  let removeAbortListener = null;
  if (controller) {
    if (upstreamSignal?.aborted) controller.abort(upstreamSignal.reason);
    else if (upstreamSignal) {
      const abortFromUpstream = () => controller.abort(upstreamSignal.reason);
      upstreamSignal.addEventListener('abort', abortFromUpstream, { once: true });
      removeAbortListener = () => upstreamSignal.removeEventListener('abort', abortFromUpstream);
    }
    fetchOptions.signal = controller.signal;
    timeoutId = setTimeout(() => controller.abort(new DOMException('Request timed out', 'TimeoutError')), timeoutMs);
  }
  let res;
  try {
    res = await fetch(path, {
      ...fetchOptions,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(fetchOptions.headers || {})
      }
    });
  } catch (error) {
    if (controller?.signal.aborted && !upstreamSignal?.aborted) {
      const message = window.QuadConnectivity?.networkMessage({ language: lang, timedOut: true })
        || (lang === 'zh' ? '服务器线路响应超时，请重试。' : 'The server connection timed out.');
      connectivity?.failure(message);
      throw new Error(message);
    }
    const message = window.QuadConnectivity?.networkMessage({ language: lang })
      || (lang === 'zh' ? '无法连接服务器，请检查网络后重试。' : 'Cannot reach the server. Check the network and try again.');
    connectivity?.failure(message);
    const networkError = new Error(message);
    networkError.cause = error;
    throw networkError;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
    removeAbortListener?.();
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) {
      token = '';
      localStorage.removeItem('filmShopCloud.token');
      stopAutoSync();
      stopRealtimeSync();
      stopPersistentAlertChecks();
      state = null;
      user = null;
      renderAuth();
    }
    if ([502, 503, 504].includes(res.status)) {
      const message = window.QuadConnectivity?.serverMessage(lang)
        || (lang === 'zh' ? '服务器线路暂时异常，请稍后重试。' : 'The server route is temporarily unavailable.');
      connectivity?.failure(message);
      throw new Error(message);
    }
    connectivity?.success();
    throw new Error(body.error || '请求失败');
  }
  connectivity?.success();
  const requestMethod = String(fetchOptions.method || 'GET').toUpperCase();
  const responseRevision = String(res.headers.get('x-data-revision') || '');
  if (requestMethod !== 'GET' && responseRevision) lastDataRevision = responseRevision;
  return body;
}

async function login() {
  const loginButton = document.getElementById('loginButton');
  if (loginButton?.disabled) return;
  try {
    if (loginButton) {
      loginButton.disabled = true;
      loginButton.textContent = lang === 'zh' ? '登录中…' : 'Signing in…';
    }
    const body = await api('/api/login', {
      method: 'POST',
      timeoutMs: 45000,
      body: JSON.stringify({
        email: document.getElementById('email').value.trim(),
        password: document.getElementById('password').value,
        includeBootstrap: 'fast'
      })
    });
    token = body.token;
    localStorage.setItem('filmShopCloud.token', token);
    localStorage.setItem('filmShopCloud.lastEmail', body.user.email || document.getElementById('email').value.trim());
    if (body.data) {
      user = body.user;
      state = body.data;
      lastDataRevision = String(body.revision || '');
      lastSyncAt = new Date();
      renderAuth();
      render();
      checkNewAppointmentAlerts();
      startPersistentAlertChecks();
      startAiBossReminderLoop();
      startAutoSync();
      startRealtimeSync();
      startPersonalReminderChecks();
      updateSyncStatus();
      if (state.deferredBootstrapData) {
        updateSyncStatus(lang === 'zh' ? '已登录，正在后台补齐历史明细…' : 'Signed in; loading history in the background…');
        setTimeout(() => sync({ silent: true }), 800);
      }
    } else await sync();
  } catch (err) {
    alert(err.message);
  } finally {
    if (loginButton) {
      loginButton.disabled = false;
      loginButton.textContent = t('login');
    }
  }
}

async function logout() {
  try { await api('/api/logout', { method: 'POST' }); } catch {}
  token = '';
  localStorage.removeItem('filmShopCloud.token');
  state = null;
  user = null;
  activeMessageUserId = '';
  for (const drafts of internalAttachmentDrafts.values()) drafts.forEach(draft => URL.revokeObjectURL(draft.previewUrl));
  internalAttachmentDrafts.clear();
  internalReplyDrafts.clear();
  internalHistory = null;
  deletedInternalMessageIds.clear();
  for (const queued of internalMessageUploadQueue.values()) URL.revokeObjectURL(queued.localUrl);
  internalMessageUploadQueue.clear();
  internalMessageSendQueue.clear();
  stopAutoSync();
  stopRealtimeSync();
  stopPersonalReminderChecks();
  stopPersistentAlertChecks();
  stopAiBossReminderLoop();
  renderAuth();
}

function pageContinuityPath(element, root) {
  if (!element || !root || element === root || !root.contains(element)) return '';
  const path = [];
  let node = element;
  while (node && node !== root) {
    const parent = node.parentElement;
    if (!parent) return '';
    path.unshift(Array.prototype.indexOf.call(parent.children, node));
    node = parent;
  }
  return node === root ? path.join('.') : '';
}

function pageContinuityElement(path, root) {
  if (!root || path === '') return null;
  return String(path).split('.').reduce((node, index) => node?.children?.[Number(index)] || null, root);
}

function capturePageContinuityState() {
  const root = document.getElementById('app');
  if (!root || root.classList.contains('hidden')) return null;
  const scrollers = [];
  root.querySelectorAll('*').forEach(element => {
    if (!element.scrollTop && !element.scrollLeft) return;
    const path = pageContinuityPath(element, root);
    if (path) scrollers.push({ path, top: element.scrollTop, left: element.scrollLeft });
  });
  const active = root.contains(document.activeElement) ? document.activeElement : null;
  const activePath = pageContinuityPath(active, root);
  const activeState = activePath && /^(INPUT|TEXTAREA|SELECT)$/.test(active?.tagName || '') ? {
    path: activePath,
    value: active.value,
    checked: Boolean(active.checked),
    selectionStart: Number.isInteger(active.selectionStart) ? active.selectionStart : null,
    selectionEnd: Number.isInteger(active.selectionEnd) ? active.selectionEnd : null
  } : null;
  return {
    page: current,
    navigationRevision: uiNavigationRevision,
    windowX: window.scrollX,
    windowY: window.scrollY,
    documentTop: document.scrollingElement?.scrollTop || 0,
    documentLeft: document.scrollingElement?.scrollLeft || 0,
    scrollers,
    activeState
  };
}

function restorePageContinuityState(snapshot) {
  if (!snapshot || snapshot.page !== current || snapshot.navigationRevision !== uiNavigationRevision) return;
  const restore = () => {
    if (snapshot.page !== current || snapshot.navigationRevision !== uiNavigationRevision) return;
    const root = document.getElementById('app');
    if (!root) return;
    snapshot.scrollers.forEach(position => {
      const element = pageContinuityElement(position.path, root);
      if (!element) return;
      element.scrollTop = position.top || 0;
      element.scrollLeft = position.left || 0;
    });
    if (document.scrollingElement) {
      document.scrollingElement.scrollTop = snapshot.documentTop || snapshot.windowY || 0;
      document.scrollingElement.scrollLeft = snapshot.documentLeft || snapshot.windowX || 0;
    }
    window.scrollTo(snapshot.windowX || 0, snapshot.windowY || 0);
    const activeState = snapshot.activeState;
    const active = activeState ? pageContinuityElement(activeState.path, root) : null;
    if (active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName || '')) {
      if (active.type === 'checkbox' || active.type === 'radio') active.checked = activeState.checked;
      else active.value = activeState.value;
      active.focus({ preventScroll: true });
      if (activeState.selectionStart !== null && typeof active.setSelectionRange === 'function') {
        active.setSelectionRange(activeState.selectionStart, activeState.selectionEnd ?? activeState.selectionStart);
      }
    }
  };
  requestAnimationFrame(() => requestAnimationFrame(restore));
}

async function sync(options = {}) {
  if (syncInFlight) return;
  const aiRulesUiStateAtStart = current === 'aiRules' ? captureCustomerAiRulesUiState() : null;
  const revisionAtStart = lastDataRevision;
  const uiRevisionAtStart = uiNavigationRevision;
  const messageUserAtStart = activeMessageUserId;
  const workspaceIdAtStart = activeProspectWorkspaceId;
  const replyInput = document.getElementById('prospectReplyInput');
  const replyDraftAtStart = replyInput?.value || '';
  const internalMessageInput = document.getElementById('messageText');
  const internalMessageDraft = internalMessageInput?.value || '';
  const internalMessageHadFocus = document.activeElement === internalMessageInput;
  const internalMessageModalOpen = Boolean(document.getElementById('modal')?.classList.contains('message-modal-open'));
  const internalThread = document.getElementById('messageThread');
  const internalThreadScrollTop = internalThread?.scrollTop || 0;
  const internalThreadScrollAnchor = captureMessageThreadScrollAnchor(internalThread);
  const internalThreadNearBottom = internalThread ? internalThread.scrollHeight - internalThread.scrollTop - internalThread.clientHeight < 80 : true;
  const sidebarWasActive = Boolean(document.activeElement?.closest?.('.prospect-workspace-sidebar'));
  captureProspectWorkspaceDraft();
  const workspaceBefore = activeProspectWorkspaceId ? JSON.stringify(activeCustomerWorkspaceItem().item || {}) : '';
  try {
    syncInFlight = true;
    updateSyncStatus(lang === 'zh' ? '同步中...' : 'Syncing...');
    const body = await api('/api/bootstrap', { timeoutMs: 60000 });
    const previousUnreadIds = knownUnreadMessageIds;
    user = body.user;
    const nextState = applyInternalMessageTombstones(body.data);
    const visibleMessagesBeforeSync = messageThreadMessagesForState(state, messageUserAtStart);
    const visibleMessagesAfterSync = messageThreadMessagesForState(nextState, messageUserAtStart);
    const latestVisibleMessageBeforeSync = visibleMessagesBeforeSync.at(-1);
    const latestVisibleMessageAfterSync = visibleMessagesAfterSync.at(-1);
    const receivedNewVisibleMessageDuringSync = Boolean(
      visibleMessagesAfterSync.length > visibleMessagesBeforeSync.length
      && String(latestVisibleMessageAfterSync?.id || latestVisibleMessageAfterSync?.clientRequestId || '')
        !== String(latestVisibleMessageBeforeSync?.id || latestVisibleMessageBeforeSync?.clientRequestId || '')
    );
    const retainedVisibleMessageSnapshot = Boolean(
      internalMessageModalOpen
      && visibleMessagesBeforeSync.length
      && !visibleMessagesAfterSync.length
    );
    if (retainedVisibleMessageSnapshot) {
      nextState.messages = state.messages;
      nextState.messageUsers = state.messageUsers;
    }
    state = nextState;
    const nextDataRevision = String(body.revision || lastDataRevision || '');
    lastDataRevision = nextDataRevision;
    // The bootstrap request can take long enough for the operator to keep typing.
    // Capture the live value immediately before rendering so an older snapshot
    // from the beginning of the request can never overwrite newer keystrokes.
    const liveReplyInput = document.getElementById('prospectReplyInput');
    const liveReplyDraft = liveReplyInput?.value ?? replyDraftAtStart;
    const liveReplyHadFocus = document.activeElement === liveReplyInput;
    const liveReplyRevision = prospectReplyRevision;
    const liveInternalMessageInput = document.getElementById('messageText');
    const liveInternalMessageDraft = liveInternalMessageInput?.value ?? internalMessageDraft;
    const liveInternalMessageHadFocus = document.activeElement === liveInternalMessageInput;
    if (internalMessageModalOpen && messageUserAtStart) saveInternalMessageDraft(liveInternalMessageDraft, messageUserAtStart);
    const workspaceAfter = activeProspectWorkspaceId ? JSON.stringify(activeCustomerWorkspaceItem().item || {}) : '';
    const uiChangedDuringSync = uiNavigationRevision !== uiRevisionAtStart;
    const sameMessageContext = !uiChangedDuringSync
      && activeMessageUserId === messageUserAtStart
      && internalMessageModalOpen
      && Boolean(document.getElementById('modal')?.classList.contains('message-modal-open'));
    const sameWorkspaceContext = !uiChangedDuringSync && activeProspectWorkspaceId === workspaceIdAtStart;
    preserveProspectWorkspaceRender = Boolean(sameWorkspaceContext && activeProspectWorkspaceId && (workspaceBefore === workspaceAfter || sidebarWasActive));
    notifyNewUnreadMessages(previousUnreadIds);
    localStorage.setItem('filmShopCloud.lastEmail', user.email || '');
    lastSyncAt = new Date();
    renderAuth();
    const unchangedBackgroundRefresh = Boolean(
      options.silent
      && !state.deferredBootstrapData
      && revisionAtStart
      && nextDataRevision === revisionAtStart
    );
    if (!uiChangedDuringSync && !unchangedBackgroundRefresh) {
      // The request may take several seconds. Capture at the last possible
      // moment so scrolling or typing done while it was in flight is retained.
      const aiRulesUiState = current === 'aiRules' ? (captureCustomerAiRulesUiState() || aiRulesUiStateAtStart) : null;
      render({ aiRulesUiState });
    }
    else updateMessageBadge();
    checkNewAppointmentAlerts();
    startPersistentAlertChecks();
    startAiBossReminderLoop();
    if (sameMessageContext && !internalMessageInputActive()) {
      renderMessageModal(undefined, { forceLatest: receivedNewVisibleMessageDuringSync && internalThreadNearBottom });
      const refreshedInternalInput = document.getElementById('messageText');
      if (refreshedInternalInput) refreshedInternalInput.value = liveInternalMessageDraft;
      if (refreshedInternalInput && (liveInternalMessageHadFocus || internalMessageHadFocus)) refreshedInternalInput.focus();
      setTimeout(() => {
        const refreshedThread = document.getElementById('messageThread');
        if (!refreshedThread) return;
        if (internalThreadNearBottom) refreshedThread.scrollTop = refreshedThread.scrollHeight;
        else restoreMessageThreadScrollAnchor(refreshedThread, internalThreadScrollAnchor, internalThreadScrollTop);
      }, 0);
      markMessagesRead(activeMessageUserId);
      if (retainedVisibleMessageSnapshot) void refreshInternalMessages();
    }
    const refreshedReplyInput = document.getElementById('prospectReplyInput');
    if (refreshedReplyInput && liveReplyRevision === prospectReplyRevision && refreshedReplyInput.value !== liveReplyDraft) {
      refreshedReplyInput.value = liveReplyDraft;
      scheduleReplyTranslation({target: refreshedReplyInput});
    }
    if (refreshedReplyInput && liveReplyHadFocus && liveReplyRevision === prospectReplyRevision) refreshedReplyInput.focus();
    startAutoSync();
    startRealtimeSync();
    startPersonalReminderChecks();
    updateSyncStatus();
  } catch (err) {
    updateSyncStatus(lang === 'zh' ? '服务器线路异常 · 点击顶部提示重试' : 'Server route unavailable · use the banner to retry');
    // Network failures must not destroy a valid login or replace an already
    // rendered workspace. The API helper handles genuine 401 responses.
    if (!state || !user) renderAuth();
  } finally {
    syncInFlight = false;
  }
}

window.addEventListener('quad-connectivity-retry', () => {
  if (token) sync({ force: true });
  else login();
});

function renderAuth() {
  const loggedIn = Boolean(state && user);
  document.getElementById('login').classList.toggle('hidden', loggedIn);
  document.getElementById('app').classList.toggle('hidden', !loggedIn);
  window.WebsiteStaff?.updateAccess?.();
  applyStaticTranslations();
  if (loggedIn) {
    const userLine = document.getElementById('userLine');
    userLine.innerHTML = `<span class="message-avatar-with-badge">${userAvatarHtml(user, 'small')}${currentUserHasUnreadMention() ? '<i class="message-at-badge">@</i>' : ''}</span><span class="my-profile-entry-text"><span>${escapeHtml(user.name)} · ${escapeHtml(roleNames[user.role] || user.role)}</span><span class="my-profile-entry-hint">${lang === 'zh' ? '点击更换我的头像' : 'Change my avatar'}</span></span>`;
    userLine.title = lang === 'zh' ? '修改我的头像' : 'Change my avatar';
  }
}

function startAutoSync() {
  if (!token) return;
  if (!syncTimer) syncTimer = setInterval(() => sync({ silent: true }), AUTO_SYNC_MS);
  if (!dataRevisionTimer) dataRevisionTimer = setInterval(checkServerDataRevision, DATA_REVISION_POLL_MS);
  startEmployeeActivityTracking();
}

function stopAutoSync() {
  if (syncTimer) clearInterval(syncTimer);
  syncTimer = null;
  if (dataRevisionTimer) clearInterval(dataRevisionTimer);
  dataRevisionTimer = null;
  if (activityHeartbeatTimer) clearInterval(activityHeartbeatTimer);
  activityHeartbeatTimer = null;
}

function markEmployeeInteraction() {
  lastEmployeeInteractionAt = Date.now();
}

async function sendEmployeeActivityHeartbeat() {
  if (!token || document.hidden || Date.now() - lastEmployeeInteractionAt > 5 * 60 * 1000) return;
  try {
    await api('/api/activity-heartbeat', { method: 'POST', timeoutMs: 15000, body: JSON.stringify({ page: current }) });
  } catch {}
}

function startEmployeeActivityTracking() {
  if (activityHeartbeatTimer) return;
  sendEmployeeActivityHeartbeat();
  activityHeartbeatTimer = setInterval(sendEmployeeActivityHeartbeat, 60 * 1000);
}

async function checkServerDataRevision() {
  if (!token || syncInFlight) return;
  try {
    const body = await api('/api/sync-status', { timeoutMs: 10000 });
    const revision = String(body.revision || '');
    if (!revision) return;
    if (lastDataRevision && revision !== lastDataRevision) {
      await sync({ silent: true });
      return;
    }
    lastDataRevision = revision;
  } catch {
    // The full periodic sync and EventSource reconnect remain available.
  }
}

function startRealtimeSync() {
  if (eventSource || !token || !window.EventSource) return;
  eventSource = new EventSource(`/api/events?token=${encodeURIComponent(token)}`);
  eventSource.addEventListener('ready', () => {
    realtimeConnected = true;
    updateSyncStatus();
  });
  eventSource.addEventListener('data-changed', event => {
    let payload = {};
    try {
      payload = JSON.parse(event.data || '{}');
      if (String(payload.action || '').startsWith('voice-call-')) {
        window.dispatchEvent(new CustomEvent('quad-voice-call', { detail: payload }));
        return;
      }
      const newCustomerImport = ['import-prospects', 'import-customer-conversations'].includes(payload.action)
        && Number(payload.detail?.imported || 0) > 0;
      if (newCustomerImport && !['prospects', 'customerCenter'].includes(current)) {
        playMessageSound();
      }
    } catch {}
    queueDataRevisionCheck(String(payload.revision || ''));
  });
  eventSource.onerror = () => {
    realtimeConnected = false;
    updateSyncStatus();
  };
}

function stopRealtimeSync() {
  realtimeConnected = false;
  if (eventSource) eventSource.close();
  eventSource = null;
  if (deferredDataSyncTimer) clearTimeout(deferredDataSyncTimer);
  deferredDataSyncTimer = null;
}

function queueDataRevisionCheck(revision = '') {
  if (!token) return;
  if (revision && revision === lastDataRevision) return;
  if (deferredDataSyncTimer) clearTimeout(deferredDataSyncTimer);
  // Mutating endpoints commonly return the updated state themselves. Waiting
  // briefly lets that response finish, then the lightweight revision check
  // decides whether a full bootstrap is actually still necessary.
  deferredDataSyncTimer = setTimeout(() => {
    deferredDataSyncTimer = null;
    checkServerDataRevision();
  }, 1200);
}

function updateSyncStatus(message) {
  const el = document.getElementById('syncStatus');
  if (!el) return;
  if (message) {
    el.textContent = message;
    return;
  }
  if (!lastSyncAt) {
    el.textContent = realtimeConnected ? t('realtimeSync') : `${t('autoSync')}: 15 sec`;
    return;
  }
  el.textContent = `${realtimeConnected ? t('realtimeSync') : t('lastSync')}: ${lastSyncAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
}

function broadcastDataChange() {
  localStorage.setItem('filmShopCloud.dataChangedAt', String(Date.now()));
}

window.addEventListener('storage', event => {
  if (event.key === 'filmShopCloud.dataChangedAt' && token) queueDataRevisionCheck();
});

['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(eventName => {
  window.addEventListener(eventName, () => getMessageAudioContext(), { once: true });
  window.addEventListener(eventName, markEmployeeInteraction, { passive: true });
  window.addEventListener(eventName, checkAiBossReminderAfterActivity, { passive: true });
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && token) {
    queueDataRevisionCheck();
    checkAiBossReminder();
  }
});
window.addEventListener('focus', () => { if (token) checkAiBossReminder(); });

function setPage(page) {
  uiNavigationRevision += 1;
  current = page;
  const url = new URL(window.location.href);
  if (page === 'customerTasks' || page === 'recruiting') url.searchParams.set('page', page);
  else url.searchParams.delete('page');
  window.history.replaceState({}, '', url);
  render({ resetScroll: true });
  requestAnimationFrame(() => window.scrollTo(0, 0));
}

const COMPANY_SCOPE_PAGES = new Set([
  'modules', 'clock', 'leave', 'warranties', 'pricing', 'customerTasks', 'aiRules', 'aiBoss',
  'fieldSales', 'customerCenter', 'prospects', 'recruiting', 'customerNurture', 'replyLibrary', 'shipments', 'portalCustomers',
  'personalNotes', 'audit', 'settings'
]);

function isCompanyScopePage(page = current) {
  return COMPANY_SCOPE_PAGES.has(page);
}

function setInventorySearch(value) {
  inventorySearch = value || '';
  const input = document.getElementById('inventorySearchInput');
  if (input && input.value !== inventorySearch) input.value = inventorySearch;
  const results = document.getElementById('inventorySearchResults');
  const count = document.getElementById('inventorySearchCount');
  if (results && current === 'inventory') {
    results.innerHTML = productTable(searchedProducts(), true, 'inventory-stock-table-scroll');
    enhanceEditableTableRows(results);
    if (count) count.textContent = inventorySearchCountText(state.products);
    return;
  }
  if (results && current === 'inventoryAlerts') {
    const alertRows = stockAlertProducts();
    results.innerHTML = inventoryAlertTable(true, null, true);
    enhanceEditableTableRows(results);
    if (count) count.textContent = inventorySearchCountText(alertRows);
    return;
  }
  render();
}

function setJobSearch(value) {
  jobSearch = value || '';
  const input = document.getElementById('jobSearchInput');
  if (input && input.value !== jobSearch) input.value = jobSearch;
  refreshJobPreview();
}

function setCustomerCenterSearch(value) {
  if (value !== customerCenterSearch) customerCenterRenderLimit = 200;
  customerCenterSearch = value || '';
  const input = document.getElementById('customerCenterSearchInput');
  if (input && input.value !== customerCenterSearch) input.value = customerCenterSearch;
  const results = document.getElementById('customerCenterSearchResults');
  const count = document.getElementById('customerCenterSearchCount');
  if (results && current === 'customerCenter') {
    results.innerHTML = customerCenterTable(searchedCustomerCenterRows());
    enhanceEditableTableRows(results);
    if (count) count.textContent = customerCenterSearchCountText();
    return;
  }
  render();
}

function setProspectSearch(value) {
  prospectSearch = value || '';
  const input = document.getElementById('prospectSearchInput');
  if (input && input.value !== prospectSearch) input.value = prospectSearch;
  const results = document.getElementById('prospectSearchResults');
  const count = document.getElementById('prospectSearchCount');
  if (results && current === 'prospects') {
    results.innerHTML = prospectTable(searchedProspectRows());
    enhanceEditableTableRows(results);
    if (count) count.textContent = prospectSearchCountText();
    return;
  }
  render();
}

function setJobDatePreset(value) {
  jobDatePreset = value || 'month';
  if (jobDatePreset !== 'custom') {
    const range = jobPresetRange(jobDatePreset);
    jobStartDate = range.start;
    jobEndDate = range.end;
  }
  render();
}

function setJobDateRange(field, value) {
  jobDatePreset = 'custom';
  if (field === 'start') jobStartDate = value || '';
  if (field === 'end') jobEndDate = value || '';
  render();
}

function setJobSourceFilter(value) {
  jobSourceFilter = value || '';
  refreshJobPreview();
}

function setJobPersonFilter(value) {
  jobPersonFilter = value || '';
  refreshJobPreview();
}

function clearJobFilters() {
  jobSearch = '';
  jobDatePreset = 'month';
  jobSourceFilter = '';
  jobPersonFilter = '';
  const range = jobPresetRange(jobDatePreset);
  jobStartDate = range.start;
  jobEndDate = range.end;
  render();
}

function refreshJobPreview() {
  const results = document.getElementById('jobSearchResults');
  const count = document.getElementById('jobSearchCount');
  const stats = document.getElementById('jobSourceStats');
  if (results && current === 'jobs') {
    const baseJobs = sortByDateDesc((state.jobs || []).filter(job => !job.deletedAt));
    const visibleJobs = searchedJobs(baseJobs);
    results.innerHTML = jobBoard(visibleJobs);
    if (stats) stats.innerHTML = sourceStatsTable(baseJobs, jobFilterDateLabel());
    if (count) count.textContent = jobSearchCountText(baseJobs);
    return;
  }
  render();
}

function normalizeSearchText(value) {
  return String(value ?? '').toLowerCase().replace(/\s+/g, '');
}

function localDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function monthKeyFromDate(value) {
  const text = String(value || '').slice(0, 10);
  return /^\d{4}-\d{2}/.test(text) ? text.slice(0, 7) : '';
}

function calendarMonthsInRange(range, fallbackJobs = []) {
  const months = new Set();
  const startMonth = monthKeyFromDate(range?.start);
  const endMonth = monthKeyFromDate(range?.end);
  if (startMonth && endMonth) {
    const cursor = new Date(`${startMonth}-01T00:00:00`);
    let guard = 0;
    while (localDateString(cursor).slice(0, 7) <= endMonth && guard < 240) {
      months.add(localDateString(cursor).slice(0, 7));
      cursor.setMonth(cursor.getMonth() + 1);
      guard += 1;
    }
  } else {
    if (startMonth) months.add(startMonth);
    if (endMonth) months.add(endMonth);
  }
  if (!months.size) fallbackJobs.forEach(job => {
    const month = monthKeyFromDate(job.date) || currentMonth();
    months.add(month);
  });
  return [...months];
}

function dateOffset(days) {
  const date = new Date(`${today()}T00:00:00`);
  date.setDate(date.getDate() + days);
  return localDateString(date);
}

function weekRange() {
  const date = new Date(`${today()}T00:00:00`);
  const startDate = new Date(date);
  startDate.setDate(date.getDate() - date.getDay());
  const endDate = new Date(startDate);
  endDate.setDate(startDate.getDate() + 6);
  return { start: localDateString(startDate), end: localDateString(endDate) };
}

function yearRange() {
  const year = today().slice(0, 4);
  return { start: `${year}-01-01`, end: `${year}-12-31` };
}

function jobPresetRange(preset = jobDatePreset) {
  if (preset === 'week') return weekRange();
  if (preset === 'year') return yearRange();
  return monthRange(currentMonth());
}

function activeJobDateRange() {
  if (jobDatePreset !== 'custom') {
    const range = jobPresetRange(jobDatePreset);
    if (!jobStartDate || !jobEndDate) {
      jobStartDate = range.start;
      jobEndDate = range.end;
    }
    return range;
  }
  return { start: jobStartDate || '', end: jobEndDate || '' };
}

function jobFilterDateLabel() {
  const range = activeJobDateRange();
  const label = {
    week: t('lastWeek'),
    month: t('lastMonth'),
    year: t('lastYear'),
    custom: t('customRange')
  }[jobDatePreset] || t('lastMonth');
  if (range.start && range.end) return `${label} ${range.start} - ${range.end}`;
  if (range.start) return `${label} ${range.start}+`;
  if (range.end) return `${label} <= ${range.end}`;
  return label;
}

function productSearchText(product) {
  return Object.values(product || {}).map(normalizeSearchText).join('|');
}

function searchedProducts(rows = state.products) {
  const query = normalizeSearchText(inventorySearch);
  if (!query) return rows;
  return rows.filter(product => productSearchText(product).includes(query));
}

function inventorySearchCountText(rows = state.products) {
  const total = rows.length;
  const matched = searchedProducts(rows).length;
  return lang === 'zh' ? `显示 ${matched} / ${total} 条` : `Showing ${matched} / ${total}`;
}

function inventorySearchBox(rows = state.products) {
  return `<div class="search-row" role="search" aria-label="${t('searchInventory')}">
    <input id="inventorySearchInput" value="${escapeHtml(inventorySearch)}" placeholder="${t('searchInventoryPlaceholder')}" oninput="setInventorySearch(this.value)" autocomplete="off" />
    <button class="btn" onclick="setInventorySearch('')">${t('clearSearch')}</button>
    <span id="inventorySearchCount" class="note">${inventorySearchCountText(rows)}</span>
  </div>`;
}

function jobSearchText(job) {
  return [
    job.date,
    job.scheduleDate,
    job.customer,
    job.phone,
    job.source,
    job.vehicle,
    job.vin,
    repName(job.leadRepId),
    repName(job.receptionRepId),
    job.salesRep,
    job.preparedBy,
    serviceLabelList(job),
    job.package,
    jobInstallerNames(job),
    job.status,
    job.paymentStatus,
    job.paymentMethod,
    job.price
  ].map(normalizeSearchText).join('|');
}

function jobMatchesDate(job) {
  const date = String(job.date || '').slice(0, 10);
  const range = activeJobDateRange();
  if (range.start && date < range.start) return false;
  if (range.end && date > range.end) return false;
  return true;
}

function jobMatchesSource(job) {
  if (!jobSourceFilter) return true;
  return normalizeSourceKey(job.source) === jobSourceFilter;
}

function jobPersonText(job) {
  return [
    repName(job.leadRepId),
    repName(job.receptionRepId),
    job.salesRep,
    job.preparedBy,
    jobInstallerNames(job)
  ].map(normalizeSearchText).join('|');
}

function jobMatchesPerson(job) {
  if (!jobPersonFilter) return true;
  return jobPersonText(job).includes(jobPersonFilter);
}

function branchScopedRows(rows = []) {
  if (isCompanyScopePage()) return rows || [];
  // The server has already applied each employee's branch and role scope.
  // ownerBranchFilter is an owner-only control and must not hide accessible
  // branches from managers or salespeople.
  if (user?.role !== 'owner') return rows || [];
  if (ownerBranchFilter === 'all') return rows || [];
  return (rows || []).filter(row => String(row?.branchId || '') === ownerBranchFilter);
}

function ownerBranchSwitcher() {
  if (isCompanyScopePage()) return `<div class="owner-branch-switcher company-scope"><span>${lang === 'zh' ? '经营范围' : 'Business scope'}</span><strong>${lang === 'zh' ? '公司合并' : 'Company combined'}</strong></div>`;
  const options = [['all', lang === 'zh' ? '公司合并' : 'Company'], ['', lang === 'zh' ? '待确认分店' : 'Pending branch'], ...branchOptions(false)];
  if (!options.some(([id]) => id === ownerBranchFilter)) ownerBranchFilter = 'all';
  return `<label class="owner-branch-switcher"><span>${lang === 'zh' ? '经营范围' : 'Business scope'}</span><select onchange="setOwnerBranchFilter(this.value)">${options.map(([id,label]) => `<option value="${escapeHtml(id)}" ${id === ownerBranchFilter ? 'selected' : ''}>${escapeHtml(label)}</option>`).join('')}</select></label>`;
}

function setOwnerBranchFilter(value) {
  ownerBranchFilter = String(value ?? 'all');
  localStorage.setItem('filmShopCloud.ownerBranch', ownerBranchFilter);
  render();
}

function filteredJobs(includeSearch = true) {
  const rows = sortByDateDesc(branchScopedRows(state.jobs || []))
    .filter(job => !job.deletedAt)
    .filter(jobMatchesDate)
    .filter(jobMatchesSource)
    .filter(jobMatchesPerson);
  return includeSearch ? searchedJobs(rows) : rows;
}

function orderMatchesDate(order) {
  const date = String(order.date || '').slice(0, 10);
  const range = activeJobDateRange();
  if (range.start && date < range.start) return false;
  if (range.end && date > range.end) return false;
  return true;
}

function orderMatchesPerson(order) {
  if (!jobPersonFilter) return true;
  return [order.salesRep, order.preparedBy].map(normalizeSearchText).join('|').includes(jobPersonFilter);
}

function filteredSalesOrders() {
  return branchScopedRows(state.salesOrders || [])
    .filter(orderMatchesDate)
    .filter(orderMatchesPerson);
}

function reimbursedExpenseRows() {
  return (state.reimbursements || []).filter(row => row.status === '已报销').map(row => ({
    id: `reimbursement-${row.id}`,
    date: row.reimbursedAt?.slice(0, 10) || row.date,
    category: `${lang === 'zh' ? '员工报销' : 'Reimbursement'} · ${row.category || ''}`,
    vendor: row.vendor || row.employeeName || '',
    amount: Number(row.amount || 0),
    note: `${row.reimbursementNo || ''} ${row.purpose || ''}`.trim(),
    recurring: false
    ,branchId: row.branchId || ''
  }));
}

function allOperatingExpenseRows() {
  return branchScopedRows([...(state.expenses || []), ...reimbursedExpenseRows()]);
}

function filteredExpenses(range = activeJobDateRange()) {
  return allOperatingExpenseRows().filter(expense => expenseAppliesToDateRange(expense, range));
}

function dateFallsInRange(value, range = activeJobDateRange()) {
  const date = String(value || '').slice(0, 10);
  if (!date) return false;
  return (!range.start || date >= range.start) && (!range.end || date <= range.end);
}

function filteredAccountingJobs(range = activeJobDateRange()) {
  return branchScopedRows(state.jobs || [])
    .filter(job => !job.deletedAt)
    .filter(job => dateFallsInRange(job.deliveredAt || job.date, range))
    .filter(jobMatchesSource)
    .filter(jobMatchesPerson);
}

function filteredAccountingSalesOrders(range = activeJobDateRange()) {
  return branchScopedRows(state.salesOrders || [])
    .filter(order => dateFallsInRange(order.shippedAt || order.date, range))
    .filter(orderMatchesPerson);
}

function accountingBalanceJobs(range = activeJobDateRange()) {
  return branchScopedRows(state.jobs || [])
    .filter(job => !job.deletedAt)
    .filter(job => !range.end || String(job.deliveredAt || job.date || '').slice(0, 10) <= range.end)
    .filter(jobMatchesSource)
    .filter(jobMatchesPerson);
}

function accountingBalanceSalesOrders(range = activeJobDateRange()) {
  return branchScopedRows(state.salesOrders || [])
    .filter(order => !range.end || String(order.shippedAt || order.date || '').slice(0, 10) <= range.end)
    .filter(orderMatchesPerson);
}

function searchedJobs(rows) {
  const query = normalizeSearchText(jobSearch);
  if (!query) return rows;
  return rows.filter(job => jobSearchText(job).includes(query));
}

function jobSearchCountText(rows) {
  const total = rows.length;
  const matched = searchedJobs(rows).length;
  return lang === 'zh' ? `显示 ${matched} / ${total} 条` : `Showing ${matched} / ${total}`;
}

function jobSearchBox(rows) {
  return `<div class="search-row" role="search" aria-label="${t('searchJobs')}">
    <input id="jobSearchInput" value="${escapeHtml(jobSearch)}" placeholder="${t('searchJobsPlaceholder')}" oninput="setJobSearch(this.value)" autocomplete="off" />
    <button class="btn" onclick="clearJobFilters()">${t('clearSearch')}</button>
    <span id="jobSearchCount" class="note">${jobSearchCountText(rows)}</span>
  </div>`;
}

function jobSourceOptions() {
  const sources = new Map();
  (state.jobs || []).forEach(job => {
    const label = canonicalSourceLabel(job.source);
    const key = normalizeSourceKey(label);
    if (key) sources.set(key, label);
  });
  return [['', t('allPlatforms')], ...[...sources.entries()].sort((a, b) => a[1].localeCompare(b[1]))];
}

function addJobPersonOption(map, value) {
  const label = String(value || '').trim();
  const key = normalizeSearchText(label);
  if (key && !map.has(key)) map.set(key, label);
}

function jobPersonOptions() {
  const people = new Map();
  (state.customerServiceReps || []).forEach(rep => addJobPersonOption(people, rep.name));
  (state.installers || []).forEach(installer => addJobPersonOption(people, installer.name));
  (state.users || []).forEach(employee => addJobPersonOption(people, employee.name));
  (state.jobs || []).forEach(job => {
    addJobPersonOption(people, repName(job.leadRepId));
    addJobPersonOption(people, repName(job.receptionRepId));
    addJobPersonOption(people, job.salesRep);
    addJobPersonOption(people, job.preparedBy);
    jobInstallerNames(job).split(/[,/，、]+/).forEach(name => addJobPersonOption(people, name));
  });
  return [['', t('allPeople')], ...[...people.entries()].sort((a, b) => a[1].localeCompare(b[1]))];
}

function render(options = {}) {
  if (!state) return;
  const pageContinuityState = options.resetScroll ? null : (options.pageContinuityState || capturePageContinuityState());
  const aiRulesUiState = current === 'aiRules' ? (options.aiRulesUiState || captureCustomerAiRulesUiState()) : null;
  window.Recruiting?.onAuthChanged?.();
  // Reuse the customer-center sort/search projection only within the current
  // rendered state. Any navigation, sync, mutation, branch switch, or language
  // repaint rebuilds it from current data.
  customerCenterAllRowsCache = null;
  customerCenterRowsCache.clear();
  const availablePages = pages.filter(([id]) => !pagePermissions[id] || hasAnyPerm(pagePermissions[id]));
  if (current !== 'modules' && !availablePages.some(([id]) => id === current)) current = 'modules';
  document.body.classList.toggle('modules-home', current === 'modules');
  const currentPage = availablePages.find(([id]) => id === current);
  document.getElementById('nav').innerHTML = `
    <button class="nav-btn ${current === 'modules' ? 'active' : ''}" onclick="setPage('modules')">
      <span>${navIcon('modules')}</span><span>${t('modules')}</span>
    </button>
    ${currentPage ? `<button class="nav-btn active" onclick="setPage('${currentPage[0]}')">
      <span>${navIcon(currentPage[0])}</span><span>${t(currentPage[1])}</span>
    </button>` : ''}
    ${user?.role === 'owner' ? ownerBranchSwitcher() : ''}
  `;
  const page = current === 'modules' ? ['modules', 'modules', 'modulesSub'] : currentPage;
  const pageTitle = document.getElementById('pageTitle');
  if (current === 'modules') {
    pageTitle.innerHTML = `<span class="home-title"><img class="home-title-mark" src="/quad-film-icon.png" alt="Quad Film" /><span>${lang === 'zh' ? 'QUAD 全球管理系统' : 'QUAD Global Management System'}</span></span>`;
  } else {
    pageTitle.textContent = t(page[1]);
  }
  document.getElementById('pageSub').textContent = t(page[2]);
  document.getElementById('view').innerHTML = current === 'modules'
    ? moduleGrid(availablePages.filter(([id]) => id !== 'personalNotes'))
    : views[current]();
  const quickAdd = document.querySelector('.toolbar .btn.primary');
  if (quickAdd) quickAdd.style.display = current !== 'modules' && writePermissions[current] && hasAnyPerm(writePermissions[current]) ? '' : 'none';
  applyStaticTranslations();
  updateMessageBadge();
  enhanceExpandablePanels();
  enhanceEditableTableRows(document.getElementById('view'));
  if (current === 'settings') setTimeout(loadMetaSettings, 0);
  if (current === 'clock') setTimeout(() => loadAttendanceReport(), 0);
  if (current === 'aiRules') {
    if (aiRulesUiState) restoreCustomerAiRulesUiState(aiRulesUiState, { restoreDrafts: true });
    else setTimeout(() => { loadCustomerAiRules(); loadCustomerAiSettings(); }, 0);
  }
  if (activeProspectWorkspaceId && !preserveProspectWorkspaceRender) renderProspectWorkspace();
  preserveProspectWorkspaceRender = false;
  restorePageContinuityState(pageContinuityState);
}

function messageUsers() {
  return (state.messageUsers || state.users || [])
    .filter(item => item.active !== false && item.id !== CUSTOMER_CODEX_ID)
    .sort((left, right) => {
      if (left.id === user?.id) return -1;
      if (right.id === user?.id) return 1;
      if (left.id === 'customer-codex') return -1;
      if (right.id === 'customer-codex') return 1;
      return String(left.name || left.email || '').localeCompare(String(right.name || right.email || ''), lang === 'zh' ? 'zh-CN' : 'en');
    });
}

function messageUserDisplayName(item) {
  const name = item?.name || item?.email || '';
  if (item?.id !== user?.id) return name;
  return lang === 'zh' ? `我自己（${name}）` : `Me (${name})`;
}

function messageUserCanCall(item) {
  return item && item.virtual !== true && item.voiceCallEnabled !== false;
}

function unreadMessages() {
  return (state.messages || []).filter(message => {
    const involvesCustomerCodex = message.groupId === CUSTOMER_CODEX_GROUP_ID ||
      message.fromUserId === CUSTOMER_CODEX_ID ||
      message.toUserId === CUSTOMER_CODEX_ID;
    // Older browser state may still contain the retired virtual Codex room
    // until the next server sync. Never let those messages keep a red badge.
    if (involvesCustomerCodex) return false;
    if (message.fromUserId === user?.id) return false;
    if (message.scope === 'group') return !(message.readByUserIds || []).includes(user?.id);
    return message.toUserId === user?.id && !message.readAt;
  });
}

function unreadMessageIds() {
  return unreadMessages().map(message => message.id).filter(Boolean);
}

function notifyNewUnreadMessages(previousUnreadIds) {
  const currentIds = unreadMessageIds();
  const previousSet = new Set(previousUnreadIds || []);
  knownUnreadMessageIds = currentIds;
  if (!previousUnreadIds) return;
  const hasNewUnread = currentIds.some(id => !previousSet.has(id));
  if (hasNewUnread) playMessageSound();
}

function getMessageAudioContext() {
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return null;
  if (!messageAudioContext) messageAudioContext = new AudioCtor();
  if (messageAudioContext.state === 'suspended') {
    messageAudioContext.resume().catch(() => {});
  }
  return messageAudioContext;
}

function playTone(ctx, startAt, frequency) {
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(frequency, startAt);
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(0.18, startAt + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.16);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(startAt);
  oscillator.stop(startAt + 0.18);
}

function playMessageSound() {
  const ctx = getMessageAudioContext();
  if (!ctx || ctx.state === 'suspended') return;
  const start = ctx.currentTime + 0.02;
  playTone(ctx, start, 880);
  playTone(ctx, start + 0.22, 1175);
}

function unreadCountFromUser(userId) {
  if (userId === GROUP_CHAT_ID) return unreadMessages().filter(message => message.groupId === 'all-staff').length;
  if (userId === CUSTOMER_CODEX_ID) return 0;
  return unreadMessages().filter(message => message.scope !== 'group' && message.fromUserId === userId).length;
}

function messageMentionsUser(message, targetUser) {
  const text = String(message?.text || '');
  const name = String(targetUser?.name || '').trim();
  if (!text || !name) return false;
  const aliases = [name, name.split(/\s+/)[0]].filter((item, index, all) => item && all.indexOf(item) === index);
  return aliases.some(alias => text.toLocaleLowerCase().includes(`@${alias.toLocaleLowerCase()}`));
}

function unreadMentionForUser(targetUser) {
  return (state.messages || []).some(message =>
    message.scope === 'group' &&
    message.fromUserId !== targetUser?.id &&
    !(message.readByUserIds || []).includes(targetUser?.id) &&
    messageMentionsUser(message, targetUser)
  );
}

function currentUserHasUnreadMention() {
  return Boolean(user?.id && unreadMentionForUser(user));
}

function updateMessageBadge() {
  const badge = document.getElementById('messageBadge');
  if (!badge) return;
  const count = unreadMessages().length;
  badge.textContent = currentUserHasUnreadMention() ? '@' : (count > 99 ? '99+' : String(count));
  badge.classList.toggle('mention', currentUserHasUnreadMention());
  badge.classList.toggle('hidden', count <= 0);
}

function openMessages(selectedUserId = '') {
  uiNavigationRevision += 1;
  const users = messageUsers();
  const firstUnread = unreadMessages()[0];
  const rememberedMessageUserId = rememberedInternalMessageThread(users);
  const nextMessageUserId = selectedUserId || activeMessageUserId || rememberedMessageUserId || (firstUnread?.scope === 'group' ? GROUP_CHAT_ID : firstUnread?.fromUserId) || GROUP_CHAT_ID;
  activeMessageUserId = nextMessageUserId;
  resolveActiveMessageThread(users);
  rememberInternalMessageThread(activeMessageUserId);
  const title = lang === 'zh' ? '站内留言' : 'Messages';
  renderMessageModal(title, { forceLatest:true });
  if (activeMessageUserId) {
    void markMessagesRead(activeMessageUserId, { forceLatest:true })
      .finally(() => refreshInternalMessages());
  }
}

function internalMessageThreadStorageKey() {
  return `filmShopCloud.internalMessageThread.${user?.id || user?.email || 'anonymous'}`;
}

function internalMessageDraftStorageKey(threadId = activeMessageUserId) {
  return `filmShopCloud.internalMessageDraft.${user?.id || user?.email || 'anonymous'}.${encodeURIComponent(threadId || 'none')}`;
}

function internalMessageDraft(threadId = activeMessageUserId) {
  if (!threadId) return '';
  try { return String(localStorage.getItem(internalMessageDraftStorageKey(threadId)) || ''); } catch { return ''; }
}

function saveInternalMessageDraft(value, threadId = activeMessageUserId) {
  if (!threadId) return;
  try {
    const key = internalMessageDraftStorageKey(threadId);
    if (String(value || '') === '') localStorage.removeItem(key);
    else localStorage.setItem(key, String(value));
  } catch {}
}

function applyInternalMessageTombstones(snapshot) {
  if (!snapshot || !Array.isArray(snapshot.messages) || !deletedInternalMessageIds.size) return snapshot;
  snapshot.messages = snapshot.messages.filter(message => !deletedInternalMessageIds.has(String(message?.id || '')));
  return snapshot;
}

function rememberInternalMessageThread(threadId) {
  if (!threadId || !user) return;
  try { localStorage.setItem(internalMessageThreadStorageKey(), threadId); } catch {}
}

function rememberedInternalMessageThread(users = messageUsers()) {
  let remembered = '';
  try { remembered = String(localStorage.getItem(internalMessageThreadStorageKey()) || ''); } catch {}
  if ([GROUP_CHAT_ID, CUSTOMER_CODEX_ID].includes(remembered)) return remembered === CUSTOMER_CODEX_ID ? GROUP_CHAT_ID : remembered;
  if (users.some(item => item.id === remembered)) return remembered;
  return messageThreadMessagesForState(state, remembered).length ? remembered : '';
}

function messageThreadMessagesForState(snapshot, threadId) {
  const messages = Array.isArray(snapshot?.messages) ? snapshot.messages : [];
  if (!threadId) return [];
  if (threadId === GROUP_CHAT_ID) return messages.filter(message => message.groupId === 'all-staff');
  if (threadId === CUSTOMER_CODEX_ID) return messages.filter(message => message.groupId === CUSTOMER_CODEX_GROUP_ID);
  return messages.filter(message =>
    (message.fromUserId === user?.id && message.toUserId === threadId)
    || (message.fromUserId === threadId && message.toUserId === user?.id)
  );
}

function resolveActiveMessageThread(users = messageUsers()) {
  if (!activeMessageUserId || activeMessageUserId === CUSTOMER_CODEX_ID) activeMessageUserId = GROUP_CHAT_ID;
  if (activeMessageUserId !== GROUP_CHAT_ID) {
    const contactExists = users.some(item => item.id === activeMessageUserId);
    const historyExists = messageThreadMessagesForState(state, activeMessageUserId).length > 0;
    if (!contactExists && !historyExists) activeMessageUserId = GROUP_CHAT_ID;
  }
  rememberInternalMessageThread(activeMessageUserId);
  return activeMessageUserId;
}

async function refreshInternalMessages() {
  if (!token || !state) return;
  if (internalMessageRefreshPromise) return internalMessageRefreshPromise;
  const threadId = activeMessageUserId;
  internalMessageRefreshPromise = (async () => {
    try {
      const result = await api('/api/messages', { timeoutMs: 30000 });
      if (!state || activeMessageUserId !== threadId) return;
      const incomingMessages = Array.isArray(result.messages)
        ? result.messages.filter(message => !deletedInternalMessageIds.has(String(message?.id || '')))
        : null;
      const visibleMessagesBeforeRefresh = messageThreadMessagesForState(state, threadId);
      const visibleMessagesAfterRefresh = messageThreadMessagesForState({ messages: incomingMessages || [] }, threadId);
      const latestVisibleMessageBeforeRefresh = visibleMessagesBeforeRefresh.at(-1);
      const latestVisibleMessageAfterRefresh = visibleMessagesAfterRefresh.at(-1);
      const receivedNewVisibleMessage = Boolean(
        incomingMessages
        && visibleMessagesAfterRefresh.length > visibleMessagesBeforeRefresh.length
        && String(latestVisibleMessageAfterRefresh?.id || latestVisibleMessageAfterRefresh?.clientRequestId || '')
          !== String(latestVisibleMessageBeforeRefresh?.id || latestVisibleMessageBeforeRefresh?.clientRequestId || '')
      );
      // A transient empty response must never erase a thread that is already on
      // screen. Keep the durable local snapshot and let the next poll reconcile.
      if (incomingMessages && !(visibleMessagesBeforeRefresh.length && !visibleMessagesAfterRefresh.length)) {
        state.messages = incomingMessages;
      }
      state.canDeleteInternalMessages = result.canDeleteInternalMessages === true;
      state.historyThreads = result.historyThreads || [];
      if (Array.isArray(result.users) && (result.users.length || !(state.messageUsers || []).length)) {
        state.messageUsers = result.users;
      }
      if (document.getElementById('modal')?.classList.contains('message-modal-open') && !internalMessageInputActive()) {
        renderMessageModal(undefined, { forceLatest: receivedNewVisibleMessage && document.getElementById("messageThread")?.dataset.followLatest === "true" });
      }
      updateMessageBadge();
    } catch (error) {
      console.warn('Internal message refresh failed', error);
    } finally {
      internalMessageRefreshPromise = null;
    }
  })();
  return internalMessageRefreshPromise;
}

function messageTimeInZone(timeZone) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone,
    month:'2-digit',
    day:'2-digit',
    hour:'2-digit',
    minute:'2-digit',
    hour12:false,
    hourCycle:'h23'
  }).formatToParts(new Date()).map(part => [part.type, part.value]));
  return `${parts.month}/${parts.day} ${parts.hour}:${parts.minute}`;
}

function updateMessageTimeZones() {
  const beijing = document.getElementById('beijingMessageTime');
  const losAngeles = document.getElementById('losAngelesMessageTime');
  if (beijing) beijing.textContent = messageTimeInZone('Asia/Shanghai');
  if (losAngeles) losAngeles.textContent = messageTimeInZone('America/Los_Angeles');
}

function updateSidebarTimeZones() {
  const beijing = document.getElementById('beijingSidebarTime');
  const losAngeles = document.getElementById('losAngelesSidebarTime');
  if (beijing) beijing.textContent = messageTimeInZone('Asia/Shanghai');
  if (losAngeles) losAngeles.textContent = messageTimeInZone('America/Los_Angeles');
}

function startSidebarTimeZones() {
  clearInterval(sidebarTimeZoneTimer);
  updateSidebarTimeZones();
  sidebarTimeZoneTimer = setInterval(updateSidebarTimeZones, 1000);
}

function startMessageTimeZones() {
  const clocks = document.getElementById('messageTimeZones');
  if (clocks) clocks.hidden = false;
  clearInterval(messageTimeZoneTimer);
  updateMessageTimeZones();
  messageTimeZoneTimer = setInterval(updateMessageTimeZones, 1000);
}

function stopMessageTimeZones() {
  clearInterval(messageTimeZoneTimer);
  messageTimeZoneTimer = null;
  const clocks = document.getElementById('messageTimeZones');
  if (clocks) clocks.hidden = true;
}

function internalMessageInputActive() {
  const input = document.getElementById('messageText');
  return internalMessageComposing
    || Boolean(input && document.activeElement === input)
    || Boolean(document.activeElement?.matches?.('.message-contact-search, .message-history-search'))
    || Boolean(internalHistory?.query || internalHistory?.loading)
    || messageVoiceStarting
    || Boolean(messageRecorder);
}

function clearMessageThreadLatestTimers() {
  messageThreadLatestTimers.forEach(timer => clearTimeout(timer));
  messageThreadLatestTimers = [];
}

function scrollMessageThreadToLatest(list) {
  if (!list || list.dataset.conversationId !== activeMessageUserId) return;
  list.scrollTop = list.scrollHeight;
  const anchor = list.querySelector('#messageThreadLatest');
  if (anchor && list.scrollHeight - list.clientHeight - list.scrollTop > 2) {
    anchor.scrollIntoView({ block:'end', inline:'nearest' });
  }
}

function keepNewlyOpenedMessageThreadAtLatest(list) {
  clearMessageThreadLatestTimers();
  const followLatest = () => {
    if (list.dataset.followLatest === 'true') scrollMessageThreadToLatest(list);
  };
  [0, 80, 180].forEach(delay => {
    messageThreadLatestTimers.push(setTimeout(followLatest, delay));
  });
  list.querySelectorAll('img, video').forEach(media => {
    if (!media.complete || media.readyState < 1) media.addEventListener('load', followLatest, { once:true });
    if (media.tagName === 'VIDEO') media.addEventListener('loadedmetadata', followLatest, { once:true });
  });
  const markUserScrollIntent = () => {
    list.dataset.userScrollIntent = 'true';
    clearMessageThreadLatestTimers();
  };
  list.addEventListener('wheel', markUserScrollIntent, { passive:true, once:true });
  list.addEventListener('touchstart', markUserScrollIntent, { passive:true, once:true });
  list.addEventListener('pointerdown', event => {
    if (event.offsetX >= list.clientWidth - 24) markUserScrollIntent();
  }, { passive:true });
}

function captureMessageThreadScrollAnchor(list) {
  if (!list) return null;
  const listTop = list.getBoundingClientRect().top;
  const row = [...list.querySelectorAll('.message-row[data-message-id]')]
    .find(item => item.getBoundingClientRect().bottom > listTop + 1);
  if (!row) return null;
  return { id: row.dataset.messageId || '', offset: row.getBoundingClientRect().top - listTop };
}

function restoreMessageThreadScrollAnchor(list, anchor, fallbackScrollTop = 0) {
  if (!list) return;
  const row = anchor?.id
    ? [...list.querySelectorAll('.message-row[data-message-id]')].find(item => item.dataset.messageId === anchor.id)
    : null;
  if (!row) {
    list.scrollTop = fallbackScrollTop;
    return;
  }
  const currentOffset = row.getBoundingClientRect().top - list.getBoundingClientRect().top;
  list.scrollTop += currentOffset - Number(anchor.offset || 0);
}

function renderMessageModal(title = (lang === 'zh' ? '站内留言' : 'Messages'), options = {}) {
  const users = messageUsers();
  resolveActiveMessageThread(users);
  const previousThread = document.getElementById('messageThread');
  if (!previousThread || internalHistory?.threadId !== activeMessageUserId || internalHistory?.userId !== user?.id) {
    internalHistory = { threadId: activeMessageUserId, userId: user?.id, rows: [], query: '', nextBefore: null };
  }
  const contactSearch = document.querySelector('.message-contact-search')?.value || '';
  const peopleScroll = document.querySelector('.message-people')?.scrollTop || 0;
  const previousInput = document.getElementById('messageText');
  if (previousInput && previousThread?.dataset.conversationId) {
    saveInternalMessageDraft(previousInput.value, previousThread.dataset.conversationId);
  }
  const sameConversation = previousThread?.dataset.conversationId === activeMessageUserId;
  const previousScrollTop = sameConversation ? previousThread.scrollTop : 0;
  const previousScrollAnchor = sameConversation ? captureMessageThreadScrollAnchor(previousThread) : null;
  const previousDistanceFromBottom = sameConversation
    ? previousThread.scrollHeight - previousThread.clientHeight - previousThread.scrollTop
    : 0;
  const shouldFollowLatest = Boolean(options.forceLatest || !sameConversation || (!options.loadingOlder && previousDistanceFromBottom < 100));
  clearMessageThreadLatestTimers();
  messageThreadResizeObserver?.disconnect();
  messageThreadResizeObserver = null;
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalBody').innerHTML = messageModalHtml(users);
  const contactInput = document.querySelector('.message-contact-search');
  if (contactInput) {
    contactInput.value = contactSearch;
    filterInternalContacts(contactSearch);
    document.querySelector('.message-people').scrollTop = peopleScroll;
  }
  const restoredInput = document.getElementById('messageText');
  if (restoredInput) restoredInput.value = internalMessageDraft(activeMessageUserId);
  document.getElementById('modalSave').textContent = lang === 'zh' ? '关闭' : 'Close';
  document.getElementById('modalSave').onclick = closeModal;
  document.getElementById('modal').classList.add('open', 'message-modal-open');
  document.body.classList.add('modal-lock');
  startMessageTimeZones();
  const restoreMessagePosition = () => {
    const list = document.getElementById('messageThread');
    if (!list || list.dataset.conversationId !== activeMessageUserId) return;
    if (list.dataset.followLatest === 'true') scrollMessageThreadToLatest(list);
    else restoreMessageThreadScrollAnchor(list, previousScrollAnchor, previousScrollTop);
  };
  const list = document.getElementById('messageThread');
  if (list) {
    list.dataset.conversationId = activeMessageUserId;
    list.dataset.followLatest = shouldFollowLatest ? 'true' : 'false';
    list.dataset.userScrollIntent = 'false';
    list.addEventListener('scroll', () => {
      const distance = list.scrollHeight - list.clientHeight - list.scrollTop;
      if (distance < 100) {
        list.dataset.followLatest = 'true';
        list.dataset.userScrollIntent = 'false';
      } else if (list.dataset.userScrollIntent === 'true') {
        list.dataset.followLatest = 'false';
      }
    }, { passive:true });
    if (window.ResizeObserver) {
      messageThreadResizeObserver = new ResizeObserver(() => {
        if (list.dataset.followLatest === 'true') scrollMessageThreadToLatest(list);
      });
      messageThreadResizeObserver.observe(list);
      [...list.children].forEach(child => messageThreadResizeObserver.observe(child));
    }
    if (shouldFollowLatest) keepNewlyOpenedMessageThreadAtLatest(list);
  }
  requestAnimationFrame(() => {
    restoreMessagePosition();
    requestAnimationFrame(restoreMessagePosition);
  });
}

function toggleInternalTranslations(button) {
  const hidden = button.closest('.message-chat').classList.toggle('hide-translations');
  button.textContent = hidden ? (lang === 'zh' ? '显示译文' : 'Show translations') : (lang === 'zh' ? '隐藏译文' : 'Hide translations');
  try { localStorage.setItem(internalMessageDraftStorageKey() + '.hideTranslations', String(hidden)); } catch {}
}

function filterInternalContacts(value) {
  const query = value.trim().toLowerCase();
  document.querySelectorAll('[data-contact-search]').forEach(button => {
    button.hidden = !button.dataset.contactSearch.includes(query);
  });
}

function internalVisibleMessages() {
  const current = conversationMessages(activeMessageUserId);
  if (!internalHistory || internalHistory.threadId !== activeMessageUserId) return current;
  const ids = new Set(current.map(message => message.id));
  const older = internalHistory.rows.filter(message => !deletedInternalMessageIds.has(message.id));
  return internalHistory.query ? older : [...older.filter(message => !ids.has(message.id)), ...current];
}

function jumpToLatestInternalMessage() {
  if (!internalHistory) return;
  if (internalHistory.query) {
    internalHistory = { ...internalHistory, query: '', rows: [], nextBefore: null, loading: false };
  }
  renderMessageModal(undefined, { forceLatest: true });
}

async function loadInternalHistory(search) {
  const history = internalHistory;
  const input = document.querySelector('.message-history-search');
  if (!history || !input) return;
  const query = search ? input.value.trim() : history.query;
  if (search && !query) return jumpToLatestInternalMessage();
  if (history.loading) return;
  const inputValue = input.value;
  const params = new URLSearchParams({ threadId: history.threadId, q: query });
  const before = history.nextBefore || internalVisibleMessages().find(message => !message.pending)?.id;
  if (!search && before) params.set('before', before);
  history.loading = true;
  try {
    const result = await api('/api/messages?' + params);
    if (internalHistory !== history || user?.id !== history.userId || !input.isConnected) return;
    if (input.value !== inputValue) return;
    history.rows = search ? result.messages : [...result.messages, ...history.rows];
    history.query = query;
    history.nextBefore = result.hasMore ? result.nextBefore : '';
    renderMessageModal(undefined, { forceLatest: search, loadingOlder: !search });
  } catch (error) {
    if (internalHistory === history) alert(error.message);
  } finally {
    history.loading = false;
  }
}

function messageModalHtml(users) {
  const history = internalHistory;
  const thread = internalVisibleMessages();
  const threadIndex = new Map(thread.map(message => [message.id, message]));
  const more = history.nextBefore || (!history.query && history.nextBefore === null && state.historyThreads?.includes(activeMessageUserId));
  let hideTranslations = false;
  try { hideTranslations = localStorage.getItem(internalMessageDraftStorageKey() + '.hideTranslations') === 'true'; } catch {}
  const isGroup = activeMessageUserId === GROUP_CHAT_ID;
  const activeUser = isGroup ? null : users.find(item => item.id === activeMessageUserId);
  const historicalMessage = !isGroup && !activeUser ? thread.find(message => message.fromUserId === activeMessageUserId || message.toUserId === activeMessageUserId) : null;
  const historicalName = historicalMessage?.fromUserId === activeMessageUserId ? historicalMessage.fromName : historicalMessage?.toName;
  const activeName = isGroup
    ? (lang === 'zh' ? '全体员工群聊' : 'All Staff Group')
    : (activeUser ? messageUserDisplayName(activeUser) : (historicalName || (lang === 'zh' ? '历史联系人' : 'Previous contact')));
  const group = { id: GROUP_CHAT_ID, name: lang === 'zh' ? '全体员工群聊' : 'All Staff Group' };
  const contacts = [group, ...users].map(item => ({ item, latest: conversationMessages(item.id).at(-1) }))
    .sort((a, b) => String(b.latest?.createdAt || '').localeCompare(String(a.latest?.createdAt || '')));
  return `<div class="message-layout">
    <div class="message-people">
      ${user?.role === 'owner' || user?.permissions?.websiteMessagesReceive === true ? '<button class="message-person" onclick="WebsiteStaff.open()">🌐 <span>网站客户留言 / Website messages</span><strong data-website-count></strong></button>' : ''}
      <input type="search" class="message-contact-search" placeholder="${lang === 'zh' ? '搜索联系人或最近消息' : 'Search contacts or recent messages'}" oninput="filterInternalContacts(this.value)">
      ${contacts.map(({item, latest}) => {
        const isStaffGroup = item.id === GROUP_CHAT_ID;
        const unread = unreadCountFromUser(item.id);
        const mentioned = isStaffGroup ? currentUserHasUnreadMention() : unreadMentionForUser(item);
        const preview = latest?.text || latest?.attachment?.name || '';
        const time = latest?.createdAt ? new Date(latest.createdAt).toLocaleString([], {month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit'}) : '';
        const avatar = isStaffGroup ? '<span class="message-group-avatar">群</span>' : userAvatarHtml(item, 'small');
        return `<button class="message-person ${isStaffGroup ? 'message-group-person' : ''} ${item.id === activeMessageUserId ? 'active' : ''}" data-contact-search="${escapeHtml([item.name, item.email, preview].join(' ').toLowerCase())}" onclick="selectMessageUser('${item.id}')">
          <span class="message-person-identity"><span class="message-avatar-with-badge">${avatar}${mentioned ? '<i class="message-at-badge">@</i>' : ''}</span>
          <span class="message-person-detail"><span>${escapeHtml(messageUserDisplayName(item))}</span><small>${escapeHtml(preview)} ${escapeHtml(time)}</small></span></span>
          ${unread ? `<strong>${unread > 99 ? '99+' : unread}</strong>` : ''}
        </button>`;
      }).join('')}
    </div>
    <div class="message-chat ${hideTranslations ? 'hide-translations' : ''}">
      <div class="message-chat-head"><span>${escapeHtml(activeName)}</span>
        <div class="message-history-actions">
          <input type="search" class="message-history-search" placeholder="${lang === 'zh' ? '搜索本会话' : 'Search this chat'}" value="${escapeHtml(history.query)}" onkeydown="if(event.key === 'Enter' && !event.isComposing) loadInternalHistory(true)" oninput="if(!this.value && internalHistory.query) loadInternalHistory(true)">
          <button class="btn" onclick="loadInternalHistory(true)">${lang === 'zh' ? '搜索' : 'Search'}</button>
          <button class="btn" onclick="toggleInternalTranslations(this)">${hideTranslations ? (lang === 'zh' ? '显示译文' : 'Show translations') : (lang === 'zh' ? '隐藏译文' : 'Hide translations')}</button>
          <button class="btn message-jump-latest" onclick="jumpToLatestInternalMessage()">${lang === 'zh' ? '最新消息' : 'Latest'}</button>
        </div>
      </div>
      <div class="message-thread" id="messageThread">
        ${more ? `<button class="btn message-history-load" onclick="loadInternalHistory(false)">${lang === 'zh' ? '加载更早消息' : 'Load older messages'}</button>` : ''}
        ${thread.length ? thread.map(message => messageBubbleHtml(message, threadIndex)).join('') : `<div class="note">${history.query ? (lang === 'zh' ? '没有匹配的消息' : 'No matches') : (lang === 'zh' ? '还没有留言。' : 'No messages yet.')}</div>`}
        <div class="message-thread-latest" id="messageThreadLatest" aria-hidden="true"></div>
      </div>
    <div class="message-compose"
        ondragenter="handleInternalMessageDragEnter(event)"
        ondragover="handleInternalMessageDragOver(event)"
        ondragleave="handleInternalMessageDragLeave(event)"
        ondrop="handleInternalMessageDrop(event)">
        <div class="message-image-drop-hint" aria-hidden="true">${lang === 'zh' ? '松开鼠标，添加图片或文件' : 'Drop images or files here'}</div>
        ${window.QuadMessageActions?.composeHtml?.(activeMessageUserId) || ''}
        <div class="message-tools">
          <button class="btn" onclick="document.getElementById('messageImageInput').click()">${lang === 'zh' ? '图片' : 'Image'}</button>
          <button class="btn" onclick="document.getElementById('messageVideoInput').click()">${lang === 'zh' ? '视频' : 'Video'}</button>
          <button class="btn" onclick="document.getElementById('messageFileInput').click()">${lang === 'zh' ? '文件' : 'File'}</button>
          <button class="btn message-hold-voice" id="messageVoiceBtn" type="button"
            onclick="toggleVoiceMessageRecording(event)"
            oncontextmenu="event.preventDefault()">${lang === 'zh' ? '点击录音（最长60秒）' : 'Tap to record (60 sec max)'}</button>
          <button class="btn message-ai-button" type="button" onclick="openInternalMessageAnalysis()">✨ ${lang === 'zh' ? 'AI 分析' : 'AI analysis'}</button>
          ${isGroup || messageUserCanCall(activeUser) ? `<button class="btn quad-call-tool-button" type="button" onclick="QuadCalls.enableNotifications(); ${isGroup ? 'QuadCalls.startGroup()' : `QuadCalls.startDirect('${activeUser?.id || ''}')`}">📞 ${lang === 'zh' ? '语音通话' : 'Voice call'}</button>` : ''}
          <input class="hidden" id="messageImageInput" type="file" accept="image/*" multiple onchange="stageInternalFiles(this.files, 'image'); this.value='';" />
          <input class="hidden" id="messageVideoInput" type="file" accept="video/*" multiple onchange="stageInternalFiles(this.files, 'video'); this.value='';" />
          <input class="hidden" id="messageFileInput" type="file" multiple onchange="stageInternalFiles(this.files, 'file'); this.value='';" />
        </div>
        <div id="internalMessagePendingImage">${internalMessagePendingImageHtml()}</div>
        <textarea id="messageText" lang="zh-CN" autocomplete="off" autocorrect="on" spellcheck="true"
          oninput="saveInternalMessageDraft(this.value)"
          oncompositionstart="internalMessageComposing=true"
          oncompositionend="internalMessageComposing=false; saveInternalMessageDraft(this.value)"
          onkeydown="handleInternalMessageKey(event)"
          onpaste="handleInternalMessagePaste(event)"
          placeholder="${lang === 'zh' ? '输入留言，可粘贴图片或拖入文件…' : 'Type a message, paste or drag in an image...'}"></textarea>
        <button class="btn primary" onclick="sendInternalMessage()">${lang === 'zh' ? '发送' : 'Send'}</button>
      </div>
    </div>
  </div>`;
}

function currentMessageAnalysis() {
  return (state?.messageAnalyses || []).filter(item => item.threadId === activeMessageUserId).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))[0] || null;
}

function messageAnalysisList(items) {
  const rows = Array.isArray(items) ? items.filter(Boolean) : [];
  return rows.length ? `<ul>${rows.map(item => `<li>${escapeHtml(typeof item === 'string' ? item : (item.title || item.text || item.description || JSON.stringify(item)))}</li>`).join('')}</ul>` : `<p class="note">${lang === 'zh' ? '暂无' : 'None'}</p>`;
}

function renderInternalMessageAnalysis(analysis = currentMessageAnalysis(), busyText = '') {
  let layer = document.getElementById('messageAiAnalysisLayer');
  if (!layer) { layer = document.createElement('div'); layer.id = 'messageAiAnalysisLayer'; document.body.appendChild(layer); }
  const task = analysis?.suggestedTask || {};
  layer.innerHTML = `<div class="message-ai-analysis-backdrop"><section class="message-ai-analysis-card"><button class="message-ai-close" onclick="closeInternalMessageAnalysis()">×</button>
    <h2>✨ ${lang === 'zh' ? '聊天 AI 分析' : 'Chat AI analysis'}</h2>
    ${busyText ? `<div class="message-ai-busy">${escapeHtml(busyText)}</div>` : ''}
    ${analysis ? `<div class="message-ai-meta">${escapeHtml(analysis.threadName || '')} · ${escapeHtml(analysis.date || '')}</div>
      <section><h3>${lang === 'zh' ? '摘要' : 'Summary'}</h3><p>${escapeHtml(analysis.summary || '')}</p></section>
      <section><h3>${lang === 'zh' ? '重点' : 'Key points'}</h3>${messageAnalysisList(analysis.keyPoints)}</section>
      <section><h3>${lang === 'zh' ? '决定' : 'Decisions'}</h3>${messageAnalysisList(analysis.decisions)}</section>
      <section><h3>${lang === 'zh' ? '行动项' : 'Action items'}</h3>${messageAnalysisList(analysis.actionItems)}</section>
      ${task.title ? `<section class="message-ai-task"><h3>${lang === 'zh' ? '任务建议（尚未创建）' : 'Suggested task (not created)'}</h3><strong>${escapeHtml(task.title)}</strong><p>${escapeHtml(task.description || '')}</p></section>` : ''}
      <footer><button class="btn" onclick="runInternalMessageAnalysis()">${lang === 'zh' ? '重新分析当天聊天' : 'Analyze today again'}</button>${task.title ? `<button class="btn primary" ${analysis.taskId ? 'disabled' : ''} onclick="createTaskFromMessageAnalysis('${analysis.id}')">${analysis.taskId ? (lang === 'zh' ? '督办任务已生成' : 'Task created') : (lang === 'zh' ? '确认生成督办任务' : 'Create task')}</button>` : ''}</footer>`
      : `<p>${lang === 'zh' ? '这里保存当天聊天的 AI 摘要。分析不会自动生成任务。' : 'AI summaries for today are saved here. Analysis does not create tasks.'}</p><footer><button class="btn primary" onclick="runInternalMessageAnalysis()">${lang === 'zh' ? 'AI 分析当天聊天' : 'Analyze today'}</button></footer>`}
  </section></div>`;
}

function openInternalMessageAnalysis() { renderInternalMessageAnalysis(); }
function closeInternalMessageAnalysis() { document.getElementById('messageAiAnalysisLayer')?.remove(); }

async function runInternalMessageAnalysis() {
  renderInternalMessageAnalysis(currentMessageAnalysis(), lang === 'zh' ? '正在分析并保存…' : 'Analyzing and saving…');
  try {
    const result = await api('/api/messages/analysis', { method:'POST', body:JSON.stringify({ threadId:activeMessageUserId }) });
    if (result.data) state = result.data;
    renderInternalMessageAnalysis(result.analysis);
  } catch (error) { renderInternalMessageAnalysis(currentMessageAnalysis()); alert(error.message || error); }
}

async function createTaskFromMessageAnalysis(id) {
  if (!confirm(lang === 'zh' ? '确认根据这份聊天分析生成督办任务？' : 'Create a task from this chat analysis?')) return;
  renderInternalMessageAnalysis(currentMessageAnalysis(), lang === 'zh' ? '正在生成督办任务…' : 'Creating task…');
  try {
    const result = await api(`/api/messages/analysis/${encodeURIComponent(id)}/task`, { method:'POST', body:'{}' });
    if (result.data) state = result.data;
    renderInternalMessageAnalysis(result.analysis);
  } catch (error) { renderInternalMessageAnalysis(currentMessageAnalysis()); alert(error.message || error); }
}

function handleInternalMessageKey(event) {
  if (event.key !== 'Enter' || event.shiftKey || event.isComposing || internalMessageComposing || event.keyCode === 229) return;
  event.preventDefault();
  if (!event.repeat) void sendInternalMessage();
}

function internalQuoteText(message) {
  if (!message) return lang === 'zh' ? '原消息不可用' : 'Original message unavailable';
  const summary = message.text || message.attachment?.name || '';
  return escapeHtml(`${message.fromName || ''} · ${summary.slice(0, 100)}`);
}

function selectInternalQuote(button) {
  const id = button.closest('.message-row')?.dataset.messageId;
  if (!id) return;
  const quoted = internalVisibleMessages().find(row => row.id === id);
  if (!quoted) return;
  internalReplyDrafts.set(activeMessageUserId, {id, preview: internalQuoteText(quoted)});
  jumpToLatestInternalMessage();
  document.getElementById('messageText')?.focus();
}

function clearInternalQuote() {
  internalReplyDrafts.delete(activeMessageUserId);
  document.querySelector('.message-quote-draft')?.remove();
}

function forwardInternalMessage(button) {
  const id = button.closest('.message-row')?.dataset.messageId;
  const message = internalVisibleMessages().find(row => row.id === id);
  if (!message || message.attachment?.expired) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'message-forward';
  const options = messageUsers().map(item => `<option value="${escapeHtml(item.id)}">${escapeHtml(messageUserDisplayName(item))}</option>`);
  dialog.innerHTML = `<form method="dialog">
    <strong>${lang === 'zh' ? '转发给' : 'Forward to'}</strong>
    <p>${internalQuoteText(message)}</p>
    <select required><option value="">${lang === 'zh' ? '选择联系人' : 'Choose a contact'}</option>
      ${options.join('')}<option value="${GROUP_CHAT_ID}">${lang === 'zh' ? '全体员工群聊' : 'All staff'}</option>
    </select>
    <button type="button" class="btn" onclick="this.closest('dialog').close()">${lang === 'zh' ? '取消' : 'Cancel'}</button>
    <button type="submit" class="btn primary">${lang === 'zh' ? '确认转发' : 'Forward'}</button>
  </form>`;
  dialog.onclose = () => dialog.remove();
  dialog.querySelector('form').onsubmit = event => {
    event.preventDefault();
    const recipientId = dialog.querySelector('select').value;
    if (!recipientId || !internalVisibleMessages().some(row => row.id === id)) return;
    dialog.close();
    void postInternalMessage({text:message.text, attachment:message.attachment, recipientId});
  };
  document.body.append(dialog);
  dialog.showModal();
}

window.QuadMessageActions = {
  bubbleHtml(message, threadIndex) {
    const quoted = message.replyToId && threadIndex?.get(message.replyToId);
    return `<div class="message-actions">
      <button type="button" onclick="selectInternalQuote(this)">${lang === 'zh' ? '引用' : 'Reply'}</button>
      ${message.attachment?.expired ? '' : `<button type="button" onclick="forwardInternalMessage(this)">${lang === 'zh' ? '转发' : 'Forward'}</button>`}
    </div>${message.replyToId ? `<div class="message-quote">${internalQuoteText(quoted)}</div>` : ''}`;
  },
  composeHtml(threadId) {
    const draft = internalReplyDrafts.get(threadId);
    if (!draft) return '';
    return `<div class="message-quote-draft">${draft.preview}
      <button type="button" onclick="clearInternalQuote()" aria-label="${lang === 'zh' ? '取消引用' : 'Cancel reply'}">×</button></div>`;
  }
};

function internalMessagePendingImageHtml() {
  return (internalAttachmentDrafts.get(activeMessageUserId) || []).map(({file, kind, previewUrl}, index) => `
    <div class="message-pasted-image-preview">
      ${kind === 'image' ? `<img src="${escapeHtml(previewUrl)}" alt="" />` : '<span aria-hidden="true">📎</span>'}
      <div><strong title="${escapeHtml(file.name)}">${escapeHtml(file.name)}</strong>
        <small>${(file.size / 1048576).toFixed(2)} MB</small></div>
      <button type="button" class="message-pasted-image-remove" onclick="removeInternalAttachment(${index})"
        aria-label="${lang === 'zh' ? '移除附件' : 'Remove attachment'}">×</button>
    </div>`).join('');
}

function refreshInternalMessagePendingImage() {
  const container = document.getElementById('internalMessagePendingImage');
  if (container) container.innerHTML = internalMessagePendingImageHtml();
}

function removeInternalAttachment(index) {
  const drafts = internalAttachmentDrafts.get(activeMessageUserId);
  if (!drafts?.[index]) return;
  URL.revokeObjectURL(drafts.splice(index, 1)[0].previewUrl);
  if (!drafts.length) internalAttachmentDrafts.delete(activeMessageUserId);
  refreshInternalMessagePendingImage();
}

function handleInternalMessagePaste(event) {
  const images = Array.from(event.clipboardData?.items || [])
    .filter(item => item.kind === 'file' && item.type.startsWith('image/'))
    .map(item => item.getAsFile()).filter(Boolean);
  if (!images.length) return;
  event.preventDefault();
  stageInternalFiles(images, 'image');
}

function stageInternalFiles(files, selectedKind) {
  if (!activeMessageUserId) return;
  const drafts = internalAttachmentDrafts.get(activeMessageUserId) || [];
  const skipped = [];
  for (const file of files) {
    const kind = selectedKind || (file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : 'file');
    const maxBytes = kind === 'video' ? MAX_CLOUD_VIDEO_BYTES : MAX_MESSAGE_ATTACHMENT_BYTES;
    if (!file.size || file.size > maxBytes || (kind !== 'file' && !file.type.startsWith(kind + '/'))) {
      skipped.push(file.name);
      continue;
    }
    drafts.push({file, kind, previewUrl: URL.createObjectURL(file)});
  }
  if (drafts.length) internalAttachmentDrafts.set(activeMessageUserId, drafts);
  refreshInternalMessagePendingImage();
  if (skipped.length) alert((lang === 'zh' ? '未添加以下附件，请检查格式和大小（文件、图片限20MB，视频限200MB）：' : 'Check file size and format: ') + skipped.join(', '));
}

function internalMessageDragHasFiles(event) {
  return Array.from(event.dataTransfer?.types || []).includes('Files');
}

function setInternalMessageDropActive(active) {
  document.querySelector('.message-compose')?.classList.toggle('message-image-drag-active', Boolean(active));
}

function handleInternalMessageDragEnter(event) {
  if (!internalMessageDragHasFiles(event)) return;
  event.preventDefault();
  internalMessageDragDepth += 1;
  setInternalMessageDropActive(true);
}

function handleInternalMessageDragOver(event) {
  if (!internalMessageDragHasFiles(event)) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
  setInternalMessageDropActive(true);
}

function handleInternalMessageDragLeave(event) {
  if (!internalMessageDragHasFiles(event)) return;
  event.preventDefault();
  internalMessageDragDepth = Math.max(0, internalMessageDragDepth - 1);
  if (!internalMessageDragDepth) setInternalMessageDropActive(false);
}

async function handleInternalMessageDrop(event) {
  event.preventDefault();
  internalMessageDragDepth = 0;
  setInternalMessageDropActive(false);
  stageInternalFiles(event.dataTransfer?.files || []);
}

window.getQuadCallContext = () => ({ user, state });
window.setQuadCallState = value => { state = value; };

function conversationMessages(otherUserId) {
  const queued = [...internalMessageSendQueue.values(), ...internalMessageUploadQueue.values()];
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

function messageBubbleHtml(message, threadIndex) {
  const mine = message.fromUserId === user?.id;
  const sender = (state.messageUsers || state.users || []).find(item => item.id === message.fromUserId) || { name: message.fromName || '' };
  const time = message.createdAt ? new Date(message.createdAt).toLocaleString([], { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
  const attachmentOnly = !String(message.text || '').trim() && message.attachment;
  const aiTranslation = String(message.aiTranslation?.text || '').trim();
  const translationLanguage = message.aiTranslation?.targetLanguage === 'en' ? 'en' : 'zh-CN';
  const translationLabel = message.aiTranslation?.targetLanguage === 'en'
    ? (lang === 'zh' ? 'AI 英文' : 'AI English')
    : (lang === 'zh' ? 'AI 中文' : 'AI Chinese');
  const reads = new Set((message.readByUserIds || []).filter(id => id !== message.fromUserId)).size;
  const readLabel = message.scope === 'group'
    ? (lang === 'zh' ? `已读 ${reads} 人` : `Read by ${reads}`)
    : (message.readAt ? (lang === 'zh' ? '已读' : 'Read') : (lang === 'zh' ? '未读' : 'Unread'));
  const readStatus = mine ? ` · <span class="message-read-status ${(message.scope === 'group' ? reads : message.readAt) ? 'read' : 'unread'}">${readLabel}</span>` : '';
  return `<div class="message-row ${mine ? 'mine' : 'theirs'}" data-message-id="${escapeHtml(message.id || '')}">
    <div class="message-row-avatar">${userAvatarHtml(sender, 'small')}</div>
    <div class="message-bubble ${mine ? 'mine' : 'theirs'} ${attachmentOnly ? 'attachment-only' : ''}">
      ${message.pending ? (message.failed ? `<button class="message-retry" type="button" onclick="${message.queueType === 'text' ? 'retryInternalMessageSend' : 'retryInternalMessageUpload'}('${message.id}')">${lang === 'zh' ? '重试' : 'Retry'}</button>` : '') : state.canDeleteInternalMessages === true ? `<button class="message-delete" type="button" title="${lang === 'zh' ? '为所有人删除' : 'Delete for everyone'}" onclick="deleteMessage('${message.id}')">×</button>` : ''}
      ${message.pending ? '' : window.QuadMessageActions?.bubbleHtml?.(message, threadIndex) || ''}
      <div class="message-sender-name">${escapeHtml(mine ? (user?.name || (lang === 'zh' ? '我' : 'Me')) : (message.fromName || ''))}</div>
      ${message.text ? `<div class="message-text">${escapeHtml(message.text || '')}</div>` : ''}
      ${aiTranslation ? `<div class="message-ai-translation" lang="${translationLanguage}"><span>${translationLabel}</span>${escapeHtml(aiTranslation)}</div>` : ''}
      ${messageAttachmentHtml(message.attachment)}
      <small>${escapeHtml(time)}${message.pending ? ` · ${message.failed ? (lang === 'zh' ? '发送失败，可重试' : 'Failed, tap retry') : (message.queueType === 'upload' ? (lang === 'zh' ? '正在上传并发送…' : 'Uploading and sending…') : (lang === 'zh' ? '正在发送…' : 'Sending…'))}` : readStatus}</small>
    </div>
  </div>`;
}

function messageAttachmentHtml(attachment) {
  if (attachment?.expired) return `<div class="message-file">🕒 ${lang === 'zh' ? '此视频已按旧规则过期' : 'Video expired after the 5-day retention period'}</div>`;
  const source = attachment?.url || attachment?.dataUrl || '';
  if (!source) return '';
  const name = escapeHtml(attachment.name || 'attachment');
  if (attachment.kind === 'image') {
    return `<img class="message-image" src="${escapeHtml(source)}" alt="${name}" title="${lang === 'zh' ? '点击查看大图' : 'Click to view'}" onclick="openImagePreview(this.src, this.alt)" />`;
  }
  if (attachment.kind === 'video') {
    return `<video class="message-video" src="${escapeHtml(source)}" controls playsinline preload="metadata"></video>`;
  }
  if (attachment.kind === 'audio') {
    const audioId = `audio-${Math.random().toString(36).slice(2)}`;
    return `<div class="message-audio-player">
      <button class="message-audio-play" onclick="toggleMessageAudio('${audioId}', this)" type="button">▶</button>
      <span>${lang === 'zh' ? '语音留言' : 'Voice message'}</span>
      <audio id="${audioId}" preload="metadata" src="${escapeHtml(source)}" onended="resetMessageAudioButton(this)"></audio>
    </div>`;
  }
  return `<a class="message-file" href="${escapeHtml(source)}" target="_blank" rel="noopener" download="${name}">📎 ${name}</a>`;
}

function toggleMessageAudio(audioId, button) {
  const audio = document.getElementById(audioId);
  if (!audio) return;
  document.querySelectorAll('.message-audio-player audio').forEach(item => {
    if (item !== audio) {
      item.pause();
      item.currentTime = item.currentTime || 0;
      const otherButton = item.closest('.message-audio-player')?.querySelector('.message-audio-play');
      if (otherButton) otherButton.textContent = '▶';
    }
  });
  if (audio.paused) {
    audio.play().then(() => { button.textContent = '❚❚'; }).catch(() => {});
  } else {
    audio.pause();
    button.textContent = '▶';
  }
}

function resetMessageAudioButton(audio) {
  const button = audio.closest('.message-audio-player')?.querySelector('.message-audio-play');
  if (button) button.textContent = '▶';
}

async function deleteMessage(messageId) {
  if (state?.canDeleteInternalMessages !== true) return;
  const ok = confirm(lang === 'zh' ? '确定删除这条留言吗？删除后所有会话参与者都将看不到这条消息。' : 'Delete this message for everyone in this conversation?');
  if (!ok) return;
  const previousMessages = Array.isArray(state?.messages) ? state.messages : [];
  deletedInternalMessageIds.add(String(messageId));
  if (state?.messages) state.messages = state.messages.filter(message => String(message?.id || '') !== String(messageId));
  renderMessageModal();
  updateMessageBadge();
  try {
    state = applyInternalMessageTombstones(await api(`/api/messages/${encodeURIComponent(messageId)}`, { method: 'DELETE' }));
    broadcastDataChange();
    renderMessageModal();
    updateMessageBadge();
  } catch (err) {
    if (String(err?.message || '').includes('留言不存在')) {
      void refreshInternalMessages();
      return;
    }
    deletedInternalMessageIds.delete(String(messageId));
    if (state) state.messages = previousMessages;
    renderMessageModal();
    updateMessageBadge();
    alert(err.message);
  }
}

async function selectMessageUser(id) {
  if (messageRecorder || messageVoiceStarting) {
    alert(lang === 'zh' ? '请先点击发送，结束当前录音。' : 'Tap send to finish the current recording first.');
    return;
  }
  if (id !== activeMessageUserId) {
    const currentInput = document.getElementById('messageText');
    if (currentInput) saveInternalMessageDraft(currentInput.value, activeMessageUserId);
  }
  uiNavigationRevision += 1;
  activeMessageUserId = id;
  rememberInternalMessageThread(id);
  renderMessageModal(undefined, { forceLatest:true });
  await markMessagesRead(id, { forceLatest:true });
}

function markMessageThreadReadLocally(threadId) {
  if (!state?.messages || !user?.id) return 0;
  const readAt = new Date().toISOString();
  let changed = 0;
  state.messages.forEach(message => {
    if (message.fromUserId === user.id) return;
    const isAllStaff = threadId === GROUP_CHAT_ID && message.scope === 'group' && message.groupId === 'all-staff';
    const isCustomerCodex = threadId === CUSTOMER_CODEX_ID && message.scope === 'group' && message.groupId === CUSTOMER_CODEX_GROUP_ID;
    if (isAllStaff || isCustomerCodex) {
      message.readByUserIds = Array.isArray(message.readByUserIds) ? message.readByUserIds : [];
      if (!message.readByUserIds.includes(user.id)) {
        message.readByUserIds.push(user.id);
        changed += 1;
      }
      return;
    }
    if (message.scope !== 'group' && message.toUserId === user.id && message.fromUserId === threadId && !message.readAt) {
      message.readAt = readAt;
      changed += 1;
    }
  });
  if (changed) {
    knownUnreadMessageIds = unreadMessageIds();
    const saved = persistentAlertState();
    Object.keys(saved.messages || {}).forEach(id => {
      if (!knownUnreadMessageIds.includes(id)) delete saved.messages[id];
    });
    savePersistentAlertState(saved);
    updateMessageBadge();
  }
  return changed;
}

async function markMessagesRead(fromUserId, options = {}) {
  if (!fromUserId) return;
  if (!unreadCountFromUser(fromUserId)) return;
  // Clear the visible badges immediately. The server request below persists the
  // same read state; a slow connection must not leave already-opened messages
  // looking unread.
  markMessageThreadReadLocally(fromUserId);
  if (document.getElementById('modal')?.classList.contains('open') && !internalMessageInputActive()) {
    renderMessageModal(undefined, { forceLatest:Boolean(options.forceLatest) });
  }
  try {
    const messagesBeforeRead = state.messages;
    const usersBeforeRead = state.messageUsers;
    const nextState = applyInternalMessageTombstones(await api('/api/messages/read', {
      method: 'PUT',
      body: JSON.stringify(fromUserId === GROUP_CHAT_ID
        ? { groupId: 'all-staff' }
        : (fromUserId === CUSTOMER_CODEX_ID ? { groupId: CUSTOMER_CODEX_GROUP_ID } : { fromUserId }))
    }));
    const visibleMessagesBeforeRead = messageThreadMessagesForState({ messages: messagesBeforeRead }, fromUserId);
    const visibleMessagesAfterRead = messageThreadMessagesForState(nextState, fromUserId);
    if (visibleMessagesBeforeRead.length && !visibleMessagesAfterRead.length) {
      nextState.messages = messagesBeforeRead;
      nextState.messageUsers = usersBeforeRead;
    }
    state = nextState;
    updateMessageBadge();
    if (document.getElementById('modal')?.classList.contains('open') && !internalMessageInputActive()) {
      renderMessageModal(undefined, { forceLatest:Boolean(options.forceLatest) });
    }
  } catch (err) {
    console.warn(err);
  }
}

async function sendInternalMessage() {
  const input = document.getElementById('messageText');
  const text = String(input?.value || '').trim();
  const recipientId = activeMessageUserId;
  const drafts = internalAttachmentDrafts.get(recipientId) || [];
  if (!recipientId || (!text && !drafts.length)) return;
  if (text.length > 2000) return alert(lang === 'zh' ? '留言最多 2000 字，请分段发送。' : 'Please split messages longer than 2000 characters.');
  input.value = '';
  saveInternalMessageDraft('', recipientId);
  if (internalHistory?.query) jumpToLatestInternalMessage();
  const replyToId = internalReplyDrafts.get(recipientId)?.id;
  clearInternalQuote();
  if (!drafts.length) return postInternalMessage({text, replyToId});
  internalAttachmentDrafts.delete(recipientId);
  refreshInternalMessagePendingImage();
  const pending = drafts.map((draft, index) => queueInternalMessageUpload({
    ...draft, text: index === 0 ? text : '', replyToId: index === 0 ? replyToId : undefined, recipientId
  }));
  renderMessageModal(undefined, {forceLatest:true});
  for (const id of pending) await runInternalMessageUpload(id);
}

function queueInternalMessageUpload({ file, kind, text = '', previewUrl = '', recipientId, replyToId }) {
  if (!file || !recipientId) return;
  const isGroup = recipientId === GROUP_CHAT_ID || recipientId === CUSTOMER_CODEX_ID;
  const groupId = recipientId === CUSTOMER_CODEX_ID ? CUSTOMER_CODEX_GROUP_ID : 'all-staff';
  const pendingId = `upload-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const localUrl = previewUrl || URL.createObjectURL(file);
  internalMessageUploadQueue.set(pendingId, {
    id: pendingId, clientRequestId: pendingId, queueType: 'upload', pending: true, failed: false, file, kind, localUrl, replyToId,
    scope: isGroup ? 'group' : 'direct', groupId: isGroup ? groupId : '',
    fromUserId: user?.id, fromName: user?.name || user?.email || '',
    toUserId: isGroup ? '' : recipientId, text: String(text || '').trim(),
    attachment: { kind, name: file.name || kind, type: file.type || 'application/octet-stream', size: file.size, url: localUrl },
    createdAt: new Date().toISOString(), readAt: '', readByUserIds: isGroup ? [user?.id] : []
  });
  return pendingId;
}

async function runInternalMessageUpload(pendingId) {
  const queued = internalMessageUploadQueue.get(pendingId);
  if (!queued || !queued.file || queued.uploading) return;
  queued.uploading = true;
  queued.failed = false;
  if (activeMessageUserId && document.getElementById('messageThread')) renderMessageModal();
  try {
    const file = queued.kind === 'image' ? await optimizeProspectImage(queued.file) : queued.file;
    const uploaded = await uploadCloudMedia('/api/message-media/upload', file);
    const attachment = {
      kind: queued.kind, name: uploaded.name || queued.file.name || queued.kind,
      type: uploaded.type || queued.file.type || 'application/octet-stream',
      size: uploaded.size || queued.file.size, url: uploaded.url
    };
    const result = await api('/api/messages', {
      method: 'POST',
      body: JSON.stringify(queued.scope === 'group'
        ? { groupId: queued.groupId, text: queued.text, attachment, replyToId: queued.replyToId, clientRequestId: pendingId }
        : { toUserId: queued.toUserId, text: queued.text, attachment, replyToId: queued.replyToId, clientRequestId: pendingId })
    });
    if (internalMessageUploadQueue.get(pendingId) !== queued) return;
    if (queued.localUrl) URL.revokeObjectURL(queued.localUrl);
    internalMessageUploadQueue.delete(pendingId);
    state = applyInternalMessageTombstones(result);
    broadcastDataChange();
    if (document.getElementById('messageThread') && !internalMessageInputActive()) renderMessageModal();
    updateMessageBadge();
  } catch (err) {
    queued.uploading = false;
    queued.failed = true;
    queued.error = String(err?.message || err || '');
    if (document.getElementById('messageThread')) renderMessageModal();
  }
}

function retryInternalMessageUpload(pendingId) {
  const queued = internalMessageUploadQueue.get(pendingId);
  if (!queued) return;
  queued.failed = false;
  renderMessageModal(undefined, { forceLatest:true });
  void runInternalMessageUpload(pendingId);
}

async function postInternalMessage({ text = '', attachment = null, recipientId = activeMessageUserId, replyToId }) {
  if (!recipientId || (!String(text || '').trim() && !attachment)) return false;
  const isGroup = recipientId === GROUP_CHAT_ID || recipientId === CUSTOMER_CODEX_ID;
  const groupId = recipientId === CUSTOMER_CODEX_ID ? CUSTOMER_CODEX_GROUP_ID : 'all-staff';
  const pendingId = `pending-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const pendingMessage = {
    id: pendingId,
    clientRequestId: pendingId,
    queueType: 'text',
    pending: true,
    scope: isGroup ? 'group' : 'direct',
    groupId: isGroup ? groupId : '',
    fromUserId: user?.id,
    fromName: user?.name || user?.email || '',
    toUserId: isGroup ? '' : recipientId,
    text: String(text || '').trim(),
    attachment, replyToId,
    createdAt: new Date().toISOString(),
    readAt: '',
    readByUserIds: isGroup ? [user?.id] : []
  };
  internalMessageSendQueue.set(pendingId, pendingMessage);
  renderMessageModal(undefined, {forceLatest: recipientId === activeMessageUserId});
  return runInternalMessageSend(pendingId);
}

async function runInternalMessageSend(pendingId) {
  const pendingMessage = internalMessageSendQueue.get(pendingId);
  if (!pendingMessage) return false;
  pendingMessage.failed = false;
  pendingMessage.error = '';
  const target = pendingMessage.scope === 'group'
    ? (pendingMessage.groupId === CUSTOMER_CODEX_GROUP_ID ? CUSTOMER_CODEX_ID : GROUP_CHAT_ID)
    : pendingMessage.toUserId;
  if (document.getElementById('messageThread')) renderMessageModal(undefined, { forceLatest: activeMessageUserId === target });
  try {
    const result = await api('/api/messages', {
      method: 'POST',
      body: JSON.stringify(pendingMessage.scope === 'group'
        ? { groupId: pendingMessage.groupId, text: pendingMessage.text, attachment: pendingMessage.attachment, replyToId: pendingMessage.replyToId, clientRequestId: pendingId }
        : { toUserId: pendingMessage.toUserId, text: pendingMessage.text, attachment: pendingMessage.attachment, replyToId: pendingMessage.replyToId, clientRequestId: pendingId })
    });
    if (internalMessageSendQueue.get(pendingId) !== pendingMessage) return false;
    state = applyInternalMessageTombstones(result);
    internalMessageSendQueue.delete(pendingId);
    broadcastDataChange();
    if (!internalMessageInputActive()) renderMessageModal(undefined, { forceLatest: activeMessageUserId === target });
    updateMessageBadge();
    return true;
  } catch (err) {
    pendingMessage.failed = true;
    pendingMessage.error = String(err?.message || err || '');
    if (document.getElementById('messageThread')) renderMessageModal(undefined, { forceLatest: activeMessageUserId === target });
    return false;
  }
}

function retryInternalMessageSend(pendingId) {
  const queued = internalMessageSendQueue.get(pendingId);
  if (!queued) return;
  queued.failed = false;
  renderMessageModal(undefined, { forceLatest:true });
  void runInternalMessageSend(pendingId);
}

async function toggleVoiceMessageRecording(event) {
  event?.preventDefault?.();
  if (messageRecorder?.state === 'recording' || messageVoiceStarting) {
    finishHoldVoiceMessage(event);
    return;
  }
  await startHoldVoiceMessage(event);
}

async function startHoldVoiceMessage(event) {
  if (messageRecorder || messageVoiceStarting) return;
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    alert(lang === 'zh' ? '这个浏览器不支持语音录制。' : 'This browser does not support voice recording.');
    return;
  }
  messageVoiceHeld = true;
  messageVoiceStarting = true;
  messageVoiceDiscard = false;
  updateVoiceButton(true, lang === 'zh' ? '正在打开麦克风…' : 'Opening microphone…');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    messageVoiceStarting = false;
    if (!messageVoiceHeld) {
      stream.getTracks().forEach(track => track.stop());
      updateVoiceButton(false);
      return;
    }
    messageAudioChunks = [];
    const recorderOptions = { audioBitsPerSecond: 24000 };
    messageRecorder = new MediaRecorder(stream, recorderOptions);
    messageRecorder.ondataavailable = event => {
      if (event.data?.size) messageAudioChunks.push(event.data);
    };
    messageRecorder.onstop = async () => {
      stream.getTracks().forEach(track => track.stop());
      const type = messageAudioChunks[0]?.type || 'audio/webm';
      const blob = new Blob(messageAudioChunks, { type });
      messageRecorder = null;
      messageVoiceStarting = false;
      messageVoiceHeld = false;
      stopMessageVoiceTimer();
      const discard = messageVoiceDiscard;
      messageVoiceDiscard = false;
      updateVoiceButton(false);
      if (discard || !blob.size) return;
      if (blob.size > MAX_MESSAGE_ATTACHMENT_BYTES) {
        alert(lang === 'zh' ? '语音不能超过 8MB。' : 'Voice message must be 8MB or smaller.');
        return;
      }
      try {
        const extension = type.includes('mp4') ? 'mp4' : type.includes('ogg') ? 'ogg' : 'webm';
        const name = `voice-${Date.now()}.${extension}`;
        const file = new File([blob], name, { type });
        const uploaded = await uploadCloudMedia('/api/message-media/upload', file);
        await postInternalMessage({ attachment: {
          kind: 'audio',
          name: uploaded.name || name,
          type: uploaded.type || type,
          size: uploaded.size || blob.size,
          url: uploaded.url
        } });
      } catch (err) {
        alert(err.message || (lang === 'zh' ? '语音发送失败，请重试。' : 'Could not send the voice message.'));
      }
    };
    messageRecorder.start(100);
    messageVoiceStartedAt = Date.now();
    updateMessageVoiceTimer();
    messageVoiceTimer = setInterval(updateMessageVoiceTimer, 250);
  } catch (err) {
    messageVoiceHeld = false;
    messageVoiceStarting = false;
    alert(lang === 'zh' ? '无法打开麦克风，请检查浏览器权限。' : 'Could not access the microphone. Check browser permissions.');
    updateVoiceButton(false);
  }
}

function finishHoldVoiceMessage(event) {
  event?.preventDefault?.();
  if (!messageVoiceHeld && !messageVoiceStarting) return;
  messageVoiceHeld = false;
  if (messageRecorder?.state === 'recording') messageRecorder.stop();
}

function updateMessageVoiceTimer() {
  if (messageRecorder?.state !== 'recording') return;
  const elapsedSeconds = Math.min(60, Math.floor((Date.now() - messageVoiceStartedAt) / 1000));
  const time = `00:${String(elapsedSeconds).padStart(2, '0')}`;
  updateVoiceButton(true, lang === 'zh'
    ? `录音 ${time} · 点击发送`
    : `Recording ${time} · Tap to send`);
  if (Date.now() - messageVoiceStartedAt >= MAX_VOICE_MESSAGE_MS) {
    messageVoiceHeld = false;
    messageRecorder.stop();
  }
}

function stopMessageVoiceTimer() {
  if (messageVoiceTimer) clearInterval(messageVoiceTimer);
  messageVoiceTimer = null;
  messageVoiceStartedAt = 0;
}

function cancelHoldVoiceMessage(event) {
  event?.preventDefault?.();
  messageVoiceDiscard = true;
  messageVoiceHeld = false;
  stopMessageVoiceTimer();
  if (messageRecorder?.state === 'recording') messageRecorder.stop();
  else if (!messageVoiceStarting) updateVoiceButton(false);
}

function updateVoiceButton(recording, label = '') {
  const button = document.getElementById('messageVoiceBtn');
  if (!button) return;
  button.textContent = label || (recording
    ? (lang === 'zh' ? '点击发送' : 'Tap to send')
    : (lang === 'zh' ? '点击录音（最长60秒）' : 'Tap to record (60 sec max)'));
  button.classList.toggle('recording', recording);
}

function navIcon(id) {
  if (id === 'rollProduction') return '🖨';
  if (id === 'recruiting') return '♧';
  return { modules:'▦', clock:'📍', leave:'🗓️', dashboard:'⌂', jobs:'▣', warranties:'◆', installers:'◉', pricing:'$', inventory:'▤', workshopInventory:'▥', inventoryAlerts:'!', customerTasks:'🎧', aiRules:'🤖', aiBoss:'🧠', fieldSales:'🧭', customerCenter:'💬', customerNurture:'📣', replyLibrary:'☁', prospects:'★', leads:'☎', orders:'⇄', portalCustomers:'👤', shipments:'✈', schedules:'◫', workTime:'◴', expenses:'◇', reimbursements:'🧾', reports:'◌', audit:'◷', users:'◎', personalNotes:'📝', settings:'⚙' }[id] || '□';
}

function moduleGrid(availablePages) {
  return `<div class="module-grid">
    ${availablePages.map(([id, name, sub]) => `
      <button class="module-tile" data-module="${id}" onclick="setPage('${id}')">
        <span class="module-icon">${navIcon(id)}</span>
        <strong>${t(name)}${id === 'orders' && (state.salesOrders || []).some(order => order.portalNew || order.portalCustomerUnread) ? '<i class="portal-new-count">新</i>' : ''}</strong>
        <small>${t(sub)}</small>
      </button>
    `).join('')}
  </div>`;
}

function jobCalc(job) {
  const installer = state.installers.find(x => x.id === primaryInstallerId(job));
  const price = Number(job.price || 0);
  const material = Number(job.materialCost || 0);
  let labor = 0;
  const services = jobServices(job);
  if (installer) {
    const rates = services.map(service => Number(installer[installerServicePayKey(service)] || 0));
    if (installer.mode === 'percent') labor = price * Math.max(0, ...rates) / 100;
    if (installer.mode === 'fixed') labor = rates.reduce((sum, rate) => sum + rate, 0);
    if (installer.mode === 'basePlus') labor = 0;
  }
  return { price, material, labor, gross: price - material - labor };
}

function isStartedRevenueJob(job) {
  const status = String(job?.status || '').trim().toLowerCase();
  const nonRevenueStatuses = new Set([
    '排期',
    '预约',
    '待施工',
    '返工',
    '取消',
    '无效',
    'scheduled',
    'appointment',
    'pending',
    'rework',
    'cancel',
    'canceled',
    'cancelled',
    'invalid'
  ]);
  if (nonRevenueStatuses.has(status)) return false;
  return Number(job?.price || 0) !== 0;
}

function revenueJobs(jobs = []) {
  return (jobs || []).filter(job => !job.deletedAt).filter(isRecognizedJobRevenue);
}

function isRecognizedJobRevenue(job) {
  const status = String(job?.status || '').trim().toLowerCase();
  return ['已交车', 'delivered', 'completed'].includes(status) && Number(job?.price || 0) !== 0;
}

function isShippedSalesOrder(order) {
  const status = String(order?.status || '').trim().toLowerCase();
  return ['已出库', 'shipped', 'delivered', 'completed'].includes(status) && orderCalc(order).total !== 0;
}

function recognizedSalesCollection(order) {
  const status = String(order?.status || '').trim().toLowerCase();
  if (['已取消', '取消', 'canceled', 'cancelled'].includes(status)) return 0;
  if (!isShippedSalesOrder(order)) return 0;
  return Math.max(0, Number(orderCalc(order).total || 0));
}

function isRecognizedSalesRevenue(order) {
  return recognizedSalesCollection(order) > 0;
}

function accountingStatement(jobs = [], salesOrders = [], expenses = [], range = null, balanceJobs = jobs, balanceOrders = salesOrders) {
  const recognizedJobs = (jobs || []).filter(isRecognizedJobRevenue);
  const recognizedOrders = (salesOrders || []).filter(isRecognizedSalesRevenue);
  const serviceRevenue = recognizedJobs.reduce((sum, job) => sum + jobCalc(job).price, 0);
  const productRevenue = recognizedOrders.reduce((sum, order) => sum + recognizedSalesCollection(order), 0);
  const revenue = serviceRevenue + productRevenue;
  const jobMaterials = recognizedJobs.reduce((sum, job) => sum + jobCalc(job).material, 0);
  const productCost = recognizedOrders.reduce((sum, order) => {
    const calc = orderCalc(order);
    const recognizedRatio = calc.total > 0 ? recognizedSalesCollection(order) / calc.total : 0;
    return sum + calc.cost * recognizedRatio;
  }, 0);
  const directMaterials = jobMaterials + productCost;
  const totalProductionPayroll = totalLaborForJobs(recognizedJobs, range);
  const directLabor = recognizedJobs.reduce((sum, job) => sum + jobCalc(job).labor, 0);
  const unallocatedProductionPayroll = Math.max(0, totalProductionPayroll - directLabor);
  const costOfSales = directMaterials + directLabor;
  const grossProfit = revenue - costOfSales;
  const sellingCommissions = leadReportRows(recognizedJobs).reduce((sum, row) => sum + row.commission, 0);
  const expenseAllocations = (expenses || []).map(expense => ({ expense, amount: allocatedExpenseAmount(expense, range) }));
  const otherOperatingExpenses = expenseAllocations.reduce((sum, row) => sum + row.amount, 0);
  const operatingExpenses = unallocatedProductionPayroll + sellingCommissions + otherOperatingExpenses;
  const operatingIncome = grossProfit - operatingExpenses;
  const jobReceivables = (balanceJobs || []).filter(isRecognizedJobRevenue).reduce((sum, job) => sum + Math.max(0, jobCalc(job).price - jobPaidAmount(job)), 0);
  const orderReceivables = (balanceOrders || []).filter(isShippedSalesOrder).reduce((sum, order) => sum + Math.max(0, orderCalc(order).total - Number(order.paid || 0)), 0);
  const accountsReceivable = jobReceivables + orderReceivables;
  const customerDeposits = (balanceJobs || []).filter(job => !isRecognizedJobRevenue(job) && !['取消', 'canceled', 'cancelled'].includes(String(job?.status || '').trim().toLowerCase())).reduce((sum, job) => sum + Math.max(0, jobPaidAmount(job)), 0)
    + (balanceOrders || []).filter(order => !isShippedSalesOrder(order) && !['已取消', '取消', 'canceled', 'cancelled'].includes(String(order?.status || '').trim().toLowerCase()))
      .reduce((sum, order) => sum + Math.max(0, Number(order.paid || 0)), 0);
  const missingJobMaterialCosts = recognizedJobs.filter(job => Number(job.price || 0) > 0 && Number(job.materialCost || 0) <= 0).length;
  const missingProductCosts = recognizedOrders.reduce((count, order) => count + salesOrderLineItems(order).filter(line => {
    return line.unitCostSnapshot === null || line.unitCostSnapshot === undefined || !Number.isFinite(Number(line.unitCostSnapshot)) || Number(line.unitCostSnapshot) <= 0;
  }).length, 0);
  return {
    recognizedJobs, recognizedOrders, serviceRevenue, productRevenue, revenue,
    jobMaterials, productCost, directMaterials, directLabor, totalProductionPayroll, unallocatedProductionPayroll, costOfSales, grossProfit,
    sellingCommissions, expenseAllocations, otherOperatingExpenses, operatingExpenses, operatingIncome,
    accountsReceivable, customerDeposits, missingJobMaterialCosts, missingProductCosts
  };
}

function servicePoint(service, installer = {}) {
  const defaults = { tint: 1, ppf: 3, wrap: 3, ceramic: 1 };
  const payKey = installerServicePayKey(service);
  const key = `${payKey}Point`;
  return Number(installer[key] || defaults[payKey] || 1);
}

function installerServicePayKey(service) {
  return service === 'vinylWrap' ? 'wrap' : service;
}

function jobPointValue(job, installer = {}) {
  return jobServices(job).reduce((sum, service) => sum + servicePoint(service, installer), 0);
}

function jobFixedPay(job, installer = {}) {
  return jobServices(job).reduce((sum, service) => sum + Number(installer[installerServicePayKey(service)] || 0), 0);
}

function jobPaidAmount(job) {
  return Math.max(Number(job.paidAmount || 0), Number(job.deposit || 0));
}

function jobPaymentStatusValue(job) {
  const price = Number(job.price || 0);
  const paid = jobPaidAmount(job);
  if (price > 0 && paid >= price) return 'paid';
  if (paid > 0) return 'partial';
  return 'unpaid';
}

function paymentStatusLabel(value) {
  const labels = {
    paid: lang === 'zh' ? '已付款' : 'Paid',
    unpaid: lang === 'zh' ? '未付款' : 'Unpaid',
    partial: lang === 'zh' ? '部分付款' : 'Partial'
  };
  return labels[value] || value || '';
}

function paymentStatusPill(job) {
  const value = jobPaymentStatusValue(job);
  const cls = value === 'paid' ? 'good' : value === 'partial' ? 'warn' : 'bad';
  return `<span class="pill ${cls}">${escapeHtml(paymentStatusLabel(value))}</span>`;
}

function paymentMethodOptions() {
  return [
    ['', lang === 'zh' ? '未填写' : 'Not Set'],
    ['cash', lang === 'zh' ? '现金' : 'Cash'],
    ['visa', 'Visa'],
    ['card', lang === 'zh' ? '刷卡' : 'Card'],
    ['zelle', 'Zelle'],
    ['check', lang === 'zh' ? '支票' : 'Check'],
    ['other', lang === 'zh' ? '其他' : 'Other']
  ];
}

function paymentMethodName(value) {
  return Object.fromEntries(paymentMethodOptions())[value] || value || '';
}

function paymentStatusOptions() {
  return [['unpaid', paymentStatusLabel('unpaid')], ['partial', paymentStatusLabel('partial')], ['paid', paymentStatusLabel('paid')]];
}

function branchOptions(includeUnassigned = true) {
  const rows = (state.settings?.customerBranches || []).filter(branch => branch.active !== false).map(branch => [branch.id, `${branch.name}${branch.city ? `（${branch.city}）` : ''}`]);
  return includeUnassigned ? [['', lang === 'zh' ? '待确认分店' : 'Branch not confirmed'], ...rows] : rows;
}

function defaultBranchId() {
  return user?.defaultBranchId || (Array.isArray(user?.branchIds) ? user.branchIds[0] : '') || '';
}

function basePlusMonthlyPay(installer, jobs) {
  const quota = Number(installer.baseQuota || 20);
  const base = Number(installer.base || 0);
  const rows = sortByDateDesc(jobs).reverse();
  let usedPoints = 0;
  let overagePay = 0;
  rows.forEach(job => {
    const points = jobPointValue(job, installer);
    const pay = jobFixedPay(job, installer);
    usedPoints += points;
    if (usedPoints <= quota || points <= 0) return;
    const overPoints = Math.min(usedPoints - quota, points);
    overagePay += pay * (overPoints / points);
  });
  return { base, quota, points: usedPoints, overagePay, total: base + overagePay };
}

function installerPaySummary(installer, jobs, range = null) {
  const installerJobs = jobs.filter(job => jobInstallerIds(job).includes(installer.id));
  const base = Number(installer.base || 0);
  const baseMonths = base > 0 ? calendarMonthsInRange(range, installerJobs).length : 0;
  const baseTotal = base * baseMonths;
  if (installer.mode !== 'basePlus') {
    const total = installerJobs.reduce((sum, job) => sum + jobCalc(job).labor / Math.max(1, jobInstallerIds(job).length), 0);
    return { name: installer.name, count: installerJobs.length, points: null, base: baseTotal, overagePay: total, total: baseTotal + total };
  }
  const byMonth = new Map();
  installerJobs.forEach(job => {
    const month = String(job.date || '').slice(0, 7) || currentMonth();
    if (!byMonth.has(month)) byMonth.set(month, []);
    byMonth.get(month).push(job);
  });
  if (range) {
    calendarMonthsInRange(range, installerJobs).forEach(month => {
      if (!byMonth.has(month)) byMonth.set(month, []);
    });
  }
  const result = [...byMonth.entries()].reduce((sum, [, monthJobs]) => {
    const monthPay = basePlusMonthlyPay(installer, monthJobs);
    return {
      count: sum.count + monthJobs.length,
      points: sum.points + monthPay.points,
      base: sum.base + monthPay.base,
      overagePay: sum.overagePay + monthPay.overagePay,
      total: sum.total + monthPay.total
    };
  }, { count: 0, points: 0, base: 0, overagePay: 0, total: 0 });
  return { name: installer.name, ...result };
}

function totalLaborForJobs(jobs, range = null) {
  return state.installers.reduce((sum, installer) => sum + installerPaySummary(installer, jobs, range).total, 0);
}

function jobServices(job) {
  const values = Array.isArray(job.services) ? job.services : String(job.service || '').split(',');
  const allowed = new Set(serviceOptions().map(option => option[0]));
  const selected = values.map(value => String(value || '').trim()).filter(value => allowed.has(value));
  return selected.length ? [...new Set(selected)] : ['tint'];
}

function serviceLabelList(job) {
  return jobServices(job).map(service => serviceNames[service] || service).join(' + ');
}

function jobInstallerIds(job) {
  const ids = Array.isArray(job.installerIds) ? job.installerIds : String(job.installerIds || job.installerId || '').split(',');
  const cleaned = ids.map(value => String(value || '').trim()).filter(Boolean);
  if (!cleaned.length && job.installerId) cleaned.push(job.installerId);
  return [...new Set(cleaned)];
}

function primaryInstallerId(job) {
  return jobInstallerIds(job)[0] || job.installerId || '';
}

function jobInstallerNames(job) {
  const ids = jobInstallerIds(job);
  if (!ids.length) return t('unassigned');
  const names = ids.map(id => state.installers.find(x => x.id === id)?.name).filter(Boolean);
  return names.length ? names.join(' / ') : t('unassigned');
}

function repById(id) {
  return (state.customerServiceReps || []).find(rep => rep.id === id);
}

function repName(id) {
  return repById(id)?.name || '';
}

function isCommissionableJob(job) {
  return !job.deletedAt && ['已交车', 'delivered', 'completed'].includes(String(job.status || '').trim().toLowerCase()) && Number(job.price || 0) !== 0;
}

function isArrivedJob(job) {
  return !job.deletedAt && ['已到店', '施工中', '待质检', '返工', '已交车', 'arrived', 'in progress', 'quality check', 'rework', 'delivered', 'completed'].includes(String(job.status || '').trim().toLowerCase());
}

function jobCommissionLead(job) {
  return {
    status: isCommissionableJob(job) ? '已成交' : '未成交',
    soldAmount: Number(job.price || 0),
    quote: Number(job.price || 0),
    leadType: job.leadType || (job.source === 'Walk-in' ? 'walkin' : 'online'),
    customerType: job.customerType || 'toc',
    saleType: job.saleType || 'install'
  };
}

function jobRepCommission(job, rep) {
  if (!rep) return 0;
  return leadCommission(jobCommissionLead(job), rep).amount;
}

function hasPerm(permission) {
  return Boolean(state?.permissions?.[permission] || user?.permissions?.[permission]);
}

function hasAnyPerm(permissions) {
  if (!Array.isArray(permissions)) return hasPerm(permissions);
  return permissions.some(permission => hasPerm(permission));
}

function canSeeLabor() {
  return hasPerm('installerPayView') || hasPerm('fullFinanceView');
}

function canSeeFinance() {
  return user?.role === 'owner' || hasPerm('fullFinanceView');
}

function canSeeCommission() {
  return hasPerm('commissionView') || hasPerm('fullFinanceView');
}

function isValidLead(lead) {
  return lead.status !== '无效';
}

function isArrivedLead(lead) {
  return ['已到店', '已成交'].includes(lead.status);
}

function isClosedLead(lead) {
  return lead.status === '已成交';
}

function percentText(rate) {
  return `${Math.round(Number(rate || 0) * 100)}%`;
}

function ratePill(rate, target) {
  const ok = Number(rate || 0) >= target;
  return `<span class="pill ${ok ? 'good' : 'bad'}">${percentText(rate)}</span>`;
}

function tierAmount(amount, tiers) {
  const value = Number(amount || 0);
  const tier = tiers.find(row => value > row.min && value <= row.max) || tiers.find(row => value > row.min && row.max === Infinity);
  return tier ? tier.pay : 0;
}

function leadCommission(lead, rep) {
  if (!isClosedLead(lead)) return { amount: 0, reason: 'not closed' };
  const amount = Number(lead.soldAmount || lead.quote || 0);
  const plan = rep.plan || 'onlineTier';
  const customerType = lead.customerType || 'toc';
  const saleType = lead.saleType || 'install';
  const leadType = lead.leadType || 'online';
  const judyTiers = [{ min: -Infinity, max: 2000, pay: 20 }, { min: 2000, max: 4000, pay: 30 }, { min: 4000, max: 6000, pay: 50 }, { min: 6000, max: Infinity, pay: 100 }];
  const onlineTiers = [{ min: -Infinity, max: 1000, pay: 20 }, { min: 1000, max: 2000, pay: 30 }, { min: 2000, max: 3000, pay: 50 }, { min: 3000, max: 4000, pay: 100 }, { min: 4000, max: Infinity, pay: 100 }];
  const operationTiers = [{ min: -Infinity, max: 1000, pay: 20 }, { min: 1000, max: 2000, pay: 30 }, { min: 2000, max: 3000, pay: 50 }, { min: 3000, max: 4000, pay: 100 }, { min: 4000, max: 5000, pay: 200 }, { min: 5000, max: Infinity, pay: 200 }];
  if (plan === 'salesPercent30') return { amount: amount * 0.3, reason: 'sales 30 percent' };
  if (plan === 'foreignTrade6') return { amount: amount * 0.06, reason: 'foreign trade 6 percent' };
  if (plan === 'foreignTrade20') return { amount: amount * 0.2, reason: 'foreign trade 20 percent' };
  if (plan === 'operationTier') return { amount: tierAmount(amount, operationTiers), reason: 'operation tier' };
  if (plan === 'managerTier') return { amount: tierAmount(amount, onlineTiers), reason: 'manager reception tier' };
  if (customerType === 'tob' || plan === 'judy') {
    if (saleType === 'materialOnly') return { amount: amount * (leadType === 'relationship' ? 0.06 : 0.03), reason: 'material percent' };
    return { amount: tierAmount(amount, judyTiers), reason: 'judy/tob tier' };
  }
  if (plan === 'couple') {
    if (amount < Number(rep.minCloseAmount || 10000)) return { amount: 0, reason: 'below threshold' };
    return { amount: tierAmount(amount, judyTiers), reason: 'couple threshold tier' };
  }
  return { amount: tierAmount(amount, onlineTiers), reason: 'online toc tier' };
}

function orderCalc(order) {
  const items = salesOrderLineItems(order);
  const total = items.reduce((sum, line) => sum + Number(line.qty || 0) * Number(line.unitPrice || 0), 0);
  const cost = items.reduce((sum, line) => {
    return sum + Number(line.unitCostSnapshot || 0) * Number(line.qty || 0);
  }, 0);
  return { total, cost, gross: total - cost, balance: total - Number(order.paid || 0) };
}

function salesOrderLineItems(order) {
  const rows = Array.isArray(order?.items) ? order.items : [];
  const normalized = rows.map(line => ({
    item: String(line?.item || line?.sku || '').trim(),
    qty: Number(line?.qty || 0),
    unitPrice: Number(line?.unitPrice || 0),
    unitCostSnapshot: Number.isFinite(Number(line?.unitCostSnapshot)) ? Number(line.unitCostSnapshot) : null
  })).filter(line => line.item);
  if (normalized.length) return normalized;
  return order?.item ? [{ item: String(order.item), qty: Number(order.qty || 0), unitPrice: Number(order.unitPrice || 0), unitCostSnapshot: Number.isFinite(Number(order.unitCostSnapshot)) ? Number(order.unitCostSnapshot) : null }] : [];
}

function salesOrderItemsSummary(order) {
  return salesOrderLineItems(order).map(line => salesOrderItemLabel(line.item)).join(' / ');
}

function salesOrderTotalQty(order) {
  return salesOrderLineItems(order).reduce((sum, line) => sum + Number(line.qty || 0), 0);
}

function isCustomPrintedFilmSku(sku) {
  return [CUSTOM_PRINTED_FILM_SKU, 'CUSTOM-CUSTOMER-REQUEST'].includes(String(sku || ''));
}

function customPrintedFilmLabel() {
  return lang === 'zh' ? '定制喷绘膜' : 'Custom Printed Film';
}

function salesOrderItemOptions() {
  return [[CUSTOM_PRINTED_FILM_SKU, customPrintedFilmLabel()], ...state.products.map(p => [p.sku, p.sku])];
}

function salesOrderItemLabel(sku) {
  if (sku === 'CUSTOM-CUSTOMER-REQUEST') return lang === 'zh' ? '客户特殊需求' : 'Customer Special Request';
  return isCustomPrintedFilmSku(sku) ? customPrintedFilmLabel() : sku;
}

function salesOrderSkuSearchOptions() {
  return [
    salesOrderVirtualProduct(CUSTOM_PRINTED_FILM_SKU),
    salesOrderVirtualProduct('CUSTOM-CUSTOMER-REQUEST'),
    ...state.products
  ].filter(Boolean);
}

function salesOrderSkuSearchLabel(sku) {
  const product = salesOrderVirtualProduct(sku) || state.products.find(item => item.sku === sku);
  if (!product) return salesOrderItemLabel(sku);
  const parts = [product.sku];
  if (product.name) parts.push(product.name);
  return parts.join(' - ');
}

function salesOrderSkuSearchText(product) {
  return [
    product.sku,
    product.name,
    product.category,
    product.unit
  ].filter(Boolean).join(' ').toLowerCase();
}

function salesOrderSkuSearchHtml(id, label, value, cls) {
  return `<label class="${cls || ''} sku-search-field">${label}
    <div class="sku-search" data-sku-search>
      <input id="${id}" type="hidden" value="${escapeHtml(value ?? '')}" />
      <input id="${id}Search" type="text" value="${escapeHtml(salesOrderSkuSearchLabel(value))}" autocomplete="off" placeholder="${lang === 'zh' ? '输入 SKU / 名称 / 关键词搜索' : 'Search SKU / name / keyword'}" />
      <div class="sku-search-results" id="${id}Results"></div>
    </div>
  </label>`;
}

function renderSalesOrderSkuSearchResults(query = '') {
  const results = document.getElementById('itemResults');
  if (!results) return;
  const value = query.trim().toLowerCase();
  const options = salesOrderSkuSearchOptions()
    .filter(product => !value || salesOrderSkuSearchText(product).includes(value))
    .slice(0, 40);
  if (!options.length) {
    results.innerHTML = `<div class="sku-result-empty">${lang === 'zh' ? '没有找到匹配商品' : 'No matching item'}</div>`;
    results.classList.add('open');
    return;
  }
  results.innerHTML = options.map(product => `
    <button type="button" class="sku-result" data-sku="${escapeHtml(product.sku)}">
      <strong>${escapeHtml(product.sku)}</strong>
      <span>${escapeHtml(product.name || '')}</span>
      <small>${escapeHtml(product.category || product.unit || '')}</small>
    </button>
  `).join('');
  results.classList.add('open');
}

function selectSalesOrderSku(sku) {
  const hidden = document.getElementById('item');
  const search = document.getElementById('itemSearch');
  const results = document.getElementById('itemResults');
  if (hidden) {
    hidden.value = sku;
    hidden.dispatchEvent(new Event('change', { bubbles: true }));
  }
  if (search) search.value = salesOrderSkuSearchLabel(sku);
  results?.classList.remove('open');
}

function setupSalesOrderSkuSearch() {
  const search = document.getElementById('itemSearch');
  const results = document.getElementById('itemResults');
  if (!search || !results) return;
  search.addEventListener('input', () => renderSalesOrderSkuSearchResults(search.value));
  search.addEventListener('focus', () => renderSalesOrderSkuSearchResults(search.value));
  search.addEventListener('keydown', event => {
    if (event.key === 'Escape') results.classList.remove('open');
  });
  search.addEventListener('blur', () => setTimeout(() => results.classList.remove('open'), 120));
  results.addEventListener('mousedown', event => {
    const button = event.target.closest('[data-sku]');
    if (!button) return;
    event.preventDefault();
    selectSalesOrderSku(button.dataset.sku);
  });
}

function workshopSkuSearchLabel(sku) {
  const product = state.products.find(item => item.sku === sku);
  if (!product) return sku || '';
  const parts = [product.sku];
  if (product.name) parts.push(product.name);
  return parts.join(' - ');
}

function workshopSkuSearchHtml(id, label, value, cls) {
  return `<label class="${cls || ''} sku-search-field">${label}
    <div class="sku-search" data-sku-search>
      <input id="${id}" type="hidden" value="${escapeHtml(value ?? '')}" />
      <input id="${id}Search" type="text" value="${escapeHtml(workshopSkuSearchLabel(value))}" autocomplete="off" placeholder="${lang === 'zh' ? '输入 SKU / 名称 / 关键词搜索' : 'Search SKU / name / keyword'}" />
      <div class="sku-search-results" id="${id}Results"></div>
    </div>
  </label>`;
}

function renderWorkshopSkuSearchResults(query = '') {
  const results = document.getElementById('skuResults');
  if (!results) return;
  const value = query.trim().toLowerCase();
  const options = (state.products || [])
    .filter(product => !value || salesOrderSkuSearchText(product).includes(value))
    .slice(0, 40);
  if (!options.length) {
    results.innerHTML = `<div class="sku-result-empty">${lang === 'zh' ? '没有找到匹配商品' : 'No matching item'}</div>`;
    results.classList.add('open');
    return;
  }
  results.innerHTML = options.map(product => `
    <button type="button" class="sku-result" data-sku="${escapeHtml(product.sku)}">
      <strong>${escapeHtml(product.sku)}</strong>
      <span>${escapeHtml(product.name || '')}</span>
      <small>${escapeHtml(product.category || product.unit || '')}</small>
    </button>
  `).join('');
  results.classList.add('open');
}

function selectWorkshopSku(sku) {
  const hidden = document.getElementById('sku');
  const search = document.getElementById('skuSearch');
  const results = document.getElementById('skuResults');
  if (hidden) {
    hidden.value = sku;
    hidden.dispatchEvent(new Event('change', { bubbles: true }));
  }
  if (search) search.value = workshopSkuSearchLabel(sku);
  results?.classList.remove('open');
}

function setupWorkshopSkuSearch() {
  const search = document.getElementById('skuSearch');
  const results = document.getElementById('skuResults');
  if (!search || !results) return;
  search.addEventListener('input', () => renderWorkshopSkuSearchResults(search.value));
  search.addEventListener('focus', () => renderWorkshopSkuSearchResults(search.value));
  search.addEventListener('keydown', event => {
    if (event.key === 'Escape') results.classList.remove('open');
  });
  search.addEventListener('blur', () => setTimeout(() => results.classList.remove('open'), 120));
  results.addEventListener('mousedown', event => {
    const button = event.target.closest('[data-sku]');
    if (!button) return;
    event.preventDefault();
    selectWorkshopSku(button.dataset.sku);
  });
}

function salesOrderVirtualProduct(sku) {
  if (!isCustomPrintedFilmSku(sku)) return null;
  return {
    sku,
    name: salesOrderItemLabel(sku),
    unit: 'roll',
    cost: 0,
    price: 0,
    wholesale: 0,
    minPrice: 0,
    virtual: true
  };
}

function productMinimumSalePrice(product) {
  return Number(product?.minPrice || product?.wholesale || 0);
}

function selectedSalesOrderProduct() {
  const sku = document.getElementById('item')?.value;
  return salesOrderVirtualProduct(sku) || state.products.find(product => product.sku === sku);
}

function updateSalesOrderMinimumHint() {
  const hint = document.getElementById('salesOrderMinHint');
  const unitPriceInput = document.getElementById('unitPrice');
  const product = selectedSalesOrderProduct();
  if (!hint || !unitPriceInput || !product) return;
  const minPrice = productMinimumSalePrice(product);
  unitPriceInput.min = String(minPrice);
  hint.textContent = product.virtual
    ? (lang === 'zh' ? '定制喷绘膜：不校验库存，不自动扣库存；喷绘底膜由仓库领料出库。' : 'Custom printed film: no inventory validation or automatic stock deduction. Base film is handled by warehouse material issue.')
    : `${t('minSalePrice')}：${currency.format(minPrice)} / ${product.unit || ''}`;
}

function validateSalesOrderFormData(data) {
  const items = salesOrderLineItems(data);
  if (!items.length) return lang === 'zh' ? '请至少添加一种商品。' : 'Add at least one item.';
  for (const line of items) {
    const product = salesOrderVirtualProduct(line.item) || state.products.find(item => item.sku === line.item);
    if (!product) return lang === 'zh' ? `找不到商品 ${line.item}。` : `Cannot find SKU ${line.item}.`;
    if (!(Number(line.qty) > 0)) return lang === 'zh' ? `${line.item} 数量必须大于 0。` : `${line.item} quantity must be greater than 0.`;
    const minPrice = productMinimumSalePrice(product);
    if (minPrice > 0 && Number(line.unitPrice || 0) < minPrice) {
      return lang === 'zh'
        ? `${product.sku} 最低售价是 ${currency.format(minPrice)}，不能低于最低售价保存订单。`
        : `${product.sku} minimum sale price is ${currency.format(minPrice)}. The order cannot be saved below that price.`;
    }
  }
  return '';
}

function kpis(jobs = state.jobs.filter(j => !j.deletedAt && isDateInMonth(j.date, currentMonth())), salesOrders = state.salesOrders.filter(o => isDateInMonth(o.date, currentMonth()))) {
  const incomeJobs = revenueJobs(jobs);
  const jobRevenue = incomeJobs.reduce((a, j) => a + jobCalc(j).price, 0);
  const jobMaterial = incomeJobs.reduce((a, j) => a + jobCalc(j).material, 0);
  const jobGross = canSeeFinance() ? jobRevenue - jobMaterial - totalLaborForJobs(incomeJobs) : 0;
  const orderRevenue = salesOrders.filter(isRecognizedSalesRevenue).reduce((a, o) => a + recognizedSalesCollection(o), 0);
  const totalRevenue = jobRevenue + orderRevenue;
  const lowStock = state.products.filter(p => Number(p.reorder || 0) > 0 && Number(p.qty || 0) <= Number(p.reorder || 0)).length;
  return { jobRevenue, jobGross, orderRevenue, totalRevenue, lowStock };
}

function currentMonth() {
  return today().slice(0, 7);
}

function isDateInMonth(date, month = currentMonth()) {
  return String(date || '').slice(0, 7) === month;
}

function validateTodayEntryDate(value) {
  const selected = String(value || '').slice(0, 10);
  const current = today();
  if (!selected) return lang === 'zh' ? '日期不能为空。' : 'Date is required.';
  if (selected < current) return lang === 'zh' ? `不能补录过去日期。今天是 ${current}，不允许录入 ${selected} 的单据。` : `Backdated entries are not allowed. Today is ${current}; ${selected} cannot be entered.`;
  if (selected > current) return lang === 'zh' ? `不能录入未来日期。今天是 ${current}，不允许录入 ${selected} 的单据。` : `Future-dated entries are not allowed. Today is ${current}; ${selected} cannot be entered.`;
  return '';
}

function validateNotPastEntryDate(value) {
  const selected = String(value || '').slice(0, 10);
  const current = today();
  if (!selected) return lang === 'zh' ? '日期不能为空。' : 'Date is required.';
  if (selected < current) return lang === 'zh' ? `不能补录过去日期。今天是 ${current}，不允许录入 ${selected} 的施工单。` : `Backdated job orders are not allowed. Today is ${current}; ${selected} cannot be entered.`;
  return '';
}

function setJobMonth(value) {
  jobMonth = value || currentMonth();
  render();
}

function monthRange(month = currentMonth()) {
  const [year, monthIndex] = String(month).split('-').map(Number);
  const start = `${month}-01`;
  const end = localDateString(new Date(year, monthIndex, 0));
  return { start, end };
}

function expenseAppliesToMonth(expense, month = currentMonth()) {
  if (!expense) return false;
  const { start, end } = monthRange(month);
  const adStart = String(expense.adStartDate || '').trim();
  const adEnd = String(expense.adEndDate || '').trim();
  if (adStart || adEnd) {
    const rangeStart = adStart || adEnd;
    const rangeEnd = adEnd || adStart;
    return rangeStart <= end && rangeEnd >= start;
  }
  return isDateInMonth(expense.date, month);
}

function operatingCostTotal(range = null) {
  const expenses = allOperatingExpenseRows();
  if (expenses.length) {
    const rows = range ? expenses.filter(expense => expenseAppliesToDateRange(expense, range)) : expenses;
    return rows.reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
  }
  return Number(state.settings.monthlyFixedCost || 0);
}

function sortByDateDesc(rows) {
  return [...(rows || [])].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}

function sortByDateFieldDesc(rows, field) {
  return [...(rows || [])].sort((a, b) => String(b[field] || '').localeCompare(String(a[field] || '')));
}

function personalNotesList() {
  return [...(state.personalNotes || [])].sort((a, b) => {
    if (a.status !== b.status) return a.status === 'pending' ? -1 : 1;
    const aTime = a.snoozedUntil || a.remindAt || a.updatedAt || '';
    const bTime = b.snoozedUntil || b.remindAt || b.updatedAt || '';
    return a.type === 'task' ? String(aTime).localeCompare(String(bTime)) : String(bTime).localeCompare(String(aTime));
  });
}

function personalNoteStatus(item) {
  if (item._pending) return lang === 'zh' ? '正在同步…' : 'Syncing…';
  if (item.type !== 'task') return lang === 'zh' ? '备忘录' : 'Memo';
  if (item.status === 'completed') return lang === 'zh' ? '已完成' : 'Completed';
  const due = new Date(item.snoozedUntil || item.remindAt || '').getTime();
  if (Number.isFinite(due) && due <= Date.now()) return lang === 'zh' ? '已到期' : 'Due';
  return lang === 'zh' ? '待办' : 'To-do';
}

function personalNoteCanEdit(item) {
  return item.canEdit !== false && (!item.ownerUserId || item.ownerUserId === user?.id);
}

function personalNoteShareText(item) {
  if (item.shareScope === 'all') return lang === 'zh' ? '👥 已分享给全体员工' : '👥 Shared with all staff';
  if (item.shareScope === 'users') {
    const names = (item.sharedUserIds || []).map(id => (state.messageUsers || []).find(row => row.id === id)?.name).filter(Boolean);
    return `${lang === 'zh' ? '↗ 分享给' : '↗ Shared with'} ${names.join('、') || (lang === 'zh' ? '指定员工' : 'selected staff')}`;
  }
  return lang === 'zh' ? '🔒 仅自己可见' : '🔒 Private';
}

function selectPersonalNote(noteId) {
  activePersonalNoteId = noteId || '';
  render();
}

function filterPersonalNoteList(value = '') {
  const keyword = normalizeSearchText(value);
  document.querySelectorAll('.personal-note-list-item').forEach(button => {
    button.hidden = Boolean(keyword) && !normalizeSearchText(button.dataset.search || '').includes(keyword);
  });
  const visible = [...document.querySelectorAll('.personal-note-list-item')].filter(button => !button.hidden).length;
  const count = document.getElementById('personalNoteVisibleCount');
  if (count) count.textContent = lang === 'zh' ? `${visible} 条记事` : `${visible} notes`;
}

function personalNotesView() {
  const rows = personalNotesList();
  const pending = rows.filter(item => personalNoteCanEdit(item) && item.type === 'task' && item.status !== 'completed').length;
  if (!rows.some(item => item.id === activePersonalNoteId)) activePersonalNoteId = rows[0]?.id || '';
  const selected = rows.find(item => item.id === activePersonalNoteId);
  const list = rows.map(item => {
    const photoCount = Array.isArray(item.attachments) ? item.attachments.length : 0;
    const preview = String(item.content || '').replace(/\s+/g, ' ').trim() || (photoCount ? (lang === 'zh' ? `📷 ${photoCount} 张照片` : `📷 ${photoCount} photos`) : '');
    const search = [item.title, item.content, item.ownerName, personalNoteStatus(item)].filter(Boolean).join(' ');
    return `<button type="button" class="personal-note-list-item ${item.id === activePersonalNoteId ? 'active' : ''} ${item.status === 'completed' ? 'completed' : ''}" data-search="${escapeHtml(search)}" onclick="selectPersonalNote('${item.id}')">
      <strong>${escapeHtml(item.title || (lang === 'zh' ? '未命名' : 'Untitled'))}</strong>
      <span>${escapeHtml(preview || personalNoteStatus(item))}</span>
      <small>${escapeHtml(personalNoteStatus(item))} · ${formatAppDateTime(item.updatedAt || item.createdAt || item.remindAt)}</small>
    </button>`;
  }).join('');
  const detail = selected ? `<article class="personal-note-detail ${selected.type === 'task' ? 'task' : 'memo'} ${selected.status === 'completed' ? 'completed' : ''} ${(selected.attachments || []).length ? 'has-photos' : ''}">
    <div class="personal-note-detail-head">
      <div><span class="personal-note-kind">${escapeHtml(personalNoteStatus(selected))}</span><time>${formatAppDateTime(selected.updatedAt || selected.createdAt || selected.remindAt)}</time></div>
      <div class="personal-note-actions">${personalNoteCanEdit(selected) ? `
        ${selected.type === 'task' && selected.status !== 'completed' ? `<button class="btn compact" onclick="completePersonalNote('${selected.id}')">${lang === 'zh' ? '办完了' : 'Done'}</button>` : ''}
        <button class="icon-btn" title="${lang === 'zh' ? '编辑' : 'Edit'}" onclick="openPersonalNote('${selected.id}')">✎</button>
        <button class="icon-btn danger" title="${lang === 'zh' ? '删除' : 'Delete'}" onclick="deletePersonalNote('${selected.id}')">×</button>
      ` : `<span class="personal-note-readonly">${lang === 'zh' ? '只读' : 'Read only'}</span>`}</div>
    </div>
    <h2>${escapeHtml(selected.title || (lang === 'zh' ? '未命名' : 'Untitled'))}</h2>
    ${selected.type === 'task' && selected.remindAt ? `<time class="personal-note-remind-at">⏰ ${formatAppDateTime(selected.snoozedUntil || selected.remindAt)}${selected.snoozedUntil ? (lang === 'zh' ? '（稍后提醒）' : ' (snoozed)') : ''}</time>` : ''}
    <div class="personal-note-content">${selected.content ? escapeHtml(selected.content).replace(/\n/g, '<br>') : `<span>${lang === 'zh' ? '没有文字内容' : 'No text details'}</span>`}</div>
    ${personalNoteAttachmentsHtml(selected.attachments)}
    <div class="personal-note-share">${!personalNoteCanEdit(selected) ? `${lang === 'zh' ? '来自' : 'From'} ${escapeHtml(selected.ownerName || '')} · ` : ''}${escapeHtml(personalNoteShareText(selected))}</div>
  </article>` : `<div class="personal-note-detail-empty">${lang === 'zh' ? '从左侧选择一条记事查看内容' : 'Select a note to view its details'}</div>`;
  return panel(t('personalNotes'), `
    <button class="btn" onclick="openPersonalNote('', 'memo')">${lang === 'zh' ? '＋ 新建备忘录' : '+ New memo'}</button>
    <button class="btn primary" onclick="openPersonalNote('', 'task')">${lang === 'zh' ? '＋ 新建待办' : '+ New task'}</button>`, `
    <div class="personal-note-summary"><strong>${lang === 'zh' ? `我的待办 ${pending} 项` : `${pending} pending`}</strong><span>${lang === 'zh' ? '包含自己的记事和别人分享给你的内容；只有原作者能修改' : 'Includes your notes and notes shared with you; only authors can edit'}</span></div>
    ${rows.length ? `<div class="personal-note-browser">
      <aside class="personal-note-list-panel">
        <div class="personal-note-search"><input type="search" placeholder="${lang === 'zh' ? '搜索题目或内容…' : 'Search title or content…'}" oninput="filterPersonalNoteList(this.value)"><small id="personalNoteVisibleCount">${lang === 'zh' ? `${rows.length} 条记事` : `${rows.length} notes`}</small></div>
        <div class="personal-note-list">${list}</div>
      </aside>
      <section class="personal-note-detail-panel">${detail}</section>
    </div>` : `<div class="empty-state">${lang === 'zh' ? '还没有记事，点击右上角开始记录。' : 'No notes yet.'}</div>`}`);
}

function openPersonalNote(noteId = '', forcedType = '') {
  const item = (state.personalNotes || []).find(row => row.id === noteId) || {};
  if (noteId && !personalNoteCanEdit(item)) return alert(lang === 'zh' ? '这条记事由别人分享，只能查看，不能修改。' : 'This shared note is read-only.');
  const type = forcedType || item.type || 'memo';
  const shareScope = ['all', 'users'].includes(item.shareScope) ? item.shareScope : 'private';
  const staff = (state.messageUsers || []).filter(row => row.active !== false && row.id !== user?.id);
  const staffOptions = staff.map(row => `<label class="personal-note-share-user"><input type="checkbox" name="personalNoteSharedUser" value="${escapeHtml(row.id)}" ${(item.sharedUserIds || []).includes(row.id) ? 'checked' : ''}><span>${escapeHtml(row.name || row.email)}</span></label>`).join('');
  const localDateTime = item.remindAt ? new Date(new Date(item.remindAt).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';
  clearPersonalNoteDraftAttachments();
  personalNoteDraftAttachments = (item.attachments || []).map(attachment => ({ ...attachment, persisted: true }));
  openModal(noteId ? (lang === 'zh' ? '编辑记事' : 'Edit note') : (lang === 'zh' ? '新建记事' : 'New note'), `
    <div class="form-grid personal-note-editor-grid">
      <label>${lang === 'zh' ? '类型' : 'Type'}<select id="personalNoteType" onchange="togglePersonalReminderField()"><option value="memo" ${type === 'memo' ? 'selected' : ''}>${lang === 'zh' ? '普通备忘录（不提醒）' : 'Memo (no reminder)'}</option><option value="task" ${type === 'task' ? 'selected' : ''}>${lang === 'zh' ? '待办事项（定时提醒）' : 'Task (scheduled reminder)'}</option></select></label>
      <label>${lang === 'zh' ? '标题' : 'Title'}<input id="personalNoteTitle" value="${escapeHtml(item.title || '')}" placeholder="${lang === 'zh' ? '例如：明天给张三发货' : 'e.g. Ship order tomorrow'}"></label>
      <label id="personalReminderField" class="${type === 'task' ? '' : 'hidden'}">${lang === 'zh' ? '提醒日期和时间' : 'Reminder date and time'}<input id="personalNoteRemindAt" type="datetime-local" value="${localDateTime}"></label>
      <label>${lang === 'zh' ? '分享范围' : 'Sharing'}<select id="personalNoteShareScope" onchange="togglePersonalNoteShareUsers()"><option value="private" ${shareScope === 'private' ? 'selected' : ''}>${lang === 'zh' ? '🔒 仅自己可见' : '🔒 Private'}</option><option value="all" ${shareScope === 'all' ? 'selected' : ''}>${lang === 'zh' ? '👥 分享给全体员工' : '👥 All staff'}</option><option value="users" ${shareScope === 'users' ? 'selected' : ''}>${lang === 'zh' ? '↗ 分享给指定员工' : '↗ Selected staff'}</option></select></label>
      <div id="personalNoteShareUsers" class="span-2 personal-note-share-users ${shareScope === 'users' ? '' : 'hidden'}"><strong>${lang === 'zh' ? '选择接收人' : 'Choose recipients'}</strong><div>${staffOptions || `<span>${lang === 'zh' ? '暂无其他员工账号' : 'No other staff accounts'}</span>`}</div></div>
      <section class="personal-note-photo-editor span-2">
        <div><strong>${lang === 'zh' ? '添加照片' : 'Add photos'}</strong><span>${lang === 'zh' ? '点击右侧选择照片，也可在下方内容框按 ⌘V 粘贴截图；最多 10 张。' : 'Choose photos here, or paste screenshots in the details box below with ⌘V. Up to 10.'}</span></div>
        <label class="btn personal-note-photo-picker">＋ ${lang === 'zh' ? '选择照片' : 'Choose photos'}<input id="personalNotePhotoInput" type="file" accept="image/*" multiple onchange="addPersonalNotePhotoFiles(this.files);this.value=''" /></label>
        <div id="personalNotePhotoPreview" class="personal-note-photo-preview"></div>
      </section>
      <label class="personal-note-content-field">${lang === 'zh' ? '内容' : 'Details'}<textarea id="personalNoteContent" rows="14" placeholder="${lang === 'zh' ? '记录详细内容、电话、地址或要办的事情……' : 'Write details...'}">${escapeHtml(item.content || '')}</textarea></label>
    </div>`, () => savePersonalNote(noteId));
  document.getElementById('modal').classList.add('personal-note-modal-open');
  document.getElementById('personalNoteContent')?.addEventListener('paste', handlePersonalNotePhotoPaste);
  renderPersonalNotePhotoDrafts();
}

function personalNoteAttachmentsHtml(attachments = []) {
  const photos = Array.isArray(attachments) ? attachments.filter(item => String(item?.type || '').startsWith('image/') && item.url) : [];
  if (!photos.length) return '';
  return `<div class="personal-note-photo-gallery">${photos.map(photo => `<button type="button" onclick="openImagePreview(this.dataset.url,this.dataset.name)" data-url="${escapeHtml(photo.url)}" data-name="${escapeHtml(photo.name || '')}"><img src="${escapeHtml(photo.url)}" alt="${escapeHtml(photo.name || (lang === 'zh' ? '记事照片' : 'Note photo'))}" loading="lazy"></button>`).join('')}</div>`;
}

function clearPersonalNoteDraftAttachments() {
  personalNoteDraftAttachments.forEach(item => { if (item.previewUrl) URL.revokeObjectURL(item.previewUrl); });
  personalNoteDraftAttachments = [];
}

function renderPersonalNotePhotoDrafts() {
  const container = document.getElementById('personalNotePhotoPreview');
  if (!container) return;
  container.innerHTML = personalNoteDraftAttachments.map((item, index) => `<div class="personal-note-photo-draft"><img src="${escapeHtml(item.previewUrl || item.url)}" alt="${escapeHtml(item.name || '')}"><button type="button" class="icon-btn danger" onclick="removePersonalNotePhoto(${index})" aria-label="${lang === 'zh' ? '移除照片' : 'Remove photo'}">×</button><span>${escapeHtml(item.name || (lang === 'zh' ? '粘贴的照片' : 'Pasted photo'))}</span></div>`).join('');
  container.classList.toggle('empty', !personalNoteDraftAttachments.length);
}

function removePersonalNotePhoto(index) {
  const [removed] = personalNoteDraftAttachments.splice(index, 1);
  if (removed?.previewUrl) URL.revokeObjectURL(removed.previewUrl);
  renderPersonalNotePhotoDrafts();
}

function addPersonalNotePhotoFiles(files) {
  const incoming = [...(files || [])].filter(file => String(file.type || '').startsWith('image/'));
  if (!incoming.length) return alert(lang === 'zh' ? '请选择照片文件。' : 'Choose image files.');
  const available = Math.max(0, 10 - personalNoteDraftAttachments.length);
  if (!available) return alert(lang === 'zh' ? '每条记事最多 10 张照片。' : 'Each note can contain up to 10 photos.');
  incoming.slice(0, available).forEach(file => personalNoteDraftAttachments.push({ file, previewUrl: URL.createObjectURL(file), name: file.name || `粘贴照片-${Date.now()}.png`, type: file.type, size: file.size }));
  if (incoming.length > available) alert(lang === 'zh' ? '已达到 10 张上限，多余照片没有加入。' : 'The 10-photo limit was reached; extra photos were not added.');
  renderPersonalNotePhotoDrafts();
}

function handlePersonalNotePhotoPaste(event) {
  const files = [...(event.clipboardData?.items || [])].filter(item => item.kind === 'file' && String(item.type || '').startsWith('image/')).map(item => item.getAsFile()).filter(Boolean);
  if (!files.length) return;
  event.preventDefault();
  addPersonalNotePhotoFiles(files);
}

async function uploadPersonalNoteDraftPhotos() {
  return Promise.all(personalNoteDraftAttachments.map(async item => {
    if (!item.file) return { name: item.name, type: item.type, size: item.size || 0, url: item.url };
    if (item.file.size > MAX_CLOUD_IMAGE_BYTES) throw new Error(lang === 'zh' ? '单张原图不能超过 20MB。' : 'Each source image must be 20MB or smaller.');
    const optimized = await optimizeProspectImage(item.file);
    const uploaded = await uploadCloudMedia('/api/personal-note-media/upload', optimized);
    const mediaUrl = new URL(uploaded.url, location.origin);
    return { name: uploaded.name || optimized.name, type: uploaded.type || optimized.type, size: uploaded.size || optimized.size, url: `${mediaUrl.pathname}${mediaUrl.search}` };
  }));
}

function togglePersonalReminderField() {
  document.getElementById('personalReminderField')?.classList.toggle('hidden', document.getElementById('personalNoteType')?.value !== 'task');
}

function togglePersonalNoteShareUsers() {
  document.getElementById('personalNoteShareUsers')?.classList.toggle('hidden', document.getElementById('personalNoteShareScope')?.value !== 'users');
}

async function savePersonalNote(noteId) {
  if (personalNoteSaving) return { saved: false };
  const type = document.getElementById('personalNoteType').value;
  const title = document.getElementById('personalNoteTitle').value.trim();
  const content = document.getElementById('personalNoteContent').value.trim();
  const localReminder = document.getElementById('personalNoteRemindAt').value;
  const shareScope = document.getElementById('personalNoteShareScope').value;
  const sharedUserIds = [...document.querySelectorAll('input[name="personalNoteSharedUser"]:checked')].map(input => input.value);
  if (!title) { alert(lang === 'zh' ? '请填写标题' : 'Please enter a title'); return { saved: false }; }
  if (type === 'task' && !localReminder) { alert(lang === 'zh' ? '待办事项需要选择提醒时间' : 'Choose a reminder time'); return { saved: false }; }
  if (shareScope === 'users' && !sharedUserIds.length) { alert(lang === 'zh' ? '请至少选择一名接收员工' : 'Choose at least one recipient'); return { saved: false }; }
  const requestId = globalThis.crypto?.randomUUID?.() || `note-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const now = new Date().toISOString();
  personalNoteSaving = true;
  let attachments;
  try {
    attachments = await uploadPersonalNoteDraftPhotos();
  } catch (error) {
    personalNoteSaving = false;
    throw error;
  }
  const body = { type, title, content, attachments, remindAt: type === 'task' ? new Date(localReminder).toISOString() : '', status: itemStatusForSave(noteId, type), requestId, shareScope, sharedUserIds };
  const previousNotes = [...(state.personalNotes || [])];
  const existing = previousNotes.find(item => item.id === noteId);
  const optimistic = {
    ...(existing || {}),
    id: noteId || `pending-${requestId}`,
    type,
    title,
    content,
    attachments,
    remindAt: body.remindAt,
    status: body.status,
    shareScope,
    sharedUserIds,
    ownerUserId: existing?.ownerUserId || user?.id,
    ownerName: existing?.ownerName || user?.name || user?.email || '',
    canEdit: true,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    _pending: true
  };
  state.personalNotes = noteId
    ? previousNotes.map(item => item.id === noteId ? optimistic : item)
    : [...previousNotes, optimistic];
  try {
    const result = await api(`/api/personal-notes${noteId ? `/${noteId}` : ''}`, { method: noteId ? 'PUT' : 'POST', body: JSON.stringify(body), timeoutMs: 30000 });
    state.personalNotes = noteId
      ? state.personalNotes.map(item => item.id === noteId ? result.item : item)
      : state.personalNotes.map(item => item.id === optimistic.id ? result.item : item);
    activePersonalNoteId = result.item.id;
    closeModal();
    render();
    startPersonalReminderChecks();
    broadcastDataChange();
    return { saved: true };
  } catch (err) {
    state.personalNotes = previousNotes;
    render();
    throw new Error(`${lang === 'zh' ? '保存失败，已恢复原内容：' : 'Save failed. Changes were restored: '}${err.message}`);
  } finally {
    personalNoteSaving = false;
  }
}

function itemStatusForSave(noteId, type) {
  if (type !== 'task') return 'pending';
  return (state.personalNotes || []).find(item => item.id === noteId)?.status || 'pending';
}

async function updatePersonalNote(noteId, patch) {
  if (personalNoteUpdatingIds.has(noteId)) return;
  const item = (state.personalNotes || []).find(row => row.id === noteId);
  if (!item) return;
  const previousNotes = [...(state.personalNotes || [])];
  personalNoteUpdatingIds.add(noteId);
  state.personalNotes = previousNotes.map(row => row.id === noteId ? { ...row, ...patch, updatedAt: new Date().toISOString(), _pending: true } : row);
  render();
  try {
    const result = await api(`/api/personal-notes/${noteId}`, { method: 'PUT', body: JSON.stringify({ ...item, ...patch }), timeoutMs: 30000 });
    state.personalNotes = state.personalNotes.map(row => row.id === noteId ? result.item : row);
    render();
    startPersonalReminderChecks();
    broadcastDataChange();
  } catch (err) {
    state.personalNotes = previousNotes;
    render();
    throw err;
  } finally {
    personalNoteUpdatingIds.delete(noteId);
  }
}

async function completePersonalNote(noteId) {
  try { await updatePersonalNote(noteId, { status: 'completed', snoozedUntil: '' }); closePersonalReminder(); } catch (err) { alert(err.message); }
}

async function snoozePersonalNote(noteId, minutes = 10) {
  try { await updatePersonalNote(noteId, { status: 'pending', snoozedUntil: new Date(Date.now() + minutes * 60000).toISOString() }); closePersonalReminder(); } catch (err) { alert(err.message); }
}

async function deletePersonalNote(noteId) {
  if (!confirm(lang === 'zh' ? '确定删除这条记事吗？' : 'Delete this note?')) return;
  if (personalNoteUpdatingIds.has(noteId)) return;
  const previousNotes = [...(state.personalNotes || [])];
  personalNoteUpdatingIds.add(noteId);
  state.personalNotes = previousNotes.filter(item => item.id !== noteId);
  if (activePersonalReminderId === noteId) closePersonalReminder();
  render();
  try {
    await api(`/api/personal-notes/${noteId}`, { method: 'DELETE', timeoutMs: 30000 });
    render();
    broadcastDataChange();
  } catch (err) {
    state.personalNotes = previousNotes;
    render();
    alert(`${lang === 'zh' ? '删除失败，记事已恢复：' : 'Delete failed. The note was restored: '}${err.message}`);
  } finally {
    personalNoteUpdatingIds.delete(noteId);
  }
}

function duePersonalNote() {
  return (state?.personalNotes || []).filter(item => personalNoteCanEdit(item) && item.type === 'task' && item.status !== 'completed').find(item => {
    const due = new Date(item.snoozedUntil || item.remindAt || '').getTime();
    return Number.isFinite(due) && due <= Date.now();
  });
}

function playPersonalReminderSound() {
  const ctx = getMessageAudioContext();
  if (!ctx || ctx.state === 'suspended') return;
  const start = ctx.currentTime + .02;
  playTone(ctx, start, 784); playTone(ctx, start + .2, 1047); playTone(ctx, start + .4, 1319);
}

function showPersonalReminder(item) {
  activePersonalReminderId = item.id;
  let overlay = document.getElementById('personalReminderOverlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'personalReminderOverlay';
    overlay.className = 'personal-reminder-overlay';
    document.body.appendChild(overlay);
  }
  overlay.innerHTML = `<div class="personal-reminder-box"><div class="personal-reminder-bell">🔔</div><div><small>${lang === 'zh' ? '待办事项到时间了' : 'Task reminder'}</small><h2>${escapeHtml(item.title)}</h2>${item.content ? `<p>${escapeHtml(item.content)}</p>` : ''}<time>${formatAppDateTime(item.remindAt)}</time><div class="personal-reminder-buttons"><button class="btn" onclick="snoozePersonalNote('${item.id}', 10)">${lang === 'zh' ? '10分钟后提醒' : 'Remind in 10 min'}</button><button class="btn primary" onclick="completePersonalNote('${item.id}')">${lang === 'zh' ? '✓ 已办完' : '✓ Done'}</button></div></div></div>`;
  overlay.classList.add('open');
  playPersonalReminderSound();
  clearInterval(personalReminderSoundTimer);
  personalReminderSoundTimer = setInterval(playPersonalReminderSound, 15000);
  if ('Notification' in window && Notification.permission === 'granted') new Notification(item.title, { body: item.content || (lang === 'zh' ? '待办事项到时间了' : 'Task is due') });
}

function closePersonalReminder() {
  document.getElementById('personalReminderOverlay')?.classList.remove('open');
  clearInterval(personalReminderSoundTimer);
  personalReminderSoundTimer = null;
  activePersonalReminderId = '';
}

function checkPersonalReminders() {
  if (!state || !user) return;
  const item = duePersonalNote();
  if (!item) return closePersonalReminder();
  if (activePersonalReminderId !== item.id) showPersonalReminder(item);
}

function startPersonalReminderChecks() {
  if (!token || !state) return;
  if (!personalReminderTimer) personalReminderTimer = setInterval(checkPersonalReminders, 10000);
  checkPersonalReminders();
}

function stopPersonalReminderChecks() {
  clearInterval(personalReminderTimer);
  personalReminderTimer = null;
  closePersonalReminder();
}

function reportAmount(value, protectedValue = true) {
  if (protectedValue && !canSeeFinance()) return hiddenValue();
  return currency.format(Number(value || 0));
}

function financialStatementRow(label, amount, revenue, className = '', protectedValue = true) {
  const percentage = Number(revenue || 0) ? `${(Number(amount || 0) / Number(revenue) * 100).toFixed(1)}%` : '—';
  return `<tr class="${className}"><td>${escapeHtml(label)}</td><td class="financial-amount">${reportAmount(amount, protectedValue)}</td><td class="financial-percent">${protectedValue && !canSeeFinance() ? '—' : percentage}</td></tr>`;
}

function financialStatementSummary(statement, range) {
  const start = escapeHtml(range?.start || '—');
  const end = escapeHtml(range?.end || '—');
  const qualityWarnings = [];
  if (statement.missingJobMaterialCosts) qualityWarnings.push(lang === 'zh'
    ? `${statement.missingJobMaterialCosts} 张已交车施工单没有材料成本，毛利可能被高估。`
    : `${statement.missingJobMaterialCosts} delivered jobs have no material cost; gross profit may be overstated.`);
  if (statement.missingProductCosts) qualityWarnings.push(lang === 'zh'
    ? `${statement.missingProductCosts} 行已收款商品没有成本，毛利可能被高估。`
    : `${statement.missingProductCosts} collected product lines have no cost; gross profit may be overstated.`);
  if (!qualityWarnings.length) qualityWarnings.push(lang === 'zh' ? '本期已确认收入记录未发现缺失的直接成本。' : 'No missing direct costs were detected in recognized revenue records.');
  return `<section class="financial-report">
    <div class="financial-report-head">
      <div><p class="financial-kicker">${lang === 'zh' ? '权责发生制 · 功能法列报' : 'Accrual basis · Function of expense'}</p><h2>${lang === 'zh' ? '损益表（利润表）' : 'Statement of Profit or Loss'}</h2><p>${start} — ${end} · USD</p></div>
      <button class="btn" onclick="window.print()">${lang === 'zh' ? '打印 / 保存 PDF' : 'Print / Save PDF'}</button>
    </div>
    <div class="financial-report-grid">
      <div class="financial-statement-card">
        <table class="financial-statement"><thead><tr><th>${lang === 'zh' ? '科目' : 'Account'}</th><th>${lang === 'zh' ? '本期金额' : 'Current period'}</th><th>${lang === 'zh' ? '占收入' : '% revenue'}</th></tr></thead><tbody>
          <tr class="financial-section"><td colspan="3">${lang === 'zh' ? '营业收入' : 'REVENUE'}</td></tr>
          ${financialStatementRow(lang === 'zh' ? '施工服务收入（仅已交车）' : 'Installation service revenue (delivered only)', statement.serviceRevenue, statement.revenue)}
          ${financialStatementRow(lang === 'zh' ? '商品销售收入（仅已完成出库）' : 'Product sales revenue (shipped only)', statement.productRevenue, statement.revenue)}
          ${financialStatementRow(lang === 'zh' ? '营业收入合计' : 'Total revenue', statement.revenue, statement.revenue, 'financial-subtotal')}
          <tr class="financial-section"><td colspan="3">${lang === 'zh' ? '营业成本' : 'COST OF SALES'}</td></tr>
          ${financialStatementRow(lang === 'zh' ? '直接材料及商品成本' : 'Direct materials and product costs', -statement.directMaterials, statement.revenue)}
          ${financialStatementRow(lang === 'zh' ? '直接人工及生产工资' : 'Direct labor and production payroll', -statement.directLabor, statement.revenue)}
          ${financialStatementRow(lang === 'zh' ? '营业成本合计' : 'Total cost of sales', -statement.costOfSales, statement.revenue, 'financial-subtotal')}
          ${financialStatementRow(lang === 'zh' ? '毛利' : 'Gross profit', statement.grossProfit, statement.revenue, 'financial-total')}
          <tr class="financial-section"><td colspan="3">${lang === 'zh' ? '营业费用' : 'OPERATING EXPENSES'}</td></tr>
          ${financialStatementRow(lang === 'zh' ? '未分配生产底薪' : 'Unallocated production base payroll', -statement.unallocatedProductionPayroll, statement.revenue)}
          ${financialStatementRow(lang === 'zh' ? '销售及客服提成' : 'Sales and customer service commissions', -statement.sellingCommissions, statement.revenue)}
          ${financialStatementRow(lang === 'zh' ? '一般及行政费用' : 'General and administrative expenses', -statement.otherOperatingExpenses, statement.revenue)}
          ${financialStatementRow(lang === 'zh' ? '营业费用合计' : 'Total operating expenses', -statement.operatingExpenses, statement.revenue, 'financial-subtotal')}
          ${financialStatementRow(lang === 'zh' ? '营业利润 / 税前暂计利润' : 'Operating income / provisional pre-tax income', statement.operatingIncome, statement.revenue, 'financial-grand-total')}
          <tr class="financial-unrecorded"><td>${lang === 'zh' ? '所得税、利息、折旧及其他损益' : 'Income tax, interest, depreciation and other items'}</td><td colspan="2">${lang === 'zh' ? '尚未建账，不计入上述利润' : 'Not recorded; excluded above'}</td></tr>
        </tbody></table>
      </div>
      <div class="financial-side">
        <div class="financial-balance-card"><h3>${lang === 'zh' ? '会计余额摘要' : 'Accounting balance summary'}</h3>
          <div><span>${lang === 'zh' ? '应收账款' : 'Accounts receivable'}</span><strong>${reportAmount(statement.accountsReceivable)}</strong></div>
          <div><span>${lang === 'zh' ? '客户预收 / 合同负债' : 'Customer deposits / contract liabilities'}</span><strong>${reportAmount(statement.customerDeposits)}</strong></div>
          <p>${lang === 'zh' ? '施工应收包含已交车但尚未收齐的金额；商品应收包含已出库但尚未收齐的金额。商品销售收入在完成出库时按订单总额确认，出库前收款列为客户预收。' : 'Service receivables include delivered jobs not fully collected; product receivables include shipped orders not fully collected. Product revenue is recognized at the order total after shipment; pre-shipment collections remain customer deposits.'}</p>
        </div>
        <div class="financial-quality-card"><h3>${lang === 'zh' ? '数据完整性检查' : 'Data integrity checks'}</h3><ul>${qualityWarnings.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul>
          <p>${lang === 'zh' ? '现有付款记录没有独立的收款日期，因此本报表不能可靠生成本期现金流量表。资产负债表还需要现金账户、应付账款、固定资产、折旧、税费和期末盘点数据。' : 'Payment records do not have separate receipt dates, so a reliable period cash flow statement cannot yet be produced. A full balance sheet also requires cash accounts, payables, fixed assets, depreciation, taxes, and period-end inventory counts.'}</p>
        </div>
      </div>
    </div>
    <p class="financial-policy-note">${lang === 'zh' ? '确认政策：采用权责发生制。施工收入在交车时确认；商品销售收入及其历史成本在完成库存出库时确认。出库前收到的款项列为客户预收，出库后未收部分列为应收账款。直接材料和生产人工计入营业成本；客服提成只在已交车后确认，运营成本计入营业费用。' : 'Recognition policy: accrual basis. Service revenue is recognized on delivery; product revenue and locked historical cost are recognized on inventory shipment. Collections before shipment are customer deposits, and unpaid balances after shipment are receivables. Direct materials and production labor are cost of sales; service commissions are recognized only after delivery.'}</p>
  </section>`;
}

function accountingExpenseSchedule(statement) {
  const rows = statement.expenseAllocations || [];
  return `<div class="table-wrap"><table><thead><tr><th>${t('date')}</th><th>${t('expenseCategory')}</th><th>${t('vendor')}</th><th>${t('adPeriod')}</th><th>${lang === 'zh' ? '原始金额' : 'Original'}</th><th>${lang === 'zh' ? '本期分摊' : 'Period allocation'}</th></tr></thead><tbody>
    ${rows.map(row => `<tr><td>${escapeHtml(row.expense.date || '')}</td><td>${escapeHtml(row.expense.category || '')}</td><td>${escapeHtml(row.expense.vendor || '')}</td><td>${escapeHtml(expenseAdPeriod(row.expense))}</td><td>${reportAmount(row.expense.amount)}</td><td>${reportAmount(row.amount)}</td></tr>`).join('')}
    ${rows.length ? `<tr class="total-row"><td colspan="5">${lang === 'zh' ? '本期营业费用分摊合计' : 'Total period operating expense allocation'}</td><td>${reportAmount(statement.otherOperatingExpenses)}</td></tr>` : `<tr><td colspan="6" class="note">${lang === 'zh' ? '还没有运营成本记录。' : 'No operating cost records yet.'}</td></tr>`}
  </tbody></table></div><p class="note">${lang === 'zh' ? '跨日期广告费用按活动覆盖天数分摊；标记“每月固定”的费用从登记月份起按月计提，避免漏算或重复全额计算。' : 'Advertising expenses spanning multiple dates are allocated by covered days. Expenses marked monthly recurring accrue each month from their recorded month.'}</p>`;
}

function warrantyQueryUrl() {
  return `${location.origin}/warranty.html`;
}

function warrantySearchText(item) {
  return [item.customerName, item.phone, item.email, item.licensePlate, item.vehicle, item.product, item.productSeries, item.vehicleVin, item.projectName, item.projectAddress, item.areas, item.warrantyContent]
    .map(value => String(value || '').toLocaleLowerCase()).join(' ');
}

function searchedWarranties() {
  const query = String(warrantySearch || '').trim().toLocaleLowerCase();
  return [...(state.warranties || [])]
    .filter(item => !query || warrantySearchText(item).includes(query))
    .sort((a, b) => String(b.installDate || '').localeCompare(String(a.installDate || '')) || String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
}

function setWarrantySearch(value) {
  warrantySearch = value || '';
  const results = document.getElementById('warrantyResults');
  const count = document.getElementById('warrantyCount');
  if (results) results.innerHTML = warrantyCards(searchedWarranties());
  if (count) count.textContent = lang === 'zh' ? `${searchedWarranties().length} 份质保` : `${searchedWarranties().length} warranties`;
}

async function copyWarrantyLink() {
  const url = warrantyQueryUrl();
  try {
    await navigator.clipboard.writeText(url);
    alert(lang === 'zh' ? '客户质保查询链接已复制' : 'Warranty lookup link copied');
  } catch {
    prompt(lang === 'zh' ? '请复制客户质保查询链接' : 'Copy the warranty lookup link', url);
  }
}

function warrantyCards(rows = searchedWarranties()) {
  if (!rows.length) return `<div class="empty-state">${lang === 'zh' ? '还没有符合条件的客户质保记录。' : 'No matching warranty records.'}</div>`;
  return `<div class="warranty-grid">${rows.map(item => {
    const expired = item.warrantyUntil && item.warrantyUntil < today();
    return `<article class="warranty-card ${expired ? 'expired' : ''}">
      <div class="warranty-card-head"><div><span class="warranty-kicker">${expired ? (lang === 'zh' ? '质保已到期' : 'Expired') : (lang === 'zh' ? '质保有效' : 'Warranty active')}</span><h3>${escapeHtml(item.customerName)}</h3></div><span class="warranty-date">${escapeHtml(item.installDate || '')}</span></div>
      <div class="warranty-facts">
        <div><span>${lang === 'zh' ? '电话' : 'Phone'}</span><strong>${escapeHtml(item.phone || '-')}</strong></div>
        <div><span>${lang === 'zh' ? '车牌' : 'Plate'}</span><strong>${escapeHtml(item.licensePlate || '-')}</strong></div>
        <div><span>${lang === 'zh' ? '车辆' : 'Vehicle'}</span><strong>${escapeHtml(item.vehicle || '-')}</strong></div>
        <div><span>${lang === 'zh' ? '产品' : 'Product'}</span><strong>${escapeHtml(item.product || '-')}</strong></div>
      </div>
      <div class="warranty-copy"><span>${lang === 'zh' ? '贴膜部位' : 'Installed areas'}</span><p>${escapeHtml(item.areas || '-')}</p></div>
      <div class="warranty-copy"><span>${lang === 'zh' ? '质保内容' : 'Coverage'}</span><p>${escapeHtml(item.warrantyContent || '-')}</p></div>
      ${(item.photos || []).length ? `<div class="warranty-photo-strip">${item.photos.slice(0, 4).map(photo => `<a href="${escapeHtml(photo.url)}" target="_blank" rel="noopener"><img src="${escapeHtml(photo.url)}" alt="${escapeHtml(photo.name || '车辆照片')}" /></a>`).join('')}</div>` : ''}
      <footer><span class="note">${item.warrantyUntil ? `${lang === 'zh' ? '质保至' : 'Until'} ${escapeHtml(item.warrantyUntil)}` : (lang === 'zh' ? '期限见质保内容' : 'Term per coverage')}</span><div class="warranty-actions">${hasPerm('jobsEdit') ? `<button class="btn" onclick="openWarranty('${escapeJs(item.id)}')">${lang === 'zh' ? '编辑' : 'Edit'}</button>` : ''}${hasPerm('jobsDelete') ? `<button class="btn danger" onclick="deleteWarranty('${escapeJs(item.id)}')">${lang === 'zh' ? '删除' : 'Delete'}</button>` : ''}</div></footer>
    </article>`;
  }).join('')}</div>`;
}

function warrantyView() {
  const rows = searchedWarranties();
  const actions = `${hasPerm('jobsCreate') ? `<button class="btn primary" onclick="openWarranty()">${t('addNew')}</button>` : ''}`;
  return panel(t('warranties'), actions, `
    <div class="warranty-toolbar">
      <input value="${escapeHtml(warrantySearch)}" placeholder="${lang === 'zh' ? '搜索姓名、电话、车牌、车辆、产品或部位…' : 'Search name, phone, plate, vehicle, product, or area…'}" oninput="setWarrantySearch(this.value)" />
      <button class="btn" onclick="copyWarrantyLink()">${lang === 'zh' ? '复制客户查询链接' : 'Copy customer link'}</button>
      <a class="btn" href="/warranty.html" target="_blank" rel="noopener">${lang === 'zh' ? '打开查询页' : 'Open lookup'}</a>
      <span id="warrantyCount" class="note">${lang === 'zh' ? `${rows.length} 份质保` : `${rows.length} warranties`}</span>
    </div>
    <div class="warranty-share-note">${lang === 'zh' ? '把查询链接发给客户。客户必须同时输入与登记完全一致的姓名和手机号，系统才会显示其质保资料与车辆照片。' : 'Send this link to the customer. The registered name and phone must both match before warranty details and photos are shown.'}</div>
    <div id="warrantyResults">${warrantyCards(rows)}</div>`);
}

function renderWarrantyPhotoDraft() {
  const root = document.getElementById('warrantyPhotoDraft');
  if (!root) return;
  root.innerHTML = warrantyDraftPhotos.length ? warrantyDraftPhotos.map((photo, index) => `<div class="warranty-photo-draft"><img src="${escapeHtml(photo.url)}" alt="${escapeHtml(photo.name || '')}" /><button type="button" onclick="removeWarrantyPhoto(${index})">×</button></div>`).join('') : `<span class="note">${lang === 'zh' ? '还没有车辆照片' : 'No vehicle photos yet'}</span>`;
}

function removeWarrantyPhoto(index) {
  warrantyDraftPhotos.splice(index, 1);
  renderWarrantyPhotoDraft();
}

async function uploadWarrantyPhotos(input) {
  const files = [...(input.files || [])];
  if (!files.length) return;
  if (warrantyDraftPhotos.length + files.length > 20) {
    alert(lang === 'zh' ? '每份质保最多保存20张照片' : 'A warranty can contain up to 20 photos');
    input.value = '';
    return;
  }
  const status = document.getElementById('warrantyPhotoStatus');
  input.disabled = true;
  try {
    for (let index = 0; index < files.length; index += 1) {
      const file = files[index];
      if (!String(file.type || '').startsWith('image/')) throw new Error(lang === 'zh' ? '质保附件只接受照片' : 'Warranty attachments must be images');
      if (status) status.textContent = `${lang === 'zh' ? '正在上传' : 'Uploading'} ${index + 1}/${files.length}…`;
      const optimized = await optimizeProspectImage(file);
      const uploaded = await uploadCloudMedia('/api/warranty-media/upload', optimized);
      warrantyDraftPhotos.push({ url: uploaded.url, name: uploaded.name || file.name, type: uploaded.type || file.type, size: uploaded.size || optimized.size });
      renderWarrantyPhotoDraft();
    }
    if (status) status.textContent = lang === 'zh' ? '照片上传完成' : 'Photos uploaded';
  } catch (err) {
    if (status) status.textContent = '';
    alert(err.message);
  } finally {
    input.disabled = false;
    input.value = '';
  }
}

function warrantyDateAfterYears(dateValue, years = 10) {
  const match = String(dateValue || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return '';
  return `${Number(match[1]) + Number(years)}-${match[2]}-${match[3]}`;
}

function updateWarrantyUntilFromInstallDate() {
  const installDate = document.getElementById('warrantyInstallDate')?.value;
  const warrantyUntil = document.getElementById('warrantyUntil');
  if (warrantyUntil) warrantyUntil.value = warrantyDateAfterYears(installDate, 10);
}

function warrantyAreasFromJobConfirmation(job) {
  const confirmation = job.confirmation || {};
  const groups = [];
  const tintAreas = confirmationSelectedLabels(confirmation.tintParts, tintConfirmationParts, 'en');
  const ppfAreas = confirmationSelectedLabels(confirmation.ppfParts, ppfConfirmationParts, 'en');
  if (tintAreas !== '—') groups.push(`Window Tint: ${tintAreas}`);
  if (ppfAreas !== '—') groups.push(`Paint Protection Film: ${ppfAreas}`);
  if (groups.length) return groups.join(' | ');
  return [serviceLabelList(job), job.package].filter(Boolean).join(' · ');
}

function warrantyCategoryValue(item = {}) {
  if (['ppf', 'automotiveWindowFilm', 'vehicleColorChange', 'architecturalGlassFilm'].includes(item.productCategory)) return item.productCategory;
  const text = `${item.product || ''} ${item.productSeries || ''}`.toLowerCase();
  if (/architect|building|建筑/.test(text)) return 'architecturalGlassFilm';
  if (/window|tint|窗膜/.test(text)) return 'automotiveWindowFilm';
  if (/wrap|color change|改色/.test(text)) return 'vehicleColorChange';
  return 'ppf';
}

function updateWarrantyCategoryFields() {
  const category = document.getElementById('warrantyProductCategory')?.value || 'ppf';
  document.querySelectorAll('[data-warranty-category]').forEach(element => {
    const categories = String(element.dataset.warrantyCategory || '').split(' ');
    element.hidden = !categories.includes(category);
  });
}

function openWarrantyFromJob(jobId) {
  const job = (state.jobs || []).find(item => item.id === jobId);
  if (!job) return alert(lang === 'zh' ? '找不到这张施工单。' : 'Job order not found.');
  const jobPhone = customerPhoneMatchKey(job.phone || '');
  const existing = (state.warranties || []).find(item => {
    if (!jobPhone || customerPhoneMatchKey(item.phone || '') !== jobPhone) return false;
    return (job.scheduleDate && item.installDate === job.scheduleDate)
      || (job.vehicle && String(item.vehicle || '').trim().toLowerCase() === String(job.vehicle).trim().toLowerCase());
  });
  if (existing) {
    alert(lang === 'zh' ? '这个客户的本次施工已经有质保单，现在为你打开现有质保单。' : 'A warranty already exists for this job. Opening it now.');
    return openWarranty(existing.id);
  }
  const installDate = job.scheduleDate || job.date || today();
  const services = jobServices(job);
  const productCategory = (services.includes('wrap') || services.includes('vinylWrap')) ? 'vehicleColorChange' : (services.includes('ppf') ? 'ppf' : (services.includes('tint') ? 'automotiveWindowFilm' : 'ppf'));
  const warrantyType = productCategory === 'vehicleColorChange' ? 'PVC Color Change Film' : (productCategory === 'automotiveWindowFilm' ? 'Automotive Window Film' : 'PPF');
  const installedAreas = warrantyAreasFromJobConfirmation(job);
  openWarranty('', {
    customerName: job.customer || '', phone: job.phone || '', vehicle: job.vehicle || '',
    installDate, warrantyUntil: warrantyDateAfterYears(installDate, 10), product: warrantyType, productCategory,
    colorChangeSubtype: productCategory === 'vehicleColorChange' ? 'pvc' : '', vehicleVin: job.vin || '',
    installedWindows: productCategory === 'automotiveWindowFilm' ? installedAreas : '', installedPanels: ['ppf', 'vehicleColorChange'].includes(productCategory) ? installedAreas : '',
    areas: installedAreas, internalNote: `${lang === 'zh' ? '由施工单自动生成' : 'Created from job'}：${job.id}`
  });
}

function openWarranty(id = '', preset = {}) {
  const existing = (state.warranties || []).find(item => item.id === id);
  const defaultInstallDate = preset.installDate || today();
  const defaultCoverage = lang === 'zh'
    ? 'QUAD FILM 产品材料及制造缺陷有限质保。具体质保范围、适用条件、除外情况和申请方式，以客户质保详情页面所列政策为准。'
    : 'QUAD FILM limited warranty for defects in materials and manufacture. Coverage, eligibility, exclusions, and claim procedures follow the customer warranty detail policy.';
  const item = existing || { customerName:'', phone:'', email:'', licensePlate:'', vehicle:'', installDate:defaultInstallDate, product:'', areas:'', warrantyUntil:warrantyDateAfterYears(defaultInstallDate, 10), warrantyContent:defaultCoverage, internalNote:'', photos:[], ...preset };
  item.productCategory = warrantyCategoryValue(item);
  warrantyDraftPhotos = [...(item.photos || [])];
  openModal(existing ? (lang === 'zh' ? '编辑客户质保' : 'Edit Warranty') : (lang === 'zh' ? '新增客户质保' : 'New Warranty'), `
    <div class="form-grid warranty-editor-grid">
      <label>${lang === 'zh' ? '客户姓名 *' : 'Customer name *'}<input id="warrantyCustomerName" value="${escapeHtml(item.customerName)}" /></label>
      <label>${lang === 'zh' ? '手机号 *' : 'Phone *'}<input id="warrantyPhone" value="${escapeHtml(item.phone)}" inputmode="tel" /></label>
      <label>${lang === 'zh' ? '车牌' : 'License plate'}<input id="warrantyLicensePlate" value="${escapeHtml(item.licensePlate)}" /></label>
      <label>${lang === 'zh' ? '车辆信息' : 'Vehicle'}<input id="warrantyVehicle" value="${escapeHtml(item.vehicle)}" placeholder="例如：2026 Tesla Model Y" /></label>
      <label>${lang === 'zh' ? '施工日期 *' : 'Install date *'}<input id="warrantyInstallDate" value="${escapeHtml(item.installDate)}" type="date" onchange="updateWarrantyUntilFromInstallDate()" /></label>
      <label>${lang === 'zh' ? '产品类别 *' : 'Product category *'}<select id="warrantyProductCategory" onchange="updateWarrantyCategoryFields()"><option value="ppf" ${item.productCategory === 'ppf' ? 'selected' : ''}>${lang === 'zh' ? '漆面保护膜 PPF' : 'Paint Protection Film (PPF)'}</option><option value="automotiveWindowFilm" ${item.productCategory === 'automotiveWindowFilm' ? 'selected' : ''}>${lang === 'zh' ? '汽车窗膜' : 'Automotive Window Film'}</option><option value="vehicleColorChange" ${item.productCategory === 'vehicleColorChange' ? 'selected' : ''}>${lang === 'zh' ? '车辆改色膜' : 'Vehicle Color Change Film'}</option><option value="architecturalGlassFilm" ${item.productCategory === 'architecturalGlassFilm' ? 'selected' : ''}>${lang === 'zh' ? '建筑玻璃膜' : 'Architectural Glass Film'}</option></select></label>
      <label data-warranty-category="vehicleColorChange">${lang === 'zh' ? '改色膜子类型 *' : 'Color film subtype *'}<select id="warrantyColorChangeSubtype"><option value="pvc" ${item.colorChangeSubtype !== 'colorPpf' ? 'selected' : ''}>${lang === 'zh' ? 'PVC改色膜' : 'PVC Color Change Film'}</option><option value="colorPpf" ${item.colorChangeSubtype === 'colorPpf' ? 'selected' : ''}>${lang === 'zh' ? '彩色PPF' : 'Color PPF'}</option></select></label>
      <label>${lang === 'zh' ? '质保产品 / 型号 *' : 'Warranty product / model *'}<input id="warrantyProduct" value="${escapeHtml(item.product)}" placeholder="${lang === 'zh' ? '品牌、系列、膜型号' : 'Brand, series, film model'}" /></label>
      <label>${lang === 'zh' ? '质保到期日期' : 'Warranty until'}<input id="warrantyUntil" value="${escapeHtml(item.warrantyUntil)}" type="date" /></label>
      <label class="full">${lang === 'zh' ? '贴膜部位 *' : 'Installed areas *'}<textarea id="warrantyAreas" rows="3" placeholder="例如：前保险杠、引擎盖、左右叶子板">${escapeHtml(item.areas)}</textarea></label>
      <div class="full warranty-photo-editor"><div><strong>${lang === 'zh' ? '车辆施工照片' : 'Vehicle photos'}</strong><span id="warrantyPhotoStatus" class="note"></span></div><label class="btn warranty-upload-button">${lang === 'zh' ? '上传照片' : 'Upload photos'}<input type="file" accept="image/*" multiple onchange="uploadWarrantyPhotos(this)" /></label><div id="warrantyPhotoDraft" class="warranty-photo-drafts"></div></div>
      <details class="full warranty-advanced"><summary>${lang === 'zh' ? '更多资料与质保说明' : 'More details and warranty terms'}</summary><div class="form-grid">
        <label>${lang === 'zh' ? '邮箱' : 'Email'}<input id="warrantyEmail" value="${escapeHtml(item.email)}" type="email" /></label>
        <label>${lang === 'zh' ? '产品系列' : 'Product series'}<input id="warrantyProductSeries" value="${escapeHtml(item.productSeries || '')}" /></label>
        <label data-warranty-category="ppf automotiveWindowFilm vehicleColorChange">${lang === 'zh' ? '车辆 VIN' : 'Vehicle VIN'}<input id="warrantyVehicleVin" value="${escapeHtml(item.vehicleVin || '')}" /></label>
        <label>${lang === 'zh' ? '施工门店 / 单位' : 'Installing store / contractor'}<input id="warrantyInstallerName" value="${escapeHtml(item.installerName || '')}" placeholder="QUAD FILM" /></label>
        <label data-warranty-category="automotiveWindowFilm">${lang === 'zh' ? '施工车窗' : 'Installed windows'}<input id="warrantyInstalledWindows" value="${escapeHtml(item.installedWindows || '')}" /></label>
        <label data-warranty-category="automotiveWindowFilm">${lang === 'zh' ? '透光率 / 色号' : 'VLT / shade'}<input id="warrantyFilmVlt" value="${escapeHtml(item.filmVlt || '')}" /></label>
        <label data-warranty-category="automotiveWindowFilm">${lang === 'zh' ? '转让政策' : 'Transfer policy'}<input id="warrantyTransferPolicy" value="${escapeHtml(item.transferPolicy || '')}" /></label>
        <label data-warranty-category="vehicleColorChange">${lang === 'zh' ? '产品颜色 / 色号' : 'Color / code'}<input id="warrantyColorCode" value="${escapeHtml(item.colorCode || '')}" /></label>
        <label data-warranty-category="vehicleColorChange">${lang === 'zh' ? '垂直面质保期限' : 'Vertical surface term'}<input id="warrantyVerticalWarrantyTerm" value="${escapeHtml(item.verticalWarrantyTerm || '')}" /></label>
        <label data-warranty-category="vehicleColorChange">${lang === 'zh' ? '水平 / 高暴露面质保期限' : 'Horizontal / high-exposure term'}<input id="warrantyHorizontalWarrantyTerm" value="${escapeHtml(item.horizontalWarrantyTerm || '')}" /></label>
        <label data-warranty-category="ppf vehicleColorChange">${lang === 'zh' ? '施工钣金件' : 'Installed panels'}<input id="warrantyInstalledPanels" value="${escapeHtml(item.installedPanels || '')}" /></label>
        <label data-warranty-category="architecturalGlassFilm">${lang === 'zh' ? '项目名称' : 'Project name'}<input id="warrantyProjectName" value="${escapeHtml(item.projectName || '')}" /></label>
        <label data-warranty-category="architecturalGlassFilm">${lang === 'zh' ? '项目地址' : 'Project address'}<input id="warrantyProjectAddress" value="${escapeHtml(item.projectAddress || '')}" /></label>
        <label data-warranty-category="architecturalGlassFilm">${lang === 'zh' ? '物业类型' : 'Property type'}<input id="warrantyPropertyType" value="${escapeHtml(item.propertyType || '')}" /></label>
        <label data-warranty-category="architecturalGlassFilm">${lang === 'zh' ? '产品用途' : 'Application type'}<input id="warrantyApplicationType" value="${escapeHtml(item.applicationType || '')}" /></label>
        <label data-warranty-category="architecturalGlassFilm">${lang === 'zh' ? '安装面' : 'Installation side'}<input id="warrantyInstallationSide" value="${escapeHtml(item.installationSide || '')}" /></label>
        <label data-warranty-category="architecturalGlassFilm">${lang === 'zh' ? '施工面积' : 'Installation area'}<input id="warrantyInstallationArea" value="${escapeHtml(item.installationArea || '')}" /></label>
        <label data-warranty-category="architecturalGlassFilm">${lang === 'zh' ? '膜材质保期限' : 'Film warranty term'}<input id="warrantyFilmWarrantyTerm" value="${escapeHtml(item.filmWarrantyTerm || '')}" /></label>
        <label data-warranty-category="architecturalGlassFilm">${lang === 'zh' ? '玻璃热应力破裂保障' : 'Thermal glass breakage coverage'}<select id="warrantyGlassBreakageCoverage"><option value="Not included" ${item.glassBreakageCoverage !== 'Included' ? 'selected' : ''}>${lang === 'zh' ? '未包含' : 'Not included'}</option><option value="Included" ${item.glassBreakageCoverage === 'Included' ? 'selected' : ''}>${lang === 'zh' ? '已包含' : 'Included'}</option></select></label>
        <label data-warranty-category="architecturalGlassFilm">${lang === 'zh' ? '中空玻璃密封失效保障' : 'Insulated-glass seal failure coverage'}<select id="warrantySealFailureCoverage"><option value="Not included" ${item.sealFailureCoverage !== 'Included' ? 'selected' : ''}>${lang === 'zh' ? '未包含' : 'Not included'}</option><option value="Included" ${item.sealFailureCoverage === 'Included' ? 'selected' : ''}>${lang === 'zh' ? '已包含' : 'Included'}</option></select></label>
        <label class="full">${lang === 'zh' ? '质保内容 *' : 'Warranty coverage *'}<textarea id="warrantyContent" rows="5">${escapeHtml(item.warrantyContent)}</textarea></label>
        <label class="full">${lang === 'zh' ? '内部备注（客户不可见）' : 'Internal note (not visible to customer)'}<textarea id="warrantyInternalNote" rows="2">${escapeHtml(item.internalNote)}</textarea></label>
      </div></details>
    </div>`, () => saveWarranty(id));
  document.getElementById('modal').classList.add('warranty-modal-open');
  renderWarrantyPhotoDraft();
  updateWarrantyCategoryFields();
}

async function saveWarranty(id = '') {
  const payload = {
    customerName: document.getElementById('warrantyCustomerName').value,
    phone: document.getElementById('warrantyPhone').value,
    email: document.getElementById('warrantyEmail').value,
    licensePlate: document.getElementById('warrantyLicensePlate').value,
    vehicle: document.getElementById('warrantyVehicle').value,
    installDate: document.getElementById('warrantyInstallDate').value,
    product: document.getElementById('warrantyProduct').value,
    productCategory: document.getElementById('warrantyProductCategory').value,
    colorChangeSubtype: document.getElementById('warrantyColorChangeSubtype')?.value || '',
    productSeries: document.getElementById('warrantyProductSeries')?.value || '',
    vehicleVin: document.getElementById('warrantyVehicleVin')?.value || '',
    installerName: document.getElementById('warrantyInstallerName')?.value || '',
    installedWindows: document.getElementById('warrantyInstalledWindows')?.value || '',
    filmVlt: document.getElementById('warrantyFilmVlt')?.value || '',
    transferPolicy: document.getElementById('warrantyTransferPolicy')?.value || '',
    colorCode: document.getElementById('warrantyColorCode')?.value || '',
    verticalWarrantyTerm: document.getElementById('warrantyVerticalWarrantyTerm')?.value || '',
    horizontalWarrantyTerm: document.getElementById('warrantyHorizontalWarrantyTerm')?.value || '',
    installedPanels: document.getElementById('warrantyInstalledPanels')?.value || '',
    projectName: document.getElementById('warrantyProjectName')?.value || '',
    projectAddress: document.getElementById('warrantyProjectAddress')?.value || '',
    propertyType: document.getElementById('warrantyPropertyType')?.value || '',
    applicationType: document.getElementById('warrantyApplicationType')?.value || '',
    installationSide: document.getElementById('warrantyInstallationSide')?.value || '',
    installationArea: document.getElementById('warrantyInstallationArea')?.value || '',
    filmWarrantyTerm: document.getElementById('warrantyFilmWarrantyTerm')?.value || '',
    glassBreakageCoverage: document.getElementById('warrantyGlassBreakageCoverage')?.value || '',
    sealFailureCoverage: document.getElementById('warrantySealFailureCoverage')?.value || '',
    areas: document.getElementById('warrantyAreas').value,
    warrantyUntil: document.getElementById('warrantyUntil').value,
    warrantyContent: document.getElementById('warrantyContent').value,
    internalNote: document.getElementById('warrantyInternalNote').value,
    photos: warrantyDraftPhotos
  };
  try {
    state = await api(id ? `/api/warranties/${encodeURIComponent(id)}` : '/api/warranties', { method: id ? 'PUT' : 'POST', body: JSON.stringify(payload) });
    closeModal();
    broadcastDataChange();
    render();
  } catch (err) { alert(err.message); }
}

async function deleteWarranty(id) {
  if (!confirm(lang === 'zh' ? '确定删除这份客户质保记录吗？此操作不会删除客户、施工单或财务数据。' : 'Delete this warranty record? Customer, job, and financial data will not be deleted.')) return;
  try {
    state = await api(`/api/warranties/${encodeURIComponent(id)}`, { method:'DELETE' });
    broadcastDataChange();
    render();
  } catch (err) { alert(err.message); }
}

let aiBossRecognition = null;
let aiBossCloudRecorder = null;
let aiBossCloudChunks = [];
let aiBossCloudStream = null;
let aiBossCloudStopRequested = false;
let aiBossReminderTimer = null;
let aiBossReminderSessionUserId = '';
let aiBossReminderActivityCheckAt = 0;

function aiBossPeopleOptions(selected = '') {
  return (state.users || []).filter(row => row.active !== false).map(row => `<option value="${escapeHtml(row.id)}" ${row.id === selected ? 'selected' : ''}>${escapeHtml(row.name || row.email)} · ${escapeHtml(t(row.role) || row.role)}</option>`).join('');
}

function aiBossProfile(userId) {
  return (state.aiBossProfiles || []).find(row => row.userId === userId) || {};
}

function suggestAiBossAssignee(text) {
  const normalized = normalizeSearchText(text);
  const people = (state.users || []).filter(row => row.active !== false);
  const named = people.find(row => normalized.includes(normalizeSearchText(row.name || '')) && String(row.name || '').trim().length > 1);
  if (named) return named.id;
  let best = { id: '', score: 0 };
  people.forEach(person => {
    const profile = aiBossProfile(person.id);
    const words = normalizeSearchText([profile.department, profile.selfDuties, profile.selfSkills, profile.selfResources, profile.duties, profile.skills, profile.resources, profile.authorizedActions, person.role].join(' ')).split(/\s+/).filter(word => word.length > 1);
    const profileScore = words.reduce((sum, word) => sum + (normalized.includes(word) ? 3 : 0), 0);
    const learnedScore = (state.aiBossTasks || []).filter(task => task.assigneeUserId === person.id && task.status === '已完成').reduce((sum, task) => {
      const evidenceWords = normalizeSearchText(`${task.title || ''} ${task.description || ''} ${task.result || ''}`).split(/\s+/).filter(word => word.length > 1);
      return sum + evidenceWords.reduce((value, word) => value + (normalized.includes(word) ? Math.max(1, Number(task.qualityScore || 90) / 50) : 0), 0);
    }, 0);
    const score = profileScore + learnedScore;
    if (score > best.score) best = { id: person.id, score };
  });
  return best.id || people.find(row => row.role === 'manager')?.id || people[0]?.id || '';
}

function aiBossTaskStatusClass(status) {
  return ({ '待接单':'new', '进行中':'active', '需要协助':'blocked', '待验收':'review', '已退回':'returned', '已完成':'done', '已取消':'cancelled' })[status] || 'new';
}

function aiBossTaskIsOverdue(task) {
  const dueTime = new Date(task.dueAt || '').getTime();
  const createdTime = new Date(task.createdAt || '').getTime();
  if (!Number.isFinite(dueTime) || (Number.isFinite(createdTime) && dueTime < createdTime)) return false;
  return !['已完成', '已取消'].includes(task.status) && dueTime < Date.now();
}

function aiBossTaskDueLabel(task) {
  const dueTime = new Date(task.dueAt || '').getTime();
  const createdTime = new Date(task.createdAt || '').getTime();
  if (!Number.isFinite(dueTime) || (Number.isFinite(createdTime) && dueTime < createdTime)) return '原自动时间无效，请重新设置';
  return formatAppDateTime(task.dueAt) || '未设置';
}

function aiBossTaskActions(task) {
  const manager = ['owner', 'manager'].includes(user?.role);
  const assignee = task.assigneeUserId === user?.id;
  const helper = (task.helperUserIds || []).includes(user?.id);
  const creator = task.createdByUserId === user?.id;
  const buttons = [];
  if (manager) buttons.push(`<button class="btn" onclick="openAiBossEditTask('${task.id}')">修改任务</button>`);
  if (task.status === '待接单' && (assignee || manager)) buttons.push(`<button class="btn primary" onclick="updateAiBossTask('${task.id}','accept')">接单</button>`);
  if (['进行中','已退回','需要协助'].includes(task.status) && (assignee || helper || manager)) {
    buttons.push(`<button class="btn" onclick="aiBossProgress('${task.id}')">提交进度</button>`);
    buttons.push(`<button class="btn" onclick="aiBossHelp('${task.id}')">申请协助</button>`);
    buttons.push(`<button class="btn primary" onclick="aiBossResult('${task.id}')">提交结果</button>`);
  }
  if (task.status === '待验收' && (creator || manager)) {
    buttons.push(`<button class="btn" onclick="aiBossReject('${task.id}')">退回继续办</button>`);
    buttons.push(`<button class="btn primary" onclick="aiBossApprove('${task.id}')">验收通过</button>`);
  }
  return buttons.join('');
}

function aiBossTaskCard(task) {
  const updates = [...(task.updates || [])].slice(-3).reverse();
  return `<article class="ai-boss-task ${aiBossTaskStatusClass(task.status)} ${aiBossTaskIsOverdue(task) ? 'overdue' : ''}">
    <header><span class="ai-boss-status">${aiBossTaskIsOverdue(task) ? '已逾期 · ' : ''}${escapeHtml(task.status)}</span><span>${escapeHtml(task.priority || '普通')} · 难度 ${Number(task.difficulty || 3)}</span></header>
    <h3>${escapeHtml(task.title)}</h3><p>${escapeHtml(task.description)}</p>
    <dl><div><dt>交办人</dt><dd>${escapeHtml(task.createdByName || '')}</dd></div><div><dt>负责人</dt><dd>${escapeHtml(task.assigneeName || '')}</dd></div><div><dt>截止时间</dt><dd>${escapeHtml(aiBossTaskDueLabel(task))}</dd></div><div><dt>进度</dt><dd>${Number(task.progress || 0)}%</dd></div></dl>
    ${task.acceptanceCriteria ? `<div class="ai-boss-criteria"><strong>验收标准</strong>${escapeHtml(task.acceptanceCriteria)}</div>` : ''}
    ${task.result ? `<div class="ai-boss-result"><strong>提交结果</strong>${escapeHtml(task.result)}</div>` : ''}
    ${updates.length ? `<div class="ai-boss-updates">${updates.map(row => `<div><strong>${escapeHtml(row.byName || '')}</strong> · ${escapeHtml(formatAppDateTime(row.at || ''))}<br>${escapeHtml(row.note || '')}</div>`).join('')}</div>` : ''}
    <footer>${aiBossTaskActions(task)}</footer>
  </article>`;
}

function aiBossMonthlyRanking() {
  const month = today().slice(0, 7);
  const tasks = (state.aiBossTasks || []).filter(task => String(task.completedAt || '').slice(0, 7) === month);
  const rows = (state.users || []).filter(person => person.active !== false).map(person => {
    const own = tasks.filter(task => task.assigneeUserId === person.id);
    const onTime = own.filter(task => !task.dueAt || new Date(task.completedAt) <= new Date(task.dueAt)).length;
    const quality = own.length ? own.reduce((sum, task) => sum + Number(task.qualityScore || 90), 0) / own.length : 0;
    const timely = own.length ? onTime / own.length * 100 : 0;
    const rework = own.reduce((sum, task) => sum + Number(task.reworkCount || 0), 0);
    const score = own.length ? Math.max(0, Math.round(quality * .45 + timely * .35 + Math.min(100, own.reduce((sum, task) => sum + Number(task.difficulty || 3), 0) * 5) * .2 - rework * 3)) : 0;
    return { person, count: own.length, onTime, quality: Math.round(quality), score };
  }).filter(row => row.count).sort((a,b) => b.score - a.score);
  return `<div class="ai-boss-ranking"><h3>本月执行力排名</h3><button class="btn ai-boss-profile-button" onclick="openAiBossProfile('${['owner','manager'].includes(user?.role) ? '' : escapeHtml(user?.id || '')}')">员工能力档案</button>${rows.length ? rows.map((row,index) => `<div><strong>${index + 1}</strong><span>${escapeHtml(row.person.name || row.person.email)}</span><small>完成 ${row.count} · 按时 ${row.onTime} · 质量 ${row.quality}</small><b>${row.score}分</b></div>`).join('') : '<p class="note">本月暂时没有已验收任务。</p>'}</div>`;
}

function openAiBossProfile(userId = '') {
  const isManager = ['owner', 'manager'].includes(user?.role);
  const people = (state.users || []).filter(row => row.active !== false);
  const employee = people.find(row => row.id === (isManager ? userId : user?.id)) || people[0];
  if (!employee) return alert('还没有员工账号。');
  const profile = aiBossProfile(employee.id);
  const isSelf = employee.id === user?.id;
  const selfDisabled = isSelf ? '' : ' disabled';
  const companyDisabled = isManager ? '' : ' disabled';
  openModal('员工能力档案', `<div class="ai-boss-form">
    ${isManager ? `<label class="wide"><span>选择员工</span><select id="aiBossProfileUser" onchange="openAiBossProfile(this.value)">${aiBossPeopleOptions(employee.id)}</select></label>` : `<div class="wide"><strong>${escapeHtml(employee.name || employee.email)}</strong><p class="note">请如实填写自己的职责、强项和在公司掌握的资源，不要填写账号密码。</p></div>`}
    <div class="wide"><strong>员工本人填写</strong><p class="note">${isSelf ? '以下内容由本人维护。' : '以下是员工本人填写的内容，公司补充不会覆盖这里。'}</p></div>
    <label class="wide"><span>我的岗位职责</span><textarea id="aiBossSelfDuties" placeholder="例如：负责接待客户、报价和跟进"${selfDisabled}>${escapeHtml(profile.selfDuties || '')}</textarea></label>
    <label class="wide"><span>我的擅长点</span><textarea id="aiBossSelfSkills" placeholder="例如：英文沟通、窗膜报价、处理售后"${selfDisabled}>${escapeHtml(profile.selfSkills || '')}</textarea></label>
    <label class="wide"><span>我在公司掌握的资源</span><textarea id="aiBossSelfResources" placeholder="例如：熟悉供应商、设备位置和客户渠道（不要填写密码）"${selfDisabled}>${escapeHtml(profile.selfResources || '')}</textarea></label>
    <div class="wide"><strong>公司补充</strong><p class="note">${isManager ? '由老板或店长填写，用于派单和岗位协作。' : '以下内容由老板或店长补充，本人可以查看。'}</p></div>
    <label><span>部门 / 岗位</span><input id="aiBossDepartment" value="${escapeHtml(profile.department || '')}" placeholder="例如：美国仓库"${companyDisabled}></label>
    <label><span>备用负责人</span><select id="aiBossBackup"${companyDisabled}><option value="">未设置</option>${aiBossPeopleOptions(profile.backupUserId || '')}</select></label>
    <label class="wide"><span>公司补充职责</span><textarea id="aiBossDuties" placeholder="例如：出货、库存查找、仓库开门"${companyDisabled}>${escapeHtml(profile.duties || '')}</textarea></label>
    <label class="wide"><span>公司补充技能 / 强项</span><textarea id="aiBossSkills" placeholder="例如：熟悉窗膜仓位、维修仓库门"${companyDisabled}>${escapeHtml(profile.skills || '')}</textarea></label>
    <label class="wide"><span>公司补充资源</span><textarea id="aiBossResources" placeholder="例如：知道钥匙保管人、熟悉设备位置（不要填写密码）"${companyDisabled}>${escapeHtml(profile.resources || '')}</textarea></label>
    <label class="wide"><span>正式授权事项</span><textarea id="aiBossAuthorized" placeholder="例如：允许开美国仓库、办理出库"${companyDisabled}>${escapeHtml(profile.authorizedActions || '')}</textarea></label>
  </div>`, () => saveAiBossProfile(employee.id));
}

async function saveAiBossProfile(userId) {
  const value = id => String(document.getElementById(id)?.value || '').trim();
  try { state = await api(`/api/ai-boss/profiles/${userId}`, { method:'PUT', body:JSON.stringify({ selfDuties:value('aiBossSelfDuties'), selfSkills:value('aiBossSelfSkills'), selfResources:value('aiBossSelfResources'), department:value('aiBossDepartment'), duties:value('aiBossDuties'), skills:value('aiBossSkills'), resources:value('aiBossResources'), authorizedActions:value('aiBossAuthorized'), backupUserId:value('aiBossBackup') }) }); closeModal(); broadcastDataChange(); render(); } catch (err) { alert(err.message); }
}

function aiBossView() {
  const tasks = [...(state.aiBossTasks || [])].sort((a,b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  const counts = status => tasks.filter(task => task.status === status).length;
  return `<div class="ai-boss-layout"><section><div class="ai-boss-hero"><div><span>QUaD 智能督办中心</span><h2>有交办、有过程、有结果</h2><p>按住说话生成任务，系统持续督办直到交办人验收。</p></div><button class="ai-boss-voice" onpointerdown="startAiBossQuickVoice(event)" onpointerup="stopAiBossQuickVoice(event)" onpointercancel="stopAiBossQuickVoice(event)">🎙️<strong>按住说话</strong><small>松开生成任务</small></button><button class="btn primary" onclick="openAiBossTask()">＋ 手动交办</button></div>
    <div class="grid stats ai-boss-stats"><div class="stat"><span>待接单</span><strong>${counts('待接单')}</strong></div><div class="stat"><span>进行中</span><strong>${counts('进行中')}</strong></div><div class="stat"><span>待验收</span><strong>${counts('待验收')}</strong></div><div class="stat"><span>已逾期</span><strong>${tasks.filter(aiBossTaskIsOverdue).length}</strong></div></div>
    <div class="ai-boss-task-grid">${tasks.map(aiBossTaskCard).join('') || '<div class="empty-state">还没有交办任务。按住语音键说出第一件事情。</div>'}</div></section>${aiBossMonthlyRanking()}</div>`;
}

function openAiBossTask(sourceText = '', aiDraft = null, aiProvider = '') {
  const suggested = aiDraft?.assigneeUserId || suggestAiBossAssignee(sourceText);
  const title = aiDraft?.title || (sourceText ? sourceText.replace(/[。！？].*$/, '').slice(0, 50) : '');
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000); tomorrow.setHours(17,0,0,0);
  const proposedDue = new Date(aiDraft?.dueAt || '');
  const targetDue = Number.isFinite(proposedDue.getTime()) && proposedDue.getTime() > Date.now() ? proposedDue : tomorrow;
  const pad = value => String(value).padStart(2, '0');
  const dueValue = `${targetDue.getFullYear()}-${pad(targetDue.getMonth() + 1)}-${pad(targetDue.getDate())}T${pad(targetDue.getHours())}:${pad(targetDue.getMinutes())}`;
  const minimumDue = new Date(Date.now() + 60 * 1000);
  const minimumDueValue = `${minimumDue.getFullYear()}-${pad(minimumDue.getMonth() + 1)}-${pad(minimumDue.getDate())}T${pad(minimumDue.getHours())}:${pad(minimumDue.getMinutes())}`;
  openModal('交办新任务', `<div class="ai-boss-form">
    ${aiProvider ? `<p class="note wide">${escapeHtml(aiProvider === 'openai' ? 'OpenAI' : 'DeepSeek')} 已根据员工能力档案整理，确认后才正式派单。</p>` : ''}
    <button id="aiBossVoiceButton" class="ai-boss-form-voice" type="button" onpointerdown="startAiBossFormVoice(event)" onpointerup="stopAiBossFormVoice(event)" onpointercancel="stopAiBossFormVoice(event)">🎙️ 按住补充语音</button>
    <label><span>任务标题</span><input id="aiBossTitle" value="${escapeHtml(title)}" placeholder="例如：找到仓库里的这款窗膜"></label>
    <label class="wide"><span>具体要求</span><textarea id="aiBossDescription" placeholder="说明要做什么、为什么、需要什么结果…">${escapeHtml(aiDraft?.description || sourceText)}</textarea></label>
    <label><span>负责人</span><select id="aiBossAssignee">${aiBossPeopleOptions(suggested)}</select></label>
    <label><span>截止时间</span><input id="aiBossDueAt" type="datetime-local" min="${minimumDueValue}" value="${dueValue}"></label>
    <label><span>优先级</span><select id="aiBossPriority">${['普通','高','紧急','低'].map(value => `<option ${value === (aiDraft?.priority || '普通') ? 'selected' : ''}>${value}</option>`).join('')}</select></label>
    <label><span>任务难度</span><select id="aiBossDifficulty">${[[1,'简单 · 1'],[3,'普通 · 3'],[5,'复杂 · 5'],[10,'重大 · 10']].map(([value,label]) => `<option value="${value}" ${Number(aiDraft?.difficulty || 3) === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
    <label class="wide"><span>验收标准</span><textarea id="aiBossCriteria" placeholder="例如：找到材料并拍照，说明仓位和剩余数量">${escapeHtml(aiDraft?.acceptanceCriteria || '')}</textarea></label>
  </div>`, saveAiBossTask);
}

function openAiBossEditTask(taskId) {
  const task = (state.aiBossTasks || []).find(row => row.id === taskId);
  if (!task || !['owner', 'manager'].includes(user?.role)) return;
  const date = new Date(task.dueAt || '');
  const pad = value => String(value).padStart(2, '0');
  const dueValue = Number.isFinite(date.getTime())
    ? `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
    : '';
  const statuses = ['待接单', '进行中', '需要协助', '待验收', '已退回', '已完成', '已取消'];
  openModal('修改督办任务', `<div class="ai-boss-form">
    <label><span>任务标题</span><input id="aiBossEditTitle" value="${escapeHtml(task.title || '')}"></label>
    <label class="wide"><span>具体要求</span><textarea id="aiBossEditDescription">${escapeHtml(task.description || '')}</textarea></label>
    <label><span>负责人</span><select id="aiBossEditAssignee">${aiBossPeopleOptions(task.assigneeUserId || '')}</select></label>
    <label><span>截止时间</span><input id="aiBossEditDueAt" type="datetime-local" value="${escapeHtml(dueValue)}"></label>
    <label><span>优先级</span><select id="aiBossEditPriority">${['低','普通','高','紧急'].map(value => `<option ${value === (task.priority || '普通') ? 'selected' : ''}>${value}</option>`).join('')}</select></label>
    <label><span>任务难度</span><input id="aiBossEditDifficulty" type="number" min="1" max="10" value="${Number(task.difficulty || 3)}"></label>
    <label><span>任务状态</span><select id="aiBossEditStatus">${statuses.map(value => `<option ${value === task.status ? 'selected' : ''}>${value}</option>`).join('')}</select></label>
    <label><span>完成进度 %</span><input id="aiBossEditProgress" type="number" min="0" max="100" value="${Number(task.progress || 0)}"></label>
    <label class="wide"><span>验收标准</span><textarea id="aiBossEditCriteria">${escapeHtml(task.acceptanceCriteria || '')}</textarea></label>
  </div>`, () => saveAiBossTaskEdits(task.id));
  const deleteButton = document.getElementById('modalDelete');
  if (deleteButton && user?.role === 'owner') {
    deleteButton.hidden = false;
    deleteButton.textContent = '删除任务';
    deleteButton.onclick = () => deleteAiBossTask(task.id);
  }
}

async function saveAiBossTaskEdits(taskId) {
  const value = id => String(document.getElementById(id)?.value || '').trim();
  const dueValue = value('aiBossEditDueAt');
  const payload = {
    action: 'edit',
    title: value('aiBossEditTitle'),
    description: value('aiBossEditDescription'),
    assigneeUserId: value('aiBossEditAssignee'),
    dueAt: dueValue ? new Date(dueValue).toISOString() : '',
    priority: value('aiBossEditPriority'),
    difficulty: Number(value('aiBossEditDifficulty') || 3),
    status: value('aiBossEditStatus'),
    progress: Number(value('aiBossEditProgress') || 0),
    acceptanceCriteria: value('aiBossEditCriteria')
  };
  try {
    state = await api(`/api/ai-boss/tasks/${taskId}`, { method:'PUT', body:JSON.stringify(payload) });
    closeModal();
    broadcastDataChange();
    render();
  } catch (err) {
    alert(err.message);
  }
}

async function deleteAiBossTask(taskId) {
  const task = (state.aiBossTasks || []).find(row => row.id === taskId);
  if (!task || user?.role !== 'owner') return;
  const confirmed = confirm(`确定永久删除任务“${task.title || '未命名任务'}”吗？\n\n无论任务是否完成，删除后都不会再显示，且无法恢复。`);
  if (!confirmed) return;
  const deleteButton = document.getElementById('modalDelete');
  if (deleteButton) {
    deleteButton.disabled = true;
    deleteButton.textContent = '正在删除…';
  }
  try {
    state = await api(`/api/ai-boss/tasks/${encodeURIComponent(taskId)}`, { method:'DELETE' });
    closeModal();
    broadcastDataChange();
    render();
  } catch (err) {
    if (deleteButton) {
      deleteButton.disabled = false;
      deleteButton.textContent = '删除任务';
    }
    alert(err.message);
  }
}

async function openAiBossTaskWithAi(sourceText) {
  try {
    const result = await api('/api/ai-boss/draft', { method:'POST', body:JSON.stringify({ text:sourceText }) });
    openAiBossTask(result.sourceText || sourceText, result.draft || null, result.provider || '');
  } catch (error) {
    alert(`${error.message}\n\nAI 暂时不可用，已保留原话供手动确认。`);
    openAiBossTask(sourceText);
  }
}

function startAiBossQuickVoice(event) { event?.preventDefault(); beginAiBossRecognition(text => openAiBossTaskWithAi(text)); }
function stopAiBossQuickVoice(event) { event?.preventDefault(); aiBossRecognition?.stop?.(); stopAiBossCloudRecording(); }
function startAiBossFormVoice(event) { event?.preventDefault(); beginAiBossRecognition(text => { const field = document.getElementById('aiBossDescription'); if (field) field.value = [field.value, text].filter(Boolean).join(' '); const assignee = document.getElementById('aiBossAssignee'); if (assignee) assignee.value = suggestAiBossAssignee(field?.value || text); }); }
function stopAiBossFormVoice(event) { event?.preventDefault(); aiBossRecognition?.stop?.(); stopAiBossCloudRecording(); }

function beginAiBossRecognition(onText) {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) return beginAiBossCloudRecording(onText);
  aiBossRecognition?.abort?.(); aiBossRecognition = new Recognition(); aiBossRecognition.lang = 'zh-CN'; aiBossRecognition.continuous = true; aiBossRecognition.interimResults = false;
  let transcript = ''; aiBossRecognition.onresult = event => { for (let i = event.resultIndex; i < event.results.length; i += 1) if (event.results[i].isFinal) transcript += event.results[i][0].transcript; };
  aiBossRecognition.onend = () => { aiBossRecognition = null; if (transcript.trim()) onText(transcript.trim()); };
  aiBossRecognition.onerror = () => { aiBossRecognition = null; alert('没有识别到语音，请重试或手动输入。'); };
  aiBossRecognition.start();
}

async function beginAiBossCloudRecording(onText) {
  try {
    aiBossCloudStopRequested = false;
    aiBossCloudStream = await navigator.mediaDevices.getUserMedia({ audio:true });
    aiBossCloudChunks = [];
    aiBossCloudRecorder = new MediaRecorder(aiBossCloudStream);
    aiBossCloudRecorder.ondataavailable = event => { if (event.data?.size) aiBossCloudChunks.push(event.data); };
    aiBossCloudRecorder.onstop = async () => {
      const stream = aiBossCloudStream; aiBossCloudStream = null; stream?.getTracks().forEach(track => track.stop());
      const type = aiBossCloudChunks[0]?.type || 'audio/webm'; const blob = new Blob(aiBossCloudChunks, { type });
      aiBossCloudRecorder = null; aiBossCloudChunks = [];
      if (!blob.size) return;
      try {
        const result = await api('/api/ai-boss/transcribe', { method:'POST', body:JSON.stringify({ dataUrl:await fileToDataUrl(blob), language:'zh' }) });
        if (result.text) onText(result.text);
      } catch (error) { alert(error.message || '云端语音识别失败，请重试。'); }
    };
    aiBossCloudRecorder.start();
    if (aiBossCloudStopRequested) aiBossCloudRecorder.stop();
  } catch { alert('无法录音，请在浏览器设置中允许麦克风权限。'); }
}

function stopAiBossCloudRecording() {
  aiBossCloudStopRequested = true;
  if (aiBossCloudRecorder?.state === 'recording') aiBossCloudRecorder.stop();
}

async function saveAiBossTask() {
  const value = id => String(document.getElementById(id)?.value || '').trim();
  const payload = { title:value('aiBossTitle'), description:value('aiBossDescription'), sourceText:value('aiBossDescription'), assigneeUserId:value('aiBossAssignee'), dueAt:value('aiBossDueAt'), priority:value('aiBossPriority'), difficulty:Number(value('aiBossDifficulty') || 3), acceptanceCriteria:value('aiBossCriteria'), reminderHours:2 };
  try { state = await api('/api/ai-boss/tasks', { method:'POST', body:JSON.stringify(payload) }); closeModal(); broadcastDataChange(); render(); } catch (err) { alert(err.message); }
}

async function updateAiBossTask(id, action, note = '', extra = {}) { try { state = await api(`/api/ai-boss/tasks/${id}`, { method:'PUT', body:JSON.stringify({ action, note, ...extra }) }); broadcastDataChange(); render(); } catch (err) { alert(err.message); } }
function aiBossProgress(id) { const progress = prompt('请输入当前完成进度（1-99）'); if (progress === null) return; const note = prompt('请说明已经完成什么、下一步做什么：') || ''; if (note) updateAiBossTask(id,'progress',note,{progress:Number(progress)}); }
function aiBossHelp(id) { const note = prompt('请说明遇到的困难和需要谁协助：') || ''; if (note) updateAiBossTask(id,'help',note); }
function aiBossResult(id) { const note = prompt('请提交最终结果和可以验收的证据说明：') || ''; if (note) updateAiBossTask(id,'result',note); }
function aiBossReject(id) { const note = prompt('请说明不满意的地方和需要继续完成的内容：') || ''; if (note) updateAiBossTask(id,'reject',note); }
function aiBossApprove(id) { const score = prompt('结果质量评分（0-100）：','90'); if (score !== null) updateAiBossTask(id,'approve','',{qualityScore:Number(score)}); }

function checkAiBossReminder(options = {}) {
  if (!state?.aiBossTasks || document.hidden) return;
  const completedStatuses = ['已完成','已取消','待验收','completed','cancelled','canceled'];
  const candidates = state.aiBossTasks.filter(task => task.assigneeUserId === user?.id && !completedStatuses.includes(String(task.status || '').toLowerCase()));
  if (!candidates.length || document.querySelector('.ai-boss-reminder-overlay.open')) return;
  const key = `filmShopCloud.aiBossReminder.${user.id}`; const last = Number(localStorage.getItem(key) || 0);
  const overdue = candidates.some(aiBossTaskIsOverdue); const interval = overdue ? 60 * 60 * 1000 : 2 * 60 * 60 * 1000;
  if (!options.force && Date.now() - last < interval) return;
  const sorted = [...candidates].sort((a,b) => Number(aiBossTaskIsOverdue(b)) - Number(aiBossTaskIsOverdue(a)) || String(a.dueAt || '').localeCompare(String(b.dueAt || '')));
  const taskKey = `filmShopCloud.aiBossReminder.lastTask.${user.id}`;
  const previousTaskId = localStorage.getItem(taskKey) || '';
  const previousIndex = sorted.findIndex(task => task.id === previousTaskId);
  const task = sorted[previousIndex >= 0 ? (previousIndex + 1) % sorted.length : 0];
  const position = sorted.findIndex(row => row.id === task.id) + 1;
  let overlay = document.querySelector('.ai-boss-reminder-overlay'); if (!overlay) { overlay = document.createElement('div'); overlay.className = 'ai-boss-reminder-overlay'; document.body.appendChild(overlay); }
  overlay.innerHTML = `<div class="ai-boss-reminder-box"><div>🧠</div><section><small>智能督办提醒 · ${aiBossTaskIsOverdue(task) ? '任务已经逾期（每1小时提醒）' : `未完成任务（每2小时提醒 · ${position}/${sorted.length}）`}</small><h2>${escapeHtml(task.title)}</h2><p>${escapeHtml(task.description)}</p><time>截止：${escapeHtml(aiBossTaskDueLabel(task))}</time><footer><button class="btn" onclick="closeAiBossReminder()">稍后提醒</button><button class="btn primary" onclick="openAiBossReminderTask('${task.id}')">立即处理</button></footer></section></div>`;
  overlay.classList.add('open');
  localStorage.setItem(key,String(Date.now()));
  localStorage.setItem(taskKey, task.id);
}
function closeAiBossReminder() { document.querySelector('.ai-boss-reminder-overlay')?.classList.remove('open'); }
function openAiBossReminderTask() { closeAiBossReminder(); setPage('aiBoss'); }
function checkAiBossReminderAfterActivity() {
  if (!token || Date.now() - aiBossReminderActivityCheckAt < 60000) return;
  aiBossReminderActivityCheckAt = Date.now();
  checkAiBossReminder();
}
function startAiBossReminderLoop() {
  if (!aiBossReminderTimer) aiBossReminderTimer = setInterval(checkAiBossReminder, 60000);
  if (!user?.id || aiBossReminderSessionUserId === user.id) return;
  aiBossReminderSessionUserId = user.id;
  setTimeout(() => checkAiBossReminder({ force:true }), 800);
}
function stopAiBossReminderLoop() {
  if (aiBossReminderTimer) clearInterval(aiBossReminderTimer);
  aiBossReminderTimer = null;
  aiBossReminderSessionUserId = '';
  aiBossReminderActivityCheckAt = 0;
  closeAiBossReminder();
}

function fieldSalesDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? escapeHtml(value) : date.toLocaleString(lang === 'zh' ? 'zh-CN' : 'en-US', { dateStyle:'short', timeStyle:'short', timeZone:APP_TIMEZONE });
}

function fieldSalesDateTimeInput(value) {
  const date = value ? new Date(value) : new Date(Date.now() + 7 * 86400000);
  if (Number.isNaN(date.getTime())) return '';
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function fieldSalesPeopleOptions(selected = '') {
  return fieldSalesPeople().map(item =>
    `<option value="${escapeHtml(item.id)}" ${item.id === selected ? 'selected' : ''}>${escapeHtml(item.name || item.email)}</option>`
  ).join('');
}

function setFieldSalesUserFilter(value) {
  fieldSalesUserFilter = value || 'all';
  fieldSalesExpandedEmployeeId = fieldSalesUserFilter === 'all' ? '' : fieldSalesUserFilter;
  render();
}

function fieldSalesEmployeeDate(personId) {
  const selected = fieldSalesEmployeeDates[personId];
  return /^\d{4}-\d{2}-\d{2}$/.test(String(selected || '')) ? selected : today();
}

function setFieldSalesEmployeeDate(personId, value) {
  fieldSalesEmployeeDates[personId] = /^\d{4}-\d{2}-\d{2}$/.test(String(value || '')) ? value : today();
  render();
}

function setFieldSalesEmployeeViewMode(personId, mode) {
  fieldSalesEmployeeViewModes[personId] = ['all', 'day', 'new'].includes(mode) ? mode : 'all';
  render();
}

function toggleFieldSalesEmployeeLane(personId) {
  const closing = fieldSalesExpandedEmployeeId === personId;
  fieldSalesExpandedEmployeeId = closing ? '' : personId;
  fieldSalesUserFilter = closing ? 'all' : personId;
  render();
}

function fieldSalesFiltered(rows, key) {
  return fieldSalesUserFilter === 'all' ? rows : rows.filter(row => row[key] === fieldSalesUserFilter);
}

function fieldSalesLocalizedStatus(label) {
  const text = String(label || '—');
  const translations = {
    '待拜访':'Pending visit', '待出发':'Ready to depart', '前往中':'En route', '拜访中':'Visiting',
    '进行中':'In progress', '已完成':'Completed', '已取消':'Cancelled', '成交':'Won',
    '暂停':'Paused', '无效':'Invalid', '待分析':'Pending analysis', '已记录':'Recorded',
    '历史记录':'Historical', '业务员':'Salesperson', '正常':'Normal', '路线异常':'Route issue',
    '待仓库确认':'Pending warehouse confirmation', '已到达':'Arrived', '待完成':'Pending',
    '已付款':'Paid', '部分付款':'Partially paid', '待付款':'Payment due'
  };
  const reverse = Object.fromEntries(Object.entries(translations).map(([zh, en]) => [en, zh]));
  return lang === 'zh' ? (reverse[text] || text) : (translations[text] || text);
}

function fieldSalesStatusPill(label, kind = 'info') {
  return `<span class="pill ${kind}">${escapeHtml(fieldSalesLocalizedStatus(label))}</span>`;
}

function fieldSalesAccountTable(accounts) {
  if (!accounts.length) return `<div class="empty-state">${lang === 'zh' ? '暂无符合条件的业务客户。' : 'No matching field-sales accounts.'}</div>`;
  const now = Date.now();
  return `<div class="table-wrap"><table><thead><tr>
    <th>${lang === 'zh' ? '客户门店' : 'Account'}</th><th>${lang === 'zh' ? '联系人' : 'Contact'}</th>
    <th>${lang === 'zh' ? '负责人' : 'Owner'}</th><th>${lang === 'zh' ? '阶段' : 'Stage'}</th>
    <th>${lang === 'zh' ? '上次拜访' : 'Last visit'}</th><th>${lang === 'zh' ? '下次回访' : 'Next visit'}</th><th></th>
  </tr></thead><tbody>${accounts.map(account => {
    const nextAt = new Date(account.nextVisitAt || '').getTime();
    const overdue = Number.isFinite(nextAt) && nextAt < now && !['成交','暂停','无效'].includes(account.stage);
    return `<tr>
      <td><strong>${escapeHtml(account.businessName)}</strong>
        ${account.keyAccount ? fieldSalesStatusPill(lang === 'zh' ? '★ 重点客户' : '★ Key account', 'good') : ''}
        <small class="field-sales-muted">${escapeHtml([account.customerType, account.address].filter(Boolean).join(' · '))}</small></td>
      <td>${escapeHtml(account.contactName || '—')}<small class="field-sales-muted">${escapeHtml(account.phone || account.email || '')}</small></td>
      <td>${escapeHtml(account.assignedUserName || (lang === 'zh' ? '未分配' : 'Unassigned'))}</td>
      <td>${fieldSalesStatusPill(account.stage || '待拜访', account.stage === '成交' ? 'good' : 'info')}</td>
      <td>${fieldSalesDateTime(account.lastVisitAt)}</td>
      <td>${overdue ? fieldSalesStatusPill(lang === 'zh' ? '已逾期' : 'Overdue', 'bad') : ''}<small class="field-sales-muted">${fieldSalesDateTime(account.nextVisitAt)}</small></td>
      <td><div class="mini-actions"><button class="btn" onclick="openFieldSalesAccount('${account.id}')">${lang === 'zh' ? '管理' : 'Manage'}</button>${user?.role === 'owner' ? `<button class="btn danger" onclick="deleteFieldSalesAccount('${account.id}')">${lang === 'zh' ? '删除' : 'Delete'}</button>` : ''}</div></td>
    </tr>`;
  }).join('')}</tbody></table></div>`;
}

function fieldSalesVisitCards(visits) {
  if (!visits.length) return `<div class="empty-state">${lang === 'zh' ? '还没有拜访记录。' : 'No visit records yet.'}</div>`;
  return `<div class="field-sales-card-grid">${visits.slice(0, 60).map(visit => {
    const check = visit.checkIn || {};
    const matched = check.locationMatched !== false;
    const distanceAvailable = check.distanceToAccountMeters !== null && check.distanceToAccountMeters !== undefined && check.distanceToAccountMeters !== '' && Number.isFinite(Number(check.distanceToAccountMeters));
    const analysis = visit.aiAnalysis || {};
    return `<article class="field-sales-card">
      <header><div><strong>${escapeHtml(visit.businessName || '')}</strong><small>${escapeHtml(visit.userName || '')} · ${fieldSalesDateTime(visit.startedAt)}</small></div>${fieldSalesStatusPill(visit.status || '—', visit.status === '已完成' ? 'good' : 'warn')}</header>
      <div class="field-sales-proof">
        ${check.photoUrl ? `<a href="${escapeHtml(check.photoUrl)}" target="_blank"><img src="${escapeHtml(check.photoUrl)}" alt="check in"></a>` : `<span>${lang === 'zh' ? '无门店照片' : 'No storefront photo'}</span>`}
        ${visit.ownerPhotoUrl ? `<a href="${escapeHtml(visit.ownerPhotoUrl)}" target="_blank"><img src="${escapeHtml(visit.ownerPhotoUrl)}" alt="owner"></a>` : ''}
      </div>
      <p><b>${lang === 'zh' ? '现场实际位置：' : 'Actual check-in location: '}</b>${fieldSalesStatusPill(matched ? (lang === 'zh' ? '已记录' : 'Recorded') : (lang === 'zh' ? '已记录（与建档位置有差异）' : 'Recorded (differs from saved location)'), matched ? 'good' : 'warn')} ${distanceAvailable ? `${Math.round(Number(check.distanceToAccountMeters))}m` : ''} ${check.mapUrl ? `<a href="${escapeHtml(check.mapUrl)}" target="_blank">${lang === 'zh' ? '查看实际位置' : 'Open actual location'}</a>` : ''}</p>
      <p><b>${lang === 'zh' ? '实际地址：' : 'Actual address: '}</b>${escapeHtml(check.address || (Number.isFinite(Number(check.lat)) && Number.isFinite(Number(check.lng)) ? `${Number(check.lat).toFixed(6)}, ${Number(check.lng).toFixed(6)}` : '—'))}</p>
      <p><b>${lang === 'zh' ? '拜访结果：' : 'Result: '}</b>${escapeHtml(visit.reportText || (visit.status === '进行中' ? (lang === 'zh' ? '进行中，尚未提交结果' : 'In progress; no result submitted yet') : '—'))}</p>
      ${visit.nextAction ? `<p><b>${lang === 'zh' ? '下一步：' : 'Next: '}</b>${escapeHtml(visit.nextAction)}</p>` : ''}
      ${analysis.managerAdviceZh || analysis.managerAdviceEn ? `<div class="field-sales-ai"><b>AI ${lang === 'zh' ? '主管建议' : 'manager advice'}</b><p>${escapeHtml(lang === 'zh' ? (analysis.managerAdviceZh || analysis.managerAdviceEn) : (analysis.managerAdviceEn || analysis.managerAdviceZh))}</p></div>` : ''}
      <footer>${visit.status === '已完成' && visit.aiStatus !== '已完成' ? `<button class="btn primary" onclick="analyzeFieldSalesVisit('${visit.id}')">AI ${lang === 'zh' ? '分析' : 'Analyze'}</button>` : `<small>AI: ${escapeHtml(fieldSalesLocalizedStatus(visit.aiStatus || '—'))}</small>`}</footer>
    </article>`;
  }).join('')}</div>`;
}

function fieldSalesLocationIssueCards(attempts) {
  if (!attempts.length) return `<div class="empty-state">${lang === 'zh' ? '没有历史位置差异记录。新打卡均以手机现场实际位置为准，不会因客户建档地址不同而拦截。' : 'No historical location differences. New check-ins use the phone’s actual location and are not blocked by a different saved customer address.'}</div>`;
  return `<div class="field-sales-card-grid">${attempts.slice(0, 60).map(item => `<article class="field-sales-card">
    <header><div><strong>${escapeHtml(item.businessName || '')}</strong><small>${escapeHtml(item.userName || '')} · ${fieldSalesDateTime(item.attemptedAt)}</small></div>${fieldSalesStatusPill(lang === 'zh' ? '历史记录' : 'Historical', 'warn')}</header>
    ${item.photoUrl ? `<div class="field-sales-proof"><a href="${escapeHtml(item.photoUrl)}" target="_blank"><img src="${escapeHtml(item.photoUrl)}" alt="rejected check in"></a></div>` : ''}
    <p><b>${lang === 'zh' ? '客户地址：' : 'Customer address: '}</b>${escapeHtml(item.customerAddress || '—')}</p>
    <p><b>${lang === 'zh' ? '打卡位置：' : 'Check-in location: '}</b>${escapeHtml(item.checkInAddress || '—')}</p>
    <p><b>${lang === 'zh' ? '位置差异：' : 'Location difference: '}</b>${Math.round(Number(item.distanceToAccountMeters || 0))}m</p>
    ${item.mapUrl ? `<footer><a class="btn" href="${escapeHtml(item.mapUrl)}" target="_blank">${lang === 'zh' ? '查看现场地图' : 'Open map'}</a></footer>` : ''}
  </article>`).join('')}</div>`;
}

function fieldSalesReportCards(reports) {
  if (!reports.length) return `<div class="empty-state">${lang === 'zh' ? '还没有工作日报。' : 'No daily reports yet.'}</div>`;
  return `<div class="field-sales-card-grid">${reports.slice(0, 40).map(report => {
    const analysis = report.aiAnalysis || {};
    return `<article class="field-sales-card">
      <header><div><strong>${escapeHtml(report.userName || '')}</strong><small>${escapeHtml(report.date || '')} · ${Number((report.visitIds || []).length)} ${lang === 'zh' ? '次拜访' : 'visits'}</small></div>${fieldSalesStatusPill(report.aiStatus || '待分析', report.aiStatus === '已完成' ? 'good' : 'warn')}</header>
      <p><b>${lang === 'zh' ? '工作总结：' : 'Summary: '}</b>${escapeHtml(report.summary || '—')}</p>
      ${report.blockers ? `<p><b>${lang === 'zh' ? '问题/协助：' : 'Blockers: '}</b>${escapeHtml(report.blockers)}</p>` : ''}
      ${report.plan ? `<p><b>${lang === 'zh' ? '下一步计划：' : 'Plan: '}</b>${escapeHtml(report.plan)}</p>` : ''}
      ${analysis.performanceSummaryZh || analysis.performanceSummaryEn ? `<div class="field-sales-ai"><b>AI ${lang === 'zh' ? '绩效分析' : 'performance review'}</b><p>${escapeHtml(lang === 'zh' ? (analysis.performanceSummaryZh || analysis.performanceSummaryEn) : (analysis.performanceSummaryEn || analysis.performanceSummaryZh))}</p><p>${escapeHtml(lang === 'zh' ? (analysis.coachingZh || '') : (analysis.coachingEn || ''))}</p></div>` : ''}
      <footer>${report.aiStatus !== '已完成' && report.summary ? `<button class="btn primary" onclick="analyzeFieldSalesReport('${report.id}')">AI ${lang === 'zh' ? '分析' : 'Analyze'}</button>` : ''}</footer>
    </article>`;
  }).join('')}</div>`;
}

function fieldSalesTrialTable(rows) {
  if (!rows.length) return `<div class="empty-state">${lang === 'zh' ? '还没有试用膜记录。' : 'No trial-roll records yet.'}</div>`;
  return `<div class="table-wrap"><table><thead><tr><th>${lang === 'zh' ? '客户' : 'Account'}</th><th>${lang === 'zh' ? '业务员' : 'Salesperson'}</th><th>${lang === 'zh' ? '产品/数量' : 'Product / Qty'}</th><th>${lang === 'zh' ? '试用跟进' : 'Follow-up'}</th><th>${lang === 'zh' ? '报价方案' : 'Offer'}</th><th>${lang === 'zh' ? '状态' : 'Status'}</th></tr></thead><tbody>${rows.map(row => `<tr>
    <td>${escapeHtml(row.businessName || '')}</td><td>${escapeHtml(row.userName || '')}</td><td>${escapeHtml(row.productName || row.productSku || '')} × ${Number(row.quantity || 0)}</td>
    <td>${fieldSalesDateTime(row.followUpAt)}</td><td>$${Number(row.singlePrice || 0)} / ${Number(row.bulkQuantity || 0)}+ × $${Number(row.bulkUnitPrice || 0)}</td><td>${fieldSalesStatusPill(row.status || '—', 'warn')}</td>
  </tr>`).join('')}</tbody></table></div>`;
}

function fieldSalesPlanTable(rows) {
  if (!rows.length) return `<div class="empty-state">${lang === 'zh' ? '还没有拜访计划。' : 'No visit plans yet.'}</div>`;
  return `<div class="table-wrap"><table><thead><tr><th>${lang === 'zh' ? '计划时间' : 'Scheduled'}</th><th>${lang === 'zh' ? '客户门店' : 'Store'}</th><th>${lang === 'zh' ? '业务员' : 'Salesperson'}</th><th>${lang === 'zh' ? '状态' : 'Status'}</th><th>${lang === 'zh' ? '地址' : 'Address'}</th></tr></thead><tbody>${rows.slice(0, 100).map(row => `<tr><td>${fieldSalesDateTime(row.plannedAt)}</td><td><strong>${escapeHtml(row.businessName || '')}</strong></td><td>${escapeHtml(row.userName || '')}</td><td>${fieldSalesStatusPill(row.status || '—', row.status === '已完成' ? 'good' : row.status === '待出发' ? 'info' : 'warn')}</td><td>${escapeHtml(row.address || '—')}</td></tr>`).join('')}</tbody></table></div>`;
}

function fieldSalesTripTable(rows) {
  if (!rows.length) return `<div class="empty-state">${lang === 'zh' ? '还没有外勤行程。' : 'No field trips yet.'}</div>`;
  return `<div class="table-wrap"><table><thead><tr><th>${lang === 'zh' ? '出发时间' : 'Departed'}</th><th>${lang === 'zh' ? '客户门店' : 'Store'}</th><th>${lang === 'zh' ? '业务员' : 'Salesperson'}</th><th>${lang === 'zh' ? '预计路程' : 'Estimate'}</th><th>${lang === 'zh' ? '状态' : 'Status'}</th></tr></thead><tbody>${rows.slice(0, 100).map(row => `<tr><td>${fieldSalesDateTime(row.departedAt)}</td><td><strong>${escapeHtml(row.businessName || '')}</strong><br><small>${escapeHtml(row.destination?.address || '')}</small></td><td>${escapeHtml(row.userName || '')}</td><td>${Math.round(Number(row.estimatedDistanceMeters || 0) / 1609.344 * 10) / 10} mi · ${Math.round(Number(row.estimatedMinutes || 0))} min</td><td>${fieldSalesStatusPill(row.routeStatus || row.status || '—', row.status === '已到达' ? 'good' : row.status === '已取消' ? 'bad' : 'warn')}</td></tr>`).join('')}</tbody></table></div>`;
}

function fieldSalesAttachmentCards(rows) {
  if (!rows.length) return `<div class="empty-state">${lang === 'zh' ? '还没有照片、录音或业务凭证。' : 'No photos, audio, or visit evidence yet.'}</div>`;
  return `<div class="field-sales-card-grid">${rows.slice(0, 80).map(item => `<article class="field-sales-card"><header><div><strong>${escapeHtml(item.fileName || '附件')}</strong><small>${escapeHtml(item.userName || '')} · ${fieldSalesDateTime(item.createdAt)}</small></div>${fieldSalesStatusPill(item.contentType?.startsWith('audio/') ? (lang === 'zh' ? '录音' : 'Audio') : item.contentType?.startsWith('image/') ? (lang === 'zh' ? '照片' : 'Photo') : (lang === 'zh' ? '资料' : 'File'), 'info')}</header><p>${Math.max(1, Math.round(Number(item.sizeBytes || 0) / 1024))} KB</p>${item.url ? `<footer><a class="btn" href="${escapeHtml(item.url)}" target="_blank" rel="noopener">${lang === 'zh' ? '查看凭证' : 'Open evidence'}</a></footer>` : ''}</article>`).join('')}</div>`;
}

function fieldSalesPeople(data = state.fieldSales || {}) {
  return (state.users || []).filter(item => item.active !== false && (
    item.fieldSalesRosterEnabled === true ||
    (item.fieldSalesRosterEnabled !== false && (
      item.role === 'sales' ||
      (!['owner', 'manager'].includes(item.role) && (item.permissions?.fieldSalesView || item.permissions?.fieldSalesEdit))
    ))
  ));
}

function fieldSalesRosterIsEnabled(person) {
  if (person.fieldSalesRosterEnabled === true) return true;
  if (person.fieldSalesRosterEnabled === false) return false;
  return person.role === 'sales' || (!['owner', 'manager'].includes(person.role) && (person.permissions?.fieldSalesView || person.permissions?.fieldSalesEdit));
}

async function setFieldSalesRosterMember(personId, enabled) {
  try {
    state = await api(`/api/field-sales/roster/${encodeURIComponent(personId)}`, { method:'PUT', body:JSON.stringify({ enabled }) });
    user = state.user;
    render();
  } catch (error) {
    alert(error.message || (lang === 'zh' ? '业务员名单更新失败' : 'Could not update the salesperson roster'));
  }
}

function fieldSalesRosterManager() {
  const people = (state.users || []).filter(item => item.active !== false && item.role !== 'owner');
  const enabledCount = people.filter(fieldSalesRosterIsEnabled).length;
  return `<section class="field-sales-roster ${fieldSalesRosterExpanded ? 'expanded' : ''}">
    <button type="button" class="field-sales-roster-toggle" onclick="fieldSalesRosterExpanded=!fieldSalesRosterExpanded;render()" aria-expanded="${fieldSalesRosterExpanded}">
      <span><strong>${lang === 'zh' ? `业务员名单（${enabledCount} 人）` : `Salesperson roster (${enabledCount})`}</strong><small>${lang === 'zh' ? '只在这里加入或移除业务员，不会删除员工账号和历史记录。' : 'Add or remove people from this board without deleting accounts or history.'}</small></span>
      <b>${fieldSalesRosterExpanded ? '−' : '+'}</b>
    </button>
    ${fieldSalesRosterExpanded ? `<div class="field-sales-roster-grid">${people.map(person => {
      const enabled = fieldSalesRosterIsEnabled(person);
      return `<article><span>${userAvatarHtml(person)}<span><b>${escapeHtml(person.name || person.email)}</b><small>${escapeHtml(roleNames[person.role] || person.role || '')}</small></span></span><button type="button" class="btn ${enabled ? '' : 'primary'}" onclick="setFieldSalesRosterMember('${person.id}',${enabled ? 'false' : 'true'})">${enabled ? (lang === 'zh' ? '从业务员中心移除' : 'Remove from board') : (lang === 'zh' ? '加入业务员中心' : 'Add to board')}</button></article>`;
    }).join('')}</div>` : ''}
  </section>`;
}

function fieldSalesEmployeeMiniRows(rows, emptyText, renderRow) {
  if (!rows.length) return `<p class="field-sales-lane-empty">${escapeHtml(emptyText)}</p>`;
  return `<div class="field-sales-lane-rows">${rows.slice(0, 5).map(renderRow).join('')}${rows.length > 5 ? `<small>${lang === 'zh' ? `另有 ${rows.length - 5} 条，请点击查看全部` : `${rows.length - 5} more; open all records to view`}</small>` : ''}</div>`;
}

function fieldSalesRouteDateKey(value) {
  const date = new Date(value || '');
  if (Number.isNaN(date.getTime())) return '';
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: APP_TIMEZONE, year:'numeric', month:'2-digit', day:'2-digit'
  }).formatToParts(date).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function fieldSalesMatchesSelectedDate(item, fields, selectedDate) {
  return fields.some(field => fieldSalesRouteDateKey(item?.[field]) === selectedDate);
}

function fieldSalesRouteWorldPoint(latitude, longitude, zoom) {
  const scale = 256 * (2 ** zoom);
  const lat = Math.max(-85.05112878, Math.min(85.05112878, Number(latitude)));
  const sin = Math.sin(lat * Math.PI / 180);
  return {
    x: (Number(longitude) + 180) / 360 * scale,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale
  };
}

function fieldSalesRouteDistanceMeters(a, b) {
  const lat1 = Number(a?.latitude) * Math.PI / 180;
  const lat2 = Number(b?.latitude) * Math.PI / 180;
  const dLat = lat2 - lat1;
  const dLng = (Number(b?.longitude) - Number(a?.longitude)) * Math.PI / 180;
  const value = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(Math.max(0, 1 - value)));
}

function fieldSalesRouteStops(points) {
  const stops = [];
  let start = 0;
  const finish = end => {
    if (end <= start) return;
    const firstAt = new Date(points[start]?.collectedAt || '').getTime();
    const lastAt = new Date(points[end]?.collectedAt || '').getTime();
    if (!Number.isFinite(firstAt) || !Number.isFinite(lastAt) || lastAt - firstAt < 4 * 60 * 1000) return;
    const cluster = points.slice(start, end + 1);
    stops.push({
      latitude: cluster.reduce((sum, item) => sum + Number(item.latitude), 0) / cluster.length,
      longitude: cluster.reduce((sum, item) => sum + Number(item.longitude), 0) / cluster.length,
      startedAt: points[start].collectedAt,
      endedAt: points[end].collectedAt,
      minutes: Math.max(1, Math.round((lastAt - firstAt) / 60000))
    });
  };
  for (let index = 1; index < points.length; index += 1) {
    if (fieldSalesRouteDistanceMeters(points[start], points[index]) <= 100) continue;
    finish(index - 1);
    start = index;
  }
  finish(points.length - 1);
  return stops;
}

function fieldSalesEmployeeRouteMap(personId, data, selectedDate) {
  const rawPoints = (data.locationPoints || [])
    .filter(item => item.userId === personId && (item.businessDate || fieldSalesRouteDateKey(item.collectedAt)) === selectedDate)
    .filter(item => Number.isFinite(Number(item.latitude)) && Number.isFinite(Number(item.longitude)))
    .sort((a, b) => String(a.collectedAt || '').localeCompare(String(b.collectedAt || '')));
  if (!rawPoints.length) return `<div class="field-sales-route-empty">${lang === 'zh' ? '这一天还没有上传行动轨迹。' : 'No route points were uploaded for this day.'}</div>`;
  const step = Math.max(1, Math.ceil(rawPoints.length / 160));
  const points = rawPoints.filter((_, index) => index % step === 0 || index === rawPoints.length - 1);
  const width = 640;
  const height = 270;
  let zoom = 16;
  let projected = [];
  for (; zoom >= 2; zoom -= 1) {
    projected = points.map(item => fieldSalesRouteWorldPoint(item.latitude, item.longitude, zoom));
    const xs = projected.map(item => item.x);
    const ys = projected.map(item => item.y);
    if (Math.max(...xs) - Math.min(...xs) <= width - 90 && Math.max(...ys) - Math.min(...ys) <= height - 90) break;
  }
  const xs = projected.map(item => item.x);
  const ys = projected.map(item => item.y);
  const centerX = (Math.min(...xs) + Math.max(...xs)) / 2;
  const centerY = (Math.min(...ys) + Math.max(...ys)) / 2;
  const left = centerX - width / 2;
  const top = centerY - height / 2;
  const tileCount = 2 ** zoom;
  const tileImages = [];
  for (let tileX = Math.floor(left / 256); tileX <= Math.floor((left + width) / 256); tileX += 1) {
    for (let tileY = Math.floor(top / 256); tileY <= Math.floor((top + height) / 256); tileY += 1) {
      if (tileY < 0 || tileY >= tileCount) continue;
      const wrappedX = ((tileX % tileCount) + tileCount) % tileCount;
      tileImages.push(`<img loading="lazy" alt="" src="https://tile.openstreetmap.org/${zoom}/${wrappedX}/${tileY}.png" style="left:${(tileX * 256 - left).toFixed(2)}px;top:${(tileY * 256 - top).toFixed(2)}px">`);
    }
  }
  const screenPoints = projected.map(item => ({ x:item.x - left, y:item.y - top }));
  const line = screenPoints.map(item => `${item.x.toFixed(2)},${item.y.toFixed(2)}`).join(' ');
  const first = rawPoints[0];
  const last = rawPoints[rawPoints.length - 1];
  const visits = (data.visits || []).filter(item => item.userId === personId && fieldSalesRouteDateKey(item.startedAt || item.createdAt) === selectedDate);
  const visitMarkers = visits.map(visit => {
    const check = visit.checkIn || {};
    const lat = Number(check.lat ?? check.latitude);
    const lng = Number(check.lng ?? check.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return '';
    const point = fieldSalesRouteWorldPoint(lat, lng, zoom);
    return `<circle class="visit" cx="${(point.x - left).toFixed(2)}" cy="${(point.y - top).toFixed(2)}" r="6"><title>${escapeHtml(visit.businessName || '')}</title></circle>`;
  }).join('');
  const stopMarkers = fieldSalesRouteStops(rawPoints).map(stop => {
    const point = fieldSalesRouteWorldPoint(stop.latitude, stop.longitude, zoom);
    const title = lang === 'zh'
      ? `停留约 ${stop.minutes} 分钟 · ${fieldSalesDateTime(stop.startedAt)} 至 ${fieldSalesDateTime(stop.endedAt)}`
      : `Stopped about ${stop.minutes} min · ${fieldSalesDateTime(stop.startedAt)} to ${fieldSalesDateTime(stop.endedAt)}`;
    return `<circle class="stop" cx="${(point.x - left).toFixed(2)}" cy="${(point.y - top).toFixed(2)}" r="6"><title>${escapeHtml(title)}</title></circle>`;
  }).join('');
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(`${first.latitude},${first.longitude}`)}&destination=${encodeURIComponent(`${last.latitude},${last.longitude}`)}&travelmode=driving`;
  return `<div class="field-sales-route">
    <div class="field-sales-route-map"><div class="field-sales-route-tiles">${tileImages.join('')}</div><svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${lang === 'zh' ? '业务员行动轨迹' : 'Salesperson route'}"><polyline points="${line}"></polyline>${stopMarkers}${visitMarkers}<circle class="start" cx="${screenPoints[0].x.toFixed(2)}" cy="${screenPoints[0].y.toFixed(2)}" r="7"><title>${lang === 'zh' ? '起点' : 'Start'}</title></circle><circle class="end" cx="${screenPoints[screenPoints.length - 1].x.toFixed(2)}" cy="${screenPoints[screenPoints.length - 1].y.toFixed(2)}" r="7"><title>${lang === 'zh' ? '终点' : 'End'}</title></circle></svg><small class="field-sales-route-attribution">© OpenStreetMap</small></div>
    <footer><span>${lang === 'zh' ? `${rawPoints.length} 个定位点 · ${fieldSalesDateTime(first.collectedAt)} 至 ${fieldSalesDateTime(last.collectedAt)}` : `${rawPoints.length} points · ${fieldSalesDateTime(first.collectedAt)} to ${fieldSalesDateTime(last.collectedAt)}`}</span><a class="btn" href="${directionsUrl}" target="_blank" rel="noopener">${lang === 'zh' ? '在地图中打开' : 'Open in Maps'}</a></footer>
  </div>`;
}

function fieldSalesVisitSummaryBlock(visit) {
  const analysis = visit.aiAnalysis || {};
  const summary = lang === 'zh' ? (analysis.summaryZh || analysis.summaryEn) : (analysis.summaryEn || analysis.summaryZh);
  const advice = lang === 'zh' ? (analysis.managerAdviceZh || analysis.managerAdviceEn) : (analysis.managerAdviceEn || analysis.managerAdviceZh);
  const paired = (label, source, zh, en) => {
    const original = String(source || '').trim();
    const chinese = String(zh || '').trim();
    const english = String(en || '').trim();
    if (!original && !chinese && !english) return '';
    return `<div class="field-sales-bilingual"><b>${escapeHtml(label)}</b>${original ? `<p>${escapeHtml(original)}</p>` : ''}${chinese || english ? `<small>中文</small><p>${escapeHtml(chinese || original)}</p><small>English</small><p>${escapeHtml(english || original)}</p>` : `<small>${lang === 'zh' ? '中英文对照正在生成' : 'Bilingual translation pending'}</small>`}</div>`;
  };
  return `<div class="field-sales-visit-summary">${paired(lang === 'zh' ? '见到什么人' : 'Person met', visit.contactMet, analysis.contactMetZh, analysis.contactMetEn)}${paired(lang === 'zh' ? '见到的人的情况与细节' : 'Person and meeting details', visit.contactMetDetails, analysis.contactMetDetailsZh, analysis.contactMetDetailsEn)}${paired(lang === 'zh' ? '当时谈了什么' : 'What was discussed', visit.reportText, analysis.reportTextZh, analysis.reportTextEn)}${paired(lang === 'zh' ? '下一步要做什么' : 'Next action', visit.nextAction, analysis.nextActionZh, analysis.nextActionEn)}${summary ? `<p><b>${lang === 'zh' ? 'AI 总结：' : 'AI summary: '}</b>${escapeHtml(summary)}</p>` : ''}${advice ? `<p class="field-sales-manager-advice"><b>${lang === 'zh' ? '管理建议：' : 'Manager advice: '}</b>${escapeHtml(advice)}</p>` : ''}</div>`;
}

function fieldSalesMeetingArtifacts(personId, data) {
  return (data.attachments || []).filter(item => item.userId === personId && item.artifactKind === 'meeting');
}

function fieldSalesAttachmentAccountId(item, data) {
  if (item.accountId) return item.accountId;
  const visit = (data.visits || []).find(row => row.id === item.objectId);
  if (visit?.accountId) return visit.accountId;
  const plan = (data.visitPlans || []).find(row => row.id === item.objectId);
  if (plan?.accountId) return plan.accountId;
  return (data.accounts || []).some(row => row.id === item.objectId) ? item.objectId : '';
}

function fieldSalesDayCustomers(data, dayPlans, dayVisits) {
  const accountById = new Map((data.accounts || []).map(item => [item.id, item]));
  const result = [];
  const seen = new Set();
  [...dayPlans, ...dayVisits].forEach(item => {
    const accountId = item.accountId || '';
    if (!accountId || seen.has(accountId)) return;
    seen.add(accountId);
    result.push(accountById.get(accountId) || {
      id:accountId,
      businessName:item.businessName || (lang === 'zh' ? '历史客户' : 'Historical customer'),
      address:item.address || item.destination?.address || '',
      stage:item.status || ''
    });
  });
  return result;
}

function fieldSalesMoney(value) {
  return new Intl.NumberFormat(lang === 'zh' ? 'zh-CN' : 'en-US', { style:'currency', currency:'USD' }).format(Number(value || 0));
}

function fieldSalesCustomerPhotos(visits, attachments) {
  const photos = [];
  const seen = new Set();
  const add = (url, label, at) => {
    if (!url || seen.has(url)) return;
    seen.add(url);
    photos.push({ url, label, at });
  };
  visits.forEach(visit => {
    add(visit.checkIn?.photoUrl, lang === 'zh' ? '到店门头照片' : 'Storefront at check-in', visit.startedAt || visit.createdAt);
    (visit.evidencePhotoUrls || []).forEach(url => add(url, lang === 'zh' ? '现场照片' : 'Visit photo', visit.completedAt || visit.updatedAt));
    add(visit.ownerPhotoUrl, lang === 'zh' ? '客户现场合影' : 'Customer visit photo', visit.completedAt || visit.updatedAt);
  });
  attachments.filter(item => String(item.contentType || '').startsWith('image/')).forEach(item => add(item.url, item.referenceMaterial
    ? (lang === 'zh' ? '公开资料照片（地点未核实）' : 'Public reference photo (location unverified)')
    : (item.fileName || (lang === 'zh' ? '现场照片' : 'Visit photo')), item.createdAt));
  return photos;
}

function fieldSalesCustomerProfileHtml(account, personId, selectedDate, data) {
  const accountId = account.id;
  const visits = (data.visits || []).filter(item => item.accountId === accountId).sort((a, b) => String(b.startedAt || b.createdAt || '').localeCompare(String(a.startedAt || a.createdAt || '')));
  const plans = (data.visitPlans || []).filter(item => item.accountId === accountId).sort((a, b) => String(b.plannedAt || '').localeCompare(String(a.plannedAt || '')));
  const attachments = (data.attachments || []).filter(item => fieldSalesAttachmentAccountId(item, data) === accountId);
  const meetings = attachments.filter(item => item.artifactKind === 'meeting');
  const receipts = attachments.filter(item => item.artifactKind === 'receipt');
  const recordings = attachments.filter(item => String(item.contentType || '').startsWith('audio/'));
  const photos = fieldSalesCustomerPhotos(visits, attachments);
  const orders = (data.fieldOrders || []).filter(item => item.accountId === accountId).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  const trials = (data.trialRolls || []).filter(item => item.accountId === accountId);
  const consignments = (data.consignments || []).filter(item => item.accountId === accountId);
  const followUps = (data.followUps || []).filter(item => item.accountId === accountId);
  const dayVisits = visits.filter(item => fieldSalesMatchesSelectedDate(item, ['startedAt', 'arrivedAt', 'createdAt'], selectedDate));
  const dayPlans = plans.filter(item => item.date === selectedDate || fieldSalesMatchesSelectedDate(item, ['plannedAt'], selectedDate));
  const dayObjectIds = new Set([...dayVisits.map(item => item.id), ...dayPlans.map(item => item.id)]);
  const dayAttachments = attachments.filter(item => fieldSalesMatchesSelectedDate(item, ['createdAt'], selectedDate) || dayObjectIds.has(item.objectId));
  const dayOrders = orders.filter(item => fieldSalesMatchesSelectedDate(item, ['createdAt'], selectedDate));
  const photoHtml = photos.length ? `<div class="field-sales-customer-photos">${photos.map(photo => `<a href="${escapeHtml(photo.url)}" target="_blank" rel="noopener"><img src="${escapeHtml(photo.url)}" alt="${escapeHtml(photo.label)}"><span><b>${escapeHtml(photo.label)}</b><small>${fieldSalesDateTime(photo.at)}</small></span></a>`).join('')}</div>` : `<p class="field-sales-lane-empty">${lang === 'zh' ? '该客户还没有同步现场照片。' : 'No visit photos have synced for this customer.'}</p>`;
  const orderHtml = orders.length ? `<div class="field-sales-customer-orders">${orders.map(order => `<article><header><span><b>${escapeHtml(order.orderNumber || '')}</b><small>${fieldSalesDateTime(order.createdAt)}</small></span>${fieldSalesStatusPill(order.status || '—', 'warn')}</header><div>${(order.items || []).map(item => `<p>${escapeHtml(item.sku || '')} · ${escapeHtml(item.name || '')} × ${Number(item.quantity || 0)} <b>${fieldSalesMoney(item.lineTotal)}</b></p>`).join('')}</div><footer><strong>${lang === 'zh' ? '订单合计：' : 'Order total: '}${fieldSalesMoney(order.total)}</strong><small>${lang === 'zh' ? '未付：' : 'Due: '}${fieldSalesMoney(order.amountDue)}</small></footer></article>`).join('')}</div>` : `<p class="field-sales-lane-empty">${lang === 'zh' ? '该客户还没有现场订单。' : 'No field orders for this customer yet.'}</p>`;
  const consignmentHtml = consignments.length ? `<div class="field-sales-customer-orders">${consignments.map(record => `<article><header><span><b>${escapeHtml(record.receiptNumber || record.mode || (lang === 'zh' ? '样品/放货' : 'Sample/consignment'))}</b><small>${fieldSalesDateTime(record.createdAt)} · ${escapeHtml(record.warehouse || '')}</small></span>${fieldSalesStatusPill(record.status || '—', 'info')}</header><div>${(record.items || []).map(item => `<p>${escapeHtml(item.productSku || item.sku || '')} · ${escapeHtml(item.productName || item.name || '')} × ${Number(item.quantity || 0)} ${escapeHtml(item.unit || '')} <b>${fieldSalesMoney(item.lineTotal)}</b></p>`).join('')}</div><footer><strong>${lang === 'zh' ? '货品合计：' : 'Goods total: '}${fieldSalesMoney(record.totalAmount)}</strong><small>${lang === 'zh' ? '已收：' : 'Paid: '}${fieldSalesMoney(record.amountPaid)} · ${lang === 'zh' ? '未收：' : 'Due: '}${fieldSalesMoney(record.amountDue)}</small></footer>${record.note ? `<p>${escapeHtml(record.note)}</p>` : ''}</article>`).join('')}</div>` : '';
  const receiptHtml = receipts.length ? receipts.map(item => { const values = item.artifactValues || {}; return `<article class="field-sales-customer-conversation"><header><b>${lang === 'zh' ? '客户签收记录' : 'Customer receipt'}</b><small>${fieldSalesDateTime(item.createdAt)}</small></header><p>${lang === 'zh' ? '签收人：' : 'Signed by: '}${escapeHtml(values.printedName || '—')} · ${lang === 'zh' ? '职务：' : 'Title: '}${escapeHtml(values.title || '—')}</p><p>${lang === 'zh' ? '总额：' : 'Total: '}${fieldSalesMoney(values.total)} · ${lang === 'zh' ? '已付：' : 'Paid: '}${fieldSalesMoney(values.paid)} · ${lang === 'zh' ? '余额：' : 'Balance: '}${fieldSalesMoney(values.balance)}</p></article>`; }).join('') : `<p class="field-sales-lane-empty">${lang === 'zh' ? '该客户还没有签收单。' : 'No customer receipts yet.'}</p>`;
  const meetingHtml = meetings.length ? meetings.map(item => {
    const analysis = String(item.analysis || '').trim();
    const legacyEnglishSummary = analysis && !/[\u3400-\u9fff]/.test(analysis);
    return `<article class="field-sales-customer-conversation"><header><b>${escapeHtml(item.customerName || item.fileName || (lang === 'zh' ? '沟通记录' : 'Conversation'))}</b><small>${fieldSalesDateTime(item.createdAt)}</small></header><p><b>${lang === 'zh' ? '沟通原文：' : 'Transcript: '}</b>${escapeHtml(item.transcript || '—')}</p><p class="field-sales-manager-advice"><b>${lang === 'zh' ? 'AI 中文总结：' : 'AI Chinese summary: '}</b>${escapeHtml(analysis || '—')}</p>${legacyEnglishSummary ? `<p class="note">${lang === 'zh' ? '这是旧版英文总结；请在业务员 App 中点击“重新生成 AI 总结”，系统会生成中文版本。' : 'Legacy English summary. Regenerate it in the field-sales app to create the Chinese version.'}</p>` : ''}</article>`;
  }).join('') : `<p class="field-sales-lane-empty">${lang === 'zh' ? '该客户还没有沟通文字或 AI 总结。' : 'No transcript or AI summary for this customer yet.'}</p>`;
  const recordingHtml = recordings.length ? recordings.map(item => `<div class="field-sales-customer-recording"><span><b>${escapeHtml(item.fileName || (lang === 'zh' ? '拜访录音' : 'Visit recording'))}</b><small>${fieldSalesDateTime(item.createdAt)}</small></span>${item.url ? `<audio controls preload="none" src="${escapeHtml(item.url)}"></audio>` : ''}</div>`).join('') : `<p class="field-sales-lane-empty">${lang === 'zh' ? '该客户还没有录音。' : 'No recordings for this customer yet.'}</p>`;
  return `<div class="field-sales-customer-profile">
    <section class="field-sales-customer-hero"><div><small>${lang === 'zh' ? '客户完整档案' : 'Complete customer profile'}</small><h2>${escapeHtml(account.businessName || '')}</h2><p>${escapeHtml(account.address || '—')}</p></div><div>${fieldSalesStatusPill(account.stage || '待拜访', 'info')}<button class="btn" onclick="openFieldSalesAccount('${accountId}')">${lang === 'zh' ? '编辑客户资料' : 'Edit customer'}</button></div></section>
    <div class="field-sales-customer-facts"><span><small>${lang === 'zh' ? '联系人' : 'Contact'}</small><b>${escapeHtml(account.contactName || '—')}</b></span><span><small>${lang === 'zh' ? '电话' : 'Phone'}</small><b>${escapeHtml(account.phone || '—')}</b></span><span><small>${lang === 'zh' ? '负责业务员' : 'Salesperson'}</small><b>${escapeHtml(account.assignedUserName || (account.leadPool ? (lang === 'zh' ? '公共待认领' : 'Shared lead pool') : '—'))}</b></span><span><small>${lang === 'zh' ? '拜访区域' : 'Visit region'}</small><b>${escapeHtml(account.visitRegion || '—')}</b></span><span><small>${lang === 'zh' ? '网站' : 'Website'}</small><b>${account.website ? `<a href="${escapeHtml(account.website)}" target="_blank" rel="noopener">${escapeHtml(account.website)}</a>` : '—'}</b></span><span><small>${lang === 'zh' ? '路线' : 'Route'}</small><b>${escapeHtml([account.visitBatch, account.visitStop ? `第 ${Number(account.visitStop)} 站` : ''].filter(Boolean).join(' · ') || '—')}</b></span><span><small>${lang === 'zh' ? '资料编号' : 'Record ID'}</small><b>${escapeHtml(account.publicRecordId || '—')}</b></span><span><small>${lang === 'zh' ? '查看日期' : 'Selected date'}</small><b>${escapeHtml(selectedDate)}</b></span></div>
    <section><h3>${lang === 'zh' ? `${selectedDate} 当天拜访` : `Visit on ${selectedDate}`}</h3>${dayPlans.length || dayVisits.length ? `${fieldSalesEmployeeMiniRows(dayPlans, '', plan => `<div class="field-sales-lane-row"><span><b>${lang === 'zh' ? '拜访计划' : 'Visit plan'}</b><small>${fieldSalesDateTime(plan.plannedAt)}</small></span>${fieldSalesStatusPill(plan.status || '待出发', 'warn')}</div>`)}${dayVisits.map(visit => `<article class="field-sales-customer-visit"><header><b>${fieldSalesDateTime(visit.startedAt || visit.createdAt)}</b>${fieldSalesStatusPill(visit.status || '—', visit.status === '已完成' ? 'good' : 'warn')}</header>${fieldSalesVisitSummaryBlock(visit)}</article>`).join('')}` : `<p class="field-sales-lane-empty">${lang === 'zh' ? '当天只有客户关联记录，尚无实际拜访内容。' : 'The customer is linked to the day, but no visit activity was recorded.'}</p>`}</section>
    <section><h3>${lang === 'zh' ? `门店与现场照片（${photos.length}）` : `Storefront and visit photos (${photos.length})`}</h3>${photoHtml}</section>
    <section><h3>${lang === 'zh' ? `订货、样品与放货（${orders.length + trials.length + consignments.length}）` : `Orders, samples, and consignments (${orders.length + trials.length + consignments.length})`}</h3>${orderHtml}${consignmentHtml}${trials.length ? `<p class="field-sales-customer-note">${lang === 'zh' ? `试用产品明细 ${trials.length} 条` : `${trials.length} trial-product records`}</p>` : ''}</section>
    <section><h3>${lang === 'zh' ? `客户签收与单据（${receipts.length}）` : `Receipts and documents (${receipts.length})`}</h3>${receiptHtml}</section>
    <section><h3>${lang === 'zh' ? `沟通记录与 AI 总结（${meetings.length}）` : `Conversations and AI summaries (${meetings.length})`}</h3>${meetingHtml}</section>
    <section><h3>${lang === 'zh' ? `录音回放（${recordings.length}）` : `Recordings (${recordings.length})`}</h3>${recordingHtml}</section>
    <section><h3>${lang === 'zh' ? `历史拜访（${visits.length}）` : `Visit history (${visits.length})`}</h3>${visits.length ? visits.map(visit => `<details class="field-sales-customer-history" ${dayVisits.includes(visit) ? 'open' : ''}><summary><span><b>${fieldSalesDateTime(visit.startedAt || visit.createdAt)}</b><small>${escapeHtml(visit.userName || '')}</small></span>${fieldSalesStatusPill(visit.status || '—', visit.status === '已完成' ? 'good' : 'warn')}</summary>${fieldSalesVisitSummaryBlock(visit)}</details>`).join('') : `<p class="field-sales-lane-empty">${lang === 'zh' ? '还没有历史拜访。' : 'No historical visits yet.'}</p>`}</section>
    ${followUps.length ? `<section><h3>${lang === 'zh' ? `后续跟进（${followUps.length}）` : `Follow-ups (${followUps.length})`}</h3>${fieldSalesEmployeeMiniRows(followUps, '', item => `<div class="field-sales-lane-row"><span><b>${escapeHtml(item.reason || item.type || '')}</b><small>${fieldSalesDateTime(item.dueAt)}</small></span>${fieldSalesStatusPill(item.status || '—', 'info')}</div>`)}</section>` : ''}
    <p class="field-sales-customer-sync-note">${lang === 'zh' ? `当天关联：${dayAttachments.length} 个附件、${dayOrders.length} 张订单。历史资料均保留在本客户档案中。` : `Linked that day: ${dayAttachments.length} ${dayAttachments.length === 1 ? 'attachment' : 'attachments'} and ${dayOrders.length} ${dayOrders.length === 1 ? 'order' : 'orders'}. Historical records remain in this customer profile.`}</p>
  </div>`;
}

function openFieldSalesCustomerDetail(accountId, personId = '', selectedDate = '') {
  const data = state.fieldSales || {};
  const account = (data.accounts || []).find(item => item.id === accountId);
  if (!account) return alert(lang === 'zh' ? '找不到这个客户档案。' : 'Customer profile not found.');
  const date = /^\d{4}-\d{2}-\d{2}$/.test(selectedDate) ? selectedDate : fieldSalesEmployeeDate(personId || account.assignedUserId || '');
  openModal(lang === 'zh' ? '客户拜访完整档案' : 'Complete customer visit profile', fieldSalesCustomerProfileHtml(account, personId, date, data), closeModal);
  const save = document.getElementById('modalSave');
  if (save) { save.textContent = lang === 'zh' ? '关闭' : 'Close'; save.onclick = closeModal; }
  const cancel = document.querySelector('.dialog footer .btn[onclick="closeModal()"]');
  if (cancel) cancel.hidden = true;
}

function fieldSalesEmployeeVisitCards(visits, personId, selectedDate) {
  if (!visits.length) return `<p class="field-sales-lane-empty">${lang === 'zh' ? '还没有拜访记录。' : 'No visits yet.'}</p>`;
  return `<div class="field-sales-visit-feed">${visits.map(visit => `<article class="field-sales-customer-visit"><header><span><b>${escapeHtml(visit.businessName || '')}</b><small>${fieldSalesDateTime(visit.completedAt || visit.startedAt || visit.createdAt)}</small></span><button class="btn" onclick="openFieldSalesCustomerDetail('${visit.accountId}', '${personId}', '${selectedDate}')">${lang === 'zh' ? '完整客户档案' : 'Full profile'}</button></header>${fieldSalesVisitSummaryBlock(visit)}</article>`).join('')}</div>`;
}

function fieldSalesEmployeeDayJourney(personId, data, selectedDate, visits) {
  const clockRows = (state.clockRecords || []).filter(item => item.userId === personId && fieldSalesMatchesSelectedDate(item, ['at'], selectedDate));
  const events = [
    ...clockRows.map(item => ({ at:item.at, kind:item.type === 'in' ? 'clock-in' : 'clock-out', title:item.type === 'in' ? (lang === 'zh' ? '上班打卡' : 'Clock in') : (lang === 'zh' ? '下班打卡' : 'Clock out'), detail:item.address || '' })),
    ...visits.map((item, index) => ({ at:item.arrivedAt || item.startedAt || item.createdAt, kind:'visit', stop:index + 1, title:`${lang === 'zh' ? `第 ${index + 1} 家` : `Stop ${index + 1}`} · ${item.businessName || ''}`, detail:item.customerAddress || item.checkIn?.address || '', accountId:item.accountId }))
  ].filter(item => item.at).sort((a, b) => String(a.at).localeCompare(String(b.at)));
  if (!events.length) return `<p class="field-sales-lane-empty">${lang === 'zh' ? '当天还没有上班打卡或拜访记录。' : 'No clock or visit activity that day.'}</p>`;
  return `<ol class="field-sales-day-journey">${events.map(item => `<li class="${item.kind}"><i>${item.kind === 'visit' ? item.stop : item.kind === 'clock-in' ? '始' : '终'}</i><div><b>${escapeHtml(item.title)}</b><small>${fieldSalesDateTime(item.at)}</small>${item.detail ? `<p>${escapeHtml(item.detail)}</p>` : ''}</div>${item.accountId ? `<button class="btn" onclick="openFieldSalesCustomerDetail('${item.accountId}', '${personId}', '${selectedDate}')">${lang === 'zh' ? '查看' : 'View'}</button>` : ''}</li>`).join('')}</ol>`;
}

function fieldSalesEmployeeLane(person, data) {
  const personId = person.id;
  const selectedDate = fieldSalesEmployeeDate(personId);
  const plans = (data.visitPlans || []).filter(item => (item.assignedUserId || item.userId) === personId);
  const dayPlans = plans.filter(item => item.date === selectedDate || fieldSalesMatchesSelectedDate(item, ['plannedAt'], selectedDate));
  const allVisits = (data.visits || []).filter(item => item.userId === personId).sort((a, b) => String(b.completedAt || b.startedAt || b.createdAt || '').localeCompare(String(a.completedAt || a.startedAt || a.createdAt || '')));
  const visits = allVisits.filter(item => fieldSalesMatchesSelectedDate(item, ['startedAt', 'arrivedAt', 'createdAt'], selectedDate)).sort((a, b) => String(a.arrivedAt || a.startedAt || a.createdAt || '').localeCompare(String(b.arrivedAt || b.startedAt || b.createdAt || '')));
  const reports = (data.dailyReports || []).filter(item => item.userId === personId && (item.date === selectedDate || fieldSalesMatchesSelectedDate(item, ['createdAt'], selectedDate)));
  const recordings = (data.attachments || []).filter(item => item.userId === personId && String(item.contentType || '').startsWith('audio/') && fieldSalesMatchesSelectedDate(item, ['createdAt'], selectedDate));
  const dayAccounts = fieldSalesDayCustomers(data, dayPlans, visits);
  const selected = fieldSalesUserFilter === personId;
  const expanded = fieldSalesExpandedEmployeeId === personId;
  const mode = fieldSalesEmployeeViewModes[personId] || 'all';
  const newAccounts = (data.accounts || []).filter(item => item.createdByUserId === personId && fieldSalesMatchesSelectedDate(item, ['createdAt'], selectedDate));
  return `<article class="field-sales-employee-lane ${selected ? 'selected' : ''} ${expanded ? 'expanded' : ''}">
    <header class="field-sales-employee-head">
      <button type="button" class="field-sales-employee-identity" onclick="toggleFieldSalesEmployeeLane('${personId}')" aria-expanded="${expanded}">${userAvatarHtml(person, 'large')}<span><strong>${escapeHtml(person.name || person.email)}</strong><small>${escapeHtml(roleNames[person.role] || person.role || '')}</small></span></button>
      <label class="field-sales-employee-date"><span>${lang === 'zh' ? '查询日期' : 'Search date'}</span><input type="date" value="${escapeHtml(selectedDate)}" onchange="setFieldSalesEmployeeDate('${personId}', this.value)"></label>
      <button type="button" class="field-sales-employee-head-actions" onclick="toggleFieldSalesEmployeeLane('${personId}')" aria-expanded="${expanded}">${fieldSalesStatusPill(lang === 'zh' ? '业务员' : 'Salesperson', 'info')}<span class="field-sales-employee-chevron" aria-hidden="true">${expanded ? '−' : '+'}</span></button>
    </header>
    <button type="button" class="field-sales-employee-toggle" onclick="toggleFieldSalesEmployeeLane('${personId}')" aria-expanded="${expanded}">
      <div class="field-sales-employee-metrics">
        <div><strong>${dayAccounts.length}</strong><span>${lang === 'zh' ? '当天客户' : 'Day customers'}</span></div>
        <div><strong>${dayPlans.length}</strong><span>${lang === 'zh' ? '当天计划' : 'Day plans'}</span></div>
        <div><strong>${visits.length}</strong><span>${lang === 'zh' ? '当天拜访' : 'Day visits'}</span></div>
        <div><strong>${recordings.length}</strong><span>${lang === 'zh' ? '当天录音' : 'Day recordings'}</span></div>
      </div>
      <small class="field-sales-employee-toggle-hint">${expanded ? (lang === 'zh' ? '点击收起并返回全部业务员' : 'Collapse and return to all salespeople') : (lang === 'zh' ? `点击查看 ${selectedDate} 的详情` : `Click to view details for ${selectedDate}`)}</small>
    </button>
    ${expanded ? `<div class="field-sales-employee-detail">
      <nav class="field-sales-employee-tabs"><button class="${mode === 'all' ? 'active' : ''}" onclick="setFieldSalesEmployeeViewMode('${personId}','all')">${lang === 'zh' ? `全部拜访 ${allVisits.length}` : `All visits ${allVisits.length}`}</button><button class="${mode === 'day' ? 'active' : ''}" onclick="setFieldSalesEmployeeViewMode('${personId}','day')">${lang === 'zh' ? `当天拜访 ${visits.length}` : `Day visits ${visits.length}`}</button><button class="${mode === 'new' ? 'active' : ''}" onclick="setFieldSalesEmployeeViewMode('${personId}','new')">${lang === 'zh' ? `当天新增 ${newAccounts.length}` : `New that day ${newAccounts.length}`}</button></nav>
      ${mode === 'all' ? `<section><h4>${lang === 'zh' ? '全部历史拜访（最近优先）' : 'All visit history (newest first)'}</h4>${fieldSalesEmployeeVisitCards(allVisits, personId, selectedDate)}</section>` : ''}
      ${mode === 'day' ? `<section><h4>${lang === 'zh' ? `${selectedDate} 完整工作路线` : `Complete route for ${selectedDate}`}</h4>${fieldSalesEmployeeRouteMap(personId, data, selectedDate)}</section><section><h4>${lang === 'zh' ? '上班 → 逐店拜访 → 下班' : 'Clock in → customer stops → clock out'}</h4>${fieldSalesEmployeeDayJourney(personId, data, selectedDate, visits)}</section><section><h4>${lang === 'zh' ? '当天拜访内容' : 'Visit details that day'}</h4>${fieldSalesEmployeeVisitCards(visits, personId, selectedDate)}</section>` : ''}
      ${mode === 'new' ? `<section><h4>${lang === 'zh' ? `${selectedDate} 新增客户` : `Customers added on ${selectedDate}`}</h4>${fieldSalesEmployeeMiniRows(newAccounts, lang === 'zh' ? '当天没有申请新增客户' : 'No customers added that day', account => `<button class="field-sales-lane-row action customer-entry" onclick="openFieldSalesCustomerDetail('${account.id}', '${personId}', '${selectedDate}')"><span><b>${escapeHtml(account.businessName || '')}</b><small>${escapeHtml(account.address || '')}</small></span><span class="field-sales-customer-open">${lang === 'zh' ? '查看资料 ›' : 'Open profile ›'}</span></button>`)}</section>` : ''}
      <footer><button class="btn" onclick="setFieldSalesUserFilter('${personId}')">${lang === 'zh' ? '查看该业务员全部记录' : 'View all salesperson records'}</button><button class="btn primary" onclick="openFieldSalesPlan('${personId}')">${lang === 'zh' ? '安排拜访' : 'Schedule visits'}</button></footer>
    </div>` : ''}
  </article>`;
}

function fieldSalesEmployeeLanes(people, data) {
  if (!people.length) return `<div class="empty-state">${lang === 'zh' ? '还没有启用业务权限的员工。请先到账号权限中新增业务员。' : 'No field-sales employees are enabled. Add a salesperson in Account Permissions first.'}</div>`;
  const expandedPerson = people.find(person => person.id === fieldSalesExpandedEmployeeId);
  const visiblePeople = expandedPerson ? [expandedPerson] : people;
  return `<div class="field-sales-employee-lanes ${expandedPerson ? 'has-expanded' : ''}">${visiblePeople.map(person => fieldSalesEmployeeLane(person, data)).join('')}</div>`;
}

function setFieldSalesUnassignedFilter(key, value) {
  if (key === 'search') fieldSalesUnassignedSearch = String(value || '');
  if (key === 'city') fieldSalesUnassignedCity = value || 'all';
  if (key === 'type') fieldSalesUnassignedType = value || 'all';
  if (key === 'region') fieldSalesUnassignedRegion = value || 'all';
  fieldSalesUnassignedSelected.clear();
  fieldSalesUnassignedExpanded = false;
  render();
}

function toggleFieldSalesUnassignedCustomer(accountId, checked) {
  if (checked) fieldSalesUnassignedSelected.add(accountId);
  else fieldSalesUnassignedSelected.delete(accountId);
  render();
}

function selectVisibleFieldSalesUnassigned(accountIds, checked) {
  (Array.isArray(accountIds) ? accountIds : []).forEach(accountId => {
    if (checked) fieldSalesUnassignedSelected.add(accountId);
    else fieldSalesUnassignedSelected.delete(accountId);
  });
  render();
}

async function assignSelectedFieldSalesAccounts() {
  const accountIds = [...fieldSalesUnassignedSelected];
  const assignedUserId = fieldSalesUnassignedAssignee || fieldSalesPeople()[0]?.id || '';
  if (!accountIds.length) return alert(lang === 'zh' ? '请先勾选要分配的客户。' : 'Select the customers to assign.');
  if (!assignedUserId) return alert(lang === 'zh' ? '请先选择负责业务员。' : 'Choose a salesperson.');
  const button = document.getElementById('fieldSalesBulkAssign');
  if (button) { button.disabled = true; button.textContent = lang === 'zh' ? '正在分配…' : 'Assigning…'; }
  try {
    const result = await api('/api/field-sales/accounts/bulk-assign', {
      method:'POST',
      body:JSON.stringify({ accountIds, assignedUserId }),
      timeoutMs:20000
    });
    fieldSalesUnassignedSelected.clear();
    await sync({ silent:true });
    render();
    showActionFeedback(lang === 'zh'
      ? `已把 ${Number(result.assignedCount || accountIds.length)} 位客户分配给 ${result.assignedUserName || '所选业务员'}。`
      : `${Number(result.assignedCount || accountIds.length)} customers assigned to ${result.assignedUserName || 'the selected salesperson'}.`, 'success');
  } catch (error) {
    if (button) { button.disabled = false; button.textContent = lang === 'zh' ? '确认分配' : 'Assign selected'; }
    showActionFeedback(`${lang === 'zh' ? '分配失败：' : 'Assignment failed: '}${error.message}`, 'error');
  }
}

function fieldSalesAccountTypeGroup(account) {
  const text = `${account.customerType || ''} ${account.currentProducts || ''}`.toLowerCase();
  return /建筑|architect|commercial|residential|flat glass/.test(text) ? 'architectural' : 'automotive';
}

function fieldSalesAccountMarket(account) {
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

function fieldSalesMarketLabel(market) {
  const labels = lang === 'zh'
    ? { 'los-angeles':'洛杉矶', 'las-vegas':'拉斯维加斯', 'san-francisco':'旧金山', seattle:'西雅图', phoenix:'凤凰城', vancouver:'温哥华', 'mexico-city':'墨西哥／墨西哥城' }
    : { 'los-angeles':'Los Angeles', 'las-vegas':'Las Vegas', 'san-francisco':'San Francisco', seattle:'Seattle', phoenix:'Phoenix', vancouver:'Vancouver', 'mexico-city':'Mexico / Mexico City' };
  return labels[market] || market;
}

function fieldSalesUnassignedAccounts(accounts) {
  if (!accounts.length) return '';
  const unique = values => [...new Set(values.map(value => String(value || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const marketOrder = ['los-angeles', 'las-vegas', 'san-francisco', 'seattle', 'phoenix', 'vancouver','mexico-city'];
  const cities = marketOrder.filter(market => accounts.some(account => fieldSalesAccountMarket(account) === market));
  const cityFilteredAccounts = accounts.filter(account => fieldSalesUnassignedCity === 'all' || fieldSalesAccountMarket(account) === fieldSalesUnassignedCity);
  const typeFilteredAccounts = cityFilteredAccounts.filter(account =>
    (fieldSalesUnassignedCity === 'all' || fieldSalesAccountMarket(account) === fieldSalesUnassignedCity)
      && (fieldSalesUnassignedType === 'all' || fieldSalesAccountTypeGroup(account) === fieldSalesUnassignedType));
  const regions = unique(typeFilteredAccounts.map(item => item.visitRegion || item.visitBatch));
  if (fieldSalesUnassignedRegion !== 'all' && !regions.includes(fieldSalesUnassignedRegion)) fieldSalesUnassignedRegion = 'all';
  const needle = fieldSalesUnassignedSearch.trim().toLowerCase();
  const filtered = accounts.filter(account => {
    const haystack = [account.businessName, account.address, account.phone, account.contactName, account.city, account.visitRegion, account.visitBatch].join(' ').toLowerCase();
    return (!needle || haystack.includes(needle))
      && (fieldSalesUnassignedCity === 'all' || fieldSalesAccountMarket(account) === fieldSalesUnassignedCity)
      && (fieldSalesUnassignedType === 'all' || fieldSalesAccountTypeGroup(account) === fieldSalesUnassignedType)
      && (fieldSalesUnassignedRegion === 'all' || (account.visitRegion || account.visitBatch) === fieldSalesUnassignedRegion);
  });
  const visible = fieldSalesUnassignedExpanded ? filtered : filtered.slice(0, 12);
  const people = fieldSalesPeople();
  if (!people.some(item => item.id === fieldSalesUnassignedAssignee)) fieldSalesUnassignedAssignee = people[0]?.id || '';
  const selectedVisibleCount = visible.filter(account => fieldSalesUnassignedSelected.has(account.id)).length;
  const jsString = value => escapeHtml(JSON.stringify(String(value || '')).replace(/'/g, '\\u0027'));
  const choiceButtons = (values, selected, key, allLabel) => `<button type="button" class="${selected === 'all' ? 'active' : ''}" onclick="setFieldSalesUnassignedFilter('${key}','all')"><b>${allLabel}</b><small>${key === 'city' ? accounts.length : key === 'region' ? typeFilteredAccounts.length : accounts.length} ${lang === 'zh' ? '位客户' : 'customers'}</small></button>${values.map(value => {
    const countSource = key === 'region' ? typeFilteredAccounts : accounts;
    const count = countSource.filter(account => key === 'city' ? fieldSalesAccountMarket(account) === value : (account.visitRegion || account.visitBatch) === value).length;
    const label = key === 'city' ? fieldSalesMarketLabel(value) : value;
    return `<button type="button" class="${selected === value ? 'active' : ''}" onclick='setFieldSalesUnassignedFilter("${key}",${jsString(value)})'><b>${escapeHtml(label)}</b><small>${count} ${lang === 'zh' ? '位客户' : 'customers'}</small></button>`;
  }).join('')}`;
  return `<section class="field-sales-unassigned"><header><div><strong>${lang === 'zh' ? `待分配客户（${accounts.length}）` : `Unassigned customers (${accounts.length})`}</strong><small>${lang === 'zh' ? '按城市、客户类型和拜访区域逐步选择，再勾选客户一次分配。' : 'Choose a city, customer type, and visit region, then check customers and assign them together.'}</small></div></header>
    <div class="field-sales-unassigned-step"><h4><i>1</i><span>${lang === 'zh' ? '选择城市' : 'Choose city'}</span></h4><div class="field-sales-unassigned-choices">${choiceButtons(cities, fieldSalesUnassignedCity, 'city', lang === 'zh' ? '全部城市' : 'All cities')}</div></div>
    <div class="field-sales-unassigned-step"><h4><i>2</i><span>${lang === 'zh' ? '选择客户类型' : 'Choose customer type'}</span></h4><div class="field-sales-unassigned-choices"><button type="button" class="${fieldSalesUnassignedType === 'all' ? 'active' : ''}" onclick="setFieldSalesUnassignedFilter('type','all')"><b>${lang === 'zh' ? '全部类型' : 'All types'}</b><small>${cityFilteredAccounts.length} ${lang === 'zh' ? '位客户' : 'customers'}</small></button><button type="button" class="${fieldSalesUnassignedType === 'automotive' ? 'active' : ''}" onclick="setFieldSalesUnassignedFilter('type','automotive')"><b>${lang === 'zh' ? '汽车膜' : 'Automotive film'}</b><small>${cityFilteredAccounts.filter(account => fieldSalesAccountTypeGroup(account) === 'automotive').length} ${lang === 'zh' ? '位客户' : 'customers'}</small></button><button type="button" class="${fieldSalesUnassignedType === 'architectural' ? 'active' : ''}" onclick="setFieldSalesUnassignedFilter('type','architectural')"><b>${lang === 'zh' ? '建筑膜' : 'Architectural film'}</b><small>${cityFilteredAccounts.filter(account => fieldSalesAccountTypeGroup(account) === 'architectural').length} ${lang === 'zh' ? '位客户' : 'customers'}</small></button></div></div>
    <div class="field-sales-unassigned-step"><h4><i>3</i><span>${lang === 'zh' ? '选择拜访区域' : 'Choose visit region'}</span></h4><div class="field-sales-unassigned-choices">${choiceButtons(regions, fieldSalesUnassignedRegion, 'region', lang === 'zh' ? '全部区域' : 'All regions')}</div></div>
    <div class="field-sales-unassigned-toolbar"><input type="search" value="${escapeHtml(fieldSalesUnassignedSearch)}" placeholder="${lang === 'zh' ? '搜索客户、地址或联系人' : 'Search customer, address, or contact'}" onchange="setFieldSalesUnassignedFilter('search',this.value)"><p>${lang === 'zh' ? `找到 ${filtered.length} 位，已勾选 ${fieldSalesUnassignedSelected.size} 位` : `${filtered.length} found; ${fieldSalesUnassignedSelected.size} selected`}</p><label><input type="checkbox" ${visible.length && selectedVisibleCount === visible.length ? 'checked' : ''} onchange='selectVisibleFieldSalesUnassigned(${JSON.stringify(visible.map(item => item.id))},this.checked)'> ${lang === 'zh' ? '全选当前显示' : 'Select visible'}</label></div>
    <div class="field-sales-unassigned-list">${visible.map(account => `<label class="field-sales-unassigned-customer ${fieldSalesUnassignedSelected.has(account.id) ? 'selected' : ''}"><input type="checkbox" ${fieldSalesUnassignedSelected.has(account.id) ? 'checked' : ''} onchange="toggleFieldSalesUnassignedCustomer('${account.id}',this.checked)"><span><b>${escapeHtml(account.businessName || '')}</b><small>${escapeHtml([account.city, account.customerType, account.visitRegion || account.visitBatch].filter(Boolean).join(' · '))}</small><small>${escapeHtml(account.address || '')}</small></span><span class="field-sales-unassigned-view" onclick="event.preventDefault();event.stopPropagation();openFieldSalesAccount('${account.id}')">${lang === 'zh' ? '查看' : 'View'}</span></label>`).join('') || `<p class="field-sales-lane-empty">${lang === 'zh' ? '没有符合条件的客户。' : 'No matching customers.'}</p>`}</div>
    <div class="field-sales-unassigned-assign"><label><span>${lang === 'zh' ? '分配给业务员' : 'Assign to salesperson'}</span><select onchange="fieldSalesUnassignedAssignee=this.value">${people.map(person => `<option value="${escapeHtml(person.id)}" ${person.id === fieldSalesUnassignedAssignee ? 'selected' : ''}>${escapeHtml(person.name || person.email)}</option>`).join('')}</select></label><button id="fieldSalesBulkAssign" type="button" class="btn primary" ${!fieldSalesUnassignedSelected.size || !people.length ? 'disabled' : ''} onclick="assignSelectedFieldSalesAccounts()">${lang === 'zh' ? `确认分配${fieldSalesUnassignedSelected.size ? `（${fieldSalesUnassignedSelected.size}）` : ''}` : `Assign selected${fieldSalesUnassignedSelected.size ? ` (${fieldSalesUnassignedSelected.size})` : ''}`}</button></div>
    ${filtered.length > 12 ? `<footer><button type="button" class="btn" onclick="fieldSalesUnassignedExpanded=!fieldSalesUnassignedExpanded;render()">${fieldSalesUnassignedExpanded ? (lang === 'zh' ? '只显示前 12 位' : 'Show first 12') : (lang === 'zh' ? `查看全部 ${filtered.length} 位` : `View all ${filtered.length}`)}</button></footer>` : ''}
  </section>`;
}

let fieldSalesKeyType = 'all';
function fieldSalesKeyPanel(accounts) {
  const keyAccounts = accounts.filter(account => account.keyAccount === true);
  const rows = keyAccounts.filter(account => fieldSalesKeyType === 'all' || fieldSalesAccountTypeGroup(account) === fieldSalesKeyType);
  const types = lang === 'zh' ? {all:'全部类型', architectural:'建筑膜', automotive:'汽车膜'} : {all:'All types', architectural:'Architectural', automotive:'Automotive'};
  const picker = `<select aria-label="${lang === 'zh' ? '重点客户类型' : 'Key account type'}" onchange="fieldSalesKeyType=this.value; render()">
    ${Object.entries(types).map(([key, name]) => `<option value="${key}" ${fieldSalesKeyType === key ? 'selected' : ''}>${name}</option>`).join('')}
  </select>`;
  return panel(`★ ${lang === 'zh' ? '重点客户' : 'Key accounts'} (${rows.length}/${keyAccounts.length})`, picker, fieldSalesAccountTable(rows));
}

function fieldSalesManagementView() {
  const data = state.fieldSales || {};
  if (!data.enabled || !data.canManage) return `<div class="empty-state">${lang === 'zh' ? '当前账号没有业务员管理权限。' : 'This account cannot manage field sales.'}</div>`;
  const accounts = fieldSalesFiltered(data.accounts || [], 'assignedUserId');
  const visits = fieldSalesFiltered(data.visits || [], 'userId');
  const reports = fieldSalesFiltered(data.dailyReports || [], 'userId');
  const trials = fieldSalesFiltered(data.trialRolls || [], 'userId');
  const checkInAttempts = fieldSalesFiltered(data.checkInAttempts || [], 'userId');
  const plans = fieldSalesUserFilter === 'all'
    ? (data.visitPlans || [])
    : (data.visitPlans || []).filter(item => (item.assignedUserId || item.userId) === fieldSalesUserFilter);
  const trips = fieldSalesFiltered(data.trips || [], 'userId');
  const clockRecords = fieldSalesFiltered(state.clockRecords || [], 'userId');
  const day = today();
  const overdue = accounts.filter(item => item.nextVisitAt && new Date(item.nextVisitAt).getTime() < Date.now() && !['成交','暂停','无效'].includes(item.stage)).length;
  const todayVisits = visits.filter(item => {
    const startedAt = new Date(item.startedAt || '');
    return !Number.isNaN(startedAt.getTime()) && fieldSalesRouteDateKey(startedAt) === day;
  }).length;
  const locationIssues = visits.filter(item => item.checkIn && item.checkIn.locationMatched === false).length + checkInAttempts.length;
  const activeVisits = visits.filter(item => item.status === '进行中').length;
  const people = fieldSalesPeople(data);
  const unassignedAccounts = (data.accounts || []).filter(item => !item.assignedUserId);
  return `<div class="field-sales-management">
    <section class="field-sales-hero"><div><span>QUaD FIELD SALES</span><h2>${lang === 'zh' ? '业务员管理中心' : 'Field Sales Management Center'}</h2><p>${lang === 'zh' ? '每位业务员独立一栏，统一管理行动轨迹、名下客户、拜访计划、沟通总结、AI 建议和录音回放。' : 'One lane per salesperson for routes, assigned customers, visit plans, conversations, AI insights, and recordings.'}</p></div><div class="field-sales-hero-actions"><button class="btn" onclick="openFieldSalesPlan()">${lang === 'zh' ? '+ 安排拜访' : '+ Schedule visits'}</button><button class="btn primary" onclick="openFieldSalesAccount()">${lang === 'zh' ? '+ 新增 / 分配客户' : '+ Add / Assign customer'}</button></div></section>
    ${fieldSalesKeyPanel(data.accounts || [])}
    ${fieldSalesUnassignedAccounts(unassignedAccounts)}
    ${fieldSalesRosterManager()}
    <section class="field-sales-employee-board"><header><div><h3>${lang === 'zh' ? '业务员拜访总览' : 'Salesperson visit overview'}</h3><p>${lang === 'zh' ? '打开业务员后默认显示全部历史拜访；可切换当天拜访、当天新增，并查看从上班到下班的完整路线。' : 'Open a salesperson to see all visits by default, switch to day visits or newly added customers, and review the complete clock-in-to-clock-out route.'}</p></div></header>${fieldSalesEmployeeLanes(people, data)}</section>
    ${fieldSalesExpandedEmployeeId ? '' : `<div class="field-sales-toolbar"><label>${lang === 'zh' ? '查看业务员' : 'Salesperson'}<select onchange="setFieldSalesUserFilter(this.value)"><option value="all">${lang === 'zh' ? '全部业务员' : 'All salespeople'}</option>${people.map(item => `<option value="${escapeHtml(item.id)}" ${fieldSalesUserFilter === item.id ? 'selected' : ''}>${escapeHtml(item.name || item.email)}</option>`).join('')}</select></label><small>${lang === 'zh' ? '手机端数据会自动同步到这里' : 'Mobile activity syncs here automatically'}</small></div>
    <div class="grid stats field-sales-stats"><div class="stat"><span>${lang === 'zh' ? '负责客户' : 'Accounts'}</span><strong>${accounts.length}</strong></div><div class="stat"><span>${lang === 'zh' ? '今日拜访' : 'Visits today'}</span><strong>${todayVisits}</strong></div><div class="stat"><span>${lang === 'zh' ? '逾期回访' : 'Overdue'}</span><strong class="${overdue ? 'field-sales-danger' : ''}">${overdue}</strong></div><div class="stat"><span>${lang === 'zh' ? '进行中' : 'In progress'}</span><strong>${activeVisits}</strong></div><div class="stat"><span>${lang === 'zh' ? '位置差异' : 'Location differences'}</span><strong>${locationIssues}</strong></div></div>
    ${panel(lang === 'zh' ? '客户分配与回访计划' : 'Assignments and follow-up plan', `<button class="btn primary" onclick="openFieldSalesAccount()">${lang === 'zh' ? '新增客户' : 'New account'}</button>`, fieldSalesAccountTable(accounts))}
    ${panel(lang === 'zh' ? '上下班打卡记录' : 'Clock-in and clock-out records', '', desktopClockTable(clockRecords))}
    ${panel(lang === 'zh' ? '每日拜访安排' : 'Daily visit schedule', '', fieldSalesPlanTable(plans))}
    ${panel(lang === 'zh' ? '出发、到店与行程状态' : 'Departure, arrival, and trip status', '', fieldSalesTripTable(trips))}
    ${panel(lang === 'zh' ? '定位拜访审核' : 'Verified visit review', '', fieldSalesVisitCards(visits))}
    ${panel(lang === 'zh' ? '历史位置差异记录' : 'Historical location differences', '', fieldSalesLocationIssueCards(checkInAttempts))}
    ${panel(lang === 'zh' ? '业务员工作日报与 AI 分析' : 'Daily reports and AI analysis', '', fieldSalesReportCards(reports))}
    ${panel(lang === 'zh' ? '试用膜与批发转化跟进' : 'Trial rolls and wholesale conversion', '', fieldSalesTrialTable(trials))}`}
  </div>`;
}

function fieldSalesPlanCustomerOptions(personId = '') {
  const accounts = state.fieldSales?.accounts || [];
  const filtered = personId ? accounts.filter(item => item.assignedUserId === personId) : accounts;
  return filtered.map(account => `<option value="${escapeHtml(account.id)}">${escapeHtml(account.businessName || '')} · ${escapeHtml(account.address || '')}</option>`).join('');
}

function updateFieldSalesPlanCustomerOptions() {
  const select = document.getElementById('fieldSalesPlanAccounts');
  if (select) select.innerHTML = fieldSalesPlanCustomerOptions(value('fieldSalesPlanUser'));
}

function openFieldSalesPlan(personId = '') {
  const people = fieldSalesPeople();
  const selectedPersonId = personId || people[0]?.id || '';
  const tomorrow = new Date(Date.now() + 86400000);
  tomorrow.setHours(9, 30, 0, 0);
  openModal(lang === 'zh' ? '安排客户拜访' : 'Schedule customer visits', `<div class="ai-boss-form">
    <label><span>${lang === 'zh' ? '负责业务员' : 'Salesperson'}</span><select id="fieldSalesPlanUser" onchange="updateFieldSalesPlanCustomerOptions()">${people.map(person => `<option value="${escapeHtml(person.id)}" ${person.id === selectedPersonId ? 'selected' : ''}>${escapeHtml(person.name || person.email)}</option>`).join('')}</select></label>
    <label><span>${lang === 'zh' ? '开始时间' : 'Start time'}</span><input id="fieldSalesPlanAt" type="datetime-local" value="${fieldSalesDateTimeInput(tomorrow.toISOString())}"></label>
    <label><span>${lang === 'zh' ? '每家预计停留（分钟）' : 'Minutes per visit'}</span><input id="fieldSalesPlanStay" type="number" min="15" max="240" value="45"></label>
    <label class="wide"><span>${lang === 'zh' ? '选择客户（可多选）' : 'Choose customers (multiple allowed)'}</span><select id="fieldSalesPlanAccounts" multiple size="8">${fieldSalesPlanCustomerOptions(selectedPersonId)}</select><small>${lang === 'zh' ? '按住 Command 可选择多个客户。客户必须先分配给该业务员。' : 'Hold Command to select multiple customers. Customers must first be assigned to this salesperson.'}</small></label>
    <label class="wide"><span>${lang === 'zh' ? '计划备注' : 'Plan notes'}</span><textarea id="fieldSalesPlanNote"></textarea></label>
  </div>`, saveFieldSalesPlan);
}

async function saveFieldSalesPlan() {
  const accountSelect = document.getElementById('fieldSalesPlanAccounts');
  const accountIds = [...(accountSelect?.selectedOptions || [])].map(option => option.value);
  const plannedAtValue = value('fieldSalesPlanAt');
  if (!accountIds.length) return alert(lang === 'zh' ? '请至少选择一位客户。' : 'Select at least one customer.');
  if (!plannedAtValue) return alert(lang === 'zh' ? '请选择开始时间。' : 'Choose a start time.');
  const plannedAt = new Date(plannedAtValue);
  try {
    await api('/api/field-sales/visit-plans', { method:'POST', body:JSON.stringify({
      accountIds,
      date: plannedAtValue.slice(0, 10),
      startMinutes: plannedAt.getHours() * 60 + plannedAt.getMinutes(),
      stayMinutes: Number(value('fieldSalesPlanStay') || 45),
      note: value('fieldSalesPlanNote')
    }) });
    closeModal();
    await sync();
  } catch (error) { alert(error.message); }
}

function openFieldSalesAccount(accountId = '') {
  const account = (state.fieldSales?.accounts || []).find(item => item.id === accountId) || {};
  openModal(accountId ? (lang === 'zh' ? '管理业务客户' : 'Manage field-sales account') : (lang === 'zh' ? '新增并分配业务客户' : 'Add and assign account'), `<div class="ai-boss-form">
    <label><span>${lang === 'zh' ? '客户门店名称' : 'Business name'}</span><input id="fieldSalesBusinessName" value="${escapeHtml(account.businessName || '')}"></label>
    <label><span>${lang === 'zh' ? '所属分店' : 'Branch'}</span><select id="fieldSalesBranchId">${branchOptions().map(([id,label]) => `<option value="${escapeHtml(id)}" ${id === String(account.branchId || defaultBranchId()) ? 'selected' : ''}>${escapeHtml(label)}</option>`).join('')}</select></label>
    <label><span>${lang === 'zh' ? '负责人' : 'Assigned salesperson'}</span><select id="fieldSalesAssigned">${fieldSalesPeopleOptions(account.assignedUserId || '')}</select></label>
    <label class="wide"><span>${lang === 'zh' ? '门店地址' : 'Store address'}</span><input id="fieldSalesAddress" value="${escapeHtml(account.address || '')}"></label>
    <label><span>${lang === 'zh' ? '联系人' : 'Contact name'}</span><input id="fieldSalesContact" value="${escapeHtml(account.contactName || '')}"></label>
    <label><span>${lang === 'zh' ? '电话' : 'Phone'}</span><input id="fieldSalesPhone" value="${escapeHtml(account.phone || '')}"></label>
    <label><span>Email</span><input id="fieldSalesEmail" value="${escapeHtml(account.email || '')}"></label>
    <label><span>${lang === 'zh' ? '公司网站' : 'Website'}</span><input id="fieldSalesWebsite" value="${escapeHtml(account.website || '')}"></label>
    <label><span>${lang === 'zh' ? '客户类型' : 'Customer type'}</span><select id="fieldSalesCustomerType">
      ${[...new Set(['', '建筑膜客户', '汽车膜客户', account.customerType || ''])].map(type => `<option value="${escapeHtml(type)}" ${type === (account.customerType || '') ? 'selected' : ''}>${escapeHtml(lang === 'zh' ? type || '未分类' : ({'':'Unclassified','建筑膜客户':'Architectural film','汽车膜客户':'Automotive film'}[type] || type))}</option>`).join('')}
    </select></label>
    <label><span>${lang === 'zh' ? '客户分级' : 'Account tier'}</span><select id="fieldSalesTier">
      <option value="standard">${lang === 'zh' ? '普通客户' : 'Standard'}</option>
      <option value="key" ${account.keyAccount ? 'selected' : ''}>${lang === 'zh' ? '重点客户' : 'Key account'}</option>
    </select></label>
    <label class="wide"><span>${lang === 'zh' ? '下一步跟进' : 'Next action'}</span><textarea id="fieldSalesNextAction" maxlength="3000">${escapeHtml(account.nextAction || '')}</textarea></label>
    <label><span>${lang === 'zh' ? '客户阶段' : 'Stage'}</span><select id="fieldSalesStage">${['待拜访','拜访中','持续跟进','试用中','报价中','成交','暂停','无效'].map(value => `<option ${value === (account.stage || '待拜访') ? 'selected' : ''}>${value}</option>`).join('')}</select></label>
    <label><span>${lang === 'zh' ? '回访周期（天）' : 'Cadence (days)'}</span><input id="fieldSalesCadence" type="number" min="1" max="365" value="${Number(account.cadenceDays || 7)}"></label>
    <label><span>${lang === 'zh' ? '下次回访时间' : 'Next visit'}</span><input id="fieldSalesNextVisit" type="datetime-local" value="${fieldSalesDateTimeInput(account.nextVisitAt)}"></label>
    <label class="wide"><span>${lang === 'zh' ? '客户备注' : 'Notes'}</span><textarea id="fieldSalesNote">${escapeHtml(account.note || '')}</textarea></label>
  </div>`, () => saveFieldSalesAccount(accountId));
  const deleteButton = document.getElementById('modalDelete');
  if (accountId && deleteButton && user?.role === 'owner') {
    deleteButton.hidden = false;
    deleteButton.textContent = lang === 'zh' ? '删除客户' : 'Delete customer';
    deleteButton.onclick = () => deleteFieldSalesAccount(accountId);
  }
}

async function deleteFieldSalesAccount(accountId) {
  const account = (state.fieldSales?.accounts || []).find(item => item.id === accountId);
  if (!account || user?.role !== 'owner') return;
  const confirmed = confirm(lang === 'zh'
    ? `确定删除业务客户“${account.businessName || '未命名客户'}”吗？\n\n客户将从业务员管理中心移除，未完成的计划和行程会取消；历史拜访、录音和操作记录会保留。`
    : `Delete “${account.businessName || 'Unnamed customer'}”?\n\nThe customer will be removed from Field Sales Management Center and unfinished plans or trips will be cancelled. Historical visits, recordings, and audit records will be retained.`);
  if (!confirmed) return;
  const deleteButton = document.getElementById('modalDelete');
  if (deleteButton) {
    deleteButton.disabled = true;
    deleteButton.textContent = lang === 'zh' ? '正在删除…' : 'Deleting…';
  }
  try {
    await api(`/api/field-sales/accounts/${encodeURIComponent(accountId)}`, { method:'DELETE' });
    closeModal();
    await sync();
  } catch (error) {
    if (deleteButton) {
      deleteButton.disabled = false;
      deleteButton.textContent = lang === 'zh' ? '删除客户' : 'Delete customer';
    }
    alert(error.message);
  }
}

async function saveFieldSalesAccount(accountId = '') {
  // runModalSave already locks the button before invoking this callback.
  const value = id => String(document.getElementById(id)?.value || '').trim();
  const nextVisitValue = document.getElementById('fieldSalesNextVisit')?.value || '';
  const body = {
    businessName: value('fieldSalesBusinessName'), address: value('fieldSalesAddress'),
    customerType: value('fieldSalesCustomerType'), keyAccount: value('fieldSalesTier') === 'key',
    nextAction: value('fieldSalesNextAction'),
    ...(!accountId && { source: '业务员管理中心' }),
    branchId: value('fieldSalesBranchId'),
    contactName: value('fieldSalesContact'), phone: value('fieldSalesPhone'), email: value('fieldSalesEmail'), website: value('fieldSalesWebsite'),
    assignedUserId: value('fieldSalesAssigned'), stage: value('fieldSalesStage'),
    cadenceDays: Number(value('fieldSalesCadence') || 7), note: value('fieldSalesNote'),
    nextVisitAt: nextVisitValue ? new Date(nextVisitValue).toISOString() : ''
  };
  if (!body.businessName || !body.address) return alert(lang === 'zh' ? '请填写客户门店名称和地址。' : 'Business name and address are required.');
  await api(accountId ? `/api/field-sales/accounts/${encodeURIComponent(accountId)}` : '/api/field-sales/accounts', {
    method: accountId ? 'PUT' : 'POST', body: JSON.stringify(body), timeoutMs: 30000
  });
  closeModal();
  await sync({ silent:true });
  setPage('fieldSales');
  showActionFeedback(lang === 'zh'
    ? `${accountId ? '客户资料修改' : '新客户创建'}成功，数据已经写入系统。`
    : `${accountId ? 'Customer changes' : 'New customer'} saved successfully.`, 'success');
  return { saved:true, feedbackShown:true };
}

async function analyzeFieldSalesVisit(id) {
  try { await api(`/api/field-sales/visits/${id}/analyze`, { method:'POST', body:'{}' }); await sync(); } catch (error) { alert(error.message); }
}

async function analyzeFieldSalesReport(id) {
  try { await api(`/api/field-sales/daily-reports/${id}/analyze`, { method:'POST', body:'{}' }); await sync(); } catch (error) { alert(error.message); }
}

function desktopClockView() {
  const records = state.clockRecords || [];
  return `<div class="desktop-staff-grid"><section class="panel staff-action-panel"><div class="panel-head"><h3>${lang === 'zh' ? '电脑定位打卡' : 'Computer Location Clock'}</h3></div><label class="desktop-consent"><input id="desktopClockConsent" type="checkbox" /> <span>${lang === 'zh' ? '我同意本次打卡使用电脑定位' : 'I agree to use this computer location for this clock record'}</span></label><p class="note">${lang === 'zh' ? '系统只在点击打卡时获取一次定位，用于核对是否在公司附近，不会持续跟踪。浏览器可能会询问定位权限。' : 'Location is requested only when you clock in or out. It is not continuously tracked.'}</p><div class="desktop-clock-actions"><button class="btn primary" onclick="desktopClock('in')">${lang === 'zh' ? '上班打卡' : 'Clock In'}</button><button class="btn" onclick="desktopClock('out')">${lang === 'zh' ? '下班打卡' : 'Clock Out'}</button></div></section><section class="panel"><div class="panel-head"><h3>${lang === 'zh' ? '最近打卡记录' : 'Recent Clock Records'}</h3></div>${desktopClockTable(records)}</section></div>${attendanceCenterView()}`;
}

const attendanceHours = value => {
  const hours = Number(value || 0);
  return Number.isFinite(hours) ? hours.toFixed(2).replace(/\.00$/, '') : '0';
};

function attendanceCenterView() {
  const title = lang === 'zh' ? '员工月度考勤汇总' : 'Monthly Attendance Summary';
  if (!attendanceReport || attendanceReport.month !== attendanceMonth) return `<section class="panel attendance-center"><div class="panel-head"><h3>${title}</h3></div><div class="empty-state">${lang === 'zh' ? '正在计算考勤、请假、调休和异常记录…' : 'Calculating attendance, leave, rest days, and exceptions…'}</div></section>`;
  const employees = attendanceReport.employees || [];
  if (!employees.some(row => row.employee.id === attendanceSelectedUserId)) attendanceSelectedUserId = employees[0]?.employee?.id || '';
  const selected = employees.find(row => row.employee.id === attendanceSelectedUserId);
  return `<section class="panel attendance-center">${attendanceToolbar()}<div class="attendance-policy">${lang === 'zh' ? '统计口径：当天有上班卡即计 1 个出勤日；工时只累计完整、有效的上下班配对；缺卡、重复卡和范围外打卡单独标记，不虚构工时。' : 'Policy: a clock-in counts as one attendance day; hours only include valid in/out pairs. Missing, duplicate, and out-of-range punches are reported separately.'}</div>${employees.length ? `${attendanceSummaryTable(employees)}${attendanceEmployeeDetail(selected)}` : `<div class="empty-state">${lang === 'zh' ? '这个月暂无员工考勤数据' : 'No attendance data for this month'}</div>`}</section>`;
}

function attendanceToolbar() {
  return `<div class="panel-head attendance-head"><div><h3>${lang === 'zh' ? '员工月度考勤汇总' : 'Monthly Attendance Summary'}</h3><p class="note">${lang === 'zh' ? '点击员工可查看每天的打卡、排班、调休、请假和异常地点。' : 'Select an employee for daily clock, schedule, leave, and location details.'}</p></div><div class="attendance-month-tools"><button class="btn" onclick="shiftAttendanceMonth(-1)">‹</button><input type="month" value="${escapeHtml(attendanceMonth)}" onchange="setAttendanceMonth(this.value)"><button class="btn" onclick="shiftAttendanceMonth(1)">›</button><button class="btn" onclick="loadAttendanceReport(true)">${lang === 'zh' ? '刷新统计' : 'Refresh'}</button></div></div>`;
}

function attendanceSummaryTable(employees) {
  return `<div class="table-wrap attendance-summary-table"><table><thead><tr><th>${lang === 'zh' ? '员工' : 'Employee'}</th><th>${lang === 'zh' ? '出勤天数' : 'Days worked'}</th><th>${lang === 'zh' ? '总工时' : 'Hours'}</th><th>${lang === 'zh' ? '批准请假' : 'Approved leave'}</th><th>${lang === 'zh' ? '调休/补班' : 'Rest / Makeup'}</th><th>${lang === 'zh' ? '缺卡天数' : 'Incomplete days'}</th><th>${lang === 'zh' ? '异常地点' : 'Location issues'}</th></tr></thead><tbody>${employees.map(row => { const s = row.summary || {}; return `<tr class="attendance-person-row ${row.employee.id === attendanceSelectedUserId ? 'selected' : ''}" onclick="selectAttendanceEmployee('${escapeHtml(row.employee.id)}')"><td><strong>${escapeHtml(row.employee.name || row.employee.email || '')}</strong><br><small>${escapeHtml(row.employee.role || '')}</small></td><td>${Number(s.attendanceDays || 0)}</td><td><strong>${attendanceHours(s.workedHours)} h</strong></td><td>${Number(s.approvedLeaveDays || 0)} ${lang === 'zh' ? '天' : 'd'} / ${attendanceHours(s.approvedLeaveHours)} h</td><td>${Number(s.adjustedRestDays || 0)} / ${Number(s.makeupDays || 0)}</td><td class="${s.incompleteClockDays ? 'attendance-danger' : ''}">${Number(s.incompleteClockDays || 0)}</td><td class="${s.abnormalLocationDays ? 'attendance-danger' : ''}">${Number(s.abnormalLocationDays || 0)}</td></tr>`; }).join('')}</tbody></table></div>`;
}

function attendanceScheduleText(rows) {
  const labels = { work:lang === 'zh' ? '正常上班' : 'Work', makeup:lang === 'zh' ? '补班' : 'Makeup', off:lang === 'zh' ? '休息' : 'Off', adjustedRest:lang === 'zh' ? '调休' : 'Adjusted rest' };
  return (rows || []).map(row => `${labels[row.type] || escapeHtml(row.type || '—')}${row.startTime || row.endTime ? ` ${escapeHtml(row.startTime || '')}-${escapeHtml(row.endTime || '')}` : ''}`).join('<br>') || '—';
}

function attendanceLeaveText(rows) {
  if (!(rows || []).length) return '—';
  return rows.map(row => `<div class="attendance-leave"><strong>${escapeHtml(row.leaveType || '')}</strong> · ${attendanceHours(row.allocatedHours)}h · ${escapeHtml(row.status || '')}<br><small>${escapeHtml([row.startDate, row.startTime, '-', row.endDate, row.endTime].filter(Boolean).join(' '))}${row.reason ? ` · ${escapeHtml(row.reason)}` : ''}</small></div>`).join('');
}

function attendanceClockText(day) {
  if (!(day.clockRecords || []).length) return '—';
  return day.clockRecords.map(row => `<div><strong>${row.type === 'in' ? (lang === 'zh' ? '上班' : 'In') : (lang === 'zh' ? '下班' : 'Out')}</strong> ${escapeHtml(formatAppDateTime(row.at).slice(11))}${row.address ? `<br><small>${row.mapUrl ? `<a href="${escapeHtml(row.mapUrl)}" target="_blank" rel="noopener">${escapeHtml(row.address)}</a>` : escapeHtml(row.address)}</small>` : ''}</div>`).join('');
}

function attendanceEmployeeDetail(row) {
  const s = row.summary || {};
  const days = row.days || [];
  const monthLabel = lang === 'zh' ? `${attendanceMonth.slice(0, 4)}年${Number(attendanceMonth.slice(5))}月` : attendanceMonth;
  return `<div class="attendance-detail"><div class="attendance-detail-title"><div><h3>${escapeHtml(row.employee.name || row.employee.email || '')} · ${monthLabel}</h3><p>${lang === 'zh' ? `出勤 ${s.attendanceDays || 0} 天，完整配对工时 ${attendanceHours(s.workedHours)} 小时` : `${s.attendanceDays || 0} days, ${attendanceHours(s.workedHours)} paired hours`}</p></div><div class="attendance-kpis"><span>${lang === 'zh' ? '请假' : 'Leave'} <strong>${attendanceHours(s.approvedLeaveHours)}h</strong></span><span>${lang === 'zh' ? '调休' : 'Rest'} <strong>${s.adjustedRestDays || 0}</strong></span><span>${lang === 'zh' ? '异常' : 'Issues'} <strong>${Number(s.incompleteClockDays || 0) + Number(s.abnormalLocationDays || 0)}</strong></span></div></div>${days.length ? `<div class="table-wrap"><table><thead><tr><th>${lang === 'zh' ? '日期' : 'Date'}</th><th>${lang === 'zh' ? '排班/调休' : 'Schedule'}</th><th>${lang === 'zh' ? '打卡和地点' : 'Clocks & location'}</th><th>${lang === 'zh' ? '有效工时' : 'Valid hours'}</th><th>${lang === 'zh' ? '请假时间和理由' : 'Leave & reason'}</th><th>${lang === 'zh' ? '异常报告' : 'Exception report'}</th></tr></thead><tbody>${days.map(day => `<tr class="${day.anomalies?.length ? 'attendance-anomaly-row' : ''}"><td><strong>${escapeHtml(day.date)}</strong></td><td>${attendanceScheduleText(day.schedules)}</td><td>${attendanceClockText(day)}</td><td>${attendanceHours(day.workedHours)} h${(day.pairs || []).length > 1 ? `<br><small>${day.pairs.length} ${lang === 'zh' ? '段工时' : 'segments'}</small>` : ''}</td><td>${attendanceLeaveText(day.leaveRequests)}</td><td>${day.anomalies?.length ? day.anomalies.map(text => `<span class="attendance-alert">${escapeHtml(text)}</span>`).join('') : `<span class="attendance-ok">${lang === 'zh' ? '正常' : 'OK'}</span>`}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty-state">${lang === 'zh' ? '该员工本月暂无打卡、排班或请假记录' : 'No records for this employee'}</div>`}</div>`;
}

async function loadAttendanceReport(force = false) {
  if (current !== 'clock') return;
  const key = `${attendanceMonth}:${lastDataRevision}`;
  if (!force && attendanceReportKey === key && attendanceReport?.month === attendanceMonth) return;
  try {
    const requestedMonth = attendanceMonth;
    const report = await api(`/api/attendance-report?month=${encodeURIComponent(requestedMonth)}`);
    if (current !== 'clock' || requestedMonth !== attendanceMonth) return;
    attendanceReport = report;
    attendanceReportKey = `${requestedMonth}:${lastDataRevision}`;
    if (!attendanceSelectedUserId || !(report.employees || []).some(row => row.employee.id === attendanceSelectedUserId)) attendanceSelectedUserId = report.employees?.[0]?.employee?.id || '';
    render();
  } catch (error) { console.error('Unable to load attendance report', error); }
}

function setAttendanceMonth(month) {
  if (!/^\d{4}-\d{2}$/.test(String(month || ''))) return;
  attendanceMonth = month;
  attendanceReportKey = '';
  attendanceSelectedUserId = '';
  render();
}

function shiftAttendanceMonth(delta) {
  const date = new Date(`${attendanceMonth}-01T12:00:00`);
  date.setMonth(date.getMonth() + Number(delta || 0));
  setAttendanceMonth(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`);
}

function selectAttendanceEmployee(userId) { attendanceSelectedUserId = userId; render(); }

function desktopClockTable(records) {
  if (!records.length) return `<div class="empty-state">${lang === 'zh' ? '暂无打卡记录' : 'No clock records'}</div>`;
  const visibleRecords = records.slice(0, 200);
  const remaining = Math.max(0, records.length - visibleRecords.length);
  return `<div class="table-wrap"><table><thead><tr><th>${lang === 'zh' ? '员工' : 'Employee'}</th><th>${lang === 'zh' ? '类型' : 'Type'}</th><th>${lang === 'zh' ? '时间' : 'Time'}</th><th>${lang === 'zh' ? '位置' : 'Location'}</th><th>${lang === 'zh' ? '门店范围' : 'Office range'}</th></tr></thead><tbody>${visibleRecords.map(item => `<tr><td>${escapeHtml(item.userName || '')}</td><td>${item.type === 'in' ? (lang === 'zh' ? '上班' : 'In') : (lang === 'zh' ? '下班' : 'Out')}</td><td>${escapeHtml(formatAppDateTime(item.at))}</td><td>${item.mapUrl ? `<a href="${escapeHtml(item.mapUrl)}" target="_blank" rel="noopener">${escapeHtml(item.address || `${item.lat}, ${item.lng}`)}</a>` : escapeHtml(item.address || '—')}</td><td>${item.officeMatched ? `${lang === 'zh' ? '✅ 范围内' : '✅ In range'}${item.officeLocationName ? `<br><span class="note">${escapeHtml(item.officeLocationName)}</span>` : ''}` : (lang === 'zh' ? '⚠️ 范围外' : '⚠️ Out of range')}</td></tr>`).join('')}</tbody></table>${remaining ? `<p class="note">${lang === 'zh' ? `还有 ${remaining} 条更早记录，请先选择具体业务员缩小范围。` : `${remaining} older records are hidden. Select one salesperson to narrow the list.`}</p>` : ''}</div>`;
}

async function desktopClock(type) {
  if (!document.getElementById('desktopClockConsent')?.checked) return alert(lang === 'zh' ? '请先勾选同意本次打卡使用电脑定位。' : 'Please consent to using this computer location.');
  if (!navigator.geolocation) return alert(lang === 'zh' ? '当前浏览器不支持定位。' : 'This browser does not support location.');
  navigator.geolocation.getCurrentPosition(async position => {
    try { await api('/api/mobile/clock', { method:'POST', body:JSON.stringify({ type, lat:position.coords.latitude, lng:position.coords.longitude, accuracy:position.coords.accuracy, locationConsent:true }) }); attendanceReportKey = ''; await sync({ silent:true }); alert(type === 'in' ? (lang === 'zh' ? '上班打卡成功' : 'Clock-in successful') : (lang === 'zh' ? '下班打卡成功' : 'Clock-out successful')); } catch (error) { alert(error.message); }
  }, error => alert((lang === 'zh' ? '无法获取定位：' : 'Unable to get location: ') + error.message), { enableHighAccuracy:true, timeout:15000, maximumAge:0 });
}

function desktopLeaveView() {
  const requests = state.leaveRequests || [];
  return `<div class="desktop-staff-grid"><section class="panel staff-action-panel"><div class="panel-head"><h3>${lang === 'zh' ? '提交请假' : 'Submit Leave'}</h3></div><div class="desktop-leave-form"><label>${lang === 'zh' ? '请假类型' : 'Leave type'}<select id="desktopLeaveType"><option>事假</option><option>病假</option><option>年假</option><option>调休</option><option>其他</option></select></label><label>${lang === 'zh' ? '开始日期' : 'Start date'}<input id="desktopLeaveStartDate" type="date" /></label><label>${lang === 'zh' ? '开始时间' : 'Start time'}<input id="desktopLeaveStartTime" type="time" /></label><label>${lang === 'zh' ? '结束日期' : 'End date'}<input id="desktopLeaveEndDate" type="date" /></label><label>${lang === 'zh' ? '结束时间' : 'End time'}<input id="desktopLeaveEndTime" type="time" /></label><label>${lang === 'zh' ? '请假小时数' : 'Leave hours'}<input id="desktopLeaveHours" type="number" min="0.5" step="0.5" /></label><label class="wide">${lang === 'zh' ? '请假原因' : 'Reason'}<textarea id="desktopLeaveReason" placeholder="${lang === 'zh' ? '请填写请假原因' : 'Enter leave reason'}"></textarea></label></div><button class="btn primary" onclick="submitDesktopLeave()">${lang === 'zh' ? '提交请假申请' : 'Submit Leave Request'}</button></section><section class="panel"><div class="panel-head"><h3>${state.canApproveLeave ? (lang === 'zh' ? '请假审批/记录' : 'Leave Approval / Records') : (lang === 'zh' ? '我的请假记录' : 'My Leave Records')}</h3></div>${desktopLeaveTable(requests)}</section></div>`;
}

function desktopLeaveTable(requests) {
  if (!requests.length) return `<div class="empty-state">${lang === 'zh' ? '暂无请假记录' : 'No leave records'}</div>`;
  return `<div class="table-wrap"><table><thead><tr><th>${lang === 'zh' ? '员工/类型' : 'Employee / Type'}</th><th>${lang === 'zh' ? '日期时间' : 'Date / Time'}</th><th>${lang === 'zh' ? '小时' : 'Hours'}</th><th>${lang === 'zh' ? '原因' : 'Reason'}</th><th>${lang === 'zh' ? '状态' : 'Status'}</th><th>${lang === 'zh' ? '操作' : 'Action'}</th></tr></thead><tbody>${requests.map(item => `<tr><td>${escapeHtml(item.userName || '')}<br><small>${escapeHtml(item.leaveType || '')}</small></td><td>${escapeHtml(item.startDate || '')} ${escapeHtml(item.startTime || '')}<br>${lang === 'zh' ? '至' : 'to'} ${escapeHtml(item.endDate || '')} ${escapeHtml(item.endTime || '')}</td><td>${Number(item.hours || 0)}</td><td>${escapeHtml(item.reason || '')}</td><td>${escapeHtml(item.status || '')}${item.reviewedBy ? `<br><small>${escapeHtml(item.reviewedBy)}</small>` : ''}</td><td>${state.canApproveLeave && item.status === '待审批' ? `<button class="btn primary" onclick="reviewDesktopLeave('${escapeHtml(item.id)}','已批准')">${lang === 'zh' ? '批准' : 'Approve'}</button> <button class="btn danger" onclick="reviewDesktopLeave('${escapeHtml(item.id)}','已拒绝')">${lang === 'zh' ? '拒绝' : 'Reject'}</button>` : '—'}</td></tr>`).join('')}</tbody></table></div>`;
}

function ownerBranchComparison() {
  if (user?.role !== 'owner') return '';
  const branches = [...branchOptions(false), ['', lang === 'zh' ? '待确认分店' : 'Pending branch']];
  const rows = branches.map(([branchId, name]) => {
    const jobs = (state.jobs || []).filter(row => !row.deletedAt && String(row.branchId || '') === branchId);
    const orders = (state.salesOrders || []).filter(row => String(row.branchId || '') === branchId);
    const expenses = [...(state.expenses || []), ...reimbursedExpenseRows()].filter(row => String(row.branchId || '') === branchId);
    const jobRevenue = jobs.filter(isRecognizedJobRevenue).reduce((sum, row) => sum + Number(jobCalc(row).price || 0), 0);
    const orderRevenue = orders.filter(isRecognizedSalesRevenue).reduce((sum, row) => sum + Number(recognizedSalesCollection(row) || 0), 0);
    const expense = expenses.reduce((sum, row) => sum + Number(row.amount || 0), 0);
    return { branchId, name, jobs:jobs.length, orders:orders.length, revenue:jobRevenue + orderRevenue, expense, net:jobRevenue + orderRevenue - expense };
  });
  return `<div class="panel" style="margin-top:14px"><div class="panel-head"><div><h3>${lang === 'zh' ? '分店经营对比' : 'Branch Comparison'}</h3><p class="note">${lang === 'zh' ? '公司合并查看时用于横向比较；工资和提成继续按所属施工单分店核算。' : 'Side-by-side view; payroll and commission follow each job branch.'}</p></div></div><div class="table-wrap"><table><thead><tr><th>${lang === 'zh' ? '分店' : 'Branch'}</th><th>${t('jobs')}</th><th>${lang === 'zh' ? '零售/批发单' : 'Sales orders'}</th><th>${lang === 'zh' ? '收入' : 'Revenue'}</th><th>${lang === 'zh' ? '费用/报销' : 'Expense'}</th><th>${lang === 'zh' ? '收入减费用' : 'Revenue less expense'}</th></tr></thead><tbody>${rows.map(row => `<tr><td><strong>${escapeHtml(row.name)}</strong></td><td>${row.jobs}</td><td>${row.orders}</td><td>${currency.format(row.revenue)}</td><td>${currency.format(row.expense)}</td><td>${currency.format(row.net)}</td></tr>`).join('')}</tbody></table></div></div>`;
}

function ownerBranchReconciliation() {
  if (user?.role !== 'owner') return '';
  const collections = [
    [lang === 'zh' ? '施工订单' : 'Jobs', state.jobs], [lang === 'zh' ? '零售/批发订单' : 'Sales orders', state.salesOrders],
    [lang === 'zh' ? '在途货物' : 'Shipments', state.shipments], [lang === 'zh' ? '费用' : 'Expenses', state.expenses],
    [lang === 'zh' ? '报销' : 'Reimbursements', state.reimbursements], [lang === 'zh' ? '客户' : 'Customers', [...(state.prospects || []), ...(state.customerConversations || [])]]
  ];
  const pending = collections.map(([name, rows]) => ({ name, count:(rows || []).filter(row => !String(row.branchId || '')).length })).filter(row => row.count);
  const branchTotals = new Map();
  (state.branchInventory || []).forEach(row => branchTotals.set(row.sku, Number(branchTotals.get(row.sku) || 0) + Number(row.qty || 0)));
  const inventoryMismatch = (state.products || []).filter(product => Math.abs(Number(product.qty || 0) - Number(branchTotals.get(product.sku) || 0)) > 0.001);
  const transferExceptions = (state.branchTransferExceptions || []).filter(row => row.status === '待处理').length;
  const total = pending.reduce((sum,row) => sum + row.count, 0) + inventoryMismatch.length + transferExceptions;
  return `<div class="panel" style="margin-top:14px"><div class="panel-head"><div><h3>${lang === 'zh' ? '异常对账中心' : 'Reconciliation Exceptions'}</h3><p class="note">${lang === 'zh' ? '这里只提示，不自动改历史归属或财务数据。' : 'Review-only: historical ownership is never guessed.'}</p></div><span class="pill ${total ? 'bad' : 'good'}">${total}</span></div><div class="table-wrap"><table><thead><tr><th>${lang === 'zh' ? '检查项目' : 'Check'}</th><th>${lang === 'zh' ? '异常数量' : 'Exceptions'}</th><th>${lang === 'zh' ? '处理原则' : 'Rule'}</th></tr></thead><tbody>${pending.map(row => `<tr><td>${escapeHtml(row.name)} · ${lang === 'zh' ? '待确认分店' : 'Pending branch'}</td><td>${row.count}</td><td>${lang === 'zh' ? '人工核对后再归类' : 'Assign only after manual review'}</td></tr>`).join('')}<tr><td>${lang === 'zh' ? '库存公司总账与分店明细' : 'Inventory control vs branch detail'}</td><td>${inventoryMismatch.length}</td><td>${lang === 'zh' ? '总账必须等于所有分店加待确认' : 'Control total must equal branches plus pending'}</td></tr><tr><td>${lang === 'zh' ? '跨店调拨异常单' : 'Transfer exceptions'}</td><td>${transferExceptions}</td><td>${lang === 'zh' ? '核对少货/多货后关闭异常' : 'Resolve shortages/overages'}</td></tr></tbody></table></div></div>`;
}

async function submitDesktopLeave() {
  try { await api('/api/mobile/leave', { method:'POST', body:JSON.stringify({ leaveType:value('desktopLeaveType'), startDate:value('desktopLeaveStartDate'), startTime:value('desktopLeaveStartTime'), endDate:value('desktopLeaveEndDate'), endTime:value('desktopLeaveEndTime'), hours:value('desktopLeaveHours'), reason:value('desktopLeaveReason') }) }); await sync({ silent:true }); alert(lang === 'zh' ? '请假申请已提交' : 'Leave request submitted'); } catch (error) { alert(error.message); }
}

async function reviewDesktopLeave(id, status) {
  const reviewNote = prompt(lang === 'zh' ? '审批备注（可留空）' : 'Review note (optional)') || '';
  try { await api(`/api/mobile/leave/${encodeURIComponent(id)}`, { method:'PUT', body:JSON.stringify({ status, reviewNote }) }); await sync({ silent:true }); } catch (error) { alert(error.message); }
}

function customerNurtureFiltersFromForm() {
  const services = [...document.querySelectorAll('[name="nurtureService"]:checked')].map(input => input.value);
  return {
    inactiveDays: Number(document.getElementById('nurtureInactiveDays')?.value || 30),
    services,
    vehicleTerms: String(document.getElementById('nurtureVehicleTerms')?.value || '').split(/[,，\n]+/).map(value => value.trim()).filter(Boolean),
    yearMin: Number(document.getElementById('nurtureYearMin')?.value || 0),
    yearMax: Number(document.getElementById('nurtureYearMax')?.value || 0)
  };
}

function updateCustomerNurtureDraftField(field, value) {
  customerNurtureDraft[field] = value;
}

function updateCustomerNurtureService(value, checked) {
  const next = new Set(customerNurtureDraft.services || []);
  if (checked) next.add(value); else next.delete(value);
  customerNurtureDraft.services = [...next];
}

function selectCustomerNurtureImage(id) {
  const item = (state.replyTemplates || []).find(row => row.id === id && row.type === 'image' && row.attachment?.url);
  if (!item) return alert(lang === 'zh' ? '找不到这张云端图片，请刷新后重试。' : 'This cloud image is unavailable. Refresh and try again.');
  customerNurtureDraft.replyTemplateId = item.id;
  closeModal();
  render();
}

function clearCustomerNurtureImage() {
  customerNurtureDraft.replyTemplateId = '';
  render();
}

function openCustomerNurtureImagePicker(type = 'image', category = replyTemplateCategoryFilter) {
  replyTemplatePickerContext = 'nurture';
  replyTemplateLibraryType = 'image';
  replyTemplateCategoryFilter = category === 'all' ? 'all' : normalizeReplyTemplateCategory(category);
  openModal(lang === 'zh' ? '选择云端回复图片' : 'Choose cloud reply image', `
    <div class="reply-library-picker">
      <div class="reply-library-tabs"><button class="btn primary" type="button">🖼 ${replyTypeLabel('image')}</button></div>
      ${replyTemplateCategoryFilters(replyTemplateCategoryFilter, 'openCustomerNurtureImagePicker')}
      <p class="reply-library-help">${lang === 'zh' ? '点击“选用”后，这张图片会加入当前未成交客户经营批次；创建批次不会立即发送，启动前仍可检查。' : 'Choose one image for this nurture batch. Creating the batch will not send it until you start the batch.'}</p>
      ${replyTemplateCards('image', true, replyTemplateCategoryFilter, { handler:'selectCustomerNurtureImage', selectedId:customerNurtureDraft.replyTemplateId })}
    </div>`, closeModal);
  document.getElementById('modal').classList.add('reply-library-open');
  const save = document.getElementById('modalSave');
  if (save) save.textContent = lang === 'zh' ? '关闭' : 'Close';
  const action = document.getElementById('modalHeaderAction');
  if (action && hasPerm('prospectsEdit')) {
    action.hidden = false;
    action.textContent = lang === 'zh' ? '＋ 新增素材' : '+ New item';
    action.onclick = () => openReplyTemplateEditor('image', '', true);
  }
}

async function previewCustomerNurture() {
  try {
    const result = await api('/api/customer-nurture/preview', { method: 'POST', body: JSON.stringify({ filters: customerNurtureFiltersFromForm() }) });
    customerNurturePreview = result.candidates || [];
    customerNurturePreviewSummary = result.summary || null;
    customerNurtureSelected = new Set(customerNurturePreview.map(item => `${item.collection}:${item.recordId}`));
    document.getElementById('customerNurturePreview')?.replaceChildren();
    render();
  } catch (err) { alert(err.message); }
}

function toggleCustomerNurtureRow(key, checked) {
  if (checked) customerNurtureSelected.add(key); else customerNurtureSelected.delete(key);
  const count = document.getElementById('nurtureSelectedCount');
  if (count) count.textContent = String(customerNurtureSelected.size);
}

function toggleAllCustomerNurture(checked) {
  customerNurtureSelected = checked ? new Set(customerNurturePreview.map(item => `${item.collection}:${item.recordId}`)) : new Set();
  document.querySelectorAll('[data-nurture-row]').forEach(input => { input.checked = checked; });
  const count = document.getElementById('nurtureSelectedCount');
  if (count) count.textContent = String(customerNurtureSelected.size);
}

async function createCustomerNurtureCampaign() {
  const message = String(document.getElementById('nurtureMessage')?.value || '').trim();
  if (!message) return alert(lang === 'zh' ? '请先填写本次经营话术。' : 'Enter a campaign message.');
  if (!customerNurtureSelected.size) return alert(lang === 'zh' ? '请先预览并选择客户。' : 'Preview and select customers first.');
  try {
    const result = await api('/api/customer-nurture/campaigns', {
      method: 'POST',
      body: JSON.stringify({
        name: document.getElementById('nurtureCampaignName')?.value,
        message,
        dailyLimit: Number(document.getElementById('nurtureDailyLimit')?.value || 40),
        replyTemplateId: customerNurtureDraft.replyTemplateId || '',
        filters: customerNurtureFiltersFromForm(),
        selected: [...customerNurtureSelected]
      })
    });
    state = result.data;
    customerNurturePreview = [];
    customerNurtureSelected = new Set();
    render();
    alert(lang === 'zh' ? '已建立待发送批次，目前尚未发送。确认内容后再点“启动”。' : 'Draft batch created. Nothing has been sent yet.');
  } catch (err) { alert(err.message); }
}

async function customerNurtureCampaignAction(id, action) {
  if (action === 'start' && !confirm(lang === 'zh'
    ? '确认启动这个批次？系统只会在洛杉矶时间 09:00–18:00 发送，每天全公司最多 40 条；有电话优先短信，没有电话才发 Meta。'
    : 'Start this batch? Sending is limited to 9am–6pm Los Angeles time and 40 messages per day.')) return;
  try {
    const result = await api(`/api/customer-nurture/campaigns/${encodeURIComponent(id)}/${action}`, { method: 'POST', body: '{}' });
    state = result.data;
    render();
  } catch (err) { alert(err.message); }
}

function customerNurturePreviewTable() {
  if (!customerNurturePreview.length) {
    if (!customerNurturePreviewSummary) return `<p class="note">${lang === 'zh' ? '直接点击“预览客户”可查看全部符合时间条件的车型；项目、车型和年份不填时均代表不限。预览不会发送消息。' : 'Leave services, vehicle and years blank to include all. Preview never sends messages.'}</p>`;
    const d = customerNurturePreviewSummary.diagnostics || {};
    const x = d.excluded || {};
    return `<div class="nurture-empty-result"><strong>${lang === 'zh' ? '本次没有符合条件的客户' : 'No eligible customers'}</strong><p>${lang === 'zh' ? `共检查 ${Number(d.scanned || 0)} 位客户。被筛除：未满所选间隔 ${Number(x.tooRecent || 0)}、已成交 ${Number(x.converted || 0)}、无可发送渠道 ${Number(x.noChannel || 0)}、项目不符 ${Number(x.service || 0)}、车型不符 ${Number(x.vehicle || 0)}、年份不符或未填写年份 ${Number(x.year || 0)}。` : `Checked ${Number(d.scanned || 0)} customers.`}</p><p class="note">${lang === 'zh' ? '提示：不选项目、不填车型、不填年份都代表“全部”；如果客户尚未达到30天，请缩短未联系时间再预览。' : 'Blank optional filters mean all.'}</p></div>`;
  }
  return `<div class="nurture-summary"><strong>${lang === 'zh' ? '符合条件' : 'Eligible'} ${customerNurturePreview.length}</strong><span>${lang === 'zh' ? '已选择' : 'Selected'} <b id="nurtureSelectedCount">${customerNurtureSelected.size}</b></span><span>SMS ${customerNurturePreview.filter(item => item.channel === 'sms').length}</span><span>Meta ${customerNurturePreview.filter(item => item.channel === 'meta').length}</span></div>
  <div class="table-wrap"><table><thead><tr><th><input type="checkbox" checked onchange="toggleAllCustomerNurture(this.checked)"></th><th>${lang === 'zh' ? '客户' : 'Customer'}</th><th>${lang === 'zh' ? '车型/需求' : 'Vehicle / Need'}</th><th>${lang === 'zh' ? '最后联系' : 'Last activity'}</th><th>${lang === 'zh' ? '发送通道' : 'Channel'}</th></tr></thead><tbody>
  ${customerNurturePreview.map(item => { const key = `${item.collection}:${item.recordId}`; return `<tr><td><input data-nurture-row type="checkbox" ${customerNurtureSelected.has(key) ? 'checked' : ''} onchange="toggleCustomerNurtureRow('${escapeHtml(key)}',this.checked)"></td><td><strong>${escapeHtml(item.customer)}</strong><small>${escapeHtml(item.phone || '')}</small></td><td>${escapeHtml(item.vehicle || item.need || '-')}</td><td>${escapeHtml(formatAppDateTime(item.lastActivityAt))}</td><td><span class="status ${item.channel === 'sms' ? 'ok' : ''}">${item.channel === 'sms' ? 'SMS 优先' : 'Meta'}</span></td></tr>`; }).join('')}
  </tbody></table></div>`;
}

function customerNurtureCampaignTable() {
  const campaigns = state.customerNurtureCampaigns || [];
  const deliveries = state.customerNurtureDeliveries || [];
  if (!campaigns.length) return `<p class="note">${lang === 'zh' ? '还没有客户经营批次。' : 'No nurture batches yet.'}</p>`;
  return `<div class="nurture-campaign-list">${campaigns.map(campaign => {
    const rows = deliveries.filter(item => item.campaignId === campaign.id);
    const sent = rows.filter(item => item.status === 'sent').length;
    const pending = rows.filter(item => item.status === 'pending').length;
    const failed = rows.filter(item => item.status === 'failed').length;
    const replied = rows.filter(item => item.status === 'replied').length;
    const label = { draft:'待确认', active:'发送中', paused:'已暂停', completed:'已完成' }[campaign.status] || campaign.status;
    return `<div class="nurture-campaign-card"><div><strong>${escapeHtml(campaign.name)}</strong><span class="status">${escapeHtml(label)}</span><small>${escapeHtml(formatAppDateTime(campaign.createdAt))} · ${escapeHtml(campaign.createdBy || '')}</small></div><div class="nurture-campaign-stats"><span>总数 ${rows.length}</span><span>已发 ${sent}</span><span>待发 ${pending}</span><span>已回复 ${replied}</span>${failed ? `<span class="danger">失败 ${failed}</span>` : ''}</div><div class="mini-actions">${['draft','paused'].includes(campaign.status) && pending ? `<button class="btn primary" onclick="customerNurtureCampaignAction('${campaign.id}','start')">启动</button>` : ''}${campaign.status === 'active' ? `<button class="btn" onclick="customerNurtureCampaignAction('${campaign.id}','pause')">暂停</button>` : ''}</div></div>`;
  }).join('')}</div>`;
}

function customerNurtureView() {
  const serviceOptions = [['tint','窗膜'],['wrap','TPU改色'],['vinyl','Vinyl改色'],['ppf','PPF']];
  const imageTemplates = (state.replyTemplates || []).filter(item => item.type === 'image' && item.attachment?.url);
  const selectedImage = imageTemplates.find(item => item.id === customerNurtureDraft.replyTemplateId);
  return `<div class="panel"><div class="panel-head"><div><h3>${t('customerNurture')}</h3><p class="note">${lang === 'zh' ? '仅筛选长期未成交客户。客户回复或发送 STOP 后会立即停止后续经营；回复客户自动回到客户交流中心。' : 'Only older unconverted leads are included. Replies and STOP immediately suppress future sends.'}</p></div></div>
  <div class="nurture-filter-grid">
    <label class="nurture-filter-inactive">${lang === 'zh' ? '多久没有成交/联系' : 'Inactive period'}<select id="nurtureInactiveDays" onchange="updateCustomerNurtureDraftField('inactiveDays',Number(this.value))">${[7,14,30,60,90,180].map(days => `<option value="${days}" ${Number(customerNurtureDraft.inactiveDays) === days ? 'selected' : ''}>${days}天以上</option>`).join('')}</select></label>
    <fieldset class="nurture-service-field"><legend>${lang === 'zh' ? '原留资项目（不选＝全部）' : 'Services (blank = all)'}</legend><div class="nurture-service-options">${serviceOptions.map(([value,label]) => `<label class="nurture-service-option"><input name="nurtureService" type="checkbox" value="${value}" ${(customerNurtureDraft.services || []).includes(value) ? 'checked' : ''} onchange="updateCustomerNurtureService('${value}',this.checked)"><span>${label}</span></label>`).join('')}</div></fieldset>
    <label class="nurture-filter-vehicle">${lang === 'zh' ? '车型关键词（不填＝全部）' : 'Vehicle terms (blank = all)'}<input id="nurtureVehicleTerms" value="${escapeHtml(customerNurtureDraft.vehicleTerms)}" oninput="updateCustomerNurtureDraftField('vehicleTerms',this.value)" placeholder="Tesla, Cybertruck, BMW, Mercedes"></label>
    <label class="nurture-filter-year">${lang === 'zh' ? '年份从（不填＝不限）' : 'Year from'}<input id="nurtureYearMin" value="${escapeHtml(customerNurtureDraft.yearMin)}" oninput="updateCustomerNurtureDraftField('yearMin',this.value)" type="number" min="1980" max="2035" placeholder="不限"></label>
    <label class="nurture-filter-year">${lang === 'zh' ? '到（不填＝不限）' : 'To'}<input id="nurtureYearMax" value="${escapeHtml(customerNurtureDraft.yearMax)}" oninput="updateCustomerNurtureDraftField('yearMax',this.value)" type="number" min="1980" max="2035" placeholder="不限"></label>
    <button class="btn nurture-preview-button" onclick="previewCustomerNurture()">${lang === 'zh' ? '预览客户（不发送）' : 'Preview customers'}</button>
  </div><div id="customerNurturePreview">${customerNurturePreviewTable()}</div></div>
  <div class="panel" style="margin-top:14px"><div class="panel-head"><h3>${lang === 'zh' ? '建立待发送批次' : 'Create draft batch'}</h3></div><div class="nurture-compose-grid">
    <label>${lang === 'zh' ? '批次名称' : 'Batch name'}<input id="nurtureCampaignName" value="${escapeHtml(customerNurtureDraft.campaignName)}" oninput="updateCustomerNurtureDraftField('campaignName',this.value)" placeholder="例如：60天未成交 Tesla 改色客户"></label>
    <label>${lang === 'zh' ? '每天最多发送' : 'Daily limit'}<input id="nurtureDailyLimit" type="number" min="1" max="40" value="${Number(customerNurtureDraft.dailyLimit || 40)}" oninput="updateCustomerNurtureDraftField('dailyLimit',Number(this.value))"></label>
    <div class="nurture-image-field"><span>${lang === 'zh' ? '配套案例图片（可选）' : 'Case image (optional)'}</span>${selectedImage ? `<div class="nurture-image-selection"><img src="${escapeHtml(selectedImage.attachment.url)}" alt="${escapeHtml(selectedImage.title || '')}"><div><strong>${escapeHtml(selectedImage.title || (lang === 'zh' ? '图片素材' : 'Image'))}</strong><small>${escapeHtml(replyTemplateCategoryLabel(normalizeReplyTemplateCategory(selectedImage.category)))}</small></div><button class="btn danger" type="button" onclick="clearCustomerNurtureImage()">${lang === 'zh' ? '移除' : 'Remove'}</button></div>` : `<div class="nurture-image-empty">${lang === 'zh' ? '尚未选择图片' : 'No image selected'}</div>`}<button class="btn ${selectedImage ? '' : 'primary'}" type="button" onclick="openCustomerNurtureImagePicker()">🖼 ${selectedImage ? (lang === 'zh' ? '更换云端图片' : 'Change cloud image') : (lang === 'zh' ? '选择云端图片' : 'Choose cloud image')}</button></div>
    <label class="full">${lang === 'zh' ? '统一话术' : 'Message'}<textarea id="nurtureMessage" rows="5" oninput="updateCustomerNurtureDraftField('message',this.value)" placeholder="填写本次跟进文案。短信会自动附加 Reply STOP to opt out.">${escapeHtml(customerNurtureDraft.message)}</textarea></label>
    <div class="full safety-note">短信优先；没有有效电话才尝试 Meta。Yelp 只接收客户回复，不主动群发。Meta 对超出允许联系窗口的营销私信可能拒绝，系统会保留失败原因，不会绕过平台限制。建立批次后不会立即发送，必须再次点击“启动”。</div>
    <button class="btn primary" onclick="createCustomerNurtureCampaign()">${lang === 'zh' ? '创建待发送批次' : 'Create draft batch'}</button>
  </div></div>
  <div class="panel" style="margin-top:14px"><div class="panel-head"><h3>${lang === 'zh' ? '发送批次与进度' : 'Batches and progress'}</h3></div>${customerNurtureCampaignTable()}</div>`;
}

const views = {
  rollProduction() {
    const zh = lang === 'zh';
    const canPrint = hasPerm('wrapProductionPrint');
    const tool = canPrint ? `<a class="btn primary" href="/roll-production.html" target="_blank" rel="noopener">${zh ? '按色号手动出稿' : 'Generate artwork by color code'}</a>` : '';
    const finishes = zh ? {gloss:'定制亮面',matte:'定制哑光','silver-gloss':'定制银底亮面','silver-matte':'定制银底哑面', 'silver-satin':'定制银光缎面'} : {gloss:'Custom Gloss',matte:'Custom Matte','silver-gloss':'Custom Silver Gloss','silver-matte':'Custom Silver Matte', 'silver-satin':'Custom Silver Satin'};
    const jobs = [...branchScopedRows(state.wrapProductionOrders || [])]
      .sort((a, b) => String(b.ageKey).localeCompare(String(a.ageKey)));
    const rows = jobs.map(order => `<tr><td>${escapeHtml(order.orderNo)}</td><td>${escapeHtml(order.customer)}</td>
      <td>${escapeHtml(order.destinationRegion || (zh ? '待确认' : 'To confirm'))}</td>
      <td>${escapeHtml(order.code)} · ${escapeHtml(finishes[order.finish] || order.finish)}</td><td>${order.qty}</td>
      <td>${escapeHtml(order.status)}</td><td>${canPrint && order.ready
        ? `<a class="btn" href="/roll-production.html?orderId=${encodeURIComponent(order.id)}" target="_blank" rel="noopener">${zh ? '打开订单打印稿' : 'Open order artwork'}</a>` : '—'}</td></tr>`).join('');
    return `<section class="panel"><div class="panel-head"><h3>${zh ? '定制膜订单' : 'Custom wrap orders'}</h3>${tool}</div>
      <p class="note">${zh ? '订单自动同步。有出稿权限的员工可打开已付款订单的打印稿。每份整卷稿对应一卷，按订单卷数核对打印份数。' : 'Orders sync automatically. Authorized staff can open artwork for paid orders. Each full-roll file covers one roll. Match the print copies to the order quantity.'}</p>
      <div class="table-wrap"><table><thead><tr>${(zh ? ['订单号','客户','收货地区','色号与工艺','卷数','订单状态','打印稿'] : ['Order #','Customer','Destination','Color & finish','Rolls','Status','Artwork']).map(label=>`<th>${label}</th>`).join('')}</tr></thead>
      <tbody>${rows || `<tr><td colspan="7">${zh ? '当前范围内暂无定制膜订单' : 'No custom wrap orders in this scope'}</td></tr>`}</tbody></table></div></section>`;
  },
  recruiting() { return window.Recruiting ? window.Recruiting.render() : '<p class="note">Loading recruiting…</p>'; },
  clock() { return desktopClockView(); },
  leave() { return desktopLeaveView(); },
  aiBoss() { return aiBossView(); },
  aiRules() { return customerAiRulesView(); },
  fieldSales() { return fieldSalesManagementView(); },
  personalNotes() { return personalNotesView(); },
  dashboard() {
    const dashboardJobs = filteredJobs(false);
    const dashboardOrders = filteredSalesOrders();
    const k = kpis(dashboardJobs, dashboardOrders);
    return `
      ${jobFilterControls()}
      <div id="jobSourceStats">${sourceStatsTable(dashboardJobs, jobFilterDateLabel())}</div>
      <div class="grid stats" style="margin-top:14px">
        <div class="stat"><span>${t('jobRevenue')}</span><strong>${currency.format(k.jobRevenue)}</strong></div>
        <div class="stat"><span>${t('jobGross')}</span><strong>${canSeeFinance() ? currency.format(k.jobGross) : hiddenValue()}</strong></div>
        <div class="stat"><span>${t('salesRevenue')}</span><strong>${currency.format(k.orderRevenue)}</strong></div>
        <div class="stat"><span>${t('totalRevenue')}</span><strong>${currency.format(k.totalRevenue)}</strong></div>
        <div class="stat"><span>${t('lowStockSku')}</span><strong>${k.lowStock}</strong></div>
      </div>
      <div class="panel" style="margin-top:14px">
        <div class="panel-head"><h3>${lang === 'zh' ? '施工收入来源明细' : 'Job Revenue Detail'}</h3></div>
        ${jobRevenueDetailTable(dashboardJobs)}
      </div>
      <div class="panel" style="margin-top:14px">
        <div class="panel-head"><h3>${lang === 'zh' ? '零售批发销售情况' : 'Retail / Wholesale Sales'}</h3>${hasPerm('ordersView') ? `<button class="btn" onclick="setPage('orders')">${t('viewAll')}</button>` : ''}</div>
        ${retailWholesaleSalesTable(dashboardOrders)}
      </div>${ownerBranchComparison()}${ownerBranchReconciliation()}`;
  },
  jobs() {
    const canListJobs = hasAnyPerm(['jobsView', 'jobsEdit', 'jobsDelete']);
    const baseJobs = sortByDateDesc(branchScopedRows(state.jobs || []).filter(job => !job.deletedAt));
    const deletedJobs = sortByDateDesc(branchScopedRows(state.jobs || []).filter(job => job.deletedAt));
    const visibleJobs = searchedJobs(baseJobs);
    const content = canListJobs
      ? `${jobSearchBox(baseJobs)}<div id="jobSearchResults">${jobBoard(visibleJobs)}</div>${showDeletedJobs ? deletedJobSection(deletedJobs) : ''}`
      : `<p class="note">${lang === 'zh' ? '这个账号只有新增施工单权限，不能浏览已有施工订单。' : 'This account can create job orders but cannot browse existing job orders.'}</p>`;
    const actions = `${hasPerm('jobsDelete') ? `<button class="btn" onclick="toggleDeletedJobs()">${showDeletedJobs ? (lang === 'zh' ? '隐藏已删除' : 'Hide deleted') : (lang === 'zh' ? `已删除施工单 (${deletedJobs.length})` : `Deleted jobs (${deletedJobs.length})`)}</button>` : ''}${hasPerm('jobsCreate') ? `<button class="btn primary" onclick="openJob()">${t('addNew')}</button>` : ''}`;
    return panel(t('jobs'), actions, content);
  },
  warranties() {
    return warrantyView();
  },
  installers() {
    return panel(t('installers'), hasPerm('installerEdit') ? `<button class="btn primary" onclick="openInstaller()">${t('addNew')}</button>` : '', installerTable() + `<p class="note">${lang === 'zh' ? '百分比适合分包师傅，固定金额适合单项计件。底薪加超产会按月计算任务积分：默认窗膜 1 分，TPU改色、Vinyl改色和 PPF 3 分；达到月任务积分后，超出部分才按对应项目金额计算超产提成。Vinyl改色暂时沿用TPU改色的工费和积分设置。' : 'Percentage works for subcontractors and fixed pay works for piece-rate jobs. Base plus bonus is calculated monthly by quota points: tint defaults to 1 point; TPU color change, vinyl color change, and PPF default to 3 points. Vinyl color change currently shares the TPU color change pay and point settings.'}</p>`);
  },
  pricing() {
    return panel(t('pricing'), hasPerm('pricingEdit') ? `<button class="btn primary" onclick="openPriceRule()">${t('addNew')}</button>` : '', priceRuleTable());
  },
  inventory() {
    const adjustmentAction = user?.role === 'owner' && hasPerm('inventoryEdit')
      ? `<button class="btn" onclick="openRfidManagement()">${lang === 'zh' ? 'RFID扫码枪与标签' : 'RFID scanners & tags'}</button><button class="btn" onclick="openFilmCutPacks()">${lang === 'zh' ? '分切 3 米包装' : 'Cut 3 m packs'}</button><button class="btn" onclick="openInventoryAdjustmentImport()">${lang === 'zh' ? '导入盘点调整' : 'Import count adjustment'}</button>`
      : '';
    return `${panel(lang === 'zh' ? '分店库存范围' : 'Inventory Scope', adjustmentAction, `${inventoryBranchControls()}<p class="note">${lang === 'zh' ? '公司总库存是控制总账；各分店是明细账；无法可靠判断的历史库存只进入“待确认分店”。' : 'Company inventory is the control total. Unknown historical allocations remain pending.'}</p>`)}
    <div class="panel inventory-document-panel"><div class="panel-head"><div><h3>${lang === 'zh' ? '库存单' : 'Inventory List'}</h3><p class="note">${lang === 'zh' ? '当前库存总表；默认显示约 5 条，更多商品请搜索或在表内滚动。' : 'Current stock. About five rows are visible; search or scroll inside the table for more.'}</p></div>${hasPerm('inventoryEdit') ? `<button class="btn primary" onclick="openProduct()">${t('addNew')}</button>` : ''}</div>${inventorySearchBox()}<div id="inventorySearchResults">${productTable(searchedProducts(), true, 'inventory-stock-table-scroll')}</div></div>
    <div class="panel inventory-workbench-panel"><div class="panel-head"><div><h3>${lang === 'zh' ? '待出库单' : 'Pending Stock-out'}</h3><p class="note">${lang === 'zh' ? '库管工作台：搜索并点开整张销售单，核对客户、付款与库存后确认出库。' : 'Warehouse workbench: open an order to reconcile customer, payment, and inventory before shipment.'}</p></div></div>${inventoryDocumentSearchBox('pending')}${pendingStockOutTable()}</div>
    <div class="panel inventory-workbench-panel"><div class="panel-head"><div><h3>${lang === 'zh' ? '出库单' : 'Stock-out Records'}</h3><p class="note">${lang === 'zh' ? '同一销售单的多个商品合并为一张出库单；点整行查看订单与出库对照。' : 'Multiple items from one sales order are grouped into one stock-out document.'}</p></div></div>${inventoryDocumentSearchBox('out')}${movementTable('out')}</div>
    <div class="panel inventory-workbench-panel"><div class="panel-head"><div><h3>${lang === 'zh' ? '入库单' : 'Stock-in Records'}</h3><p class="note">${lang === 'zh' ? '补货和其他收货只在这里新增入库单；点整行查看完整入库资料。' : 'Create and inspect receiving records here.'}</p></div>${hasPerm('inventoryEdit') ? `<button class="btn primary" onclick="openStockIn()">${lang === 'zh' ? '新增入库单' : 'New Stock-in'}</button>` : ''}</div>${inventoryDocumentSearchBox('in')}${movementTable('in')}</div>
    <div class="panel inventory-workbench-panel low-stock-bottom"><div class="panel-head"><div><h3>${t('inventoryAlerts')}</h3><p class="note">${lang === 'zh' ? '需要紧急补库的低库存商品。' : 'Low-stock items requiring replenishment.'}</p></div><button class="btn" onclick="setPage('inventoryAlerts')">${t('viewAll')}</button></div>${inventoryAlertTable(false, 8)}</div>
    <div class="panel" style="margin-top:14px"><div class="panel-head"><h3>${lang === 'zh' ? '跨店调拨与异常' : 'Branch Transfers & Exceptions'}</h3>${hasPerm('inventoryEdit') ? `<button class="btn primary" onclick="openBranchTransfer()">${lang === 'zh' ? '新增调拨单' : 'New Transfer'}</button>` : ''}</div>${branchTransferTable()}</div>`;
  },
  workshopInventory() {
    const actions = hasPerm('inventoryEdit')
      ? `<button class="btn" onclick="openWorkshopMovement('transfer')">${t('workshopTransfer')}</button><button class="btn primary" onclick="openWorkshopMovement('consume')">${t('workshopConsume')}</button>`
      : '';
    return `<div class="split">
      <div class="panel"><div class="panel-head"><h3>${t('workshopStock')}</h3>${actions}</div>${workshopStockTable()}<p class="note">${lang === 'zh' ? '领料到贴膜间会立刻减少大仓库存；登记贴车用料只减少贴膜间库存。' : 'Issuing to workshop immediately reduces main warehouse stock. Workshop usage only reduces workshop stock.'}</p></div>
      <div class="panel"><div class="panel-head"><h3>${t('workshopLedger')}</h3></div>${workshopMovementTable()}</div>
    </div>`;
  },
  inventoryAlerts() {
    const alertRows = stockAlertProducts();
    return panel(t('inventoryAlerts'), hasPerm('inventoryEdit') ? `<button class="btn" onclick="setPage('inventory')">${t('processInventory')}</button>` : '', inventorySearchBox(alertRows) + `<div id="inventorySearchResults">${inventoryAlertTable(true, null, true)}</div>` + `<p class="note">${lang === 'zh' ? '在库存商品里设置“预警库存/最低数量”。当当前库存小于或等于这个数量时，这里会自动生成补货报警。' : 'Set the reorder level on each SKU. When current stock is less than or equal to that number, the item appears here for replenishment.'}</p>`);
  },
  customerTasks() {
    return customerTaskCenterView();
  },
  customerCenter() {
    return panel(t('customerCenter'), hasPerm('prospectsEdit') ? `<button class="btn primary" onclick="openProspect(null,'customerConversations')">${lang === 'zh' ? '新增客户交流' : 'New conversation'}</button>` : '', customerCenterSearchBox() + `<div id="customerCenterSearchResults">${customerCenterTable(searchedCustomerCenterRows())}</div>` + `<p class="note">${lang === 'zh' ? '“暂时无需回复”的客户继续保留在这里，但不会进入待回复任务；客户再次发来消息后会自动恢复为“新意向”。已预约和已到店客户自动进入“预约到店客户”，已转施工单客户进入“施工订单”，无效客户默认隐藏。' : 'Customers marked No Reply Needed remain here without reply tasks and automatically return to New Intent when they message again. Appointments move to the appointment board, converted customers move to jobs, and invalid customers are hidden.'}</p>`);
  },
  customerNurture() {
    return customerNurtureView();
  },
  replyLibrary() {
    return panel(t('replyLibrary'), hasPerm('prospectsEdit') ? `<button class="btn primary" onclick="openReplyTemplateEditor('text')">${lang === 'zh' ? '新增回复素材' : 'New reply'}</button>` : '', replyLibraryPageHtml());
  },
  prospects() {
    return panel(t('prospects'), hasPerm('prospectsEdit') ? `<button class="btn primary" onclick="openProspect()">${t('addNew')}</button>` : '', prospectSearchBox() + `<div id="prospectSearchResults">${prospectTable(searchedProspectRows())}</div>` + `<p class="note">${lang === 'zh' ? '这里只显示已预约或已到店、但尚未生成施工单的客户。生成施工单后，客户会立即离开本页面，后续只在“施工订单”中管理。点击卡片可查看完整资料、历史聊天并继续发短信。' : 'Only appointed or arrived customers without a job appear here. Once a job is created, the customer leaves this page and is managed in Jobs.'}</p>`);
  },
  leads() {
    const actions = hasPerm('leadsEdit') ? `<button class="btn primary" onclick="openLead()">${t('addNew')}</button>` : '';
    const repAction = hasPerm('commissionEdit') ? `<button class="btn primary" onclick="openCustomerServiceRep()">${t('addNew')}</button>` : '';
    return `<div class="grid stats">
      ${leadKpiCards()}
    </div>
    <div class="split" style="margin-top:14px">
      <div class="panel"><div class="panel-head"><h3>${lang === 'zh' ? '客服业绩报表' : 'Rep Performance'}</h3></div>${leadReportTable()}</div>
      <div class="panel"><div class="panel-head"><h3>${lang === 'zh' ? '客服提成规则' : 'Commission Rules'}</h3>${repAction}</div>${customerServiceRepTable()}</div>
    </div>
    <div style="margin-top:14px">${panel(t('leads'), actions, leadTable())}</div>`;
  },
  orders() {
    const search = ['owner', 'manager'].includes(user?.role) ? `<div class="sales-order-search"><input value="${escapeHtml(salesOrderSearch)}" oninput="updateSalesOrderSearch(this.value)" placeholder="${lang === 'zh' ? '搜索日期、客户、地址、联系方式、商品、付款、单号或状态…' : 'Search date, customer, address, contact, item, payment, tracking, or status…'}"></div>` : '';
    return panel(t('orders'), hasPerm('ordersEdit') ? `<button class="btn primary" onclick="openSalesOrder()">${t('addNew')}</button>` : '', `${search}<div id="salesOrderTableContainer">${salesOrderTable()}</div>`);
  },
  portalCustomers() {
    const actions = hasPerm('portalCustomersEdit') ? `<div class="mini-actions"><button class="btn" onclick="reconcilePortalCustomerLinks()">${lang === 'zh' ? '检查/修复订单关联' : 'Check / Repair Order Links'}</button><button class="btn" onclick="document.getElementById('portalReferenceImportFile')?.click()">${lang === 'zh' ? '导入UPS客户资料' : 'Import UPS customers'}</button><button class="btn primary" onclick="openPortalCustomer()">${lang === 'zh' ? '新增客户账号' : 'New customer'}</button></div>` : '';
    const importInput = hasPerm('portalCustomersEdit') ? `<input id="portalReferenceImportFile" class="hidden" type="file" accept="application/json,.json" onchange="importPortalReferenceCustomers(this.files?.[0]); this.value=''" />` : '';
    const tabs = [['customers','客户资料','Customer profiles'],['pricing','价格方案','Pricing plans'],['orders','订单与应收','Orders & receivables'],['warranty','质保与往来','Warranty & history']];
    const tabBar = `<div class="portal-customer-tabs">${tabs.map(([id,zh,en])=>`<button class="btn ${portalCustomerTab===id?'primary':''}" onclick="setPortalCustomerTab('${id}')">${lang==='zh'?zh:en}</button>`).join('')}</div>`;
    const content = portalCustomerTab === 'pricing' ? portalPriceTierView() : portalCustomerTab === 'orders' ? portalCustomerOrdersView() : portalCustomerTab === 'warranty' ? portalCustomerWarrantyView() : portalCustomerTable() + `<p class="note">${lang === 'zh' ? '资料客户仅用于保存历史联系方式，不能登录客户端。客户登录地址：' : 'Reference customers store historical contact data and cannot sign in. Customer login: '}<a href="/customer.html" target="_blank">${location.origin}/customer.html</a></p>`;
    const guide = `<div class="portal-customer-guide"><strong>${lang === 'zh' ? '客户试用账号建立位置' : 'Customer trial account setup'}</strong><span>${lang === 'zh' ? '客户资料 → 新增客户账号 → 生成临时密码 → 选择价格等级 → 保存 → 复制登录信息发给客户' : 'Customer profiles → New customer → Generate password → Assign price tier → Save → Copy login details'}</span></div>`;
    return panel(t('portalCustomers'), actions, guide + importInput + tabBar + content);
  },
  shipments() {
    const actions = hasPerm('shipmentsEdit') ? `<div class="mini-actions">
      <button class="btn" onclick="document.getElementById('shipmentImportFile')?.click()">${t('importShipmentFile')}</button>
      <button class="btn" onclick="document.getElementById('shipmentPhotoFile')?.click()">${t('photoRecognize')}</button>
      <button class="btn primary" onclick="openShipment()">${t('addNew')}</button>
    </div>` : '';
    const importInputs = hasPerm('shipmentsEdit') ? `
      <input id="shipmentImportFile" class="hidden" type="file" accept=".xlsx,.csv,.tsv" onchange="importShipmentFile(this.files?.[0]); this.value=''" />
      <input id="shipmentPhotoFile" class="hidden" type="file" accept="image/*" capture="environment" onchange="handleShipmentPhotoUpload(this.files?.[0]); this.value=''" />
    ` : '';
    return panel(t('shipments'), actions, importInputs + shipmentExceptionPanel() + shipmentReceiptPanel() + shipmentTable() + `<p class="note">${lang === 'zh' ? '货物到公司后请使用“收货入库”：核对实际数量后一次生成入库单并增加库存。应到与实到不一致时，系统会自动生成异常单并集中显示。Excel/CSV 第一行请放表头，例如：运输方式、货物内容、数量、卖货方、柜号/单号、发出时间、预计到港/下船、预计到拉斯维加斯、状态、备注。' : 'Use Receive when goods reach the company. The system creates one receipt and updates stock; quantity mismatches automatically create an exception record.'}</p>`);
  },
  schedules() {
    const actions = hasPerm('schedulesEdit') ? `<div class="mini-actions"><button class="btn primary" onclick="openSchedule()">${t('addNew')}</button><button class="btn" onclick="sendTomorrowScheduleReminder()">${t('sendTomorrowReminder')}</button></div>` : '';
    return panel(t('schedules'), actions, scheduleControls() + scheduleStatsTable() + `<div style="margin-top:14px">${scheduleTable()}</div>` + `<div style="margin-top:14px">${scheduleReminderTable()}</div><p class="note">${lang === 'zh' ? '邮件提醒会在前一天发送。云端需要配置 RESEND_API_KEY 和 REMINDER_FROM_EMAIL 后才能真正自动发邮件；未配置时系统会提示。' : 'Email reminders are sent one day ahead. Cloud email requires RESEND_API_KEY and REMINDER_FROM_EMAIL to be configured.'}</p>`);
  },
  workTime() {
    return employeeWorkTimeView();
  },
  expenses() {
    return panel(t('expenses'), hasPerm('expensesEdit') ? `<button class="btn primary" onclick="openExpense()">${t('addNew')}</button>` : '', expenseTable(true, branchScopedRows(state.expenses || [])) + `<p class="note">${lang === 'zh' ? '这里录入房租、水电费、保险、广告、软件订阅等运营成本。报表会自动扣除这些费用。' : 'Enter rent, utilities, insurance, advertising, software subscriptions, and other operating costs here. Reports deduct these costs automatically.'}</p>`);
  },
  reimbursements() {
    return reimbursementView();
  },
  reports() {
    const reportRange = activeJobDateRange();
    const reportJobs = filteredAccountingJobs(reportRange);
    const reportOrders = filteredAccountingSalesOrders(reportRange);
    const reportExpenses = filteredExpenses(reportRange);
    const statement = accountingStatement(reportJobs, reportOrders, reportExpenses, reportRange, accountingBalanceJobs(reportRange), accountingBalanceSalesOrders(reportRange));
    return `${jobFilterControls()}${financialStatementSummary(statement, reportRange)}
    <div class="split report-supporting-schedules" style="margin-top:14px">
      <div class="panel"><div class="panel-head"><h3>${lang === 'zh' ? '附表：人工与销售提成' : 'Schedule: Payroll & Commissions'}</h3></div>${laborReport(statement.recognizedJobs, reportRange)}<div class="panel-head subhead"><h3>${lang === 'zh' ? '客服提成明细' : 'Customer Service Commission Detail'}</h3></div>${leadReportTable(statement.recognizedJobs)}</div>
      <div class="panel"><div class="panel-head"><h3>${lang === 'zh' ? '附表：营业费用分摊' : 'Schedule: Operating Expense Allocation'}</h3><button class="btn" onclick="setPage('expenses')">${t('viewAll')}</button></div>${accountingExpenseSchedule(statement)}</div>
    </div>`;
  },
  audit() {
    return panel(t('audit'), '', auditControls() + auditTable() + `<p class="note">${lang === 'zh' ? '这里记录系统内新增、修改、删除。可以按日期查询，防止重要数据被恶意修改或删除。' : 'This records create, edit, and delete actions. Filter by date to review system changes.'}</p>`);
  },
  users() {
    const actions = hasPerm('usersManage') ? `
      <div class="mini-actions">
        <button class="btn primary" onclick="openUser(null,'frontdesk')">${t('addFrontdesk')}</button>
        <button class="btn" onclick="openUser(null,'clerk')">${t('addClerk')}</button>
        <button class="btn" onclick="openUser()">${t('addNew')}</button>
      </div>` : '';
    return panel(t('users'), actions, userTable() + `<p class="note">${lang === 'zh' ? '入口：老板登录后点左侧“账号权限”，新增前台或文员账号，输入姓名、联系电话、邮箱、临时密码，再勾选权限。建议每个人用自己的账号登录，不要共用老板账号。' : 'Entry point: owner logs in, opens Users & Roles, adds front desk or clerk accounts, enters name, phone, email, temporary password, then selects permissions. Each employee should use their own login.'}</p>`);
  },
  settings() {
    return `<div class="panel">
      <div class="panel-head"><h3>${t('settings')}</h3><button class="btn" onclick="logout()">${t('logout')}</button></div>
      <div class="panel" style="box-shadow:none;margin-bottom:14px">
        <div class="panel-head"><h3>${lang === 'zh' ? '我的账号' : 'My Account'}</h3></div>
        <div class="form-grid">
          ${profileAvatarEditor(user, 'myAvatarDataUrl', 'myAvatarPreview', 'handleMyAvatarUpload(event)', 'clearMyAvatar()')}
          <label>${t('name')}<input id="myName" value="${escapeHtml(user.name || '')}" /></label>
          <label>${t('email')}<input id="myEmail" value="${escapeHtml(user.email || '')}" /></label>
          <div class="wide"><button class="btn primary" onclick="saveMyProfile()">${lang === 'zh' ? '保存我的账号' : 'Save My Account'}</button></div>
        </div>
      </div>
      <div class="form-grid">
        <label>${t('shopName')}<input id="shopName" value="${escapeHtml(state.settings.shopName)}" /></label>
        <label>${t('taxRate')}<input id="taxRate" type="number" value="${state.settings.taxRate}" /></label>
        <label>${t('monthlyCost')}<input id="monthlyFixedCost" type="number" value="${state.settings.monthlyFixedCost}" /></label>
        <div class="wide" style="border:1px solid var(--border);border-radius:14px;padding:16px;background:var(--soft)">
          <h3 style="margin:0 0 10px">${lang === 'zh' ? '客户来电转接' : 'Customer Call Forwarding'}</h3>
          ${user.role === 'owner' ? `<p><a class="btn" href="/phone-assistant.html">${lang === 'zh' ? '打开中文 AI 电话测试' : 'Open Chinese AI phone test'}</a></p>` : ''}
          <label class="check-row" style="margin-bottom:10px"><input id="callForwardEnabled" type="checkbox" ${state.settings.callForwardEnabled ? 'checked' : ''} /><span>${lang === 'zh' ? '启用电话转接' : 'Enable call forwarding'}</span></label>
          <label>${lang === 'zh' ? '转接到的电话号码' : 'Forward calls to'}<input id="callForwardNumber" type="tel" value="${escapeHtml(state.settings.callForwardNumber || '')}" placeholder="例如 +1 702-354-8143" /></label>
          <p class="note" style="margin:8px 0 0">${lang === 'zh' ? '客户拨打 QUAD Twilio 号码 +1 725-241-2586 时，会转接到这里填写的号码。您可以随时更换或关闭。电话转接会产生 Twilio 通话费用。' : 'Calls to the QUAD Twilio number +1 725-241-2586 will be forwarded here. You can change or disable it at any time. Twilio voice charges apply.'}</p>
        </div>
        <div class="wide" hidden aria-hidden="true" style="border:1px solid var(--border);border-radius:14px;padding:16px;background:var(--soft)">
          <div class="panel-head" style="padding:0;border:0;margin-bottom:10px">
            <h3 style="margin:0">${lang === 'zh' ? '系统内 ChatGPT 客服' : 'In-system ChatGPT Customer Service'}</h3>
            <button class="btn" type="button" onclick="loadCustomerAiSettings()">${lang === 'zh' ? '刷新状态' : 'Refresh'}</button>
          </div>
          <div class="form-grid">
            <label>${lang === 'zh' ? 'OpenAI API Key' : 'OpenAI API Key'}<input id="customerAiApiKey" type="password" autocomplete="off" placeholder="sk-..." /></label>
            <label>${lang === 'zh' ? 'AI 模型（客服快速模式）' : 'AI Model (fast customer service)'}<input id="customerAiModel" value="gpt-5-mini" placeholder="gpt-5-mini" /></label>
            <div class="wide customer-ai-rules-link"><div><strong>${lang === 'zh' ? 'AI客服话术、产品和分店规则已独立管理' : 'AI wording, product, and branch rules are managed separately'}</strong><p class="note">${lang === 'zh' ? '客服可单独获得“AI客服规则”权限，但看不到 API Key、模型和自动发送设置。' : 'Staff may receive AI Rules permission without seeing the API key, model, or auto-send settings.'}</p></div><button class="btn primary" type="button" onclick="setPage('aiRules')">${lang === 'zh' ? '打开AI客服规则中心' : 'Open AI Rules Center'}</button></div>
            <section class="wide customer-ai-auto-reply-box">
              <div class="customer-ai-auto-reply-head"><div><h4>${lang === 'zh' ? 'AI 自动回复' : 'AI Auto Reply'}</h4><p>${lang === 'zh' ? '默认关闭。只自动发送低风险回复；高风险、报价不明确、投诉、退款、质保和法律问题只生成草稿并转人工。' : 'Off by default. Only low-risk replies are sent; high-risk, uncertain quote, complaint, refund, warranty, and legal issues become drafts for staff.'}</p></div><button class="btn danger" type="button" onclick="disableCustomerAiAutoReply()">${lang === 'zh' ? '一键关闭' : 'Stop now'}</button></div>
              <label class="check-row"><input id="customerAiAutoEnabled" type="checkbox" /><span>${lang === 'zh' ? '启用AI自动回复总开关' : 'Enable AI auto reply'}</span></label>
              <div class="customer-ai-auto-grid">
                <fieldset><legend>${lang === 'zh' ? '自动回复渠道' : 'Channels'}</legend><label class="check-row"><input id="customerAiAutoMeta" type="checkbox" /><span>Meta</span></label><label class="check-row"><input id="customerAiAutoYelp" type="checkbox" /><span>Yelp</span></label><label class="check-row"><input id="customerAiAutoSms" type="checkbox" /><span>${lang === 'zh' ? '短信' : 'SMS'}</span></label></fieldset>
                <label>${lang === 'zh' ? '收到消息后延迟（秒）' : 'Delay after message (seconds)'}<input id="customerAiAutoDelay" type="number" min="10" max="600" value="30" /></label>
                <label>${lang === 'zh' ? '回复时段' : 'Schedule'}<select id="customerAiAutoSchedule"><option value="always">${lang === 'zh' ? '全天' : 'Always'}</option><option value="business">${lang === 'zh' ? '仅营业时间' : 'Business hours only'}</option></select></label>
                <label>${lang === 'zh' ? '营业开始' : 'Business start'}<input id="customerAiAutoStart" type="time" value="09:00" /></label>
                <label>${lang === 'zh' ? '营业结束' : 'Business end'}<input id="customerAiAutoEnd" type="time" value="18:00" /></label>
                <label>${lang === 'zh' ? '每位客户连续自动回复上限' : 'Max consecutive auto replies'}<input id="customerAiAutoMax" type="number" min="1" max="5" value="2" /></label>
              </div>
              <label class="check-row"><input id="customerAiAutoLowRisk" type="checkbox" checked /><span>${lang === 'zh' ? '低风险自动发送；其他情况只保存草稿' : 'Auto-send low risk; save all other cases as drafts'}</span></label>
              <div><strong>${lang === 'zh' ? '最近自动回复记录' : 'Recent auto-reply log'}</strong><div id="customerAiAutoLogs" class="customer-ai-auto-logs"></div></div>
            </section>
            <div class="wide">
              <button class="btn primary" type="button" onclick="saveCustomerAiSettings()">${lang === 'zh' ? '保存AI设置' : 'Save AI Settings'}</button>
              <button class="btn" type="button" onclick="clearCustomerAiKey()">${lang === 'zh' ? '清除系统内钥匙' : 'Clear Saved Key'}</button>
              <span id="customerAiStatus" class="note" style="margin-left:10px">${lang === 'zh' ? '正在读取状态...' : 'Loading status...'}</span>
            </div>
          </div>
          <p class="note" style="margin:8px 0 0">${lang === 'zh' ? '钥匙只在保存时提交一次，服务器加密后存在数据卷里，页面不会显示明文。如果 Railway 环境变量 OPENAI_API_KEY 已配置，系统会优先使用环境变量。' : 'The key is submitted only when saving, encrypted on the server data volume, and never shown in plain text. If Railway OPENAI_API_KEY is configured, it takes priority.'}</p>
        </div>
        <div class="wide" style="border:1px solid var(--border);border-radius:14px;padding:16px;background:var(--soft)">
          <div class="panel-head" style="padding:0;border:0;margin-bottom:10px">
            <h3 style="margin:0">${lang === 'zh' ? 'Meta / Facebook 私信接入' : 'Meta / Facebook Messaging'}</h3>
            <button class="btn" type="button" onclick="loadMetaSettings()">${lang === 'zh' ? '刷新状态' : 'Refresh'}</button>
          </div>
          <div class="form-grid">
            <label>${lang === 'zh' ? 'Page Access Token' : 'Page Access Token'}<input id="metaPageAccessToken" type="password" autocomplete="off" placeholder="${lang === 'zh' ? '粘贴 Facebook Page Access Token' : 'Paste Facebook Page Access Token'}" /></label>
            <label>${lang === 'zh' ? 'Webhook Verify Token' : 'Webhook Verify Token'}<input id="metaVerifyToken" type="password" autocomplete="off" placeholder="${lang === 'zh' ? '自己设置的验证口令' : 'Your custom verify token'}" /></label>
            <label>${lang === 'zh' ? 'App Secret（建议填写）' : 'App Secret (recommended)'}<input id="metaAppSecret" type="password" autocomplete="off" placeholder="${lang === 'zh' ? '用于校验 Meta 签名' : 'Used to verify Meta signatures'}" /></label>
            <label>${lang === 'zh' ? 'Graph API 版本' : 'Graph API Version'}<input id="metaGraphVersion" value="v23.0" placeholder="v23.0" /></label>
            <label class="wide">${lang === 'zh' ? 'Meta 统一 Webhook URL' : 'Unified Meta Webhook URL'}<input id="metaMessengerWebhookUrl" readonly placeholder="${lang === 'zh' ? '保存后显示' : 'Shown after saving'}" /></label>
            <div class="wide">
              <button class="btn primary" type="button" onclick="saveMetaSettings()">${lang === 'zh' ? '保存Meta设置' : 'Save Meta Settings'}</button>
              <button class="btn" type="button" onclick="clearMetaSettings()">${lang === 'zh' ? '清除系统内Meta密钥' : 'Clear Saved Meta Keys'}</button>
              <span id="metaSettingsStatus" class="note" style="margin-left:10px">${lang === 'zh' ? '正在读取状态...' : 'Loading status...'}</span>
            </div>
          </div>
          <p class="note" style="margin:8px 0 0">${lang === 'zh' ? '在 Meta Developers 的 Page 和 Instagram Webhook 中都使用上方同一地址。Page 订阅 messages、messaging_postbacks、leadgen；Instagram 订阅 messages。正式客户消息还需 pages_messaging、pages_manage_metadata、instagram_basic 和 instagram_manage_messages 权限。' : 'Use the same URL for both Page and Instagram webhooks in Meta Developers. Subscribe Page to messages, messaging_postbacks, and leadgen; subscribe Instagram to messages. Live customer messaging also requires pages_messaging, pages_manage_metadata, instagram_basic, and instagram_manage_messages.'}</p>
        </div>
        <label>${t('oldPassword')}<input id="oldPassword" type="password" /></label>
        <label>${t('newPassword')}<input id="newPassword" type="password" /></label>
        <div class="wide">
          <button class="btn primary" onclick="saveSettings()">${t('saveSettings')}</button>
          <button class="btn" onclick="changePassword()">${t('changePassword')}</button>
        </div>
      </div>
      <p class="note">${lang === 'zh' ? 'Mac/iPad 使用方式：浏览器打开系统网址后，Mac 可添加到 Dock，iPad 可点分享按钮后添加到主屏幕。正式数据备份下载到管理电脑保存；云端临时备份最多保留最近 5 天。' : 'Mac/iPad: open the system URL in a browser. On Mac, add it to Dock. On iPad, use Share -> Add to Home Screen. Production backups are downloaded to the management computer; temporary cloud backups are retained for no more than 5 days.'}</p>
      <div style="margin-top:14px">
        <button class="btn" onclick="showSystemInfo()">${t('showVersion')}</button>
        <button class="btn" onclick="checkUpdate()">${t('checkUpdate')}</button>
        <button class="btn" onclick="createManualBackup()">${lang === 'zh' ? '立即备份' : 'Backup Now'}</button>
        <button class="btn" onclick="showBackups()">${lang === 'zh' ? '查看/下载备份' : 'View Backups'}</button>
      </div>
    </div>`;
  }
};

function panel(title, action, content) {
  return `<div class="panel"><div class="panel-head"><h3>${title}</h3>${action}</div>${content}</div>`;
}

function userAvatarHtml(person, size = 'small') {
  const avatar = person?.id === 'customer-codex'
    ? '/quad-film-icon-192.png'
    : (person?.avatarDataUrl || '');
  const name = person?.name || person?.email || '';
  const initial = String(name || '?').trim().charAt(0).toUpperCase() || '?';
  if (avatar) return `<img class="employee-avatar ${size}" src="${escapeHtml(avatar)}" alt="${escapeHtml(name)}" />`;
  return `<span class="employee-avatar ${size} fallback">${escapeHtml(initial)}</span>`;
}

function profileAvatarEditor(person, hiddenId, previewId, uploadHandler, clearHandler) {
  const label = lang === 'zh' ? '员工头像/工作照' : 'Employee Avatar / Work Photo';
  const upload = lang === 'zh' ? '选择照片或拍照' : 'Choose or Take Photo';
  const clear = lang === 'zh' ? '清除头像' : 'Clear Photo';
  const fileId = `${hiddenId}File`;
  const note = lang === 'zh'
    ? '可以直接点击圆形头像或“选择照片或拍照”。选好后请点击页面上方或下方的“保存”。'
    : 'Use a clear work photo. After saving, it syncs to the cloud for all computers and iPads.';
  return `<div class="wide employee-avatar-field">
    <span>${label}</span>
    <div class="employee-avatar-editor">
      <input class="avatar-file-input" id="${fileId}" type="file" accept="image/*" onchange="${uploadHandler}" />
      <label for="${fileId}" id="${previewId}" class="avatar-preview-wrap avatar-preview-click" title="${upload}">${userAvatarHtml(person, 'large')}<span class="avatar-camera-badge">📷</span></label>
      <input id="${hiddenId}" type="hidden" value="${escapeHtml(person?.avatarDataUrl || '')}" />
      <label for="${fileId}" class="btn avatar-upload-btn">${upload}</label>
      <button type="button" class="btn" onclick="${clearHandler}">${clear}</button>
      <span id="${hiddenId}Status" class="avatar-upload-status">${lang === 'zh' ? '点击头像即可选择照片' : 'Click the avatar to choose a photo'}</span>
    </div>
    <p class="note">${note}</p>
  </div>`;
}

function handleEmployeeAvatarUpload(event) {
  handleAvatarUpload(event, 'employeeAvatarDataUrl', 'employeeAvatarPreview');
}

function handleMyAvatarUpload(event) {
  handleAvatarUpload(event, 'myAvatarDataUrl', 'myAvatarPreview');
}

function clearEmployeeAvatar() {
  clearAvatar('employeeAvatarDataUrl', 'employeeAvatarPreview');
}

function clearMyAvatar() {
  clearAvatar('myAvatarDataUrl', 'myAvatarPreview');
}

function clearAvatar(hiddenId, previewId) {
  const hidden = document.getElementById(hiddenId);
  const preview = document.getElementById(previewId);
  if (hidden) hidden.value = '';
  if (preview) preview.innerHTML = `${userAvatarHtml({}, 'large')}<span class="avatar-camera-badge">📷</span>`;
  const status = document.getElementById(`${hiddenId}Status`);
  if (status) status.textContent = lang === 'zh' ? '头像已清除，点击“保存”完成' : 'Photo cleared. Click Save to finish.';
}

function handleAvatarUpload(event, hiddenId, previewId) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  const status = document.getElementById(`${hiddenId}Status`);
  const looksLikeImage = String(file.type || '').startsWith('image/') || /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name || '');
  if (!looksLikeImage) {
    alert(lang === 'zh' ? '请选择照片文件。' : 'Please choose an image file.');
    event.target.value = '';
    return;
  }
  if (file.size > 25 * 1024 * 1024) {
    alert(lang === 'zh' ? '原图太大，请上传 25MB 以内的照片。' : 'The original photo is too large. Please upload an image under 25MB.');
    event.target.value = '';
    return;
  }
  if (status) status.textContent = lang === 'zh' ? '正在处理照片…' : 'Processing photo…';
  const sourceUrl = URL.createObjectURL(file);
  compressAvatarDataUrl(sourceUrl, 512, 0.82)
    .then(dataUrl => {
      if (dataUrl.length > 2 * 1024 * 1024) {
        alert(lang === 'zh' ? '头像压缩后仍然太大，请换一张更小的照片。' : 'The photo is still too large after compression. Please choose a smaller image.');
        return;
      }
      const hidden = document.getElementById(hiddenId);
      const preview = document.getElementById(previewId);
      if (hidden) hidden.value = dataUrl;
      if (preview) preview.innerHTML = `${userAvatarHtml({ avatarDataUrl: dataUrl }, 'large')}<span class="avatar-camera-badge">📷</span>`;
      if (status) status.textContent = lang === 'zh' ? '照片已选好，请点击“保存”' : 'Photo ready. Click Save.';
    })
    .catch(() => {
      if (status) status.textContent = lang === 'zh' ? '照片读取失败，请重新选择' : 'Could not read photo. Please choose another.';
      alert(lang === 'zh' ? '这张照片暂时无法读取，请在相册里另存为 JPG 后再试。' : 'Could not read this photo. Please save it as JPG and try again.');
    })
    .finally(() => URL.revokeObjectURL(sourceUrl));
}

function compressAvatarDataUrl(dataUrl, maxSize, quality) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(image.width || 1, image.height || 1));
      const width = Math.max(1, Math.round((image.width || maxSize) * scale));
      const height = Math.max(1, Math.round((image.height || maxSize) * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    image.onerror = reject;
    image.src = dataUrl;
  });
}

function openMyAvatar() {
  if (!user) return;
  openModal(
    lang === 'zh' ? '我的头像' : 'My Avatar',
    `<div class="form-grid my-avatar-modal">
      ${profileAvatarEditor(user, 'myAvatarDataUrl', 'myAvatarPreview', 'handleMyAvatarUpload(event)', 'clearMyAvatar()')}
      <p class="wide note">${lang === 'zh' ? '这里仅修改您自己的头像，不会改变姓名、角色或任何账号权限。保存后，头像会同步显示在所有电脑、iPad、站内留言和群聊中。' : 'This only changes your own avatar. It does not change your name, role, or permissions. The saved avatar syncs to all devices and internal chats.'}</p>
    </div>`,
    saveMyAvatar
  );
  document.getElementById('modalSave').textContent = lang === 'zh' ? '保存我的头像' : 'Save My Avatar';
}

async function saveMyAvatar() {
  const saveButton = document.getElementById('modalSave');
  const originalText = saveButton?.textContent || '';
  try {
    if (saveButton) {
      saveButton.disabled = true;
      saveButton.textContent = lang === 'zh' ? '正在保存…' : 'Saving…';
    }
    const body = await api('/api/me', {
      method: 'PUT',
      body: JSON.stringify({
        name: user.name,
        email: user.email,
        avatarDataUrl: document.getElementById('myAvatarDataUrl')?.value || ''
      })
    });
    user = body.user;
    state = body.data;
    broadcastDataChange();
    closeModal();
    renderAuth();
    render();
    alert(lang === 'zh' ? '您的头像已经保存并同步到云端。' : 'Your avatar was saved and synced to the cloud.');
  } catch (err) {
    alert(err.message);
  } finally {
    if (saveButton) {
      saveButton.disabled = false;
      saveButton.textContent = originalText;
    }
  }
}

function enhanceExpandablePanels() {
  document.querySelectorAll('#view .panel').forEach(panelEl => {
    const head = panelEl.querySelector(':scope > .panel-head');
    if (!head || head.classList.contains('subhead') || head.querySelector('.panel-expand')) return;
    const actionNodes = [...head.children].filter(child => child.tagName !== 'H3');
    let actions = head.querySelector(':scope > .panel-head-actions');
    if (!actions) {
      actions = document.createElement('div');
      actions.className = 'panel-head-actions';
      actionNodes.forEach(node => actions.appendChild(node));
      head.appendChild(actions);
    }
    const button = document.createElement('button');
    button.className = 'btn panel-expand';
    button.type = 'button';
    button.textContent = lang === 'zh' ? '放大' : 'Expand';
    button.onclick = () => openPanelZoom(panelEl);
    actions.prepend(button);
  });
}

function editableTableRowButton(row) {
  const buttons = [...row.querySelectorAll('button')];
  const pencilButton = buttons.find(button => button.classList.contains('icon-btn') && button.textContent.trim() === '✎');
  if (pencilButton) return pencilButton;
  const openLabels = new Set(['编辑', 'edit', '管理', 'manage', '查看', 'view']);
  return buttons.find(button => {
    const label = String(button.textContent || '').trim().toLowerCase();
    const handler = String(button.getAttribute('onclick') || '');
    return openLabels.has(label) && /(?:^|;)\s*open[A-Z][A-Za-z0-9_]*\s*\(/.test(handler);
  }) || null;
}

const editableTableObserverRoots = new WeakSet();

function enhanceEditableTableRows(root = document) {
  if (!root) return;
  root.querySelectorAll('table tbody tr').forEach(row => {
    if (row.classList.contains('click-row') || row.classList.contains('clickable-row') || row.classList.contains('editable-row')) return;
    const editButton = editableTableRowButton(row);
    if (!editButton) return;
    row.classList.add('editable-row');
    row.tabIndex = 0;
    row.title = lang === 'zh' ? '点击任意空白栏目打开' : 'Click any non-action cell to open';
    row.addEventListener('click', event => {
      if (event.target.closest('button, a, input, select, textarea, label, [role="button"], [contenteditable="true"]')) return;
      editButton.click();
    });
    row.addEventListener('keydown', event => {
      if (event.key !== 'Enter' || event.target !== row) return;
      event.preventDefault();
      editButton.click();
    });
  });
  if (root.id === 'view' && !editableTableObserverRoots.has(root)) {
    editableTableObserverRoots.add(root);
    new MutationObserver(() => enhanceEditableTableRows(root)).observe(root, { childList: true, subtree: true });
  }
}

function openPanelZoom(panelEl) {
  uiNavigationRevision += 1;
  const title = panelEl.querySelector(':scope > .panel-head h3')?.textContent || (lang === 'zh' ? '查看详情' : 'Details');
  const clone = panelEl.cloneNode(true);
  clone.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
  document.getElementById('panelZoomTitle').textContent = title;
  const closeButton = document.querySelector('#panelZoom .zoom-dialog > header .btn');
  if (closeButton) closeButton.textContent = lang === 'zh' ? '返回' : 'Back';
  const body = document.getElementById('panelZoomBody');
  body.innerHTML = '';
  body.appendChild(clone);
  enhanceEditableTableRows(clone);
  document.getElementById('panelZoom').classList.add('open');
}

function openImagePreview(src, title = '') {
  uiNavigationRevision += 1;
  const modal = document.getElementById('panelZoom');
  if (!modal || !src) return;
  document.getElementById('panelZoomTitle').textContent = title || (lang === 'zh' ? '查看图片' : 'Image');
  const closeButton = modal.querySelector('.zoom-dialog > header .btn');
  if (closeButton) {
    closeButton.textContent = lang === 'zh' ? '✕ 关闭图片' : '✕ Close image';
    closeButton.setAttribute('aria-label', lang === 'zh' ? '关闭图片预览' : 'Close image preview');
  }
  const body = document.getElementById('panelZoomBody');
  body.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.className = 'image-preview-wrap';
  const image = document.createElement('img');
  image.src = String(src);
  image.alt = String(title || 'image');
  wrap.appendChild(image);
  wrap.addEventListener('click', event => {
    if (event.target === wrap) closePanelZoom();
  });
  body.appendChild(wrap);
  if (!modal.classList.contains('image-preview-open')) {
    const previousState = history.state && typeof history.state === 'object' ? history.state : {};
    history.pushState({ ...previousState, quadImagePreview: true }, document.title, location.href);
    imagePreviewHistoryPushed = true;
  }
  modal.classList.add('open', 'image-preview-open');
  document.body.classList.add('image-preview-active');
  requestAnimationFrame(() => closeButton?.focus());
}

function closePanelZoom() {
  uiNavigationRevision += 1;
  const modal = document.getElementById('panelZoom');
  if (!modal) return;
  const wasImagePreview = modal.classList.contains('image-preview-open');
  const shouldRestoreHistory = wasImagePreview && imagePreviewHistoryPushed && Boolean(history.state?.quadImagePreview);
  modal.classList.remove('open', 'image-preview-open');
  document.body.classList.remove('image-preview-active');
  document.getElementById('panelZoomBody').innerHTML = '';
  imagePreviewHistoryPushed = false;
  if (shouldRestoreHistory) history.back();
}

function jobFilterControls() {
  const range = activeJobDateRange();
  return `<div class="search-row">
    <label style="margin:0">${t('quickDate')}<select onchange="setJobDatePreset(this.value)">
      ${[['week', t('lastWeek')], ['month', t('lastMonth')], ['year', t('lastYear')], ['custom', t('customRange')]].map(option => `<option value="${option[0]}" ${jobDatePreset === option[0] ? 'selected' : ''}>${option[1]}</option>`).join('')}
    </select></label>
    <label style="margin:0">${t('startDate')}<input type="date" value="${escapeHtml(range.start)}" onchange="setJobDateRange('start', this.value)" /></label>
    <label style="margin:0">${t('endDate')}<input type="date" value="${escapeHtml(range.end)}" onchange="setJobDateRange('end', this.value)" /></label>
    <label style="margin:0">${t('filterPlatform')}<select onchange="setJobSourceFilter(this.value)">${jobSourceOptions().map(option => `<option value="${escapeHtml(option[0])}" ${jobSourceFilter === option[0] ? 'selected' : ''}>${escapeHtml(option[1])}</option>`).join('')}</select></label>
    <label style="margin:0">${t('filterPerson')}<select onchange="setJobPersonFilter(this.value)">${jobPersonOptions().map(option => `<option value="${escapeHtml(option[0])}" ${jobPersonFilter === option[0] ? 'selected' : ''}>${escapeHtml(option[1])}</option>`).join('')}</select></label>
  </div>`;
}

function expenseAppliesToDateRange(expense, range = activeJobDateRange()) {
  if (!expense) return false;
  const start = range.start || '0000-00-00';
  const end = range.end || '9999-99-99';
  const adStart = String(expense.adStartDate || '').trim();
  const adEnd = String(expense.adEndDate || '').trim();
  if (adStart || adEnd) {
    const rangeStart = adStart || adEnd;
    const rangeEnd = adEnd || adStart;
    return rangeStart <= end && rangeEnd >= start;
  }
  const date = String(expense.date || '').slice(0, 10);
  if (expense.recurring) return (!range.end || date <= range.end);
  return (!range.start || date >= range.start) && (!range.end || date <= range.end);
}

function utcDayNumber(value) {
  const parts = String(value || '').slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(part => !Number.isFinite(part))) return NaN;
  return Math.floor(Date.UTC(parts[0], parts[1] - 1, parts[2]) / 86400000);
}

function allocatedExpenseAmount(expense, range = activeJobDateRange()) {
  const amount = Number(expense?.amount || 0);
  const adStart = String(expense?.adStartDate || '').slice(0, 10);
  const adEnd = String(expense?.adEndDate || '').slice(0, 10);
  if (!adStart && !adEnd) {
    if (!expense?.recurring) return expenseAppliesToDateRange(expense, range) ? amount : 0;
    const firstMonth = String(expense.date || range?.start || '').slice(0, 7);
    const rangeStartMonth = String(range?.start || firstMonth).slice(0, 7);
    const rangeEndMonth = String(range?.end || rangeStartMonth).slice(0, 7);
    const effectiveStart = firstMonth && firstMonth > rangeStartMonth ? firstMonth : rangeStartMonth;
    const [startYear, startMonth] = effectiveStart.split('-').map(Number);
    const [endYear, endMonth] = rangeEndMonth.split('-').map(Number);
    if (![startYear, startMonth, endYear, endMonth].every(Number.isFinite)) return 0;
    const monthCount = (endYear - startYear) * 12 + endMonth - startMonth + 1;
    return monthCount > 0 ? amount * monthCount : 0;
  }
  const periodStart = adStart || adEnd;
  const periodEnd = adEnd || adStart;
  const rangeStart = range?.start || periodStart;
  const rangeEnd = range?.end || periodEnd;
  const startDay = utcDayNumber(periodStart);
  const endDay = utcDayNumber(periodEnd);
  const overlapStart = Math.max(startDay, utcDayNumber(rangeStart));
  const overlapEnd = Math.min(endDay, utcDayNumber(rangeEnd));
  if (![startDay, endDay, overlapStart, overlapEnd].every(Number.isFinite) || overlapEnd < overlapStart) return 0;
  const totalDays = Math.max(1, endDay - startDay + 1);
  const overlapDays = overlapEnd - overlapStart + 1;
  return amount * overlapDays / totalDays;
}

function sourceStatsTable(jobs, label = jobFilterDateLabel()) {
  const rowsByKey = new Map();
  revenueJobs(jobs).forEach(job => {
    const label = canonicalSourceLabel(job.source);
    const key = normalizeSourceKey(label);
    if (!rowsByKey.has(key)) rowsByKey.set(key, { source: label, count: 0, revenue: 0, adSpend: 0 });
    const row = rowsByKey.get(key);
    row.count += 1;
    row.revenue += Number(job.price || 0);
  });
  (state.expenses || []).filter(expense => {
    if (expense.category !== '广告投放') return false;
    const key = normalizeSourceKey(canonicalSourceLabel(expense.adPlacement || expense.vendor || expense.note || ''));
    if (jobSourceFilter && key !== jobSourceFilter) return false;
    return expenseAppliesToDateRange(expense);
  }).forEach(expense => {
    const label = canonicalSourceLabel(expense.adPlacement || expense.vendor || expense.note || '');
    const key = normalizeSourceKey(label);
    if (!rowsByKey.has(key)) rowsByKey.set(key, { source: label || (lang === 'zh' ? '未填写' : 'Unspecified'), count: 0, revenue: 0, adSpend: 0 });
    rowsByKey.get(key).adSpend += Number(expense.amount || 0);
  });
  const rows = [...rowsByKey.values()].sort((a, b) => b.revenue - a.revenue || b.adSpend - a.adSpend || a.source.localeCompare(b.source));
  const total = rows.reduce((sum, row) => ({
    count: sum.count + row.count,
    revenue: sum.revenue + row.revenue,
    adSpend: sum.adSpend + row.adSpend
  }), { count: 0, revenue: 0, adSpend: 0 });
  const title = lang === 'zh' ? `${label} 来源渠道统计` : `${label} Source Channel Summary`;
  return `<div class="mini-section"><h4>${title}</h4><div class="table-wrap"><table><thead><tr><th>${t('source')}</th><th>${lang === 'zh' ? '订单数' : 'Jobs'}</th><th>${lang === 'zh' ? '施工收入' : 'Job Revenue'}</th><th>${lang === 'zh' ? '收入占比' : 'Revenue Share'}</th><th>${lang === 'zh' ? '广告投入' : 'Ad Spend'}</th><th>${lang === 'zh' ? '收益/投入比' : 'Revenue / Spend'}</th></tr></thead><tbody>
    ${rows.map(row => `<tr><td>${escapeHtml(row.source)}</td><td>${row.count}</td><td>${currency.format(row.revenue)}</td><td>${percentText(total.revenue ? row.revenue / total.revenue : 0)}</td><td>${currency.format(row.adSpend)}</td><td>${sourceRoiText(row)}</td></tr>`).join('')}
    ${rows.length ? `<tr class="total-row"><td>${lang === 'zh' ? '总计' : 'Total'}</td><td>${total.count}</td><td>${currency.format(total.revenue)}</td><td>${percentText(total.revenue ? 1 : 0)}</td><td>${currency.format(total.adSpend)}</td><td>${sourceRoiText(total)}</td></tr>` : `<tr><td colspan="6" class="note">${lang === 'zh' ? '还没有来源数据。' : 'No source data yet.'}</td></tr>`}
  </tbody></table></div></div>`;
}

function jobRevenueDetailTable(jobs) {
  const rows = sortByDateFieldDesc(revenueJobs(jobs), 'date');
  const totalPrice = rows.reduce((sum, job) => sum + Number(job.price || 0), 0);
  const totalPaid = rows.reduce((sum, job) => sum + jobPaidAmount(job), 0);
  const noData = lang === 'zh' ? '当前筛选范围内没有已开始施工的收入。' : 'No started job revenue in the current filter.';
  const note = lang === 'zh'
    ? '统计口径：只算施工中、待质检、已交车等已经开始施工的订单；排期、返工、取消、无效不计入施工收入。'
    : 'Rule: counts started jobs only. Scheduled, rework, canceled, and invalid jobs are excluded from job revenue.';
  return `<div class="table-wrap"><table><thead><tr>
    <th>${t('date')}</th>
    <th>${lang === 'zh' ? '施工日期' : 'Install Date'}</th>
    <th>${t('customer')}</th>
    <th>${t('source')}</th>
    <th>${t('status')}</th>
    <th>${lang === 'zh' ? '施工收入' : 'Job Revenue'}</th>
    <th>${lang === 'zh' ? '已收' : 'Paid'}</th>
    <th>${lang === 'zh' ? '付款情况' : 'Payment Status'}</th>
    <th>${lang === 'zh' ? '付款方式' : 'Payment Method'}</th>
  </tr></thead><tbody>
    ${rows.map(job => `<tr>
      <td>${escapeHtml(job.date || '')}</td>
      <td>${escapeHtml(job.scheduleDate || '-')}</td>
      <td>${escapeHtml(job.customer || '')}<br><small>${escapeHtml(job.phone || '')}</small></td>
      <td>${escapeHtml(canonicalSourceLabel(job.source))}</td>
      <td>${statusPill(job.status)}</td>
      <td>${currency.format(Number(job.price || 0))}</td>
      <td>${currency.format(jobPaidAmount(job))}</td>
      <td>${paymentStatusPill(job)}</td>
      <td>${escapeHtml(paymentMethodName(job.paymentMethod) || (lang === 'zh' ? '未填写' : 'Not Set'))}</td>
    </tr>`).join('')}
    ${rows.length ? `<tr class="total-row">
      <td colspan="5">${lang === 'zh' ? '总计' : 'Total'}</td>
      <td>${currency.format(totalPrice)}</td>
      <td>${currency.format(totalPaid)}</td>
      <td colspan="2"></td>
    </tr>` : `<tr><td colspan="9" class="note">${noData}</td></tr>`}
  </tbody></table></div><p class="note">${note}</p>`;
}

function sourceRoiText(row) {
  if (!Number(row.adSpend || 0)) return Number(row.revenue || 0) ? (lang === 'zh' ? '未填写投入' : 'No spend') : '-';
  return `${(Number(row.revenue || 0) / Number(row.adSpend || 0)).toFixed(2)}x`;
}

function canonicalSourceLabel(value) {
  const raw = String(value || '').trim();
  const key = normalizeSourceKey(raw);
  if (!key) return lang === 'zh' ? '未填写' : 'Unspecified';
  const labels = {
    yelp: 'Yelp',
    google: 'Google',
    meta: 'Meta / Facebook',
    instagram: 'Instagram',
    website: 'Website',
    phone: 'Phone Call',
    walkin: 'Walk-in',
    referral: 'Referral'
  };
  return labels[key] || raw;
}

function prospectMetaPsid(item) {
  const direct = String(item?.metaPsid || item?.psid || '').trim();
  if (direct) return direct;
  const match = String(item?.externalId || '').trim().match(/^meta-(?:messenger|instagram|psid):(.+)$/i);
  return match ? match[1].trim() : '';
}

function normalizeSourceKey(value) {
  const text = String(value || '').trim().toLowerCase();
  if (!text) return '';
  if (text.includes('yelp')) return 'yelp';
  if (text.includes('google')) return 'google';
  if (text.includes('meta') || text.includes('facebook') || text === 'fb') return 'meta';
  if (text.includes('instagram') || text === 'ig') return 'instagram';
  if (text.includes('website') || text.includes('web') || text.includes('官网')) return 'website';
  if (text.includes('phone') || text.includes('电话')) return 'phone';
  if (text.includes('walk') || text.includes('自然') || text.includes('到店')) return 'walkin';
  if (text.includes('referral') || text.includes('介绍') || text.includes('转介绍')) return 'referral';
  return text;
}

function jobTable(rows, actions = false) {
  const financeCols = `<th>${t('paymentStatus')}</th>${canSeeFinance() ? `<th>${t('gross')}</th>` : ''}`;
  const colSpan = 14 + (canSeeFinance() ? 1 : 0) + (actions ? 1 : 0);
  return `<div class="table-wrap"><table><thead><tr><th>${t('date')}</th><th>${t('scheduleDate')}</th><th>${t('customer')}</th><th>${t('source')}</th><th>${t('vehicle')}</th><th>${t('leadGroupRep')}</th><th>${t('receptionRep')}</th><th>${t('salesRep')}</th><th>${t('formFilledBy')}</th><th>${t('service')}</th><th>${t('tech')}</th><th>${t('status')}</th><th>${t('quote')}</th>${financeCols}${actions ? '<th></th>' : ''}</tr></thead><tbody>
  ${rows.map(j => {
    const c = jobCalc(j);
    const financeCells = `<td>${paymentStatusPill(j)}</td>${canSeeFinance() ? `<td>${currency.format(c.gross)}</td>` : ''}`;
    const rowClick = actions && hasPerm('jobsEdit') ? ` onclick="openJob('${j.id}')" class="click-row"` : '';
    return `<tr${rowClick}><td>${j.date}</td><td>${escapeHtml(j.scheduleDate || '')}</td><td>${escapeHtml(j.customer)}<br><span class="note">${escapeHtml(j.phone || '')}</span></td><td>${escapeHtml(j.source || '')}</td><td>${escapeHtml(j.vehicle)}</td><td>${escapeHtml(repName(j.leadRepId))}</td><td>${escapeHtml(repName(j.receptionRepId))}</td><td>${escapeHtml(j.salesRep || '')}</td><td>${escapeHtml(j.preparedBy || '')}</td><td>${escapeHtml(serviceLabelList(j))} · ${escapeHtml(j.package)}</td><td>${escapeHtml(jobInstallerNames(j))}</td><td>${statusPill(j.status)}</td><td>${currency.format(c.price)}</td>${financeCells}${actions ? actionCell('Job', 'jobs', j.id) : ''}</tr>`;
  }).join('')}
  ${rows.length ? '' : `<tr><td colspan="${colSpan}" class="note">${lang === 'zh' ? '没有匹配的施工单。' : 'No matching job orders.'}</td></tr>`}
  </tbody></table></div>`;
}

function jobIsArchived(job) {
  return ['已交车', '取消'].includes(String(job?.status || '').trim());
}

function jobCardClass(status) {
  if (status === '返工') return 'rework';
  if (['施工中', '待质检'].includes(status)) return 'workshop';
  return 'scheduled';
}

function jobCustomerChatTarget(job) {
  if (!job) return null;
  const candidates = [
    ...(state.prospects || []).map(item => ({ collection: 'prospects', item })),
    ...(state.customerConversations || []).map(item => ({ collection: 'customerConversations', item }))
  ];
  const direct = candidates.find(({ item }) => item.id === job.sourceProspectId || item.convertedJobId === job.id);
  if (direct) return direct;
  const phoneKey = customerPhoneMatchKey(job.phone);
  if (phoneKey) {
    const phoneMatch = candidates.find(({ item }) => customerPhoneMatchKey(item.phone) === phoneKey);
    if (phoneMatch) return phoneMatch;
  }
  const nameKey = normalizeCustomerLookupText(job.customer || '');
  const vehicleKey = normalizeCustomerLookupText(job.vehicle || '');
  return candidates.find(({ item }) => {
    const itemNameKey = normalizeCustomerLookupText(item.customer || '');
    if (!nameKey || !itemNameKey || nameKey !== itemNameKey) return false;
    const itemVehicleKey = normalizeCustomerLookupText(item.vehicle || '');
    return !vehicleKey || !itemVehicleKey || vehicleKey.includes(itemVehicleKey) || itemVehicleKey.includes(vehicleKey);
  }) || null;
}

async function openJobCustomerChat(jobId) {
  const job = (state.jobs || []).find(item => item.id === jobId);
  if (!job) return alert(lang === 'zh' ? '找不到这张施工单。' : 'Job order not found.');
  let target = jobCustomerChatTarget(job);
  if (target) return openProspectWorkspace(target.collection, target.item.id);
  try {
    state = await api('/api/customerConversations', {
      method: 'POST',
      body: JSON.stringify({
        date: job.date || today(), source: job.source || 'Other', customer: job.customer || '', phone: job.phone || '',
        vehicle: job.vehicle || '', need: [serviceLabelList(job), job.package, job.notes].filter(Boolean).join(' · '),
        status: '已转施工单', convertedJobId: job.id, conversationMessages: [],
        note: lang === 'zh' ? '由施工单客户聊天入口自动建立，用于施工沟通和完工回访。' : 'Created from the job chat entry for service communication and follow-up.'
      })
    });
    broadcastDataChange();
    target = jobCustomerChatTarget(job);
    if (!target) throw new Error(lang === 'zh' ? '聊天档案建立失败。' : 'Unable to create chat record.');
    openProspectWorkspace(target.collection, target.item.id);
  } catch (error) {
    alert(error.message || String(error));
  }
}

function compareActiveJobsBySchedule(a, b) {
  const aDate = String(a.scheduleDate || '9999-12-31').slice(0, 10);
  const bDate = String(b.scheduleDate || '9999-12-31').slice(0, 10);
  const dateDifference = aDate.localeCompare(bDate);
  if (dateDifference) return dateDifference;
  const statusOrder = { '排期': 0, '施工中': 1, '待质检': 2, '返工': 3 };
  const statusDifference = (statusOrder[String(a.status || '排期')] ?? 9) - (statusOrder[String(b.status || '排期')] ?? 9);
  if (statusDifference) return statusDifference;
  return String(a.createdAt || a.date || '').localeCompare(String(b.createdAt || b.date || ''));
}

function jobActiveCards(rows) {
  return `<div class="job-card-board">
    ${rows.map(job => {
      const calc = jobCalc(job);
      const status = String(job.status || '排期');
      const canOpen = hasPerm('jobsEdit');
      const scheduleText = job.scheduleDate || (lang === 'zh' ? '待安排' : 'Pending');
      const serviceText = [serviceLabelList(job), job.package].filter(Boolean).join(' · ');
      const ownerText = job.salesRep || repName(job.receptionRepId) || repName(job.leadRepId) || job.preparedBy || t('unassigned');
      return `<article class="job-card ${jobCardClass(status)}" ${canOpen ? `onclick="openJob('${job.id}')" role="button" tabindex="0" onkeydown="if(event.key==='Enter')openJob('${job.id}')"` : ''}>
        <header><span class="job-card-status">${escapeHtml(translateStatus(status))}</span><span class="job-card-source">${escapeHtml(job.source || '')}</span></header>
        <div class="job-card-time"><span>🛠️</span><div><small>${lang === 'zh' ? '施工时间' : 'Job date'}</small><strong>${escapeHtml(scheduleText)}</strong></div></div>
        <h3>${escapeHtml(job.customer || (lang === 'zh' ? '未命名客户' : 'Unnamed customer'))}</h3>
        <div class="job-card-phone">${escapeHtml(job.phone || '')}</div>
        <dl>
          <div><dt>${lang === 'zh' ? '车辆' : 'Vehicle'}</dt><dd>${escapeHtml(job.vehicle || '—')}</dd></div>
          <div><dt>${lang === 'zh' ? '贴膜项目' : 'Service'}</dt><dd>${escapeHtml(serviceText || '—')}</dd></div>
          <div><dt>${lang === 'zh' ? '报价' : 'Quote'}</dt><dd class="job-card-price">${currency.format(calc.price)}</dd></div>
          <div><dt>${lang === 'zh' ? '付款情况' : 'Payment'}</dt><dd>${paymentStatusPill(job)}</dd></div>
          <div><dt>${lang === 'zh' ? '施工师傅' : 'Installer'}</dt><dd>${escapeHtml(jobInstallerNames(job))}</dd></div>
          <div><dt>${lang === 'zh' ? '负责人' : 'Owner'}</dt><dd>${escapeHtml(ownerText)}</dd></div>
        </dl>
        <footer><span>${lang === 'zh' ? '填表人' : 'Prepared by'}：${escapeHtml(job.preparedBy || '—')}</span><div>
          <button class="btn job-chat-button" onclick="event.stopPropagation();openJobCustomerChat('${job.id}')">💬 ${lang === 'zh' ? '客户聊天' : 'Customer chat'}</button>
          ${hasPerm('jobsCreate') ? `<button class="btn job-warranty-button" onclick="event.stopPropagation();openWarrantyFromJob('${job.id}')">◆ ${lang === 'zh' ? '生成质保单' : 'Create warranty'}</button>` : ''}
          ${canOpen ? `<button class="btn primary" onclick="event.stopPropagation();openJob('${job.id}')">${lang === 'zh' ? '查看施工单' : 'View job'}</button>` : ''}
        </div></footer>
      </article>`;
    }).join('')}
    ${rows.length ? '' : `<div class="empty-state">${lang === 'zh' ? '目前没有排单或正在施工的订单。' : 'No scheduled or active jobs.'}</div>`}
  </div>`;
}

function jobArchiveTable(rows) {
  const canOpen = hasPerm('jobsEdit');
  const showFinance = canSeeFinance();
  const colSpan = 10 + (showFinance ? 1 : 0);
  return `<div class="table-wrap job-archive-table"><table><thead><tr><th>${t('scheduleDate')}</th><th>${t('customer')}</th><th>${t('vehicle')}</th><th>${t('service')}</th><th>${t('tech')}</th><th>${t('status')}</th><th>${t('quote')}</th><th>${t('paymentStatus')}</th>${showFinance ? `<th>${t('gross')}</th>` : ''}<th>${lang === 'zh' ? '客户沟通' : 'Customer contact'}</th><th>${lang === 'zh' ? '质保' : 'Warranty'}</th></tr></thead><tbody>
    ${rows.map(job => {
      const calc = jobCalc(job);
      return `<tr ${canOpen ? `onclick="openJob('${job.id}')" class="click-row"` : ''}><td>${escapeHtml(job.scheduleDate || job.date || '')}</td><td>${escapeHtml(job.customer || '')}<br><span class="note">${escapeHtml(job.phone || '')}</span></td><td>${escapeHtml(job.vehicle || '')}</td><td>${escapeHtml([serviceLabelList(job), job.package].filter(Boolean).join(' · '))}</td><td>${escapeHtml(jobInstallerNames(job))}</td><td>${statusPill(job.status)}</td><td>${currency.format(calc.price)}</td><td>${paymentStatusPill(job)}</td>${showFinance ? `<td>${currency.format(calc.gross)}</td>` : ''}<td><button class="btn job-chat-button" onclick="event.stopPropagation();openJobCustomerChat('${job.id}')">💬 ${lang === 'zh' ? '回访聊天' : 'Follow-up chat'}</button></td><td>${hasPerm('jobsCreate') ? `<button class="btn job-warranty-button" onclick="event.stopPropagation();openWarrantyFromJob('${job.id}')">◆ ${lang === 'zh' ? '生成质保单' : 'Create warranty'}</button>` : '—'}</td></tr>`;
    }).join('')}
    ${rows.length ? '' : `<tr><td colspan="${colSpan}" class="note">${lang === 'zh' ? '还没有已交车或历史订单。' : 'No delivered or historical jobs.'}</td></tr>`}
  </tbody></table></div>`;
}

function completedJobDate(job) {
  return String(job.scheduleDate || job.date || '').slice(0, 10);
}

function completedJobRangeRows(rows = []) {
  return rows.filter(job => {
    const date = completedJobDate(job);
    if (completedJobStartDate && date < completedJobStartDate) return false;
    if (completedJobEndDate && date > completedJobEndDate) return false;
    return true;
  });
}

function completedJobExportRows(rows = []) {
  return completedJobRangeRows(rows).filter(isRecognizedJobRevenue);
}

function setCompletedJobRange(field, value) {
  if (field === 'start') completedJobStartDate = value || '';
  if (field === 'end') completedJobEndDate = value || '';
  render();
}

function clearCompletedJobRange() {
  completedJobStartDate = '';
  completedJobEndDate = '';
  render();
}

function completedJobTools(rows) {
  const exportCount = completedJobExportRows(rows).length;
  const exportTools = canSeeFinance() ? `<div class="completed-job-export"><span class="note">${lang === 'zh' ? `可导出 ${exportCount} 张已交车订单` : `${exportCount} delivered jobs ready`}</span><button class="btn" onclick="copyCompletedJobs()">${lang === 'zh' ? '复制表格' : 'Copy table'}</button><button class="btn primary" onclick="exportCompletedJobsExcel()" ${exportCount ? '' : 'disabled'}>${lang === 'zh' ? '导出 Excel' : 'Export Excel'}</button></div>` : '';
  return `<div class="completed-job-tools"><div class="completed-job-range"><label>${lang === 'zh' ? '开始日期' : 'Start date'}<input type="date" value="${escapeHtml(completedJobStartDate)}" onchange="setCompletedJobRange('start',this.value)"></label><span>—</span><label>${lang === 'zh' ? '结束日期' : 'End date'}<input type="date" value="${escapeHtml(completedJobEndDate)}" onchange="setCompletedJobRange('end',this.value)"></label><button class="btn" onclick="clearCompletedJobRange()">${lang === 'zh' ? '全部时间' : 'All dates'}</button></div>${exportTools}</div>`;
}

function completedJobPlainRows() {
  return completedJobExportRows(branchScopedRows(state.jobs || []).filter(job => !job.deletedAt)).map(job => {
    const calc = jobCalc(job);
    return [completedJobDate(job), job.customer || '', job.phone || '', job.vehicle || '', [serviceLabelList(job), job.package].filter(Boolean).join(' · '), jobInstallerNames(job), calc.price, jobPaidAmount(job), Math.max(0, calc.price - jobPaidAmount(job)), paymentStatusLabel(jobPaymentStatusValue(job)), calc.material, calc.labor, calc.gross, job.salesRep || '', job.preparedBy || ''];
  });
}

async function copyCompletedJobs() {
  const headers = lang === 'zh' ? ['施工日期','客户','电话','车辆','项目','师傅','报价','已收款','未收款','付款情况','材料成本','师傅工费','毛利','负责人','填表人'] : ['Install Date','Customer','Phone','Vehicle','Service','Installer','Quote','Paid','Balance','Payment','Material Cost','Labor','Gross Profit','Owner','Prepared By'];
  const rows = completedJobPlainRows();
  if (!rows.length) return alert(lang === 'zh' ? '所选时间没有可复制的已交车订单。' : 'No delivered jobs in this date range.');
  const text = [headers, ...rows].map(row => row.map(value => String(value ?? '').replace(/[\t\r\n]+/g, ' ')).join('\t')).join('\n');
  try { await navigator.clipboard.writeText(text); alert(lang === 'zh' ? `已复制 ${rows.length} 张订单，可直接粘贴到 Excel。` : `${rows.length} jobs copied. Paste into Excel.`); } catch { alert(lang === 'zh' ? '浏览器没有允许复制，请使用“导出 Excel”。' : 'Clipboard access was denied. Use Export Excel.'); }
}

async function exportCompletedJobsExcel() {
  const params = new URLSearchParams();
  if (completedJobStartDate) params.set('start', completedJobStartDate);
  if (completedJobEndDate) params.set('end', completedJobEndDate);
  params.set('branch', ownerBranchFilter);
  try {
    const response = await fetch(`/api/jobs/completed-export.xlsx?${params}`, { headers:{ Authorization:`Bearer ${token}` } });
    if (!response.ok) { const body = await response.json().catch(() => ({})); throw new Error(body.error || `HTTP ${response.status}`); }
    const blob = await response.blob();
    const disposition = response.headers.get('content-disposition') || '';
    const fileName = decodeURIComponent(disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1] || `QUAD-已成交订单-${completedJobStartDate || '全部'}-${completedJobEndDate || today()}.xlsx`);
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = fileName; document.body.appendChild(anchor); anchor.click(); anchor.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) { alert((lang === 'zh' ? 'Excel 导出失败：' : 'Excel export failed: ') + error.message); }
}

function jobBoard(rows) {
  const active = rows.filter(job => !jobIsArchived(job)).sort(compareActiveJobsBySchedule);
  const archived = rows.filter(jobIsArchived);
  const visibleArchived = completedJobRangeRows(archived);
  return `<section class="job-board-section">
    <div class="job-section-heading"><div><h4>${lang === 'zh' ? '排单与正在施工' : 'Scheduled & Active Jobs'}</h4><p>${lang === 'zh' ? '按施工时间从早到晚排列；同一天排单优先' : 'Earliest job date first; scheduled jobs lead within the same day'}</p></div><span>${active.length}</span></div>
    ${jobActiveCards(active)}
    <div class="job-section-heading archived completed-job-heading"><div><h4>${lang === 'zh' ? '已成交与历史订单' : 'Completed & Historical Jobs'}</h4><p>${lang === 'zh' ? '按施工日期查询；Excel 仅导出已交车订单，取消订单不会进入财务表。' : 'Filter by install date. Excel includes delivered jobs only; canceled jobs are excluded.'}</p></div><span>${visibleArchived.length}</span></div>
    ${completedJobTools(archived)}
    ${jobArchiveTable(visibleArchived)}
  </section>`;
}

function toggleDeletedJobs() {
  showDeletedJobs = !showDeletedJobs;
  render();
}

function deletedJobSection(rows) {
  return `<section class="job-board-section deleted-job-section">
    <div class="job-section-heading archived"><div><h4>${lang === 'zh' ? '已删除施工单' : 'Deleted Jobs'}</h4><p>${lang === 'zh' ? '这些施工单仍保存在系统中，可以查看或恢复。' : 'These jobs remain stored and can be viewed or restored.'}</p></div><span>${rows.length}</span></div>
    <div class="table-wrap job-archive-table"><table><thead><tr><th>${t('scheduleDate')}</th><th>${t('customer')}</th><th>${t('vehicle')}</th><th>${t('status')}</th><th>${lang === 'zh' ? '删除时间' : 'Deleted at'}</th><th>${lang === 'zh' ? '删除人' : 'Deleted by'}</th><th></th></tr></thead><tbody>
      ${rows.map(job => `<tr><td>${escapeHtml(job.scheduleDate || job.date || '')}</td><td>${escapeHtml(job.customer || '')}<br><span class="note">${escapeHtml(job.phone || '')}</span></td><td>${escapeHtml(job.vehicle || '')}</td><td>${statusPill(job.status)}</td><td>${escapeHtml(formatAppDateTime(job.deletedAt || ''))}</td><td>${escapeHtml(job.deletedBy || '')}</td><td><button class="btn" onclick="openJob('${job.id}')">${lang === 'zh' ? '查看' : 'View'}</button> <button class="btn primary" onclick="restoreDeletedJob('${job.id}')">${lang === 'zh' ? '恢复' : 'Restore'}</button></td></tr>`).join('')}
      ${rows.length ? '' : `<tr><td colspan="7" class="note">${lang === 'zh' ? '没有已删除的施工单。' : 'No deleted jobs.'}</td></tr>`}
    </tbody></table></div>
  </section>`;
}

function installerTable() {
  const payCols = canSeeLabor() ? `<th>${t('mode')}</th><th>${t('tint')}</th><th>${t('ppf')}</th><th>${t('wrap')}</th><th>${t('basePay')}</th><th>${lang === 'zh' ? '月任务积分' : 'Monthly Quota'}</th>` : '';
  const rows = branchScopedRows(state.installers || []);
  return `<div class="table-wrap"><table><thead><tr><th>${t('name')}</th><th>${t('city')}</th><th>${t('skills')}</th>${payCols}<th></th></tr></thead><tbody>
  ${rows.map(x => {
    const payCells = canSeeLabor() ? `<td>${modeName(x.mode)}</td><td>${feeText(x, 'tint')}</td><td>${feeText(x, 'ppf')}</td><td>${feeText(x, 'wrap')}</td><td>${currency.format(Number(x.base || 0))}</td><td>${x.mode === 'basePlus' ? Number(x.baseQuota || 20) : '-'}</td>` : '';
    return `<tr><td>${escapeHtml(x.name)}<br><span class="note">${escapeHtml(x.phone || '')}</span></td><td>${escapeHtml(x.city || '')}</td><td>${escapeHtml(x.skills || '')}</td>${payCells}${actionCell('Installer','installers',x.id)}</tr>`;
  }).join('')}
  </tbody></table></div>`;
}

function priceRuleTable() {
  const costHead = canSeeFinance() ? `<th>${t('materialCost')}</th>` : '';
  return `<div class="table-wrap"><table><thead><tr><th>${t('service')}</th><th>${t('vehicleClass')}</th><th>${t('package')}</th><th>${t('basePrice')}</th>${costHead}<th>${t('hours')}</th><th></th></tr></thead><tbody>
  ${state.priceRules.map(x => `<tr><td>${serviceNames[x.service]}</td><td>${escapeHtml(x.vehicleClass)}</td><td>${escapeHtml(x.package)}</td><td>${currency.format(Number(x.base || 0))}</td>${canSeeFinance() ? `<td>${currency.format(Number(x.materialCost || 0))}</td>` : ''}<td>${x.hours || 0} h</td>${actionCell('PriceRule','priceRules',x.id)}</tr>`).join('')}
  </tbody></table></div>`;
}

function productTable(rows, actions = false, scrollClass = '') {
  const costHead = canSeeFinance() ? `<th>${t('cost')}</th>` : '';
  return `<div class="table-wrap ${escapeHtml(scrollClass)}"><table><thead><tr><th>${t('sku')}</th><th>${lang === 'zh' ? '型号 / 规格' : 'Model / specification'}</th><th>${t('productName')}</th><th>${t('category')}</th><th>${t('stock')}</th>${costHead}<th>${t('wholesalePrice')}</th><th>${lang === 'zh' ? '客户端销售' : 'Portal sales'}</th>${actions ? '<th></th>' : ''}</tr></thead><tbody>
  ${rows.map(p => { const stock = inventoryStockView(p); return `<tr><td>${escapeHtml(p.sku)}</td><td><strong>${escapeHtml(p.model || p.sku)}</strong><br><span class="note">${escapeHtml(p.specification || '—')}</span></td><td>${escapeHtml(p.name)}</td><td>${escapeHtml(p.category)}</td><td>${stockPill({ ...p, qty:stock.qty })} ${Number(stock.qty || 0).toLocaleString()} ${escapeHtml(p.unit)}<br><span class="note inventory-stock-scope">${stock.detail}</span></td>${canSeeFinance() ? `<td>${currency.format(Number(p.cost || 0))}</td>` : ''}<td>${Number(p.wholesale || 0) > 0 ? currency.format(Number(p.wholesale)) : (lang === 'zh' ? '联系业务员' : 'Contact sales')}</td><td>${p.portalVisible === false ? (lang === 'zh' ? '隐藏' : 'Hidden') : p.portalPurchasable === false ? (lang === 'zh' ? '仅展示' : 'View only') : (lang === 'zh' ? '允许购买' : 'Purchasable')}</td>${actions ? actionCell('Product','products',p.id) : ''}</tr>`; }).join('')}
  ${rows.length ? '' : `<tr><td colspan="${actions ? (canSeeFinance() ? 9 : 8) : (canSeeFinance() ? 8 : 7)}" class="note">${lang === 'zh' ? '没有库存商品。' : 'No inventory items.'}</td></tr>`}
  </tbody></table></div>`;
}

function inventoryDisplayQty(product) {
  if (inventoryBranchFilter === 'all') return Number(product?.qty || 0);
  return Number((state.branchInventory || []).find(row => row.sku === product?.sku && String(row.branchId || '') === inventoryBranchFilter)?.qty || 0);
}

function inventoryStockView(product) {
  const qty = inventoryDisplayQty(product);
  const branchQty = branchId => Number((state.branchInventory || []).find(row => row.sku === product?.sku && String(row.branchId || '') === branchId)?.qty || 0);
  if (inventoryBranchFilter === 'las-vegas') return { qty, detail:lang === 'zh' ? '仅拉斯维加斯（LV）库存' : 'Las Vegas (LV) only' };
  if (inventoryBranchFilter === 'los-angeles') return { qty, detail:lang === 'zh' ? '仅洛杉矶（LA）库存' : 'Los Angeles (LA) only' };
  if (inventoryBranchFilter === '') return { qty, detail:lang === 'zh' ? '待确认归属库存' : 'Branch assignment pending' };
  const lv = branchQty('las-vegas');
  const la = branchQty('los-angeles');
  return { qty, detail:`LV ${lv.toLocaleString()} · LA ${la.toLocaleString()}` };
}

function inventoryBranchControls() {
  const options = [
    ['all', lang === 'zh' ? '公司总库存' : 'Company total', lang === 'zh' ? '同时查看 LV + LA' : 'LV + LA together'],
    ['las-vegas', lang === 'zh' ? '拉斯维加斯' : 'Las Vegas', 'LV'],
    ['los-angeles', lang === 'zh' ? '洛杉矶' : 'Los Angeles', 'LA']
  ];
  const hasPending = (state.branchInventory || []).some(row => String(row.branchId || '') === '' && Math.abs(Number(row.qty || 0)) > 0.0001);
  if (hasPending) options.push(['', lang === 'zh' ? '待确认' : 'Pending', lang === 'zh' ? '尚未归属分店' : 'Not assigned']);
  if (!options.some(([id]) => id === inventoryBranchFilter)) inventoryBranchFilter = user?.defaultBranchId || 'all';
  return `<div class="inventory-branch-picker" role="group" aria-label="${lang === 'zh' ? '库存范围' : 'Inventory scope'}">${options.map(([id, label, hint]) => `<button type="button" class="inventory-branch-option ${id === inventoryBranchFilter ? 'active' : ''}" aria-pressed="${id === inventoryBranchFilter ? 'true' : 'false'}" onclick="setInventoryBranch('${escapeJs(id)}')"><strong>${escapeHtml(label)}</strong><span>${escapeHtml(hint)}</span></button>`).join('')}</div>`;
}

function setInventoryBranch(value) {
  inventoryBranchFilter = String(value ?? 'all');
  localStorage.setItem('filmShopCloud.inventoryBranch', inventoryBranchFilter);
  render();
}

function openFilmCutPacks() {
  const zh = lang === 'zh';
  const sources = (state.products || []).filter(product => !product.filmCutPack &&
    /QD(?:110|288|28)(?!\d)/i.test(product.sku) && String(product.unit || '').toLowerCase() === 'roll');
  const title = zh ? '分切 3 米包装' : 'Cut 3 m packs';
  const branchName = id => id === 'las-vegas' ? (zh ? '拉斯维加斯' : 'Las Vegas') : (zh ? '洛杉矶' : 'Los Angeles');
  const select = `<label>${zh ? '原卷 SKU' : 'Source roll SKU'}<select id="filmCutSku"><option value="">${zh ? '请选择原卷型号' : 'Select a roll SKU'}</option>${sources.map(p => `<option value="${escapeHtml(p.sku)}">${escapeHtml(p.sku)} · ${escapeHtml(p.specification)}</option>`).join('')}</select></label>`;
  let preview, requestId;
  openModal(title, `${select}<div id="filmCutPreview" aria-live="polite"></div>`, async () => {
    const rolls = Object.fromEntries(preview.rows.map(row => [row.branchId, Number(document.getElementById(`filmCut-${row.branchId}`).value)]));
    const snapshot = Object.fromEntries(preview.rows.map(row => [row.branchId, row.rolls]));
    const result = await api('/api/inventory-cut-packs/apply', { method: 'POST', body: JSON.stringify({ sku: preview.sku, requestId, rolls, snapshot }) });
    state = result.data;
    broadcastDataChange();
    closeModal();
    render();
    const summary = result.batch.rows.map(row => `${branchName(row.branchId)} ${row.packs} ${zh ? '包' : 'packs'}`).join(' · ');
    showActionFeedback(`${result.batch.packSku} · ${summary}`);
    return { saved: true, feedbackShown: true };
  });
  const picker = document.getElementById('filmCutSku');
  const box = document.getElementById('filmCutPreview');
  const save = document.getElementById('modalSave');
  save.disabled = true;
  save.textContent = zh ? '确认分切入库' : 'Post cut packs';
  picker.onchange = async () => {
    save.disabled = true;
    preview = null;
    box.textContent = '';
    const sku = picker.value;
    if (!sku) return;
    try {
      const plan = await api('/api/inventory-cut-packs/preview', { method: 'POST', body: JSON.stringify({ sku }) });
      if (picker.value !== sku || !picker.isConnected) return;
      preview = plan;
      requestId = crypto.randomUUID();
      box.innerHTML = `<p><strong>${escapeHtml(plan.packSku)}</strong> · ${plan.packsPerRoll} ${zh ? '包／卷' : 'packs per roll'} · ${currency.format(plan.price)} ${zh ? '／包' : 'per pack'}</p>
        <p class="note">${zh ? '按门店填写实际已分切的整卷数量。上限已扣除订单、调拨和标签占用。' : 'Enter rolls physically cut at each branch. The limit protects order, transfer and tagged stock.'}</p>
        ${plan.rows.map(row => `<p><label>${branchName(row.branchId)} · ${zh ? '原卷' : 'rolls'} ${row.rolls} · ${zh ? '可分切' : 'eligible'} ${row.maxRolls} · ${zh ? '整卷标签' : 'Tagged rolls'} ${row.tagged} · ${zh ? '未结订单/预留' : 'Order holds'} ${row.reserved + row.openOrderQty}<input id="filmCut-${row.branchId}" type="number" step="1" min="0" max="${row.maxRolls}" value="${row.suggestedRolls}"></label></p>`).join('')}`;
      save.disabled = !plan.rows.some(row => row.maxRolls > 0);
    } catch (error) {
      if (picker.value === sku) box.textContent = error.message;
    }
  };
}

function inventoryAdjustmentPreviewHtml(preview) {
  const rows = Array.isArray(preview.rows) ? preview.rows : [];
  const blocked = rows.filter(row => row.error);
  const executable = rows.filter(row => !row.error && Math.abs(Number(row.delta || 0)) > 0.0001);
  const branchName = branchId => branchId === 'las-vegas' ? 'LV' : branchId === 'los-angeles' ? 'LA' : branchId;
  const totals = Object.entries(preview.totals || {}).map(([branchId, value]) => `<div><span>${escapeHtml(branchName(branchId))}</span><strong>${Number(value.rows || 0)} ${lang === 'zh' ? '条' : 'rows'} · ${Number(value.netDelta || 0) >= 0 ? '+' : ''}${Number(value.netDelta || 0).toLocaleString()}</strong></div>`).join('');
  const problems = blocked.slice(0, 30).map(row => `<tr><td>${escapeHtml(row.sku || `#${row.rowNumber}`)}</td><td>${escapeHtml(branchName(row.branchId))}</td><td class="bad-text">${escapeHtml(row.error)}</td></tr>`).join('');
  return `<div class="inventory-document-detail">
    <section class="inventory-document-summary"><div><span>${lang === 'zh' ? '批次' : 'Batch'}</span><strong>${escapeHtml(preview.requestId || '—')}</strong></div><div><span>${lang === 'zh' ? '可执行' : 'Executable'}</span><strong>${executable.length}</strong></div><div><span>${lang === 'zh' ? '阻止项' : 'Blocked'}</span><strong class="${blocked.length ? 'bad-text' : 'good-text'}">${blocked.length}</strong></div><div><span>${lang === 'zh' ? '来源' : 'Source'}</span><strong>${escapeHtml(preview.source || '—')}</strong></div></section>
    <section class="inventory-document-section"><h3>${lang === 'zh' ? '分店调整汇总' : 'Branch adjustment totals'}</h3><div class="inventory-detail-grid">${totals}</div></section>
    ${blocked.length ? `<section class="inventory-document-section"><h3>${lang === 'zh' ? '预检未通过，系统不会修改库存' : 'Preview failed; inventory will not change'}</h3><div class="table-wrap"><table><thead><tr><th>SKU</th><th>${lang === 'zh' ? '分店' : 'Branch'}</th><th>${lang === 'zh' ? '原因' : 'Reason'}</th></tr></thead><tbody>${problems}</tbody></table></div></section>` : `<p class="good-text">${lang === 'zh' ? '预检通过。正式执行前系统会自动建立数据库备份；每条差异都会生成可追溯的盘点调整流水。' : 'Preview passed. A database backup and auditable adjustment movements will be created before applying.'}</p>`}
  </div>`;
}

function openInventoryAdjustmentImport() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'application/json,.json';
  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const payload = JSON.parse(await file.text());
      const preview = await api('/api/inventory-adjustments/preview', { method: 'POST', timeoutMs: 120000, body: JSON.stringify(payload) });
      openModal(lang === 'zh' ? '盘点调整预览' : 'Inventory count adjustment preview', inventoryAdjustmentPreviewHtml(preview), async () => {
        if (!preview.ok) return alert(lang === 'zh' ? '预检未通过，不能执行。请先处理红色问题。' : 'Preview failed. Resolve the blocked rows first.');
        const result = await api('/api/inventory-adjustments/apply', { method: 'POST', timeoutMs: 120000, body: JSON.stringify(payload) });
        state = result.data;
        broadcastDataChange();
        closeModal();
        render();
        showActionFeedback(result.alreadyApplied
          ? (lang === 'zh' ? '这个盘点批次已经执行过，系统没有重复调整。' : 'This count batch was already applied; no duplicate changes were made.')
          : (lang === 'zh' ? `盘点调整完成：${result.batch?.rowCount || 0} 条，已建立备份 ${result.batch?.backupFileName || ''}` : `Inventory adjusted: ${result.batch?.rowCount || 0} rows. Backup: ${result.batch?.backupFileName || ''}`));
      });
      const save = document.getElementById('modalSave');
      if (save) {
        save.textContent = lang === 'zh' ? '确认执行盘点调整' : 'Apply adjustments';
        save.disabled = !preview.ok;
      }
    } catch (error) {
      alert(`${lang === 'zh' ? '盘点调整文件读取失败' : 'Could not read adjustment file'}：${error.message}`);
    }
  };
  input.click();
}

function rfidManagementHtml() {
  const preview = rfidCatalogPreview;
  const totals = preview?.totals || {};
  const devices = rfidDeviceRows.map(device => `<tr><td>${escapeHtml(device.deviceId)}</td><td>${escapeHtml(device.name || '—')}</td><td>${escapeHtml(device.branchId || '—')}</td><td>${device.active === false ? (lang === 'zh' ? '已停用' : 'Inactive') : (lang === 'zh' ? '启用' : 'Active')}</td><td>${escapeHtml(formatAppDateTime(device.lastUsedAt) || (lang === 'zh' ? '尚未连接' : 'Never connected'))}</td></tr>`).join('');
  const previewRows = Array.isArray(preview?.rows) ? preview.rows : [];
  const errors = previewRows.filter(row => Array.isArray(row.errors) && row.errors.length);
  return `<div class="inventory-document-detail">
    <section class="inventory-document-section"><h3>${lang === 'zh' ? '洛杉矶 RFID 标签目录' : 'Los Angeles RFID tag catalog'}</h3>
      <p class="note">${lang === 'zh' ? '先选择系统生成的 JSON 对应表并预检；正式导入只保存 EPC 与 SKU 的对应关系，不会增加、扣减或调整任何库存数量。' : 'Choose the generated JSON mapping and preview it first. Applying the mapping only saves EPC-to-SKU links and never changes inventory quantities.'}</p>
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><input id="rfidCatalogFile" type="file" accept="application/json,.json" onchange="previewRfidCatalogFile(this)"><button id="rfidCatalogApplyButton" class="btn primary" type="button" onclick="applyRfidCatalogImport()" ${preview?.ok ? '' : 'disabled'}>${lang === 'zh' ? '确认导入标签对应关系' : 'Apply tag mapping'}</button></div>
      ${preview ? `<div class="inventory-document-summary" style="margin-top:12px"><div><span>${lang === 'zh' ? '批次' : 'Batch'}</span><strong>${escapeHtml(preview.requestId || '—')}</strong></div><div><span>${lang === 'zh' ? '总标签' : 'Total tags'}</span><strong>${Number(totals.input || previewRows.length || 0)}</strong></div><div><span>${lang === 'zh' ? '新增' : 'Create'}</span><strong>${Number(totals.create || 0)}</strong></div><div><span>${lang === 'zh' ? '已存在' : 'Existing'}</span><strong>${Number(totals.unchanged || 0)}</strong></div><div><span>${lang === 'zh' ? '错误' : 'Errors'}</span><strong class="${errors.length ? 'bad-text' : 'good-text'}">${errors.length}</strong></div><div><span>${lang === 'zh' ? '库存变化' : 'Inventory change'}</span><strong class="good-text">0</strong></div></div>${errors.length ? `<p class="bad-text">${escapeHtml(errors.slice(0, 5).map(row => `${row.epc || row.sku || '#'}: ${(row.errors || []).join('、')}`).join('；'))}</p>` : `<p class="good-text">${lang === 'zh' ? '预检通过，可以安全导入。库存数量不会变化。' : 'Preview passed. Safe to apply; inventory quantities will not change.'}</p>`}` : ''}
    </section>
    <section class="inventory-document-section"><h3>${lang === 'zh' ? '扫码枪设备' : 'Scanner devices'}</h3>
      <p class="note">${lang === 'zh' ? '生成6位激活码后，在扫码枪 App 的“设备密钥”窗口直接输入。激活码10分钟内有效、只能成功使用一次。' : 'Generate a 6-digit activation code and enter it in the scanner app. The code expires in 10 minutes and can be used successfully only once.'}</p>
      <div style="display:grid;grid-template-columns:minmax(180px,1fr) minmax(220px,2fr) auto;gap:10px;align-items:end"><label>${lang === 'zh' ? '设备编号' : 'Device ID'}<input id="rfidDeviceId" value="PDA3109-01"></label><label>${lang === 'zh' ? '设备名称' : 'Device name'}<input id="rfidDeviceName" value="洛杉矶扫码枪 PDA3109-01"></label><button class="btn primary" type="button" onclick="createRfidPairingCode()">${lang === 'zh' ? '生成6位激活码' : 'Generate 6-digit code'}</button></div>
      <p style="margin:12px 0 0"><a class="btn" href="/rfid.apk" target="_blank" rel="noopener">${lang === 'zh' ? '下载扫码枪 App v1.0.2（红点条码）' : 'Download scanner app v1.0.2 (red-dot barcode)'}</a></p>
      <div id="rfidOneTimeKey" style="margin-top:12px"></div>
      <div class="table-wrap" style="margin-top:12px"><table><thead><tr><th>${lang === 'zh' ? '设备编号' : 'Device ID'}</th><th>${lang === 'zh' ? '名称' : 'Name'}</th><th>${lang === 'zh' ? '分店' : 'Branch'}</th><th>${lang === 'zh' ? '状态' : 'Status'}</th><th>${lang === 'zh' ? '最后连接' : 'Last used'}</th></tr></thead><tbody>${devices || `<tr><td colspan="5" class="note">${lang === 'zh' ? '尚未建立扫码枪设备。' : 'No scanner device has been enrolled.'}</td></tr>`}</tbody></table></div>
    </section>
  </div>`;
}

async function openRfidManagement() {
  rfidCatalogImportDraft = null;
  rfidCatalogPreview = null;
  try {
    const result = await api('/api/inventory/rfid-devices');
    rfidDeviceRows = Array.isArray(result.devices) ? result.devices : [];
    openModal(lang === 'zh' ? 'RFID扫码枪与标签' : 'RFID scanners & tags', rfidManagementHtml(), closeModal);
    const save = document.getElementById('modalSave');
    if (save) save.textContent = lang === 'zh' ? '关闭' : 'Close';
  } catch (error) { alert(error.message); }
}

function refreshRfidManagementModal() {
  const body = document.getElementById('modalBody');
  if (body) body.innerHTML = rfidManagementHtml();
}

async function previewRfidCatalogFile(input) {
  const file = input?.files?.[0];
  if (!file) return;
  try {
    const payload = JSON.parse(await file.text());
    const preview = await api('/api/inventory/rfid-catalog/preview', { method:'POST', timeoutMs:120000, body:JSON.stringify(payload) });
    rfidCatalogImportDraft = payload;
    rfidCatalogPreview = preview;
    refreshRfidManagementModal();
  } catch (error) {
    rfidCatalogImportDraft = null;
    rfidCatalogPreview = null;
    alert(`${lang === 'zh' ? 'RFID 对应表读取失败' : 'Could not read RFID mapping'}：${error.message}`);
  }
}

async function applyRfidCatalogImport() {
  if (!rfidCatalogImportDraft || !rfidCatalogPreview?.ok) return alert(lang === 'zh' ? '请先选择并通过预检。' : 'Choose a mapping file and pass preview first.');
  const button = document.getElementById('rfidCatalogApplyButton');
  if (button) button.disabled = true;
  try {
    const result = await api('/api/inventory/rfid-catalog/apply', { method:'POST', timeoutMs:120000, body:JSON.stringify(rfidCatalogImportDraft) });
    showActionFeedback(result.alreadyApplied
      ? (lang === 'zh' ? '这个标签批次已经导入过，系统没有重复写入，也没有改变库存。' : 'This tag batch was already imported; nothing was duplicated and inventory was unchanged.')
      : (lang === 'zh' ? `已导入 ${Number(result.batch?.totals?.create || 0)} 个标签对应关系；库存数量未改变。` : `Imported ${Number(result.batch?.totals?.create || 0)} tag mappings; inventory quantities were unchanged.`));
    rfidCatalogPreview = await api('/api/inventory/rfid-catalog/preview', { method:'POST', timeoutMs:120000, body:JSON.stringify(rfidCatalogImportDraft) });
    refreshRfidManagementModal();
  } catch (error) {
    if (button) button.disabled = false;
    alert(error.message);
  }
}

async function createRfidPairingCode() {
  const deviceId = String(document.getElementById('rfidDeviceId')?.value || '').trim();
  const name = String(document.getElementById('rfidDeviceName')?.value || deviceId).trim();
  if (!deviceId) return alert(lang === 'zh' ? '请输入设备编号。' : 'Enter a device ID.');
  try {
    const result = await api('/api/inventory/rfid-devices/pairing-code', { method:'POST', body:JSON.stringify({ deviceId, name, branchId:'los-angeles' }) });
    const keyBox = document.getElementById('rfidOneTimeKey');
    if (keyBox) keyBox.innerHTML = `<div class="safety-note"><strong>${lang === 'zh' ? '扫码枪6位激活码' : '6-digit scanner activation code'}</strong><div style="font-size:42px;font-weight:800;letter-spacing:10px;margin:12px 0">${escapeHtml(result.activationCode || '')}</div><span>${lang === 'zh' ? '请在10分钟内输入扫码枪；成功后立即作废。' : 'Enter this on the scanner within 10 minutes. It expires immediately after successful use.'}</span></div>`;
    const devices = await api('/api/inventory/rfid-devices');
    rfidDeviceRows = Array.isArray(devices.devices) ? devices.devices : [];
    showActionFeedback(lang === 'zh' ? '6位激活码已生成，请在10分钟内输入扫码枪。' : '6-digit code generated. Enter it on the scanner within 10 minutes.');
  } catch (error) { alert(error.message); }
}

function branchTransferTable() {
  const branches = Object.fromEntries(branchOptions(false));
  const rows = state.branchTransfers || [];
  return `<div class="table-wrap"><table><thead><tr><th>${lang === 'zh' ? '调拨单' : 'Transfer'}</th><th>${lang === 'zh' ? '调出' : 'From'}</th><th>${lang === 'zh' ? '调入' : 'To'}</th><th>SKU</th><th>${t('qty')}</th><th>${t('status')}</th><th></th></tr></thead><tbody>${rows.map(row => `<tr><td>${escapeHtml(row.transferNo || '')}<br><span class="note">${escapeHtml(row.date || '')}</span></td><td>${escapeHtml(branches[row.fromBranchId] || row.fromBranchId)}</td><td>${escapeHtml(branches[row.toBranchId] || row.toBranchId)}</td><td>${escapeHtml(row.sku || '')}</td><td>${Number(row.qty || 0).toLocaleString()}${row.actualQty !== undefined ? `<br><span class="note">${lang === 'zh' ? '实收' : 'Received'} ${Number(row.actualQty || 0).toLocaleString()}</span>` : ''}</td><td>${statusPill(row.status)}</td><td>${row.status === '待发货' ? `<button class="btn" onclick="branchTransferAction('${row.id}','ship')">${lang === 'zh' ? '确认发货' : 'Ship'}</button>` : ''}${row.status === '在途' ? `<button class="btn primary" onclick="receiveBranchTransfer('${row.id}',${Number(row.qty || 0)})">${lang === 'zh' ? '确认收货' : 'Receive'}</button>` : ''}</td></tr>`).join('')}${rows.length ? '' : `<tr><td colspan="7" class="note">${lang === 'zh' ? '还没有跨店调拨单。' : 'No branch transfers.'}</td></tr>`}</tbody></table></div>`;
}

function openBranchTransfer() {
  const branches = branchOptions(false);
  openModal(lang === 'zh' ? '新增跨店调拨单' : 'New Branch Transfer', formHtml([
    ['date',t('date'),'date',today()], ['fromBranchId',lang === 'zh' ? '调出分店' : 'From branch','select',user?.defaultBranchId || branches[0]?.[0] || '',branches],
    ['toBranchId',lang === 'zh' ? '调入分店' : 'To branch','select',branches[1]?.[0] || branches[0]?.[0] || '',branches],
    ['sku','SKU','select',state.products?.[0]?.sku || '',(state.products || []).map(product => [product.sku, `${product.sku} · ${product.name || ''}`])],
    ['qty',t('qty'),'number',1], ['note',t('note'),'textarea','',null,'wide']
  ]), async () => {
    try {
      const data = numeric(readForm(['date','fromBranchId','toBranchId','sku','qty','note']), ['qty']);
      state = await api('/api/branch-transfers', { method:'POST', body:JSON.stringify(data) });
      broadcastDataChange(); closeModal(); render();
    } catch (error) { alert(error.message); }
  });
}

async function branchTransferAction(id, action) {
  if (!confirm(lang === 'zh' ? '确定执行这个调拨操作吗？' : 'Confirm this transfer action?')) return;
  try { state = await api(`/api/branch-transfers/${encodeURIComponent(id)}/${action}`, { method:'POST', body:'{}' }); broadcastDataChange(); render(); } catch (error) { alert(error.message); }
}

async function receiveBranchTransfer(id, expectedQty) {
  const input = prompt(lang === 'zh' ? `应收 ${expectedQty}，请输入实际收货数量：` : `Expected ${expectedQty}. Enter actual quantity:`, expectedQty);
  if (input === null) return;
  try { state = await api(`/api/branch-transfers/${encodeURIComponent(id)}/receive`, { method:'POST', body:JSON.stringify({ actualQty:Number(input) }) }); broadcastDataChange(); render(); } catch (error) { alert(error.message); }
}

function stockAlertProducts() {
  return state.products
    .filter(p => Number(p.reorder || 0) > 0 && Number(p.qty || 0) <= Number(p.reorder || 0))
    .sort((a, b) => (Number(a.qty || 0) - Number(a.reorder || 0)) - (Number(b.qty || 0) - Number(b.reorder || 0)));
}

function inventoryAlertTable(actions = true, limit = null, useSearch = false) {
  const rows = (useSearch ? searchedProducts(stockAlertProducts()) : stockAlertProducts()).slice(0, limit || undefined);
  const actionHead = actions && hasPerm('inventoryEdit') ? '<th></th>' : '';
  return `<div class="table-wrap"><table><thead><tr><th>${t('sku')}</th><th>${t('productName')}</th><th>${t('category')}</th><th>${t('stock')}</th><th>${t('minStock')}</th><th>${t('reorderQty')}</th><th>${t('location')}</th>${actionHead}</tr></thead><tbody>
  ${rows.map(p => {
    const qty = Number(p.qty || 0);
    const reorder = Number(p.reorder || 0);
    const reorderQty = Math.max(reorder - qty, 0);
    const action = actions && hasPerm('inventoryEdit') ? `<td><button class="btn" onclick="openMovementForSku('${escapeJs(p.sku)}','in',${reorderQty || 1})">${lang === 'zh' ? '补货入库' : 'Restock'}</button></td>` : '';
    return `<tr><td>${escapeHtml(p.sku)}</td><td>${escapeHtml(p.name)}</td><td>${escapeHtml(p.category)}</td><td>${stockPill(p)} ${qty.toLocaleString()} ${escapeHtml(p.unit || '')}</td><td>${reorder.toLocaleString()} ${escapeHtml(p.unit || '')}</td><td>${reorderQty.toLocaleString()} ${escapeHtml(p.unit || '')}</td><td>${escapeHtml(p.location || '')}</td>${action}</tr>`;
  }).join('')}
  ${rows.length ? '' : `<tr><td colspan="${actions && hasPerm('inventoryEdit') ? 8 : 7}" class="note">${t('noStockAlerts')}</td></tr>`}
  </tbody></table></div>`;
}

function salesOrderIsFullyPaidForStockOut(order) {
  const calc = orderCalc(order);
  const paymentStatus = String(order.paymentStatus || '').trim().toLowerCase();
  const status = String(order.status || '').trim();
  if (calc.total <= 0) return ['已付清', '已付款', '待出库', '已付款待出库'].includes(status);
  return Number(order.paid || 0) + 0.001 >= calc.total || ['paid', '已收清', '已付清', '已付款'].includes(paymentStatus);
}

function salesOrderHasPhysicalStock(order) {
  return salesOrderLineItems(order).some(line => !isCustomPrintedFilmSku(line.item));
}

function salesOrderHasCompleteStockOutForUi(order) {
  const lines = salesOrderLineItems(order).filter(line => !isCustomPrintedFilmSku(line.item));
  return Boolean(lines.length) && lines.every(line => {
    const shipped = (state.movements || []).filter(row => !row.reversedAt && row.type === 'out' && row.salesOrderId === order.id && String(row.sku) === line.item)
      .reduce((sum, row) => sum + Number(row.qty || 0), 0);
    return shipped + 0.001 >= Number(line.qty || 0);
  });
}

function pendingStockOutOrders() {
  const finished = new Set(['已出库', 'shipped', 'delivered', 'completed', '已完成', '已取消', '取消', 'canceled', 'cancelled', '已退款', 'refunded']);
  return sortByDateDesc((state.salesOrders || []).filter(order => {
    if (finished.has(String(order.status || '').trim().toLowerCase())) return false;
    if (!salesOrderHasPhysicalStock(order) || salesOrderHasCompleteStockOutForUi(order) || !salesOrderIsFullyPaidForStockOut(order)) return false;
    return true;
  }));
}

function inventoryDocumentSearchBox(type) {
  const values = { pending:pendingStockOutSearch, out:stockOutDocumentSearch, in:stockInDocumentSearch };
  const placeholder = type === 'pending'
    ? (lang === 'zh' ? '搜索销售单号、客户、电话、商品、业务员或分店…' : 'Search order, customer, phone, item, sales rep, or branch…')
    : (lang === 'zh' ? '搜索单号、销售单、客户、SKU、备注、操作人或分店…' : 'Search document, order, customer, SKU, note, operator, or branch…');
  return `<div class="inventory-document-search"><input value="${escapeHtml(values[type] || '')}" oninput="setInventoryDocumentSearch('${type}',this.value)" placeholder="${placeholder}" autocomplete="off"><span>${lang === 'zh' ? '整行可点击查看完整单据' : 'Click any row for the full document'}</span></div>`;
}

function setInventoryDocumentSearch(type, value) {
  if (type === 'pending') pendingStockOutSearch = value;
  else if (type === 'out') stockOutDocumentSearch = value;
  else stockInDocumentSearch = value;
  const container = document.getElementById(`inventoryDocumentResults-${type}`);
  if (container) container.outerHTML = type === 'pending' ? pendingStockOutTable() : movementTable(type);
}

function branchInventoryQtyForUi(sku, branchId) {
  const product = (state.products || []).find(row => String(row.sku) === String(sku));
  const row = (state.branchInventory || []).find(item => String(item.sku) === String(sku) && String(item.branchId || '') === String(branchId || ''));
  return branchId ? Number(row?.qty || 0) : Number(product?.qty || 0);
}

function stockOutLineReconciliation(order, branchId) {
  return salesOrderLineItems(order).filter(line => !isCustomPrintedFilmSku(line.item)).map(line => {
    const shipped = (state.movements || []).filter(row => !row.reversedAt && row.type === 'out' && row.salesOrderId === order.id && String(row.sku) === line.item)
      .reduce((sum, row) => sum + Number(row.qty || 0), 0);
    const ordered = Number(line.qty || 0);
    const pending = Math.max(0, ordered - shipped);
    const stock = branchInventoryQtyForUi(line.item, branchId);
    return { ...line, ordered, shipped, pending, stock, after:stock - pending, ready:stock + 0.001 >= pending };
  });
}

function orderCustomerDetails(order) {
  const portal = (state.portalCustomers || []).find(row => row.id === order.portalCustomerId);
  return {
    name:order.customer || portal?.businessName || '—',
    contact:order.recipientName || order.customerContact || portal?.contactName || '—',
    phone:order.customerPhone || portal?.phone || '—',
    email:order.customerEmail || portal?.email || '—',
    address:order.customerAddress || portal?.address || '—'
  };
}

function pendingStockOutTable() {
  const key = normalizeSearchText(pendingStockOutSearch);
  const rows = pendingStockOutOrders().filter(order => {
    if (!key) return true;
    const customer = orderCustomerDetails(order);
    return [order.orderNo, order.id, order.date, customer.name, customer.contact, customer.phone, customer.email, customer.address, order.salesRep, order.preparedBy, salesOrderItemsSummary(order), order.branchId]
      .map(normalizeSearchText).join('|').includes(key);
  });
  return `<div id="inventoryDocumentResults-pending" class="table-wrap inventory-document-table-scroll"><table class="pending-stockout-table"><thead><tr><th>${lang === 'zh' ? '销售单号' : 'Sales order'}</th><th>${t('customer')}</th><th>${lang === 'zh' ? '商品明细' : 'Items'}</th><th>${lang === 'zh' ? '付款' : 'Payment'}</th><th>${lang === 'zh' ? '库存对照' : 'Stock check'}</th><th>${lang === 'zh' ? '出库分店' : 'Warehouse'}</th><th>${lang === 'zh' ? '操作' : 'Action'}</th></tr></thead><tbody>
  ${rows.map(order => {
    const calc = orderCalc(order);
    const branchId = String(order.branchId || order.fulfillmentBranchIds?.[0] || defaultBranchId());
    const branch = Object.fromEntries(branchOptions(false))[branchId] || branchId || '—';
    const items = salesOrderLineItems(order).filter(line => !isCustomPrintedFilmSku(line.item)).map(line => `${escapeHtml(line.item)} × ${Number(line.qty || 0).toLocaleString()}`).join('<br>');
    const compare = stockOutLineReconciliation(order, branchId);
    const ready = compare.every(line => line.ready);
    return `<tr class="click-row" onclick="openPendingStockOutDocument('${escapeJs(order.id)}')"><td><strong>${escapeHtml(order.orderNo || order.id)}</strong><br><span class="note">${escapeHtml(order.date || '')}</span></td><td><strong>${escapeHtml(order.customer || '')}</strong><br><span class="note">${escapeHtml(order.customerPhone || order.recipientName || '')}</span></td><td>${items}</td><td><span class="pill good">${lang === 'zh' ? '已付清' : 'Paid'}</span><br><span class="note">${currency.format(Number(order.paid || 0))} / ${currency.format(calc.total)}</span></td><td><span class="pill ${ready ? 'good' : 'bad'}">${ready ? (lang === 'zh' ? '库存充足' : 'Ready') : (lang === 'zh' ? '库存不足' : 'Short')}</span></td><td>${escapeHtml(branch)}</td><td>${hasPerm('inventoryEdit') ? `<button class="btn primary stockout-confirm" onclick="event.stopPropagation();openPendingStockOutDocument('${escapeJs(order.id)}')">${lang === 'zh' ? '核对并出库' : 'Review & ship'}</button>` : `<button class="btn" onclick="event.stopPropagation();openPendingStockOutDocument('${escapeJs(order.id)}')">${lang === 'zh' ? '查看' : 'View'}</button>`}</td></tr>`;
  }).join('')}
  ${rows.length ? '' : `<tr><td colspan="7" class="note">${lang === 'zh' ? '目前没有符合搜索条件、已付清并等待出库的销售单。' : 'No matching paid sales orders are awaiting stock-out.'}</td></tr>`}
  </tbody></table></div>`;
}

function stockOutComparisonHtml(order, branchId) {
  const rows = stockOutLineReconciliation(order, branchId);
  return `<section class="inventory-reconciliation"><div class="inventory-reconciliation-head"><div><h3>${lang === 'zh' ? '订单与库存对照' : 'Order / Inventory Reconciliation'}</h3><p>${lang === 'zh' ? '逐项核对订单数量、已出库数量、当前分店库存和本次出库后余量。' : 'Compare ordered, shipped, branch stock, and post-shipment quantity.'}</p></div><span class="pill ${rows.every(row => row.ready) ? 'good' : 'bad'}">${rows.every(row => row.ready) ? (lang === 'zh' ? '可以整单出库' : 'Ready to ship') : (lang === 'zh' ? '库存不足，禁止出库' : 'Insufficient stock')}</span></div><div class="table-wrap"><table><thead><tr><th>SKU</th><th>${lang === 'zh' ? '订单数量' : 'Ordered'}</th><th>${lang === 'zh' ? '已出库' : 'Shipped'}</th><th>${lang === 'zh' ? '本次待出库' : 'Pending'}</th><th>${lang === 'zh' ? '当前库存' : 'Stock'}</th><th>${lang === 'zh' ? '出库后' : 'After'}</th><th>${lang === 'zh' ? '结果' : 'Result'}</th></tr></thead><tbody>${rows.map(row => `<tr><td><strong>${escapeHtml(row.item)}</strong></td><td>${row.ordered.toLocaleString()}</td><td>${row.shipped.toLocaleString()}</td><td>${row.pending.toLocaleString()}</td><td>${row.stock.toLocaleString()}</td><td>${row.after.toLocaleString()}</td><td><span class="pill ${row.ready ? 'good' : 'bad'}">${row.ready ? (lang === 'zh' ? '通过' : 'Pass') : (lang === 'zh' ? '不足' : 'Short')}</span></td></tr>`).join('')}</tbody></table></div></section>`;
}

function orderWarehouseOptions(order, selected) {
  const allowed = Array.isArray(order.fulfillmentBranchIds) && order.fulfillmentBranchIds.length ? order.fulfillmentBranchIds.map(String) : [];
  return branchOptions(false).filter(([id]) => !allowed.length || allowed.includes(String(id))).map(([id, label]) => `<option value="${escapeHtml(id)}" ${String(id) === String(selected) ? 'selected' : ''}>${escapeHtml(label)}</option>`).join('');
}

function openPendingStockOutDocument(orderId) {
  const order = (state.salesOrders || []).find(row => row.id === orderId);
  if (!order) return alert(lang === 'zh' ? '找不到这张销售单。' : 'Sales order not found.');
  const calc = orderCalc(order);
  const customer = orderCustomerDetails(order);
  const branchId = String(order.branchId || order.fulfillmentBranchIds?.[0] || defaultBranchId());
  const html = `<div class="inventory-document-detail">
    <section class="inventory-document-summary"><div><span>${lang === 'zh' ? '销售单号' : 'Sales order'}</span><strong>${escapeHtml(order.orderNo || order.id)}</strong></div><div><span>${lang === 'zh' ? '订单日期' : 'Date'}</span><strong>${escapeHtml(order.date || '—')}</strong></div><div><span>${lang === 'zh' ? '付款状态' : 'Payment'}</span><strong class="good-text">${lang === 'zh' ? '已付清' : 'Paid in full'}</strong></div><div><span>${lang === 'zh' ? '应收 / 已收 / 欠款' : 'Total / Paid / Balance'}</span><strong>${currency.format(calc.total)} / ${currency.format(Number(order.paid || 0))} / ${currency.format(Math.max(0, calc.balance))}</strong></div></section>
    <section class="inventory-document-section"><h3>${lang === 'zh' ? '客户与收货资料' : 'Customer & Delivery'}</h3><div class="inventory-detail-grid"><div><span>${lang === 'zh' ? '客户 / 公司' : 'Customer / Company'}</span><strong>${escapeHtml(customer.name)}</strong></div><div><span>${lang === 'zh' ? '收货人' : 'Recipient'}</span><strong>${escapeHtml(customer.contact)}</strong></div><div><span>${lang === 'zh' ? '电话' : 'Phone'}</span><strong>${escapeHtml(customer.phone)}</strong></div><div><span>${lang === 'zh' ? '邮箱' : 'Email'}</span><strong>${escapeHtml(customer.email)}</strong></div><div class="wide"><span>${lang === 'zh' ? '收货地址' : 'Address'}</span><strong>${escapeHtml(customer.address)}</strong></div><div><span>${lang === 'zh' ? '销售员' : 'Sales rep'}</span><strong>${escapeHtml(order.salesRep || '—')}</strong></div><div><span>${lang === 'zh' ? '制表人' : 'Prepared by'}</span><strong>${escapeHtml(order.preparedBy || '—')}</strong></div></div></section>
    <section class="inventory-document-section"><label>${lang === 'zh' ? '实际出库分店' : 'Shipping warehouse'}<select id="stockOutBranch" onchange="refreshPendingStockOutComparison('${escapeJs(order.id)}',this.value)">${orderWarehouseOptions(order, branchId)}</select></label><div id="stockOutComparison">${stockOutComparisonHtml(order, branchId)}</div></section>
    ${order.notes ? `<section class="inventory-document-section"><h3>${lang === 'zh' ? '订单备注' : 'Order notes'}</h3><p>${escapeHtml(order.notes)}</p></section>` : ''}
  </div>`;
  openModal(lang === 'zh' ? '待出库单核对' : 'Pending Stock-out Review', html, async () => {
    const selectedBranch = document.getElementById('stockOutBranch')?.value || branchId;
    await confirmSalesOrderStockOut(order.id, selectedBranch, order.orderNo || order.id, document.getElementById('modalSave'), true);
  });
  const save = document.getElementById('modalSave');
  save.textContent = lang === 'zh' ? '确认整单出库' : 'Confirm full stock-out';
  save.hidden = !hasPerm('inventoryEdit');
  save.onclick = () => {
    const selectedBranch = document.getElementById('stockOutBranch')?.value || branchId;
    confirmSalesOrderStockOut(order.id, selectedBranch, order.orderNo || order.id, save, true);
  };
}

function refreshPendingStockOutComparison(orderId, branchId) {
  const order = (state.salesOrders || []).find(row => row.id === orderId);
  const target = document.getElementById('stockOutComparison');
  if (order && target) target.innerHTML = stockOutComparisonHtml(order, branchId);
}

async function confirmSalesOrderStockOut(orderId, branchId, orderNo, button, closeAfter = false) {
  if (!confirm(lang === 'zh'
    ? `确认将销售单 ${orderNo} 整单出库吗？\n确认后会立即扣减库存，不能重复出库。`
    : `Ship sales order ${orderNo}? Inventory will be deducted immediately and cannot be deducted twice.`)) return;
  if (button) { button.disabled = true; button.textContent = lang === 'zh' ? '正在出库…' : 'Processing…'; }
  try {
    state = await api(`/api/sales-orders/${encodeURIComponent(orderId)}/ship`, { method:'POST', body:JSON.stringify({ branchId }) });
    broadcastDataChange();
    showActionFeedback(lang === 'zh' ? `销售单 ${orderNo} 已确认出库，库存已扣减` : `Sales order ${orderNo} shipped and inventory deducted`);
    if (closeAfter) closeModal();
    render();
  } catch (error) {
    if (button) { button.disabled = false; button.textContent = lang === 'zh' ? '确认出库' : 'Confirm stock-out'; }
    showActionFeedback(`${lang === 'zh' ? '出库失败：' : 'Stock-out failed: '}${error.message}`, 'error');
    alert(error.message);
  }
}

function movementTable(type = '') {
  const rawRows = sortByDateDesc((state.movements || []).filter(row => !type || row.type === type)).slice(0, 200);
  const search = normalizeSearchText(type === 'out' ? stockOutDocumentSearch : stockInDocumentSearch);
  const canReverse = hasPerm('inventoryEdit');
  if (type === 'out') {
    const groups = new Map();
    rawRows.forEach(m => {
      const key = m.shipmentId || m.salesOrderId || m.id;
      if (!groups.has(key)) groups.set(key, { key, rows:[], first:m });
      groups.get(key).rows.push(m);
    });
    const rows = [...groups.values()].filter(group => {
      if (!search) return true;
      const order = (state.salesOrders || []).find(row => row.id === group.first.salesOrderId);
      return [group.first.shipmentNo, group.first.salesOrderNo, group.first.salesOrderId, group.first.date, group.first.createdBy, group.first.note, order?.customer, order?.customerPhone, order?.salesRep, ...group.rows.map(row => row.sku)].map(normalizeSearchText).join('|').includes(search);
    });
    return `<div id="inventoryDocumentResults-out" class="table-wrap inventory-document-table-scroll"><table><thead><tr><th>${lang === 'zh' ? '出库单号' : 'Stock-out No.'}</th><th>${lang === 'zh' ? '销售单号' : 'Sales order'}</th><th>${t('date')}</th><th>${t('customer')}</th><th>${lang === 'zh' ? '商品明细' : 'Items'}</th><th>${lang === 'zh' ? '出库数量' : 'Quantity'}</th><th>${lang === 'zh' ? '操作人' : 'Operator'}</th></tr></thead><tbody>${rows.map(group => {
      const m = group.first;
      const order = (state.salesOrders || []).find(row => row.id === m.salesOrderId);
      const documentNo = m.shipmentNo || m.salesOrderNo || m.salesOrderId || '—';
      const items = group.rows.map(row => `${escapeHtml(row.sku)} × ${Number(row.qty || 0).toLocaleString()}`).join('<br>');
      const qty = group.rows.reduce((sum, row) => sum + Number(row.qty || 0), 0);
      return `<tr class="click-row" onclick="openStockOutDocument('${escapeJs(group.key)}')"><td><strong>${escapeHtml(documentNo)}</strong></td><td>${escapeHtml(order?.orderNo || m.salesOrderNo || m.salesOrderId || '—')}</td><td>${escapeHtml(m.date || '')}</td><td><strong>${escapeHtml(order?.customer || '—')}</strong><br><span class="note">${escapeHtml(order?.customerPhone || '')}</span></td><td>${items}</td><td>${qty.toLocaleString()}</td><td>${escapeHtml(m.createdBy || '—')}</td></tr>`;
    }).join('')}${rows.length ? '' : `<tr><td colspan="7" class="note">${lang === 'zh' ? '还没有符合条件的出库单。' : 'No matching stock-out documents.'}</td></tr>`}</tbody></table></div>`;
  }
  const rows = rawRows.filter(m => !search || [m.receiptNo, m.id, m.date, m.sku, m.note, m.createdBy, m.branchId].map(normalizeSearchText).join('|').includes(search));
  return `<div id="inventoryDocumentResults-in" class="table-wrap inventory-document-table-scroll"><table><thead><tr><th>${lang === 'zh' ? '入库单号' : 'Stock-in No.'}</th><th>${t('date')}</th><th>${t('sku')}</th><th>${t('qty')}</th><th>${lang === 'zh' ? '分店' : 'Branch'}</th><th>${t('note')}</th>${canReverse ? '<th></th>' : ''}</tr></thead><tbody>
  ${rows.map(m => {
    const reversed = Boolean(m.reversedAt);
    const note = reversed
      ? `${escapeHtml(m.note || '')}${m.note ? '<br>' : ''}<span class="note">${lang === 'zh' ? '误操作已撤销，库存已同步修正' : 'Mistaken entry reversed; stock corrected'}</span>`
      : escapeHtml(m.note || '');
    const action = canReverse
      ? `<td>${m.type === 'in' && !reversed ? `<button class="btn" onclick="event.stopPropagation();reverseMovement('${escapeJs(m.id)}','${escapeJs(m.sku)}',${Number(m.qty || 0)})">${lang === 'zh' ? '撤销误入库' : 'Reverse mistaken entry'}</button>` : ''}</td>`
      : '';
    const documentNo = m.receiptNo || `RK-${String(m.id || '').slice(0, 8).toUpperCase()}`;
    const branch = Object.fromEntries(branchOptions(false))[m.branchId] || m.branchId || '—';
    return `<tr class="click-row" onclick="openStockInDocument('${escapeJs(m.id)}')"><td><strong>${escapeHtml(documentNo)}</strong>${reversed ? `<br><span class="pill">${lang === 'zh' ? '已撤销' : 'Reversed'}</span>` : ''}</td><td>${escapeHtml(m.date || '')}</td><td>${escapeHtml(m.sku)}</td><td>${Number(m.qty || 0).toLocaleString()}</td><td>${escapeHtml(branch)}</td><td>${note}</td>${action}</tr>`;
  }).join('')}
  ${rows.length ? '' : `<tr><td colspan="${canReverse ? 7 : 6}" class="note">${lang === 'zh' ? '还没有符合条件的入库单。' : 'No matching stock-in records.'}</td></tr>`}
  </tbody></table></div>`;
}

function openStockOutDocument(groupKey) {
  const movements = (state.movements || []).filter(row => row.type === 'out' && String(row.shipmentId || row.salesOrderId || row.id) === String(groupKey));
  const first = movements[0];
  if (!first) return;
  const order = (state.salesOrders || []).find(row => row.id === first.salesOrderId);
  const calc = order ? orderCalc(order) : { total:0, balance:0 };
  const customer = order ? orderCustomerDetails(order) : { name:'—', contact:'—', phone:'—', email:'—', address:'—' };
  const branch = Object.fromEntries(branchOptions(false))[first.branchId] || first.branchId || '—';
  const rows = movements.map(row => `<tr><td>${escapeHtml(row.sku)}</td><td>${Number(row.qty || 0).toLocaleString()}</td><td>${escapeHtml(row.note || '')}</td></tr>`).join('');
  openModal(lang === 'zh' ? '出库单详情与对照' : 'Stock-out Detail & Reconciliation', `<div class="inventory-document-detail"><section class="inventory-document-summary"><div><span>${lang === 'zh' ? '出库单号' : 'Stock-out No.'}</span><strong>${escapeHtml(first.shipmentNo || first.salesOrderNo || first.salesOrderId || first.id)}</strong></div><div><span>${lang === 'zh' ? '销售单号' : 'Sales order'}</span><strong>${escapeHtml(order?.orderNo || first.salesOrderNo || first.salesOrderId || '—')}</strong></div><div><span>${lang === 'zh' ? '出库日期 / 分店' : 'Date / Warehouse'}</span><strong>${escapeHtml(first.date || '—')} · ${escapeHtml(branch)}</strong></div><div><span>${lang === 'zh' ? '操作人' : 'Operator'}</span><strong>${escapeHtml(first.createdBy || order?.shippedBy || '—')}</strong></div></section><section class="inventory-document-section"><h3>${lang === 'zh' ? '客户与付款对照' : 'Customer & Payment'}</h3><div class="inventory-detail-grid"><div><span>${lang === 'zh' ? '客户 / 公司' : 'Customer'}</span><strong>${escapeHtml(customer.name)}</strong></div><div><span>${lang === 'zh' ? '收货人 / 电话' : 'Recipient / Phone'}</span><strong>${escapeHtml(customer.contact)} · ${escapeHtml(customer.phone)}</strong></div><div><span>${lang === 'zh' ? '订单总额' : 'Order total'}</span><strong>${currency.format(calc.total)}</strong></div><div><span>${lang === 'zh' ? '已收 / 欠款' : 'Paid / Balance'}</span><strong>${currency.format(Number(order?.paid || 0))} / ${currency.format(Math.max(0, calc.balance))}</strong></div><div class="wide"><span>${lang === 'zh' ? '收货地址' : 'Address'}</span><strong>${escapeHtml(customer.address)}</strong></div></div></section><section class="inventory-document-section"><h3>${lang === 'zh' ? '实际出库明细' : 'Actual Stock-out Items'}</h3><div class="table-wrap"><table><thead><tr><th>SKU</th><th>${lang === 'zh' ? '数量' : 'Quantity'}</th><th>${lang === 'zh' ? '流水备注' : 'Ledger note'}</th></tr></thead><tbody>${rows}</tbody></table></div></section></div>`, closeModal);
  document.getElementById('modalSave').textContent = lang === 'zh' ? '关闭' : 'Close';
  const cancel = document.querySelector('.dialog footer .btn[onclick="closeModal()"]');
  if (cancel) cancel.hidden = true;
}

function openStockInDocument(movementId) {
  const m = (state.movements || []).find(row => row.id === movementId);
  if (!m) return;
  const product = (state.products || []).find(row => row.sku === m.sku);
  const branch = Object.fromEntries(branchOptions(false))[m.branchId] || m.branchId || '—';
  openModal(lang === 'zh' ? '入库单详情' : 'Stock-in Detail', `<div class="inventory-document-detail"><section class="inventory-document-summary"><div><span>${lang === 'zh' ? '入库单号' : 'Stock-in No.'}</span><strong>${escapeHtml(m.receiptNo || `RK-${String(m.id || '').slice(0, 8).toUpperCase()}`)}</strong></div><div><span>${lang === 'zh' ? '日期 / 分店' : 'Date / Branch'}</span><strong>${escapeHtml(m.date || '—')} · ${escapeHtml(branch)}</strong></div><div><span>SKU</span><strong>${escapeHtml(m.sku || '—')}</strong></div><div><span>${lang === 'zh' ? '入库数量' : 'Quantity'}</span><strong>${Number(m.qty || 0).toLocaleString()} ${escapeHtml(product?.unit || '')}</strong></div></section><section class="inventory-document-section"><div class="inventory-detail-grid"><div><span>${lang === 'zh' ? '商品名称' : 'Product'}</span><strong>${escapeHtml(product?.name || '—')}</strong></div><div><span>${lang === 'zh' ? '型号 / 规格' : 'Model / Spec'}</span><strong>${escapeHtml(product?.model || m.sku || '—')} · ${escapeHtml(product?.specification || '—')}</strong></div><div><span>${lang === 'zh' ? '操作人' : 'Operator'}</span><strong>${escapeHtml(m.createdBy || '—')}</strong></div><div><span>${lang === 'zh' ? '状态' : 'Status'}</span><strong>${m.reversedAt ? (lang === 'zh' ? '已撤销' : 'Reversed') : (lang === 'zh' ? '已入库' : 'Received')}</strong></div><div class="wide"><span>${lang === 'zh' ? '备注' : 'Note'}</span><strong>${escapeHtml(m.note || '—')}</strong></div></div></section></div>`, closeModal);
  document.getElementById('modalSave').textContent = lang === 'zh' ? '关闭' : 'Close';
  const cancel = document.querySelector('.dialog footer .btn[onclick="closeModal()"]');
  if (cancel) cancel.hidden = true;
}

function workshopStockQty(sku, branchId = '') {
  return (state.workshopMovements || [])
    .filter(movement => String(movement.sku || '') === String(sku || '') && (!branchId || String(movement.branchId || '') === String(branchId)))
    .reduce((sum, movement) => {
      const qty = Number(movement.qty || 0);
      if (movement.type === 'transfer') return sum + qty;
      if (movement.type === 'consume') return sum - qty;
      return sum;
    }, 0);
}

function workshopStockRows() {
  const branchId = inventoryBranchFilter !== 'all' ? inventoryBranchFilter : '';
  const touched = new Set((state.workshopMovements || []).filter(movement => !branchId || movement.branchId === branchId).map(movement => movement.sku).filter(Boolean));
  return (state.products || [])
    .map(product => ({ product, workshopQty: workshopStockQty(product.sku, branchId), touched: touched.has(product.sku) }))
    .filter(row => row.workshopQty > 0 || row.touched)
    .sort((a, b) => b.workshopQty - a.workshopQty || String(a.product.sku).localeCompare(String(b.product.sku)));
}

function workshopStockTable() {
  const rows = workshopStockRows();
  return `<div class="table-wrap"><table><thead><tr><th>${t('sku')}</th><th>${t('productName')}</th><th>${t('category')}</th><th>${t('mainWarehouseStock')}</th><th>${t('workshopCurrentStock')}</th></tr></thead><tbody>
  ${rows.map(row => `<tr><td>${escapeHtml(row.product.sku)}</td><td>${escapeHtml(row.product.name || '')}</td><td>${escapeHtml(row.product.category || '')}</td><td>${Number(row.product.qty || 0).toLocaleString()} ${escapeHtml(row.product.unit || '')}</td><td><span class="pill ${row.workshopQty > 0 ? 'good' : 'warn'}">${Number(row.workshopQty || 0).toLocaleString()} ${t('meter')}</span></td></tr>`).join('')}
  ${rows.length ? '' : `<tr><td colspan="5" class="note">${lang === 'zh' ? '贴膜间还没有库存。点击“领料到贴膜间”开始登记。' : 'No workshop stock yet. Use Issue to Workshop to start.'}</td></tr>`}
  </tbody></table></div>`;
}

function workshopMovementTypeName(type) {
  if (type === 'transfer') return `<span class="pill good">${t('workshopTransfer')}</span>`;
  if (type === 'consume') return `<span class="pill warn">${t('workshopConsume')}</span>`;
  return escapeHtml(type || '');
}

function workshopMovementTable() {
  const rows = sortByDateDesc(state.workshopMovements || []).slice(0, 80);
  return `<div class="table-wrap"><table><thead><tr><th>${t('date')}</th><th>${t('sku')}</th><th>${t('type')}</th><th>${t('qtyMeters')}</th><th>${t('operator')}</th><th>${t('workshopUsage')}</th><th>${t('note')}</th></tr></thead><tbody>
  ${rows.map(movement => `<tr><td>${escapeHtml(movement.date || '')}</td><td>${escapeHtml(movement.sku || '')}</td><td>${workshopMovementTypeName(movement.type)}</td><td>${Number(movement.qty || 0).toLocaleString()} ${t('meter')}</td><td>${escapeHtml(movement.operator || movement.createdBy || '')}</td><td>${escapeHtml(movement.jobCustomer || '')}</td><td>${escapeHtml(movement.note || '')}</td></tr>`).join('')}
  ${rows.length ? '' : `<tr><td colspan="7" class="note">${lang === 'zh' ? '还没有贴膜间库存流水。' : 'No workshop inventory movements yet.'}</td></tr>`}
  </tbody></table></div>`;
}

function salesOrderTable() {
  const query = ['owner', 'manager'].includes(user?.role) ? normalizeSearchText(salesOrderSearch) : '';
  const rows = sortByDateDesc(branchScopedRows(state.salesOrders || [])).filter(order => !query || [
    order.orderNo, order.date, order.type, salesOrderTypeName(order.type), order.customer, order.customerAddress, order.customerContact,
    order.salesRep, order.preparedBy, salesOrderItemsSummary(order), order.paymentMethod,
    paymentMethodName(order.paymentMethod || ''), order.shipping, order.trackingNo, order.status
  ].map(normalizeSearchText).join('|').includes(query));
  return `<div class="table-wrap sales-order-table-wrap"><table class="sales-order-table"><thead><tr><th>${lang === 'zh' ? '订单号' : 'Order No.'}</th><th>${t('date')}</th><th>${t('type')}</th><th>${t('customer')}</th><th>${t('orderSalesRep')}</th><th>${t('preparedBy')}</th><th>${t('item')}</th><th>${t('qty')}</th><th>${lang === 'zh' ? '总额' : 'Total'}</th><th>${t('paid')}</th><th>${t('paymentMethod')}</th><th>${t('balance')}</th><th>${t('status')}</th><th></th></tr></thead><tbody>
  ${rows.map(o => { const c = orderCalc(o); return `<tr class="${o.portalNew || o.portalCustomerUnread ? 'portal-new-order' : ''}"><td><strong>${escapeHtml(o.orderNo || '—')}</strong></td><td>${o.date}${o.portalNew ? '<span class="portal-new-badge">客户新单</span>' : o.portalCustomerUnread ? '<span class="portal-new-badge">新留言</span>' : o.portalSource ? '<span class="pill info">客户客户端</span>' : ''}</td><td>${salesOrderTypeName(o.type)}</td><td>${escapeHtml(o.customer)}</td><td>${escapeHtml(o.salesRep || '')}</td><td>${escapeHtml(o.preparedBy || '')}</td><td class="sales-order-items-cell">${escapeHtml(salesOrderItemsSummary(o))}</td><td>${salesOrderTotalQty(o)}</td><td>${currency.format(c.total)}</td><td>${currency.format(Number(o.paid || 0))}</td><td>${escapeHtml(paymentMethodName(o.paymentMethod || ''))}</td><td>${currency.format(c.balance)}</td><td>${statusPill(o.status)}</td>${actionCell('SalesOrder','salesOrders',o.id)}</tr>`; }).join('')}
  ${rows.length ? '' : `<tr><td colspan="14" class="note">${lang === 'zh' ? '没有找到匹配的零售批发订单。' : 'No matching retail / wholesale orders.'}</td></tr>`}
  </tbody></table></div>`;
}

function updateSalesOrderSearch(value) {
  salesOrderSearch = String(value || '');
  const container = document.getElementById('salesOrderTableContainer');
  if (container) {
    container.innerHTML = salesOrderTable();
    enhanceEditableTableRows(container);
  }
}

function retailWholesaleSalesTable(orders = []) {
  const retailWholesaleOrders = (orders || []).filter(order => {
    const status = String(order.status || '').trim().toLowerCase();
    return !['已取消', '取消', 'canceled', 'cancelled'].includes(status);
  });
  const groups = new Map();
  retailWholesaleOrders.forEach(order => {
    const customer = String(order.customer || '').trim() || (lang === 'zh' ? '未填写客户' : 'Unspecified customer');
    const key = normalizeCustomerLookupText(customer) || customer;
    if (!groups.has(key)) groups.set(key, { customer, orderCount: 0, qty: 0, total: 0, paid: 0, balance: 0, latest: order });
    const row = groups.get(key);
    const calc = orderCalc(order);
    row.orderCount += 1;
    row.qty += salesOrderTotalQty(order);
    row.total += Number(calc.total || 0);
    row.paid += Math.min(Math.max(0, Number(order.paid || 0)), Math.max(0, Number(calc.total || 0)));
    row.balance += Math.max(0, Number(calc.balance || 0));
    if (String(order.date || '') > String(row.latest?.date || '')) row.latest = order;
  });
  const rows = [...groups.values()].sort((a, b) => b.total - a.total || b.balance - a.balance || a.customer.localeCompare(b.customer));
  const totals = rows.reduce((sum, row) => ({ orders: sum.orders + row.orderCount, qty: sum.qty + row.qty, total: sum.total + row.total, paid: sum.paid + row.paid, balance: sum.balance + row.balance }), { orders: 0, qty: 0, total: 0, paid: 0, balance: 0 });
  return `<div class="table-wrap wholesale-customer-sales"><table><thead><tr><th>${lang === 'zh' ? '零售/批发客户' : 'Retail / wholesale customer'}</th><th>${lang === 'zh' ? '订单数' : 'Orders'}</th><th>${t('qty')}</th><th>${lang === 'zh' ? '销售额' : 'Sales'}</th><th>${t('paid')}</th><th>${lang === 'zh' ? '未收款' : 'Outstanding'}</th><th>${lang === 'zh' ? '最近订单' : 'Latest order'}</th><th>${t('status')}</th></tr></thead><tbody>
    ${rows.map(row => `<tr ${hasPerm('ordersEdit') ? `class="click-row" onclick="openSalesOrder('${row.latest.id}')"` : ''}><td><strong>${escapeHtml(row.customer)}</strong><br><span class="note">${escapeHtml(row.latest.salesRep || row.latest.preparedBy || '')}</span></td><td>${row.orderCount}</td><td>${Number(row.qty || 0).toLocaleString()}</td><td>${currency.format(row.total)}</td><td>${currency.format(row.paid)}</td><td>${row.balance > 0 ? `<strong class="wholesale-balance-due">${currency.format(row.balance)}</strong>` : `<span class="pill good">${lang === 'zh' ? '已结清' : 'Paid'}</span>`}</td><td>${escapeHtml(row.latest.date || '')}</td><td>${statusPill(row.latest.status)}</td></tr>`).join('')}
    ${rows.length ? `<tr class="total-row"><td>${lang === 'zh' ? '合计' : 'Total'}</td><td>${totals.orders}</td><td>${Number(totals.qty || 0).toLocaleString()}</td><td>${currency.format(totals.total)}</td><td>${currency.format(totals.paid)}</td><td>${currency.format(totals.balance)}</td><td colspan="2"></td></tr>` : `<tr><td colspan="8" class="note">${lang === 'zh' ? '当前筛选时间内还没有零售批发订单。' : 'No retail / wholesale sales in the selected period.'}</td></tr>`}
  </tbody></table></div><p class="note">${lang === 'zh' ? '按客户汇总“零售批发”模块中当前筛选时间内的全部订单；取消订单不计入销售额。' : 'All orders from Retail / Wholesale are grouped by customer for the selected period; canceled orders are excluded.'}</p>`;
}

function portalCustomerTable() {
  const rows = state.portalCustomers || [];
  const tierName = id => (state.portalPriceTiers || []).find(tier => tier.id === (id || 'standard'))?.name || '批发价';
  const query = normalizeSearchText(portalCustomerSearch);
  const matches = customer => !query || portalCustomerSearchText(customer).includes(query);
  const visibleCount = rows.filter(matches).length;
  const search = `<div class="portal-main-search"><input id="portalCustomerSearch" type="search" autocomplete="off" value="${escapeHtml(portalCustomerSearch)}" placeholder="${lang === 'zh' ? '搜索客户、公司、联系人、电话、邮箱、账号、地址或业务员…' : 'Search customer, company, contact, phone, email, account, address, or sales rep…'}" oninput="filterPortalCustomerRows(this.value)"><span id="portalCustomerSearchCount">${lang === 'zh' ? `显示 ${visibleCount} / ${rows.length} 个客户` : `Showing ${visibleCount} of ${rows.length} customers`}</span></div>`;
  const table = `<div class="table-wrap portal-customer-search-table"><table><thead><tr><th>${lang === 'zh' ? '客户/公司' : 'Customer'}</th><th>${lang === 'zh' ? '联系人' : 'Contact'}</th><th>${lang === 'zh' ? '登录账号' : 'Login'}</th><th>${lang === 'zh' ? '当前等级' : 'Current tier'}</th><th>${lang === 'zh' ? '本月实付销售额' : 'Paid sales this month'}</th><th>${lang === 'zh' ? '升级进度' : 'Progress'}</th><th>${t('status')}</th><th></th></tr></thead><tbody>${rows.map(c => { const p=c.tierProgress||{},unread=portalCustomerUnreadCount(c.id),searchText=portalCustomerSearchText(c); return `<tr data-portal-customer-search="${escapeHtml(searchText)}" ${matches(c)?'':'hidden'}><td><strong>${escapeHtml(c.businessName || '')}</strong><br><span class="note">${escapeHtml(c.address || '')}</span></td><td>${escapeHtml(c.contactName || '')}<br><span class="note">${escapeHtml(c.phone || '')}<br>${escapeHtml(c.email || '')}</span></td><td>${escapeHtml(c.account || '')}</td><td><span class="pill info">${escapeHtml(tierName(c.priceTier))}</span>${p.recommendedTier&&p.recommendedTier!==p.tier?`<br><span class="note">建议：${escapeHtml(p.recommendedTierName)}</span>`:''}</td><td>${currency.format(Number(p.currentSales||0))}</td><td><div class="portal-tier-progress"><i style="width:${Number(p.progressPercent||0)}%"></i></div><span class="note">${Number(p.progressPercent||0)}%</span></td><td>${statusPill(c.referenceOnly ? '资料客户' : (c.active === false ? '停用' : (c.status || '正常')))}</td><td><div class="portal-customer-row-actions">${hasPerm('ordersView') ? `<button class="portal-customer-mailbox-button" type="button" onclick="openPortalCustomerMailbox('${c.id}')" title="${lang === 'zh' ? '读取该客户全部信息' : 'Open this customer mailbox'}" aria-label="${lang === 'zh' ? '读取该客户全部信息' : 'Open this customer mailbox'}"><span aria-hidden="true">✉</span>${unread?`<b>${unread}</b>`:''}</button>` : ''}${hasPerm('portalCustomersEdit') ? `<button class="btn" onclick="openPortalCustomer('${c.id}')">${t('edit')}</button>` : ''}</div></td></tr>` }).join('')}${rows.length ? '' : `<tr><td colspan="8" class="note">${lang === 'zh' ? '还没有客户账号。' : 'No customer accounts.'}</td></tr>`}</tbody></table></div>`;
  const empty = `<p id="portalCustomerSearchEmpty" class="portal-main-search-empty" ${visibleCount || !rows.length ? 'hidden' : ''}>${lang === 'zh' ? '没有找到匹配的客户，请检查公司名、联系人、电话或账号。' : 'No matching customers. Check the company, contact, phone, or account.'}</p>`;
  return search + empty + table;
}

function portalCustomerSearchText(customer = {}) {
  return normalizeSearchText([customer.businessName, customer.contactName, customer.phone, customer.email, customer.account, customer.address, customer.salesRep, customer.status].filter(Boolean).join(' '));
}

function filterPortalCustomerRows(value) {
  portalCustomerSearch = String(value || '');
  const query = normalizeSearchText(portalCustomerSearch);
  const rows = [...document.querySelectorAll('[data-portal-customer-search]')];
  let visible = 0;
  rows.forEach(row => {
    const matches = !query || String(row.dataset.portalCustomerSearch || '').includes(query);
    row.hidden = !matches;
    if (matches) visible += 1;
  });
  const count = document.getElementById('portalCustomerSearchCount');
  if (count) count.textContent = lang === 'zh' ? `显示 ${visible} / ${rows.length} 个客户` : `Showing ${visible} of ${rows.length} customers`;
  const empty = document.getElementById('portalCustomerSearchEmpty');
  if (empty) empty.hidden = visible > 0 || rows.length === 0;
}

function portalCustomerOrders(customerId) { return (state.salesOrders || []).filter(order => order.portalCustomerId === customerId); }
function portalCustomerUnreadCount(customerId) { return portalCustomerOrders(customerId).reduce((sum, order) => sum + (order.portalMessages || []).filter(message => message.sender === 'customer' && message.readState === 'unread').length, 0); }

function setPortalCustomerTab(tab) { portalCustomerTab = tab; render(); }

async function reconcilePortalCustomerLinks() {
  try {
    const preview = await api('/api/portal-customer-links/reconcile');
    if (!Number(preview.ordersRelinked || 0)) {
      return alert(lang === 'zh' ? '检查完成：没有发现需要修复的客户订单关联。' : 'Check complete: no customer order links need repair.');
    }
    const message = lang === 'zh'
      ? `发现 ${preview.ordersRelinked} 张订单需要关联到当前有效客户账号，涉及 ${preview.reservationsRelinked} 条库存预留和 ${preview.paymentTransactionsPreserved} 条付款流水。系统会先创建数据库备份，再修复关联；不会改变订单金额、付款状态或库存数量。是否继续？`
      : `${preview.ordersRelinked} orders need to be linked to current active customer accounts, covering ${preview.reservationsRelinked} inventory reservations and ${preview.paymentTransactionsPreserved} payment transactions. A database backup will be created first. Amounts, payment status, and stock quantities will not change. Continue?`;
    if (!confirm(message)) return;
    const result = await api('/api/portal-customer-links/reconcile', { method: 'POST', body: '{}' });
    state = result.data;
    render();
    broadcastDataChange();
    alert(lang === 'zh'
      ? `修复完成：${result.ordersRelinked} 张订单、${result.reservationsRelinked} 条库存预留已统一关联；${result.paymentTransactionsPreserved} 条付款流水保持不变。备份：${result.backupFileName || '已存在'}`
      : `Repair complete: ${result.ordersRelinked} orders and ${result.reservationsRelinked} reservations were relinked; ${result.paymentTransactionsPreserved} payment transactions were preserved. Backup: ${result.backupFileName || 'existing'}`);
  } catch (err) {
    alert(err.message || String(err));
  }
}

function portalPriceTierView() {
  const tiers = state.portalPriceTiers || [];
  const columns = [
    ['standard', lang==='zh'?'批发价':'Wholesale'],
    ['first-order', lang==='zh'?'首次进货价':'First-order'],
    ['bronze', lang==='zh'?'铜牌价':'Bronze'],
    ['silver', lang==='zh'?'银牌价':'Silver'],
    ['gold', lang==='zh'?'金牌价':'Gold'],
    ['strategic', lang==='zh'?'超级战略合作伙伴价':'Strategic partner']
  ];
  const tierById = id => tiers.find(item => item.id === id) || { prices: {} };
  const products = state.products || [];
  const query = normalizeSearchText(portalPriceMatrixSearch);
  const matches = product => !query || portalPriceProductSearchText(product).includes(query);
  const visibleCount = products.filter(matches).length;
  const rows=products.map(product=>`<tr data-portal-matrix-search="${escapeHtml(portalPriceProductSearchText(product))}" ${matches(product)?'':'hidden'}><td><strong>${escapeHtml(product.sku)}</strong><br><span class="note">${escapeHtml(product.name||'')}</span>${product.model&&product.model!==product.sku?`<br><span class="note">${escapeHtml(product.model)}</span>`:''}${product.specification?`<br><span class="note">${escapeHtml(product.specification)}</span>`:''}</td>${columns.map(([id])=>`<td><input class="portal-table-price" data-tier="${id}" data-sku="${escapeHtml(product.sku)}" type="number" min="0" step="0.01" value="${tierById(id).prices?.[product.sku]??''}" placeholder="${id==='standard'?(lang==='zh'?'请输入批发价':'Enter wholesale'):(lang==='zh'?'继承批发价':'Use wholesale')}"></td>`).join('')}</tr>`).join('');
  const search = `<div class="portal-main-search"><input id="portalPriceMatrixSearch" type="search" autocomplete="off" value="${escapeHtml(portalPriceMatrixSearch)}" placeholder="${lang === 'zh' ? '搜索 SKU、型号、产品名称或规格…' : 'Search SKU, model, product name, or specification…'}" oninput="filterPortalPriceMatrixRows(this.value)"><span id="portalPriceMatrixSearchCount">${lang === 'zh' ? `显示 ${visibleCount} / ${products.length} 个产品` : `Showing ${visibleCount} of ${products.length} products`}</span></div><p id="portalPriceMatrixSearchEmpty" class="portal-main-search-empty" ${visibleCount || !products.length ? 'hidden' : ''}>${lang === 'zh' ? '没有找到匹配的产品，请检查 SKU、型号或名称。' : 'No matching products. Check the SKU, model, or name.'}</p>`;
  return `<div class="portal-tier-rules"><strong>${lang==='zh'?'客户等级规则':'Customer tier rules'}</strong><span>${lang==='zh'?'本月实付满 $10,000 升银牌；满 $20,000 升金牌。连续两个完整月份未达到当前等级门槛时仅降一级，金牌不会直接降为普通客户。':'Silver at $10,000 paid monthly sales; Gold at $20,000. Two completed months below the current threshold cause only a one-level downgrade.'}</span>${hasPerm('portalPricingEdit')?`<button class="btn" onclick="recalculatePortalTiers()">${lang==='zh'?'重新计算客户等级':'Recalculate tiers'}</button>`:''}</div>${search}<div class="table-wrap portal-price-matrix"><table><thead><tr><th>SKU</th>${columns.map(([,label])=>`<th>${label}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>${hasPerm('portalPricingEdit')?`<button class="btn primary portal-price-save" onclick="savePortalPriceMatrix()">${lang==='zh'?'保存全部价格':'Save all prices'}</button>`:''}<p class="note">${lang==='zh'?'批发价是默认售价；其他等级留空时自动继承批发价。客户特殊协议价优先，订单生成时锁定成交价。':'Wholesale is the default; blank tier prices inherit it. Customer overrides take priority, and order prices are locked when created.'}</p>`;
}

function filterPortalPriceMatrixRows(value) {
  portalPriceMatrixSearch = String(value || '');
  const query = normalizeSearchText(portalPriceMatrixSearch);
  const rows = [...document.querySelectorAll('[data-portal-matrix-search]')];
  let visible = 0;
  rows.forEach(row => {
    const matches = !query || String(row.dataset.portalMatrixSearch || '').includes(query);
    row.hidden = !matches;
    if (matches) visible += 1;
  });
  const count = document.getElementById('portalPriceMatrixSearchCount');
  if (count) count.textContent = lang === 'zh' ? `显示 ${visible} / ${rows.length} 个产品` : `Showing ${visible} of ${rows.length} products`;
  const empty = document.getElementById('portalPriceMatrixSearchEmpty');
  if (empty) empty.hidden = visible > 0 || rows.length === 0;
}

async function savePortalPriceMatrix(){const payload={'standard':{},'first-order':{},bronze:{},silver:{},gold:{},strategic:{}};document.querySelectorAll('.portal-table-price').forEach(input=>{if(input.value!=='')payload[input.dataset.tier][input.dataset.sku]=Number(input.value)});try{const result=await api('/api/portal-price-tiers',{method:'PUT',body:JSON.stringify(payload)});state=result.data;render();broadcastDataChange();alert(lang==='zh'?'全部价格已保存。':'All prices saved.')}catch(err){alert(err.message)}}
async function recalculatePortalTiers(){if(!confirm(lang==='zh'?'系统将按已入账销售额重新计算所有客户等级；降级只会降一级。是否继续？':'Recalculate all customer tiers from paid sales?'))return;try{const result=await api('/api/portal-customers/recalculate-tiers',{method:'POST',body:'{}'});state=result.data;render();broadcastDataChange();alert(lang==='zh'?`计算完成，${result.changes.length} 个客户等级发生变化。`:`Done. ${result.changes.length} tiers changed.`)}catch(err){alert(err.message)}}

function portalCustomerOrdersView() {
  const rows=(state.salesOrders||[]).filter(order=>order.portalSource||order.portalCustomerId);
  return `<div class="table-wrap"><table><thead><tr><th>${t('date')}</th><th>${lang==='zh'?'B端客户':'B2B customer'}</th><th>${t('item')}</th><th>${lang==='zh'?'订单金额':'Total'}</th><th>${t('paid')}</th><th>${t('balance')}</th><th>${t('status')}</th></tr></thead><tbody>${rows.map(order=>{const calc=orderCalc(order);return `<tr><td>${escapeHtml(order.date||'')}</td><td><strong>${escapeHtml(order.customer||'')}</strong></td><td>${escapeHtml(salesOrderItemsSummary(order))}</td><td>${currency.format(calc.total)}</td><td>${currency.format(Number(order.paid||0))}</td><td>${currency.format(calc.balance)}</td><td>${statusPill(order.status)}</td></tr>`}).join('')}${rows.length?'':`<tr><td colspan="7" class="note">${lang==='zh'?'目前没有客户手机端订单。':'No portal orders yet.'}</td></tr>`}</tbody></table></div>`;
}

function portalCustomerWarrantyView() {
  const customers=state.portalCustomers||[], warranties=state.warranties||[];
  return `<div class="table-wrap"><table><thead><tr><th>${lang==='zh'?'客户':'Customer'}</th><th>${lang==='zh'?'历史订单':'Orders'}</th><th>${lang==='zh'?'质保登记':'Warranties'}</th><th>${lang==='zh'?'负责业务员':'Sales rep'}</th><th>${lang==='zh'?'最近联系':'Last contact'}</th></tr></thead><tbody>${customers.map(customer=>{const orders=(state.salesOrders||[]).filter(order=>order.portalCustomerId===customer.id);const warrantyCount=warranties.filter(item=>String(item.customer||'').trim().toLowerCase()===String(customer.businessName||'').trim().toLowerCase()).length;return `<tr><td><strong>${escapeHtml(customer.businessName||'')}</strong><br><span class="note">${escapeHtml(customer.contactName||'')}</span></td><td>${orders.length}</td><td>${warrantyCount}</td><td>${escapeHtml(customer.salesRep||'')}</td><td>${escapeHtml(customer.updatedAt?formatAppDateTime(customer.updatedAt):'')}</td></tr>`}).join('')}</tbody></table></div>`;
}

function openPortalPriceTier(id) {
  const tier=(state.portalPriceTiers||[]).find(item=>item.id===id); if(!tier)return;
  const rows=(state.products||[]).map(product=>`<tr><td>${escapeHtml(product.sku)}</td><td>${escapeHtml(product.name||'')}</td><td>${currency.format(Number(product.wholesale||0))}</td><td><input class="portal-tier-price-input" data-sku="${escapeHtml(product.sku)}" type="number" min="0" step="0.01" value="${tier.prices?.[product.sku]??''}" placeholder="${lang==='zh'?'继承批发价':'Use wholesale price'}"></td></tr>`).join('');
  openModal(`${lang==='zh'?'编辑价格表':'Edit price list'} · ${tier.name}`,`<div class="wide portal-price-editor"><p class="note">${lang==='zh'?'只填写需要在该等级覆盖的 SKU；留空时自动使用批发价。':'Only enter SKU overrides for this tier; blank entries use the wholesale price.'}</p><div class="table-wrap"><table><thead><tr><th>SKU</th><th>${t('productName')}</th><th>${t('wholesalePrice')}</th><th>${tier.name}</th></tr></thead><tbody>${rows}</tbody></table></div></div>`,async()=>{const prices={};document.querySelectorAll('.portal-tier-price-input').forEach(input=>{if(input.value!=='')prices[input.dataset.sku]=Number(input.value)});try{const result=await api(`/api/portal-price-tiers/${encodeURIComponent(id)}`,{method:'PUT',body:JSON.stringify({prices})});state=result.data;closeModal();render();broadcastDataChange()}catch(err){alert(err.message)}});
}

async function importPortalReferenceCustomers(file) {
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    const records = Array.isArray(parsed) ? parsed : parsed.records;
    if (!Array.isArray(records) || !records.length) throw new Error(lang === 'zh' ? '文件中没有客户资料' : 'No customer records found');
    const message = lang === 'zh' ? `准备导入 ${records.length} 条资料。系统会按“公司名＋完整地址”再次去重；资料客户不能登录。是否继续？` : `Import ${records.length} reference records? The server will deduplicate by business name and full address, and these records cannot sign in.`;
    if (!confirm(message)) return;
    const result = await api('/api/portal-customers/import-reference', { method: 'POST', body: JSON.stringify({ records }) });
    state = result.data; render(); broadcastDataChange();
    alert(lang === 'zh' ? `导入完成：新增 ${result.added} 条，跳过 ${result.skipped} 条重复或不完整资料。` : `Import complete: ${result.added} added, ${result.skipped} skipped.`);
  } catch (err) { alert(err.message || String(err)); }
}

function portalTierProductPrice(tierId, product) {
  const tiers = state.portalPriceTiers || [];
  const selectedTier = tiers.find(tier => tier.id === (tierId || 'standard'));
  const standardTier = tiers.find(tier => tier.id === 'standard');
  const selectedPrice = Number(selectedTier?.prices?.[product.sku]);
  if (Number.isFinite(selectedPrice) && selectedPrice > 0) return selectedPrice;
  const wholesalePrice = Number(standardTier?.prices?.[product.sku]);
  if (Number.isFinite(wholesalePrice) && wholesalePrice > 0) return wholesalePrice;
  const productWholesale = Number(product.wholesale);
  return Number.isFinite(productWholesale) && productWholesale > 0 ? productWholesale : null;
}

function portalTierPriceLabel(tierId, product) {
  const price = portalTierProductPrice(tierId, product);
  return price === null ? (lang === 'zh' ? '尚未定价' : 'Not priced') : currency.format(price);
}

function portalPriceProductSearchText(product = {}) {
  return normalizeSearchText([product.sku, product.model, product.name, product.specification].filter(Boolean).join(' '));
}

function portalPriceRows(customer) {
  const tierId = customer.priceTier || 'standard';
  return (state.products || []).map(product => `<tr data-portal-price-search="${escapeHtml(portalPriceProductSearchText(product))}"><td>${escapeHtml(product.sku)}</td><td><strong>${escapeHtml(product.model || product.sku || '')}</strong>${product.name ? `<br><span class="note">${escapeHtml(product.name)}</span>` : ''}${product.specification ? `<br><span class="note">${escapeHtml(product.specification)}</span>` : ''}</td><td class="portal-inherited-price" data-sku="${escapeHtml(product.sku)}">${portalTierPriceLabel(tierId, product)}</td><td><input class="portal-price-input" data-sku="${escapeHtml(product.sku)}" type="number" min="0" step="0.01" value="${customer.prices?.[product.sku] ?? ''}" placeholder="${lang === 'zh' ? '留空则使用等级价' : 'Blank uses tier price'}"></td></tr>`).join('');
}

function filterPortalSpecialPriceRows(value = '') {
  const query = normalizeSearchText(value);
  const rows = [...document.querySelectorAll('#portalSpecialPriceRows tr[data-portal-price-search]')];
  let visible = 0;
  rows.forEach(row => {
    const matches = !query || String(row.dataset.portalPriceSearch || '').includes(query);
    row.hidden = !matches;
    if (matches) visible += 1;
  });
  const count = document.getElementById('portalSpecialPriceSearchCount');
  if (count) count.textContent = lang === 'zh' ? `显示 ${visible} / ${rows.length} 个商品` : `Showing ${visible} of ${rows.length} products`;
  const empty = document.getElementById('portalSpecialPriceSearchEmpty');
  if (empty) empty.hidden = visible > 0;
}

function updatePortalCustomerTierPreview(tierId) {
  const productsBySku = new Map((state.products || []).map(product => [String(product.sku), product]));
  document.querySelectorAll('.portal-inherited-price').forEach(cell => {
    const product = productsBySku.get(String(cell.dataset.sku || ''));
    if (product) cell.textContent = portalTierPriceLabel(tierId, product);
  });
}

function openPortalCustomer(id = '') {
  const customer = (state.portalCustomers || []).find(item => item.id === id) || { businessName: '', contactName: '', account: '', email: '', phone: '', address: '', salesRep: '', status: '正常', note: '', active: true, priceTier: 'standard', prices: {} };
  const priceTierOptions=(state.portalPriceTiers||[]).map(tier=>[tier.id,tier.name]);
  const canEditPortalPricing = hasPerm('portalPricingEdit');
  const pricingFields = canEditPortalPricing ? `<label class="wide">${lang==='zh'?'价格等级（决定该客户的整套价格）':'Price tier (sets this customer’s full price list)'}<select id="portalPriceTier" onchange="updatePortalCustomerTierPreview(this.value)">${priceTierOptions.map(([value,label])=>`<option value="${escapeHtml(value)}" ${value===(customer.priceTier||'standard')?'selected':''}>${escapeHtml(label)}</option>`).join('')}</select><span class="note">${lang === 'zh' ? '选择批发、首次进货、铜牌、银牌、金牌或超级战略合作伙伴等级后，所有 SKU 自动使用该等级价格。' : 'Choose a tier and every SKU automatically uses that tier’s price list.'}</span></label><div class="wide portal-price-editor"><h4>${lang === 'zh' ? '客户特殊协议价' : 'Customer-specific SKU prices'}</h4><p class="note">${lang === 'zh' ? '这里只填写少数例外价格；留空的型号自动使用上面所选等级价。' : 'Only enter exceptional SKU prices; blank entries automatically use the selected tier price.'}</p><div class="portal-special-price-search"><input id="portalSpecialPriceSearch" type="search" autocomplete="off" aria-controls="portalSpecialPriceRows" placeholder="${lang === 'zh' ? '搜索 SKU、型号、名称或规格…' : 'Search SKU, model, name, or specification…'}" oninput="filterPortalSpecialPriceRows(this.value)"><span id="portalSpecialPriceSearchCount">${lang === 'zh' ? `显示 ${(state.products || []).length} / ${(state.products || []).length} 个商品` : `Showing ${(state.products || []).length} of ${(state.products || []).length} products`}</span></div><p id="portalSpecialPriceSearchEmpty" class="portal-special-price-empty" hidden>${lang === 'zh' ? '没有找到匹配的商品，请检查 SKU、型号或名称。' : 'No matching products. Check the SKU, model, or name.'}</p><div class="table-wrap portal-special-price-table"><table><thead><tr><th>SKU</th><th>${lang === 'zh' ? '型号 / 名称 / 规格' : 'Model / name / specification'}</th><th>${lang === 'zh' ? '所选等级价' : 'Selected tier price'}</th><th>${lang === 'zh' ? '特殊协议价（选填）' : 'Customer override (optional)'}</th></tr></thead><tbody id="portalSpecialPriceRows">${portalPriceRows(customer)}</tbody></table></div></div>` : `<div class="wide portal-credential-tools"><span class="note">${lang === 'zh' ? '您可以管理客户账号和密码，但没有修改价格等级及协议价的权限。' : 'You may manage customer credentials, but cannot change price tiers or contract pricing.'}</span></div>`;
  const body = formHtml([
    ['portalBusinessName', lang === 'zh' ? '客户/公司名称' : 'Business name', 'text', customer.businessName], ['portalContactName', lang === 'zh' ? '联系人' : 'Contact', 'text', customer.contactName], ['portalAccount', lang === 'zh' ? '登录账号' : 'Login account', 'text', customer.account],
    ['portalEmail', t('email'), 'text', customer.email], ['portalPhone', lang === 'zh' ? '电话' : 'Phone', 'text', customer.phone], ['portalSalesRep', lang === 'zh' ? '负责业务员' : 'Sales rep', 'text', customer.salesRep],
    ['portalAddress', lang === 'zh' ? '地址' : 'Address', 'text', customer.address], ['portalStatus', t('status'), 'select', customer.status || '正常', ['正常','暂停合作','重点客户']], ['portalPassword', id ? (lang === 'zh' ? '重设密码（不改请留空）' : 'Reset password (optional)') : (lang === 'zh' ? '初始密码（至少8位）' : 'Initial password (8+ chars)'), 'password', ''],
    ['portalNote', t('note'), 'textarea', customer.note]
  ]) + `<div class="wide portal-credential-tools"><button class="btn" type="button" onclick="generatePortalTemporaryPassword()">${lang === 'zh' ? '生成临时密码' : 'Generate temporary password'}</button><button class="btn" type="button" onclick="copyPortalTrialLogin()">${lang === 'zh' ? '复制客户登录信息' : 'Copy customer login details'}</button><span class="note">${lang === 'zh' ? '密码保存后无法查看，只能重新设置。请在本窗口关闭前复制给客户。' : 'Passwords cannot be viewed after saving; they can only be reset. Copy it before closing this window.'}</span></div>${pricingFields}`;
  openModal(id ? (lang === 'zh' ? '编辑客户账号' : 'Edit customer') : (lang === 'zh' ? '新增客户账号' : 'New customer'), body, async () => {
    const prices = {}; document.querySelectorAll('.portal-price-input').forEach(input => { if (input.value !== '') prices[input.dataset.sku] = Number(input.value); });
    const payload = { businessName: document.getElementById('portalBusinessName').value, contactName: document.getElementById('portalContactName').value, account: document.getElementById('portalAccount').value, email: document.getElementById('portalEmail').value, phone: document.getElementById('portalPhone').value, salesRep: document.getElementById('portalSalesRep').value, address: document.getElementById('portalAddress').value, status: document.getElementById('portalStatus').value, password: document.getElementById('portalPassword').value, note: document.getElementById('portalNote').value, priceTier: document.getElementById('portalPriceTier')?.value || customer.priceTier || 'standard', prices, active: customer.active !== false };
    try { const result = await api(`/api/portal-customers${id ? `/${id}` : ''}`, { method: id ? 'PUT' : 'POST', body: JSON.stringify(payload) }); state = result.data; closeModal(); render(); broadcastDataChange(); } catch (err) { alert(err.message); }
  });
}

function generatePortalTemporaryPassword() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const password = [...bytes].map(value => alphabet[value % alphabet.length]).join('');
  const input = document.getElementById('portalPassword');
  if (input) { input.type = 'text'; input.value = password; input.focus(); input.select(); }
}

async function copyPortalTrialLogin() {
  const account = document.getElementById('portalAccount')?.value.trim() || document.getElementById('portalEmail')?.value.trim() || document.getElementById('portalPhone')?.value.trim();
  const password = document.getElementById('portalPassword')?.value || '';
  if (!account) return alert(lang === 'zh' ? '请先填写客户登录账号。' : 'Enter the customer login account first.');
  if (!password) return alert(lang === 'zh' ? '请先填写或生成临时密码。已有客户如不重设密码，系统无法查看原密码。' : 'Enter or generate a temporary password first. Existing passwords cannot be viewed.');
  const text = `${lang === 'zh' ? 'QUaD 经销商订购系统' : 'QUaD Dealer Ordering'}\n${lang === 'zh' ? '登录地址' : 'Login'}: ${location.origin}/customer.html\n${lang === 'zh' ? '账号' : 'Account'}: ${account}\n${lang === 'zh' ? '临时密码' : 'Temporary password'}: ${password}`;
  try { await navigator.clipboard.writeText(text); alert(lang === 'zh' ? '登录信息已复制。请先保存客户账号，再发送给客户。' : 'Login details copied. Save the customer account before sending them.'); }
  catch { window.prompt(lang === 'zh' ? '请复制以下登录信息：' : 'Copy these login details:', text); }
}

function shipmentTable() {
  const rows = [...branchScopedRows(state.shipments || [])].sort((a, b) => String(b.etaLasVegas || b.etaPort || b.departDate || '').localeCompare(String(a.etaLasVegas || a.etaPort || a.departDate || '')));
  return `<div class="table-wrap shipment-table-wrap"><table class="shipment-table"><colgroup><col class="shipment-method-col"><col class="shipment-item-col"><col class="shipment-qty-col"><col class="shipment-supplier-col"><col class="shipment-tracking-col"><col class="shipment-date-col"><col class="shipment-date-col"><col class="shipment-date-col"><col class="shipment-status-col"><col class="shipment-note-col"><col class="shipment-actions-col"></colgroup><thead><tr><th>${t('shipmentMethod')}</th><th>${t('shipmentItems')}</th><th>${t('qty')}</th><th>${t('supplier')}</th><th>${t('trackingNo')}</th><th>${t('departDate')}</th><th>${t('etaPort')}</th><th>${t('etaLasVegas')}</th><th>${t('status')}</th><th>${t('note')}</th><th>${lang === 'zh' ? '操作' : 'Actions'}</th></tr></thead><tbody>
  ${rows.map(s => {
    const mismatch = Number(s.differenceQty || 0) !== 0;
    const receiveButton = !s.receivedAt && hasPerm('shipmentsEdit') && hasPerm('inventoryEdit')
      ? `<button class="btn primary" onclick="openShipmentReceipt('${escapeJs(s.id)}')">${lang === 'zh' ? '收货入库' : 'Receive'}</button>` : '';
    const editButton = !s.receivedAt && hasPerm('shipmentsEdit') ? `<button class="btn" onclick="openShipment('${escapeJs(s.id)}')">${lang === 'zh' ? '编辑' : 'Edit'}</button>` : '';
    const receiptText = s.receiptNo ? `<div class="shipment-doc-link">${escapeHtml(s.receiptNo)}${mismatch ? `<br><span class="pill bad">${escapeHtml(s.exceptionNo || '')}</span>` : ''}</div>` : '';
    return `<tr class="${mismatch ? 'shipment-mismatch-row' : ''}"><td>${shipmentMethodName(s.method)}</td><td><strong class="shipment-model">${escapeHtml(s.items || '')}</strong>${s.sku ? `<br><span class="note">SKU: ${escapeHtml(s.sku)}</span>` : ''}</td><td>${escapeHtml(s.qty || '')}${s.receivedAt ? `<br><span class="note">${lang === 'zh' ? '实收' : 'Received'} ${Number(s.actualQty || 0).toLocaleString()}</span>` : ''}</td><td>${escapeHtml(s.supplier || '')}<br><span class="note">${escapeHtml(s.contact || '')}</span></td><td>${escapeHtml(s.trackingNo || '')}<br><span class="note">${escapeHtml(s.shipFrom || '')}</span></td><td>${escapeHtml(s.departDate || '')}</td><td>${escapeHtml(s.etaPort || '')}</td><td>${escapeHtml(s.etaLasVegas || '')}</td><td>${statusPill(s.status || '在途')}${receiptText}</td><td>${escapeHtml(s.note || '')}${s.receiptNote ? `<br><span class="note">${escapeHtml(s.receiptNote)}</span>` : ''}</td><td><div class="mini-actions">${receiveButton}${editButton}</div></td></tr>`;
  }).join('')}
  ${rows.length ? '' : `<tr><td colspan="11" class="note">${lang === 'zh' ? '目前没有在途货物。' : 'No inbound shipments right now.'}</td></tr>`}
  </tbody></table></div>`;
}

function shipmentExceptionPanel() {
  const rows = [...branchScopedRows(state.shipmentExceptions || [])].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  if (!rows.length) return '';
  return `<section class="shipment-exception-panel"><div class="panel-head"><div><h3>${lang === 'zh' ? '到货差异 / 异常单' : 'Receiving Exceptions'}</h3><p class="note">${lang === 'zh' ? '这里集中显示应到数量与实际收货数量不一致的单子。' : 'Expected versus received quantity mismatches.'}</p></div><span class="pill bad">${rows.length}</span></div><div class="table-wrap"><table><thead><tr><th>${lang === 'zh' ? '异常单号' : 'Exception No.'}</th><th>${t('trackingNo')}</th><th>SKU</th><th>${lang === 'zh' ? '应到' : 'Expected'}</th><th>${lang === 'zh' ? '实到' : 'Received'}</th><th>${lang === 'zh' ? '差异' : 'Difference'}</th><th>${t('status')}</th><th>${t('note')}</th></tr></thead><tbody>${rows.map(row => `<tr><td><strong>${escapeHtml(row.exceptionNo || '')}</strong><br><span class="note">${formatAppDateTime(row.createdAt)}</span></td><td>${escapeHtml((state.shipments || []).find(s => s.id === row.shipmentId)?.trackingNo || '')}</td><td>${escapeHtml(row.sku || '')}<br><span class="note">${escapeHtml(row.productName || row.items || '')}</span></td><td>${Number(row.expectedQty || 0).toLocaleString()}</td><td>${Number(row.actualQty || 0).toLocaleString()}</td><td><span class="pill bad">${Number(row.differenceQty || 0) > 0 ? '+' : ''}${Number(row.differenceQty || 0).toLocaleString()} ${escapeHtml(row.type || '')}</span></td><td>${statusPill(row.status || '待处理')}</td><td>${escapeHtml(row.note || '')}</td></tr>`).join('')}</tbody></table></div></section>`;
}

function shipmentReceiptPanel() {
  const rows = [...branchScopedRows(state.shipmentReceipts || [])].sort((a, b) => String(b.receivedAt || '').localeCompare(String(a.receivedAt || ''))).slice(0, 20);
  if (!rows.length) return '';
  return `<details class="shipment-receipt-panel"><summary>${lang === 'zh' ? `查看最近入库单（${rows.length}）` : `Recent receipts (${rows.length})`}</summary><div class="table-wrap"><table><thead><tr><th>${lang === 'zh' ? '入库单号' : 'Receipt No.'}</th><th>${lang === 'zh' ? '收货日期' : 'Date'}</th><th>SKU</th><th>${lang === 'zh' ? '应到' : 'Expected'}</th><th>${lang === 'zh' ? '实到/入库' : 'Received'}</th><th>${lang === 'zh' ? '确认人' : 'Received by'}</th></tr></thead><tbody>${rows.map(row => `<tr><td><strong>${escapeHtml(row.receiptNo || '')}</strong></td><td>${escapeHtml(row.receivedDate || '')}</td><td>${escapeHtml(row.sku || '')}<br><span class="note">${escapeHtml(row.productName || '')}</span></td><td>${Number(row.expectedQty || 0).toLocaleString()}</td><td>${Number(row.actualQty || 0).toLocaleString()}</td><td>${escapeHtml(row.receivedBy || '')}</td></tr>`).join('')}</tbody></table></div></details>`;
}

function scheduleControls() {
  return `<div class="search-row">
    <label style="margin:0">${lang === 'zh' ? '统计月份' : 'Month'}<input type="month" value="${escapeHtml(scheduleMonth)}" onchange="setScheduleMonth(this.value)" /></label>
  </div>`;
}

function setScheduleMonth(value) {
  scheduleMonth = value || today().slice(0, 7);
  render();
}

function scheduleTypeName(type) {
  return {
    work: lang === 'zh' ? '上班' : 'Work',
    makeup: lang === 'zh' ? '补班' : 'Makeup Work',
    off: lang === 'zh' ? '休息' : 'Off',
    adjustedRest: lang === 'zh' ? '调休' : 'Adjusted Rest'
  }[type] || type || '';
}

function scheduleTypePill(type) {
  const cls = type === 'work' || type === 'makeup' ? 'good' : type === 'adjustedRest' ? 'warn' : '';
  return `<span class="pill ${cls}">${scheduleTypeName(type)}</span>`;
}

function scheduleMonthRows() {
  return (state.schedules || []).filter(row => String(row.date || '').startsWith(scheduleMonth)).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}

function scheduleStatsRows() {
  const employees = (state.users || []).filter(user => user.active && user.role !== 'owner');
  return employees.map(employee => {
    const rows = scheduleMonthRows().filter(row => row.employeeId === employee.id);
    return {
      employee,
      work: rows.filter(row => row.type === 'work' || row.type === 'makeup').length,
      makeup: rows.filter(row => row.type === 'makeup').length,
      adjustedRest: rows.filter(row => row.type === 'adjustedRest').length,
      off: rows.filter(row => row.type === 'off').length
    };
  }).filter(row => row.work || row.makeup || row.adjustedRest || row.off);
}

function scheduleStatsTable() {
  const rows = scheduleStatsRows();
  return `<div class="table-wrap"><table><thead><tr><th>${t('name')}</th><th>${t('email')}</th><th>${t('workDays')}</th><th>${t('makeupDays')}</th><th>${t('adjustedRestDays')}</th><th>${lang === 'zh' ? '休息天数' : 'Off Days'}</th></tr></thead><tbody>
  ${rows.map(row => `<tr><td>${escapeHtml(row.employee.name)}</td><td>${escapeHtml(row.employee.email || '')}</td><td>${row.work}</td><td>${row.makeup}</td><td>${row.adjustedRest}</td><td>${row.off}</td></tr>`).join('')}
  ${rows.length ? '' : `<tr><td colspan="6" class="note">${lang === 'zh' ? '这个月份还没有排班/调休记录。' : 'No schedule records for this month.'}</td></tr>`}
  </tbody></table></div>`;
}

function scheduleTable() {
  const rows = scheduleMonthRows();
  return `<div class="table-wrap"><table><thead><tr><th>${t('date')}</th><th>${t('name')}</th><th>${t('email')}</th><th>${t('scheduleType')}</th><th>${t('shift')}</th><th>${lang === 'zh' ? '原因' : 'Reason'}</th><th>${t('note')}</th><th></th></tr></thead><tbody>
  ${rows.map(row => `<tr><td>${escapeHtml(row.date || '')}</td><td>${escapeHtml(row.employeeName || '')}</td><td>${escapeHtml(row.email || '')}</td><td>${scheduleTypePill(row.type)}</td><td>${escapeHtml(row.shift || '')}</td><td>${escapeHtml(row.reason || '')}</td><td>${escapeHtml(row.note || '')}</td>${actionCell('Schedule','schedules',row.id)}</tr>`).join('')}
  ${rows.length ? '' : `<tr><td colspan="8" class="note">${lang === 'zh' ? '还没有排班/调休记录。' : 'No schedule records yet.'}</td></tr>`}
  </tbody></table></div>`;
}

function scheduleReminderTable() {
  const rows = [...(state.scheduleReminderLogs || [])].sort((a, b) => String(b.at || '').localeCompare(String(a.at || ''))).slice(0, 20);
  return `<div class="table-wrap"><table><thead><tr><th>${lang === 'zh' ? '发送时间' : 'Sent At'}</th><th>${t('date')}</th><th>${t('name')}</th><th>${t('email')}</th><th>${t('status')}</th><th>${t('note')}</th></tr></thead><tbody>
  ${rows.map(row => `<tr><td>${row.at ? new Date(row.at).toLocaleString() : ''}</td><td>${escapeHtml(row.date || '')}</td><td>${escapeHtml(row.employeeName || '')}</td><td>${escapeHtml(row.email || '')}</td><td>${statusPill(row.status || '')}</td><td>${escapeHtml(row.error || row.providerId || '')}</td></tr>`).join('')}
  ${rows.length ? '' : `<tr><td colspan="6" class="note">${lang === 'zh' ? '还没有邮件提醒记录。' : 'No reminder logs yet.'}</td></tr>`}
  </tbody></table></div>`;
}

function expenseTable(actions = true, sourceRows = state.expenses || []) {
  const rows = sortByDateDesc(sourceRows);
  const total = rows.reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
  return `<div class="table-wrap"><table><thead><tr><th>${t('date')}</th><th>${t('expenseCategory')}</th><th>${t('vendor')}</th><th>${t('adPlacement')}</th><th>${t('adPeriod')}</th><th>${t('amount')}</th><th>${t('recurring')}</th><th>${t('note')}</th>${actions ? '<th></th>' : ''}</tr></thead><tbody>
  ${rows.map(e => `<tr><td>${escapeHtml(e.date || '')}</td><td>${escapeHtml(e.category || '')}</td><td>${escapeHtml(e.vendor || '')}</td><td>${escapeHtml(e.adPlacement || '')}</td><td>${escapeHtml(expenseAdPeriod(e))}</td><td>${currency.format(Number(e.amount || 0))}</td><td>${e.recurring ? `<span class="pill good">${lang === 'zh' ? '是' : 'Yes'}</span>` : `<span class="pill">${lang === 'zh' ? '否' : 'No'}</span>`}</td><td>${escapeHtml(e.note || '')}</td>${actions ? actionCell('Expense','expenses',e.id) : ''}</tr>`).join('')}
  ${rows.length ? `<tr class="total-row"><td colspan="5">${lang === 'zh' ? '总计' : 'Total'}</td><td>${currency.format(total)}</td><td></td><td></td>${actions ? '<td></td>' : ''}</tr>` : ''}
  ${rows.length ? '' : `<tr><td colspan="${actions ? 9 : 8}" class="note">${lang === 'zh' ? '还没有运营成本记录。' : 'No operating cost records yet.'}</td></tr>`}
  </tbody></table></div>`;
}

function reimbursementStatusLabel(status) {
  const labels = {
    '待审批': lang === 'zh' ? '待审批' : 'Pending',
    '已批准': lang === 'zh' ? '已批准' : 'Approved',
    '已驳回': lang === 'zh' ? '已驳回' : 'Rejected',
    '已报销': lang === 'zh' ? '已报销' : 'Reimbursed'
  };
  return labels[status] || status || '';
}

function reimbursementStatusPill(status) {
  const tone = status === '已报销' ? 'good' : status === '已批准' ? 'info' : status === '已驳回' ? 'bad' : 'warn';
  return `<span class="pill ${tone}">${escapeHtml(reimbursementStatusLabel(status))}</span>`;
}

function reimbursementView() {
  const rows = [...branchScopedRows(state.reimbursements || [])].sort((a, b) => String(b.createdAt || b.date || '').localeCompare(String(a.createdAt || a.date || '')));
  const pending = rows.filter(row => row.status === '待审批').reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const approved = rows.filter(row => row.status === '已批准').reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const reimbursed = rows.filter(row => row.status === '已报销').reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const actions = hasPerm('reimbursementsCreate') ? `<button class="btn primary" onclick="openReimbursement()">${lang === 'zh' ? '提交报销' : 'New Claim'}</button>` : '';
  return panel(t('reimbursements'), actions, `
    <div class="grid stats reimbursement-stats">
      <div class="stat"><span>${lang === 'zh' ? '待审批' : 'Pending'}</span><strong>${currency.format(pending)}</strong></div>
      <div class="stat"><span>${lang === 'zh' ? '已批准待付款' : 'Approved, unpaid'}</span><strong>${currency.format(approved)}</strong></div>
      <div class="stat"><span>${lang === 'zh' ? '已报销' : 'Reimbursed'}</span><strong>${currency.format(reimbursed)}</strong></div>
    </div>
    <div class="table-wrap reimbursement-table"><table><thead><tr>
      <th>${lang === 'zh' ? '报销单号' : 'Claim No.'}</th><th>${lang === 'zh' ? '员工' : 'Employee'}</th><th>${lang === 'zh' ? '费用日期' : 'Expense Date'}</th><th>${lang === 'zh' ? '类别/商家' : 'Category / Vendor'}</th><th>${t('amount')}</th><th>${lang === 'zh' ? '凭证' : 'Receipts'}</th><th>${t('status')}</th><th></th>
    </tr></thead><tbody>
      ${rows.map(row => `<tr class="clickable-row" onclick="openReimbursement('${row.id}')"><td><strong>${escapeHtml(row.reimbursementNo || '')}</strong><div class="note reimbursement-purpose">${escapeHtml(row.purpose || '')}</div></td><td>${escapeHtml(row.employeeName || '')}</td><td>${escapeHtml(row.date || '')}</td><td>${escapeHtml(row.category || '')}<div class="note">${escapeHtml(row.vendor || '')}</div></td><td><strong>${currency.format(Number(row.amount || 0))}</strong></td><td>${(row.attachments || []).length}</td><td>${reimbursementStatusPill(row.status)}</td><td><div class="mini-actions"><button class="icon-btn" onclick="event.stopPropagation(); printReimbursement('${row.id}')" title="${lang === 'zh' ? '打印' : 'Print'}">⎙</button></div></td></tr>`).join('')}
      ${rows.length ? '' : `<tr><td colspan="8" class="note">${lang === 'zh' ? '还没有报销申请。员工可用手机拍摄小票后提交。' : 'No reimbursement claims yet. Staff can photograph receipts on a phone.'}</td></tr>`}
    </tbody></table></div>
    <p class="note">${lang === 'zh' ? '财务规则：待审批和已批准的申请不会计入运营成本；只有标记“已报销”后才进入财务报表。' : 'Accounting rule: pending and approved claims are excluded from operating costs; only reimbursed claims enter the financial statements.'}</p>`);
}

function reimbursementAttachmentHtml(attachment) {
  const type = String(attachment.type || '');
  const preview = type.startsWith('image/')
    ? `<img src="${escapeHtml(attachment.url || '')}" alt="${escapeHtml(attachment.name || '')}">`
    : `<div class="reimbursement-file-icon">📄</div>`;
  return `<a class="reimbursement-receipt" href="${escapeHtml(attachment.url || '')}" target="_blank" rel="noopener">${preview}<span>${escapeHtml(attachment.name || '')}</span></a>`;
}

async function reimbursementFileDataUrl(file) {
  if (file.size > 5 * 1024 * 1024) throw new Error(lang === 'zh' ? '单个凭证不能超过 5MB，请压缩后重试。' : 'Each receipt must be 5MB or smaller.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  const size = 0x8000;
  for (let i = 0; i < bytes.length; i += size) binary += String.fromCharCode(...bytes.subarray(i, i + size));
  return `data:${file.type || 'application/octet-stream'};base64,${btoa(binary)}`;
}

async function uploadReimbursementReceipts(input) {
  const files = [...(input?.files || [])];
  if (!files.length) return;
  const box = document.getElementById('reimbursementReceiptStatus');
  try {
    input.disabled = true;
    if (box) box.textContent = lang === 'zh' ? `正在上传 ${files.length} 个凭证…` : `Uploading ${files.length} receipt(s)…`;
    for (const file of files) {
      const optimized = String(file?.type || '').startsWith('image/') ? await optimizeProspectImage(file) : file;
      const result = await api('/api/reimbursement-media/upload', {
        method: 'POST',
        body: JSON.stringify({ name: optimized.name, type: optimized.type, dataUrl: await reimbursementFileDataUrl(optimized) })
      });
      window.reimbursementDraftAttachments = [...(window.reimbursementDraftAttachments || []), result];
    }
    renderReimbursementDraftReceipts();
  } catch (err) {
    alert(err.message);
  } finally {
    input.disabled = false;
    input.value = '';
    if (box) box.textContent = '';
  }
}

function removeReimbursementDraftReceipt(index) {
  window.reimbursementDraftAttachments = (window.reimbursementDraftAttachments || []).filter((_, i) => i !== index);
  renderReimbursementDraftReceipts();
}

function renderReimbursementDraftReceipts() {
  const container = document.getElementById('reimbursementReceipts');
  if (!container) return;
  container.innerHTML = (window.reimbursementDraftAttachments || []).map((file, index) => `<div class="reimbursement-draft-receipt">${reimbursementAttachmentHtml(file)}<button type="button" class="icon-btn" onclick="removeReimbursementDraftReceipt(${index})">×</button></div>`).join('');
}

function expenseAdPeriod(expense) {
  if (!expense.adStartDate && !expense.adEndDate) return '';
  if (expense.adStartDate && expense.adEndDate) return `${expense.adStartDate} - ${expense.adEndDate}`;
  return expense.adStartDate || expense.adEndDate || '';
}

function leadKpiCards() {
  const total = (state.leads || []).filter(isValidLead).length;
  const arrived = (state.leads || []).filter(isArrivedLead).length;
  const closed = (state.leads || []).filter(isClosedLead).length;
  const arrivalRate = total ? arrived / total : 0;
  const closeRate = arrived ? closed / arrived : 0;
  return `
    <div class="stat"><span>${t('leadsCount')}</span><strong>${total}</strong></div>
    <div class="stat"><span>${t('arrivalRate')} ${t('target')} 30%</span><strong>${percentText(arrivalRate)}</strong></div>
    <div class="stat"><span>${t('closeRate')} ${t('target')} 50%</span><strong>${percentText(closeRate)}</strong></div>
    <div class="stat"><span>${t('totalCommission')}</span><strong>${canSeeCommission() ? currency.format(leadReportRows().reduce((sum, row) => sum + row.commission, 0)) : hiddenValue()}</strong></div>`;
}

function leadReportRows(jobsSource = (state.jobs || []).filter(job => !job.deletedAt)) {
  return (state.customerServiceReps || []).map(rep => {
    const jobs = (jobsSource || []).filter(job => job.leadRepId === rep.id || job.receptionRepId === rep.id);
    const arrivedJobs = jobs.filter(isArrivedJob);
    const closedJobs = jobs.filter(isCommissionableJob);
    const leadJobs = jobs.filter(job => job.leadRepId === rep.id);
    const receptionJobs = jobs.filter(job => job.receptionRepId === rep.id);
    const leadCommissionTotal = leadJobs.reduce((sum, job) => sum + jobRepCommission(job, rep), 0);
    const receptionCommissionTotal = receptionJobs.reduce((sum, job) => sum + jobRepCommission(job, rep), 0);
    const arrivalRate = jobs.length ? arrivedJobs.length / jobs.length : 0;
    const closeRate = arrivedJobs.length ? closedJobs.length / arrivedJobs.length : 0;
    return { rep, total: jobs.length, arrived: arrivedJobs.length, closed: closedJobs.length, arrivalRate, closeRate, leadCommissionTotal, receptionCommissionTotal, commission: leadCommissionTotal + receptionCommissionTotal };
  });
}

function leadReportTable(jobsSource = (state.jobs || []).filter(job => !job.deletedAt)) {
  const rows = leadReportRows(jobsSource);
  const payHead = canSeeCommission() ? `<th>${t('leadGroupRep')}</th><th>${t('receptionRep')}</th><th>${t('totalCommission')}</th>` : '';
  const total = rows.reduce((sum, row) => ({
    total: sum.total + row.total,
    arrived: sum.arrived + row.arrived,
    closed: sum.closed + row.closed,
    leadCommissionTotal: sum.leadCommissionTotal + row.leadCommissionTotal,
    receptionCommissionTotal: sum.receptionCommissionTotal + row.receptionCommissionTotal,
    commission: sum.commission + row.commission
  }), { total: 0, arrived: 0, closed: 0, leadCommissionTotal: 0, receptionCommissionTotal: 0, commission: 0 });
  const totalArrivalRate = total.total ? total.arrived / total.total : 0;
  const totalCloseRate = total.total ? total.closed / total.total : 0;
  return `<div class="table-wrap"><table><thead><tr><th>${t('customerService')}</th><th>${t('leadsCount')}</th><th>${t('arrivedCount')}</th><th>${t('closedCount')}</th><th>${t('arrivalRate')}</th><th>${t('closeRate')}</th>${payHead}</tr></thead><tbody>
  ${rows.map(row => `<tr><td>${escapeHtml(row.rep.name)}</td><td>${row.total}</td><td>${row.arrived}</td><td>${row.closed}</td><td>${ratePill(row.arrivalRate, Number(row.rep.arrivalTarget || 30) / 100)}</td><td>${ratePill(row.closeRate, Number(row.rep.closeTarget || 50) / 100)}</td>${canSeeCommission() ? `<td>${currency.format(row.leadCommissionTotal)}</td><td>${currency.format(row.receptionCommissionTotal)}</td><td>${currency.format(row.commission)}</td>` : ''}</tr>`).join('')}
  ${rows.length ? `<tr class="total-row"><td>${lang === 'zh' ? '总计' : 'Total'}</td><td>${total.total}</td><td>${total.arrived}</td><td>${total.closed}</td><td>${percentText(totalArrivalRate)}</td><td>${percentText(totalCloseRate)}</td>${canSeeCommission() ? `<td>${currency.format(total.leadCommissionTotal)}</td><td>${currency.format(total.receptionCommissionTotal)}</td><td>${currency.format(total.commission)}</td>` : ''}</tr>` : ''}
  ${rows.length ? '' : `<tr><td colspan="${canSeeCommission() ? 9 : 6}" class="note">${lang === 'zh' ? '还没有客服提成规则。' : 'No commission rules yet.'}</td></tr>`}
  </tbody></table></div>`;
}

function customerServiceRepTable() {
  const payHead = canSeeCommission() ? `<th>${t('inviteCommission')}</th><th>${t('closeCommission')}</th>` : '';
  const detailHead = canSeeCommission() ? `<th>${lang === 'zh' ? '规则细则' : 'Rule Detail'}</th><th>${t('note')}</th>` : '';
  return `<div class="table-wrap"><table><thead><tr><th>${t('name')}</th><th>${t('role')}</th><th>${t('commissionPlan')}</th>${payHead}${detailHead}<th>${t('active')}</th><th></th></tr></thead><tbody>
  ${(state.customerServiceReps || []).map(rep => `<tr><td>${escapeHtml(rep.name)}</td><td>${escapeHtml(rep.role || '')}</td><td>${commissionPlanName(rep.plan)}</td>${canSeeCommission() ? `<td>${currency.format(Number(rep.invitePay || 0))}</td><td>${currency.format(Number(rep.closePay || 0))}</td><td>${escapeHtml(rep.ruleDetail || '')}</td><td>${escapeHtml(rep.note || '')}</td>` : ''}<td>${rep.active !== false ? `<span class="pill good">${t('enabled')}</span>` : `<span class="pill bad">${t('disabled')}</span>`}</td>${actionCell('CustomerServiceRep','customerServiceReps',rep.id)}</tr>`).join('')}
  ${(state.customerServiceReps || []).length ? '' : `<tr><td colspan="${canSeeCommission() ? 8 : 4}" class="note">${lang === 'zh' ? '还没有客服人员。' : 'No reps yet.'}</td></tr>`}
  </tbody></table></div>`;
}

function prospectAppointmentValue(item) {
  return `${item.appointmentDate || ''} ${item.appointmentTime || ''}`.trim();
}

function cleanConversationText(text) {
  return String(text || '')
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\|\s*/g, ' | ')
    .trim();
}

const PROSPECT_UI_SHOP_SPEAKERS = [
  'shop', 'store', 'us', 'we', 'our', 'ours', 'agent', 'business', 'staff', 'employee',
  'owner', 'admin', 'seller', 'sales', 'me', 'mine',
  'quad', 'quad film', 'quadfilm', 'quad films', 'qd', 'qd auto', 'qd auto image',
  'qdautoimage', 'qdautoimage.com', 'quadfilmus', 'quadfilmus.com',
  '客服', '我们', '店铺', '店里', '商家', '销售', '前台', '店员', '业务员'
];

const PROSPECT_UI_SYSTEM_SPEAKERS = [
  'system', 'note', 'notes', 'record', 'log', 'robot', 'bot', 'automation', 'auto',
  '系统', '记录', '备注', '机器人', '自动'
];

function prospectSpeakerNameMatches(list, value) {
  const key = String(value || '').trim().toLowerCase();
  if (!key) return false;
  return list.some((name) => {
    const isCjk = /[^\x00-\x7F]/.test(name);
    const minLength = isCjk ? 2 : 3;
    return name.length >= minLength && key.includes(name);
  });
}

function prospectSpeakerRole(value, fallbackName = '') {
  const key = String(value || '').trim().toLowerCase();
  if (['customer', 'client', 'buyer', 'inbound', '客户', '顾客'].includes(key)) return 'customer';
  if (PROSPECT_UI_SHOP_SPEAKERS.includes(key)) return 'shop';
  if (PROSPECT_UI_SYSTEM_SPEAKERS.includes(key)) return 'system';
  if (PROSPECT_UI_SYSTEM_SPEAKERS.includes(key) || prospectSpeakerNameMatches(PROSPECT_UI_SYSTEM_SPEAKERS, fallbackName)) return 'system';
  if (PROSPECT_UI_SHOP_SPEAKERS.includes(key) || prospectSpeakerNameMatches(PROSPECT_UI_SHOP_SPEAKERS, fallbackName)) return 'shop';
  return 'customer';
}

function pushConversationSegment(segments, role, title, text, meta = '', attachment = null, messageId = '', status = '') {
  const value = cleanConversationText(text).replace(/^[:|-]+/, '').trim();
  if (!value && !attachment?.url) return;
  const normalizedRole = prospectSpeakerRole(role, title || meta);
  const key = `${normalizedRole}|${cleanConversationText(meta)}|${value}`.toLowerCase();
  if (segments.some(item => item.key === key)) return;
  segments.push({ key, role: normalizedRole, title, text: value, meta, attachment, messageId, status });
}

function prospectIsYelpLeadFormMessage(message, source = '') {
  const messageType = String(message?.messageType || message?.kind || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (['lead-form', 'lead form', 'yelp-form', 'yelp form'].includes(messageType)) return true;
  const channel = String(message?.channel || message?.provider || source || '').trim().toLowerCase();
  const text = cleanConversationText(message?.text || message?.message || message?.content || message?.body || '');
  return channel.includes('yelp') && /^\s*question\s*:\s*[\s\S]+?\banswer\s*:/i.test(text);
}

function prospectIsYelpSystemNotificationMessage(message, source = '') {
  const messageType = String(message?.messageType || message?.kind || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (['system-notification', 'system notification', 'yelp-notification', 'yelp notification'].includes(messageType)) return true;
  const channel = String(message?.channel || message?.provider || source || '').trim().toLowerCase();
  const text = cleanConversationText(message?.text || message?.message || message?.content || message?.body || '');
  return channel.includes('yelp') && /^\s*automatic message\s*:/i.test(text);
}

function prospectEditableNeed(item = {}) {
  const need = cleanConversationText(item.need || '');
  return prospectIsYelpSystemNotificationMessage({ channel: item.source, text: need }, item.source) ? '' : need;
}

function prospectEditableCity(item = {}) {
  const city = cleanConversationText(item.city || '');
  const key = city.toLowerCase().replace(/\s+/g, ' ');
  return String(item.source || '').toLowerCase().includes('yelp') && [
    'las vegas / los angeles',
    'las vegas/los angeles',
    'los angeles / las vegas',
    'los angeles/las vegas',
    'unknown',
    'not provided',
    'n/a'
  ].includes(key) ? '' : city;
}

function structuredProspectMessages(item) {
  const rows = Array.isArray(item?.conversationMessages) ? item.conversationMessages : [];
  const localMessages = prospectPendingLocalMessages.get(activeProspectWorkspaceId) || [];
  return [...rows, ...localMessages].map((message, index) => {
    const speakerName = cleanConversationText(message.speakerName || message.name || message.sender || '');
    const leadForm = prospectIsYelpLeadFormMessage(message, item?.source);
    const systemNotification = prospectIsYelpSystemNotificationMessage(message, item?.source);
    const role = leadForm || systemNotification
      ? 'system'
      : prospectSpeakerRole(
          message.speaker || message.role || message.type || message.side || message.from || message.senderType,
          speakerName
        );
    const title = leadForm
      ? (lang === 'zh' ? 'Yelp 初始表单' : 'Yelp Lead Form')
      : systemNotification
        ? (lang === 'zh' ? 'Yelp 系统通知' : 'Yelp System Notice')
      : role === 'shop'
      ? `${lang === 'zh' ? '我们说' : 'Us'}${speakerName ? ` - ${speakerName}` : ''}`
      : role === 'system'
        ? (lang === 'zh' ? '系统记录' : 'System')
        : `${lang === 'zh' ? '客户说' : 'Customer'}${speakerName ? ` - ${speakerName}` : ''}`;
    const channel = String(message.channel || '').toLowerCase();
    const channelLabel = channel === 'yelp' ? 'Yelp' : channel === 'sms' ? 'SMS' : channel === 'meta' ? 'Meta' : '';
    const timestamp = String(
      message.timestamp || message.time || message.createdAt ||
      (leadForm ? item?.sourceCreatedAt || (item?.date ? `${item.date}T00:00:00` : '') : '')
    );
    return {
      role,
      title,
      text: cleanConversationText(message.text || message.message || message.content || ''),
      attachment: message.attachment || null,
      messageId: String(message.id || message.externalEventId || ''),
      timestamp,
      tieId: String(message.providerSid || message.externalEventId || message.id || ''),
      status: String(message.status || ''),
      meta: [formatAppDateTime(timestamp) || cleanConversationText(timestamp), channelLabel ? `${channelLabel}${message.status ? ` · ${message.status}` : ''}` : ''].filter(Boolean).join(' · '),
      order: Number.isFinite(Number(message.order)) ? Number(message.order) : index,
      importOrder: index
    };
  }).filter(message => message.text || message.attachment?.url);
}

function compareProspectConversationMessages(a, b) {
  const at = Date.parse(a.timestamp || '');
  const bt = Date.parse(b.timestamp || '');
  if (Number.isFinite(at) && Number.isFinite(bt) && at !== bt) return at - bt;
  if (Number.isFinite(at) !== Number.isFinite(bt)) return Number.isFinite(at) ? -1 : 1;
  if (Number(a.order || 0) !== Number(b.order || 0)) return Number(a.order || 0) - Number(b.order || 0);
  if (a.tieId && b.tieId && a.tieId !== b.tieId) return a.tieId.localeCompare(b.tieId);
  return Number(a.importOrder || 0) - Number(b.importOrder || 0);
}

function yelpInitialRequestMessage(item, structured = []) {
  if (!String(item?.source || '').trim().toLowerCase().includes('yelp')) return null;
  let text = cleanConversationText(item?.need || '');
  if (!text) {
    const raw = cleanConversationText(item?.chatContext || '');
    const match = raw.match(/Customer request:\s*([\s\S]*?)(?=\s+\|\s+(Conversation:|Delivered|Sent|Received|My Leads|Contacted Lead Details)\b|$)/i);
    text = cleanConversationText(match?.[1] || '');
  }
  if (!text || ['/','-','—'].includes(text)) return null;
  const normalized = normalizeCustomerLookupText(text);
  const alreadyShown = structured.some(message => {
    const existing = normalizeCustomerLookupText(message.text || '');
    return existing && (existing === normalized || existing.includes(normalized) || normalized.includes(existing));
  });
  if (alreadyShown) return null;
  const timestamp = String(item.sourceCreatedAt || item.importedAt || (item.date ? `${item.date}T00:00:00` : ''));
  return {
    role: 'customer',
    title: lang === 'zh' ? '客户说 - Yelp 初始询价' : 'Customer - Initial Yelp Request',
    text,
    attachment: null,
    messageId: `yelp-initial-${item.id || item.externalId || ''}`,
    timestamp,
    tieId: `yelp-initial-${item.id || item.externalId || ''}`,
    status: '',
    meta: [formatAppDateTime(timestamp) || cleanConversationText(timestamp), 'Yelp'].filter(Boolean).join(' · '),
    order: -1,
    importOrder: -1
  };
}

// Imports serialize the same chat into chatContext. Keep genuinely distinct legacy history.
function isStructuredChatSnapshot(item) {
  const compact = value => cleanConversationText(value).replace(/\s+/g, ' ').trim();
  let rest = compact(item.chatContext).replace(/--- [^-]{1,60} 自动导入更新 ---/g,'').trim();
  if (!/^(客户|我们|系统)(\(| |:)/.test(rest)) return false;
  const entries = (item.conversationMessages || []).map(m => {
    const label = m.speaker==='shop'?'我们':m.speaker==='system'?'系统':'客户';
    return compact(label+(m.speakerName?'('+m.speakerName+')':'')+(m.timestamp?' '+m.timestamp:'')+': '+m.text);
  }).sort((a,b)=>b.length-a.length);
  while (rest) {
    const entry = entries.find(value => rest.startsWith(value));
    if (!entry) return false;
    rest = rest.slice(entry.length).trim();
  }
  return true;
}

function prospectConversationSegments(input) {
  const item = typeof input === 'object' && input ? input : null;
  if (item) {
    let structured = structuredProspectMessages(item);
    if (structured.length) {
      const hasMaterializedLegacy = (item.conversationMessages || []).some(message => message.source === 'legacy-conversation');
      const isYelpConversation = String(item.source || '').trim().toLowerCase().includes('yelp');
      // Yelp chatContext is an accumulated import snapshot (lead fields plus copies
      // of messages), not an additional message stream. Rendering it beside the
      // structured events creates fake alternating speakers and, because snapshot
      // rows have no source timestamp, incorrectly places them after the latest chat.
      if (item.chatContext && !hasMaterializedLegacy && !isYelpConversation && !isStructuredChatSnapshot(item)) {
        const legacyTimestamp = item.sourceCreatedAt || (item.date ? `${item.date}T00:00:00` : '');
        const legacy = prospectConversationSegments(item.chatContext).map((message, index) => {
          const leadForm = prospectIsYelpLeadFormMessage(
            { channel: item.source, text: message.text, messageType: message.messageType },
            item.source
          );
          const systemNotification = prospectIsYelpSystemNotificationMessage(
            { channel: item.source, text: message.text, messageType: message.messageType },
            item.source
          );
          return {
            ...message,
            role: leadForm || systemNotification ? 'system' : message.role,
            title: leadForm
              ? (lang === 'zh' ? 'Yelp 初始表单' : 'Yelp Lead Form')
              : systemNotification
                ? (lang === 'zh' ? 'Yelp 系统通知' : 'Yelp System Notice')
                : message.title,
            timestamp: leadForm ? legacyTimestamp : '',
            order: index,
            importOrder: index
          };
        });
        structured = [...legacy, ...structured];
      }
      const yelpInitialRequest = yelpInitialRequestMessage(item, structured);
      if (yelpInitialRequest) structured = [yelpInitialRequest, ...structured];
      const segments = [];
      structured
        .sort(compareProspectConversationMessages)
        .forEach(message => pushConversationSegment(segments, message.role, message.title, message.text, message.meta, message.attachment, message.messageId, message.status));
      return segments;
    }
  }
  const raw = cleanConversationText(item ? item.chatContext : input);
  if (!raw) return [];
  const segments = [];
  const leadMatch = raw.match(/Lead created:\s*([^|]+)/i);
  if (leadMatch) pushConversationSegment(segments, 'system', lang === 'zh' ? '线索创建时间' : 'Lead Created', leadMatch[1]);
  const customerRequest = raw.match(/Customer request:\s*([\s\S]*?)(?=\s+\|\s+(Conversation:|Delivered|Sent|Received|My Leads|Contacted Lead Details)\b|$)/i);
  if (customerRequest) pushConversationSegment(segments, 'customer', lang === 'zh' ? '客户说' : 'Customer', customerRequest[1]);
  const messagePattern = /\|\s*(Delivered|Sent|Received)\s*\|\s*([^|]{1,40})\s*\|\s*([\s\S]*?)(?=\s+\|\s*(Delivered|Sent|Received)\s*\||$)/gi;
  let match;
  while ((match = messagePattern.exec(raw))) {
    const role = /received/i.test(match[1]) ? 'customer' : 'shop';
    const title = role === 'customer' ? `${lang === 'zh' ? '客户回复' : 'Customer Reply'} ${match[2].trim()}` : `${lang === 'zh' ? '我们回复' : 'Our Reply'} ${match[2].trim()}`;
    pushConversationSegment(segments, role, title, match[3]);
  }
  if (!segments.length) {
    raw.split(/\n{2,}/).filter(Boolean).slice(0, 12).forEach((line, index) => {
      pushConversationSegment(segments, index % 2 ? 'shop' : 'customer', index % 2 ? (lang === 'zh' ? '我们回复' : 'Our Reply') : (lang === 'zh' ? '客户说' : 'Customer'), line);
    });
  }
  return segments;
}

function prospectConversationPreview(input) {
  const item = typeof input === 'object' && input ? input : {};
  const segments = prospectConversationSegments(input);
  const translation = cleanConversationText(item.chatTranslation || '');
  const reason = cleanConversationText(item.intentReason || '');
  if (!segments.length && !translation && !reason) {
    return `<div class="prospect-conversation empty">${lang === 'zh' ? '还没有聊天上下文。自动导入后，这里会按“客户说 / 我们说”展示完整沟通过程。' : 'No conversation context yet.'}</div>`;
  }
  return `<div class="prospect-conversation">
    <div class="conversation-title">${lang === 'zh' ? '客户沟通过程' : 'Conversation Flow'}<span>${segments.length} ${lang === 'zh' ? '段记录' : 'items'}</span></div>
    ${segments.length ? `<div class="conversation-flow">
      ${segments.map(segment => `<div class="conversation-segment ${segment.role}">
        <div class="conversation-role">${escapeHtml(segment.title)}</div>
        <div class="conversation-content">${escapeHtml(segment.text)}</div>
        ${segment.meta ? `<div class="conversation-meta">${escapeHtml(segment.meta)}</div>` : ''}
      </div>`).join('')}
    </div>` : ''}
    ${translation || reason ? `<div class="conversation-translation">
      ${translation ? `<div><strong>${lang === 'zh' ? '中文整理' : 'Chinese Summary'}</strong><p>${escapeHtml(translation)}</p></div>` : ''}
      ${reason ? `<div><strong>${lang === 'zh' ? '意向判断' : 'Intent Reason'}</strong><p>${escapeHtml(reason)}</p></div>` : ''}
    </div>` : ''}
  </div>`;
}

function prospectConversationSummary(input) {
  const item = typeof input === 'object' && input ? input : {};
  const segments = prospectConversationSegments(input);
  const customer = [...segments].reverse().find(item => item.role === 'customer');
  const shop = [...segments].reverse().find(item => item.role === 'shop');
  if (customer && shop) return `${lang === 'zh' ? '客户：' : 'Customer: '}${shortText(customer.text, 42)} / ${lang === 'zh' ? '我们：' : 'Us: '}${shortText(shop.text, 42)}`;
  if (customer) return `${lang === 'zh' ? '客户：' : 'Customer: '}${shortText(customer.text, 90)}`;
  if (shop) return `${lang === 'zh' ? '我们：' : 'Us: '}${shortText(shop.text, 90)}`;
  if (item.chatTranslation) return shortText(item.chatTranslation, 90);
  return shortText((item.chatContext || input || ''), 90);
}

function prospectActivityTime(item) {
  return item.updatedAt || item.importedAt || item.createdAt || item.date || '';
}

function prospectAddedTime(item) {
  return item.createdAt || item.importedAt || item.date || '';
}

function prospectCompactTime(value) {
  return formatAppDateTime(value).replace(/^\d{4}-/, '');
}

function prospectTimeCell(item) {
  const added = prospectCompactTime(prospectAddedTime(item));
  const updatedSource = item.updatedAt || item.importedAt || '';
  const updated = updatedSource && updatedSource !== prospectAddedTime(item) ? prospectCompactTime(updatedSource) : '';
  if (!added && !updated) return '';
  if (!updated || updated === added) return `<span class="prospect-time-line">${escapeHtml(added)}</span>`;
  return `<span class="prospect-time-line">${lang === 'zh' ? '加入' : 'Added'} ${escapeHtml(added)}</span><span class="note prospect-time-line">${lang === 'zh' ? '更新' : 'Updated'} ${escapeHtml(updated)}</span>`;
}

function customerPhoneMatchKey(value) {
  const digits = String(value || '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

function prospectHasGeneratedJob(item) {
  if (item.convertedJobId && (state.jobs || []).some(job => job.id === item.convertedJobId && !job.deletedAt)) return true;
  const sourceIds = new Set([item.id, item.promotedProspectId].filter(Boolean));
  return (state.jobs || []).some(job => !job.deletedAt && sourceIds.has(job.sourceProspectId));
}

function sortedProspectRows() {
  const grouped = new Map();
  for (const item of branchScopedRows(state.prospects || [])
    .filter(row => ['已预约', '已到店'].includes(String(row.status || '')))
    .filter(row => !prospectHasGeneratedJob(row))) {
    const phoneKey = customerPhoneMatchKey(item.phone);
    const key = phoneKey ? `phone:${phoneKey}` : `id:${item.id}`;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(item);
  }
  const appointmentToday = today();
  return [...grouped.values()]
    .map(mergeAppointmentProspectGroup)
    .sort((a, b) => {
      // Keep today's and upcoming visits ahead of overdue and undated records.
      const dateA = String(a.appointmentDate || '');
      const dateB = String(b.appointmentDate || '');
      const groupA = !dateA ? 2 : dateA < appointmentToday ? 1 : 0;
      const groupB = !dateB ? 2 : dateB < appointmentToday ? 1 : 0;
      if (groupA !== groupB) return groupA - groupB;
      const dateDiff = groupA === 1 ? dateB.localeCompare(dateA) : dateA.localeCompare(dateB);
      if (dateDiff) return dateDiff;
      const timeDiff = String(a.appointmentTime || '23:59').localeCompare(String(b.appointmentTime || '23:59'));
      if (timeDiff) return timeDiff;
      const activityDiff = new Date(prospectActivityTime(b)).getTime() - new Date(prospectActivityTime(a)).getTime();
      if (Number.isFinite(activityDiff) && activityDiff) return activityDiff;
      return String(b.date || '').localeCompare(String(a.date || ''));
    });
}

function mergeAppointmentProspectGroup(group) {
  const rows = [...group].sort((a, b) => {
    const statusDiff = Number(b.status === '已到店') - Number(a.status === '已到店');
    const appointmentDiff = Number(Boolean(b.appointmentDate || b.appointmentTime)) - Number(Boolean(a.appointmentDate || a.appointmentTime));
    const completenessDiff = [b.customer, b.phone, b.vehicle, b.need, b.service, b.ownerId].filter(Boolean).length - [a.customer, a.phone, a.vehicle, a.need, a.service, a.ownerId].filter(Boolean).length;
    return statusDiff || appointmentDiff || completenessDiff || new Date(prospectActivityTime(b)).getTime() - new Date(prospectActivityTime(a)).getTime();
  });
  const merged = { ...rows[0], _kind: 'prospect', _duplicateProspectIds: rows.map(item => item.id) };
  const fillFields = ['customer', 'phone', 'vehicle', 'service', 'package', 'source', 'appointmentDate', 'appointmentTime', 'ownerId', 'ownerName', 'intentLevel', 'callNote', 'note', 'notes', 'price'];
  for (const field of fillFields) {
    if (merged[field]) continue;
    const value = rows.map(item => item[field]).find(Boolean);
    if (value !== undefined) merged[field] = value;
  }
  const needs = [...new Set(rows.map(item => String(item.need || '').trim()).filter(Boolean))].sort((a, b) => b.length - a.length);
  if (needs.length) merged.need = needs[0];
  if (rows.some(item => item.status === '已到店')) merged.status = '已到店';
  const messages = [];
  const messageKeys = new Set();
  for (const item of rows) {
    for (const message of (item.conversationMessages || [])) {
      const key = String(message.providerSid || message.id || `${message.timestamp || message.createdAt}|${message.direction}|${message.text}`);
      if (messageKeys.has(key)) continue;
      messageKeys.add(key);
      messages.push(message);
    }
  }
  messages.sort((a, b) => String(a.timestamp || a.createdAt || '').localeCompare(String(b.timestamp || b.createdAt || '')));
  merged.conversationMessages = messages;
  return merged;
}

function prospectSearchText(item) {
  const rep = (state.customerServiceReps || []).find(row => row.id === item.ownerId);
  return [
    item.date, item.source, item.customer, item.phone, item.vehicle, item.need,
    item.appointmentDate, item.appointmentTime, rep?.name, item.ownerName,
    item.intentLevel, item.status, item.callNote, item.note, item.notes, item.package,
    prospectConversationSummary(item._prospect || item)
  ].map(normalizeCustomerLookupText).join('|');
}

function searchedProspectRows() {
  const rows = sortedProspectRows();
  const query = normalizeCustomerLookupText(prospectSearch);
  return query ? rows.filter(item => prospectSearchText(item).includes(query)) : rows;
}

function prospectSearchCountText() {
  const total = sortedProspectRows().length;
  const matched = searchedProspectRows().length;
  return lang === 'zh' ? `找到 ${matched} / ${total} 位客户` : `Found ${matched} / ${total} customers`;
}

function prospectSearchBox() {
  return `<div class="search-row prospect-search" role="search" aria-label="${lang === 'zh' ? '搜索预约到店客户' : 'Search appointment / arrival customers'}">
    <input id="prospectSearchInput" value="${escapeHtml(prospectSearch)}" placeholder="${lang === 'zh' ? '搜索客户姓名、电话、车型、需求、平台、跟进人员…' : 'Search name, phone, vehicle, request, platform, or owner…'}" oninput="setProspectSearch(this.value)" autocomplete="off" />
    <button class="btn" onclick="setProspectSearch('')">${t('clearSearch')}</button>
    <span id="prospectSearchCount" class="note">${prospectSearchCountText()}</span>
  </div>`;
}

function prospectTable(rows = searchedProspectRows()) {
  return `<div class="appointment-board">
  ${rows.map(item => {
    const rep = (state.customerServiceReps || []).find(x => x.id === item.ownerId);
    const isJob = item._kind === 'job';
    const stage = isJob && ['施工中', '待质检', '返工'].includes(item.status) ? 'workshop' : item.status === '已到店' ? 'arrived' : 'appointment';
    const stageLabel = isJob ? item.status : (item.status === '已到店' ? (lang === 'zh' ? '已经到店' : 'Arrived') : (lang === 'zh' ? '预约待到店' : 'Appointment'));
    const chatItem = item._prospect || item;
    const openAction = isJob && !item._prospect ? `openJob('${item.id}')` : `openProspectWorkspace('prospects','${chatItem.id}')`;
    const serviceText = isJob ? serviceLabelList(item) : (item.service ? (serviceNames[item.service] || item.service) : '');
    const needText = item.need || item.notes || item.note || '';
    const appointmentText = [item.appointmentDate, item.appointmentTime].filter(Boolean).join(' ');
    return `<article class="appointment-card ${stage}" onclick="${openAction}">
      <header><span class="appointment-stage">${escapeHtml(stageLabel)}</span><span class="appointment-source">${escapeHtml(item.source || '')}</span></header>
      <div class="appointment-time"><span>⏰</span><div><small>${lang === 'zh' ? '预约时间' : 'Appointment'}</small><strong>${escapeHtml(appointmentText || (lang === 'zh' ? '待确认时间' : 'Time pending'))}</strong></div></div>
      <h3>${escapeHtml(item.customer || (lang === 'zh' ? '未命名客户' : 'Unnamed customer'))}</h3>
      <div class="appointment-phone">${escapeHtml(item.phone || '')}</div>
      <dl>
        <div><dt>${lang === 'zh' ? '车辆' : 'Vehicle'}</dt><dd>${escapeHtml(item.vehicle || '—')}</dd></div>
        <div><dt>${lang === 'zh' ? '贴膜项目' : 'Service'}</dt><dd>${escapeHtml(serviceText || item.package || '—')}</dd></div>
        <div class="appointment-need"><dt>${lang === 'zh' ? '客户需求 / 沟通重点' : 'Customer request'}</dt><dd>${escapeHtml(shortText(needText, 150) || '—')}</dd></div>
        ${Number(item.price || 0) > 0 ? `<div><dt>${lang === 'zh' ? '谈定价格' : 'Agreed price'}</dt><dd class="appointment-price">${currency.format(Number(item.price || 0))}</dd></div>` : ''}
      </dl>
      <footer><span>${lang === 'zh' ? '负责人' : 'Owner'}：${rep ? escapeHtml(rep.name) : escapeHtml(item.ownerName || '') || t('unassigned')}</span><div>
        ${!isJob && hasPerm('prospectsEdit') ? `<button class="btn appointment-card-secondary" onclick="event.stopPropagation();openJobFromProspect('${item.id}')">${lang === 'zh' ? '生成施工单' : 'Create job'}</button>` : ''}
        <button class="btn primary" onclick="event.stopPropagation();${openAction}">${isJob && !item._prospect ? (lang === 'zh' ? '查看施工单' : 'View job') : (lang === 'zh' ? '资料与聊天' : 'Details & chat')}</button>
      </div></footer>
    </article>`;
  }).join('')}
  ${rows.length ? '' : `<div class="empty-state">${lang === 'zh' ? '目前没有已预约或已到店、且尚未生成施工单的客户。' : 'No appointed or arrived customers are waiting for job creation.'}</div>`}
  </div>`;
}

function appointmentAlertStorageKey() {
  return `filmShopCloud.appointmentAlertCutoff.${user?.id || user?.email || 'user'}`;
}

function persistentAlertStorageKey() {
  return `filmShopCloud.persistentAlerts.v1.${user?.id || user?.email || 'user'}`;
}

function persistentAlertState() {
  try {
    const saved = JSON.parse(localStorage.getItem(persistentAlertStorageKey()) || '{}');
    return {
      appointments: saved.appointments && typeof saved.appointments === 'object' ? saved.appointments : {},
      messages: saved.messages && typeof saved.messages === 'object' ? saved.messages : {}
    };
  } catch {
    return { appointments: {}, messages: {} };
  }
}

function savePersistentAlertState(value) {
  localStorage.setItem(persistentAlertStorageKey(), JSON.stringify(value));
}

function registerAppointmentAlerts(items) {
  if (!items.length) return;
  const saved = persistentAlertState();
  items.forEach(item => {
    if (item?.id && !saved.appointments[item.id]) saved.appointments[item.id] = { nextAt: 0 };
  });
  savePersistentAlertState(saved);
}

function checkNewAppointmentAlerts() {
  if (!state || !user || !['manager', 'owner'].includes(user.role)) return;
  const key = appointmentAlertStorageKey();
  const previous = Number(localStorage.getItem(key) || 0);
  const now = Date.now();
  localStorage.setItem(key, String(now));
  if (!previous) return;
  const incoming = (state.prospects || []).filter(item => {
    const created = new Date(item.createdAt || item.updatedAt || 0).getTime();
    return ['已预约', '已到店'].includes(String(item.status || '')) && Number.isFinite(created) && created > previous && created <= now;
  });
  registerAppointmentAlerts(incoming);
  checkPersistentAlerts();
}

function showAppointmentAlert(item, count = 1, reminderIds = [item.id]) {
  activeAppointmentReminderId = item.id;
  let overlay = document.getElementById('appointmentReminderOverlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'appointmentReminderOverlay';
    overlay.className = 'appointment-reminder-overlay';
    document.body.appendChild(overlay);
  }
  const appointment = [item.appointmentDate, item.appointmentTime].filter(Boolean).join(' ') || (lang === 'zh' ? '时间待确认' : 'Time pending');
  activePersistentAlertKind = 'appointment';
  activePersistentAlertIds = reminderIds.filter(Boolean);
  overlay.innerHTML = `<div class="appointment-reminder-box"><div class="appointment-reminder-bell">⭐</div><div><small>${lang === 'zh' ? `店长提醒 · ${count} 位预约客户待查看（每1小时提醒）` : `${count} appointment customer(s) need attention (hourly reminder)`}</small><h2>${escapeHtml(item.customer || item.phone || (lang === 'zh' ? '新预约客户' : 'New appointment'))}</h2><p><strong>${lang === 'zh' ? '预约时间' : 'Appointment'}：</strong>${escapeHtml(appointment)}<br><strong>${lang === 'zh' ? '车辆 / 需求' : 'Vehicle / request'}：</strong>${escapeHtml([item.vehicle, item.need].filter(Boolean).join(' · ') || '—')}</p><div class="personal-reminder-buttons"><button class="btn" onclick="closeAppointmentAlert(true)">${lang === 'zh' ? '1小时后再提醒' : 'Remind in 1 hour'}</button><button class="btn primary" onclick="openAppointmentAlertCustomer('${item.id}')">${lang === 'zh' ? '立即查看并跟进' : 'View and follow up'}</button></div></div></div>`;
  overlay.classList.add('open');
  playPersonalReminderSound();
}

function closeAppointmentAlert(snooze = false) {
  if (snooze && activeAppointmentReminderId) {
    const saved = persistentAlertState();
    const group = activePersistentAlertKind === 'message' ? saved.messages : saved.appointments;
    (activePersistentAlertIds.length ? activePersistentAlertIds : [activeAppointmentReminderId]).forEach(id => {
      group[id] = { nextAt: Date.now() + PERSISTENT_ALERT_REPEAT_MS };
    });
    savePersistentAlertState(saved);
  }
  document.getElementById('appointmentReminderOverlay')?.classList.remove('open');
  activeAppointmentReminderId = '';
  activePersistentAlertKind = '';
  activePersistentAlertIds = [];
}

function openAppointmentAlertCustomer(id) {
  const saved = persistentAlertState();
  delete saved.appointments[id];
  savePersistentAlertState(saved);
  closeAppointmentAlert();
  setPage('prospects');
  openProspectWorkspace('prospects', id);
}

function internalMessageReminderThreadId(message) {
  if (message.groupId === CUSTOMER_CODEX_GROUP_ID) return CUSTOMER_CODEX_ID;
  if (message.scope === 'group') return GROUP_CHAT_ID;
  return message.fromUserId || GROUP_CHAT_ID;
}

function showInternalMessageAlert(message, count, reminderIds = [message.id]) {
  activeAppointmentReminderId = message.id;
  activePersistentAlertKind = 'message';
  activePersistentAlertIds = reminderIds.filter(Boolean);
  let overlay = document.getElementById('appointmentReminderOverlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'appointmentReminderOverlay';
    overlay.className = 'appointment-reminder-overlay';
    document.body.appendChild(overlay);
  }
  const sender = message.fromName || messageUsers().find(item => item.id === message.fromUserId)?.name || (lang === 'zh' ? '同事' : 'Coworker');
  const preview = message.text || message.attachment?.name || (lang === 'zh' ? '新的附件消息' : 'New attachment');
  overlay.innerHTML = `<div class="appointment-reminder-box"><div class="appointment-reminder-bell">📩</div><div><small>${lang === 'zh' ? `站内新消息 · ${count} 条未读（每1小时提醒）` : `${count} unread internal message(s) (hourly reminder)`}</small><h2>${escapeHtml(sender)}</h2><p>${escapeHtml(shortText(preview, 220))}</p><div class="personal-reminder-buttons"><button class="btn" onclick="closeAppointmentAlert(true)">${lang === 'zh' ? '1小时后再提醒' : 'Remind in 1 hour'}</button><button class="btn primary" onclick="openInternalMessageAlert('${message.id}','${escapeJs(internalMessageReminderThreadId(message))}')">${lang === 'zh' ? '立即查看' : 'View now'}</button></div></div></div>`;
  overlay.classList.add('open');
  playPersonalReminderSound();
}

function openInternalMessageAlert(messageId, threadId) {
  const saved = persistentAlertState();
  delete saved.messages[messageId];
  savePersistentAlertState(saved);
  closeAppointmentAlert();
  openMessages(threadId);
}

function checkPersistentAlerts() {
  if (!state || !user || document.querySelector('.appointment-reminder-overlay.open')) return;
  const now = Date.now();
  const saved = persistentAlertState();
  const validAppointments = new Map((state.prospects || []).filter(item => ['已预约', '已到店'].includes(String(item.status || ''))).map(item => [item.id, item]));
  Object.keys(saved.appointments).forEach(id => { if (!validAppointments.has(id)) delete saved.appointments[id]; });
  const dueAppointments = Object.entries(saved.appointments).filter(([id, value]) => validAppointments.has(id) && Number(value?.nextAt || 0) <= now);
  if (dueAppointments.length) {
    savePersistentAlertState(saved);
    showAppointmentAlert(validAppointments.get(dueAppointments[0][0]), dueAppointments.length, dueAppointments.map(([id]) => id));
    return;
  }
  const unread = unreadMessages();
  const unreadById = new Map(unread.map(message => [message.id, message]));
  Object.keys(saved.messages).forEach(id => { if (!unreadById.has(id)) delete saved.messages[id]; });
  unread.forEach(message => { if (!saved.messages[message.id]) saved.messages[message.id] = { nextAt: 0 }; });
  const dueMessages = unread.filter(message => Number(saved.messages[message.id]?.nextAt || 0) <= now);
  savePersistentAlertState(saved);
  if (dueMessages.length) showInternalMessageAlert(dueMessages[0], dueMessages.length, dueMessages.map(message => message.id));
}

function startPersistentAlertChecks() {
  if (!token || !state) return;
  if (!persistentAlertTimer) persistentAlertTimer = setInterval(checkPersistentAlerts, PERSISTENT_ALERT_CHECK_MS);
  checkPersistentAlerts();
}

function stopPersistentAlertChecks() {
  clearInterval(persistentAlertTimer);
  persistentAlertTimer = null;
  closeAppointmentAlert();
}

function allCustomerCenterRows() {
  if (customerCenterAllRowsCache) return customerCenterAllRowsCache;
  const scopedProspects = branchScopedRows(state.prospects || []);
  const promotedIds = new Set(scopedProspects.map(item => item.id));
  const regular = branchScopedRows(state.customerConversations || [])
    .filter(item => !item.promotedProspectId || !promotedIds.has(item.promotedProspectId))
    .map(item => ({ ...item, _collection: 'customerConversations', _highIntent: false }));
  const highIntent = scopedProspects.map(item => ({ ...item, _collection: 'prospects', _highIntent: true }));
  customerCenterAllRowsCache = [...regular, ...highIntent].sort((a, b) => {
    const newDifference = Number(Boolean(b.newCustomer) && String(b.status || '') !== '暂时无需回复') - Number(Boolean(a.newCustomer) && String(a.status || '') !== '暂时无需回复');
    const pendingDifference = Number(customerAwaitingReply(b)) - Number(customerAwaitingReply(a));
    return newDifference || pendingDifference || new Date(prospectActivityTime(b)).getTime() - new Date(prospectActivityTime(a)).getTime();
  });
  return customerCenterAllRowsCache;
}

function customerCenterRows() {
  const cacheKey = customerCenterShowInvalid ? 'invalid' : 'active';
  if (customerCenterRowsCache.has(cacheKey)) return customerCenterRowsCache.get(cacheKey);
  const movedStatuses = new Set(['已预约', '已到店']);
  const rows = allCustomerCenterRows().filter(item => {
    const status = String(item.status || '');
    if (customerCenterShowInvalid) return status === '无效';
    if (status === '无效' || movedStatuses.has(status)) return false;
    if (!Object.hasOwn(item, '_customerCenterHasGeneratedJob')) item._customerCenterHasGeneratedJob = prospectHasGeneratedJob(item);
    return !item._customerCenterHasGeneratedJob;
  });
  customerCenterRowsCache.set(cacheKey, rows);
  return rows;
}

function invalidCustomerCenterCount() {
  return allCustomerCenterRows().filter(item => String(item.status || '') === '无效').length;
}

function customerReplyState(item) {
  if (item?._customerReplyState) return item._customerReplyState;
  if (String(item?.status || '') === '暂时无需回复') return (item._customerReplyState = { pending: false, count: 0, latest: null });
  const messages = (Array.isArray(item?.conversationMessages) ? item.conversationMessages : [])
    .map((message, index) => ({
      message,
      index,
      role: prospectIsYelpLeadFormMessage(message, item?.source) || prospectIsYelpSystemNotificationMessage(message, item?.source)
        ? 'system'
        : String(message.direction || '').toLowerCase() === 'inbound'
        ? 'customer'
        : String(message.direction || '').toLowerCase() === 'outbound'
          ? 'shop'
          : prospectSpeakerRole(message.speaker || message.role || message.senderType, message.speakerName || message.name || ''),
      at: new Date(message.timestamp || message.time || message.createdAt || 0).getTime()
    }))
    .filter(row => row.role === 'customer' || row.role === 'shop')
    .sort((a, b) => (Number.isFinite(a.at) && Number.isFinite(b.at) && a.at !== b.at) ? a.at - b.at : a.index - b.index);
  const latest = messages[messages.length - 1];
  if (!latest || latest.role !== 'customer') return (item._customerReplyState = { pending: false, count: 0, latest: null });
  let count = 0;
  for (let index = messages.length - 1; index >= 0 && messages[index].role === 'customer'; index -= 1) count += 1;
  return (item._customerReplyState = { pending: true, count, latest: latest.message });
}

function customerAwaitingReply(item) {
  return customerReplyState(item).pending;
}

function customerHasOutboundMessage(item) {
  return (Array.isArray(item?.conversationMessages) ? item.conversationMessages : []).some(message =>
    String(message.direction || '').toLowerCase() === 'outbound'
  );
}

function customerAgentSends(item) {
  const generic = Array.isArray(item?.agentSends) ? item.agentSends : [];
  const legacySms = (Array.isArray(item?.agentSmsSends) ? item.agentSmsSends : [])
    .filter(row => !generic.some(send => send.requestId === row.requestId))
    .map(row => ({ ...row, channel: 'sms' }));
  return [...generic, ...legacySms].sort((a, b) => String(a.sentAt || '').localeCompare(String(b.sentAt || '')));
}

function appNowMinuteKey() {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: APP_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false
  }).formatToParts(new Date()).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

function customerFollowUpKey(item) {
  if (!item?.followUpDate) return '';
  return `${item.followUpDate}T${item.followUpTime || '09:00'}`;
}

function customerTaskType(item) {
  if (String(item?.status || '') === '暂时无需回复') return '';
  if (customerAwaitingReply(item)) return 'reply';
  const followUpKey = customerFollowUpKey(item);
  if (followUpKey && followUpKey <= appNowMinuteKey()) return 'followup';
  if (followUpKey) return 'future';
  if (!customerHasOutboundMessage(item)) return 'first';
  return '';
}

function customerTaskRows() {
  const priority = { reply: 0, followup: 1, first: 2, future: 3 };
  if (customerTaskFilter === 'sent') {
    return allCustomerCenterRows()
      .filter(item => customerAgentSends(item).length)
      .map(item => ({ ...item, _taskType: 'sent' }))
      .sort((a, b) => {
        const aSends = customerAgentSends(a);
        const bSends = customerAgentSends(b);
        const aSent = aSends[aSends.length - 1]?.sentAt || '';
        const bSent = bSends[bSends.length - 1]?.sentAt || '';
        return String(bSent).localeCompare(String(aSent));
      });
  }
  return customerCenterRows().map(item => ({ ...item, _taskType: customerTaskType(item) }))
    .filter(item => item._taskType && (customerTaskFilter === 'all' || item._taskType === customerTaskFilter))
    .sort((a, b) => {
      const typeDiff = priority[a._taskType] - priority[b._taskType];
      if (typeDiff) return typeDiff;
      if (a._taskType === 'followup' || a._taskType === 'future') return customerFollowUpKey(a).localeCompare(customerFollowUpKey(b));
      if (a._taskType === 'first') return new Date(prospectActivityTime(b)).getTime() - new Date(prospectActivityTime(a)).getTime();
      return new Date(prospectActivityTime(a)).getTime() - new Date(prospectActivityTime(b)).getTime();
    });
}

function customerTaskCounts() {
  const counts = { reply: 0, first: 0, followup: 0, future: 0, sent: 0 };
  customerCenterRows().forEach(item => { const type = customerTaskType(item); if (counts[type] !== undefined) counts[type] += 1; });
  counts.sent = allCustomerCenterRows().filter(item => customerAgentSends(item).length).length;
  return counts;
}

function customerTaskTypeLabel(type) {
  return {
    reply: lang === 'zh' ? '客户待回复' : 'Reply needed',
    first: lang === 'zh' ? '新客户首聊' : 'First contact',
    followup: lang === 'zh' ? '到期跟进' : 'Follow-up due',
    future: lang === 'zh' ? '未来跟进' : 'Upcoming',
    sent: lang === 'zh' ? 'AI 已处理' : 'Handled by AI'
  }[type] || '';
}

function setCustomerTaskFilter(type) {
  customerTaskFilter = type || 'all';
  render();
}

function customerTaskCenterView() {
  const counts = customerTaskCounts();
  const rows = customerTaskRows();
  const filters = [
    ['all', lang === 'zh' ? '全部任务' : 'All tasks', counts.reply + counts.first + counts.followup + counts.future],
    ['reply', lang === 'zh' ? '待回复' : 'Replies', counts.reply],
    ['first', lang === 'zh' ? '新客户首聊' : 'First contact', counts.first],
    ['followup', lang === 'zh' ? '到期跟进' : 'Due follow-ups', counts.followup],
    ['future', lang === 'zh' ? '未来跟进' : 'Upcoming', counts.future],
    ['sent', lang === 'zh' ? 'AI 已处理' : 'Handled by AI', counts.sent]
  ];
  const filterHtml = `<div class="customer-task-filters">${filters.map(([id, label, count]) => `<button class="customer-task-filter ${customerTaskFilter === id ? 'active' : ''}" onclick="setCustomerTaskFilter('${id}')"><span>${escapeHtml(label)}</span><strong>${count}</strong></button>`).join('')}</div>`;
  const cards = `<div class="customer-task-grid">${rows.map(customerTaskCard).join('')}${rows.length ? '' : `<div class="customer-task-empty"><strong>${lang === 'zh' ? '当前队列已经处理完成' : 'This queue is clear'}</strong><span>${lang === 'zh' ? '系统会继续实时接收新客户和客户短信。' : 'New customers and messages will continue to appear automatically.'}</span></div>`}</div>`;
  const actions = `<button id="customerAiBatchButton" class="btn primary" onclick="batchGenerateCustomerAiDrafts()">${lang === 'zh' ? '批量生成草稿（前5条）' : 'Batch draft first 5'}</button><button class="btn" onclick="sync()">${lang === 'zh' ? '立即刷新' : 'Refresh now'}</button>`;
  return panel(t('customerTasks'), actions, `${filterHtml}<div class="customer-task-guide">${lang === 'zh' ? '处理顺序：客户待回复 → 到期跟进 → 新客户首聊。批量生成只保存草稿，不会自动发送；已有草稿的客户会跳过。' : 'Priority: replies, due follow-ups, then first contact. Batch drafting only saves drafts and never sends; customers with existing drafts are skipped.'}</div><div id="customerAiBatchStatus" class="customer-task-batch-status"></div>${cards}`);
}

function customerTaskCard(item) {
  const replyState = customerReplyState(item);
  const latestText = replyState.latest ? cleanConversationText(replyState.latest.text || replyState.latest.message || replyState.latest.content || '') : '';
  const claimedByCodex = String(item.taskClaimedByUserId || '').startsWith('customer-service-agent-') && Date.now() - new Date(item.taskClaimedAt || 0).getTime() < 15 * 60 * 1000;
  const schedule = customerFollowUpKey(item) ? `${item.followUpDate} ${item.followUpTime || '09:00'}` : '';
  const agentSends = customerAgentSends(item);
  const latestAgentSend = item._taskType === 'sent' ? agentSends[agentSends.length - 1] : null;
  const sentMessage = item._taskType === 'sent'
    ? [...(item.conversationMessages || [])].reverse().find(message =>
      String(message.direction || '').toLowerCase() === 'outbound'
      && (!latestAgentSend?.channel || String(message.channel || '').toLowerCase() === String(latestAgentSend.channel).toLowerCase())
      && (!latestAgentSend?.sentAt || String(message.timestamp || '') === String(latestAgentSend.sentAt))
    )?.text || ''
    : '';
  const sentAt = latestAgentSend?.sentAt ? new Date(latestAgentSend.sentAt).toLocaleString(lang === 'zh' ? 'zh-CN' : 'en-US') : '';
  const draft = item.agentReplyDraft?.text ? item.agentReplyDraft : null;
  return `<article class="customer-task-card ${item._taskType}">
    <header><span class="customer-task-kind">${customerTaskTypeLabel(item._taskType)}</span><span class="customer-task-source">${escapeHtml(item.source || '')}</span></header>
    <h3>${escapeHtml(item.customer || (lang === 'zh' ? '未命名客户' : 'Unnamed customer'))}</h3>
    <div class="customer-task-phone">${escapeHtml(item.phone || (lang === 'zh' ? '未填写电话' : 'No phone'))}</div>
    <dl><div><dt>${lang === 'zh' ? '车辆' : 'Vehicle'}</dt><dd>${escapeHtml(item.vehicle || '—')}</dd></div><div><dt>${lang === 'zh' ? '需求' : 'Request'}</dt><dd>${escapeHtml(shortText(item.need || '—', 90))}</dd></div></dl>
    ${latestText ? `<div class="customer-task-message"><small>${lang === 'zh' ? '客户最新消息' : 'Latest customer message'}</small>${escapeHtml(shortText(latestText, 150))}</div>` : ''}
    ${sentMessage ? `<div class="customer-task-message"><small>${lang === 'zh' ? `AI 最近发送${sentAt ? ` · ${sentAt}` : ''}` : `Latest AI message${sentAt ? ` · ${sentAt}` : ''}`}</small>${escapeHtml(shortText(sentMessage, 220))}</div>` : ''}
    ${draft ? `<div class="customer-task-message customer-task-draft"><small>${lang === 'zh' ? `已有AI草稿 · ${escapeHtml(formatAppDateTime(draft.createdAt || ''))}` : `AI draft ready · ${escapeHtml(formatAppDateTime(draft.createdAt || ''))}`}</small>${escapeHtml(shortText(draft.text, 220))}</div>` : ''}
    ${schedule ? `<div class="customer-task-schedule"><strong>⏰ ${escapeHtml(schedule)}</strong><span>${escapeHtml(item.followUpReason || (lang === 'zh' ? '定时跟进' : 'Scheduled follow-up'))}</span></div>` : ''}
    <footer><span>${item._taskType === 'sent' ? (lang === 'zh' ? '已由 AI 处理' : 'Handled by AI') : draft ? (lang === 'zh' ? '已有草稿，待人工确认' : 'Draft ready for review') : claimedByCodex ? `${lang === 'zh' ? 'AI 正在处理：' : 'AI in progress: '}${escapeHtml(item.taskClaimedByName || '')}` : (lang === 'zh' ? '系统AI待生成' : 'Ready for system AI')}</span><div>${item._taskType === 'sent' ? '' : `<button class="btn" onclick="openCustomerTaskAiDraft('${item._collection}','${item.id}')">${draft ? (lang === 'zh' ? '打开/重新生成' : 'Open / regenerate') : (lang === 'zh' ? '打开并AI生成' : 'Open + AI draft')}</button>`}<button class="btn primary" onclick="openProspectWorkspace('${item._collection}','${item.id}',true)">${lang === 'zh' ? '查看完整聊天' : 'View full chat'}</button></div></footer>
  </article>`;
}

function openCustomerTaskAiDraft(collection, id) {
  openProspectWorkspace(collection, id);
  setTimeout(() => generateCustomerAiReplyDraft(), 100);
}

async function batchGenerateCustomerAiDrafts() {
  if (!hasPerm('prospectsEdit')) return;
  const filterLabel = customerTaskTypeLabel(customerTaskFilter) || (lang === 'zh' ? '全部任务' : 'all tasks');
  const message = lang === 'zh'
    ? `将按当前筛选“${filterLabel}”批量生成前5条AI草稿。\n\n只保存草稿，不会发送给客户；已有草稿会跳过。继续吗？`
    : `Generate AI drafts for the first 5 items in the current "${filterLabel}" queue?\n\nThis only saves drafts and will not send messages. Existing drafts are skipped.`;
  if (!confirm(message)) return;
  const button = document.getElementById('customerAiBatchButton');
  const status = document.getElementById('customerAiBatchStatus');
  if (button) {
    button.disabled = true;
    button.textContent = lang === 'zh' ? '批量生成中...' : 'Batch drafting...';
  }
  if (status) status.textContent = lang === 'zh' ? 'AI 正在按队列生成草稿，请不要关闭页面。' : 'AI is drafting in queue. Keep this page open.';
  try {
    const filter = ['all', 'reply', 'first', 'followup'].includes(customerTaskFilter) ? customerTaskFilter : 'active';
    const result = await api('/api/customer-ai/reply-drafts/batch', {
      method: 'POST',
      body: JSON.stringify({ filter, limit: 5, skipExisting: true })
    });
    state = result.data;
    broadcastDataChange();
    render();
    const failures = (result.results || []).filter(row => !row.ok);
    const failureText = failures.length ? `\n${failures.map(row => `${row.customer || row.id}: ${row.error}`).join('\n')}` : '';
    alert(lang === 'zh'
      ? `批量草稿完成：成功 ${result.succeeded}，失败 ${result.failed}，处理 ${result.processed}。${failureText}`
      : `Batch drafting complete: ${result.succeeded} succeeded, ${result.failed} failed, ${result.processed} processed.${failureText}`);
  } catch (err) {
    alert(err.message);
    if (button) {
      button.disabled = false;
      button.textContent = lang === 'zh' ? '批量生成草稿（前5条）' : 'Batch draft first 5';
    }
    if (status) status.textContent = '';
  }
}

async function claimAndOpenCustomerTask(collection, id) {
  try {
    const result = await api(`/api/customer-tasks/${collection}/${id}/claim`, { method: 'POST', body: '{}' });
    state = result.data;
    broadcastDataChange();
    openProspectWorkspace(collection, id);
  } catch (err) { alert(err.message); }
}

function scheduleCustomerFollowUp(collection, id) {
  const item = (state[collection] || []).find(row => row.id === id);
  if (!item) return;
  const body = formHtml([
    ['taskFollowUpDate', lang === 'zh' ? '下次跟进日期' : 'Follow-up date', 'date', item.followUpDate || today()],
    ['taskFollowUpTime', lang === 'zh' ? '跟进时间' : 'Time', 'time', item.followUpTime || '10:00'],
    ['taskFollowUpReason', lang === 'zh' ? '跟进原因' : 'Reason', 'textarea', item.followUpReason || '']
  ]);
  openModal(lang === 'zh' ? '设置客户跟进' : 'Schedule follow-up', body, async () => {
    const payload = { ...item, followUpDate: document.getElementById('taskFollowUpDate').value, followUpTime: document.getElementById('taskFollowUpTime').value, followUpReason: document.getElementById('taskFollowUpReason').value.trim(), followUpCompletedAt: '' };
    if (!payload.followUpDate) return alert(lang === 'zh' ? '请选择跟进日期。' : 'Choose a follow-up date.');
    try { state = await api(`/api/${collection}/${id}`, { method: 'PUT', body: JSON.stringify(payload) }); closeModal(); broadcastDataChange(); render(); } catch (err) { alert(err.message); }
  });
}

function customerCenterSearchText(item) {
  if (item._customerCenterSearchText) return item._customerCenterSearchText;
  const rep = (state.customerServiceReps || []).find(row => row.id === item.ownerId);
  const messageText = (Array.isArray(item.conversationMessages) ? item.conversationMessages : [])
    .map(message => message?.text || message?.message || message?.content || '')
    .join(' ');
  const text = [
    item.date, item.source, item.customer, item.phone, item.vehicle, item.need,
    item.appointmentDate, item.appointmentTime, rep?.name, item.ownerName,
    item.intentLevel, item.status, item.callNote, item.note,
    item.chatContext, item.chatTranslation, item.intentReason, messageText
  ].map(normalizeCustomerLookupText).join('|');
  // Customer-center view rows are disposable copies, so caching the normalized
  // lookup text here avoids reparsing every message for every keystroke without
  // risking stale persisted data.
  item._customerCenterSearchText = text;
  return text;
}

function normalizeCustomerLookupText(value) {
  return normalizeSearchText(value).replace(/[^\p{L}\p{N}]/gu, '');
}

function searchedCustomerCenterRows() {
  const rows = customerCenterRows().filter(item => !customerCenterPendingOnly || customerAwaitingReply(item));
  const query = normalizeCustomerLookupText(customerCenterSearch);
  return query ? rows.filter(item => customerCenterSearchText(item).includes(query)) : rows;
}

function customerCenterSearchCountText() {
  const total = customerCenterRows().length;
  const matched = searchedCustomerCenterRows().length;
  const pending = customerCenterRows().filter(customerAwaitingReply).length;
  const fresh = customerCenterRows().filter(item => item.newCustomer && String(item.status || '') !== '暂时无需回复').length;
  if (customerCenterShowInvalid) return lang === 'zh' ? `无效客户 ${matched} / ${total} 位 · 可点击客户重新修改状态` : `${matched} / ${total} invalid customers · Open one to restore its status`;
  return lang === 'zh' ? `待跟进 ${matched} / ${total} 位客户 · ${fresh} 位新客户 · ${pending} 位待回复` : `Active ${matched} / ${total} customers · ${fresh} new · ${pending} awaiting reply`;
}

function customerCenterSearchBox() {
  const invalidCount = invalidCustomerCenterCount();
  return `<div class="search-row customer-center-search" role="search" aria-label="${lang === 'zh' ? '搜索客户' : 'Search customers'}">
    <input id="customerCenterSearchInput" value="${escapeHtml(customerCenterSearch)}" placeholder="${lang === 'zh' ? '搜索客户姓名、电话、车型、需求、平台、跟进人员…' : 'Search name, phone, vehicle, request, platform, or owner…'}" oninput="setCustomerCenterSearch(this.value)" autocomplete="off" />
    <button class="btn" onclick="setCustomerCenterSearch('')">${t('clearSearch')}</button>
    <button class="btn customer-pending-filter ${customerCenterPendingOnly ? 'active' : ''}" onclick="toggleCustomerPendingOnly()">${lang === 'zh' ? (customerCenterPendingOnly ? '显示全部' : '只看待回复') : (customerCenterPendingOnly ? 'Show all' : 'Awaiting reply')}</button>
    <button class="btn customer-invalid-filter ${customerCenterShowInvalid ? 'active' : ''}" onclick="toggleInvalidCustomers()">${lang === 'zh' ? (customerCenterShowInvalid ? '返回待跟进客户' : `查看无效客户 (${invalidCount})`) : (customerCenterShowInvalid ? 'Back to active' : `Invalid (${invalidCount})`)}</button>
    <span id="customerCenterSearchCount" class="note">${customerCenterSearchCountText()}</span>
  </div>`;
}

function toggleCustomerPendingOnly() {
  customerCenterPendingOnly = !customerCenterPendingOnly;
  customerCenterRenderLimit = 200;
  render();
}

function toggleInvalidCustomers() {
  customerCenterShowInvalid = !customerCenterShowInvalid;
  customerCenterPendingOnly = false;
  customerCenterSearch = '';
  customerCenterRenderLimit = 200;
  render();
}

function showMoreCustomerCenterRows() {
  customerCenterRenderLimit += 200;
  const results = document.getElementById('customerCenterSearchResults');
  if (results) results.innerHTML = customerCenterTable(searchedCustomerCenterRows());
  const count = document.getElementById('customerCenterSearchCount');
  if (count) count.textContent = customerCenterSearchCountText();
}

function customerCenterTable(rows = searchedCustomerCenterRows()) {
  const addedLabel = lang === 'zh' ? '加入/更新' : 'Added / Updated';
  const visibleRows = rows.slice(0, customerCenterRenderLimit);
  return `<div class="table-wrap customer-center-table"><table><thead><tr><th>${t('date')}</th><th>${addedLabel}</th><th>${t('source')}</th><th>${t('customer')}</th><th>${t('vehicleNeed')}</th><th>${t('appointmentAt')}</th><th>${t('contactOwner')}</th><th class="customer-center-status-col">${t('prospectStatus')}</th><th class="customer-center-intent-col">${t('intentLevel')}</th></tr></thead><tbody>
    ${visibleRows.map(item => {
      const rep = (state.customerServiceReps || []).find(row => row.id === item.ownerId);
      const appointment = item.appointmentDate || item.appointmentTime ? `${escapeHtml(item.appointmentDate || '')}<br><span class="note">${escapeHtml(item.appointmentTime || '')}</span>` : '';
      const replyState = customerReplyState(item);
      const latestText = replyState.latest ? cleanConversationText(replyState.latest.text || replyState.latest.message || replyState.latest.content || '') : '';
      const pendingBadge = replyState.pending ? `<span class="customer-pending-badge" title="${escapeHtml(latestText)}"><i></i>${lang === 'zh' ? '待回复' : 'Reply'}${replyState.count > 1 ? ` ${replyState.count}` : ''}</span>` : '';
      const isNew = Boolean(item.newCustomer) && String(item.status || '') !== '暂时无需回复';
      const newBadge = isNew ? `<span class="customer-new-badge"><i></i>${lang === 'zh' ? '新客户' : 'New'}</span>` : '';
      return `<tr class="click-row ${replyState.pending ? 'customer-pending-row' : ''} ${isNew ? 'customer-new-row' : ''}" onclick="openProspectWorkspace('${item._collection}','${item.id}')"><td class="prospect-nowrap">${escapeHtml(item.date || '')}</td><td class="prospect-time">${prospectTimeCell(item)}</td><td><div class="prospect-clamp prospect-clamp-2">${escapeHtml(item.source || '')}</div>${newBadge}</td><td><div class="customer-name-with-alert"><div class="prospect-clamp prospect-clamp-2">${escapeHtml(item.customer || (lang === 'zh' ? '未命名客户' : 'Unnamed'))}</div>${pendingBadge}</div><span class="note prospect-nowrap">${escapeHtml(item.phone || '')}</span>${replyState.pending && latestText ? `<div class="customer-pending-preview" title="${escapeHtml(latestText)}">${escapeHtml(shortText(latestText, 28))}</div>` : ''}</td><td><div class="prospect-clamp prospect-clamp-2">${escapeHtml(item.vehicle || '')}</div><div class="note prospect-clamp prospect-clamp-2">${escapeHtml(prospectEditableNeed(item))}</div></td><td class="prospect-time">${appointment}</td><td><div class="prospect-clamp prospect-clamp-2">${rep ? escapeHtml(rep.name) : escapeHtml(item.ownerName || '') || t('unassigned')}</div></td><td class="customer-center-status-col">${prospectStatusPill(item.status)}</td><td class="customer-center-intent-col">${prospectIntentPill(item.intentLevel)}</td></tr>`;
    }).join('')}
    ${rows.length ? '' : `<tr><td colspan="9" class="note">${lang === 'zh' ? (customerCenterShowInvalid ? '目前没有无效客户。' : '目前没有需要继续跟进的客户。') : (customerCenterShowInvalid ? 'No invalid customers.' : 'No customers need follow-up.')}</td></tr>`}
  </tbody></table></div>${visibleRows.length < rows.length ? `<div class="customer-center-load-more"><span class="note">${lang === 'zh' ? `当前显示 ${visibleRows.length} / ${rows.length} 位客户` : `Showing ${visibleRows.length} / ${rows.length} customers`}</span><button class="btn" onclick="showMoreCustomerCenterRows()">${lang === 'zh' ? '继续显示200位' : 'Show 200 more'}</button></div>` : ''}`;
}

function ensureProspectWorkspace() {
  let workspace = document.getElementById('prospectWorkspace');
  if (workspace) return workspace;
  workspace = document.createElement('section');
  workspace.id = 'prospectWorkspace';
  workspace.className = 'prospect-workspace';
  document.body.appendChild(workspace);
  return workspace;
}

function activeCustomerWorkspaceItem() {
  const [collection, id] = String(activeProspectWorkspaceId || '').split(':');
  const item = (state[collection] || []).find(row => row.id === id || row.mergedDuplicateIds?.includes(id));
  if (item && item.id !== id) activeProspectWorkspaceId = `${collection}:${item.id}`;
  return { collection, item };
}

function openProspectWorkspace(collection, id, readOnly = false) {
  uiNavigationRevision += 1;
  const item = (state[collection] || []).find(row => row.id === id);
  if (item?.newCustomer) {
    item.newCustomer = false;
    markCustomerRecordSeen(collection, id);
  }
  activeProspectWorkspaceId = `${collection}:${id}`;
  prospectWorkspaceReadOnly = Boolean(readOnly);
  document.body.classList.add('prospect-workspace-open');
  renderProspectWorkspace();
  startProspectWorkspaceSync();
}

async function markCustomerRecordSeen(collection, id) {
  try { state = await api(`/api/customer-records/${encodeURIComponent(collection)}/${encodeURIComponent(id)}/seen`, { method: 'POST', body: '{}' }); } catch {}
}

const prospectWorkspaceFieldIds = [
  'workspaceDate', 'workspaceSource', 'workspaceCustomer', 'workspacePhone', 'workspaceCity', 'workspaceBranchId', 'workspaceVehicle',
  'workspaceNeed', 'workspaceService', 'workspaceAppointmentDate', 'workspaceAppointmentTime',
  'workspaceOwnerName', 'workspaceIntentLevel', 'workspaceStatus', 'workspaceCallNote',
  'workspaceFollowUpDate', 'workspaceFollowUpTime', 'workspaceFollowUpReason'
];

function captureProspectWorkspaceDraft(markDirty = false) {
  if (!activeProspectWorkspaceId) return;
  const fields = prospectWorkspaceFieldIds.map(id => document.getElementById(id));
  if (!fields.some(Boolean)) return;
  const existing = prospectWorkspaceDrafts.get(activeProspectWorkspaceId) || { values: {}, dirty: false };
  fields.forEach(field => { if (field) existing.values[field.id] = field.value; });
  if (markDirty) existing.dirty = true;
  prospectWorkspaceDrafts.set(activeProspectWorkspaceId, existing);
}

function restoreProspectWorkspaceDraft() {
  const draft = prospectWorkspaceDrafts.get(activeProspectWorkspaceId);
  if (!draft?.dirty) return;
  prospectWorkspaceFieldIds.forEach(id => {
    const field = document.getElementById(id);
    if (field && Object.hasOwn(draft.values, id)) field.value = draft.values[id];
  });
}

function savedProspectReplyChannel(canReplyYelp, canReplySms, canReplyMeta = false) {
  const key = activeProspectWorkspaceId;
  let channel = prospectReplyChannels.get(key);
  if (!channel && key) channel = localStorage.getItem(`filmShopCloud.replyChannel.${key}`) || '';
  if (channel === 'yelp' && canReplyYelp) return channel;
  if (channel === 'meta' && canReplyMeta) return channel;
  if (channel === 'sms' && canReplySms) return channel;
  if (canReplyYelp) return 'yelp';
  if (canReplyMeta) return 'meta';
  return 'sms';
}

function rememberProspectReplyChannel(channel) {
  if (!activeProspectWorkspaceId || !['yelp', 'sms', 'meta'].includes(channel)) return;
  prospectReplyChannels.set(activeProspectWorkspaceId, channel);
  localStorage.setItem(`filmShopCloud.replyChannel.${activeProspectWorkspaceId}`, channel);
}

function chooseProspectReplyChannel(savedReplyChannel, requiredReplyChannel, canReplyYelp, canReplySms, canReplyMeta) {
  const requiredReplyChannelAvailable = (requiredReplyChannel === 'yelp' && canReplyYelp)
    || (requiredReplyChannel === 'sms' && canReplySms)
    || (requiredReplyChannel === 'meta' && canReplyMeta);
  // SMS may be an employee's deliberate choice for sending an attachment.
  // Keep that choice across composer re-renders, including after library picks.
  if (savedReplyChannel === 'sms' && canReplySms) return 'sms';
  return requiredReplyChannelAvailable ? requiredReplyChannel : savedReplyChannel;
}

function requiredProspectReplyChannel(item) {
  const inbound = (Array.isArray(item?.conversationMessages) ? item.conversationMessages : [])
    .map((message, index) => ({ message, index, at: new Date(message.timestamp || message.time || message.createdAt || 0).getTime() }))
    .filter(row => {
      const direction = String(row.message.direction || '').toLowerCase();
      const role = direction === 'inbound' ? 'customer' : prospectSpeakerRole(row.message.speaker || row.message.role || row.message.senderType, row.message.speakerName || row.message.name || '');
      return role === 'customer' && ['yelp', 'sms', 'meta'].includes(String(row.message.channel || '').toLowerCase());
    })
    .sort((a, b) => (Number.isFinite(a.at) && Number.isFinite(b.at) && a.at !== b.at) ? a.at - b.at : a.index - b.index);
  return String(inbound[inbound.length - 1]?.message?.channel || '').toLowerCase();
}

function closeProspectWorkspace() {
  uiNavigationRevision += 1;
  prospectWorkspaceDrafts.delete(activeProspectWorkspaceId);
  activeProspectWorkspaceId = '';
  prospectWorkspaceReadOnly = false;
  stopProspectWorkspaceSync();
  document.body.classList.remove('prospect-workspace-open');
  const workspace = document.getElementById('prospectWorkspace');
  if (workspace) workspace.classList.remove('open');
  if (current === 'customerCenter' || current === 'customerTasks') render();
}

function cancelProspectWorkspaceChanges() {
  prospectWorkspaceDrafts.delete(activeProspectWorkspaceId);
  renderProspectWorkspace();
}

function startProspectWorkspaceSync() {
  if (prospectWorkspaceSyncTimer || !token) return;
  prospectWorkspaceSyncTimer = setInterval(() => {
    // The global revision poll and EventSource already keep this workspace up
    // to date.  A dedicated five-second full bootstrap used to rebuild the
    // entire app while staff were typing or clicking, which could make the
    // customer workspace appear frozen.  Keep only a lightweight fallback
    // when realtime delivery is unavailable.
    if (activeProspectWorkspaceId && !document.hidden && !realtimeConnected) {
      checkServerDataRevision();
    }
  }, DATA_REVISION_POLL_MS);
}

function stopProspectWorkspaceSync() {
  if (prospectWorkspaceSyncTimer) clearInterval(prospectWorkspaceSyncTimer);
  prospectWorkspaceSyncTimer = null;
}

const customerTranslationState = new Map();
function customerTranslationEligible(segment) {
  const probe = segment.text.replace(/(?:https?:\/\/|www\.)\S+|\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b/gi, '');
  return ['customer', 'shop'].includes(segment.role) && !String(segment.messageId || '').startsWith('local-send-') && /[^\p{Script=Han}\P{L}]/u.test(probe) && !/^Meta attachment:/i.test(segment.text);
}
function customerTranslationHtml(item, segment, index) {
  if (!customerTranslationEligible(segment)) return '';
  const cached = Object.values(item.customerMessageTranslations || {}).find(row => row.sourceText === segment.text);
  return `<div class="message-ai-translation customer-message-translation" data-customer-translation="${index}" lang="zh"><span>AI 中文</span><small>${cached?.text ? escapeHtml(cached.text) : '翻译中…'}</small></div>`;
}
async function translateCustomerMessages(collection, item, segments, workspace) {
  const conversationKey = `${collection}:${item.id}`;
  for (let index = segments.length - 1; index >= 0; index -= 1) {
    if (workspace.dataset.conversationKey !== conversationKey) return;
    const segment = segments[index];
    if (!segment || !customerTranslationEligible(segment)) continue;
    const key = JSON.stringify([collection, item.id, segment.text]);
    let state = customerTranslationState.get(key);
    const cached = Object.values(item.customerMessageTranslations || {}).find(row => row.sourceText === segment.text);
    if (cached?.text) state = {text:cached.text};
    if (!state || (state.error && Date.now() - state.at > 60000)) {
      state = {pending:api('/api/customer-ai/translate-message', {method:'POST', body:JSON.stringify({collection, id:item.id, text:segment.text})})};
      customerTranslationState.set(key, state);
      // Bound browser memory; persisted translations remain on the customer record.
      if (customerTranslationState.size > 1000) customerTranslationState.delete(customerTranslationState.keys().next().value);
    }
    if (state.pending) {
      try {
        state.text = (await state.pending).translation?.text?.trim() || '';
        if (!state.text) throw new Error('Translation unavailable');
      }
      catch (error) { state.error = true; state.at = Date.now(); }
      delete state.pending;
    }
    if (workspace.dataset.conversationKey !== conversationKey) return;
    const node = workspace.querySelector(`[data-customer-translation="${index}"]`);
    // An incoming-message render may have changed the indices while awaiting AI.
    if (!node || node.closest('article').querySelector('.prospect-chat-text')?.textContent !== segment.text) continue;
    const chat = workspace.querySelector('.prospect-workspace-chat');
    const follow = chat && chat.scrollHeight - chat.scrollTop - chat.clientHeight < 80;
    const output = node.querySelector('small');
    if (state.text) output.textContent = state.text;
    else if (state.error) {
      output.textContent = '翻译暂不可用 ';
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.textContent = '重新翻译';
      retry.onclick = async () => {
        if (workspace.dataset.conversationKey !== conversationKey) return;
        output.textContent = '翻译中…';
        if (customerTranslationState.get(key)?.error) customerTranslationState.delete(key);
        const single = [];
        single[index] = segment;
        await translateCustomerMessages(collection, item, single, workspace);
      };
      output.append(retry);
    }
    if (follow) chat.scrollTop = chat.scrollHeight;
  }
}

function renderProspectWorkspace() {
  const { collection, item } = activeCustomerWorkspaceItem();
  if (prospectPendingAttachment?.wrapReplyKey && prospectPendingAttachment.wrapReplyKey !== `${collection}:${item?.id}`) prospectPendingAttachment = null;
  if (!item) return closeProspectWorkspace();
  const segments = prospectConversationSegments(item);
  const workspace = ensureProspectWorkspace();
  const conversationKey = `${collection}:${item.id}`;
  const previousChat = workspace.querySelector('.prospect-workspace-chat');
  const sameConversation = workspace.dataset.conversationKey === conversationKey;
  const previousScrollTop = sameConversation && previousChat ? previousChat.scrollTop : 0;
  const previousDistanceFromBottom = sameConversation && previousChat
    ? previousChat.scrollHeight - previousChat.clientHeight - previousChat.scrollTop
    : 0;
  const shouldFollowLatest = !sameConversation || previousDistanceFromBottom < 80;
  const field = (label, control) => `<label class="prospect-sidebar-field"><span>${label}</span>${control}</label>`;
  const select = (id, value, options) => `<select id="${id}" ${hasPerm('prospectsEdit') ? '' : 'disabled'}>${options.map(option => {
    const pair = Array.isArray(option) ? option : [option, option];
    return `<option value="${escapeHtml(pair[0])}" ${String(pair[0]) === String(value || '') ? 'selected' : ''}>${escapeHtml(pair[1])}</option>`;
  }).join('')}</select>`;
  const sources = leadSourceOptions();
  const services = serviceOptions();
  const activeOwners = activeCustomerServiceReps();
  const selectedOwner = (state.customerServiceReps || []).find(rep => rep.id === item.ownerId);
  const ownerName = selectedOwner?.name || item.ownerName || '';
  const ownerInput = `<input id="workspaceOwnerName" list="workspaceOwnerSuggestions" value="${escapeHtml(ownerName)}" placeholder="${lang === 'zh' ? '可选择或直接输入姓名' : 'Select or type a name'}" ${hasPerm('prospectsEdit') ? '' : 'disabled'}>
    <datalist id="workspaceOwnerSuggestions">${activeOwners.map(rep => `<option value="${escapeHtml(rep.name)}"></option>`).join('')}</datalist>`;
  const intents = prospectIntentOptions();
  const statuses = prospectStatusOptions(false);
  const branches = (state.settings?.customerBranches || []).filter(branch => branch.active !== false);
  const branchOptions = [['', lang === 'zh' ? '待确认分店' : 'Branch not confirmed'], ...branches.map(branch => [branch.id, `${branch.name}${branch.city ? `（${branch.city}）` : ''}`])];
  const activeBranch = branches.find(branch => branch.id === item.branchId);
  const suggestedBranch = branches.find(branch => branch.id === item.suggestedBranchId);
  const canReplyYelp = (String(item.source || '').trim().toLowerCase() === 'yelp' && Boolean(String(item.externalId || '').trim())) || (item.customerChannelIdentities || []).some(row => /yelp/i.test(row.source) && row.externalId);
  const canReplySms = customerPhoneMatchKey(item.phone).length === 10;
  const isMetaSource = normalizeSourceKey(item.source) === 'meta' || Boolean(prospectMetaPsid(item));
  const canReplyMeta = isMetaSource && Boolean(prospectMetaPsid(item));
  const requiredReplyChannel = requiredProspectReplyChannel(item);
  const savedReplyChannel = savedProspectReplyChannel(canReplyYelp, canReplySms, canReplyMeta);
  const defaultReplyChannel = chooseProspectReplyChannel(savedReplyChannel, requiredReplyChannel, canReplyYelp, canReplySms, canReplyMeta);
  workspace.innerHTML = `
    <header class="prospect-workspace-header">
      <div class="prospect-workspace-customer">
        <strong>${escapeHtml(item.customer || (lang === 'zh' ? '未命名客户' : 'Unnamed customer'))}</strong>
        ${item.mergedDuplicateIds?.length ? `<span class="badge">${lang === 'zh' ? `已合并 ${item.mergedDuplicateIds.length + 1} 条客资 · 聊天已汇总` : `${item.mergedDuplicateIds.length + 1} records merged · shared history`}</span>` : ''}
        <span>${escapeHtml(item.phone || (lang === 'zh' ? '未填写电话' : 'No phone'))}</span>
        ${activeBranch ? `<span class="pill good">${escapeHtml(activeBranch.name)}</span>` : ''}
        ${prospectIntentPill(item.intentLevel)} ${prospectStatusPill(item.status)}
      </div>
      <div class="prospect-workspace-actions">
        ${hasPerm('prospectsEdit') && !prospectWorkspaceReadOnly ? `<button class="btn" onclick="openRetailCustomer()">${lang === 'zh' ? '零售专属链接 / 网页咨询' : 'Retail link / web chat'}</button>` : ''}
        ${collection === 'customerConversations' && item.promotedProspectId ? `<span class="pill good">${lang === 'zh' ? '已转入预约到店客户' : 'Promoted to appointment / arrival'}</span>` : ''}
        ${String(item.status || '') === '已转施工单' && !prospectHasGeneratedJob(item) ? `<span class="pill bad">${lang === 'zh' ? '转换异常：尚未生成施工单' : 'Conversion incomplete: no job created'}</span>` : ''}
        ${hasPerm('prospectsEdit') && !prospectWorkspaceReadOnly ? `<button class="btn primary prospect-header-save" onclick="saveProspectWorkspaceDetails()">${lang === 'zh' ? '保存客户资料' : 'Save customer details'}</button>` : ''}
        <button class="prospect-workspace-close" onclick="closeProspectWorkspace()" aria-label="${lang === 'zh' ? '关闭聊天工作台' : 'Close chat workspace'}">×</button>
      </div>
    </header>
    <div class="prospect-workspace-body">
      <div class="prospect-workspace-sidebar" role="complementary">
        <h3>${lang === 'zh' ? '客户资料' : 'Customer details'}</h3>
        ${field(t('date'), `<input id="workspaceDate" type="date" value="${escapeHtml(item.date || '')}" ${hasPerm('prospectsEdit') ? '' : 'disabled'}>`)}
        ${field(t('source'), select('workspaceSource', item.source || 'Yelp', sources))}
        ${field(t('customer'), `<input id="workspaceCustomer" value="${escapeHtml(item.customer || '')}" ${hasPerm('prospectsEdit') ? '' : 'disabled'}>`)}
        ${field(lang === 'zh' ? '电话' : 'Phone', `<input id="workspacePhone" value="${escapeHtml(item.phone || '')}" ${hasPerm('prospectsEdit') ? '' : 'disabled'}>`)}
        <div class="prospect-sidebar-pair">
          ${field(lang === 'zh' ? '城市' : 'City', `<input id="workspaceCity" value="${escapeHtml(prospectEditableCity(item))}" placeholder="Las Vegas / Los Angeles" ${hasPerm('prospectsEdit') ? '' : 'disabled'}>`)}
          ${field(lang === 'zh' ? '所属分店' : 'Branch', select('workspaceBranchId', item.branchId || '', branchOptions))}
        </div>
        ${field(t('vehicle'), `<input id="workspaceVehicle" value="${escapeHtml(item.vehicle || '')}" ${hasPerm('prospectsEdit') ? '' : 'disabled'}>`)}
        ${item.customerVehicles?.length > 1 ? `<div class="prospect-sidebar-pair"><small>${lang === 'zh' ? '关联车型：' : 'Related vehicles: '}${escapeHtml(item.customerVehicles.join(' / '))}</small></div>` : ''}
        ${field(t('vehicleNeed'), `<textarea id="workspaceNeed" ${hasPerm('prospectsEdit') ? '' : 'disabled'}>${escapeHtml(prospectEditableNeed(item))}</textarea>`)}
        ${field(t('service'), select('workspaceService', item.service || 'tint', services))}
        <div class="prospect-sidebar-pair">
          ${field(t('appointmentDate'), `<input id="workspaceAppointmentDate" type="date" value="${escapeHtml(item.appointmentDate || '')}" ${hasPerm('prospectsEdit') ? '' : 'disabled'}>`)}
          ${field(t('appointmentTime'), `<input id="workspaceAppointmentTime" type="time" value="${escapeHtml(item.appointmentTime || '')}" ${hasPerm('prospectsEdit') ? '' : 'disabled'}>`)}
        </div>
        ${field(t('contactOwner'), ownerInput)}
        ${field(t('intentLevel'), select('workspaceIntentLevel', normalizeProspectIntentValue(item.intentLevel || '高意向'), intents))}
        ${field(t('prospectStatus'), select('workspaceStatus', item.status || '新意向', statuses))}
        <label class="prospect-sidebar-field prospect-call-note"><span>${lang === 'zh' ? '电话沟通备注' : 'Call notes'}</span><textarea id="workspaceCallNote" placeholder="${lang === 'zh' ? '例如：已电话沟通、客户关注价格、周五方便到店……' : 'Example: Called customer, discussed price, available Friday…'}" ${hasPerm('prospectsEdit') ? '' : 'disabled'}>${escapeHtml(item.callNote || '')}</textarea></label>
        <div class="prospect-follow-up-box">
          <strong>${lang === 'zh' ? '⏰ 下次跟进' : '⏰ Next follow-up'}</strong>
          <div class="prospect-sidebar-pair">
            ${field(lang === 'zh' ? '日期' : 'Date', `<input id="workspaceFollowUpDate" type="date" value="${escapeHtml(item.followUpDate || '')}" ${hasPerm('prospectsEdit') ? '' : 'disabled'}>`)}
            ${field(lang === 'zh' ? '时间' : 'Time', `<input id="workspaceFollowUpTime" type="time" value="${escapeHtml(item.followUpTime || '')}" ${hasPerm('prospectsEdit') ? '' : 'disabled'}>`)}
          </div>
          ${field(lang === 'zh' ? '跟进原因' : 'Reason', `<textarea id="workspaceFollowUpReason" placeholder="${lang === 'zh' ? '例如：客户说 8 月中旬车辆回来，请准时联系' : 'Example: Customer expects the vehicle back in mid-August'}" ${hasPerm('prospectsEdit') ? '' : 'disabled'}>${escapeHtml(item.followUpReason || '')}</textarea>`)}
        </div>
        ${hasPerm('prospectsEdit') ? `<div class="prospect-sidebar-actions"><button type="button" class="btn" onclick="cancelProspectWorkspaceChanges()">${lang === 'zh' ? '取消修改' : 'Cancel'}</button><button id="workspaceSaveDetailsButton" class="btn primary prospect-sidebar-save" onclick="saveProspectWorkspaceDetails()">${lang === 'zh' ? '保存客户资料' : 'Save customer details'}</button></div>` : ''}
      </div>
      <section class="prospect-workspace-conversation">
        ${item.branchConflict && suggestedBranch ? `<div class="customer-branch-conflict"><strong>${lang === 'zh' ? '发现新的客户城市' : 'New customer city detected'}</strong><span>${escapeHtml(item.city || '')} ${lang === 'zh' ? `更符合“${suggestedBranch.name}”。系统已按客户最新明确位置更新，请保存客户资料确认。` : `matches ${suggestedBranch.name}. The latest explicit location has been applied; save to confirm.`}</span></div>` : ''}
        <main class="prospect-workspace-chat">
          ${segments.length ? segments.map((segment, index) => `<article class="prospect-chat-message ${segment.role} ${segment.messageId && segment.role === 'shop' ? 'has-delete' : ''}">
            ${segment.messageId && segment.role === 'shop' ? `<button class="prospect-message-delete" type="button" onclick="deleteProspectMessage('${escapeHtml(segment.messageId)}')" title="${lang === 'zh' ? '删除这条记录' : 'Delete this message'}">×</button>` : ''}
            <div class="prospect-chat-role">${escapeHtml(segment.title)}</div>
            ${segment.text ? `<div class="prospect-chat-text">${escapeHtml(segment.text)}</div>` : ''}
            ${customerTranslationHtml(item, segment, index)}
            ${prospectAttachmentHtml(segment.attachment)}
            ${segment.meta ? `<time>${escapeHtml(segment.meta)}</time>` : ''}
          </article>`).join('') : `<div class="prospect-chat-empty">${lang === 'zh' ? '还没有聊天记录。' : 'No conversation yet.'}</div>`}
        </main>
        <footer class="prospect-workspace-composer">
          <div class="prospect-composer-options">
          ${customerAgentDraftHtml(item)}
          <div id="prospectManualTranslation" class="prospect-manual-translation hidden"></div>
          <div class="prospect-sms-status" id="prospectChannelStatus">${canReplyYelp
            ? (lang === 'zh' ? '通过 Yelp 站内消息回复；也可以切换到手机短信' : 'Reply in Yelp, or switch to SMS')
            : isMetaSource
              ? (canReplyMeta
                ? (lang === 'zh' ? '通过 Meta / Facebook 私信回复；也可以切换到手机短信' : 'Reply through Meta / Facebook messages, or switch to SMS')
                : (canReplySms
                  ? (lang === 'zh' ? 'Meta / Facebook 来源客户；缺少 Meta PSID，当前先通过短信回复 · 发送号码：+1 725-241-2586' : 'Meta / Facebook lead without PSID. Reply by SMS for now · Sender: +1 725-241-2586')
                  : (lang === 'zh' ? 'Meta / Facebook 来源客户；缺少 Meta PSID，且未填写可用手机号' : 'Meta / Facebook lead without PSID and no usable phone is available.')))
            : (lang === 'zh' ? '通过 Twilio 发送和接收短信 · 发送号码：+1 725-241-2586' : 'Send and receive SMS through Twilio · Sender: +1 725-241-2586')}</div>
          <div class="prospect-attachment-tools">
            <select id="prospectReplyChannel" class="prospect-channel-picker" onchange="updateProspectReplyChannel()" aria-label="${lang === 'zh' ? '回复渠道' : 'Reply channel'}" title="${lang === 'zh' ? '选择发送渠道' : 'Choose sending channel'}">
              <option value="yelp" ${defaultReplyChannel === 'yelp' ? 'selected' : ''} ${canReplyYelp && (!requiredReplyChannel || requiredReplyChannel === 'yelp') ? '' : 'disabled'}>${lang === 'zh' ? 'Yelp 站内消息' : 'Yelp message'}</option>
              ${isMetaSource ? `<option value="meta" ${defaultReplyChannel === 'meta' ? 'selected' : ''} ${canReplyMeta && (!requiredReplyChannel || requiredReplyChannel === 'meta') ? '' : 'disabled'}>${canReplyMeta ? (lang === 'zh' ? 'Meta 私信' : 'Meta message') : (lang === 'zh' ? 'Meta 私信（缺少PSID）' : 'Meta message (missing PSID)')}</option>` : ''}
              <option value="sms" ${defaultReplyChannel === 'sms' ? 'selected' : ''} ${canReplySms ? '' : 'disabled'}>${lang === 'zh' ? '手机短信' : 'SMS'}</option>
            </select>
            <button class="prospect-media-button" type="button" onclick="document.getElementById('prospectImageInput').click()">🖼️ ${lang === 'zh' ? '图片' : 'Image'}</button>
            <button class="prospect-media-button" type="button" onclick="document.getElementById('prospectVideoInput').click()">🎬 ${lang === 'zh' ? '视频' : 'Video'}</button>
            <button class="prospect-media-button" type="button" onclick="document.getElementById('prospectFileInput').click()">📎 ${lang === 'zh' ? '文件' : 'File'}</button>
            <select class="prospect-address-picker" aria-label="${lang === 'zh' ? '选择分店地址' : 'Choose branch address'}" title="${lang === 'zh' ? '选择一个分店地址并加入回复' : 'Choose one branch address and add it to the reply'}" onchange="insertProspectAddress(this.value);this.value=''">
              <option value="">${lang === 'zh' ? '📍 地址' : '📍 Address'}</option>
              ${branches.map(branch => `<option value="${escapeHtml(branch.id)}" ${branch.address ? '' : 'disabled'}>${escapeHtml(branch.name)}${branch.address ? '' : (lang === 'zh' ? '（地址未配置）' : ' (address not configured)')}</option>`).join('')}
            </select>
            <button type="button" onclick="insertProspectWebsite()">🌐 ${lang === 'zh' ? '公司网站' : 'Website'}</button>
            <span class="prospect-tool-divider"></span>
            <button class="reply-reference-button" type="button" onclick="openReplyReferenceLibrary('text')">💬 ${lang === 'zh' ? '回复文字' : 'Reply text'}</button>
            <button class="reply-reference-button prospect-media-button" type="button" onclick="openReplyReferenceLibrary('image')">🖼 ${lang === 'zh' ? '回复图片' : 'Reply image'}</button>
            <button id="customerReplyTranslateButton" class="reply-reference-button" type="button" onclick="translateCustomerReplyChineseToEnglish()" ${hasPerm('prospectsEdit') ? '' : 'disabled'}>🌐 ${lang === 'zh' ? '中英AI翻译' : 'Chinese → English'}</button>
            <button id="customerAiDraftButton" class="reply-reference-button" type="button" onclick="generateCustomerAiReplyDraft()" ${hasPerm('prospectsEdit') ? '' : 'disabled'}>AI ${lang === 'zh' ? '生成回复' : 'Draft reply'}</button>
            <button class="reply-reference-button ai-coach-button" type="button" onclick="openCustomerAiCoach()" ${hasPerm('prospectsEdit') ? '' : 'disabled'}>🎓 ${lang === 'zh' ? '教AI' : 'Teach AI'}</button>
            <button id="customerSmsRefreshButton" class="reply-reference-button" type="button" onclick="reconcileCustomerSmsNow()">${lang === 'zh' ? '收短信' : 'Check SMS'}</button>
            <span id="prospectAttachmentUploadStatus" class="prospect-attachment-upload-status" role="status" aria-live="polite"></span>
            <input class="hidden" id="prospectImageInput" type="file" accept="image/*" onchange="uploadProspectAttachment(this.files[0]); this.value=''">
            <input class="hidden" id="prospectVideoInput" type="file" accept="video/*" onchange="uploadProspectAttachment(this.files[0]); this.value=''">
            <input class="hidden" id="prospectFileInput" type="file" onchange="uploadProspectAttachment(this.files[0]); this.value=''">
          </div>
          ${prospectPendingAttachment ? prospectPendingAttachmentPreviewHtml(prospectPendingAttachment, defaultReplyChannel) : ''}
          ${wrapReplyQueueHtml()}
          </div>
          <div class="prospect-compose-row">
            <textarea id="prospectReplyInput" oninput="prospectReplyRevision += 1; updateCustomerReplyLanguageGuard()" onpaste="handleProspectReplyPaste(event)" placeholder="${lang === 'zh' ? '输入或粘贴文字、截图、图片…' : 'Write or paste text, screenshots, or images…'}"></textarea>
            <button id="prospectSendSmsButton" class="btn primary" onclick="sendProspectMessage()" ${hasPerm('prospectsEdit') ? '' : 'disabled'}>${defaultReplyChannel === 'yelp' ? (lang === 'zh' ? '通过 Yelp 发送' : 'Send via Yelp') : defaultReplyChannel === 'meta' ? (lang === 'zh' ? '通过 Meta 发送' : 'Send via Meta') : (lang === 'zh' ? '发送短信' : 'Send SMS')}</button>
          </div>
          <div id="prospectReplyLanguageWarning" class="prospect-reply-language-warning hidden" role="alert"></div>
        </footer>
      </section>
    </div>`;
  workspace.dataset.conversationKey = conversationKey;
  workspace.classList.add('open');
  if (prospectWorkspaceReadOnly) {
    workspace.querySelectorAll('.prospect-workspace-sidebar input, .prospect-workspace-sidebar textarea, .prospect-workspace-sidebar select').forEach(control => { control.disabled = true; });
    workspace.querySelector('.prospect-sidebar-actions')?.remove();
    workspace.querySelector('.prospect-workspace-composer')?.remove();
    workspace.querySelectorAll('.prospect-message-delete').forEach(control => control.remove());
  }
  if (window.QuadSecurityRouting?.matches(item)) {
    const vehicle = workspace.querySelector('#workspaceVehicle');
    if (vehicle && !vehicle.value) vehicle.closest('label').style.display = 'none';
    const need = workspace.querySelector('#workspaceNeed');
    need.closest('label').querySelector('span').textContent = lang === 'zh' ? '防侵入膜 · 客户需求' : 'Forced entry resistance window film needs';
    workspace.querySelector('#workspaceCallNote').placeholder = lang === 'zh' ? '记录玻璃尺寸、窗户数量、测量安排和报价' : 'Pane sizes, count, measurement visit and quote';
    workspace.querySelector('#workspaceFollowUpReason').placeholder = lang === 'zh' ? '例如：确认客户方便上门测量的时间' : 'Confirm a time to measure the windows';
  }
  if (!canReplyYelp && !canReplySms && !canReplyMeta && !prospectWorkspaceReadOnly) {
    const footer = workspace.querySelector('.prospect-workspace-composer');
    footer.replaceChildren();
    footer.className = 'prospect-external-reply';
    const original = window.QuadSecurity?.original?.(item);
    if (original && hasPerm('prospectsEdit')) {
      installExternalReplyComposer(footer, original);
    } else if (original) {
      const link = document.createElement('a');
      link.className = 'btn primary';
      link.href = original;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = (lang === 'zh'?'打开原始对话回复 · ':'Reply in ') + (original.includes('IG_MESSAGE')?'Instagram':'Messenger');
      footer.append(link);
    } else footer.textContent = lang === 'zh'?'暂无可用回复渠道，请核对客户联系方式。':'No reply channel available. Check contact details.';
  }
  restoreProspectWorkspaceDraft();
  void translateCustomerMessages(collection, item, segments, workspace);
  const agentDraftInput = document.getElementById('prospectReplyInput');
  if (agentDraftInput && !agentDraftInput.value && item.agentReplyDraft?.text && !customerAiDraftHasFactMismatch(item.agentReplyDraft)) agentDraftInput.value = customerAiCustomerFacingText(item.agentReplyDraft.text);
  updateProspectReplyChannel();
  if (agentDraftInput) {
    agentDraftInput.addEventListener('input', scheduleReplyTranslation);
    agentDraftInput.addEventListener('compositionend', scheduleReplyTranslation);
    scheduleReplyTranslation({target: agentDraftInput});
  }
  workspace.querySelectorAll('.prospect-workspace-sidebar input, .prospect-workspace-sidebar textarea, .prospect-workspace-sidebar select')
    .forEach(control => {
      control.addEventListener('input', () => captureProspectWorkspaceDraft(true));
      control.addEventListener('change', () => captureProspectWorkspaceDraft(true));
    });
  const conversation = workspace.querySelector('.prospect-workspace-conversation');
  const chat = workspace.querySelector('.prospect-workspace-chat');
  if (conversation && chat) {
    conversation.addEventListener('wheel', event => {
      if (event.target.closest('.prospect-workspace-composer, input, textarea, select, button, a, video')) return;
      if (chat.scrollHeight <= chat.clientHeight) return;
      chat.scrollTop += event.deltaY;
      event.preventDefault();
    }, { passive: false });
  }
  requestAnimationFrame(() => {
    if (!chat) return;
    chat.scrollTop = shouldFollowLatest ? chat.scrollHeight : previousScrollTop;
  });
}

function prospectAttachmentHtml(attachment) {
  if (!attachment?.url) return '';
  const url = escapeHtml(attachment.url);
  const name = escapeHtml(attachment.name || '附件');
  if (attachment.kind === 'image' || String(attachment.type || '').startsWith('image/')) {
    return `<button class="prospect-chat-image-button" type="button" data-image-url="${url}" data-image-name="${name}" onclick="openProspectImagePreview(this)" aria-label="${lang === 'zh' ? '查看并可关闭此图片' : 'Preview this image'}"><img class="prospect-chat-media" src="${url}" alt="${name}"><span>${lang === 'zh' ? '点击查看大图' : 'Tap to enlarge'}</span></button>`;
  }
  if (attachment.kind === 'video' || String(attachment.type || '').startsWith('video/')) {
    return `<button class="prospect-chat-video-placeholder" type="button" onclick="playProspectVideo(this, '${encodeURIComponent(attachment.url)}')" aria-label="${lang === 'zh' ? '点击播放视频' : 'Play video'}"><span>▶</span><strong>${lang === 'zh' ? '点击播放视频' : 'Play video'}</strong></button>`;
  }
  return `<a class="prospect-chat-file" href="${url}" target="_blank" rel="noopener">📎 ${name}</a>`;
}

function openProspectImagePreview(button) {
  const rawUrl = String(button?.dataset?.imageUrl || '').trim();
  if (!rawUrl) return;
  try {
    const url = new URL(rawUrl, location.origin);
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Unsupported image URL');
    openImagePreview(url.href, String(button?.dataset?.imageName || ''));
  } catch {
    alert(lang === 'zh' ? '这张图片暂时无法打开。' : 'This image cannot be opened right now.');
  }
}

function playProspectVideo(button, encodedUrl) {
  if (!button) return;
  const video = document.createElement('video');
  video.className = 'prospect-chat-media';
  video.controls = true;
  video.preload = 'metadata';
  video.autoplay = true;
  video.src = decodeURIComponent(encodedUrl);
  button.replaceWith(video);
  video.play().catch(() => {});
}

async function deleteProspectMessage(messageId) {
  const { collection, item } = activeCustomerWorkspaceItem();
  if (!item || !messageId) return;
  if (!confirm(lang === 'zh' ? '确定删除这条失败的消息和附件吗？' : 'Delete this failed message and its attachment?')) return;
  try {
    state = await api(`/api/customer-messages/${encodeURIComponent(collection)}/${encodeURIComponent(item.id)}/${encodeURIComponent(messageId)}`, { method: 'DELETE' });
    broadcastDataChange();
    render();
  } catch (err) {
    alert(err.message);
  }
}

function fileAsDataUrl(file) {
  return readBlobAsDataUrl(file);
}

async function uploadCloudMedia(path, file) {
  const chunkBytes = 4 * 1024 * 1024;
  if (file.size > chunkBytes) {
    const uploadId = (globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/[^a-zA-Z0-9-]/g, '');
    const chunkCount = Math.ceil(file.size / chunkBytes);
    let result = null;
    for (let chunkIndex = 0; chunkIndex < chunkCount; chunkIndex += 1) {
      const chunk = file.slice(chunkIndex * chunkBytes, Math.min(file.size, (chunkIndex + 1) * chunkBytes), file.type || 'application/octet-stream');
      result = await api(path, {
        method: 'POST',
        headers: {
          'Content-Type': file.type || 'application/octet-stream',
          'X-File-Name': encodeURIComponent(file.name || 'attachment'),
          'X-Upload-Id': uploadId,
          'X-Chunk-Index': String(chunkIndex),
          'X-Chunk-Count': String(chunkCount),
          'X-File-Size': String(file.size)
        },
        body: chunk
      });
    }
    return result;
  }
  return api(path, {
    method: 'POST',
    headers: {
      'Content-Type': file.type || 'application/octet-stream',
      'X-File-Name': encodeURIComponent(file.name || 'attachment')
    },
    body: file
  });
}

async function optimizeProspectImage(file) {
  if (!file || !String(file.type || '').startsWith('image/') || file.type === 'image/gif') return file;
  try {
    const bitmap = await createImageBitmap(file);
    const maxSide = 2560;
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    let quality = .9;
    let blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
    while (blob && blob.size > 4 * 1024 * 1024 && quality > .62) {
      quality -= .08;
      blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
    }
    if (!blob) return file;
    const baseName = String(file.name || '图片').replace(/\.[^.]+$/, '').slice(0, 40);
    return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg', lastModified: Date.now() });
  } catch {
    return file;
  }
}

function prospectPendingAttachmentPreviewHtml(attachment, channel) {
  const type = String(attachment?.type || '');
  const isImage = type.startsWith('image/');
  const isVideo = type.startsWith('video/');
  const kind = isImage ? (lang === 'zh' ? '图片' : 'Image') : isVideo ? (lang === 'zh' ? '视频' : 'Video') : (lang === 'zh' ? '文件' : 'File');
  const sendLabel = channel === 'yelp'
    ? (lang === 'zh' ? '通过 Yelp 发送' : 'Send via Yelp')
    : channel === 'meta'
      ? (lang === 'zh' ? '通过 Meta 发送' : 'Send via Meta')
      : (lang === 'zh' ? '发送短信' : 'Send SMS');
  return `<div id="prospectAttachmentPreview" class="prospect-attachment-ready" role="status" aria-live="polite">
    ${isImage && attachment.url ? `<img src="${escapeHtml(attachment.url)}" alt="">` : `<span class="prospect-attachment-ready-icon">${isVideo ? '▶' : '📎'}</span>`}
    <span class="prospect-attachment-ready-copy"><strong>${lang === 'zh' ? `${kind}已选择，尚未发送` : `${kind} selected, not sent yet`}</strong><small>${escapeHtml(attachment.name || kind)} · ${lang === 'zh' ? `确认无误后点击“${sendLabel}”` : `Review it, then click “${sendLabel}”`}</small></span>
    <button type="button" onclick="clearProspectAttachment()" aria-label="${lang === 'zh' ? '移除待发送附件' : 'Remove pending attachment'}">×</button>
  </div>`;
}

async function uploadProspectAttachment(file) {
  if (!file) return;
  const replyDraft = String(document.getElementById('prospectReplyInput')?.value || '');
  const originalIsImage = String(file.type || '').startsWith('image/');
  if (originalIsImage && file.size > MAX_CLOUD_IMAGE_BYTES) return alert(lang === 'zh' ? '原图不能超过20MB。' : 'Images must be 20MB or smaller.');
  file = await optimizeProspectImage(file);
  const isVideo = String(file.type || '').startsWith('video/');
  const maxBytes = isVideo ? MAX_CLOUD_VIDEO_BYTES : MAX_MESSAGE_ATTACHMENT_BYTES;
  if (file.size > maxBytes) return alert(isVideo ? (lang === 'zh' ? '视频不能超过200MB，且最长5分钟。' : 'Videos must be 200MB or smaller and no longer than 5 minutes.') : (lang === 'zh' ? '附件不能超过20MB。' : 'Attachments must be 20MB or smaller.'));
  const preview = document.getElementById('prospectAttachmentUploadStatus');
  if (preview) preview.textContent = isVideo ? (lang === 'zh' ? '正在上传高清原视频…' : 'Uploading original-quality video…') : (lang === 'zh' ? '正在上传高清图片…' : 'Uploading high-quality image…');
  try {
    const uploaded = await uploadCloudMedia('/api/customer-media/upload', file);
    prospectPendingAttachment = { name: uploaded.name, type: uploaded.type, size: uploaded.size, url: uploaded.url };
    renderProspectWorkspace();
    const input = document.getElementById('prospectReplyInput');
    if (input) input.value = replyDraft;
  } catch (err) {
    prospectPendingAttachment = null;
    alert(err.message);
    renderProspectWorkspace();
    const input = document.getElementById('prospectReplyInput');
    if (input) input.value = replyDraft;
  }
}

function clearProspectAttachment() {
  prospectPendingAttachment = null;
  renderProspectWorkspace();
}

function customerFacingBranchName(branch) {
  const branchId = String(branch?.id || '').trim().toLowerCase();
  const city = String(branch?.city || '').trim();
  if (branchId === 'los-angeles' || /los\s*angeles/i.test(city)) return 'Los Angeles Shop';
  if (branchId === 'las-vegas' || /las\s*vegas/i.test(city)) return 'Las Vegas Shop';
  const name = String(branch?.name || '').trim();
  if (name && !customerReplyContainsChinese(name)) return name;
  if (city && !customerReplyContainsChinese(city)) return `${city} Shop`;
  return 'QUAD Film Shop';
}

function insertProspectAddress(branchId) {
  if (!branchId) return;
  const branch = (state.settings?.customerBranches || []).find(item => item.id === branchId && item.active !== false);
  if (!branch?.address) return alert(lang === 'zh' ? '这个分店还没有配置地址。' : 'This branch does not have an address configured yet.');
  insertProspectReplyText(`📍 ${customerFacingBranchName(branch)}\n${branch.address}`);
}

function insertProspectWebsite() {
  insertProspectReplyText('https://quadfilmus.com/');
}

function insertProspectReplyText(text) {
  const input = document.getElementById('prospectReplyInput');
  if (!input) return;
  input.value = [input.value.trim(), String(text || '').trim()].filter(Boolean).join('\n');
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.focus();
}

function customerReplyContainsChinese(value) {
  return /\p{Script=Han}/u.test(String(value || ''));
}

function updateCustomerReplyLanguageGuard() {
  const input = document.getElementById('prospectReplyInput');
  const button = document.getElementById('prospectSendSmsButton');
  const warning = document.getElementById('prospectReplyLanguageWarning');
  const blocked = customerReplyContainsChinese(input?.value || '');
  if (button) button.disabled = blocked || customerMessageSending || !hasPerm('prospectsEdit');
  if (input) input.setAttribute('aria-invalid', blocked ? 'true' : 'false');
  if (warning) {
    warning.classList.toggle('hidden', !blocked);
    warning.textContent = lang === 'zh'
      ? '中文已锁定，系统会自动翻译。请确认英文后再发送。'
      : 'Chinese text detected. Sending is blocked until the reply is translated to English.';
  }
  return blocked;
}

function setCustomerReplyAiBusy(busy, mode = '') {
  customerReplyAiBusy = Boolean(busy);
  const translateButton = document.getElementById('customerReplyTranslateButton');
  const draftButton = document.getElementById('customerAiDraftButton');
  const inlineButton = document.getElementById('customerAiDraftInlineButton');
  if (translateButton) {
    translateButton.disabled = customerReplyAiBusy || !hasPerm('prospectsEdit');
    translateButton.textContent = customerReplyAiBusy && mode === 'translate'
      ? (lang === 'zh' ? '正在翻译…' : 'Translating…')
      : (lang === 'zh' ? '🌐 中英AI翻译' : '🌐 Chinese → English');
  }
  if (draftButton) {
    draftButton.disabled = customerReplyAiBusy || !hasPerm('prospectsEdit');
    draftButton.textContent = customerReplyAiBusy && mode === 'draft'
      ? (lang === 'zh' ? 'AI生成中...' : 'AI drafting...')
      : `AI ${lang === 'zh' ? '生成回复' : 'Draft reply'}`;
  }
  if (inlineButton) {
    inlineButton.disabled = customerReplyAiBusy || !hasPerm('prospectsEdit');
    inlineButton.textContent = customerReplyAiBusy && mode === 'draft'
      ? (lang === 'zh' ? '正在生成...' : 'Generating...')
      : (lang === 'zh' ? '生成客服建议回复' : 'Generate suggested reply');
  }
}

function installExternalReplyComposer(footer, original) {
  const platform = original.includes('IG_MESSAGE') ? 'Instagram' : 'Messenger';
  footer.innerHTML = `
    <label for="prospectReplyInput">${lang === 'zh' ? '输入中文，自动翻译成英文' : 'Type in Chinese for automatic translation'}</label>
    <textarea id="prospectReplyInput" rows="3" maxlength="3000" oninput="prospectReplyRevision += 1"></textarea>
    <textarea id="externalEnglishReply" rows="3" readonly aria-label="English" placeholder="${lang === 'zh' ? '英文译文' : 'English translation'}"></textarea>
    <div class="external-reply-actions">
      <button type="button" class="btn primary" disabled>${lang === 'zh' ? '发送英文' : 'Send English'}</button>
      <button type="button" class="btn" disabled>${lang === 'zh' ? '复制英文' : 'Copy English'}</button>
      <a class="btn" target="_blank" rel="noopener noreferrer">${lang === 'zh' ? '打开原始对话 · ' : 'Open chat · '}${platform}</a>
      <button type="button" class="btn" data-check-reply>${lang === 'zh' ? '检查连接' : 'Check connection'}</button>
      <span role="status"></span>
    </div>`;
  footer.querySelector('a').href = original;
  const output = footer.querySelector('#externalEnglishReply');
  const [send, copy] = footer.querySelectorAll('button');
  const status = footer.querySelector('[role=status]');
  const check = footer.querySelector('[data-check-reply]');
  check.addEventListener('click', async () => {
    const {collection, item} = activeCustomerWorkspaceItem();
    if (!item || customerMessageSending) return;
    check.disabled = true;
    status.textContent = lang === 'zh' ? '正在检查原始会话…' : 'Checking conversation…';
    try {
      await api('/api/meta/check-reply', {method:'POST', body:JSON.stringify({collection, id:item.id}), timeoutMs:65000});
      status.textContent = lang === 'zh' ? '已核对收件人和原始消息，可以尝试发送。' : 'Recipient verified.';
    } catch (error) {
      status.textContent = error.message;
    } finally {
      check.disabled = false;
    }
  });
  send.addEventListener('click', async () => {
    const text = output.value.trim();
    const {collection, item} = activeCustomerWorkspaceItem();
    if (send.disabled || customerMessageSending || !item || !isEnglishReply(text) || !hasPerm('prospectsEdit')) return;
    const source = footer.querySelector('#prospectReplyInput');
    source.readOnly = true;
    send.disabled = copy.disabled = customerMessageSending = true;
    status.textContent = lang === 'zh' ? '正在核对会话并发送…' : 'Verifying and sending…';
    try {
      const result = await api('/api/meta/send', {
        method:'POST', body:JSON.stringify({collection, id:item.id, text}), timeoutMs:65000
      });
      if (!result.ok) throw new Error('发送未确认，请检查原始对话。');
      state = result.data;
      broadcastDataChange();
      if (footer.isConnected) {
        source.value = output.value = '';
        prospectReplyRevision += 1;
        renderProspectWorkspace();
      }
    } catch (error) {
      status.textContent = error.message;
    } finally {
      customerMessageSending = false;
      source.readOnly = false;
      send.disabled = copy.disabled = !isEnglishReply(output.value);
      updateCustomerReplyLanguageGuard();
    }
  });
  copy.addEventListener('click', async () => {
    const text = output.value.trim();
    if (copy.disabled || !isEnglishReply(text) || !hasPerm('prospectsEdit')) return;
    try {
      await navigator.clipboard.writeText(text);
      if (output.value.trim() === text) status.textContent = lang === 'zh' ? '已复制英文，请在原始对话中粘贴并发送。' : 'Paste and send in the original chat.';
    } catch {
      if (output.value.trim() !== text) return;
      output.select();
      status.textContent = lang === 'zh' ? '请手动复制选中的英文。' : 'Copy the selected English text manually.';
    }
  });
}

function isEnglishReply(text) {
  return /[a-z]/i.test(text) && !customerReplyContainsChinese(text);
}

let replyTranslationTimer;
function scheduleReplyTranslation(event) {
  const input = event.target;
  clearTimeout(replyTranslationTimer);
  const text = input.value.trim();
  const external = input.closest('.prospect-external-reply');
  const status = external?.querySelector('[role=status]');
  if (external) {
    const output = external.querySelector('#externalEnglishReply');
    output.value = isEnglishReply(text) && !event.isComposing ? text : '';
    external.querySelectorAll('button:not([data-check-reply])').forEach(button => { button.disabled = !output.value || customerMessageSending; });
    status.textContent = '';
  }
  if (event.type === 'input') clearCustomerReplyTranslation();
  updateCustomerReplyLanguageGuard();
  if (event.isComposing || !customerReplyContainsChinese(text) || !hasPerm('prospectsEdit')) return;
  if (status) status.textContent = lang === 'zh' ? '正在翻译…' : 'Translating…';
  replyTranslationTimer = setTimeout(() => {
    if (input.isConnected && input.value.trim() === text) void translateCustomerReplyChineseToEnglish(true);
  }, 850);
}

async function translateCustomerReplyChineseToEnglish(automatic = false) {
  const input = document.getElementById('prospectReplyInput');
  const sourceText = String(input?.value || '').trim();
  if (!sourceText) return alert(lang === 'zh' ? '请先在下面的回复框输入中文。' : 'Enter the Chinese reply first.');
  if (customerReplyAiBusy && !automatic) return alert(lang === 'zh' ? 'AI 正在处理上一项请求，请稍候。' : 'AI is still processing the previous request.');
  clearTimeout(replyTranslationTimer);
  const revision = prospectReplyRevision;
  const current = () => input.isConnected && input.value.trim() === sourceText && revision === prospectReplyRevision;
  if (!automatic) setCustomerReplyAiBusy(true, 'translate');
  try {
    const result = await api('/api/customer-ai/translate-reply', {
      method: 'POST',
      body: JSON.stringify({ text: sourceText }),
      timeoutMs: 80_000
    });
    if (!current()) return;
    if (!isEnglishReply(result.englishText || '')) throw new Error(lang === 'zh' ? '翻译未生成纯英文，请重试。' : 'Please retry the translation.');
    const external = input.closest('.prospect-external-reply');
    if (external) {
      external.querySelector('#externalEnglishReply').value = result.englishText;
      external.querySelectorAll('button:not([data-check-reply])').forEach(button => { button.disabled = customerMessageSending; });
      external.querySelector('[role=status]').textContent = '';
      return;
    }
    const preview = document.getElementById('prospectManualTranslation');
    if (preview) {
      preview.classList.remove('hidden');
      preview.innerHTML = `<div><strong>${lang === 'zh' ? '中文原文' : 'Chinese original'}</strong><p>${escapeHtml(result.chineseText || sourceText)}</p></div><div><strong>${lang === 'zh' ? '英文发送内容' : 'English to send'}</strong><p>${escapeHtml(result.englishText || '')}</p></div><button type="button" onclick="clearCustomerReplyTranslation()" aria-label="${lang === 'zh' ? '关闭中英文对照' : 'Close translation preview'}">×</button>`;
    }
    input.value = result.englishText || '';
    prospectReplyRevision += 1;
    scheduleReplyTranslation({target: input});
    if (!automatic) input.focus();
  } catch (error) {
    if (!current()) return;
    const status = input.closest('.prospect-external-reply')?.querySelector('[role=status]');
    if (status) {
      status.textContent = lang === 'zh' ? '翻译失败，请修改内容或重试。' : 'Translation failed. Retry.';
      const retry = document.createElement('button');
      retry.className = 'btn';
      retry.textContent = lang === 'zh' ? '重试' : 'Retry';
      retry.onclick = () => scheduleReplyTranslation({target: input});
      status.append(retry);
    } else alert(error.message);
  } finally {
    if (!automatic) setCustomerReplyAiBusy(false);
  }
}

function clearCustomerReplyTranslation() {
  const preview = document.getElementById('prospectManualTranslation');
  if (!preview) return;
  preview.classList.add('hidden');
  preview.innerHTML = '';
}

async function generateCustomerAiReplyDraft() {
  const { collection, item } = activeCustomerWorkspaceItem();
  if (!collection || !item) return;
  if (customerReplyAiBusy) return alert(lang === 'zh' ? 'AI 正在处理上一项请求，请稍候。' : 'AI is still processing the previous request.');
  const input = document.getElementById('prospectReplyInput');
  const channel = document.getElementById('prospectReplyChannel')?.value || requiredProspectReplyChannel(item) || '';
  const previousText = input?.value || '';
  setCustomerReplyAiBusy(true, 'draft');
  try {
    const result = await api('/api/customer-ai/reply-draft', {
      method: 'POST',
      body: JSON.stringify({ collection, id: item.id, channel }),
      timeoutMs: 150_000
    });
    state = result.data;
    broadcastDataChange();
    preserveProspectWorkspaceRender = false;
    renderProspectWorkspace();
    const nextInput = document.getElementById('prospectReplyInput');
    if (nextInput && (result.draft?.englishText || result.draft?.text)) {
      nextInput.value = result.draft.englishText || customerAiCustomerFacingText(result.draft.text);
      nextInput.dispatchEvent(new Event('input', { bubbles: true }));
      nextInput.focus();
    } else if (nextInput && previousText) {
      nextInput.value = previousText;
      nextInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
    if (result.draft?.disposition === 'needs_human') {
      alert(result.draft.note || (lang === 'zh' ? 'AI 判断这条客户消息需要人工处理。' : 'AI marked this as needing human review.'));
    }
  } catch (err) {
    alert(err.message);
  } finally {
    setCustomerReplyAiBusy(false);
  }
}

function customerAiTeachingContext(item = {}) {
  return (item.conversationMessages || []).slice(-8).map(message => {
    const incoming = message.speaker === 'customer' || message.direction === 'inbound';
    return `${incoming ? (lang === 'zh' ? '客户' : 'Customer') : (lang === 'zh' ? '客服' : 'Staff')}：${String(message.text || '').trim()}`;
  }).filter(line => !/[：:]\s*$/.test(line)).join('\n');
}

function customerAiTeachingScenario(item = {}) {
  const messages = item.conversationMessages || [];
  const customerMessages = messages.filter(message => message.speaker === 'customer' || message.direction === 'inbound');
  const latest = String(customerMessages.at(-1)?.text || '').toLowerCase();
  if (/complain|refund|angry|upset|damage|warranty|投诉|退款|生气|损坏|质保/.test(latest)) return 'complaint';
  if (/price|cost|quote|how much|价格|报价|多少钱/.test(latest)) return 'pricing';
  if (/visit|come in|appointment|schedule|available|到店|预约|时间/.test(latest)) return 'visit';
  if (/which|difference|compare|ceramic|film|ppf|wrap|选择|区别|对比|哪种/.test(latest)) return 'product_choice';
  if (customerMessages.length <= 1) return 'first_contact';
  return item.followUpDate ? 'follow_up' : 'other';
}

function openCustomerAiCoach() {
  const { item } = activeCustomerWorkspaceItem();
  if (!item) return;
  const wrong = item.agentReplyDraft?.text || [...(item.conversationMessages || [])].reverse().find(message => message.speaker === 'shop')?.text || '';
  const context = customerAiTeachingContext(item);
  const scenario = customerAiTeachingScenario(item);
  const branches = (state.settings?.customerBranches || []).filter(branch => branch.active !== false);
  const body = `<div class="ai-coach-panel">
    <p class="note">${lang === 'zh' ? '这里的教学先进入待审核经验库，不会立刻影响全部客户。审核通过后，AI只在匹配的客户、分店或产品中使用。' : 'Teaching is saved for review first and only applies to matching contexts after approval.'}</p>
    <label><span>${lang === 'zh' ? '当时的聊天场景（已自动带入，可补充）' : 'Conversation context (automatically captured)'}</span><textarea id="aiCoachContext" rows="6">${escapeHtml(context)}</textarea></label>
    <label><span>${lang === 'zh' ? 'AI哪里说错了（修改前）' : 'What AI said incorrectly'}</span><textarea id="aiCoachWrong" rows="5">${escapeHtml(wrong)}</textarea></label>
    <label><span>${lang === 'zh' ? '为什么要这样回复 / 训练理由' : 'Why this correction is needed'}</span><textarea id="aiCoachReason" rows="4" placeholder="${lang === 'zh' ? '例如：客户已经明确要先报价，不应该再次询问是否到店。' : 'Explain why the correction is appropriate in this situation.'}"></textarea></label>
    <label><span>${lang === 'zh' ? '正确应该怎么说 / 应遵守的经验' : 'Correct wording or guidance'}</span><textarea id="aiCoachCorrect" rows="6" placeholder="${lang === 'zh' ? '例如：客户最新说在 San Diego，应按洛杉矶分店服务范围处理，不再邀请去拉斯维加斯。' : 'Explain the correct response.'}"></textarea></label>
    <div class="ai-coach-actions"><button id="aiCoachVoiceButton" class="btn" type="button" onclick="toggleAiCoachVoice()">🎙 ${lang === 'zh' ? '开始语音教学' : 'Record teaching'}</button><span id="aiCoachVoiceStatus" class="note"></span></div>
    <div class="ai-coach-grid">
      <label><span>${lang === 'zh' ? '适用范围' : 'Scope'}</span><select id="aiCoachScope"><option value="customer">${lang === 'zh' ? '只用于当前客户' : 'Current customer'}</option><option value="branch">${lang === 'zh' ? '当前分店' : 'Current branch'}</option><option value="product">${lang === 'zh' ? '当前产品/项目' : 'Current product'}</option><option value="company">${lang === 'zh' ? '全公司' : 'Company'}</option></select></label>
      <label><span>${lang === 'zh' ? '沟通场景' : 'Conversation scenario'}</span><select id="aiCoachScenario">${[['first_contact','首次咨询'],['pricing','询价/报价'],['product_choice','产品选择/对比'],['visit','邀约/预约到店'],['follow_up','后续跟进'],['complaint','投诉/退款/质保'],['other','其他']].map(([value,label]) => `<option value="${value}" ${scenario === value ? 'selected' : ''}>${lang === 'zh' ? label : value}</option>`).join('')}</select></label>
      <label><span>${lang === 'zh' ? '分店' : 'Branch'}</span><select id="aiCoachBranch"><option value="">${lang === 'zh' ? '不限定' : 'Any'}</option>${branches.map(branch => `<option value="${escapeHtml(branch.id)}" ${branch.id === item.branchId ? 'selected' : ''}>${escapeHtml(branch.name)}</option>`).join('')}</select></label>
      <label><span>${lang === 'zh' ? '产品/项目' : 'Product'}</span><input id="aiCoachProduct" value="${escapeHtml(item.need || item.service || '')}"></label>
    </div>
    <div class="ai-coach-preview"><strong>${lang === 'zh' ? '保存结果' : 'Result'}</strong><span>${lang === 'zh' ? '待审核；通过前不参与生成回复。' : 'Pending review; not used before approval.'}</span></div>
  </div>`;
  openModal(lang === 'zh' ? '聊天内 AI 教练' : 'In-chat AI Coach', body, saveCustomerAiCoachExperience);
}

async function toggleAiCoachVoice() {
  const button = document.getElementById('aiCoachVoiceButton');
  const status = document.getElementById('aiCoachVoiceStatus');
  if (aiCoachRecorder?.state === 'recording') { aiCoachRecorder.stop(); return; }
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return alert(lang === 'zh' ? '当前浏览器不支持录音。' : 'Recording is unavailable.');
  try {
    aiCoachStream = await navigator.mediaDevices.getUserMedia({ audio:true }); aiCoachChunks = [];
    aiCoachRecorder = new MediaRecorder(aiCoachStream);
    aiCoachRecorder.ondataavailable = event => { if (event.data?.size) aiCoachChunks.push(event.data); };
    aiCoachRecorder.onstop = async () => {
      aiCoachStream?.getTracks().forEach(track => track.stop());
      if (button) button.textContent = `🎙 ${lang === 'zh' ? '开始语音教学' : 'Record teaching'}`;
      if (status) status.textContent = lang === 'zh' ? '正在识别…' : 'Transcribing…';
      try {
        const blob = new Blob(aiCoachChunks, { type: aiCoachRecorder.mimeType || 'audio/webm' });
        const result = await api('/api/ai-boss/transcribe', { method:'POST', body:JSON.stringify({ dataUrl:await fileToDataUrl(blob), language:lang === 'zh' ? 'zh' : 'en' }) });
        const input = document.getElementById('aiCoachCorrect'); if (input) input.value = [input.value.trim(), result.text].filter(Boolean).join('\n');
        if (status) status.textContent = lang === 'zh' ? '识别完成，请确认文字后保存。' : 'Transcribed. Review before saving.';
      } catch (error) { if (status) status.textContent = error.message; }
    };
    aiCoachRecorder.start();
    if (button) button.textContent = `⏹ ${lang === 'zh' ? '停止并识别' : 'Stop and transcribe'}`;
    if (status) status.textContent = lang === 'zh' ? '正在录音…' : 'Recording…';
  } catch (error) { alert(error.message); }
}

async function saveCustomerAiCoachExperience() {
  const { item } = activeCustomerWorkspaceItem();
  const correctGuidance = String(document.getElementById('aiCoachCorrect')?.value || '').trim();
  if (!correctGuidance) return alert(lang === 'zh' ? '请填写或录入正确应该怎么说。' : 'Enter the correct guidance.');
  const replyReason = String(document.getElementById('aiCoachReason')?.value || '').trim();
  if (!replyReason) return alert(lang === 'zh' ? '请填写为什么在这个场景下要这样回复。' : 'Explain why this correction is needed.');
  const payload = { wrongReply:String(document.getElementById('aiCoachWrong')?.value || '').trim(), correctGuidance,
    scope:document.getElementById('aiCoachScope')?.value || 'customer', customerId:item.id, customerName:item.customer || '',
    branchId:document.getElementById('aiCoachBranch')?.value || '', city:item.city || '', vehicle:item.vehicle || '',
    product:String(document.getElementById('aiCoachProduct')?.value || '').trim(), customerContext:String(document.getElementById('aiCoachContext')?.value || '').trim(),
    replyReason, conversationScenario:document.getElementById('aiCoachScenario')?.value || 'other', sourceMessageAt:(item.conversationMessages || []).at(-1)?.timestamp || '' };
  if (!confirm(lang === 'zh' ? '确认将这条教学保存为“待审核经验”吗？审核通过前不会影响客户回复。' : 'Save as a pending experience?')) return;
  try { await api('/api/customer-ai/experiences', { method:'POST', body:JSON.stringify(payload) }); closeModal(); alert(lang === 'zh' ? '已进入待审核经验库。' : 'Saved for review.'); }
  catch (error) { alert(error.message); }
}

async function reconcileCustomerSmsNow() {
  const button = document.getElementById('customerSmsRefreshButton');
  if (button) {
    button.disabled = true;
    button.textContent = lang === 'zh' ? '收取中...' : 'Checking...';
  }
  try {
    const result = await api('/api/twilio/reconcile', { method: 'POST', body: '{}' });
    state = result.data;
    lastDataRevision = String(result.revision || lastDataRevision || '');
    broadcastDataChange();
    preserveProspectWorkspaceRender = false;
    render();
    const status = document.getElementById('prospectChannelStatus');
    if (status) {
      status.textContent = lang === 'zh'
        ? `已检查最近短信：新增 ${result.added || 0} 条，匹配 ${result.matched || 0} 条，未匹配 ${result.unmatched || 0} 条`
        : `Checked recent SMS: ${result.added || 0} added, ${result.matched || 0} matched, ${result.unmatched || 0} unmatched`;
    }
  } catch (err) {
    alert(err.message);
    if (button) {
      button.disabled = false;
      button.textContent = lang === 'zh' ? '收短信' : 'Check SMS';
    }
  }
}

function customerAiDraftFactTokens(text = '') {
  return [...String(text || '').matchAll(/(?:https?:\/\/[^\s]+|\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b|\+?\d[\d\s().-]*\d%?)/g)]
    .map(match => match[0].toLowerCase().replace(/[^a-z0-9%+@.]/g, ''))
    .filter(Boolean)
    .sort();
}

function customerAiDraftHasFactMismatch(draft = {}) {
  const legacyText = String(draft.text || '').trim();
  const chineseText = String(draft.chineseText || legacyText.match(/(?:^|\n)中文[：:]\s*([\s\S]*?)(?=\n\s*English:|$)/i)?.[1] || '').trim();
  const englishText = String(draft.englishText || customerAiCustomerFacingText(legacyText)).trim();
  if (!chineseText || !englishText) return false;
  return JSON.stringify(customerAiDraftFactTokens(chineseText)) !== JSON.stringify(customerAiDraftFactTokens(englishText));
}

function customerAgentDraftHtml(item) {
  const draft = item?.agentReplyDraft || {};
  if (draft.text) {
    const legacyText = String(draft.text || '').trim();
    const chineseText = String(draft.chineseText || legacyText.match(/(?:^|\n)中文[：:]\s*([\s\S]*?)(?=\n\s*English:|$)/i)?.[1] || '').trim();
    const englishText = String(draft.englishText || customerAiCustomerFacingText(legacyText)).trim();
    const factMismatch = customerAiDraftHasFactMismatch(draft);
    const missingChinese = lang === 'zh' ? '旧草稿没有中文，请点击“AI 生成回复”重新生成。' : 'This older draft has no Chinese version; generate a new AI reply.';
    const mismatchWarning = factMismatch ? `<div class="customer-agent-parity-warning">${lang === 'zh' ? '⚠️ 中英文关键数字或地址不一致，这条旧草稿不能直接使用，请重新生成。' : '⚠️ Key facts differ between Chinese and English. Regenerate before sending.'}</div>` : '';
    const suggestedMedia = customerAiSuggestedMedia(item);
    const selectedMedia = customerAiSelectedMedia(item);
    const mediaHtml = suggestedMedia.length ? `<div class="customer-agent-media"><strong>${lang === 'zh' ? `AI 建议图片 · 已勾选 ${selectedMedia.length}/${suggestedMedia.length} 张` : `AI suggested images · ${selectedMedia.length}/${suggestedMedia.length} selected`}</strong><span>${lang === 'zh' ? '发送短信时会逐张发送；可点击图片取消或重新勾选。' : 'Selected images are sent one by one with SMS. Click to toggle.'}</span>${suggestedMedia.map((media, index) => {
      const selected = selectedMedia.includes(media);
      return `<button type="button" class="${selected ? 'selected' : ''}" aria-pressed="${selected}" onclick="toggleCustomerAiSuggestedAttachment(${index})" title="${selected ? (lang === 'zh' ? '取消发送这张图片' : 'Exclude this image') : (lang === 'zh' ? '勾选发送这张图片' : 'Include this image')}"><img src="${escapeHtml(media.attachment.url)}" alt=""><small>${selected ? '✓ ' : ''}${escapeHtml(media.title || media.attachment.name || '')}</small></button>`;
    }).join('')}</div>` : '';
    return `<div class="customer-agent-draft ${factMismatch ? 'customer-agent-draft-mismatch' : ''}"><strong>${lang === 'zh' ? 'AI 建议（发送前请确认）' : 'AI draft (review before sending)'}</strong><span>${escapeHtml(draft.createdBy || '')} · ${escapeHtml(formatAppDateTime(draft.createdAt || ''))}</span>${mismatchWarning}<div class="customer-agent-language"><b>中文</b><p class="${chineseText ? '' : 'customer-agent-missing'}">${escapeHtml(chineseText || missingChinese)}</p></div><div class="customer-agent-language"><b>English</b><p>${escapeHtml(englishText)}</p></div>${mediaHtml}</div>`;
  }
  return `<div class="customer-agent-draft customer-agent-draft-empty"><strong>${lang === 'zh' ? 'AI 建议' : 'AI draft'}</strong><span>${lang === 'zh' ? '点击下方“AI 生成”，中文会显示在上，英文显示在下。' : 'Choose AI draft below to generate Chinese first and English below.'}</span></div>`;
}

function customerAiMediaSelectionKey(item) {
  return `${activeProspectWorkspaceId}:${String(item?.agentReplyDraft?.createdAt || '')}`;
}

function customerAiSuggestedMedia(item) {
  return (Array.isArray(item?.agentReplyDraft?.attachments) ? item.agentReplyDraft.attachments : [])
    .filter(media => media?.attachment?.url)
    .slice(0, 3);
}

function customerAiMediaIdentity(media, index = 0) {
  return String(media?.id || media?.attachment?.url || index);
}

function customerAiSelectedMedia(item) {
  const media = customerAiSuggestedMedia(item);
  if (!media.length) return [];
  const key = customerAiMediaSelectionKey(item);
  if (!customerAiMediaSelections.has(key)) {
    customerAiMediaSelections.set(key, new Set(media.map(customerAiMediaIdentity)));
  }
  const selected = customerAiMediaSelections.get(key);
  return media.filter((row, index) => selected.has(customerAiMediaIdentity(row, index)));
}

function toggleCustomerAiSuggestedAttachment(index) {
  const { item } = activeCustomerWorkspaceItem();
  const media = customerAiSuggestedMedia(item);
  const row = media[index];
  if (!row?.attachment?.url) return alert(lang === 'zh' ? '找不到这张已选图片。' : 'The selected image is unavailable.');
  const key = customerAiMediaSelectionKey(item);
  customerAiSelectedMedia(item);
  const selected = customerAiMediaSelections.get(key);
  const identity = customerAiMediaIdentity(row, index);
  if (selected.has(identity)) selected.delete(identity);
  else selected.add(identity);
  renderProspectWorkspace();
}

function customerAiCustomerFacingText(text) {
  const value = String(text || '').trim();
  const englishMatch = value.match(/(?:^|\n)English:\s*([\s\S]+)$/i);
  return (englishMatch?.[1] || value).trim();
}

async function handleProspectReplyPaste(event) {
  const imageItem = Array.from(event.clipboardData?.items || [])
    .find(item => item.kind === 'file' && String(item.type || '').startsWith('image/'));
  if (!imageItem) return;
  const pastedImage = imageItem.getAsFile();
  if (!pastedImage) return;
  event.preventDefault();
  const extension = String(pastedImage.type || '').split('/')[1]?.replace('jpeg', 'jpg') || 'png';
  const file = new File([pastedImage], `pasted-image-${Date.now()}.${extension}`, {
    type: pastedImage.type || 'image/png',
    lastModified: Date.now()
  });
  await uploadProspectAttachment(file);
}

function replyTypeLabel(type) {
  const labels = lang === 'zh'
    ? { text: '文字回复', image: '图片回复', video: '视频回复' }
    : { text: 'Text reply', image: 'Image reply', video: 'Video reply' };
  return labels[type] || labels.text;
}

function normalizeReplyTemplateCategory(category) {
  const value = String(category || '').trim();
  return replyTemplateCategories.some(item => item.id === value) ? value : 'uncategorized';
}

function replyTemplateCategoryLabel(category) {
  const item = replyTemplateCategories.find(row => row.id === category) || replyTemplateCategories.find(row => row.id === 'uncategorized');
  return item ? item[lang === 'zh' ? 'zh' : 'en'] : '';
}

function replyTemplateCategoryOptions(selected) {
  const currentCategory = normalizeReplyTemplateCategory(selected);
  return replyTemplateCategories.map(item => `<option value="${item.id}" ${item.id === currentCategory ? 'selected' : ''}>${lang === 'zh' ? item.zh : item.en}</option>`).join('');
}

function replyTemplateCategoryFilters(activeCategory, handler) {
  const currentCategory = activeCategory === 'all' ? 'all' : normalizeReplyTemplateCategory(activeCategory);
  const allLabel = lang === 'zh' ? '全部分类' : 'All categories';
  return `<div class="reply-category-tabs">
    <button class="btn ${currentCategory === 'all' ? 'primary' : ''}" type="button" onclick="${handler}('${replyTemplateLibraryType}','all')">${allLabel}</button>
    ${replyTemplateCategories.map(item => `<button class="btn ${currentCategory === item.id ? 'primary' : ''}" type="button" onclick="${handler}('${replyTemplateLibraryType}','${item.id}')">${lang === 'zh' ? item.zh : item.en}</button>`).join('')}
  </div>`;
}

function replyTemplateCards(type, selectable = false, category = replyTemplateCategoryFilter, options = {}) {
  const rows = [...(state.replyTemplates || [])]
    .filter(item => item.type === type)
    .filter(item => category === 'all' || normalizeReplyTemplateCategory(item.category) === category)
    .sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
  if (!rows.length) return `<div class="reply-library-empty">${lang === 'zh' ? '这个分类还没有素材，请点击“新增素材”上传。' : 'No items yet. Use “New item” to add one.'}</div>`;
  return `<div class="reply-library-grid">${rows.map(item => {
    const selectHandler = String(options.handler || 'useReplyTemplate');
    const action = selectable ? `${selectHandler}('${escapeHtml(item.id)}')` : `openReplyTemplateEditor('${escapeHtml(type)}','${escapeHtml(item.id)}')`;
    const preview = type === 'text'
      ? `<p>${escapeHtml(item.content || '')}</p>`
      : type === 'image'
        ? `<img src="${escapeHtml(item.attachment?.url || '')}" alt="${escapeHtml(item.title || '')}">`
        : `<button class="reply-template-video reply-template-video-preview" type="button" onclick="event.stopPropagation();previewReplyTemplateVideo('${escapeHtml(item.id)}')" title="${lang === 'zh' ? '点击预览视频' : 'Preview video'}"><span>▶</span><small>${lang === 'zh' ? '点击预览视频' : 'Preview video'}</small></button>`;
    return `<article class="reply-library-card ${String(options.selectedId || '') === String(item.id) ? 'selected' : ''}" onclick="${action}">
      <div class="reply-library-card-preview">${preview}</div>
      <div class="reply-library-card-info"><strong>${escapeHtml(item.title || replyTypeLabel(type))}</strong><small>${escapeHtml(item.createdBy || '')}</small></div>
      <div class="reply-library-card-meta"><span>${escapeHtml(replyTemplateCategoryLabel(normalizeReplyTemplateCategory(item.category)))}</span></div>
      <div class="reply-library-card-actions">
        <button class="btn primary" type="button" onclick="event.stopPropagation();${action}">${selectable ? (lang === 'zh' ? '选用' : 'Use') : (lang === 'zh' ? '编辑' : 'Edit')}</button>
        ${hasPerm('prospectsEdit') ? `<button class="btn danger" type="button" onclick="event.stopPropagation();deleteReplyTemplate('${escapeHtml(item.id)}','${escapeHtml(type)}',${selectable})">${lang === 'zh' ? '删除' : 'Delete'}</button>` : ''}
      </div>
    </article>`;
  }).join('')}</div>`;
}

function replyLibraryTabs(activeType, handler) {
  return `<div class="reply-library-tabs">
    ${['text', 'image', 'video'].map(type => `<button class="btn ${activeType === type ? 'primary' : ''}" type="button" onclick="${handler}('${type}')">${type === 'text' ? '💬' : type === 'image' ? '🖼' : '▶'} ${replyTypeLabel(type)}</button>`).join('')}
  </div>`;
}

function replyLibraryPageHtml(type = replyTemplateLibraryType) {
  replyTemplateLibraryType = ['text', 'image', 'video'].includes(type) ? type : 'text';
  replyTemplateCategoryFilter = replyTemplateCategoryFilter === 'all' ? 'all' : normalizeReplyTemplateCategory(replyTemplateCategoryFilter);
  return `<div class="reply-library-page">
    ${replyLibraryTabs(replyTemplateLibraryType, 'showReplyLibraryPageType')}
    ${replyTemplateCategoryFilters(replyTemplateCategoryFilter, 'showReplyLibraryPageType')}
    <div class="reply-library-help">${lang === 'zh' ? '素材保存在 Railway 云端，店内所有已授权电脑会同步看到。点击素材可编辑。' : 'Items are stored in Railway and shared across authorized devices.'}</div>
    ${replyTemplateCards(replyTemplateLibraryType, false, replyTemplateCategoryFilter)}
  </div>`;
}

function showReplyLibraryPageType(type, category = replyTemplateCategoryFilter) {
  replyTemplateLibraryType = type;
  replyTemplateCategoryFilter = category === 'all' ? 'all' : normalizeReplyTemplateCategory(category);
  render();
}

let wrapReplyCatalog = null;
const wrapReplyQueues = new Map();
let wrapReplySelection = new Set();
let wrapReplyPickerKey = '';
let customerMessageSending = false;
function wrapReplyKey() {
  const {collection, item} = activeCustomerWorkspaceItem();
  return item ? `${collection}:${item.id}` : '';
}
async function openWrapReplyPicker() {
  const key = wrapReplyKey();
  if (!key) return;
  try {
    if (!wrapReplyCatalog) {
      const response = await fetch('/retail/wrap-examples.json');
      if (!response.ok) throw new Error('色库加载失败，请重试');
      wrapReplyCatalog = (await response.json()).filter(row => row.group === 'stock' && row.image);
    }
    if (wrapReplyKey() !== key) return;
    wrapReplyPickerKey = key;
    wrapReplySelection = new Set((wrapReplyQueues.get(key) || []).map(row => row.id));
    openModal(lang === 'zh' ? '改色色库 · 单张选择' : 'Wrap colors · individual images', `
      <p>勾选颜色后加入待发送区，每次发送一张清晰效果图。原有回复素材仍可照常使用。</p>
      <input id="wrapReplySearch" placeholder="搜索色号、颜色名称，如 TPUQD45、蓝色、Blue" oninput="renderWrapReplyGrid()">
      <div class="wrap-reply-toolbar"><p id="wrapReplyCount"></p><button type="button" class="btn primary" onclick="addWrapReplySelection()">加入待发送区</button></div><div id="wrapReplyGrid" class="reply-library-grid"></div>`, addWrapReplySelection);
    document.getElementById('modal').classList.add('reply-library-open');
    document.getElementById('modalSave').textContent = '加入待发送区';
    renderWrapReplyGrid();
  } catch (error) { alert(error.message); }
}
function renderWrapReplyGrid() {
  const query = String(document.getElementById('wrapReplySearch')?.value || '').trim().toLowerCase();
  const rows = wrapReplyCatalog.filter(row => `${row.referenceCode} ${row.title} ${row.tags} ${row.finish} ${row.finish === 'matte' ? '哑光 磨砂' : '亮光 亮面'}`.toLowerCase().includes(query));
  document.getElementById('wrapReplyCount').textContent = `找到 ${rows.length} 款 · 已选 ${wrapReplySelection.size} 张（最多 10 张）`;
  document.getElementById('wrapReplyGrid').innerHTML = rows.map(row => `<label class="reply-library-card wrap-reply-card">
    <div class="reply-library-card-preview"><img loading="lazy" src="${escapeHtml(row.thumbnail || row.image)}" alt="${escapeHtml(row.title)}"></div>
    <strong>${escapeHtml(row.referenceCode)} · ${escapeHtml(row.title)}</strong>
    <span>${escapeHtml(row.tags || '')} · ${row.finish === 'matte' ? '哑光' : '亮光'}</span>
    <span><input type="checkbox" ${wrapReplySelection.has(row.id) ? 'checked' : ''} onchange="toggleWrapReplySelection('${escapeHtml(row.id)}',this)"> 勾选此图</span>
    <a href="${escapeHtml(row.image)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">查看大图 ↗</a>
  </label>`).join('') || '<p>没有匹配的颜色</p>';
}
function toggleWrapReplySelection(id, control) {
  if (control.checked && wrapReplySelection.size >= 10) { control.checked = false; return alert('一次最多勾选 10 张，可分批选择。'); }
  if (control.checked) wrapReplySelection.add(id); else wrapReplySelection.delete(id);
  document.getElementById('wrapReplyCount').textContent = `已选 ${wrapReplySelection.size} 张（最多 10 张）`;
}
function addWrapReplySelection() {
  if (wrapReplyKey() !== wrapReplyPickerKey) return alert('客户已切换，请重新打开色库选择。');
  if (customerMessageSending) return alert('图片正在发送，请稍后再选择。');
  const old = wrapReplyQueues.get(wrapReplyPickerKey) || [];
  wrapReplyQueues.set(wrapReplyPickerKey, [...wrapReplySelection].map(id => old.find(row => row.id === id) || {...wrapReplyCatalog.find(row => row.id === id)}));
  captureProspectWorkspaceDraft(true);
  closeModal(); renderProspectWorkspace();
}
function removeWrapReplyImage(id) {
  if (customerMessageSending) return;
  const key = wrapReplyKey();
  if (prospectPendingAttachment?.wrapReplyId === id) prospectPendingAttachment = null;
  wrapReplyQueues.set(key, (wrapReplyQueues.get(key) || []).filter(row => row.id !== id));
  captureProspectWorkspaceDraft(true); renderProspectWorkspace();
}
function wrapReplyQueueHtml() {
  const rows = wrapReplyQueues.get(wrapReplyKey()) || [];
  if (!rows.length) return '';
  return `<div class="wrap-reply-queue"><strong>已选 ${rows.length} 张颜色图 · 每次发送一张${prospectPendingAttachment ? '（先发送当前附件）' : ''}</strong><div>${rows.map((row,index) => `<span><img src="${escapeHtml(row.thumbnail || row.image)}" alt="${escapeHtml(row.title)}"><small>${index === 0 ? '下一张 · ' : ''}${escapeHtml(row.referenceCode)} ${escapeHtml(row.title)}</small><button type="button" onclick="removeWrapReplyImage('${escapeHtml(row.id)}')" aria-label="移除 ${escapeHtml(row.referenceCode)}">×</button></span>`).join('')}</div></div>`;
}
async function prepareWrapReplyImage(row) {
  if (row.attachment) return row.attachment;
  const img = new Image();
  img.src = row.image;
  await img.decode();
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
  canvas.width = Math.round(img.naturalWidth * scale); canvas.height = Math.round(img.naturalHeight * scale);
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .9));
  if (!blob) throw new Error('图片准备失败，请重试');
  const file = new File([blob], `${row.id}-${row.title}.jpg`, {type:'image/jpeg'});
  const uploaded = await uploadCloudMedia('/api/customer-media/upload', file);
  row.attachment = {name:uploaded.name,type:uploaded.type,size:uploaded.size,url:uploaded.url};
  return row.attachment;
}
async function sendProspectMessage() {
  if (customerMessageSending || document.getElementById('externalEnglishReply')) return;
  const key = wrapReplyKey();
  const row = !prospectPendingAttachment ? (wrapReplyQueues.get(key) || [])[0] : null;
  const channel = document.getElementById('prospectReplyChannel')?.value || 'sms';
  const draft = String(document.getElementById('prospectReplyInput')?.value || '').trim();
  if (customerReplyContainsChinese(draft)) return sendProspectMessageCore();
  if (channel === 'meta' && (row || prospectPendingAttachment) && draft) return alert('Meta 图片和文字需分开发送，请先清空或保存文字，再发送图片。');
  customerMessageSending = true;
  try {
    if (row) {
      const button = document.getElementById('prospectSendSmsButton');
      if (button) { button.disabled = true; button.textContent = '正在准备图片…'; }
      const attachment = await prepareWrapReplyImage(row);
      if (wrapReplyKey() !== key) return;
      prospectPendingAttachment = {...attachment, wrapReplyId:row.id, wrapReplyKey:key};
      if ((document.getElementById('prospectReplyChannel')?.value || 'sms') !== channel || String(document.getElementById('prospectReplyInput')?.value || '').trim() !== draft) return;
    }
    const selectedId = prospectPendingAttachment?.wrapReplyId;
    const sent = await sendProspectMessageCore();
    if (sent && selectedId) wrapReplyQueues.set(key, (wrapReplyQueues.get(key) || []).filter(image => image.id !== selectedId));
  } catch(error) { alert(error.message); }
  finally {
    customerMessageSending = false;
    if (wrapReplyKey() === key) { captureProspectWorkspaceDraft(true); renderProspectWorkspace(); }
  }
}

function openReplyReferenceLibrary(type = 'text', category = replyTemplateCategoryFilter) {
  replyTemplatePickerContext = 'prospect';
  replyTemplateLibraryType = ['text', 'image', 'video'].includes(type) ? type : 'text';
  replyTemplateCategoryFilter = category === 'all' ? 'all' : normalizeReplyTemplateCategory(category);
  openModal(lang === 'zh' ? '选择云端回复素材' : 'Choose cloud reply', `
    <div class="reply-library-picker">
      ${replyLibraryTabs(replyTemplateLibraryType, 'openReplyReferenceLibrary')}
      ${replyTemplateCategoryFilters(replyTemplateCategoryFilter, 'openReplyReferenceLibrary')}
      ${replyTemplateLibraryType === 'image' ? '<button class="btn primary" type="button" onclick="openWrapReplyPicker()">🎨 改色色库 · 107 款单张勾选</button>' : ''}
      <p class="reply-library-help">${lang === 'zh' ? '点击“选用”后只会放入下面的待发送区，确认无误后再点击当前渠道的发送按钮。' : 'Choosing an item stages it in the composer. It will not send automatically.'}</p>
      ${replyTemplateCards(replyTemplateLibraryType, true, replyTemplateCategoryFilter)}
    </div>`, closeModal);
  document.getElementById('modal').classList.add('reply-library-open');
  const save = document.getElementById('modalSave');
  if (save) save.textContent = lang === 'zh' ? '关闭' : 'Close';
  const action = document.getElementById('modalHeaderAction');
  if (action && hasPerm('prospectsEdit')) {
    action.hidden = false;
    action.textContent = lang === 'zh' ? '＋ 新增素材' : '+ New item';
    action.onclick = () => openReplyTemplateEditor(replyTemplateLibraryType, '', true);
  }
}

function useReplyTemplate(id) {
  const item = (state.replyTemplates || []).find(row => row.id === id);
  if (!item) return;
  const selectedChannel = document.getElementById('prospectReplyChannel')?.value || '';
  if (selectedChannel) rememberProspectReplyChannel(selectedChannel);
  const draft = String(document.getElementById('prospectReplyInput')?.value || '');
  if (item.type === 'text') {
    closeModal();
    const input = document.getElementById('prospectReplyInput');
    if (input) {
      input.value = [draft.trim(), item.content].filter(Boolean).join(draft.trim() ? '\n' : '');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.focus();
    }
    return;
  }
  prospectPendingAttachment = item.attachment ? { ...item.attachment } : null;
  closeModal();
  renderProspectWorkspace();
  const input = document.getElementById('prospectReplyInput');
  if (input) {
    input.value = draft;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus();
  }
}

function previewReplyTemplateVideo(id) {
  const item = (state.replyTemplates || []).find(row => row.id === id && row.type === 'video');
  if (!item?.attachment?.url) return alert(lang === 'zh' ? '找不到这个视频文件。' : 'Video file not found.');
  document.getElementById('replyVideoPreviewOverlay')?.remove();
  const overlay = document.createElement('div');
  overlay.id = 'replyVideoPreviewOverlay';
  overlay.className = 'reply-video-preview-overlay';
  overlay.innerHTML = `<div class="reply-video-preview-dialog" role="dialog" aria-modal="true" aria-label="${lang === 'zh' ? '视频预览' : 'Video preview'}">
    <header><div><strong>${escapeHtml(item.title || (lang === 'zh' ? '视频预览' : 'Video preview'))}</strong><small>${lang === 'zh' ? '仅供预览，不会发送给客户' : 'Preview only — nothing will be sent'}</small></div><button class="icon-btn" type="button" onclick="closeReplyTemplateVideoPreview()">×</button></header>
    <div class="reply-video-preview-stage">
      <video src="${escapeHtml(item.attachment.url)}" controls playsinline preload="metadata" onloadedmetadata="handleReplyTemplateVideoLoaded(this)" onerror="handleReplyTemplateVideoError(this)"></video>
      <div class="reply-video-preview-status" hidden></div>
    </div>
    <footer><button class="btn primary" type="button" onclick="closeReplyTemplateVideoPreview()">${lang === 'zh' ? '看完了，返回选择' : 'Done — return'}</button></footer>
  </div>`;
  overlay.addEventListener('click', event => { if (event.target === overlay) closeReplyTemplateVideoPreview(); });
  document.body.appendChild(overlay);
}

function handleReplyTemplateVideoLoaded(video) {
  const status = video.closest('.reply-video-preview-stage')?.querySelector('.reply-video-preview-status');
  if (status) status.hidden = true;
}

function handleReplyTemplateVideoError(video) {
  const status = video.closest('.reply-video-preview-stage')?.querySelector('.reply-video-preview-status');
  if (!status) return;
  status.textContent = lang === 'zh'
    ? '这个云端视频文件已丢失或无法读取，请删除该素材后重新上传视频。'
    : 'This cloud video is missing or unreadable. Delete the item and upload the video again.';
  status.hidden = false;
}

function closeReplyTemplateVideoPreview() {
  const overlay = document.getElementById('replyVideoPreviewOverlay');
  const video = overlay?.querySelector('video');
  if (video) { video.pause(); video.removeAttribute('src'); video.load(); }
  overlay?.remove();
}

function replyTemplatePreviewHtml(type, attachment) {
  if (!attachment?.url) return `<span>${lang === 'zh' ? '尚未上传文件' : 'No file uploaded'}</span>`;
  if (type === 'image') return `<img src="${escapeHtml(attachment.url)}" alt="${escapeHtml(attachment.name || '')}">`;
  return `<div class="reply-template-video"><span>▶</span><strong>${escapeHtml(attachment.name || (lang === 'zh' ? '短视频' : 'Video'))}</strong></div>`;
}

function openReplyTemplateEditor(type = 'text', id = '', returnToPicker = false) {
  type = ['text', 'image', 'video'].includes(type) ? type : 'text';
  const item = (state.replyTemplates || []).find(row => row.id === id);
  const category = normalizeReplyTemplateCategory(item?.category || (replyTemplateCategoryFilter === 'all' ? 'auto-window-film' : replyTemplateCategoryFilter));
  replyTemplatePendingAttachment = item?.attachment ? { ...item.attachment } : null;
  openModal(item ? (lang === 'zh' ? '编辑云端回复素材' : 'Edit cloud reply') : (lang === 'zh' ? '新增云端回复素材' : 'New cloud reply'), `
    <div class="reply-template-editor" data-return-picker="${returnToPicker ? '1' : '0'}">
      <label><span>${lang === 'zh' ? '素材类型' : 'Type'}</span><select id="replyTemplateType" ${item || (returnToPicker && replyTemplatePickerContext === 'nurture') ? 'disabled' : ''} onchange="openReplyTemplateEditor(this.value,'',${returnToPicker})">
        ${['text','image','video'].map(value => `<option value="${value}" ${value === type ? 'selected' : ''}>${replyTypeLabel(value)}</option>`).join('')}
      </select></label>
      <label><span>${lang === 'zh' ? '业务分类' : 'Business category'}</span><select id="replyTemplateCategory">
        ${replyTemplateCategoryOptions(category)}
      </select></label>
      <label><span>${lang === 'zh' ? '标题（方便查找）' : 'Title'}</span><input id="replyTemplateTitle" value="${escapeHtml(item?.title || '')}" placeholder="${lang === 'zh' ? '例如：询问车型、到店地址、窗膜效果图' : 'Example: Ask vehicle, shop address'}"></label>
      ${type === 'text' ? `<label class="reply-template-content"><span>${lang === 'zh' ? '回复文字' : 'Reply text'}</span><textarea id="replyTemplateContent" placeholder="${lang === 'zh' ? '输入以后可以一键选用的完整回复内容…' : 'Enter reusable reply text…'}">${escapeHtml(item?.content || '')}</textarea></label>` : `
        <label class="reply-template-content"><span>${lang === 'zh' ? '附带说明文字（可不填）' : 'Optional caption'}</span><textarea id="replyTemplateContent" placeholder="${lang === 'zh' ? '可选：选择素材时同时带入的说明' : 'Optional caption'}">${escapeHtml(item?.content || '')}</textarea></label>
        <div class="reply-template-upload">
          <button class="btn primary" type="button" onclick="document.getElementById('replyTemplateFile').click()">${type === 'image' ? '🖼 ' + (lang === 'zh' ? '上传图片' : 'Upload image') : '▶ ' + (lang === 'zh' ? '上传短视频' : 'Upload video')}</button>
          <input class="hidden" id="replyTemplateFile" type="file" accept="${type === 'image' ? 'image/*' : 'video/*'}" onchange="uploadReplyTemplateMedia(this.files[0]);this.value=''">
          <div id="replyTemplateUploadStatus" class="reply-template-preview">${replyTemplatePreviewHtml(type, replyTemplatePendingAttachment)}</div>
        </div>`}
    </div>`, () => saveReplyTemplate(id, type, returnToPicker));
  document.getElementById('modal').classList.add('reply-library-open');
}

async function uploadReplyTemplateMedia(file) {
  if (!file) return;
  if (String(file.type || '').startsWith('image/') && file.size > MAX_CLOUD_IMAGE_BYTES) return alert(lang === 'zh' ? '原图不能超过20MB。' : 'Images must be 20MB or smaller.');
  file = await optimizeProspectImage(file);
  const isVideo = String(file.type || '').startsWith('video/');
  const maxBytes = isVideo ? MAX_CLOUD_VIDEO_BYTES : MAX_CLOUD_IMAGE_BYTES;
  if (file.size > maxBytes) return alert(isVideo ? (lang === 'zh' ? '视频不能超过200MB，且最长5分钟。' : 'Videos must be 200MB or smaller and no longer than 5 minutes.') : (lang === 'zh' ? '素材不能超过20MB。' : 'Files must be 20MB or smaller.'));
  const status = document.getElementById('replyTemplateUploadStatus');
  if (status) status.textContent = isVideo ? (lang === 'zh' ? '正在上传高清原视频…' : 'Uploading original-quality video…') : (lang === 'zh' ? '正在上传高清图片…' : 'Uploading high-quality image…');
  try {
    const uploaded = await uploadCloudMedia('/api/customer-media/upload', file);
    replyTemplatePendingAttachment = { name: uploaded.name, type: uploaded.type, size: uploaded.size, url: uploaded.url, kind: uploaded.type?.startsWith('image/') ? 'image' : 'video' };
    if (status) status.innerHTML = replyTemplatePreviewHtml(replyTemplatePendingAttachment.kind, replyTemplatePendingAttachment);
  } catch (err) {
    replyTemplatePendingAttachment = null;
    if (status) status.textContent = lang === 'zh' ? '上传失败' : 'Upload failed';
    alert(err.message);
  }
}

async function saveReplyTemplate(id, type, returnToPicker = false) {
  const title = String(document.getElementById('replyTemplateTitle')?.value || '').trim();
  const category = normalizeReplyTemplateCategory(document.getElementById('replyTemplateCategory')?.value || '');
  const content = String(document.getElementById('replyTemplateContent')?.value || '').trim();
  if (type === 'text' && !content) return alert(lang === 'zh' ? '请填写回复文字。' : 'Enter reply text.');
  if (type !== 'text' && !replyTemplatePendingAttachment?.url) return alert(lang === 'zh' ? '请先上传素材文件。' : 'Upload a file first.');
  try {
    state = await api(`/api/replyTemplates${id ? `/${encodeURIComponent(id)}` : ''}`, {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify({ type, category, title, content, attachment: type === 'text' ? null : replyTemplatePendingAttachment })
    });
    broadcastDataChange();
    replyTemplatePendingAttachment = null;
    replyTemplateCategoryFilter = category;
    if (returnToPicker) {
      if (replyTemplatePickerContext === 'nurture') openCustomerNurtureImagePicker('image', category);
      else openReplyReferenceLibrary(type);
    }
    else { closeModal(); replyTemplateLibraryType = type; render(); }
  } catch (err) { alert(err.message); }
}

async function deleteReplyTemplate(id, type, returnToPicker = false) {
  if (!confirm(lang === 'zh' ? '确定删除这个云端回复素材吗？' : 'Delete this cloud reply item?')) return;
  try {
    state = await api(`/api/replyTemplates/${encodeURIComponent(id)}`, { method: 'DELETE' });
    broadcastDataChange();
    if (returnToPicker) {
      if (replyTemplatePickerContext === 'nurture') {
        if (customerNurtureDraft.replyTemplateId === id) customerNurtureDraft.replyTemplateId = '';
        openCustomerNurtureImagePicker('image', replyTemplateCategoryFilter);
      } else openReplyReferenceLibrary(type);
    }
    else { closeModal(); replyTemplateLibraryType = type; render(); }
  } catch (err) { alert(err.message); }
}

async function saveProspectWorkspaceDetails() {
  const { collection, item } = activeCustomerWorkspaceItem();
  if (!item || !hasPerm('prospectsEdit')) return;
  const value = id => String(document.getElementById(id)?.value || '').trim();
  const button = document.getElementById('workspaceSaveDetailsButton');
  const ownerNameInput = value('workspaceOwnerName');
  const rep = activeCustomerServiceReps().find(row => String(row.name || '').trim().toLowerCase() === ownerNameInput.toLowerCase());
  const ownerId = rep?.id || '';
  const updated = {
    ...item,
    date: value('workspaceDate'), source: value('workspaceSource'), customer: value('workspaceCustomer'),
    phone: value('workspacePhone'), city: value('workspaceCity'), branchId: value('workspaceBranchId'), vehicle: value('workspaceVehicle'), need: value('workspaceNeed'),
    service: value('workspaceService'), appointmentDate: value('workspaceAppointmentDate'),
    appointmentTime: value('workspaceAppointmentTime'), ownerId, ownerName: rep?.name || ownerNameInput,
    intentLevel: value('workspaceIntentLevel'), status: value('workspaceStatus'),
    callNote: value('workspaceCallNote'), followUpDate: value('workspaceFollowUpDate'),
    followUpTime: value('workspaceFollowUpTime'), followUpReason: value('workspaceFollowUpReason'),
    branchConflict: false, suggestedBranchId: ''
  };
  if (!updated.customer && !updated.phone) return alert(lang === 'zh' ? '客户姓名或电话至少填写一个。' : 'Please enter at least a customer name or phone.');
  if (button) { button.disabled = true; button.textContent = lang === 'zh' ? '保存中…' : 'Saving…'; }
  try {
    state = await api(`/api/${collection}/${item.id}`, { method: 'PUT', body: JSON.stringify(updated) });
    prospectWorkspaceDrafts.delete(activeProspectWorkspaceId);
    broadcastDataChange();
    const savedConversation = collection === 'customerConversations'
      ? (state.customerConversations || []).find(row => row.id === item.id)
      : null;
    if (savedConversation?.promotedProspectId) {
      closeProspectWorkspace();
      setPage('prospects');
      return;
    }
    render();
  } catch (err) {
    alert(err.message);
    if (button) { button.disabled = false; button.textContent = lang === 'zh' ? '保存客户资料' : 'Save customer details'; }
  }
}

function updateProspectReplyChannel() {
  if (!document.getElementById('prospectReplyChannel')) return;
  const { item } = activeCustomerWorkspaceItem();
  const requiredChannel = requiredProspectReplyChannel(item);
  const select = document.getElementById('prospectReplyChannel');
  const channel = select?.value || requiredChannel || 'sms';
  rememberProspectReplyChannel(channel);
  const button = document.getElementById('prospectSendSmsButton');
  const status = document.getElementById('prospectChannelStatus');
  const attachmentButtons = document.querySelectorAll('.prospect-attachment-tools .prospect-media-button');
  if (button) button.textContent = channel === 'yelp'
    ? (lang === 'zh' ? '通过 Yelp 发送' : 'Send via Yelp')
    : channel === 'meta'
      ? (lang === 'zh' ? '通过 Meta 发送' : 'Send via Meta')
    : (lang === 'zh' ? '发送短信' : 'Send SMS');
  if (status) status.textContent = channel === 'meta'
    ? (lang === 'zh' ? '这条回复会通过 Meta / Facebook 私信发送给客户' : 'This reply will be sent through Meta / Facebook messages')
    : requiredChannel
    ? (channel === requiredChannel
      ? (channel === 'yelp'
        ? (lang === 'zh' ? '客户最后从 Yelp 联系；Yelp 官方只接收文字，回复图片会自动转换成可点击的云端图片链接' : 'Yelp accepts text only; reply images are sent as secure clickable cloud links.')
        : channel === 'meta'
          ? (lang === 'zh' ? '客户最后从 Meta 私信联系；当前通过 Meta 回复' : 'The customer last contacted you through Meta messages')
          : (lang === 'zh' ? '客户最后从短信联系，当前通过短信回复 · 发送号码：+1 725-241-2586' : 'The customer last contacted you by SMS · Sender: +1 725-241-2586'))
      : (lang === 'zh' ? '已手动切换到手机短信 · 发送号码：+1 725-241-2586' : 'Manually switched to SMS · Sender: +1 725-241-2586'))
    : (channel === 'yelp'
      ? (lang === 'zh' ? '这条回复会通过 Zapier 发回 Yelp；图片会转换成可点击的云端链接' : 'This reply goes to Yelp through Zapier; images are sent as clickable cloud links.')
      : (lang === 'zh' ? '通过 Twilio 发送和接收短信 · 发送号码：+1 725-241-2586' : 'Send and receive SMS through Twilio · Sender: +1 725-241-2586'));
  attachmentButtons.forEach(control => { control.disabled = false; });
  if (button && !prospectPendingAttachment && (wrapReplyQueues.get(wrapReplyKey()) || []).length) button.textContent += ' · 发送下一张';
  const aiMediaCount = channel === 'sms' && !prospectPendingAttachment ? customerAiSelectedMedia(item).length : 0;
  if (button && aiMediaCount) button.textContent += lang === 'zh' ? ` · ${aiMediaCount} 张图片` : ` · ${aiMediaCount} images`;
  updateCustomerReplyLanguageGuard();
}

async function sendProspectMessageCore() {
  const { collection, item } = activeCustomerWorkspaceItem();
  const input = document.getElementById('prospectReplyInput');
  const button = document.getElementById('prospectSendSmsButton');
  const channel = document.getElementById('prospectReplyChannel')?.value || 'sms';
  const text = String(input?.value || '').trim();
  if (document.getElementById('externalEnglishReply')) return;
  if (customerReplyContainsChinese(text)) {
    updateCustomerReplyLanguageGuard();
    input?.focus();
    return alert(lang === 'zh'
      ? '检测到中文，系统已阻止发送。请先点击“中英AI翻译”，确认输入框里只剩英文后再发送。'
      : 'Chinese text detected. Translate the reply to English before sending.');
  }
  const originalAiDraft = customerAiCustomerFacingText(item?.agentReplyDraft?.text);
  const editedAiDraftExperience = originalAiDraft && text && originalAiDraft !== text && text.length >= 12 ? {
    wrongReply: originalAiDraft,
    correctGuidance: text,
    scope: 'customer',
    customerId: item.id,
    customerName: item.customer || '',
    branchId: item.branchId || '',
    city: item.city || '',
    vehicle: item.vehicle || '',
    product: item.need || item.service || '',
    customerContext: customerAiTeachingContext(item),
    replyReason: lang === 'zh' ? '员工在发送前修改了 AI 草稿；应学习员工最终确认并发送的表达。' : 'The employee corrected the AI draft before sending; learn from the final approved wording.',
    conversationScenario: customerAiTeachingScenario(item),
    sourceMessageAt: (item.conversationMessages || []).at(-1)?.timestamp || '',
    sourceType: 'edited_ai_draft'
  } : null;
  const selectedAiMedia = channel === 'sms' && !prospectPendingAttachment
    ? customerAiSelectedMedia(item)
    : [];
  const wasManualAttachment = Boolean(prospectPendingAttachment);
  const localAttachments = prospectPendingAttachment
    ? [{ ...prospectPendingAttachment }]
    : selectedAiMedia.map(media => ({ ...media.attachment }));
  if (!item || (!text && !localAttachments.length)) return;
  if (channel === 'meta' && prospectPendingAttachment && !String(prospectPendingAttachment.type || '').startsWith('image/')) return alert('Meta 此处只支持图片附件，视频和文件请使用短信。');
  const workspaceKey = activeProspectWorkspaceId;
  const clientRequestId = `customer-send-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const localChannel = channel === 'yelp' ? 'yelp' : channel === 'meta' ? 'meta' : 'sms';
  const localAttachment = localAttachments[0] || null;
  if (button) {
    button.disabled = true;
    button.textContent = lang === 'zh' ? '发送中…' : 'Sending…';
  }
  if (input) input.value = '';
  prospectPendingAttachment = null;
  prospectReplyRevision += 1;
  const optimisticMessages = localAttachments.length
    ? localAttachments.map((attachment, index) => ({
      id: `${clientRequestId}-${index}`,
      speaker: 'shop',
      speakerName: user?.name || user?.email || '',
      direction: 'outbound',
      channel: localChannel,
      text: index === 0 ? (text || (lang === 'zh' ? '正在发送附件...' : 'Sending attachment...')) : (lang === 'zh' ? `正在发送第 ${index + 1} 张图片...` : `Sending image ${index + 1}...`),
      attachment,
      timestamp: new Date(Date.now() + index).toISOString(),
      status: lang === 'zh' ? '发送中' : 'sending'
    }))
    : [{
      id: clientRequestId,
      speaker: 'shop',
      speakerName: user?.name || user?.email || '',
      direction: 'outbound',
      channel: localChannel,
      text,
      attachment: null,
      timestamp: new Date().toISOString(),
      status: lang === 'zh' ? '发送中' : 'sending'
    }];
  prospectPendingLocalMessages.set(workspaceKey, [
    ...(prospectPendingLocalMessages.get(workspaceKey) || []),
    ...optimisticMessages
  ]);
  renderProspectWorkspace();
  try {
    const result = await api(channel === 'yelp' ? '/api/yelp/send' : channel === 'meta' ? '/api/meta/send' : '/api/twilio/send', {
      method: 'POST',
      body: JSON.stringify({
        collection,
        id: item.id,
        text,
        attachment: localAttachments.length === 1 ? localAttachment : null,
        attachments: channel === 'sms' && localAttachments.length > 1 ? localAttachments : undefined,
        clientRequestId
      })
    });
    prospectPendingLocalMessages.delete(workspaceKey);
    state = result.data;
    lastDataRevision = String(result.revision || lastDataRevision || '');
    broadcastDataChange();
    const mediaSelectionKey = customerAiMediaSelectionKey(item);
    if (selectedAiMedia.length) {
      if (result.complete === false) {
        const failedIndexes = new Set((result.deliveries || []).filter(delivery => !delivery.ok).map(delivery => Number(delivery.index)));
        customerAiMediaSelections.set(mediaSelectionKey, new Set(selectedAiMedia
          .filter((media, index) => failedIndexes.has(index))
          .map(customerAiMediaIdentity)));
      } else customerAiMediaSelections.delete(mediaSelectionKey);
    }
    if (result.fallbackMessage) alert(result.fallbackMessage);
    if (result.complete === false) alert(lang === 'zh'
      ? `有 ${Number(result.failedCount || 0)} 张图片未发送成功，已保留勾选，可直接重试。`
      : `${Number(result.failedCount || 0)} image(s) failed and remain selected for retry.`);
    if (editedAiDraftExperience) {
      api('/api/customer-ai/experiences', { method:'POST', body:JSON.stringify(editedAiDraftExperience) }).catch(() => {});
    }
    preserveProspectWorkspaceRender = false;
    render();
    return result.complete !== false;
  } catch (err) {
    const metaReplyWindowExpired = channel === 'meta'
      && /(\(#?10\)|outside (?:the )?messaging window|消息发送时间窗|24[- ]?hour)/i.test(String(err.message || ''));
    const canRetryBySms = metaReplyWindowExpired && customerPhoneMatchKey(item.phone).length === 10;
    if (canRetryBySms) rememberProspectReplyChannel('sms');
    alert(metaReplyWindowExpired
      ? (canRetryBySms
        ? (lang === 'zh' ? 'Meta 已超过允许回复时间，平台拒绝了这条消息。系统已保留内容并切换到手机短信，请确认后点击“发送短信”。' : 'Meta rejected this message because the reply window expired. Your content was kept and the channel was switched to SMS for review.')
        : (lang === 'zh' ? 'Meta 已超过允许回复时间，平台拒绝了这条消息；该客户没有可用手机号，暂时无法改用短信。' : 'Meta rejected this message because the reply window expired, and this customer has no usable phone number for SMS.'))
      : err.message);
    prospectPendingLocalMessages.delete(workspaceKey);
    if (activeProspectWorkspaceId !== workspaceKey) return false;
    prospectPendingAttachment = wasManualAttachment ? localAttachment : null;
    renderProspectWorkspace();
    const nextInput = document.getElementById('prospectReplyInput');
    if (nextInput) nextInput.value = text;
    const retryButton = document.getElementById('prospectSendSmsButton');
    if (retryButton) {
      retryButton.disabled = false;
      retryButton.textContent = channel === 'yelp'
        ? (lang === 'zh' ? '通过 Yelp 发送' : 'Send via Yelp')
        : channel === 'meta'
          ? (lang === 'zh' ? '通过 Meta 发送' : 'Send via Meta')
        : (lang === 'zh' ? '发送短信' : 'Send SMS');
    }
  }
}

async function sendProspectSms() {
  return sendProspectMessage();
}

function leadTable() {
  const rows = sortByDateDesc(branchScopedRows(state.leads || []));
  return `<div class="table-wrap"><table><thead><tr><th>${t('date')}</th><th>${t('source')}</th><th>${t('leadType')}</th><th>${t('customer')}</th><th>${t('service')}</th><th>${t('customerService')}</th><th>${t('leadStatus')}</th><th>${t('quote')}</th>${canSeeCommission() ? `<th>${t('soldAmount')}</th>` : ''}<th>${t('note')}</th><th></th></tr></thead><tbody>
  ${rows.map(lead => {
    const rep = (state.customerServiceReps || []).find(x => x.id === lead.repId);
    return `<tr><td>${escapeHtml(lead.date || '')}</td><td>${escapeHtml(lead.source || '')}</td><td>${leadTypeName(lead.leadType)}</td><td>${escapeHtml(lead.customer || '')}<br><span class="note">${escapeHtml(lead.phone || '')}</span></td><td>${serviceNames[lead.service] || escapeHtml(lead.service || '')}</td><td>${rep ? escapeHtml(rep.name) : t('unassigned')}</td><td>${leadStatusPill(lead.status)}</td><td>${currency.format(Number(lead.quote || 0))}</td>${canSeeCommission() ? `<td>${currency.format(Number(lead.soldAmount || 0))}</td>` : ''}<td>${escapeHtml(lead.note || '')}</td>${actionCell('Lead','leads',lead.id)}</tr>`;
  }).join('')}
  ${rows.length ? '' : `<tr><td colspan="${canSeeCommission() ? 11 : 10}" class="note">${lang === 'zh' ? '还没有客资记录。' : 'No leads yet.'}</td></tr>`}
  </tbody></table></div>`;
}

function userTable() {
  const avatarLabel = lang === 'zh' ? '头像' : 'Photo';
  const inBranch = employee => employee.role === 'owner' || ownerBranchFilter === 'all' || (ownerBranchFilter === ''
    ? !employee.defaultBranchId && !(employee.branchIds || []).length
    : employee.defaultBranchId === ownerBranchFilter || (employee.branchIds || []).includes(ownerBranchFilter));
  const scopedUsers = (state.users || []).filter(inBranch);
  const inactiveCount = scopedUsers.filter(u => u.role !== 'owner' && u.active === false).length;
  const rows = scopedUsers.filter(u => showInactiveUsers || u.active !== false);
  return `<div class="employee-list-tools"><span>${lang === 'zh' ? '删除员工会立即停用登录，但历史订单、打卡和聊天记录仍会保留。' : 'Removing an employee disables login while preserving order, clock, and message history.'}</span>${inactiveCount ? `<button class="btn" type="button" onclick="showInactiveUsers=!showInactiveUsers;render()">${showInactiveUsers ? (lang === 'zh' ? '隐藏已删除员工' : 'Hide removed employees') : (lang === 'zh' ? `查看已删除员工（${inactiveCount}）` : `Show removed employees (${inactiveCount})`)}</button>` : ''}</div><div class="table-wrap"><table><thead><tr><th>${avatarLabel}</th><th>${t('name')}</th><th>${t('email')}</th><th>${t('role')}</th><th>${t('active')}</th><th></th></tr></thead><tbody>
  ${rows.map(u => `<tr class="${u.active === false ? 'employee-inactive-row' : ''}"><td class="employee-avatar-cell">${userAvatarHtml(u)}</td><td>${escapeHtml(u.name)}</td><td>${escapeHtml(u.email)}</td><td>${roleNames[u.role] || u.role}</td><td>${u.active ? `<span class="pill good">${t('enabled')}</span>` : `<span class="pill bad">${lang === 'zh' ? '已删除/停用' : 'Removed / disabled'}</span>`}</td>${userActionCell(u)}</tr>`).join('')}
  </tbody></table></div>`;
}

function laborReport(jobsSource = (state.jobs || []).filter(job => !job.deletedAt), range = null) {
  const rows = state.installers.map(i => installerPaySummary(i, jobsSource, range));
  const grand = rows.reduce((sum, row) => ({
    count: sum.count + row.count,
    points: sum.points + Number(row.points || 0),
    base: sum.base + Number(row.base || 0),
    overagePay: sum.overagePay + Number(row.overagePay || 0),
    total: sum.total + row.total
  }), { count: 0, points: 0, base: 0, overagePay: 0, total: 0 });
  return `<div class="table-wrap"><table><thead><tr><th>${t('tech')}</th><th>${lang === 'zh' ? '订单数' : 'Jobs'}</th><th>${lang === 'zh' ? '任务积分' : 'Points'}</th><th>${t('basePay')}</th><th>${lang === 'zh' ? '超产提成' : 'Bonus'}</th><th>${t('labor')}</th></tr></thead><tbody>${rows.map(r => `<tr><td>${escapeHtml(r.name)}</td><td>${r.count}</td><td>${r.points === null ? '-' : Number(r.points || 0).toFixed(1).replace(/\\.0$/, '')}</td><td>${currency.format(Number(r.base || 0))}</td><td>${currency.format(Number(r.overagePay || 0))}</td><td>${currency.format(r.total)}</td></tr>`).join('')}${rows.length ? `<tr class="total-row"><td>${lang === 'zh' ? '总计' : 'Total'}</td><td>${grand.count}</td><td>${grand.points.toFixed(1).replace(/\\.0$/, '')}</td><td>${currency.format(grand.base)}</td><td>${currency.format(grand.overagePay)}</td><td>${currency.format(grand.total)}</td></tr>` : ''}</tbody></table></div>`;
}

function appDateTimeParts(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: APP_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false
  }).formatToParts(date).map(part => [part.type, part.value]));
}

function appDateKey(value) {
  const parts = appDateTimeParts(value);
  return parts ? `${parts.year}-${parts.month}-${parts.day}` : '';
}

function workMinuteOfDay(value) {
  const parts = appDateTimeParts(value);
  return parts ? Number(parts.hour) * 60 + Number(parts.minute) : 0;
}

function workMinuteLabel(minute) {
  const safe = Math.max(0, Math.min(1439, Number(minute || 0)));
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}

function employeeWorkRows() {
  const ignoredIds = new Set(['system', 'twilio-webhook', 'twilio-reconcile', 'twilio-fallback', 'twilio-voice']);
  const employees = (state.users || []).filter(item => item.active !== false && item.role !== 'owner');
  return employees.map(employee => {
    const buckets = new Set();
    (state.employeeActivity || []).forEach(row => {
      if (row.userId === employee.id && appDateKey(row.bucketAt) === workTimeDate) {
        buckets.add(Math.floor(workMinuteOfDay(row.bucketAt) / 5) * 5);
      }
    });
    (state.auditLogs || []).forEach(row => {
      if (ignoredIds.has(row.userId) || row.userId !== employee.id || appDateKey(row.at) !== workTimeDate) return;
      buckets.add(Math.floor(workMinuteOfDay(row.at) / 5) * 5);
    });
    const minutes = [...buckets].sort((a, b) => a - b);
    const periods = [];
    minutes.forEach(minute => {
      const last = periods[periods.length - 1];
      if (last && minute <= last.end) last.end = Math.max(last.end, minute + 5);
      else periods.push({ start: minute, end: minute + 5 });
    });
    const activeMinutes = minutes.length * 5;
    return {
      employee,
      minutes,
      periods,
      activeMinutes,
      first: periods[0]?.start,
      last: periods[periods.length - 1]?.end,
      coverage: Math.min(100, activeMinutes / 480 * 100)
    };
  }).sort((a, b) => b.activeMinutes - a.activeMinutes || a.employee.name.localeCompare(b.employee.name));
}

function employeeTimeline(row) {
  const blocks = row.periods.map(period => `<i style="left:${(period.start / 1440 * 100).toFixed(3)}%;width:${Math.max(.4, (period.end - period.start) / 1440 * 100).toFixed(3)}%" title="${workMinuteLabel(period.start)}–${workMinuteLabel(period.end)}"></i>`).join('');
  return `<div class="work-time-line">${blocks}</div><div class="work-time-axis"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>`;
}

function employeeWorkTimeView() {
  const rows = employeeWorkRows();
  const totalActive = rows.reduce((sum, row) => sum + row.activeMinutes, 0);
  const activeEmployees = rows.filter(row => row.activeMinutes > 0).length;
  return `<div class="panel work-time-panel">
    <div class="panel-head"><div><h3>${lang === 'zh' ? '员工每日工作时间' : 'Daily Employee Work Time'}</h3><p class="note">${lang === 'zh' ? '依据系统操作记录和五分钟活跃信号生成' : 'Generated from system actions and five-minute activity signals'}</p></div></div>
    <div class="work-time-controls">
      <label>${lang === 'zh' ? '工作日期' : 'Work date'}<input type="date" value="${escapeHtml(workTimeDate)}" onchange="setWorkTimeDate(this.value)"></label>
      <button class="btn" onclick="setWorkTimeDate(today())">${lang === 'zh' ? '今天' : 'Today'}</button>
      <button class="btn" onclick="window.print()">${lang === 'zh' ? '打印日报' : 'Print report'}</button>
      <span class="note">${lang === 'zh' ? `${activeEmployees} 人有活动 · 合计 ${(totalActive / 60).toFixed(1)} 小时` : `${activeEmployees} active · ${(totalActive / 60).toFixed(1)} total hours`}</span>
    </div>
    <div class="table-wrap"><table class="work-time-table"><thead><tr>
      <th>${lang === 'zh' ? '员工' : 'Employee'}</th><th>${lang === 'zh' ? '首次活动' : 'First'}</th><th>${lang === 'zh' ? '最后活动' : 'Last'}</th><th>${lang === 'zh' ? '系统活跃时段' : 'Active periods'}</th><th>${lang === 'zh' ? '活跃时间' : 'Active time'}</th><th>${lang === 'zh' ? '八小时覆盖率' : '8-hour coverage'}</th><th>${lang === 'zh' ? '全天工作曲线' : 'Daily timeline'}</th>
    </tr></thead><tbody>${rows.map(row => `<tr>
      <td><strong>${escapeHtml(row.employee.name)}</strong><br><span class="note">${escapeHtml(roleNames[row.employee.role] || row.employee.role)}</span></td>
      <td>${row.first === undefined ? '—' : workMinuteLabel(row.first)}</td><td>${row.last === undefined ? '—' : workMinuteLabel(row.last)}</td>
      <td>${row.periods.length ? row.periods.map(period => `<span class="work-period">${workMinuteLabel(period.start)}–${workMinuteLabel(period.end)}</span>`).join('') : `<span class="note">${lang === 'zh' ? '无系统活动' : 'No system activity'}</span>`}</td>
      <td><strong>${(row.activeMinutes / 60).toFixed(1)}h</strong><br><span class="note">${row.activeMinutes} min</span></td>
      <td><div class="work-coverage"><i style="width:${row.coverage.toFixed(1)}%"></i></div><strong>${row.coverage.toFixed(0)}%</strong></td>
      <td>${employeeTimeline(row)}</td>
    </tr>`).join('')}</tbody></table></div>
    <p class="note work-time-disclaimer">${lang === 'zh' ? '说明：此表反映员工在本系统中的可验证活跃时间，不等同于完整考勤。接电话、接待客户、施工或其他线下工作可能不会显示；请结合排班和实际工作判断。' : 'This report reflects verifiable activity in this system, not complete attendance. Calls, customer reception, installation, and other offline work may not appear.'}</p>
  </div>`;
}

function setWorkTimeDate(value) {
  workTimeDate = value || today();
  render();
}

function auditControls() {
  return `<div class="search-row">
    <label style="margin:0">${lang === 'zh' ? '查询日期' : 'Date'}<input type="date" value="${escapeHtml(auditDate || '')}" onchange="setAuditDate(this.value)" /></label>
    <button class="btn" onclick="setAuditDate(today())">${lang === 'zh' ? '今天' : 'Today'}</button>
    <button class="btn" onclick="setAuditDate('')">${lang === 'zh' ? '全部' : 'All'}</button>
  </div>`;
}

function setAuditDate(value) {
  auditDate = value || '';
  render();
}

function auditTable() {
  const rows = [...(state.auditLogs || [])]
    .filter(row => !auditDate || String(row.at || '').slice(0, 10) === auditDate)
    .sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
  return `<div class="table-wrap"><table><thead><tr><th>${lang === 'zh' ? '时间' : 'Time'}</th><th>${lang === 'zh' ? '人员' : 'User'}</th><th>${lang === 'zh' ? '动作' : 'Action'}</th><th>${lang === 'zh' ? '表格' : 'Table'}</th><th>${lang === 'zh' ? '数据' : 'Record'}</th><th>${lang === 'zh' ? '改动内容' : 'Changes'}</th></tr></thead><tbody>
  ${rows.map(a => `<tr><td>${a.at ? new Date(a.at).toLocaleString() : ''}</td><td>${escapeHtml(a.userName || '')}</td><td>${escapeHtml(auditActionName(a.action))}</td><td>${escapeHtml(collectionName(a.collection))}</td><td>${escapeHtml(a.recordLabel || a.recordId || '')}</td><td>${auditChangeText(a)}</td></tr>`).join('')}
  ${rows.length ? '' : `<tr><td colspan="6" class="note">${lang === 'zh' ? '没有找到操作记录。' : 'No activity records found.'}</td></tr>`}
  </tbody></table></div>`;
}

function auditActionName(action) {
  const text = String(action || '');
  if (text.startsWith('create-')) return lang === 'zh' ? '新增' : 'Create';
  if (text.startsWith('update-')) return lang === 'zh' ? '修改' : 'Update';
  if (text.startsWith('delete-')) return lang === 'zh' ? '删除' : 'Delete';
  return text;
}

function auditChangeText(row) {
  if (Array.isArray(row.changedFields) && row.changedFields.length) {
    return row.changedFields.map(change => `<div><strong>${escapeHtml(fieldName(change.field))}</strong>: ${escapeHtml(formatAuditValue(change.before))} → ${escapeHtml(formatAuditValue(change.after))}</div>`).join('');
  }
  if (row.snapshot) return `<span class="note">${lang === 'zh' ? '删除前已记录完整数据快照' : 'Deleted record snapshot saved'}</span>`;
  return escapeHtml(row.detail || '');
}

function formatAuditValue(value) {
  if (value === undefined || value === null || value === '') return lang === 'zh' ? '空' : 'blank';
  return String(value);
}

function collectionName(collection) {
  const names = {
    jobs: t('jobs'),
    installers: t('installers'),
    products: t('inventory'),
    movements: lang === 'zh' ? '库存单据' : 'Inventory Documents',
    workshopMovements: t('workshopLedger'),
    priceRules: t('pricing'),
    salesOrders: t('orders'),
    shipments: t('shipments'),
    schedules: t('schedules'),
    prospects: t('prospects'),
    leads: t('leads'),
    customerServiceReps: lang === 'zh' ? '客服提成规则' : 'Commission Rules',
    expenses: t('expenses'),
    reimbursements: t('reimbursements'),
    users: t('users')
  };
  return names[collection] || collection || '';
}

function fieldName(field) {
  const names = {
    date: t('date'),
    scheduleDate: t('scheduleDate'),
    customer: t('customer'),
    phone: lang === 'zh' ? '电话' : 'Phone',
    source: t('source'),
    vehicle: t('vehicle'),
    salesRep: t('salesRep'),
    preparedBy: t('formFilledBy'),
    status: t('status'),
    price: t('quote'),
    materialCost: t('materialCost'),
    deposit: lang === 'zh' ? '订金' : 'Deposit',
    notes: t('note'),
    name: t('name'),
    email: t('email'),
    sku: t('sku'),
    type: t('type'),
    qty: t('qty'),
    operator: t('operator'),
    jobCustomer: t('workshopUsage'),
    amount: t('amount'),
    cost: t('cost')
  };
  return names[field] || field;
}

function actionCell(prefix, collection, id) {
  const editPerm = collectionPermission(collection, 'edit');
  const deletePerm = collectionPermission(collection, 'delete');
  const edit = editPerm && hasPerm(editPerm) ? `<button class="icon-btn" title="${t('edit')}" onclick="event.stopPropagation(); open${prefix}('${id}')">✎</button>` : '';
  const canDelete = deletePerm && hasPerm(deletePerm) && (collection !== 'salesOrders' || user?.role === 'owner');
  const del = canDelete ? `<button class="icon-btn" title="${t('delete')}" onclick="event.stopPropagation(); removeItem('${collection}','${id}')">×</button>` : '';
  return `<td><div class="mini-actions">${edit}${del}</div></td>`;
}

function userActionCell(row) {
  if (row.role === 'owner') {
    return `<td><span class="pill info">${lang === 'zh' ? '老板受保护' : 'Owner protected'}</span></td>`;
  }
  const edit = `<button class="icon-btn" title="${t('edit')}" onclick="event.stopPropagation();openUser('${row.id}')">✎</button>`;
  const remove = row.active === false ? '' : `<button class="employee-remove-button" type="button" onclick="event.stopPropagation();removeEmployee('${row.id}')">${lang === 'zh' ? '删除员工' : 'Remove'}</button>`;
  return `<td><div class="mini-actions">${edit}${remove}</div></td>`;
}

async function removeEmployee(id) {
  const name = state.users.find(row => row.id === id)?.name || '';
  const message = lang === 'zh'
    ? `确定删除员工“${name}”吗？\n\n该员工将立即无法登录，并从在职员工列表隐藏；历史订单、打卡、留言和操作记录会继续保留。`
    : `Remove employee “${name}”?\n\nLogin will be disabled and the employee hidden from the active list. Historical records will be preserved.`;
  if (!confirm(message)) return;
  try {
    state = await api(`/api/users/${encodeURIComponent(id)}`, { method: 'DELETE' });
    broadcastDataChange();
    render();
  } catch (err) {
    alert(err.message);
  }
}

function collectionPermission(collection, action) {
  const map = {
    jobs: { edit: 'jobsEdit', delete: 'jobsDelete' },
    installers: { edit: 'installerEdit', delete: 'installerEdit' },
    products: { edit: 'inventoryEdit', delete: 'inventoryEdit' },
    priceRules: { edit: 'pricingEdit', delete: 'pricingEdit' },
    salesOrders: { edit: 'ordersEdit', delete: 'ordersEdit' },
    shipments: { edit: 'shipmentsEdit', delete: 'shipmentsEdit' },
    schedules: { edit: 'schedulesEdit', delete: 'schedulesEdit' },
    prospects: { edit: 'prospectsEdit', delete: 'prospectsEdit' },
    leads: { edit: 'leadsEdit', delete: 'leadsEdit' },
    customerServiceReps: { edit: 'commissionEdit', delete: 'commissionEdit' },
    expenses: { edit: 'expensesEdit', delete: 'expensesEdit' },
    reimbursements: { edit: 'reimbursementsCreate', delete: 'reimbursementsCreate' },
    users: { edit: 'usersManage', delete: 'usersManage' }
  };
  return map[collection]?.[action];
}

function openQuickAdd() {
  if (current === 'recruiting' && hasPerm('recruitingEdit')) return window.Recruiting?.openCandidate();
  if ((current === 'jobs' || current === 'dashboard') && hasPerm('jobsCreate')) return openJob();
  if (current === 'installers' && hasPerm('installerEdit')) return openInstaller();
  if (current === 'pricing' && hasPerm('pricingEdit')) return openPriceRule();
  if (current === 'inventory' && hasPerm('inventoryEdit')) return openProduct();
  if (current === 'workshopInventory' && hasPerm('inventoryEdit')) return openWorkshopMovement('transfer');
  if (current === 'customerCenter' && hasPerm('prospectsEdit')) return openProspect(null, 'customerConversations');
  if (current === 'prospects' && hasPerm('prospectsEdit')) return openProspect();
  if (current === 'leads' && hasPerm('leadsEdit')) return openLead();
  if (current === 'orders' && hasPerm('ordersEdit')) return openSalesOrder();
  if (current === 'shipments' && hasPerm('shipmentsEdit')) return openShipment();
  if (current === 'schedules' && hasPerm('schedulesEdit')) return openSchedule();
  if (current === 'expenses' && hasPerm('expensesEdit')) return openExpense();
  if (current === 'reimbursements' && hasPerm('reimbursementsCreate')) return openReimbursement();
  if (current === 'users' && hasPerm('usersManage')) return openUser();
  alert(lang === 'zh' ? '你没有新增权限。' : 'You do not have create permission.');
}

function openJob(id, preset = {}) {
  const item = state.jobs.find(x => x.id === id) || { date: today(), branchId: defaultBranchId(), scheduleDate: '', customer: '', phone: '', source: 'Walk-in', leadRepId: '', receptionRepId: '', vehicle: '', vin: '', salesRep: '', service: 'tint', vehicleClass: '小型轿车', package: '基本款', installerId: '', status: '排期', price: 0, materialCost: 0, deposit: 0, paidAmount: 0, paymentStatus: 'unpaid', paymentMethod: '', notes: '', ...preset };
  const selectedServices = jobServices(item);
  const selectedInstallers = jobInstallerIds(item);
  const fields = [
    ['date',t('date'),'date',item.date], ['branchId',lang === 'zh' ? '所属分店' : 'Branch','select',item.branchId || '',branchOptions()], ['scheduleDate',t('scheduleDate'),'date',item.scheduleDate || ''], ['customer',lang === 'zh' ? '客户姓名' : 'Customer Name','text',item.customer], ['phone',lang === 'zh' ? '电话' : 'Phone','text',item.phone],
    ['source',t('source'),'select',item.source || 'Walk-in', leadSourceOptions()],
    ['leadRepId',t('leadGroupRep'),'select',item.leadRepId || '', customerServiceOptions()],
    ['receptionRepId',t('receptionRep'),'select',item.receptionRepId || '', customerServiceOptions()],
    ['vehicle',lang === 'zh' ? '车型 年份品牌型号' : 'Vehicle Year / Make / Model','text',item.vehicle], ['salesRep',t('salesRep'),'text',item.salesRep || ''], ['vin','VIN / Plate','text',item.vin], ['services',t('service'),'multi',selectedServices, serviceOptions()],
    ['vehicleClass',t('vehicleClass'),'select',item.vehicleClass, vehicleClassOptions()], ['package',t('package'),'text',item.package], ['installerIds',lang === 'zh' ? '参与师傅（工费按一台车算一次）' : 'Installers (pay counted once per car)','multi',selectedInstallers, installerMultiOptions()],
    ['preparedBy',t('formFilledBy'),'readonly',item.preparedBy || user?.name || ''],
    ['status',t('status'),'select',item.status, statusOptions()], ['price',`${t('quote')} $`,'number',item.price],
    ...(canSeeFinance() ? [['materialCost',`${t('materialCost')} $`,'number',item.materialCost]] : []),
    ['deposit',lang === 'zh' ? '订金 $' : 'Deposit $','number',item.deposit],
    ['paidAmount',`${t('paid')} $`,'number',jobPaidAmount(item)],
    ['paymentStatus',t('paymentStatus'),'select',jobPaymentStatusValue(item), paymentStatusOptions()],
    ['paymentMethod',t('paymentMethod'),'select',item.paymentMethod || '', paymentMethodOptions()],
    ['notes',t('note'),'textarea',item.notes, null, 'wide']
  ];
  const ids = ['date','branchId','scheduleDate','customer','phone','source','leadRepId','receptionRepId','vehicle','salesRep','vin','services','vehicleClass','package','installerIds','status','price', ...(canSeeFinance() ? ['materialCost'] : []), 'deposit','paidAmount','paymentStatus','paymentMethod','notes'];
  openModal(id ? (lang === 'zh' ? '编辑施工单' : 'Edit Job') : (lang === 'zh' ? '新增施工单' : 'New Job'), formHtml(fields), () => {
    const data = numeric(readForm(ids), ['price', ...(canSeeFinance() ? ['materialCost'] : []), 'deposit','paidAmount']);
    if (!id) {
      const dateError = validateNotPastEntryDate(data.date);
      if (dateError) return alert(dateError);
    }
    data.service = data.services[0] || 'tint';
    data.installerId = data.installerIds[0] || '';
    if (item.sourceProspectId) data.sourceProspectId = item.sourceProspectId;
    return saveRecord('jobs', id, data);
  });
  if (id) {
    const action = document.getElementById('modalHeaderAction');
    if (action) {
      action.hidden = false;
      action.textContent = lang === 'zh' ? '客户确认单 / 打印' : 'Customer confirmation / Print';
      action.onclick = () => openJobConfirmation(id);
    }
    const deleteButton = document.getElementById('modalDelete');
    if (deleteButton && hasPerm('jobsDelete')) {
      deleteButton.hidden = false;
      if (item.deletedAt) {
        deleteButton.className = 'btn';
        deleteButton.textContent = lang === 'zh' ? '恢复施工单' : 'Restore Job';
        deleteButton.onclick = () => restoreDeletedJob(id);
      } else {
        deleteButton.className = 'btn danger';
        deleteButton.textContent = lang === 'zh' ? '移到已删除施工单' : 'Move to Deleted Jobs';
        deleteButton.onclick = () => softDeleteJob(id);
      }
    }
  }
}

async function softDeleteJob(jobId) {
  const job = (state.jobs || []).find(item => item.id === jobId);
  if (!job || job.deletedAt) return;
  const message = lang === 'zh'
    ? `确定把“${job.customer || '这张施工单'}”移到已删除施工单吗？之后仍可查看和恢复。`
    : `Move “${job.customer || 'this job'}” to Deleted Jobs? It can still be viewed and restored.`;
  if (!confirm(message)) return;
  try {
    state = await api(`/api/jobs/${jobId}`, { method: 'DELETE' });
    broadcastDataChange();
    closeModal();
    render();
  } catch (err) {
    alert(err.message);
  }
}

async function restoreDeletedJob(jobId) {
  const job = (state.jobs || []).find(item => item.id === jobId);
  if (!job || !job.deletedAt) return;
  const message = lang === 'zh'
    ? `确定恢复“${job.customer || '这张施工单'}”吗？`
    : `Restore “${job.customer || 'this job'}”?`;
  if (!confirm(message)) return;
  try {
    state = await api(`/api/jobs/${jobId}`, {
      method: 'PUT',
      body: JSON.stringify({ deletedAt: '', deletedBy: '', restoredAt: new Date().toISOString(), restoredBy: user?.name || user?.email || '' })
    });
    broadcastDataChange();
    closeModal();
    render();
  } catch (err) {
    alert(err.message);
  }
}

let jobConfirmationPhotoDraft = [];
let jobConfirmationPhotoUploading = false;

const tintConfirmationParts = [
  ['windshield','Windshield','前挡风玻璃'], ['frontLeft','Left front window','左前门玻璃'], ['frontRight','Right front window','右前门玻璃'],
  ['rearLeft','Left rear window','左后门玻璃'], ['rearRight','Right rear window','右后门玻璃'], ['rearWindow','Rear window','后挡风玻璃'],
  ['sunroof','Sunroof','天窗'], ['quarterWindows','Quarter windows','三角窗'], ['removeOldTint','Remove old tint','拆除旧膜']
];
const ppfConfirmationParts = [
  ['fullFront','Full front (bumper, hood and both fenders)','前脸套装（前杠＋引擎盖＋左右叶子板）'], ['fullVehicle','Full vehicle','全车'],
  ['frontBumper','Front bumper','前保险杠'], ['hood','Hood','引擎盖'], ['leftFender','Left fender','左叶子板'], ['rightFender','Right fender','右叶子板'],
  ['mirrors','Mirrors','后视镜'], ['doors','Doors','车门'], ['rockers','Rocker panels','侧裙'], ['roof','Roof','车顶'],
  ['rearQuarters','Rear quarter panels','后叶子板'], ['trunk','Trunk lid','后备箱盖'], ['rearBumper','Rear bumper','后保险杠']
];

function confirmationOptionLabel(option, printLanguage = 'bilingual') {
  const [, en, zh] = option;
  return printLanguage === 'en' ? en : printLanguage === 'zh' ? zh : `${zh} / ${en}`;
}

function confirmationCheckList(name, options, selected = []) {
  const values = new Set(Array.isArray(selected) ? selected : []);
  return `<div class="confirmation-check-grid">${options.map(option => `<label><input type="checkbox" name="${name}" value="${option[0]}" ${values.has(option[0]) ? 'checked' : ''} onchange="refreshConfirmationDiagrams()"><span>${escapeHtml(confirmationOptionLabel(option))}</span></label>`).join('')}</div>`;
}

function openJobConfirmation(jobId) {
  const job = (state.jobs || []).find(row => row.id === jobId);
  if (!job) return alert(lang === 'zh' ? '找不到这张施工单。' : 'Job not found.');
  const confirmation = job.confirmation || {};
  const services = jobServices(job);
  const showTint = services.includes('tint');
  const showPpf = services.includes('ppf');
  jobConfirmationPhotoDraft = Array.isArray(confirmation.damagePhotos) ? confirmation.damagePhotos.map(photo => ({ ...photo })) : [];
  openModal(lang === 'zh' ? '客户施工确认单' : 'Customer Installation Confirmation', `
    <div class="confirmation-editor-intro">
      <strong>${escapeHtml(job.customer || '')} · ${escapeHtml(job.vehicle || '')}</strong>
      <span>${lang === 'zh' ? '勾选施工位置并填写必要说明；保存后先查看 A4 预览，确认无误后再选择 Brother HL-L2465DW、A4、纵向、100%比例。' : 'Select installation areas, review the A4 preview, then print to Brother HL-L2465DW on A4 portrait at 100% scale.'}</span>
    </div>
    <div class="confirmation-editor-grid confirmation-top-grid">
      <label>${lang === 'zh' ? '车牌 / VIN' : 'Plate / VIN'}<input id="confirmVin" value="${escapeHtml(confirmation.vin || job.vin || '')}"></label>
      <label>${lang === 'zh' ? '车身颜色' : 'Vehicle color'}<input id="confirmVehicleColor" value="${escapeHtml(confirmation.vehicleColor || '')}"></label>
      <label>打印语言 / Print language<select id="confirmPrintLanguage" onchange="refreshConfirmationDiagrams()"><option value="en" ${(confirmation.printLanguage || 'en') !== 'zh' ? 'selected' : ''}>English</option><option value="zh" ${confirmation.printLanguage === 'zh' ? 'selected' : ''}>中文</option></select></label>
      <label class="span-3">${lang === 'zh' ? '特殊配置（雷达、摄像头、电子锁等）' : 'Special equipment'}<input id="confirmSpecialEquipment" value="${escapeHtml(confirmation.specialEquipment || '')}"></label>
    </div>
    ${showTint ? `<section class="confirmation-editor-section"><h4>窗膜施工位置 / WINDOW TINT</h4><div class="confirmation-selection-layout"><div id="confirmTintDiagram">${tintVehicleDiagram(confirmation.tintParts, true, confirmation.printLanguage === 'zh' ? 'zh' : 'en')}</div>${confirmationCheckList('confirmTintPart', tintConfirmationParts, confirmation.tintParts)}</div>
      <div class="confirmation-editor-grid compact"><label>膜系列 / Film<input id="confirmTintFilm" value="${escapeHtml(confirmation.tintFilm || job.package || '')}"></label><label>透光率 VLT<input id="confirmTintVlt" value="${escapeHtml(confirmation.tintVlt || '')}" placeholder="例如 NA70 / NA28 / NA15"></label></div></section>` : ''}
    ${showPpf ? `<section class="confirmation-editor-section"><h4>PPF施工位置 / PAINT PROTECTION FILM</h4><div class="confirmation-selection-layout"><div id="confirmPpfDiagram">${ppfVehicleDiagram(confirmation.ppfParts, true, confirmation.printLanguage === 'zh' ? 'zh' : 'en')}</div>${confirmationCheckList('confirmPpfPart', ppfConfirmationParts, confirmation.ppfParts)}</div>
      <div class="confirmation-editor-grid compact"><label>PPF产品 / Film<input id="confirmPpfFilm" value="${escapeHtml(confirmation.ppfFilm || job.package || '')}"></label><label>表面 / Finish<select id="confirmPpfFinish"><option value="gloss" ${confirmation.ppfFinish !== 'matte' ? 'selected' : ''}>亮面 Gloss</option><option value="matte" ${confirmation.ppfFinish === 'matte' ? 'selected' : ''}>哑面 Matte</option></select></label></div></section>` : ''}
    ${!showTint && !showPpf ? `<p class="note">${lang === 'zh' ? '本施工单没有选择窗膜或 PPF；确认单仍会打印基础施工资料。' : 'This job has no tint or PPF service selected.'}</p>` : ''}
    <section class="confirmation-editor-section"><h4>施工要求与风险 / REQUIREMENTS & RISKS</h4>
      <div class="confirmation-editor-grid compact">
        <label>是否拆件 / Disassembly<select id="confirmDisassembly"><option value="no" ${confirmation.disassembly !== 'yes' ? 'selected' : ''}>否 No</option><option value="yes" ${confirmation.disassembly === 'yes' ? 'selected' : ''}>是 Yes</option></select></label>
        <label>无刀施工 / Blade-free<select id="confirmBladeFree"><option value="yes" ${confirmation.bladeFree !== 'no' ? 'selected' : ''}>是 Yes</option><option value="no" ${confirmation.bladeFree === 'no' ? 'selected' : ''}>否 No</option></select></label>
        <label>包边要求 / Edge wrap<input id="confirmEdgeWrap" value="${escapeHtml(confirmation.edgeWrap || '')}" placeholder="mm / 说明"></label>
        <label>预计交车 / Delivery<input id="confirmDelivery" type="date" value="${escapeHtml(confirmation.deliveryDate || job.scheduleDate || '')}"></label>
        <label class="span-2">原车状况及风险 / Existing damage & risks<textarea id="confirmRisks" rows="2">${escapeHtml(confirmation.risks || '')}</textarea></label>
        <div class="span-2 confirmation-photo-block"><div class="confirmation-photo-head"><b>原车刮蹭照片 / Damage photos</b><button type="button" class="btn" onclick="document.getElementById('confirmDamagePhotoInput').click()">📷 拍照 / 上传</button><input id="confirmDamagePhotoInput" type="file" accept="image/*" capture="environment" multiple hidden onchange="uploadJobDamagePhotos(event)"></div><div id="confirmDamagePhotoList"></div></div>
        <label class="span-2">其他说明 / Other notes<textarea id="confirmNotes" rows="2">${escapeHtml(confirmation.notes || job.notes || '')}</textarea></label>
      </div>
    </section>
    ${showTint ? `<aside class="confirmation-legal-notice"><strong>⚠️ 窗膜透光率及法规责任确认 / WINDOW TINT LEGALITY & VLT ACKNOWLEDGMENT</strong><p>客户理解车辆玻璃贴膜的透光率（VLT）、反光度、施工部位及其他要求会因车辆登记地、行驶地以及州或地方规定而不同。客户应自行确认所选择的膜系列、透光率和施工部位符合适用法律，并在知情情况下要求门店按本确认单施工。因客户选择或车辆在其他司法辖区使用而产生的检验不合格、罚款、处罚、整改、拆除或重新施工等责任和费用，由客户在法律允许范围内承担。门店提供的信息仅供一般参考，不构成法律合规保证；本条款不排除法律规定不得免除的门店责任。</p><p>The customer understands that requirements for visible light transmission (VLT), reflectivity, covered glass areas, and other tint specifications vary by vehicle registration, place of operation, and state or local law. The customer must independently confirm that the selected film, VLT, and installation areas comply with applicable law and knowingly requests installation as shown on this confirmation. To the extent permitted by law, the customer is responsible for inspection failures, citations, penalties, corrective work, removal, or reinstallation arising from the customer’s selection or use in another jurisdiction. Information provided by the shop is general information only and is not a guarantee of legal compliance. Nothing in this acknowledgment waives responsibilities that cannot lawfully be waived.</p></aside>` : ''}`, () => saveAndPrintJobConfirmation(jobId));
  document.getElementById('modal')?.classList.add('confirmation-modal-open');
  renderJobDamagePhotos();
  const save = document.getElementById('modalSave');
  if (save) save.textContent = lang === 'zh' ? '保存并预览 A4' : 'Save & Preview A4';
}

function refreshConfirmationDiagrams() {
  const tint = document.getElementById('confirmTintDiagram');
  const ppf = document.getElementById('confirmPpfDiagram');
  const printLanguage = document.getElementById('confirmPrintLanguage')?.value || 'en';
  if (tint) tint.innerHTML = tintVehicleDiagram(checkedConfirmationValues('confirmTintPart'), true, printLanguage);
  if (ppf) ppf.innerHTML = ppfVehicleDiagram(checkedConfirmationValues('confirmPpfPart'), true, printLanguage);
}

function toggleConfirmationPart(name, value) {
  const box = document.querySelector(`input[name="${name}"][value="${value}"]`);
  if (!box) return;
  box.checked = !box.checked;
  refreshConfirmationDiagrams();
}

function renderJobDamagePhotos() {
  const root = document.getElementById('confirmDamagePhotoList');
  if (!root) return;
  root.innerHTML = jobConfirmationPhotoDraft.length ? `<div class="confirmation-photo-grid">${jobConfirmationPhotoDraft.map((photo, index) => `<figure><img src="${escapeHtml(photo.url || '')}" alt="${escapeHtml(photo.name || 'Damage photo')}"><button type="button" aria-label="删除" onclick="removeJobDamagePhoto(${index})">×</button><figcaption>${escapeHtml(photo.name || `照片 ${index + 1}`)}</figcaption></figure>`).join('')}</div>` : '<span class="confirmation-photo-empty">尚未上传照片 / No photos uploaded</span>';
}

function removeJobDamagePhoto(index) {
  jobConfirmationPhotoDraft.splice(index, 1);
  renderJobDamagePhotos();
}

async function uploadJobDamagePhotos(event) {
  const input = event?.target;
  const files = [...(input?.files || [])];
  if (!files.length || jobConfirmationPhotoUploading) return;
  if (jobConfirmationPhotoDraft.length + files.length > 8) return alert('最多保存 8 张原车照片 / Maximum 8 photos');
  jobConfirmationPhotoUploading = true;
  const save = document.getElementById('modalSave');
  if (save) save.disabled = true;
  try {
    for (const original of files) {
      const file = await optimizeProspectImage(original);
      const uploaded = await uploadCloudMedia('/api/job-media/upload', file);
      jobConfirmationPhotoDraft.push({ name: uploaded.name, type: uploaded.type, size: uploaded.size, url: uploaded.url });
      renderJobDamagePhotos();
    }
  } catch (err) {
    alert(err.message);
  } finally {
    jobConfirmationPhotoUploading = false;
    if (save) save.disabled = false;
    if (input) input.value = '';
  }
}

function checkedConfirmationValues(name) {
  return [...document.querySelectorAll(`input[name="${name}"]:checked`)].map(input => input.value);
}

async function saveAndPrintJobConfirmation(jobId) {
  const job = (state.jobs || []).find(row => row.id === jobId);
  if (!job) return;
  const button = document.getElementById('modalSave');
  if (button?.disabled) return;
  if (button) button.disabled = true;
  const confirmation = {
    vin: document.getElementById('confirmVin')?.value.trim() || '', vehicleColor: document.getElementById('confirmVehicleColor')?.value.trim() || '',
    specialEquipment: document.getElementById('confirmSpecialEquipment')?.value.trim() || '', tintParts: checkedConfirmationValues('confirmTintPart'),
    tintFilm: document.getElementById('confirmTintFilm')?.value.trim() || '', tintVlt: document.getElementById('confirmTintVlt')?.value.trim() || '',
    ppfParts: checkedConfirmationValues('confirmPpfPart'), ppfFilm: document.getElementById('confirmPpfFilm')?.value.trim() || '',
    ppfFinish: document.getElementById('confirmPpfFinish')?.value || '', disassembly: document.getElementById('confirmDisassembly')?.value || 'no',
    bladeFree: document.getElementById('confirmBladeFree')?.value || 'yes', edgeWrap: document.getElementById('confirmEdgeWrap')?.value.trim() || '',
    deliveryDate: document.getElementById('confirmDelivery')?.value || '', risks: document.getElementById('confirmRisks')?.value.trim() || '',
    notes: document.getElementById('confirmNotes')?.value.trim() || '', updatedAt: new Date().toISOString(), updatedBy: user?.name || ''
  };
  confirmation.printLanguage = document.getElementById('confirmPrintLanguage')?.value || 'en';
  confirmation.damagePhotos = jobConfirmationPhotoDraft.map(photo => ({ name: photo.name, type: photo.type, size: photo.size, url: photo.url }));
  try {
    state = await api(`/api/jobs/${jobId}`, { method: 'PUT', body: JSON.stringify({ confirmation }) });
    const savedJob = state.jobs.find(row => row.id === jobId) || { ...job, confirmation };
    renderJobConfirmationPrint(savedJob);
    broadcastDataChange();
    closeModal();
    render();
    showJobConfirmationPrintPreview(savedJob);
  } catch (err) {
    if (button) button.disabled = false;
    alert(err.message);
  }
}

function confirmationMark(selected, value) { return selected?.includes(value) ? '☑' : '☐'; }
function confirmationSelectedLabels(selected, options, printLanguage) {
  return options.filter(([value]) => selected?.includes(value)).map(option => confirmationOptionLabel(option, printLanguage)).join(printLanguage === 'zh' ? '；' : '; ') || '—';
}

function confirmationPrintText(value, printLanguage, fallback = '—') {
  const text = String(value ?? '').trim();
  if (!text) return fallback;
  if (printLanguage !== 'en' || !/[\u3400-\u9fff]/u.test(text)) return text;
  const englishOnly = text
    .replace(/[\u3400-\u9fff]+/gu, ' ')
    .replace(/[\uff0c\u3002\uff1b\uff1a\u3001\uff01\uff1f\uff08\uff09]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return /[A-Za-z0-9]/.test(englishOnly) ? englishOnly : fallback;
}

function confirmationFilmName(value, printLanguage) {
  const names = {
    '基本款': ['Standard', '基本款'],
    '标准款': ['Standard', '标准款'],
    '高级款': ['Premium', '高级款'],
    '顶级款': ['Elite', '顶级款']
  };
  const pair = names[String(value || '').trim()];
  return pair ? pair[printLanguage === 'zh' ? 1 : 0] : confirmationPrintText(value, printLanguage);
}

function tintVehicleDiagram(selected = [], interactive = false, printLanguage = 'bilingual') {
  const click = value => interactive ? ` onclick="toggleConfirmationPart('confirmTintPart','${value}')"` : '';
  const on = key => selected.includes(key);
  return `<svg class="confirmation-car-diagram realistic tint-top-view" viewBox="0 0 1650 1254" role="img" aria-label="Window tint locations" preserveAspectRatio="xMidYMid meet">
    <image class="vehicle-base" href="/assets/window-tint-vehicle-top-v2.png" x="198" y="0" width="1254" height="1254"/>
    <g class="diagram-part"${click('rearWindow')}><path class="diagram-highlight ${on('rearWindow') ? 'selected' : ''}" d="M664 62 Q823 37 986 62 Q1014 70 1025 112 L1039 152 Q825 126 611 152 L625 111 Q638 72 664 62Z"/></g>
    <g class="diagram-part"${click('sunroof')}><path class="diagram-highlight ${on('sunroof') ? 'selected' : ''}" d="M628 159 Q825 133 1022 159 L1050 318 Q825 331 600 318Z"/></g>
    <g class="diagram-part"${click('windshield')}><path class="diagram-highlight ${on('windshield') ? 'selected' : ''}" d="M590 354 Q825 334 1060 354 L1090 573 Q1071 612 1028 626 Q825 648 622 626 Q579 612 560 573Z"/></g>
    <g class="diagram-part"${click('rearLeft')}><path class="diagram-highlight diagram-exploded ${on('rearLeft') ? 'selected' : ''}" d="M56 224 Q123 190 220 208 L253 224 L233 413 L48 395Z"/></g>
    <g class="diagram-part"${click('frontLeft')}><path class="diagram-highlight diagram-exploded ${on('frontLeft') ? 'selected' : ''}" d="M48 426 L233 414 L253 616 L214 632 Q118 645 56 606Z"/></g>
    <g class="diagram-part"${click('rearRight')}><path class="diagram-highlight diagram-exploded ${on('rearRight') ? 'selected' : ''}" d="M1594 224 Q1527 190 1430 208 L1397 224 L1417 413 L1602 395Z"/></g>
    <g class="diagram-part"${click('frontRight')}><path class="diagram-highlight diagram-exploded ${on('frontRight') ? 'selected' : ''}" d="M1602 426 L1417 414 L1397 616 L1436 632 Q1532 645 1594 606Z"/></g>
    <g class="diagram-part"${click('quarterWindows')}><path class="diagram-highlight diagram-exploded ${on('quarterWindows') ? 'selected' : ''}" d="M78 184 Q142 158 210 178 L224 202 Q136 187 56 220Z M1572 184 Q1508 158 1440 178 L1426 202 Q1514 187 1594 220Z"/></g>
  </svg>`;
}

function ppfVehicleDiagram(selected = [], interactive = false, printLanguage = 'bilingual') {
  const all = selected.includes('fullVehicle');
  const on = key => all || selected.includes(key) || (selected.includes('fullFront') && ['frontBumper','hood','leftFender','rightFender'].includes(key));
  const click = value => interactive ? ` onclick="toggleConfirmationPart('confirmPpfPart','${value}')"` : '';
  return `<svg class="confirmation-car-diagram realistic" viewBox="0 0 1600 1024" role="img" aria-label="PPF locations" preserveAspectRatio="xMidYMid meet">
    <image class="vehicle-base" href="/assets/ppf-vehicle.png" x="0" y="0" width="1600" height="1024"/>
    <path class="diagram-full-vehicle ${all ? 'selected' : ''}" d="M42 548 C58 442 171 363 392 323 C519 216 666 151 865 151 C1106 142 1292 178 1393 255 C1462 307 1492 391 1500 503 L1508 655 C1457 720 1384 753 1287 760 C1165 766 1047 746 931 724 C873 808 790 850 684 853 C588 854 511 817 463 755 C318 766 181 748 76 703 C47 664 34 606 42 548Z"/>
    <g class="diagram-part"${click('frontBumper')}><path class="diagram-highlight ${on('frontBumper') ? 'selected' : ''}" d="M79 486 C64 505 51 535 45 568 L37 655 C35 683 39 705 55 722 C139 758 253 775 386 778 L520 793 C551 780 574 754 581 719 C589 653 610 606 641 574 L566 533 L299 529 C214 526 141 510 79 486Z"/></g>
    <g class="diagram-part"${click('hood')}><path class="diagram-highlight ${on('hood') ? 'selected' : ''}" d="M80 483 C190 385 381 328 636 344 L806 378 L766 420 C609 462 451 498 299 528 C214 524 141 508 80 483Z"/></g>
    <g class="diagram-part"${click('leftFender')}><path class="diagram-highlight ${on('leftFender') ? 'selected' : ''}" d="M566 533 C654 482 752 446 848 424 L864 576 L840 681 L822 705 L805 635 C786 577 738 548 683 553 C626 559 590 605 584 672 L580 719 L520 793 C550 775 573 749 581 717 C589 651 610 605 641 574Z"/></g>
    <g class="diagram-part"${click('rightFender')}><path class="diagram-highlight ${on('rightFender') ? 'selected' : ''}" d="M299 529 C411 506 517 484 610 454 L566 533 L641 574 C622 589 607 611 597 639 L566 577 L475 550Z"/></g>
    <g class="diagram-part"${click('mirrors')}><path class="diagram-highlight ${on('mirrors') ? 'selected' : ''}" d="M900 351 C925 318 974 311 1015 330 L1028 353 C1002 377 961 386 925 373Z"/></g>
    <g class="diagram-part"${click('doors')}>
      <path class="diagram-highlight ${on('doors') ? 'selected' : ''}" d="M868 382 L1095 347 C1110 418 1119 505 1124 604 L1127 636 L861 681 L870 572Z"/>
      <path class="diagram-highlight ${on('doors') ? 'selected' : ''}" d="M1095 347 L1284 322 C1321 377 1341 462 1347 579 L1283 622 L1127 636 L1124 604 C1119 505 1110 418 1095 347Z"/>
    </g>
    <g class="diagram-part"${click('rockers')}><path class="diagram-highlight ${on('rockers') ? 'selected' : ''}" d="M826 687 L1128 640 L1283 626 L1280 676 C1131 716 976 742 824 744Z"/></g>
    <g class="diagram-part"${click('roof')}><path class="diagram-highlight ${on('roof') ? 'selected' : ''}" d="M613 150 Q888 101 1135 170 L1094 213 Q854 198 625 220Z"/></g>
    <g class="diagram-part"${click('rearQuarters')}><path class="diagram-highlight ${on('rearQuarters') ? 'selected' : ''}" d="M1284 322 C1370 309 1431 342 1465 411 L1487 564 L1441 601 L1360 594 C1337 560 1320 520 1314 474 C1308 413 1297 362 1284 322Z"/></g>
    <g class="diagram-part"${click('trunk')}><path class="diagram-highlight ${on('trunk') ? 'selected' : ''}" d="M1322 242 C1412 275 1463 324 1486 392 L1465 411 C1429 342 1368 309 1284 322Z"/></g>
    <g class="diagram-part"${click('rearBumper')}><path class="diagram-highlight ${on('rearBumper') ? 'selected' : ''}" d="M1441 601 L1496 566 L1509 649 C1477 704 1423 736 1347 752 L1284 716 L1281 676 L1360 594Z"/></g>
  </svg>`;
}

function renderJobConfirmationPrint(job) {
  const c = job.confirmation || {};
  const printLanguage = c.printLanguage === 'zh' ? 'zh' : 'en';
  const L = (en, zh) => printLanguage === 'zh' ? zh : en;
  const P = (value, fallback = '—') => confirmationPrintText(value, printLanguage, fallback);
  const sep = printLanguage === 'zh' ? '：' : ':';
  const strictServiceNames = { tint: L('Window tint','汽车窗膜'), wrap: L('TPU color change film','TPU改色膜'), vinylWrap: L('Vinyl color change film','Vinyl改色膜'), ppf: L('Paint protection film','漆面保护膜'), ceramic: L('Architectural film','建筑膜') };
  const strictServiceLabel = jobServices(job).map(service => strictServiceNames[service] || service).join(' + ');
  const strictPaymentNames = { cash:L('Cash','现金'), visa:'Visa', card:L('Card','刷卡'), zelle:'Zelle', check:L('Check','支票'), other:L('Other','其他') };
  const strictPaymentName = strictPaymentNames[job.paymentMethod] || job.paymentMethod || '—';
  const services = jobServices(job);
  const tint = services.includes('tint');
  const ppf = services.includes('ppf');
  const root = document.getElementById('printRoot');
  if (!root) return;
  root.innerHTML = `<article class="confirmation-print-page">
    <header class="confirmation-print-head"><img src="/quad-film-icon.png" alt="QUAD FILM"><div><h1>${L('INSTALLATION AGREEMENT & SERVICE ACCEPTANCE','客户施工确认单')}</h1><p>QUAD FILM</p></div><div class="confirmation-order-no">${L('JOB #','施工单 #')} ${escapeHtml(job.id?.slice(-8).toUpperCase() || '')}</div></header>
    <section class="confirmation-info-grid">
      <div><b>${L('Customer','客户')}</b><span>${escapeHtml(P(job.customer, L('Customer','客户')))}</span></div><div><b>${L('Phone','电话')}</b><span>${escapeHtml(P(job.phone))}</span></div><div><b>${L('Date','日期')}</b><span>${escapeHtml(P(job.scheduleDate || job.date))}</span></div>
      <div><b>${L('Vehicle','车辆')}</b><span>${escapeHtml(P(job.vehicle, L('Vehicle not specified','未填写车型')))}</span></div><div><b>${L('Plate / VIN','车牌 / VIN')}</b><span>${escapeHtml(P(c.vin || job.vin))}</span></div><div><b>${L('Color','颜色')}</b><span>${escapeHtml(P(c.vehicleColor))}</span></div>
      <div class="span-3"><b>${L('Special equipment','特殊配置')}</b><span>${escapeHtml(P(c.specialEquipment, L('None','无')))}</span></div>
    </section>
    <div class="confirmation-service-layout ${tint && ppf ? 'two' : 'one'}">
      ${tint ? `<section class="confirmation-print-section"><h2>${L('WINDOW TINT AREAS','窗膜施工范围')}</h2>${tintVehicleDiagram(c.tintParts, false, printLanguage)}<p class="selected-parts"><b>${L('Selected','已选')}${sep}</b> ${escapeHtml(confirmationSelectedLabels(c.tintParts, tintConfirmationParts, printLanguage))}</p><div class="confirmation-inline"><span><b>${L('Film','膜')}${sep}</b> ${escapeHtml(confirmationFilmName(c.tintFilm || job.package, printLanguage))}</span><span><b>VLT${sep}</b> ${escapeHtml(P(c.tintVlt))}</span></div></section>` : ''}
      ${ppf ? `<section class="confirmation-print-section"><h2>${L('PAINT PROTECTION FILM AREAS','漆面保护膜施工范围')}</h2>${ppfVehicleDiagram(c.ppfParts, false, printLanguage)}<p class="selected-parts"><b>${L('Selected','已选')}${sep}</b> ${escapeHtml(confirmationSelectedLabels(c.ppfParts, ppfConfirmationParts, printLanguage))}</p><div class="confirmation-inline"><span><b>${L('Film','膜')}${sep}</b> ${escapeHtml(confirmationFilmName(c.ppfFilm || job.package, printLanguage))}</span><span><b>${L('Finish','表面')}${sep}</b> ${c.ppfFinish === 'matte' ? L('Matte','哑面') : L('Gloss','亮面')}</span></div></section>` : ''}
      ${!tint && !ppf ? `<section class="confirmation-print-section"><h2>${L('SERVICE','施工项目')}</h2><p>${escapeHtml(strictServiceLabel)} · ${escapeHtml(job.package || '')}</p></section>` : ''}
    </div>
    <section class="confirmation-print-section confirmation-requirements"><h2>${L('REQUIREMENTS & VEHICLE CONDITION','施工要求与原车状况')}</h2><div class="confirmation-four"><span>${c.disassembly === 'yes' ? '☑' : '☐'} ${L('Disassembly','拆件')}</span><span>${c.bladeFree !== 'no' ? '☑' : '☐'} ${L('Blade-free','无刀施工')}</span><span><b>${L('Edge wrap','包边')}${sep}</b>${escapeHtml(P(c.edgeWrap))}</span><span><b>${L('Delivery','交车')}${sep}</b>${escapeHtml(P(c.deliveryDate))}</span></div><p><b>${L('Existing damage / Risks','原车划痕及风险')}${sep}</b>${escapeHtml(P(c.risks, L('See internal job notes','未记录')))}</p><p><b>${L('Damage photos stored with job','原车照片已随施工单保存')}${sep}</b>${Number(c.damagePhotos?.length || 0)}</p><p><b>${L('Other notes','其他说明')}${sep}</b>${escapeHtml(P(c.notes))}</p></section>
    <section class="confirmation-payment"><span><b>${L('Quoted price','报价')}:</b> ${currency.format(Number(job.price || 0))}</span><span><b>${L('Deposit','订金')}:</b> ${currency.format(Number(job.deposit || 0))}</span><span><b>${L('Balance','余款')}:</b> ${currency.format(Math.max(0, Number(job.price || 0) - Number(job.paidAmount || job.deposit || 0)))}</span><span><b>${L('Payment','付款')}:</b> ${escapeHtml(strictPaymentName)}</span></section>
    <section class="confirmation-terms"><h2>${L('CUSTOMER ACKNOWLEDGEMENT','客户确认')}</h2><ol><li>${L('Vehicle condition, service areas, film type and shade shown above have been reviewed and approved.','客户已核对原车状况、施工部位、膜型及透光率。')}</li><li>${L('Film installation is a detailed handcraft service. Minor edge texture, small bubbles or silvering within industry tolerance may occur and are not defects.','贴膜属于精细手工施工，行业容许范围内的轻微边缘纹理、小气泡或银纹不属于质量问题。')}</li><li>${L('Customer authorizes the selected installation and any approved disassembly. Completed custom services and materials are non-refundable; all sales are final.','客户授权所选施工及已同意的拆装；定制施工完成后不退款。')}</li>${tint ? `<li class="confirmation-tint-liability"><b>${L('Window tint legality and VLT acknowledgment:','窗膜透光率及法规责任确认：')}</b> ${L('Tint requirements, including VLT, reflectivity and permitted glass areas, vary by state and locality. Customer has independently confirmed the selected film, VLT and installation areas comply with applicable law and knowingly requests this installation. To the extent permitted by law, customer is responsible for inspection failures, citations, penalties, corrective work, removal or reinstallation resulting from the selection or use in another jurisdiction. Shop information is general only and is not a guarantee of legal compliance. This does not waive responsibilities that cannot lawfully be waived.','窗膜透光率、反光度、允许施工部位等要求会因州和地方规定而不同。客户已自行确认所选膜系列、透光率和施工部位符合适用法律，并在知情情况下要求施工。因该选择或车辆在其他司法辖区使用而产生的检验不合格、罚款、处罚、整改、拆除或重新施工等责任和费用，由客户在法律允许范围内承担。门店信息仅供一般参考，不构成法律合规保证；本条款不排除法律规定不得免除的门店责任。')}</li>` : ''}<li>${L('This agreement is governed by Nevada law.','本确认单适用内华达州法律。')}</li></ol></section>
    <section class="confirmation-signatures"><div>${L('Customer Signature','客户签名')}${sep} <span></span></div><div>${L('Date','日期')}${sep} <span></span></div><div>${L('Advisor','接待')}${sep} <span>${escapeHtml(P(repName(job.receptionRepId) || job.preparedBy, L('QUAD Staff','店内员工')))}</span></div></section>
    <footer><b>QUAD FILM / QD AUTO IMAGE</b><span>3359 W Oquendo Rd, Las Vegas, NV 89118 · (702) 354-8143</span><span>A4 · Brother HL-L2465DW</span></footer>
  </article>`;
}

function showJobConfirmationPrintPreview(job) {
  renderJobConfirmationPrint(job);
  const printLanguage = job.confirmation?.printLanguage === 'zh' ? 'zh' : 'en';
  let overlay = document.getElementById('confirmationPrintPreview');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'confirmationPrintPreview';
    overlay.className = 'confirmation-print-preview';
    document.body.appendChild(overlay);
  }
  const documentHtml = document.getElementById('printRoot')?.innerHTML || '';
  overlay.innerHTML = `<div class="confirmation-preview-dialog">
    <header><div><h2>${lang === 'zh' ? 'A4 打印预览' : 'A4 Print Preview'}</h2><p>${printLanguage === 'zh' ? '中文文件' : 'English document'} · Brother HL-L2465DW · A4 · 100%</p></div><div class="confirmation-preview-actions"><span class="confirmation-print-fallback">${lang === 'zh' ? '正在准备 Safari 打印页…' : 'Preparing Safari print page…'}</span><button type="button" class="btn" data-confirmation-action="back">${lang === 'zh' ? '返回修改' : 'Back'}</button><button type="button" class="btn primary" data-confirmation-action="print" disabled>${lang === 'zh' ? '正在准备…' : 'Preparing…'}</button></div></header>
    <div class="confirmation-preview-scroll"><div class="confirmation-preview-sheet">${documentHtml}</div></div>
    <iframe class="confirmation-print-frame" title="A4 print document"></iframe>
  </div>`;
  overlay.querySelector('[data-confirmation-action="back"]')
    ?.addEventListener('click', closeJobConfirmationPrintPreview);
  overlay.querySelector('[data-confirmation-action="print"]')
    ?.addEventListener('click', printJobConfirmationFromPreview);
  prepareJobConfirmationPrintFrame(overlay, documentHtml, printLanguage);
  overlay.classList.add('open');
  document.body.classList.add('modal-lock');
}

function prepareJobConfirmationPrintFrame(overlay, documentHtml, printLanguage) {
  const frame = overlay.querySelector('.confirmation-print-frame');
  const button = overlay.querySelector('[data-confirmation-action="print"]');
  const status = overlay.querySelector('.confirmation-print-fallback');
  if (!frame || !button) return;
  frame.dataset.ready = 'false';
  frame.addEventListener('load', () => {
    if (!frame.contentDocument?.querySelector('.confirmation-print-page')) return;
    frame.dataset.ready = 'true';
    button.disabled = false;
    button.textContent = lang === 'zh' ? '确认并打印' : 'Confirm & Print';
    if (status) status.textContent = lang === 'zh' ? '打印页已准备好' : 'Print page ready';
  });
  const title = printLanguage === 'zh' ? '客户施工确认单' : 'Installation Agreement';
  frame.srcdoc = `<!doctype html><html><head><meta charset="utf-8"><base href="${escapeHtml(location.origin)}/"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><link rel="stylesheet" href="/styles.css?v=66"></head><body><div class="print-root">${documentHtml}</div></body></html>`;
}

function closeJobConfirmationPrintPreview() {
  document.getElementById('confirmationPrintPreview')?.classList.remove('open');
  document.body.classList.remove('modal-lock');
}

function printJobConfirmationFromPreview() {
  const overlay = document.getElementById('confirmationPrintPreview');
  const frame = overlay?.querySelector('.confirmation-print-frame');
  if (!frame?.contentWindow || frame.dataset.ready !== 'true') {
    return alert(lang === 'zh' ? '打印内容尚未生成，请返回后重新打开打印预览。' : 'Print content is not ready. Please go back and reopen the preview.');
  }
  try {
    // Safari 只打印预先加载完成的独立 A4 文档，避免扫描整个管理系统里的图片和视频。
    // 必须直接同步运行在真实点击事件里，不能在调用前等待或改变焦点。
    frame.contentWindow.print();
  } catch (error) {
    console.error('Unable to open system print dialog:', error);
    return alert(lang === 'zh'
      ? '无法打开系统打印窗口，请按键盘 ⌘P 打开打印窗口。'
      : 'Unable to open the system print dialog. Press ⌘P to open it.');
  }
}

function openJobFromProspect(prospectId) {
  const prospect = (state.prospects || []).find(row => row.id === prospectId);
  if (!prospect) return alert(lang === 'zh' ? '找不到这位预约到店客户。' : 'Appointment / arrival customer not found.');
  const existing = (state.jobs || []).find(job => job.id === prospect.convertedJobId || job.sourceProspectId === prospect.id);
  closeModal();
  if (existing) return openJob(existing.id);
  const appointment = [
    prospect.appointmentTime ? `${lang === 'zh' ? '预约时间' : 'Appointment time'}：${prospect.appointmentTime}` : '',
    prospect.need || '',
    `${lang === 'zh' ? '由预约到店客户自动带入' : 'Created from appointment / arrival customer'}：${prospect.customer || prospect.phone || prospect.id}`
  ].filter(Boolean).join('\n');
  return openJob(null, {
    date: today(),
    scheduleDate: prospect.appointmentDate || '',
    customer: prospect.customer || '',
    phone: prospect.phone || '',
    source: prospect.source || 'Walk-in',
    leadRepId: prospect.ownerId || '',
    receptionRepId: prospect.ownerId || '',
    vehicle: prospect.vehicle || '',
    service: prospect.service || 'tint',
    services: [prospect.service || 'tint'],
    package: '',
    status: '排期',
    notes: appointment,
    sourceProspectId: prospect.id
  });
}

function openInstaller(id) {
  const item = state.installers.find(x => x.id === id) || { branchId:ownerBranchFilter === 'all' ? 'las-vegas' : ownerBranchFilter, name: '', city: '', phone: '', skills: '', mode: 'percent', tint: 25, ppf: 25, wrap: 25, ceramic: 20, base: 0, baseQuota: 20, tintPoint: 1, ppfPoint: 3, wrapPoint: 3, ceramicPoint: 1, active: true };
  openModal(id ? (lang === 'zh' ? '编辑师傅' : 'Edit Installer') : (lang === 'zh' ? '新增师傅' : 'New Installer'), formHtml([
    ['branchId',lang === 'zh' ? '所属分店' : 'Branch','select',item.branchId || 'las-vegas',branchOptions(false)], ['name',t('name'),'text',item.name], ['city',t('city'),'text',item.city], ['phone',lang === 'zh' ? '联系方式' : 'Contact','text',item.phone],
    ['skills',t('skills'),'text',item.skills], ['mode',lang === 'zh' ? '工费模式' : 'Pay Mode','select',item.mode, [['percent',t('percent')],['fixed',t('fixed')],['basePlus',t('basePlus')]]],
    ['tint',`${t('tint')} ${lang === 'zh' ? '超产金额' : 'Bonus Amount'}`,'number',item.tint],
    ['ppf',`${t('ppf')} ${lang === 'zh' ? '超产金额' : 'Bonus Amount'}`,'number',item.ppf],
    ['wrap',`${t('wrap')} ${lang === 'zh' ? '超产金额' : 'Bonus Amount'}`,'number',item.wrap],
    ['ceramic',`${t('ceramic')} ${lang === 'zh' ? '超产金额' : 'Bonus Amount'}`,'number',item.ceramic],
    ['base',lang === 'zh' ? '月保底/底薪' : 'Monthly Base Pay','number',item.base],
    ['baseQuota',lang === 'zh' ? '月任务积分' : 'Monthly Quota Points','number',item.baseQuota || 20],
    ['tintPoint',lang === 'zh' ? '窗膜积分' : 'Tint Points','number',item.tintPoint || 1],
    ['ppfPoint',lang === 'zh' ? 'PPF积分' : 'PPF Points','number',item.ppfPoint || 3],
    ['wrapPoint',lang === 'zh' ? 'TPU改色积分' : 'TPU Color Change Points','number',item.wrapPoint || 3],
    ['ceramicPoint',lang === 'zh' ? '建筑膜积分' : 'Architectural Film Points','number',item.ceramicPoint || 1]
  ]), () => saveRecord('installers', id, numeric(readForm(['branchId','name','city','phone','skills','mode','tint','ppf','wrap','ceramic','base','baseQuota','tintPoint','ppfPoint','wrapPoint','ceramicPoint']), ['tint','ppf','wrap','ceramic','base','baseQuota','tintPoint','ppfPoint','wrapPoint','ceramicPoint'])));
}

function openPriceRule(id) {
  const item = state.priceRules.find(x => x.id === id) || { service: 'tint', vehicleClass: '小型轿车', package: '', base: 0, materialCost: 0, hours: 0 };
  const fields = [
    ['service',t('service'),'select',item.service, serviceOptions()], ['vehicleClass',t('vehicleClass'),'select',item.vehicleClass, vehicleClassOptions()], ['package',t('package'),'text',item.package],
    ['base',`${t('basePrice')} $`,'number',item.base], ...(canSeeFinance() ? [['materialCost',`${t('materialCost')} $`,'number',item.materialCost]] : []), ['hours',t('hours'),'number',item.hours]
  ];
  const ids = ['service','vehicleClass','package','base', ...(canSeeFinance() ? ['materialCost'] : []), 'hours'];
  openModal(id ? (lang === 'zh' ? '编辑定价规则' : 'Edit Pricing Rule') : (lang === 'zh' ? '新增定价规则' : 'New Pricing Rule'), formHtml(fields), () => saveRecord('priceRules', id, numeric(readForm(ids), ['base', ...(canSeeFinance() ? ['materialCost'] : []), 'hours'])));
}

function openProduct(id) {
  const item = state.products.find(x => x.id === id) || { sku: '', model: '', specification: '', name: '', category: '窗膜卷料', unit: 'm', cost: 0, price: 0, wholesale: 0, minPrice: 0, qty: 0, reorder: 0, location: '', portalVisible: true, portalPurchasable: true, portalDescription: '', portalImageUrl: '', portalVideoUrl: '', portalNewProduct: false };
  const isEdit = Boolean(id);
  const ownerCanEditIdentity = user?.role === 'owner';
  const fields = [
    ['sku','SKU',isEdit ? 'readonly' : 'text',item.sku], ['model',lang === 'zh' ? '型号（仅老板可修改）' : 'Model (owner only)',isEdit && !ownerCanEditIdentity ? 'readonly' : 'text',item.model || item.sku], ['specification',lang === 'zh' ? '规格' : 'Specification','text',item.specification || ''], ['name',lang === 'zh' ? '名称（仅老板可修改）' : 'Name (owner only)',isEdit && !ownerCanEditIdentity ? 'readonly' : 'text',item.name], ['category',t('category'),'select',item.category, productCategories(item.category)],
    ['unit',lang === 'zh' ? '单位' : 'Unit','text',item.unit], ...(canSeeFinance() ? [['cost',`${t('cost')} $`,'number',item.cost]] : []), ['price',`${t('retailPrice')} $`,'number',item.price],
    ['wholesale',`${t('wholesalePrice')} $`,'number',item.wholesale],
    ['minPrice',`${t('minSalePrice')} $`,'number',item.minPrice || item.wholesale || 0],
    ['qty',lang === 'zh' ? '当前库存（只能通过库存流水变化）' : 'Current Stock (ledger controlled)','readonly',item.qty], ['reorder',lang === 'zh' ? '预警库存' : 'Reorder Level','number',item.reorder], ['location',lang === 'zh' ? '仓位' : 'Location','text',item.location],
    ['portalDescription',lang === 'zh' ? '客户产品介绍' : 'Customer description','textarea',item.portalDescription || ''], ['portalImageUrl',lang === 'zh' ? '产品图片链接' : 'Product image URL','text',item.portalImageUrl || ''], ['portalVideoUrl',lang === 'zh' ? '产品视频链接' : 'Product video URL','text',item.portalVideoUrl || ''],
    ['portalVisible',lang === 'zh' ? '客户客户端展示' : 'Show in customer portal','select',item.portalVisible === false ? 'false' : 'true',[['true',lang === 'zh' ? '展示' : 'Show'],['false',lang === 'zh' ? '隐藏' : 'Hide']]], ['portalPurchasable',lang === 'zh' ? '是否允许购买' : 'Purchasable','select',item.portalPurchasable === false ? 'false' : 'true',[['true',lang === 'zh' ? '允许购买' : 'Purchasable'],['false',lang === 'zh' ? '仅展示，禁止结账' : 'View only']]], ['portalNewProduct',lang === 'zh' ? '新品标签' : 'New product badge','select',item.portalNewProduct ? 'true' : 'false',[['false',lang === 'zh' ? '普通产品' : 'Regular'],['true',lang === 'zh' ? '新品' : 'New']]]
  ];
  const ids = ['sku','model','specification','name','category','unit', ...(canSeeFinance() ? ['cost'] : []), 'price','wholesale','minPrice','qty','reorder','location','portalDescription','portalImageUrl','portalVideoUrl','portalVisible','portalPurchasable','portalNewProduct'];
  openModal(id ? (lang === 'zh' ? '编辑库存商品' : 'Edit SKU') : (lang === 'zh' ? '新增库存商品' : 'New SKU'), formHtml(fields), () => { const data = numeric(readForm(ids), [...(canSeeFinance() ? ['cost'] : []), 'price','wholesale','minPrice','qty','reorder']); data.portalVisible = data.portalVisible === 'true'; data.portalPurchasable = data.portalPurchasable === 'true'; data.portalNewProduct = data.portalNewProduct === 'true'; return saveRecord('products', id, data); });
}

function openMovement(preset = {}) {
  openModal(preset.type === 'in' ? (lang === 'zh' ? '新增入库单' : 'New Stock-in') : (lang === 'zh' ? '新增出库单' : 'New Stock-out'), formHtml([
    ['date',t('date'),'date',today()], ['branchId',lang === 'zh' ? '所属分店' : 'Branch','select',preset.branchId || (inventoryBranchFilter !== 'all' ? inventoryBranchFilter : '') || defaultBranchId(),branchOptions(false)], ['sku','SKU','select',preset.sku || state.products[0]?.sku || '', state.products.map(p => p.sku)], ['type',t('type'),'select',preset.type || 'out', [['in',t('in')],['out',t('out')]]],
    ['qty',t('qty'),'number',preset.qty || 0], ['salesOrderId',t('relatedOrder'),'select',preset.salesOrderId || '', salesOrderMovementOptions(preset.sku)], ['note',t('note'),'text',preset.note || '']
  ]) + `<div class="wide stock-hint" id="movementStockHint"></div>`, () => {
    const data = numeric(readForm(['date','branchId','sku','type','qty','salesOrderId','note']), ['qty']);
    const dateError = validateTodayEntryDate(data.date);
    if (dateError) return alert(dateError);
    if (data.type !== 'out') data.salesOrderId = '';
    const product = state.products.find(p => p.sku === data.sku);
    const currentQty = Number((state.branchInventory || []).find(row => row.sku === data.sku && row.branchId === data.branchId)?.qty ?? product?.qty ?? 0);
    if (data.qty <= 0) return alert(lang === 'zh' ? '数量必须大于 0。' : 'Quantity must be greater than 0.');
    if (data.type === 'out' && !data.salesOrderId) return alert(lang === 'zh' ? '出库必须关联零售/批发订单。没有订单不允许出货。' : 'Stock-out must be linked to a retail / wholesale order.');
    if (data.type === 'out' && data.qty > currentQty) {
      return alert(`${t('overStockOut')}：${data.sku} ${t('currentStock')} ${currentQty}，${t('out')} ${data.qty}`);
    }
    return saveRecord('movements', null, data);
  });
  setupMovementStockGuard();
}

function openStockIn(preset = {}) {
  openModal(lang === 'zh' ? '新增入库单' : 'New Stock-in Record', formHtml([
    ['date',t('date'),'date',today()],
    ['branchId',lang === 'zh' ? '入库分店' : 'Receiving branch','select',preset.branchId || (inventoryBranchFilter !== 'all' ? inventoryBranchFilter : '') || defaultBranchId(),branchOptions(false)],
    ['sku','SKU','select',preset.sku || state.products[0]?.sku || '', state.products.map(product => [product.sku, `${product.sku} · ${product.name || ''}`])],
    ['qty',t('qty'),'number',preset.qty || 0],
    ['note',t('note'),'textarea',preset.note || '',null,'wide']
  ]), () => {
    const data = numeric(readForm(['date','branchId','sku','qty','note']), ['qty']);
    data.type = 'in';
    data.salesOrderId = '';
    const dateError = validateTodayEntryDate(data.date);
    if (dateError) return alert(dateError);
    if (data.qty <= 0) return alert(lang === 'zh' ? '入库数量必须大于 0。' : 'Stock-in quantity must be greater than 0.');
    return saveRecord('movements', null, data);
  });
}

function openMovementForSku(sku, type = 'in', qty = 1) {
  if (type === 'in') return openStockIn({
    sku,
    qty,
    note: lang === 'zh' ? '低库存补货入库' : 'Low-stock replenishment'
  });
  openMovement({
    sku,
    type,
    qty,
    note: type === 'in' ? (lang === 'zh' ? '库存报警补货' : 'Stock alert restock') : ''
  });
}

function openWorkshopMovement(type = 'transfer') {
  const movementType = type === 'consume' ? 'consume' : 'transfer';
  if (movementType === 'consume') return openWorkshopConsumeBatch();
  openModal(
    movementType === 'transfer' ? t('workshopTransfer') : t('workshopConsume'),
    formHtml([
      ['date',t('date'),'date',today()],
      ['branchId',lang === 'zh' ? '领料分店' : 'Branch','select',(inventoryBranchFilter !== 'all' ? inventoryBranchFilter : '') || defaultBranchId(),branchOptions(false)],
      ['sku','SKU','workshopSkuSearch',''],
      ['type',t('type'),'select',movementType,[['transfer',t('workshopTransfer')],['consume',t('workshopConsume')]]],
      ['qty',t('qtyMeters'),'number',0],
      ['operator',t('operator'),'text',user?.name || ''],
      ['jobCustomer',t('workshopUsage'),'text',''],
      ['note',t('note'),'textarea','', null, 'wide']
    ]) + `<div class="wide stock-hint" id="workshopStockHint"></div>`,
    () => {
      const data = numeric(readForm(['date','branchId','sku','type','qty','operator','jobCustomer','note']), ['qty']);
      const dateError = validateTodayEntryDate(data.date);
      if (dateError) return alert(dateError);
      if (!data.sku) return alert(lang === 'zh' ? '请先选择 SKU。' : 'Choose a SKU first.');
      const product = state.products.find(p => p.sku === data.sku);
      if (!product) return alert(lang === 'zh' ? '找不到这个 SKU。' : 'Cannot find this SKU.');
      if (data.qty <= 0) return alert(lang === 'zh' ? '数量必须大于 0。' : 'Quantity must be greater than 0.');
      const availableQty = data.type === 'transfer' ? Number((state.branchInventory || []).find(row => row.sku === data.sku && row.branchId === data.branchId)?.qty ?? 0) : workshopStockQty(data.sku, data.branchId);
      if (data.qty > availableQty) {
        const label = data.type === 'transfer' ? t('mainWarehouseStock') : t('workshopCurrentStock');
        const availableUnit = data.type === 'transfer' ? (product.unit || '') : t('meter');
        return alert(`${label} ${availableQty} ${availableUnit}，${t('qtyMeters')} ${data.qty} ${t('meter')}`);
      }
      return saveRecord('workshopMovements', null, data);
    }
  );
  setupWorkshopSkuSearch();
  setupWorkshopStockGuard();
}

function workshopConsumeLineRowHtml(line = {}) {
  return `<tr class="workshop-consume-line">
    <td><div class="sku-search workshop-line-sku-search">
      <input class="workshop-line-sku" type="hidden" value="${escapeHtml(line.sku || '')}" />
      <input class="workshop-line-sku-search-input" type="text" value="${escapeHtml(workshopSkuSearchLabel(line.sku || ''))}" autocomplete="off" placeholder="${lang === 'zh' ? '输入 SKU / 名称 / 关键词搜索' : 'Search SKU / name / keyword'}" oninput="renderWorkshopConsumeLineSkuResults(this)" onfocus="renderWorkshopConsumeLineSkuResults(this)" />
      <div class="sku-search-results workshop-line-sku-results"></div>
    </div></td>
    <td><input class="workshop-line-qty" type="number" min="0.1" step="0.1" value="${escapeHtml(line.qty ?? 0)}" oninput="updateWorkshopConsumeLines()" /></td>
    <td class="workshop-line-stock">—</td>
    <td><button class="btn sales-line-remove" type="button" onclick="removeWorkshopConsumeLine(this)" title="${lang === 'zh' ? '删除这行' : 'Remove line'}">×</button></td>
  </tr>`;
}

function renderWorkshopConsumeLineSkuResults(input) {
  const wrapper = input?.closest('.workshop-line-sku-search');
  const results = wrapper?.querySelector('.workshop-line-sku-results');
  if (!results) return;
  const query = String(input.value || '').trim().toLowerCase();
  const options = (state.products || []).filter(product => !isCustomPrintedFilmSku(product.sku)).filter(product => !query || salesOrderSkuSearchText(product).includes(query)).slice(0, 40);
  results.innerHTML = options.length ? options.map(product => `<button type="button" class="sku-result" data-workshop-line-sku="${escapeHtml(product.sku)}" onmousedown="event.preventDefault(); selectWorkshopConsumeLineSku(this)"><strong>${escapeHtml(product.sku)}</strong><span>${escapeHtml(product.name || '')}</span><small>${escapeHtml(product.category || product.unit || '')}</small></button>`).join('') : `<div class="sku-result-empty">${lang === 'zh' ? '没有找到匹配商品' : 'No matching item'}</div>`;
  const rect = input.getBoundingClientRect();
  const desiredHeight = Math.min(270, Math.max(92, options.length * 48));
  const roomBelow = window.innerHeight - rect.bottom - 12;
  const showAbove = roomBelow < Math.min(150, desiredHeight) && rect.top > roomBelow;
  results.style.position = 'fixed';
  results.style.left = `${Math.max(8, rect.left)}px`;
  results.style.right = 'auto';
  results.style.width = `${Math.min(rect.width, window.innerWidth - Math.max(8, rect.left) - 8)}px`;
  results.style.top = showAbove ? `${Math.max(8, rect.top - desiredHeight - 5)}px` : `${rect.bottom + 5}px`;
  results.style.maxHeight = `${showAbove ? Math.min(desiredHeight, rect.top - 13) : Math.min(desiredHeight, roomBelow)}px`;
  results.style.zIndex = '160';
  results.classList.add('open');
}

function selectWorkshopConsumeLineSku(button) {
  const wrapper = button.closest('.workshop-line-sku-search');
  const sku = button.dataset.workshopLineSku || '';
  const hidden = wrapper?.querySelector('.workshop-line-sku');
  const search = wrapper?.querySelector('.workshop-line-sku-search-input');
  if (hidden) hidden.value = sku;
  if (search) search.value = workshopSkuSearchLabel(sku);
  wrapper?.querySelector('.workshop-line-sku-results')?.classList.remove('open');
  updateWorkshopConsumeLines();
}

function addWorkshopConsumeLine(line = {}) {
  document.getElementById('workshopConsumeLines')?.insertAdjacentHTML('beforeend', workshopConsumeLineRowHtml(line));
  updateWorkshopConsumeLines();
}

function removeWorkshopConsumeLine(button) {
  const body = document.getElementById('workshopConsumeLines');
  if (!body) return;
  if (body.querySelectorAll('.workshop-consume-line').length <= 1) return alert(lang === 'zh' ? '消耗单至少保留一行膜料。' : 'Keep at least one film line.');
  button.closest('.workshop-consume-line')?.remove();
  updateWorkshopConsumeLines();
}

function readWorkshopConsumeLines() {
  return [...document.querySelectorAll('#workshopConsumeLines .workshop-consume-line')].map(row => ({ sku: row.querySelector('.workshop-line-sku')?.value || '', qty: Number(row.querySelector('.workshop-line-qty')?.value || 0) }));
}

function selectedWorkshopJobBranchId() {
  const jobId = document.getElementById('jobId')?.value || '';
  const job = (state.jobs || []).find(item => item.id === jobId);
  return job?.branchId || '';
}

function updateWorkshopConsumeLines() {
  const type = document.getElementById('type')?.value || 'consume';
  const branchId = selectedWorkshopJobBranchId();
  const totals = new Map();
  readWorkshopConsumeLines().forEach(line => totals.set(line.sku, Number(totals.get(line.sku) || 0) + line.qty));
  document.querySelectorAll('#workshopConsumeLines .workshop-consume-line').forEach(row => {
    const sku = row.querySelector('.workshop-line-sku')?.value || '';
    const product = state.products.find(item => item.sku === sku);
    const available = type === 'transfer'
      ? Number((state.branchInventory || []).find(item => item.sku === sku && item.branchId === branchId)?.qty || 0)
      : workshopStockQty(sku, branchId);
    const requested = Number(totals.get(sku) || 0);
    const output = row.querySelector('.workshop-line-stock');
    if (output) output.innerHTML = sku ? `${available.toLocaleString()} ${type === 'transfer' ? escapeHtml(product?.unit || '') : t('meter')}${requested > available ? `<small class="workshop-line-over">${lang === 'zh' ? `本单共 ${requested}` : `Order total ${requested}`}</small>` : ''}` : '—';
  });
}

async function saveWorkshopMovementBatch(data) {
  try {
    state = await api('/api/workshop-movements/batch', { method: 'POST', body: JSON.stringify(data) });
    broadcastDataChange(); closeModal(); render();
  } catch (err) { alert(err.message); }
}

function openWorkshopConsumeBatch() {
  const jobOptions = [['', lang === 'zh' ? '请选择施工单' : 'Select a job'], ...(state.jobs || []).filter(job => !job.deletedAt && !['取消', '无效'].includes(job.status)).map(job => [job.id, `${job.date || ''} · ${job.customer || ''} · ${job.vehicle || ''}`])];
  const fields = [['date',t('date'),'date',today()], ['type',t('type'),'select','consume',[['consume',t('workshopConsume')]]], ['operator',t('operator'),'text',user?.name || ''], ['jobId',lang === 'zh' ? '关联施工单' : 'Linked job','select','',jobOptions], ['jobCustomer',t('workshopUsage'),'text',''], ['note',t('note'),'textarea','', null, 'wide']];
  const lines = `<div class="sales-order-lines workshop-consume-lines wide"><div class="sales-order-lines-head"><strong>${lang === 'zh' ? '膜料明细' : 'Film details'}</strong><button class="btn" type="button" onclick="addWorkshopConsumeLine()">+ ${lang === 'zh' ? '新增一行' : 'Add line'}</button></div><div class="table-wrap"><table class="sales-lines-table workshop-consume-table"><thead><tr><th>SKU</th><th>${t('qtyMeters')}</th><th>${lang === 'zh' ? '可用库存' : 'Available'}</th><th></th></tr></thead><tbody id="workshopConsumeLines">${workshopConsumeLineRowHtml()}</tbody></table></div><div class="stock-hint">${lang === 'zh' ? '同一个 SKU 填写多行时会自动合并数量；任意一行库存不足，整张单都不会保存。' : 'Duplicate SKUs are combined. If any item lacks stock, the whole batch is rejected.'}</div></div>`;
  openModal(t('workshopConsume'), formHtml(fields) + lines, () => {
    const data = readForm(['date','type','operator','jobId','jobCustomer','note']);
    data.branchId = selectedWorkshopJobBranchId();
    data.items = readWorkshopConsumeLines();
    const dateError = validateTodayEntryDate(data.date);
    if (dateError) return alert(dateError);
    if (data.type === 'consume' && !data.jobId) return alert(lang === 'zh' ? '施工消耗必须选择关联施工单。' : 'Workshop usage must be linked to a job.');
    if (!data.items.length || data.items.some(line => !line.sku)) return alert(lang === 'zh' ? '每一行都必须选择 SKU。' : 'Choose a SKU for every line.');
    if (data.items.some(line => line.qty <= 0)) return alert(lang === 'zh' ? '每一行数量都必须大于 0。' : 'Every quantity must be greater than 0.');
    const totals = new Map();
    data.items.forEach(line => totals.set(line.sku, Number(totals.get(line.sku) || 0) + line.qty));
    for (const [sku, qty] of totals) {
      const product = state.products.find(item => item.sku === sku);
      if (!product) return alert(lang === 'zh' ? `找不到 SKU：${sku}` : `Cannot find SKU: ${sku}`);
      const available = workshopStockQty(sku, data.branchId);
      if (qty > available) return alert(`${sku}：${data.type === 'transfer' ? t('mainWarehouseStock') : t('workshopCurrentStock')} ${available}，${lang === 'zh' ? '本单数量' : 'Batch quantity'} ${qty}`);
    }
    return saveWorkshopMovementBatch(data);
  });
  document.getElementById('type')?.addEventListener('change', updateWorkshopConsumeLines);
  document.getElementById('jobId')?.addEventListener('change', updateWorkshopConsumeLines);
  document.getElementById('workshopConsumeLines')?.addEventListener('focusout', event => { if (event.target.matches('.workshop-line-sku-search-input')) setTimeout(() => event.target.closest('.workshop-line-sku-search')?.querySelector('.workshop-line-sku-results')?.classList.remove('open'), 120); });
  updateWorkshopConsumeLines();
}

function openProspect(id, collection = 'prospects') {
  prospectFormExistingSelection = null;
  const item = (state[collection] || []).find(x => x.id === id) || {
    date: today(),
    source: 'Yelp',
    customer: '',
    phone: '',
    vehicle: '',
    need: '',
    service: 'tint',
    appointmentDate: '',
    appointmentTime: '',
    ownerId: (state.customerServiceReps || [])[0]?.id || '',
    ownerName: '',
    intentLevel: '高意向',
    status: '新意向',
    chatContext: '',
    chatTranslation: '',
    intentReason: '',
    conversationMessages: [],
    note: ''
  };
  const isNewCustomerConversation = collection === 'customerConversations' && !id;
  const mainFields = [
    ['date',t('date'),'date',item.date],
    ['source',t('source'),'select',item.source || 'Yelp', leadSourceOptions()],
    ['customer',isNewCustomerConversation ? `${t('customer')} *` : t('customer'),'text',item.customer],
    ['phone',lang === 'zh' ? '电话' : 'Phone','text',item.phone],
    ['vehicle',t('vehicle'),'text',item.vehicle],
    ['need',t('vehicleNeed'),'text',item.need],
    ['service',t('service'),'select',item.service || 'tint', serviceOptions()],
    ['appointmentDate',t('appointmentDate'),'date',item.appointmentDate || ''],
    ['appointmentTime',t('appointmentTime'),'time',item.appointmentTime || ''],
    ['ownerId',t('contactOwner'),'select',item.ownerId || '', customerServiceOptions()],
    ['intentLevel',t('intentLevel'),'select',normalizeProspectIntentValue(item.intentLevel || '高意向'), prospectIntentOptions()],
    ['status',t('prospectStatus'),'select',item.status || '新意向', prospectStatusOptions()]
  ];
  const detailFields = [
    ['intentReason',lang === 'zh' ? '意向判断' : 'Intent Reason','textarea',item.intentReason || '', null, 'wide raw-conversation-field'],
    ['chatContext',lang === 'zh' ? '原始聊天记录' : 'Raw Conversation','textarea',item.chatContext || '', null, 'wide raw-conversation-field'],
    ['chatTranslation',lang === 'zh' ? '中文整理' : 'Chinese Summary','textarea',item.chatTranslation || '', null, 'wide raw-conversation-field'],
    ['note',t('note'),'textarea',item.note || '', null, 'wide']
  ];
  const conversationPanel = `<div id="prospectDialogConversation" class="wide prospect-dialog-section">${prospectConversationPreview(item)}</div>`;
  const recordLabel = collection === 'customerConversations' ? (lang === 'zh' ? '客户交流' : 'Customer Conversation') : (lang === 'zh' ? '预约到店客户' : 'Appointment / Arrival Customer');
  const existingCustomerPicker = isNewCustomerConversation ? existingCustomerPickerHtml() : '';
  openModal(id ? `${lang === 'zh' ? '编辑' : 'Edit'} ${recordLabel}` : `${lang === 'zh' ? '新增' : 'New'} ${recordLabel}`, existingCustomerPicker + formHtml(mainFields) + conversationPanel + formHtml(detailFields), () => {
    const data = readForm(['date','source','customer','phone','vehicle','need','service','appointmentDate','appointmentTime','ownerId','intentLevel','status','intentReason','chatContext','chatTranslation','note']);
    const rep = (state.customerServiceReps || []).find(x => x.id === data.ownerId);
    data.ownerName = rep ? rep.name : '';
    data.customer = String(data.customer || '').trim();
    data.conversationMessages = prospectFormExistingSelection?.conversationMessages || item.conversationMessages || [];
    ['importSource','sourceDevice','externalId','profileUrl','createdAt','importedAt'].forEach(key => {
      const sourceValue = prospectFormExistingSelection?.[key] || item[key];
      if (sourceValue) data[key] = sourceValue;
    });
    if (isNewCustomerConversation && !data.customer) return alert(lang === 'zh' ? '新增客户必须填写客户姓名，不能只填写电话。' : 'Customer name is required for a new customer.');
    if (!data.customer && !data.phone) return alert(lang === 'zh' ? '客户姓名或电话至少填写一个。' : 'Please enter at least a customer name or phone.');
    return saveRecord(collection, id, data, {
      openSavedCustomer: isNewCustomerConversation,
      selectedCustomer: prospectFormExistingSelection
    });
  });
  if (isNewCustomerConversation) {
    const customerInput = document.getElementById('customer');
    if (customerInput) {
      customerInput.required = true;
      customerInput.setAttribute('aria-required', 'true');
    }
    customerInput?.focus({ preventScroll: true });
  }
  const jobAction = document.getElementById('modalHeaderAction');
  const existingJob = collection === 'prospects' && id
    ? (state.jobs || []).find(job => job.id === item.convertedJobId || job.sourceProspectId === item.id)
    : null;
  const canOpenJob = existingJob ? hasPerm('jobsEdit') : hasPerm('jobsCreate');
  if (jobAction && collection === 'prospects' && id && canOpenJob) {
    jobAction.hidden = false;
    jobAction.textContent = existingJob
      ? (lang === 'zh' ? '编辑施工单' : 'Edit job')
      : (lang === 'zh' ? '创建施工单' : 'Create job');
    jobAction.onclick = () => openJobFromProspect(item.id);
  }
}

function existingCustomerLookupEntries() {
  const rows = [
    ...(state.customerConversations || []).map(item => ({ ...item, _collection: 'customerConversations' })),
    ...(state.prospects || []).map(item => ({ ...item, _collection: 'prospects' })),
    ...(state.jobs || []).map(item => ({
      ...item,
      customer: item.customer || item.customerName || '',
      phone: item.phone || item.customerPhone || '',
      vehicle: item.vehicle || [item.vehicleYear, item.vehicleMake, item.vehicleModel].filter(Boolean).join(' '),
      _collection: 'jobs'
    })),
    ...(state.warranties || []).map(item => ({
      ...item,
      customer: item.customer || item.customerName || '',
      phone: item.phone || item.customerPhone || '',
      vehicle: item.vehicle || [item.vehicleYear, item.vehicleMake, item.vehicleModel].filter(Boolean).join(' '),
      _collection: 'warranties'
    }))
  ].filter(item => String(item.customer || '').trim());
  const grouped = new Map();
  rows.forEach(item => {
    const sourcePriority = ({ customerConversations: 4, prospects: 3, jobs: 2, warranties: 1 })[item._collection] || 0;
    const phoneKey = customerPhoneMatchKey(item.phone || '');
    const nameKey = normalizeCustomerLookupText(item.customer || '');
    const vehicleKey = normalizeCustomerLookupText(item.vehicle || '');
    const identity = phoneKey ? `phone:${phoneKey}` : `name:${nameKey}|vehicle:${vehicleKey}`;
    if (!identity || identity === 'name:|vehicle:') return;
    const existing = grouped.get(identity);
    const activityAt = String(item.updatedAt || item.importedAt || item.createdAt || item.date || '');
    if (!existing) {
      grouped.set(identity, {
        key: identity,
        customer: String(item.customer || '').trim(),
        phone: String(item.phone || '').trim(),
        vehicle: String(item.vehicle || '').trim(),
        historyCount: 1,
        messageCount: Array.isArray(item.conversationMessages) ? item.conversationMessages.length : 0,
        latestAt: activityAt,
        sourcePriority,
        item
      });
      return;
    }
    existing.historyCount += 1;
    existing.messageCount += Array.isArray(item.conversationMessages) ? item.conversationMessages.length : 0;
    existing.customer ||= String(item.customer || '').trim();
    existing.phone ||= String(item.phone || '').trim();
    existing.vehicle ||= String(item.vehicle || '').trim();
    if (sourcePriority > existing.sourcePriority
      || (sourcePriority === existing.sourcePriority && activityAt > existing.latestAt)
      || (!existing.item.conversationMessages?.length && item.conversationMessages?.length)) {
      existing.latestAt = activityAt;
      existing.sourcePriority = sourcePriority;
      existing.item = { ...item, customer: existing.customer, phone: existing.phone, vehicle: existing.vehicle };
    }
  });
  return [...grouped.values()].sort((a, b) => b.latestAt.localeCompare(a.latestAt));
}

function existingCustomerPickerHtml() {
  return `<section class="existing-customer-picker wide">
    <div class="existing-customer-picker-head">
      <div><strong>${lang === 'zh' ? '查找现有客户' : 'Find an existing customer'}</strong><small>${lang === 'zh' ? '按姓名、电话或车型搜索；选择后会自动带入客户资料和历史记录。' : 'Search by name, phone, or vehicle. Selecting a customer fills their profile and history.'}</small></div>
      <button class="btn" type="button" onclick="clearExistingCustomerSelection()">${lang === 'zh' ? '按新客户录入' : 'Enter as new'}</button>
    </div>
    <div class="existing-customer-search-wrap" onfocusout="if (!this.contains(event.relatedTarget)) this.querySelector('#existingCustomerSearchResults').classList.remove('open')">
      <input id="existingCustomerSearch" type="search" autocomplete="off" placeholder="${lang === 'zh' ? '输入姓名、电话或车型…' : 'Name, phone, or vehicle…'}" oninput="renderExistingCustomerSearch(this.value)" onfocus="renderExistingCustomerSearch(this.value)" onkeydown="handleExistingCustomerSearchKey(event)">
      <div id="existingCustomerSearchResults" class="existing-customer-search-results"></div>
    </div>
    <div id="existingCustomerSelection" class="existing-customer-selection">${lang === 'zh' ? '尚未选择现有客户；可继续手动新增。' : 'No existing customer selected; you can continue entering a new customer.'}</div>
  </section>`;
}

function renderExistingCustomerSearch(query = '') {
  const results = document.getElementById('existingCustomerSearchResults');
  if (!results) return;
  const keyword = normalizeCustomerLookupText(query);
  const rows = existingCustomerLookupEntries().filter(row => !keyword || normalizeCustomerLookupText([
    row.customer, row.phone, row.vehicle, row.item.need, row.item.service, row.item.note
  ].join(' ')).includes(keyword)).slice(0, 12);
  results.innerHTML = rows.length ? rows.map((row, index) => `<button type="button" class="existing-customer-result${index === 0 ? ' active' : ''}" data-customer-key="${escapeHtml(row.key)}" onmousedown="event.preventDefault()" onclick="selectExistingCustomerForProspect(this.dataset.customerKey)">
    <span><strong>${escapeHtml(row.customer)}</strong><small>${escapeHtml([row.phone, row.vehicle].filter(Boolean).join(' · ') || (lang === 'zh' ? '暂无电话和车型' : 'No phone or vehicle'))}</small></span>
    <em>${lang === 'zh' ? `${row.historyCount} 条资料 · ${row.messageCount} 条消息` : `${row.historyCount} records · ${row.messageCount} messages`}</em>
  </button>`).join('') : `<div class="existing-customer-empty">${lang === 'zh' ? '没有找到现有客户，可继续手动新增。' : 'No existing customer found. Continue entering a new customer.'}</div>`;
  results.classList.add('open');
}

function handleExistingCustomerSearchKey(event) {
  if (event.key === 'Escape') return document.getElementById('existingCustomerSearchResults')?.classList.remove('open');
  if (event.key !== 'Enter') return;
  event.preventDefault();
  document.querySelector('#existingCustomerSearchResults.open .existing-customer-result.active')?.click();
}

function setProspectFormField(id, value) {
  const field = document.getElementById(id);
  if (field && value !== undefined && value !== null && String(value) !== '') field.value = String(value);
}

function selectExistingCustomerForProspect(key) {
  const row = existingCustomerLookupEntries().find(entry => entry.key === key);
  if (!row) return;
  const item = row.item;
  prospectFormExistingSelection = { ...item, _lookupKey: key, _collection: item._collection };
  setProspectFormField('customer', row.customer);
  setProspectFormField('phone', row.phone);
  setProspectFormField('vehicle', row.vehicle);
  ['source','need','service','ownerId','intentLevel','intentReason','chatContext','chatTranslation','note'].forEach(id => setProspectFormField(id, item[id]));
  const selection = document.getElementById('existingCustomerSelection');
  if (selection) selection.innerHTML = `<strong>✓ ${escapeHtml(row.customer)}</strong><span>${escapeHtml([row.phone, row.vehicle].filter(Boolean).join(' · '))}</span><small>${lang === 'zh' ? `已带入 ${row.historyCount} 条历史资料和 ${row.messageCount} 条交流消息；保存后会打开此客户。` : `${row.historyCount} history records and ${row.messageCount} messages loaded. The saved customer will open next.`}</small>`;
  const search = document.getElementById('existingCustomerSearch');
  if (search) search.value = row.customer;
  const conversation = document.getElementById('prospectDialogConversation');
  if (conversation) conversation.innerHTML = prospectConversationPreview(item);
  document.getElementById('existingCustomerSearchResults')?.classList.remove('open');
}

function clearExistingCustomerSelection() {
  prospectFormExistingSelection = null;
  ['customer','phone','vehicle','need','intentReason','chatContext','chatTranslation','note'].forEach(id => {
    const field = document.getElementById(id);
    if (field) field.value = '';
  });
  const search = document.getElementById('existingCustomerSearch');
  if (search) search.value = '';
  const selection = document.getElementById('existingCustomerSelection');
  if (selection) selection.textContent = lang === 'zh' ? '已切换为手动新增客户；客户姓名为必填。' : 'Switched to a new customer. Customer name is required.';
  const conversation = document.getElementById('prospectDialogConversation');
  if (conversation) conversation.innerHTML = prospectConversationPreview({ conversationMessages: [] });
  document.getElementById('existingCustomerSearchResults')?.classList.remove('open');
  document.getElementById('customer')?.focus();
}

function openLead(id) {
  const item = (state.leads || []).find(x => x.id === id) || {
    date: today(),
    branchId: defaultBranchId(),
    source: 'Yelp',
    leadType: 'online',
    customerType: 'toc',
    saleType: 'install',
    customer: '',
    phone: '',
    service: 'tint',
    repId: (state.customerServiceReps || [])[0]?.id || '',
    status: '新客资',
    quote: 0,
    soldAmount: 0,
    note: ''
  };
  openModal(id ? (lang === 'zh' ? '编辑客资' : 'Edit Lead') : (lang === 'zh' ? '新增客资' : 'New Lead'), formHtml([
    ['date',t('date'),'date',item.date],
    ['branchId',lang === 'zh' ? '所属分店' : 'Branch','select',item.branchId || '',branchOptions()],
    ['source',t('source'),'select',item.source, leadSourceOptions()],
    ['leadType',t('leadType'),'select',item.leadType || 'online', leadTypeOptions()],
    ['customerType',t('customerType'),'select',item.customerType || 'toc', customerTypeOptions()],
    ['saleType',t('saleType'),'select',item.saleType || 'install', saleTypeOptions()],
    ['customer',t('customer'),'text',item.customer],
    ['phone',lang === 'zh' ? '电话' : 'Phone','text',item.phone],
    ['service',t('service'),'select',item.service, serviceOptions()],
    ['repId',t('customerService'),'select',item.repId || '', customerServiceOptions()],
    ['status',t('leadStatus'),'select',item.status, leadStatusOptions()],
    ['quote',`${t('quote')} $`,'number',item.quote],
    ['soldAmount',`${t('soldAmount')} $`,'number',item.soldAmount],
    ['note',t('note'),'textarea',item.note, null, 'wide']
  ]), () => {
    const data = numeric(readForm(['date','branchId','source','leadType','customerType','saleType','customer','phone','service','repId','status','quote','soldAmount','note']), ['quote','soldAmount']);
    if (!id) {
      const dateError = validateTodayEntryDate(data.date);
      if (dateError) return alert(dateError);
    }
    return saveRecord('leads', id, data);
  });
}

function openCustomerServiceRep(id) {
  const item = (state.customerServiceReps || []).find(x => x.id === id) || { name: '', role: '前台', plan: 'onlineTier', invitePay: 0, closePay: 0, arrivalTarget: 20, closeTarget: 50, minCloseAmount: 10000, ruleDetail: '', note: '', active: true };
  openModal(id ? (lang === 'zh' ? '编辑客服提成' : 'Edit Rep Commission') : (lang === 'zh' ? '新增客服提成' : 'New Rep Commission'), formHtml([
    ['name',t('name'),'text',item.name],
    ['role',t('role'),'text',item.role],
    ['plan',t('commissionPlan'),'select',item.plan || 'onlineTier', commissionPlanOptions()],
    ['invitePay',`${t('inviteCommission')} $`,'number',item.invitePay],
    ['closePay',`${t('closeCommission')} $`,'number',item.closePay],
    ['arrivalTarget',`${t('arrivalRate')} ${t('target')} %`,'number',item.arrivalTarget || 20],
    ['closeTarget',`${t('closeRate')} ${t('target')} %`,'number',item.closeTarget || 50],
    ['minCloseAmount',`${lang === 'zh' ? '最低成交金额' : 'Minimum Sold Amount'} $`,'number',item.minCloseAmount || 10000],
    ['active',t('status'),'select',String(item.active !== false), [['true',t('enabled')],['false',t('disabled')]]],
    ['ruleDetail',lang === 'zh' ? '规则细则' : 'Rule Detail','textarea',item.ruleDetail || '', null, 'wide'],
    ['note',t('note'),'textarea',item.note || '', null, 'wide']
  ]), () => {
    const data = numeric(readForm(['name','role','plan','invitePay','closePay','arrivalTarget','closeTarget','minCloseAmount','active','ruleDetail','note']), ['invitePay','closePay','arrivalTarget','closeTarget','minCloseAmount']);
    data.active = data.active === 'true';
    return saveRecord('customerServiceReps', id, data);
  });
}

function salesOrderLineRowHtml(line = {}) {
  return `<tr class="sales-order-line">
    <td><div class="sku-search sales-line-sku-search">
      <input class="sales-line-item" type="hidden" value="${escapeHtml(line.item || '')}" />
      <input class="sales-line-item-search" type="text" value="${escapeHtml(salesOrderSkuSearchLabel(line.item || ''))}" autocomplete="off" placeholder="${lang === 'zh' ? '输入型号 / SKU / 名称搜索' : 'Search model / SKU / name'}" />
      <div class="sku-search-results sales-line-sku-results"></div>
    </div></td>
    <td><input class="sales-line-price" type="number" min="0" step="0.01" value="${escapeHtml(line.unitPrice ?? 0)}" /></td>
    <td><input class="sales-line-qty" type="number" min="0.01" step="0.01" value="${escapeHtml(line.qty ?? 1)}" /></td>
    <td class="sales-line-total">${currency.format(Number(line.unitPrice || 0) * Number(line.qty || 0))}</td>
    <td><button class="btn sales-line-remove" type="button" onclick="removeSalesOrderLine(this)" title="${lang === 'zh' ? '删除这行' : 'Remove line'}">×</button></td>
  </tr>`;
}

function renderSalesOrderLineSkuResults(input) {
  const wrapper = input?.closest('.sales-line-sku-search');
  const results = wrapper?.querySelector('.sales-line-sku-results');
  if (!results) return;
  const query = String(input.value || '').trim().toLowerCase();
  const options = salesOrderSkuSearchOptions()
    .filter(product => !query || salesOrderSkuSearchText(product).includes(query))
    .slice(0, 40);
  results.innerHTML = options.length ? options.map(product => `
    <button type="button" class="sku-result" data-sales-line-sku="${escapeHtml(product.sku)}">
      <strong>${escapeHtml(product.sku)}</strong>
      <span>${escapeHtml(product.name || '')}</span>
      <small>${escapeHtml(product.category || product.unit || '')}</small>
    </button>
  `).join('') : `<div class="sku-result-empty">${lang === 'zh' ? '没有找到匹配型号' : 'No matching model'}</div>`;
  const rect = input.getBoundingClientRect();
  const desiredHeight = Math.min(270, Math.max(92, options.length * 48));
  const roomBelow = window.innerHeight - rect.bottom - 12;
  const showAbove = roomBelow < Math.min(150, desiredHeight) && rect.top > roomBelow;
  results.style.position = 'fixed';
  results.style.left = `${Math.max(8, rect.left)}px`;
  results.style.right = 'auto';
  results.style.width = `${Math.min(rect.width, window.innerWidth - Math.max(8, rect.left) - 8)}px`;
  results.style.top = showAbove ? `${Math.max(8, rect.top - desiredHeight - 5)}px` : `${rect.bottom + 5}px`;
  results.style.maxHeight = `${showAbove ? Math.min(desiredHeight, rect.top - 13) : Math.min(desiredHeight, roomBelow)}px`;
  results.style.zIndex = '160';
  results.classList.add('open');
}

function selectSalesOrderLineSku(button) {
  const wrapper = button.closest('.sales-line-sku-search');
  const row = button.closest('.sales-order-line');
  const sku = button.dataset.salesLineSku || '';
  const hidden = wrapper?.querySelector('.sales-line-item');
  const search = wrapper?.querySelector('.sales-line-item-search');
  if (hidden) hidden.value = sku;
  if (search) search.value = salesOrderSkuSearchLabel(sku);
  wrapper?.querySelector('.sales-line-sku-results')?.classList.remove('open');
  const product = salesOrderVirtualProduct(sku) || state.products.find(item => item.sku === sku);
  const price = row?.querySelector('.sales-line-price');
  const currentType = document.getElementById('type')?.value || '';
  if (price && product && !Number(price.value)) price.value = currentType.startsWith('wholesale') ? Number(product.wholesale || 0) : Number(product.price || 0);
  updateSalesOrderLinesTotal();
}

function addSalesOrderLine(line = {}) {
  document.getElementById('salesOrderLines')?.insertAdjacentHTML('beforeend', salesOrderLineRowHtml(line));
  updateSalesOrderLinesTotal();
}

function removeSalesOrderLine(button) {
  const body = document.getElementById('salesOrderLines');
  if (!body) return;
  if (body.querySelectorAll('.sales-order-line').length <= 1) return alert(lang === 'zh' ? '订单至少保留一行商品。' : 'Keep at least one item line.');
  button.closest('.sales-order-line')?.remove();
  updateSalesOrderLinesTotal();
}

function readSalesOrderLines() {
  return [...document.querySelectorAll('#salesOrderLines .sales-order-line')].map(row => ({
    item: row.querySelector('.sales-line-item')?.value || '',
    unitPrice: Number(row.querySelector('.sales-line-price')?.value || 0),
    qty: Number(row.querySelector('.sales-line-qty')?.value || 0)
  })).filter(line => line.item);
}

function updateSalesOrderLinesTotal() {
  document.querySelectorAll('#salesOrderLines .sales-order-line').forEach(row => {
    const price = Number(row.querySelector('.sales-line-price')?.value || 0);
    const qty = Number(row.querySelector('.sales-line-qty')?.value || 0);
    const total = row.querySelector('.sales-line-total');
    if (total) total.textContent = currency.format(price * qty);
  });
  const total = readSalesOrderLines().reduce((sum, line) => sum + line.qty * line.unitPrice, 0);
  const output = document.getElementById('salesOrderGrandTotal');
  if (output) output.textContent = currency.format(total);
}

function salesOrderPartyDetails(item = {}) {
  const parts = String(item.customerContact || '').split(/\s*[·;|]\s*/).map(value => value.trim()).filter(Boolean);
  const legacyEmail = parts.find(value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) || '';
  const legacyPhone = parts.find(value => value !== legacyEmail && String(value).replace(/\D/g, '').length >= 7) || '';
  const legacyRecipient = parts.find(value => value !== legacyEmail && value !== legacyPhone) || '';
  return {
    recipientName: String(item.recipientName || item.shippingAddress?.recipient || legacyRecipient || '').trim(),
    customerPhone: String(item.customerPhone || item.shippingAddress?.phone || legacyPhone || '').trim(),
    customerEmail: String(item.customerEmail || legacyEmail || '').trim()
  };
}

function portalCustomerOrderOptions(selectedId = '') {
  return [['', lang === 'zh' ? '自动识别客户账号' : 'Match dealer account automatically'], ...(state.portalCustomers || [])
    .filter(customer => customer.active !== false)
    .sort((a, b) => String(a.businessName || '').localeCompare(String(b.businessName || '')))
    .map(customer => [customer.id, `${customer.businessName || customer.contactName || customer.account}${customer.contactName && customer.contactName !== customer.businessName ? ` · ${customer.contactName}` : ''}${customer.account ? ` · ${customer.account}` : ''}`])];
}

function openSalesOrder(id) {
  const item = state.salesOrders.find(x => x.id === id) || { date: today(), branchId: defaultBranchId(), type: 'retail-us', customer: '', customerAddress: '', customerContact: '', recipientName: '', customerPhone: '', customerEmail: '', salesRep: '', preparedBy: user?.name || '', notes: '', item: '', qty: 1, unitPrice: 0, status: '待收款', shipping: '', trackingNo: '', paid: 0, paymentMethod: '' };
  const isShippedOrder = String(item.status || '').trim() === '已出库';
  const clientRequestId = String(item.clientRequestId || (!id ? `desktop-sales-order-${Date.now()}-${Math.random().toString(36).slice(2, 12)}` : ''));
  if (id && item.portalSource && (item.portalNew || item.portalCustomerUnread)) markPortalOrderRead(id);
  const lines = salesOrderLineItems(item);
  const editableSalesStatuses = salesStatusOptions().filter(option => {
    const value = Array.isArray(option) ? option[0] : option;
    return isShippedOrder ? value === '已出库' : value !== '已出库';
  });
  const editableBranchOptions = isShippedOrder
    ? branchOptions().filter(option => String(Array.isArray(option) ? option[0] : option) === String(item.branchId || ''))
    : branchOptions();
  const party = salesOrderPartyDetails(item);
  const fields = [
    ['orderNo',lang === 'zh' ? '订单号' : 'Order No.','readonly',item.orderNo || (lang === 'zh' ? '保存后自动生成' : 'Generated after saving')],
    ['date',t('date'),'date',item.date], ['branchId',lang === 'zh' ? '所属分店' : 'Branch','select',item.branchId || '',editableBranchOptions], ['type',t('type'),'select',item.type, salesOrderTypeOptions()],
    ['portalCustomerId',lang === 'zh' ? '关联B端客户账号' : 'Linked dealer account','select',item.portalCustomerId || '',portalCustomerOrderOptions(item.portalCustomerId)],
    ['salesRep',t('orderSalesRep'),'text',item.salesRep || ''], ['status',t('status'),'select',item.status, editableSalesStatuses], ['paid',`${t('paid')} $`,'number',item.paid],
    ['paymentMethod',t('paymentMethod'),'select',item.paymentMethod || '', paymentMethodOptions()],
    ['shipping',lang === 'zh' ? '配送方式' : 'Delivery method','text',item.shipping || ''],
    ['shippingCarrier',lang === 'zh' ? '物流公司' : 'Carrier','text',item.shippingCarrier || ''],
    ['trackingNo',lang === 'zh' ? '物流追踪单号' : 'Tracking number','text',item.trackingNo && item.trackingNo !== item.shipping ? item.trackingNo : ''],
    ['preparedBy',t('preparedBy'),'text',item.preparedBy || user?.name || ''],
    ['notes',lang === 'zh' ? '备注' : 'Notes','textarea',item.notes || '',null,'wide']
  ];
  const partyFields = `<section class="sales-order-party wide"><h4>${lang === 'zh' ? '客户与收货信息' : 'Customer & Recipient'}</h4><div class="sales-order-party-grid">
    <label><span>${lang === 'zh' ? '客户 / 公司名称' : 'Customer / Company'}</span><input id="customer" value="${escapeHtml(item.customer || '')}"></label>
    <label><span>${lang === 'zh' ? '收货人姓名' : 'Recipient name'}</span><input id="recipientName" value="${escapeHtml(party.recipientName)}"></label>
    <label><span>${lang === 'zh' ? '联系电话' : 'Phone'}</span><input id="customerPhone" type="tel" value="${escapeHtml(party.customerPhone)}"></label>
    <label><span>${lang === 'zh' ? '电子邮箱' : 'Email'}</span><input id="customerEmail" type="email" value="${escapeHtml(party.customerEmail)}"></label>
    <label class="sales-order-party-address"><span>${lang === 'zh' ? '收货地址' : 'Shipping address'}</span><input id="customerAddress" value="${escapeHtml(item.customerAddress || '')}"></label>
  </div></section>`;
  const lineTable = `<div class="sales-order-lines wide">
    <div class="sales-order-lines-head"><strong>${lang === 'zh' ? '商品明细' : 'Order Items'}</strong><button class="btn" type="button" onclick="addSalesOrderLine()">+ ${lang === 'zh' ? '新增一行' : 'Add line'}</button></div>
    <div class="table-wrap"><table class="sales-lines-table"><thead><tr><th>${lang === 'zh' ? '型号 / SKU' : 'Model / SKU'}</th><th>${lang === 'zh' ? '单价' : 'Unit price'}</th><th>${t('qty')}</th><th>${lang === 'zh' ? '小计' : 'Subtotal'}</th><th></th></tr></thead><tbody id="salesOrderLines">${(lines.length ? lines : [{}]).map(salesOrderLineRowHtml).join('')}</tbody></table></div>
    <div class="sales-order-grand-total">${lang === 'zh' ? '订单总价' : 'Order total'}：<strong id="salesOrderGrandTotal">${currency.format(0)}</strong></div>
  </div>`;
  const shippedEditNotice = isShippedOrder ? `<div class="wide notice warn"><strong>${lang === 'zh' ? '已出库订单安全修改' : 'Safe editing for shipped order'}</strong><br>${lang === 'zh' ? (user?.role === 'owner' ? '老板可以修改商品、数量、价格和资料。商品或数量变化时，系统会保留原出库记录，并自动生成库存差额补回或补扣流水。' : '只有老板可以修改已出库订单的商品或数量；原出库记录和库存流水会受到保护。') : (user?.role === 'owner' ? 'The owner may edit this order. Item changes retain the original shipment and create traceable inventory delta movements.' : 'Only the owner may change items or quantities on a shipped order.')}</div>` : '';
  openModal(
    id ? (lang === 'zh' ? '编辑零售/批发订单' : 'Edit Sales Order') : (lang === 'zh' ? '新增零售/批发订单' : 'New Sales Order'),
    formHtml(fields.slice(0, 4)) + partyFields + formHtml(fields.slice(4)) + shippedEditNotice + lineTable + portalOrderConversationHtml(item),
    () => {
      const data = numeric(readForm(['date','branchId','type','portalCustomerId','customer','recipientName','customerPhone','customerEmail','customerAddress','salesRep','status','paid','paymentMethod','shipping','shippingCarrier','trackingNo','preparedBy','notes']), ['paid']);
      data.customerContact = [data.recipientName, data.customerPhone, data.customerEmail].filter(Boolean).join(' · ');
      data.items = readSalesOrderLines();
      const first = data.items[0] || {};
      data.item = first.item || '';
      data.qty = Number(first.qty || 0);
      data.unitPrice = Number(first.unitPrice || 0);
      data.clientRequestId = clientRequestId;
      if (isShippedOrder) {
        data.status = '已出库';
        data.branchId = item.branchId;
      }
      if (!id) {
        const dateError = validateTodayEntryDate(data.date);
        if (dateError) return alert(dateError);
      }
      const error = validateSalesOrderFormData(data);
      if (error) return alert(error);
      return saveRecord('salesOrders', id, data);
    }
  );
  document.getElementById('salesOrderLines')?.addEventListener('input', updateSalesOrderLinesTotal);
  document.getElementById('salesOrderLines')?.addEventListener('focusin', event => {
    if (event.target.classList.contains('sales-line-item-search')) renderSalesOrderLineSkuResults(event.target);
  });
  document.getElementById('salesOrderLines')?.addEventListener('input', event => {
    if (!event.target.classList.contains('sales-line-item-search')) return;
    const wrapper = event.target.closest('.sales-line-sku-search');
    const hidden = wrapper?.querySelector('.sales-line-item');
    if (hidden) hidden.value = '';
    renderSalesOrderLineSkuResults(event.target);
  });
  document.getElementById('salesOrderLines')?.addEventListener('mousedown', event => {
    const button = event.target.closest('[data-sales-line-sku]');
    if (!button) return;
    event.preventDefault();
    selectSalesOrderLineSku(button);
  });
  document.getElementById('salesOrderLines')?.addEventListener('focusout', event => {
    if (!event.target.classList.contains('sales-line-item-search')) return;
    setTimeout(() => event.target.closest('.sales-line-sku-search')?.querySelector('.sales-line-sku-results')?.classList.remove('open'), 150);
  });
  document.getElementById('salesOrderLines')?.addEventListener('change', event => {
    updateSalesOrderLinesTotal();
  });
  updateSalesOrderLinesTotal();
}

const portalOrderPendingReplies = new Map();

function portalOrderConversationHtml(order) {
  if (!order.portalCustomerId) return '';
  const pending = portalOrderPendingReplies.get(order.id) || [];
  const messages = [...(order.portalMessages || []), ...pending].map(message => {
    const receipt = message.sender === 'staff'
      ? message.readState === 'read'
        ? `${lang === 'zh' ? '客户已读' : 'Read by customer'}${message.readAt ? ` · ${formatAppDateTime(message.readAt)}` : ''}`
        : message.readState === 'unread'
          ? (lang === 'zh' ? '客户未读' : 'Unread by customer')
          : (lang === 'zh' ? '历史消息，读取状态未记录' : 'Historical message; read status unavailable')
      : message.readState === 'read'
        ? (lang === 'zh' ? '客服已读' : 'Read by staff')
        : message.readState === 'unread'
          ? (lang === 'zh' ? '客服未读' : 'Unread by staff')
          : (lang === 'zh' ? '历史消息' : 'Historical message');
    const deleteButton = message.sender === 'staff' && message.id && !message.pending
      ? `<button class="portal-message-delete" type="button" title="${lang === 'zh' ? '双方删除这条消息' : 'Delete this message for both sides'}" onclick="deletePortalOrderMessage('${order.id}','${message.id}')">删除</button>`
      : '';
    return `<div class="portal-order-message ${message.sender === 'staff' ? 'staff' : 'customer'} ${message.pending ? 'pending' : ''} ${message.failed ? 'failed' : ''}"><div class="portal-message-head"><strong>${escapeHtml(message.senderName || (message.sender === 'staff' ? '客服' : '客户'))}</strong>${deleteButton}</div><div>${escapeHtml(message.text || '')}</div>${message.attachment ? `<a href="${escapeHtml(message.attachment.url || '')}" target="_blank">📎 ${escapeHtml(message.attachment.name || '附件')}</a>` : ''}<small>${message.pending ? (lang === 'zh' ? '正在发送…' : 'Sending…') : message.failed ? `${lang === 'zh' ? '发送失败' : 'Not sent'} · <button class="portal-message-retry" type="button" onclick="sendPortalOrderReply('${order.id}','${escapeHtml(message.clientMessageId)}')">${lang === 'zh' ? '重试' : 'Retry'}</button>` : `${formatAppDateTime(message.createdAt)} · <span class="portal-message-read-status ${message.readState === 'read' ? 'read' : 'unread'}">${receipt}</span>`}</small></div>`;
  }).join('');
  const receipts = (order.portalAttachments || []).map(file => `<a href="${escapeHtml(file.url || '')}" target="_blank">📎 ${escapeHtml(file.name || '客户附件')}</a>`).join(' ');
  return `<div class="wide portal-order-conversation"><h4>${lang === 'zh' ? '客户客户端沟通' : 'Customer portal conversation'}</h4>${order.customerDemand ? `<p><strong>${lang === 'zh' ? '客户需求：' : 'Request: '}</strong>${escapeHtml(order.customerDemand)}</p>` : ''}${receipts ? `<p>${receipts}</p>` : ''}<div class="portal-order-messages">${messages || `<p class="note">${lang === 'zh' ? '暂无留言' : 'No messages'}</p>`}</div><div class="portal-order-reply"><input id="portalOrderReply" placeholder="${lang === 'zh' ? '回复客户…' : 'Reply to customer…'}"><button class="btn" id="portalOrderReplyButton" type="button" onclick="sendPortalOrderReply('${order.id}')">${lang === 'zh' ? '发送回复' : 'Send'}</button></div></div>`;
}

async function markPortalOrderRead(id) {
  try { state = await api(`/api/portal-orders/${id}/read`, { method: 'POST', body: '{}' }); } catch {}
}

async function sendPortalOrderReply(id, retryId = '') {
  const input = document.getElementById('portalOrderReply');
  const pending = portalOrderPendingReplies.get(id) || [];
  const retry = retryId ? pending.find(message => message.clientMessageId === retryId) : null;
  const text = String(retry?.text || input?.value || '').trim(); if (!text) return;
  const clientMessageId = retryId || `staff-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const message = retry || { clientMessageId, sender: 'staff', senderName: user?.name || user?.email || (lang === 'zh' ? '客服' : 'Customer service'), text };
  message.pending = true; message.failed = false;
  if (!retry) pending.push(message);
  portalOrderPendingReplies.set(id, pending);
  if (input && !retry) input.value = '';
  openSalesOrder(id);
  const button = document.getElementById('portalOrderReplyButton'); if (button) button.disabled = true;
  try {
    state = await api(`/api/portal-orders/${id}/messages`, { method: 'POST', body: JSON.stringify({ text, clientMessageId }) });
    portalOrderPendingReplies.set(id, pending.filter(item => item.clientMessageId !== clientMessageId));
    closeModal(); render(); openSalesOrder(id);
  } catch (err) {
    message.pending = false; message.failed = true;
    openSalesOrder(id);
  }
}

async function deletePortalOrderMessage(orderId, messageId) {
  if (!confirm(lang === 'zh' ? '删除后客户和后台都不再看到这条消息。确定删除吗？' : 'Delete this message for both the customer and staff?')) return;
  try {
    state = await api(`/api/portal-orders/${encodeURIComponent(orderId)}/messages/${encodeURIComponent(messageId)}`, { method: 'DELETE' });
    closeModal(); render(); openSalesOrder(orderId);
  } catch (error) {
    alert(error.message || (lang === 'zh' ? '删除失败' : 'Unable to delete the message'));
  }
}

function portalCustomerMailboxMessageHtml(order, message) {
  const receipt = message.sender === 'staff'
    ? message.readState === 'read' ? (lang === 'zh' ? '客户已读' : 'Read by customer') : message.readState === 'unread' ? (lang === 'zh' ? '客户未读' : 'Unread by customer') : (lang === 'zh' ? '历史消息' : 'Historical message')
    : message.readState === 'read' ? (lang === 'zh' ? '客服已读' : 'Read by staff') : message.readState === 'unread' ? (lang === 'zh' ? '客服未读' : 'Unread by staff') : (lang === 'zh' ? '历史消息' : 'Historical message');
  const remove = message.sender === 'staff' && message.id ? `<button class="portal-message-delete" type="button" onclick="deletePortalCustomerMailboxMessage('${order.portalCustomerId}','${order.id}','${message.id}')">${lang === 'zh' ? '删除' : 'Delete'}</button>` : '';
  return `<div class="portal-order-message ${message.sender === 'staff' ? 'staff' : 'customer'}"><div class="portal-message-head"><strong>${escapeHtml(message.senderName || (message.sender === 'staff' ? '客服' : '客户'))}</strong>${remove}</div><div>${escapeHtml(message.text || '')}</div>${message.attachment ? `<a href="${escapeHtml(message.attachment.url || '')}" target="_blank">📎 ${escapeHtml(message.attachment.name || '附件')}</a>` : ''}<small>${formatAppDateTime(message.createdAt)} · <span class="portal-message-read-status ${message.readState === 'read' ? 'read' : 'unread'}">${receipt}</span></small></div>`;
}

function portalCustomerMailboxHtml(customer) {
  const orders = portalCustomerOrders(customer.id).filter(order => (order.portalMessages || []).length).sort((a, b) => String(b.updatedAt || b.date || '').localeCompare(String(a.updatedAt || a.date || '')));
  if (!orders.length) return `<div class="portal-customer-mailbox-empty"><span aria-hidden="true">✉</span><p>${lang === 'zh' ? '该客户目前没有聊天信息。' : 'This customer has no messages yet.'}</p></div>`;
  return `<div class="portal-customer-mailbox">${orders.map(order => `<section class="portal-customer-mailbox-thread"><header><div><small>${lang === 'zh' ? '订单' : 'Order'}</small><strong>${escapeHtml(order.orderNo || order.id || order.date || '')}</strong></div><span>${escapeHtml(order.date || '')} · ${escapeHtml(salesOrderItemsSummary(order) || '')}</span></header><div class="portal-order-messages">${(order.portalMessages || []).map(message => portalCustomerMailboxMessageHtml(order, message)).join('')}</div><div class="portal-order-reply"><input id="portalCustomerReply-${order.id}" placeholder="${lang === 'zh' ? '回复该客户…' : 'Reply to this customer…'}"><button class="btn" id="portalCustomerReplyButton-${order.id}" type="button" onclick="sendPortalCustomerMailboxReply('${customer.id}','${order.id}')">${lang === 'zh' ? '发送' : 'Send'}</button></div></section>`).join('')}</div>`;
}

async function openPortalCustomerMailbox(customerId, skipRead = false) {
  const customer = (state.portalCustomers || []).find(item => item.id === customerId);
  if (!customer) return;
  openModal(`${customer.businessName || customer.contactName || ''} · ${lang === 'zh' ? '客户信箱' : 'Customer Mailbox'}`, portalCustomerMailboxHtml(customer), closeModal);
  document.getElementById('modal')?.classList.add('portal-customer-mailbox-open');
  const save = document.getElementById('modalSave'); if (save) save.hidden = true;
  if (skipRead) return;
  const unreadOrders = portalCustomerOrders(customerId).filter(order => (order.portalMessages || []).some(message => message.sender === 'customer' && message.readState === 'unread'));
  if (!unreadOrders.length) return;
  for (const order of unreadOrders) await markPortalOrderRead(order.id);
  render();
  openPortalCustomerMailbox(customerId, true);
}

async function sendPortalCustomerMailboxReply(customerId, orderId) {
  const input = document.getElementById(`portalCustomerReply-${orderId}`), button = document.getElementById(`portalCustomerReplyButton-${orderId}`), text = String(input?.value || '').trim();
  if (!text) return;
  if (button) button.disabled = true;
  try {
    state = await api(`/api/portal-orders/${orderId}/messages`, { method: 'POST', body: JSON.stringify({ text, clientMessageId: `staff-mailbox-${Date.now()}-${Math.random().toString(36).slice(2, 9)}` }) });
    render();
    openPortalCustomerMailbox(customerId, true);
  } catch (error) {
    alert(error.message || (lang === 'zh' ? '发送失败' : 'Unable to send'));
    if (button) button.disabled = false;
  }
}

async function deletePortalCustomerMailboxMessage(customerId, orderId, messageId) {
  if (!confirm(lang === 'zh' ? '删除后客户和后台都不再看到这条消息。确定删除吗？' : 'Delete this message for both the customer and staff?')) return;
  try {
    state = await api(`/api/portal-orders/${encodeURIComponent(orderId)}/messages/${encodeURIComponent(messageId)}`, { method: 'DELETE' });
    render();
    openPortalCustomerMailbox(customerId, true);
  } catch (error) { alert(error.message || (lang === 'zh' ? '删除失败' : 'Unable to delete the message')); }
}

function openShipment(id) {
  const item = (state.shipments || []).find(x => x.id === id) || {
    method: 'ocean',
    branchId: defaultBranchId(),
    items: '',
    sku: '',
    qty: '',
    supplier: '',
    contact: '',
    trackingNo: '',
    shipFrom: 'China',
    departDate: today(),
    etaPort: '',
    etaLasVegas: '',
    arrivedDate: '',
    status: '在途',
    note: ''
  };
  openModal(id ? (lang === 'zh' ? '编辑在途货物' : 'Edit Inbound Shipment') : (lang === 'zh' ? '新增在途货物' : 'New Inbound Shipment'), formHtml([
    ['method',t('shipmentMethod'),'select',item.method, shipmentMethodOptions()],
    ['branchId',lang === 'zh' ? '最终到达分店' : 'Destination branch','select',item.branchId || '',branchOptions()],
    ['items',t('shipmentItems'),'text',item.items],
    ['sku',lang === 'zh' ? '入库 SKU（可搜索或手动填写）' : 'Inbound SKU (search or custom)','shipmentSkuSearch',item.sku || ''],
    ['qty',t('qty'),'text',item.qty],
    ['supplier',t('supplier'),'text',item.supplier],
    ['contact',lang === 'zh' ? '联系人/电话' : 'Contact / Phone','text',item.contact],
    ['trackingNo',t('trackingNo'),'text',item.trackingNo],
    ['shipFrom',t('shipFrom'),'text',item.shipFrom],
    ['departDate',t('departDate'),'date',item.departDate],
    ['etaPort',t('etaPort'),'date',item.etaPort],
    ['etaLasVegas',t('etaLasVegas'),'date',item.etaLasVegas],
    ['arrivedDate',t('arrivedDate'),'date',item.arrivedDate],
    ['status',t('status'),'select',item.status, shipmentStatusOptions()],
    ['note',t('note'),'textarea',item.note, null, 'wide']
  ]), () => {
    const data = readForm(['method','branchId','items','sku','qty','supplier','contact','trackingNo','shipFrom','departDate','etaPort','etaLasVegas','arrivedDate','status','note']);
    if (!data.items.trim()) return alert(lang === 'zh' ? '货物内容不能为空。' : 'Items are required.');
    return saveRecord('shipments', id, data);
  });
}

function openShipmentReceipt(id) {
  const shipment = (state.shipments || []).find(row => row.id === id);
  if (!shipment) return;
  const expectedQty = Number(shipment.qty);
  openModal(lang === 'zh' ? '确认收货并生成入库单' : 'Receive and Create Stock Receipt', formHtml([
    ['receiptTracking',t('trackingNo'),'text',shipment.trackingNo || ''],
    ['receiptSku',lang === 'zh' ? '型号 / SKU（可手动填写）' : 'Model / SKU (manual entry allowed)','text',shipment.sku || ''],
    ['receiptExpectedQty',lang === 'zh' ? '应到数量' : 'Expected quantity','number',Number.isFinite(expectedQty) ? expectedQty : ''],
    ['receiptActualQty',lang === 'zh' ? '实际收到数量' : 'Actual received quantity','number',Number.isFinite(expectedQty) ? expectedQty : ''],
    ['receiptNote',lang === 'zh' ? '收货备注 / 差异原因' : 'Receiving note / mismatch reason','textarea','',null,'wide']
  ]) + `<datalist id="shipmentSkuSuggestions">${(state.products || []).map(product => `<option value="${escapeHtml(product.sku)}">${escapeHtml(product.name || '')}</option>`).join('')}</datalist><div class="wide shipment-receive-warning">${lang === 'zh' ? '型号可以直接手动填写，也可以从已有型号建议中选择。新型号会自动建立库存档案；确认后按实收数量生成入库单并增加库存，不能重复收货。数量不一致时会同时生成异常单。' : 'Enter a model manually or choose an existing suggestion. New models create an inventory record automatically.'}</div>`, async () => {
    const sku = document.getElementById('receiptSku')?.value.trim() || '';
    const expected = Number(document.getElementById('receiptExpectedQty')?.value);
    const actual = Number(document.getElementById('receiptActualQty')?.value);
    const note = document.getElementById('receiptNote')?.value.trim() || '';
    if (!sku) return alert(lang === 'zh' ? '请填写入库型号 / SKU。' : 'Enter a model / SKU.');
    if (!Number.isFinite(expected) || expected < 0 || !Number.isFinite(actual) || actual < 0) return alert(lang === 'zh' ? '应到和实到数量必须是大于或等于 0 的数字。' : 'Quantities must be zero or greater.');
    if (expected !== actual && !note) return alert(lang === 'zh' ? '数量不一致时请填写差异原因。' : 'Enter a mismatch reason.');
    if (!confirm(lang === 'zh' ? `确认收货？\nSKU：${sku}\n应到：${expected}\n实到：${actual}\n\n确认后将立即生成入库单并更新库存。` : `Receive ${actual} of ${sku}?`)) return;
    try {
      const result = await api(`/api/shipments/${encodeURIComponent(id)}/receive`, { method: 'POST', body: JSON.stringify({ sku, expectedQty: expected, actualQty: actual, note }) });
      state = result.data;
      broadcastDataChange();
      closeModal();
      render();
      const newModelText = result.productCreated ? (lang === 'zh' ? ' 新型号已自动建立库存档案。' : ' A new inventory item was created.') : '';
      alert((result.exception
        ? (lang === 'zh' ? `收货完成，已生成入库单 ${result.receipt.receiptNo} 和异常单 ${result.exception.exceptionNo}。` : 'Receipt and exception created.')
        : (lang === 'zh' ? `收货完成，已生成入库单 ${result.receipt.receiptNo}，库存已更新。` : 'Receipt created and stock updated.')) + newModelText);
    } catch (err) { alert(err.message); }
  });
  const trackingInput = document.getElementById('receiptTracking');
  if (trackingInput) trackingInput.disabled = true;
  const skuInput = document.getElementById('receiptSku');
  if (skuInput) {
    skuInput.setAttribute('list', 'shipmentSkuSuggestions');
    skuInput.setAttribute('autocomplete', 'off');
    skuInput.placeholder = lang === 'zh' ? '例如：QD64' : 'e.g. QD64';
    skuInput.focus();
  }
}

function openSchedule(id) {
  const item = (state.schedules || []).find(x => x.id === id) || { date: today(), branchId: defaultBranchId(), employeeId: activeEmployeeOptions()[0]?.[0] || '', type: 'work', shift: '10:00-18:00', reason: '', note: '' };
  openModal(id ? (lang === 'zh' ? '编辑调休/排班' : 'Edit Schedule') : (lang === 'zh' ? '新增调休/排班' : 'New Schedule'), formHtml([
    ['date',t('date'),'date',item.date],
    ['branchId',lang === 'zh' ? '所属分店' : 'Branch','select',item.branchId || '',branchOptions()],
    ['employeeId',t('name'),'select',item.employeeId || '', activeEmployeeOptions()],
    ['type',t('scheduleType'),'select',item.type || 'work', scheduleTypeOptions()],
    ['shift',t('shift'),'text',item.shift || ''],
    ['reason',lang === 'zh' ? '原因' : 'Reason','text',item.reason || ''],
    ['note',t('note'),'textarea',item.note || '', null, 'wide']
  ]), () => {
    const data = readForm(['date','branchId','employeeId','type','shift','reason','note']);
    return saveRecord('schedules', id, data);
  });
}

function openExpense(id) {
  const item = (state.expenses || []).find(x => x.id === id) || { date: today(), branchId: defaultBranchId(), category: '房屋租金', vendor: '', adPlacement: '', adStartDate: '', adEndDate: '', amount: 0, recurring: true, note: '' };
  openModal(id ? (lang === 'zh' ? '编辑运营成本' : 'Edit Operating Cost') : (lang === 'zh' ? '新增运营成本' : 'New Operating Cost'), formHtml([
    ['date',t('date'),'date',item.date],
    ['branchId',lang === 'zh' ? '所属分店' : 'Branch','select',item.branchId || '',branchOptions()],
    ['category',t('expenseCategory'),'select',item.category, expenseCategories()],
    ['vendor',t('vendor'),'text',item.vendor],
    ['adPlacement',t('adPlacement'),'text',item.adPlacement || ''],
    ['adStartDate',t('adStartDate'),'date',item.adStartDate || ''],
    ['adEndDate',t('adEndDate'),'date',item.adEndDate || ''],
    ['amount',`${t('amount')} $`,'number',item.amount],
    ['recurring',t('recurring'),'select',String(Boolean(item.recurring)), [['true',lang === 'zh' ? '是' : 'Yes'],['false',lang === 'zh' ? '否' : 'No']]],
    ['note',t('note'),'text',item.note]
  ]), () => {
    const data = readForm(['date','branchId','category','vendor','adPlacement','adStartDate','adEndDate','amount','recurring','note']);
    data.amount = Number(data.amount || 0);
    data.recurring = data.recurring === 'true';
    return saveRecord('expenses', id, data);
  });
}

function reimbursementCategoryOptions() {
  return (lang === 'zh'
    ? ['交通出行','工具设备','材料耗材','办公用品','餐饮','网络采购','其他']
    : ['Transportation','Tools & equipment','Materials & supplies','Office supplies','Meals','Online purchase','Other'])
    .map(value => [value, value]);
}

function reimbursementPaymentOptions() {
  return (lang === 'zh' ? ['个人现金','个人银行卡','个人信用卡','公司卡','其他'] : ['Personal cash','Personal debit card','Personal credit card','Company card','Other'])
    .map(value => [value, value]);
}

function openReimbursement(id) {
  const item = (state.reimbursements || []).find(row => row.id === id) || {
    date: today(), branchId: defaultBranchId(), category: lang === 'zh' ? '材料耗材' : 'Materials & supplies', vendor: '', purpose: '', amount: 0,
    paymentMethod: lang === 'zh' ? '个人银行卡' : 'Personal debit card', notes: '', attachments: [], status: '待审批'
  };
  const canApprove = hasPerm('reimbursementsApprove');
  const canEdit = !id || item.status === '待审批';
  window.reimbursementDraftAttachments = [...(item.attachments || [])];
  const approval = id && canApprove ? `<div class="reimbursement-approval wide">
    <strong>${lang === 'zh' ? '审批操作' : 'Approval actions'}</strong>
    <div class="reimbursement-approval-actions">
      ${item.status === '待审批' ? `<button type="button" class="btn primary" onclick="updateReimbursementStatus('${item.id}','已批准',this)">${lang === 'zh' ? '批准' : 'Approve'}</button><button type="button" class="btn" onclick="updateReimbursementStatus('${item.id}','已驳回',this)">${lang === 'zh' ? '驳回' : 'Reject'}</button>` : ''}
      ${item.status === '已批准' ? `<button type="button" class="btn primary" onclick="updateReimbursementStatus('${item.id}','已报销',this)">${lang === 'zh' ? '确认已付款' : 'Mark reimbursed'}</button>` : ''}
      <button type="button" class="btn" onclick="printReimbursement('${item.id}')">${lang === 'zh' ? '打印预览' : 'Print preview'}</button>
    </div>
    ${item.rejectionReason ? `<p class="note">${lang === 'zh' ? '驳回原因：' : 'Reason: '}${escapeHtml(item.rejectionReason)}</p>` : ''}
  </div>` : '';
  openModal(id ? (lang === 'zh' ? '报销申请详情' : 'Reimbursement claim') : (lang === 'zh' ? '提交员工报销' : 'New reimbursement claim'), `
    <div class="reimbursement-form">
      <div class="reimbursement-form-head"><div><strong>${escapeHtml(item.reimbursementNo || (lang === 'zh' ? '新报销申请' : 'New claim'))}</strong>${id ? reimbursementStatusPill(item.status) : ''}</div><span>${escapeHtml(item.employeeName || user?.name || '')}</span></div>
      ${formHtml([
        ['reimbursementExpenseDate',lang === 'zh' ? '费用日期' : 'Expense date','date',item.date],
        ['reimbursementBranchId',lang === 'zh' ? '所属分店' : 'Branch','select',item.branchId || '',branchOptions()],
        ['reimbursementCategory',lang === 'zh' ? '费用类别' : 'Category','select',item.category,reimbursementCategoryOptions()],
        ['reimbursementVendor',lang === 'zh' ? '商家/收款方' : 'Vendor','text',item.vendor],
        ['reimbursementPurpose',lang === 'zh' ? '用途说明' : 'Business purpose','text',item.purpose],
        ['reimbursementAmount',`${lang === 'zh' ? '报销金额' : 'Amount'} $`,'number',item.amount],
        ['reimbursementPaymentMethod',lang === 'zh' ? '付款方式' : 'Payment method','select',item.paymentMethod,reimbursementPaymentOptions()],
        ['reimbursementNote',lang === 'zh' ? '补充说明' : 'Notes','textarea',item.notes,null,'wide']
      ])}
      <div class="reimbursement-upload wide">
        <div><strong>${lang === 'zh' ? '原始凭证/小票' : 'Original receipts'}</strong><p class="note">${lang === 'zh' ? '手机可直接拍照；也可上传图片或 PDF，每张凭证都会保存在 Railway 云端。' : 'Take a photo on mobile or upload images/PDFs. Receipts are stored in Railway.'}</p></div>
        ${canEdit ? `<label class="btn reimbursement-upload-btn">📷 ${lang === 'zh' ? '拍照或上传凭证' : 'Photo / upload'}<input type="file" accept="image/*,.pdf,application/pdf" capture="environment" multiple onchange="uploadReimbursementReceipts(this)"></label>` : ''}
        <span id="reimbursementReceiptStatus" class="note"></span><div id="reimbursementReceipts" class="reimbursement-receipts"></div>
      </div>${approval}
    </div>`, async () => {
      if (!canEdit || window.reimbursementSaving) return;
      const data = {
        date: document.getElementById('reimbursementExpenseDate')?.value || '',
        branchId: document.getElementById('reimbursementBranchId')?.value || '',
        category: document.getElementById('reimbursementCategory')?.value || '',
        vendor: document.getElementById('reimbursementVendor')?.value || '',
        purpose: document.getElementById('reimbursementPurpose')?.value || '',
        amount: Number(document.getElementById('reimbursementAmount')?.value || 0),
        paymentMethod: document.getElementById('reimbursementPaymentMethod')?.value || '',
        notes: document.getElementById('reimbursementNote')?.value || '',
        attachments: window.reimbursementDraftAttachments || [],
        requestId: item.requestId || (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `claim-${Date.now()}-${Math.random()}`)
      };
      if (!data.date || !data.category || !data.purpose.trim() || data.amount <= 0) return alert(lang === 'zh' ? '请填写费用日期、类别、用途和正确金额。' : 'Date, category, purpose and a valid amount are required.');
      const button = document.getElementById('modalSave');
      try {
        window.reimbursementSaving = true;
        if (button) { button.disabled = true; button.textContent = lang === 'zh' ? '正在保存…' : 'Saving…'; }
        state = await api(`/api/reimbursements${id ? `/${id}` : ''}`, { method: id ? 'PUT' : 'POST', body: JSON.stringify(data) });
        broadcastDataChange(); closeModal(); render();
      } catch (err) {
        alert(err.message);
        if (button) { button.disabled = false; button.textContent = t('save'); }
      } finally { window.reimbursementSaving = false; }
    });
  renderReimbursementDraftReceipts();
  document.querySelectorAll('.reimbursement-form input,.reimbursement-form select,.reimbursement-form textarea').forEach(el => { if (!canEdit) el.disabled = true; });
  const save = document.getElementById('modalSave');
  if (save) save.hidden = !canEdit;
}

async function updateReimbursementStatus(id, status, button) {
  const item = (state.reimbursements || []).find(row => row.id === id);
  if (!item || !hasPerm('reimbursementsApprove')) return;
  let rejectionReason = item.rejectionReason || '';
  if (status === '已驳回') {
    rejectionReason = prompt(lang === 'zh' ? '请输入驳回原因：' : 'Enter rejection reason:') || '';
    if (!rejectionReason.trim()) return;
  }
  try {
    if (button) button.disabled = true;
    state = await api(`/api/reimbursements/${id}`, { method: 'PUT', body: JSON.stringify({ ...item, status, rejectionReason }) });
    broadcastDataChange(); closeModal(); render(); openReimbursement(id);
  } catch (err) { alert(err.message); if (button) button.disabled = false; }
}

function printReimbursement(id) {
  const item = (state.reimbursements || []).find(row => row.id === id);
  if (!item) return;
  const win = window.open('', '_blank');
  if (!win) return alert(lang === 'zh' ? '浏览器阻止了打印预览窗口，请允许弹出窗口。' : 'Allow pop-ups to open print preview.');
  const label = (zh, en) => lang === 'zh' ? zh : en;
  const receipts = (item.attachments || []).map(file => String(file.type || '').startsWith('image/')
    ? `<figure><img src="${escapeHtml(file.url || '')}"><figcaption>${escapeHtml(file.name || '')}</figcaption></figure>`
    : `<p>📎 <a href="${escapeHtml(file.url || '')}">${escapeHtml(file.name || '')}</a></p>`).join('');
  win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(item.reimbursementNo || '')}</title><style>
    @page{size:A4;margin:12mm}*{box-sizing:border-box}body{font-family:Arial,"Noto Sans SC",sans-serif;color:#18212b;margin:0;font-size:12px}header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #14758a;padding-bottom:12px;margin-bottom:16px}h1{margin:0;font-size:24px}.no{font-weight:700}.grid{display:grid;grid-template-columns:1fr 1fr;gap:0;border:1px solid #9da9b5}.cell{padding:9px 11px;border-right:1px solid #9da9b5;border-bottom:1px solid #9da9b5;min-height:54px}.cell:nth-child(2n){border-right:0}.wide{grid-column:1/-1;border-right:0}.cell b{display:block;color:#647282;font-size:10px;margin-bottom:5px}.amount{font-size:22px;font-weight:800;color:#14758a}.receipts{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-top:14px}.receipts figure{margin:0;border:1px solid #ccd4dc;padding:6px;break-inside:avoid}.receipts img{width:100%;height:190px;object-fit:contain}.receipts figcaption{font-size:10px;color:#667;margin-top:4px}.sign{display:grid;grid-template-columns:1fr 1fr;gap:36px;margin-top:38px}.line{border-top:1px solid #333;padding-top:6px}.actions{position:fixed;right:16px;top:12px}.actions button{padding:10px 16px;background:#14758a;color:white;border:0;border-radius:6px}@media print{.actions{display:none}}
  </style></head><body><div class="actions"><button onclick="window.print()">${label('打印 A4','Print A4')}</button></div><header><div><h1>QUAD FILM · ${label('员工费用报销单','EMPLOYEE EXPENSE CLAIM')}</h1><div>${label('正式报销凭证与审批记录','Reimbursement record and approval')}</div></div><div class="no">${escapeHtml(item.reimbursementNo || '')}</div></header>
  <div class="grid"><div class="cell"><b>${label('申请员工','Employee')}</b>${escapeHtml(item.employeeName || '')}</div><div class="cell"><b>${label('费用日期','Expense date')}</b>${escapeHtml(item.date || '')}</div><div class="cell"><b>${label('费用类别','Category')}</b>${escapeHtml(item.category || '')}</div><div class="cell"><b>${label('商家/收款方','Vendor')}</b>${escapeHtml(item.vendor || '—')}</div><div class="cell wide"><b>${label('业务用途','Business purpose')}</b>${escapeHtml(item.purpose || '')}</div><div class="cell"><b>${label('付款方式','Payment method')}</b>${escapeHtml(item.paymentMethod || '')}</div><div class="cell"><b>${label('报销金额','Claim amount')}</b><span class="amount">${currency.format(Number(item.amount || 0))}</span></div><div class="cell wide"><b>${label('补充说明','Notes')}</b>${escapeHtml(item.notes || '—')}</div><div class="cell"><b>${label('状态','Status')}</b>${escapeHtml(reimbursementStatusLabel(item.status))}</div><div class="cell"><b>${label('审批人/付款人','Approved / paid by')}</b>${escapeHtml(item.reimbursedBy || item.approvedBy || '—')}</div></div>
  ${receipts ? `<h2>${label('原始凭证','ORIGINAL RECEIPTS')}</h2><div class="receipts">${receipts}</div>` : ''}<div class="sign"><div class="line">${label('员工签名 / 日期','Employee signature / Date')}</div><div class="line">${label('审批人签名 / 日期','Approver signature / Date')}</div></div></body></html>`);
  win.document.close();
}

function employeeVerificationDocumentsHtml(item) {
  const documents = Array.isArray(item?.employmentDocuments) ? item.employmentDocuments : [];
  if (!documents.length) return `<p class="note">${lang === 'zh' ? '尚未上传证件副本。上传并非普遍强制；如公司选择留存，应对同类员工执行一致政策。' : 'No document copy uploaded. Copies are not generally required; if retained, use a consistent policy.'}</p>`;
  return `<div class="employee-document-list">${documents.map(document => `<div class="employee-document-row">
    <div><strong>${escapeHtml(document.fileName || 'Document')}</strong><small>${Math.ceil(Number(document.size || 0) / 1024)} KB · ${escapeHtml(document.uploadedAt ? new Date(document.uploadedAt).toLocaleString() : '')}</small></div>
    <div class="employee-document-actions"><button class="btn" type="button" onclick="viewEmployeeVerificationDocument('${escapeHtml(item.id)}','${escapeHtml(document.id)}')">${lang === 'zh' ? '查看' : 'View'}</button><button class="btn danger" type="button" onclick="deleteEmployeeVerificationDocument('${escapeHtml(item.id)}','${escapeHtml(document.id)}')">${lang === 'zh' ? '删除' : 'Delete'}</button></div>
  </div>`).join('')}</div>`;
}

function employmentVerificationEditor(item, isEdit) {
  if (user?.role !== 'owner') return '';
  const statuses = [
    ['not-started', lang === 'zh' ? '尚未开始' : 'Not started'],
    ['pending', lang === 'zh' ? '资料核验中' : 'Pending review'],
    ['verified', lang === 'zh' ? '已完成 I-9 核验' : 'I-9 verified'],
    ['reverification-needed', lang === 'zh' ? '需要重新核验' : 'Reverification needed'],
    ['not-required', lang === 'zh' ? '不适用' : 'Not applicable']
  ];
  return `<section class="employee-verification-section">
    <div class="employee-verification-heading"><div><h3>${lang === 'zh' ? '法定姓名与 I-9 身份核验' : 'Legal name and I-9 verification'}</h3><p>${lang === 'zh' ? '仅老板可见。用于入职身份与工作授权记录，不替代正式 Form I-9。' : 'Owner-only. Records identity/work authorization checks and does not replace Form I-9.'}</p></div><span class="pill">${lang === 'zh' ? '敏感资料' : 'Sensitive'}</span></div>
    <div class="employee-verification-notice">${lang === 'zh' ? '员工可以自行选择 Form I-9 可接受文件；不要要求某一种证件、额外证件或在此填写社会安全号码。证件副本为可选项，除非适用的 E-Verify 规则要求留存。' : 'The employee chooses acceptable Form I-9 documents. Do not request a specific or extra document, and do not enter Social Security numbers here. Copies are optional unless an applicable E-Verify rule requires retention.'}</div>
    <div class="form-grid employee-verification-grid">
      <label>${lang === 'zh' ? '法定全名 *' : 'Full legal name *'}<input id="employeeLegalName" type="text" value="${escapeHtml(item.legalName || item.name || '')}" autocomplete="off"></label>
      <label>${lang === 'zh' ? 'I-9 状态' : 'I-9 status'}<select id="employeeI9Status">${statuses.map(option => `<option value="${option[0]}" ${String(item.i9Status || 'not-started') === option[0] ? 'selected' : ''}>${option[1]}</option>`).join('')}</select></label>
      <label>${lang === 'zh' ? 'I-9 完成日期' : 'I-9 completion date'}<input id="employeeI9CompletedAt" type="date" value="${escapeHtml(item.i9CompletedAt || '')}"></label>
      <label>${lang === 'zh' ? '工作授权到期日（如适用）' : 'Work authorization expiration (if applicable)'}<input id="employeeWorkAuthorizationExpiresAt" type="date" value="${escapeHtml(item.workAuthorizationExpiresAt || '')}"></label>
    </div>
    <div class="employee-document-vault">
      <div><strong>${lang === 'zh' ? '证件副本保险库（可选）' : 'Document copy vault (optional)'}</strong><p>${lang === 'zh' ? '支持 JPG、PNG、WebP、HEIC、PDF，单个不超过 8MB。文件加密保存，仅老板账号可以查看或删除。' : 'JPG, PNG, WebP, HEIC, or PDF up to 8MB. Files are encrypted at rest and only the owner account can view or delete them.'}</p></div>
      ${isEdit ? `<label class="btn employee-document-upload">${lang === 'zh' ? '上传证件文件' : 'Upload document'}<input type="file" accept="image/jpeg,image/png,image/webp,image/heic,application/pdf" onchange="uploadEmployeeVerificationDocument('${escapeHtml(item.id)}',event)"></label>` : `<span class="note">${lang === 'zh' ? '先保存新员工账号，再上传证件。' : 'Save the new employee first, then upload a document.'}</span>`}
      <div id="employeeDocumentStatus" class="employee-document-status" role="status" aria-live="polite"></div>
      <div id="employeeDocumentList" class="wide">${isEdit ? employeeVerificationDocumentsHtml(item) : ''}</div>
    </div>
  </section>`;
}

async function uploadEmployeeVerificationDocument(employeeId, event) {
  const file = event?.target?.files?.[0];
  if (!file) return;
  const status = document.getElementById('employeeDocumentStatus');
  if (file.size > 8 * 1024 * 1024) {
    if (status) status.textContent = lang === 'zh' ? '文件超过 8MB，无法上传。' : 'The file exceeds 8MB.';
    event.target.value = '';
    return;
  }
  try {
    if (status) status.textContent = lang === 'zh' ? '正在安全上传…' : 'Uploading securely…';
    const dataUrl = await readFileAsDataUrl(file);
    state = await api(`/api/users/${encodeURIComponent(employeeId)}/employment-documents`, { method: 'POST', body: JSON.stringify({ fileName: file.name, dataUrl }), timeoutMs: 30000 });
    const saved = (state.users || []).find(item => item.id === employeeId);
    const list = document.getElementById('employeeDocumentList');
    if (list && saved) list.innerHTML = employeeVerificationDocumentsHtml(saved);
    if (status) status.textContent = lang === 'zh' ? '✓ 证件文件已安全保存，仅老板可访问。' : '✓ Document saved. Owner access only.';
  } catch (error) {
    if (status) status.textContent = `${lang === 'zh' ? '上传失败' : 'Upload failed'}：${error.message}`;
  } finally {
    event.target.value = '';
  }
}

async function viewEmployeeVerificationDocument(employeeId, documentId) {
  const preview = window.open('', '_blank');
  try {
    const response = await fetch(`/api/users/${encodeURIComponent(employeeId)}/employment-documents/${encodeURIComponent(documentId)}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.error || (lang === 'zh' ? '无法打开证件文件' : 'Could not open document'));
    }
    const objectUrl = URL.createObjectURL(await response.blob());
    if (preview) preview.location = objectUrl;
    else window.location.href = objectUrl;
    setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
  } catch (error) {
    preview?.close();
    alert(error.message);
  }
}

async function deleteEmployeeVerificationDocument(employeeId, documentId) {
  if (!confirm(lang === 'zh' ? '确认永久删除这份证件副本？此操作无法恢复。' : 'Permanently delete this document copy? This cannot be undone.')) return;
  const status = document.getElementById('employeeDocumentStatus');
  try {
    if (status) status.textContent = lang === 'zh' ? '正在删除…' : 'Deleting…';
    state = await api(`/api/users/${encodeURIComponent(employeeId)}/employment-documents/${encodeURIComponent(documentId)}`, { method: 'DELETE' });
    const saved = (state.users || []).find(item => item.id === employeeId);
    const list = document.getElementById('employeeDocumentList');
    if (list && saved) list.innerHTML = employeeVerificationDocumentsHtml(saved);
    if (status) status.textContent = lang === 'zh' ? '✓ 证件副本已删除。' : '✓ Document deleted.';
  } catch (error) {
    if (status) status.textContent = `${lang === 'zh' ? '删除失败' : 'Delete failed'}：${error.message}`;
  }
}

function openUser(id, presetRole = 'frontdesk') {
  const initialBranchId = ownerBranchFilter && ownerBranchFilter !== 'all' ? ownerBranchFilter : 'las-vegas';
  const item = state.users.find(x => x.id === id) || { name: '', phone: '', email: '', role: presetRole, active: true, defaultBranchId: initialBranchId, branchIds: [initialBranchId] };
  const permissions = { ...roleDefaultPermissions(item.role), ...(item.permissions || {}) };
  openModal(id ? (lang === 'zh' ? '编辑账号' : 'Edit User') : (lang === 'zh' ? '新增账号' : 'New User'), `
    <div class="employee-account-save-status" id="employeeAccountSaveStatus" role="status" aria-live="polite" hidden></div>
  ` + formHtml([
    ['employeeAvatarDataUrl', '', 'avatar', item.avatarDataUrl || '', null, 'wide'],
    ['employeeAccountName',t('name'),'text',item.name],
    ['employeeAccountPhone',lang === 'zh' ? '联系电话' : 'Phone','tel',item.phone || ''],
    ['employeeAccountLogin',t('email'),'text',item.email],
    ['employeeAccountRole',t('role'),'select',item.role, roleOptions()],
    ['employeeDefaultBranchId',lang === 'zh' ? '默认分店' : 'Default branch','select',item.defaultBranchId || '',branchOptions()],
    ['employeeBranchIds',lang === 'zh' ? '可以访问的分店' : 'Accessible branches','multi',item.branchIds || [],branchOptions(false)],
    ['employeeAccountActive',t('status'),'select',String(item.active), [['true',t('enabled')],['false',t('disabled')]]],
    ['employeeAccountSecret',id ? t('newPassword') : (lang === 'zh' ? '临时密码' : 'Temporary Password'),'password','']
  ]) + employmentVerificationEditor(item, Boolean(id)) + permissionEditor(permissions), async () => {
    const raw = readForm(['employeeAccountName','employeeAccountPhone','employeeAccountLogin','employeeAccountRole','employeeDefaultBranchId','employeeBranchIds','employeeAccountActive','employeeAccountSecret','employeeLegalName','employeeI9Status','employeeI9CompletedAt','employeeWorkAuthorizationExpiresAt']);
    const data = {
      name: raw.employeeAccountName,
      phone: String(raw.employeeAccountPhone || '').trim().slice(0, 80),
      email: raw.employeeAccountLogin,
      role: raw.employeeAccountRole,
      defaultBranchId: raw.employeeDefaultBranchId,
      branchIds: raw.employeeBranchIds,
      active: raw.employeeAccountActive,
      password: raw.employeeAccountSecret,
      avatarDataUrl: document.getElementById('employeeAvatarDataUrl')?.value || ''
    };
    if (user?.role === 'owner') {
      data.legalName = String(raw.employeeLegalName || '').trim();
      data.i9Status = raw.employeeI9Status || 'not-started';
      data.i9CompletedAt = raw.employeeI9CompletedAt || '';
      data.workAuthorizationExpiresAt = raw.employeeWorkAuthorizationExpiresAt || '';
    }
    data.active = data.active === 'true';
    data.permissions = readPermissions();
    if (!data.password) delete data.password;
    if (!data.name.trim()) return showEmployeeAccountSaveError(lang === 'zh' ? '员工姓名不能为空。' : 'Employee name is required.', 'employeeAccountName');
    if (user?.role === 'owner' && !data.legalName) return showEmployeeAccountSaveError(lang === 'zh' ? '请填写员工证件上的法定全名。' : 'Enter the employee full legal name.', 'employeeLegalName');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) return showEmployeeAccountSaveError(lang === 'zh' ? '员工邮箱格式不正确。' : 'Employee email is invalid.', 'employeeAccountLogin');
    if (!id && !data.password) return showEmployeeAccountSaveError(lang === 'zh' ? '新增员工必须设置临时密码。' : 'A temporary password is required for new employees.', 'employeeAccountSecret');
    if (data.password && data.password.length < 8) return showEmployeeAccountSaveError(lang === 'zh' ? '密码至少 8 位。' : 'Password must be at least 8 characters.', 'employeeAccountSecret');
    await saveEmployeeAccount(id, data);
  });
  const headerSave = document.getElementById('modalHeaderAction');
  if (headerSave) {
    headerSave.hidden = false;
    headerSave.textContent = lang === 'zh' ? '保存' : 'Save';
    headerSave.onclick = () => document.getElementById('modalSave')?.click();
  }
  prepareEmployeeAccountForm(Boolean(id), item);
  const roleSelect = document.getElementById('employeeAccountRole');
  if (roleSelect) roleSelect.addEventListener('change', () => applyRolePermissions(roleSelect.value));
}

function setEmployeeAccountSaveState(type, message) {
  const status = document.getElementById('employeeAccountSaveStatus');
  if (status) {
    status.hidden = false;
    status.className = `employee-account-save-status ${type}`;
    status.textContent = message;
  }
  const busy = type === 'saving' || type === 'success';
  const buttonText = type === 'saving'
    ? (lang === 'zh' ? '保存中…' : 'Saving…')
    : type === 'success'
      ? (lang === 'zh' ? '✓ 已保存' : '✓ Saved')
      : (lang === 'zh' ? '保存' : 'Save');
  ['modalSave', 'modalHeaderAction'].forEach(buttonId => {
    const button = document.getElementById(buttonId);
    if (!button) return;
    button.disabled = busy;
    button.textContent = buttonText;
  });
}

function showEmployeeAccountSaveError(message, fieldId = '') {
  setEmployeeAccountSaveState('error', `${lang === 'zh' ? '无法保存' : 'Could not save'}：${message}`);
  document.querySelector('#modal .dialog')?.scrollTo({ top: 0, behavior: 'smooth' });
  const field = fieldId ? document.getElementById(fieldId) : null;
  if (field) {
    field.setAttribute('aria-invalid', 'true');
    field.focus({ preventScroll: true });
  }
}

async function saveEmployeeAccount(id, data) {
  document.querySelectorAll('#modalBody [aria-invalid="true"]').forEach(field => field.removeAttribute('aria-invalid'));
  setEmployeeAccountSaveState('saving', lang === 'zh' ? '正在保存员工资料，请稍候…' : 'Saving employee details…');
  document.querySelector('#modal .dialog')?.scrollTo({ top: 0, behavior: 'smooth' });
  try {
    state = await api(`/api/users${id ? `/${encodeURIComponent(id)}` : ''}`, {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(data),
      timeoutMs: 30000
    });
    const saved = (state.users || []).find(item => id ? item.id === id : String(item.email || '').toLowerCase() === String(data.email || '').trim().toLowerCase());
    const expectedBranchIds = [...new Set([data.defaultBranchId, ...(Array.isArray(data.branchIds) ? data.branchIds : [])].filter(Boolean))];
    const savedBranchIds = new Set(Array.isArray(saved?.branchIds) ? saved.branchIds : []);
    if (!saved || expectedBranchIds.some(branchId => !savedBranchIds.has(branchId))) {
      throw new Error(lang === 'zh' ? '服务器没有返回完整的分店权限，请重试。' : 'The server did not return all selected branch permissions. Please try again.');
    }
    broadcastDataChange();
    const branchNameById = new Map(branchOptions(false).map(option => [String(option[0]), String(option[1])]));
    const savedBranches = expectedBranchIds.map(branchId => branchNameById.get(branchId) || branchId).join(lang === 'zh' ? '、' : ', ');
    setEmployeeAccountSaveState('success', lang === 'zh' ? `保存成功：可访问 ${savedBranches}` : `Saved successfully: access to ${savedBranches}`);
    await new Promise(resolve => setTimeout(resolve, 900));
    closeModal();
    render();
  } catch (err) {
    showEmployeeAccountSaveError(err.message || (lang === 'zh' ? '服务器没有返回具体原因，请重试。' : 'The server did not provide a reason. Please try again.'));
  }
}

function prepareEmployeeAccountForm(isEdit, item) {
  const fields = ['employeeAccountName', 'employeeAccountPhone', 'employeeAccountLogin', 'employeeAccountSecret'];
  fields.forEach(fieldId => {
    const input = document.getElementById(fieldId);
    if (!input) return;
    input.setAttribute('autocomplete', fieldId === 'employeeAccountSecret' ? 'new-password' : fieldId === 'employeeAccountPhone' ? 'tel' : 'off');
    input.setAttribute('autocapitalize', 'none');
    input.setAttribute('spellcheck', 'false');
  });
  if (isEdit) return;
  const clearNewEmployeeFields = () => {
    const name = document.getElementById('employeeAccountName');
    const phone = document.getElementById('employeeAccountPhone');
    const email = document.getElementById('employeeAccountLogin');
    const password = document.getElementById('employeeAccountSecret');
    if (name) name.value = item.name || '';
    if (phone) phone.value = item.phone || '';
    if (email) email.value = item.email || '';
    if (password) password.value = '';
  };
  clearNewEmployeeFields();
  setTimeout(clearNewEmployeeFields, 50);
  setTimeout(clearNewEmployeeFields, 250);
}

function setModalSaveState(type = 'idle') {
  const button = document.getElementById('modalSave');
  if (!button) return;
  button.dataset.saveState = type;
  button.disabled = type === 'saving' || type === 'success';
  button.textContent = type === 'saving'
    ? (lang === 'zh' ? '正在保存…' : 'Saving…')
    : type === 'success'
      ? (lang === 'zh' ? '✓ 保存完成' : '✓ Saved')
      : t('save');
}

async function runModalSave(onSave) {
  if (typeof onSave !== 'function') return;
  const modal = document.getElementById('modal');
  setModalSaveState('saving');
  try {
    const result = onSave();
    const settled = result && typeof result.then === 'function' ? await result : result;
    if (settled?.saved === false) return;
    if (modal?.classList.contains('open')) {
      if (settled?.saved === true) {
        setModalSaveState('success');
        if (!settled.feedbackShown) showActionFeedback(lang === 'zh' ? '保存成功' : 'Saved successfully');
      } else {
        setModalSaveState('idle');
      }
    } else if (!settled?.feedbackShown) {
      showActionFeedback(lang === 'zh' ? '保存成功' : 'Saved successfully');
    }
  } catch (err) {
    setModalSaveState('idle');
    showActionFeedback(`${lang === 'zh' ? '保存失败：' : 'Save failed: '}${err.message || err}`, 'error');
    alert(err.message || err);
  }
}

async function saveRecord(collection, id, data, options = {}) {
  setModalSaveState('saving');
  try {
    const previousIds = new Set((state[collection] || []).map(row => row.id));
    const body = await api(`/api/${collection}${id ? `/${id}` : ''}`, {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(data)
    });
    state = body;
    let savedRecord = id ? (state[collection] || []).find(row => row.id === id) : null;
    if (!savedRecord) savedRecord = (state[collection] || []).find(row => !previousIds.has(row.id));
    if (!savedRecord && options.selectedCustomer?._collection === collection) {
      savedRecord = (state[collection] || []).find(row => row.id === options.selectedCustomer.id);
    }
    if (!savedRecord && collection === 'customerConversations') {
      const phoneKey = customerPhoneMatchKey(data.phone || '');
      const nameKey = normalizeCustomerLookupText(data.customer || '');
      savedRecord = [...(state[collection] || [])]
        .filter(row => (phoneKey && customerPhoneMatchKey(row.phone || '') === phoneKey)
          || (nameKey && normalizeCustomerLookupText(row.customer || '') === nameKey))
        .sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')))[0];
    }
    broadcastDataChange();
    setModalSaveState('success');
    showActionFeedback(lang === 'zh' ? '保存成功' : 'Saved successfully');
    await new Promise(resolve => setTimeout(resolve, 550));
    closeModal();
    render();
    if (options.openSavedCustomer && savedRecord?.id) openProspectWorkspace(collection, savedRecord.id);
    return { saved: true, feedbackShown: true };
  } catch (err) {
    setModalSaveState('idle');
    showActionFeedback(`${lang === 'zh' ? '保存失败：' : 'Save failed: '}${err.message || err}`, 'error');
    alert(err.message);
    return { saved: false, feedbackShown: true };
  }
}

async function removeItem(collection, id) {
  if (!confirm('确定删除这条记录吗？')) return;
  try {
    state = await api(`/api/${collection}/${id}`, { method: 'DELETE' });
    broadcastDataChange();
    render();
  } catch (err) {
    alert(err.message);
  }
}

async function reverseMovement(id, sku, qty) {
  const message = lang === 'zh'
    ? `确定撤销这笔误入库吗？\n${sku}：${Number(qty || 0).toLocaleString()}\n\n撤销后库存会同步减少，原流水会保留并标记为“已撤销”。`
    : `Reverse this mistaken inventory entry?\n${sku}: ${Number(qty || 0).toLocaleString()}\n\nStock will be reduced and the original movement will remain marked as reversed.`;
  if (!confirm(message)) return;
  try {
    state = await api(`/api/movements/${encodeURIComponent(id)}/reverse`, { method: 'POST' });
    broadcastDataChange();
    render();
    alert(lang === 'zh' ? '误入库已撤销，库存已经同步修正。' : 'Mistaken entry reversed and stock corrected.');
  } catch (err) {
    alert(err.message);
  }
}

async function saveSettings() {
  const next = {
    ...state.settings,
    shopName: document.getElementById('shopName').value,
    taxRate: Number(document.getElementById('taxRate').value || 0),
    monthlyFixedCost: Number(document.getElementById('monthlyFixedCost').value || 0),
    callForwardEnabled: Boolean(document.getElementById('callForwardEnabled')?.checked),
    callForwardNumber: String(document.getElementById('callForwardNumber')?.value || '').trim()
  };
  try {
    state = await api('/api/settings', { method: 'PUT', body: JSON.stringify(next) });
    broadcastDataChange();
    render();
    alert('设置已保存到服务器。');
  } catch (err) {
    alert(err.message);
  }
}

let customerAiBranchDrafts = [];
let customerAiPlaybookDrafts = [];
let customerAiKnowledgeDrafts = [];
let customerAiExperienceDrafts = [];

function customerAiRulesFieldKey(element) {
  if (!element) return '';
  if (element.id) return `#${element.id}`;
  const playbookCard = element.closest?.('[data-rule-index]');
  const ruleField = element.getAttribute?.('data-rule-field');
  if (playbookCard && ruleField) return `rule:${playbookCard.dataset.ruleIndex}:${ruleField}`;
  const branchCard = element.closest?.('[data-branch-index]');
  const branchField = element.getAttribute?.('data-branch-field');
  if (branchCard && branchField) return `branch:${branchCard.dataset.branchIndex}:${branchField}`;
  const knowledgeCard = element.closest?.('[data-knowledge-index]');
  const knowledgeField = element.getAttribute?.('data-knowledge-field');
  if (knowledgeCard && knowledgeField) return `knowledge:${knowledgeCard.dataset.knowledgeIndex}:${knowledgeField}`;
  return '';
}

function customerAiRulesFieldByKey(key) {
  if (!key) return null;
  if (key.startsWith('#')) return document.getElementById(key.slice(1));
  const [kind, index, field] = key.split(':');
  if (kind === 'rule') return document.querySelector(`[data-rule-index="${index}"] [data-rule-field="${field}"]`);
  if (kind === 'branch') return document.querySelector(`[data-branch-index="${index}"] [data-branch-field="${field}"]`);
  if (kind === 'knowledge') return document.querySelector(`[data-knowledge-index="${index}"] [data-knowledge-field="${field}"]`);
  return null;
}

function captureCustomerAiRulesUiState() {
  const page = document.querySelector('.customer-ai-rules-page');
  if (!page) return null;
  const active = page.contains(document.activeElement) ? document.activeElement : null;
  const textareaScroll = {};
  page.querySelectorAll('textarea').forEach(element => {
    const key = customerAiRulesFieldKey(element);
    if (key) textareaScroll[key] = { top: element.scrollTop, left: element.scrollLeft };
  });
  return {
    windowX: window.scrollX,
    windowY: window.scrollY,
    documentTop: document.scrollingElement?.scrollTop || 0,
    viewTop: document.getElementById('view')?.scrollTop || 0,
    pageTop: page.scrollTop || 0,
    knowledgeEntries: readCustomerAiKnowledgeEntries(),
    branches: readCustomerAiBranches(),
    playbook: readCustomerAiPlaybook(),
    activeKey: customerAiRulesFieldKey(active),
    selectionStart: Number.isInteger(active?.selectionStart) ? active.selectionStart : null,
    selectionEnd: Number.isInteger(active?.selectionEnd) ? active.selectionEnd : null,
    textareaScroll
  };
}

function restoreCustomerAiRulesUiState(snapshot, options = {}) {
  if (!snapshot || current !== 'aiRules') return;
  if (options.restoreDrafts) {
    customerAiKnowledgeDrafts = (snapshot.knowledgeEntries || []).map(row => ({ ...row }));
    customerAiBranchDrafts = (snapshot.branches || []).map(row => ({ ...row }));
    customerAiPlaybookDrafts = (snapshot.playbook || []).map(row => ({ ...row }));
    renderCustomerAiBranchEditors();
    renderCustomerAiPlaybookEditors();
    renderCustomerAiKnowledgeEditors();
  }
  const restorePosition = () => {
    const view = document.getElementById('view');
    const page = document.querySelector('.customer-ai-rules-page');
    if (view) view.scrollTop = snapshot.viewTop || 0;
    if (page) page.scrollTop = snapshot.pageTop || 0;
    if (document.scrollingElement) document.scrollingElement.scrollTop = snapshot.documentTop || snapshot.windowY || 0;
    window.scrollTo(snapshot.windowX || 0, snapshot.windowY || 0);
    Object.entries(snapshot.textareaScroll || {}).forEach(([key, position]) => {
      const element = customerAiRulesFieldByKey(key);
      if (element) {
        element.scrollTop = position.top || 0;
        element.scrollLeft = position.left || 0;
      }
    });
    const active = customerAiRulesFieldByKey(snapshot.activeKey);
    if (active) {
      active.focus({ preventScroll: true });
      if (snapshot.selectionStart !== null && typeof active.setSelectionRange === 'function') {
        active.setSelectionRange(snapshot.selectionStart, snapshot.selectionEnd ?? snapshot.selectionStart);
      }
    }
  };
  requestAnimationFrame(() => requestAnimationFrame(restorePosition));
}

function customerAiRuntimeSettingsHtml() {
  return `<section class="customer-ai-rules-section customer-ai-runtime-settings">
    <div class="customer-ai-auto-reply-head"><div><h4>${lang === 'zh' ? '一、AI 接入与自动回复' : '1. AI access and auto reply'}</h4><p>${lang === 'zh' ? 'API、模型和自动发送统一在这里管理。钥匙保存后加密存储，页面不会显示明文。' : 'Manage the API, model, and automatic sending here. Saved keys are encrypted and never shown in plain text.'}</p></div><button class="btn" type="button" onclick="loadCustomerAiSettings()">${lang === 'zh' ? '刷新状态' : 'Refresh status'}</button></div>
    <div class="form-grid customer-ai-runtime-grid">
      <label>OpenAI API Key<input id="customerAiApiKey" type="password" autocomplete="off" placeholder="sk-..." /></label>
      <label>${lang === 'zh' ? 'AI 模型（客服快速模式）' : 'AI Model (fast customer service)'}<input id="customerAiModel" value="gpt-5-mini" placeholder="gpt-5-mini" /></label>
      <div class="wide customer-ai-key-actions"><button class="btn" type="button" onclick="clearCustomerAiKey()">${lang === 'zh' ? '清除系统内钥匙' : 'Clear saved key'}</button><span id="customerAiStatus" class="note">${lang === 'zh' ? '正在读取状态...' : 'Loading status...'}</span></div>
      <section class="wide customer-ai-auto-reply-box">
        <div class="customer-ai-auto-reply-head"><div><h4>${lang === 'zh' ? 'AI 自动回复' : 'AI Auto Reply'}</h4><p>${lang === 'zh' ? '只自动发送低风险回复；报价不明确、投诉、退款、质保和法律问题只生成草稿并转人工。' : 'Only low-risk replies are sent automatically; uncertain quotes, complaints, refunds, warranty, and legal issues become staff-reviewed drafts.'}</p></div><button class="btn danger" type="button" onclick="disableCustomerAiAutoReply()">${lang === 'zh' ? '一键关闭' : 'Stop now'}</button></div>
        <label class="check-row"><input id="customerAiAutoEnabled" type="checkbox" /><span>${lang === 'zh' ? '启用AI自动回复总开关' : 'Enable AI auto reply'}</span></label>
        <div class="customer-ai-auto-grid">
          <fieldset><legend>${lang === 'zh' ? '自动回复渠道' : 'Channels'}</legend><label class="check-row"><input id="customerAiAutoMeta" type="checkbox" /><span>Meta</span></label><label class="check-row"><input id="customerAiAutoYelp" type="checkbox" /><span>Yelp</span></label><label class="check-row"><input id="customerAiAutoSms" type="checkbox" /><span>${lang === 'zh' ? '短信' : 'SMS'}</span></label></fieldset>
          <label>${lang === 'zh' ? '收到消息后延迟（秒）' : 'Delay after message (seconds)'}<input id="customerAiAutoDelay" type="number" min="10" max="600" value="30" /></label>
          <label>${lang === 'zh' ? '回复时段' : 'Schedule'}<select id="customerAiAutoSchedule"><option value="always">${lang === 'zh' ? '全天' : 'Always'}</option><option value="business">${lang === 'zh' ? '仅营业时间' : 'Business hours only'}</option></select></label>
          <label>${lang === 'zh' ? '营业开始' : 'Business start'}<input id="customerAiAutoStart" type="time" value="09:00" /></label>
          <label>${lang === 'zh' ? '营业结束' : 'Business end'}<input id="customerAiAutoEnd" type="time" value="18:00" /></label>
          <label>${lang === 'zh' ? '每位客户连续自动回复上限' : 'Max consecutive auto replies'}<input id="customerAiAutoMax" type="number" min="1" max="5" value="2" /></label>
        </div>
        <label class="check-row"><input id="customerAiAutoLowRisk" type="checkbox" checked /><span>${lang === 'zh' ? '低风险自动发送；其他情况只保存草稿' : 'Auto-send low risk; save all other cases as drafts'}</span></label>
        <div><strong>${lang === 'zh' ? '最近自动回复记录' : 'Recent auto-reply log'}</strong><div id="customerAiAutoLogs" class="customer-ai-auto-logs"></div></div>
      </section>
      <p class="wide note">${lang === 'zh' ? '如果 Railway 环境变量 OPENAI_API_KEY 已配置，系统会优先使用环境变量；在这里填写新钥匙不会覆盖环境变量。' : 'If OPENAI_API_KEY is configured in Railway, the environment value takes priority.'}</p>
    </div>
  </section>`;
}

function customerAiRulesView() {
  return `<div class="panel customer-ai-rules-page">
    <div class="panel-head"><div><h3>${lang === 'zh' ? 'AI 客服规则中心' : 'AI Customer Rules Center'}</h3><p class="note">${lang === 'zh' ? '统一管理 AI 接入、自动回复、客服话术、产品资料和分店政策。拥有“AI客服规则”权限即可在这里管理。' : 'Manage AI access, auto replies, service wording, product knowledge, and branch policies in one place.'}</p></div><div><button class="btn" onclick="loadAllCustomerAiRules()">${lang === 'zh' ? '刷新' : 'Refresh'}</button> <button class="btn primary" onclick="saveCustomerAiRules()">${lang === 'zh' ? '保存全部规则' : 'Save all rules'}</button></div></div>
    <div id="customerAiRulesMeta" class="customer-ai-rules-meta">${lang === 'zh' ? '正在读取已保存规则…' : 'Loading saved rules…'}</div>
    ${customerAiRuntimeSettingsHtml()}
    <section class="customer-ai-rules-section"><div class="customer-ai-auto-reply-head"><div><h4>${lang === 'zh' ? '二、分类知识库' : '2. Layered knowledge base'}</h4><p>${lang === 'zh' ? '每条资料独立保存。AI 只读取当前客户相关的核心规则、分店、产品和报价资料，不再每次读取全部大文本。' : 'Each entry is independent. AI retrieves only relevant core, branch, product, and pricing knowledge.'}</p></div><button class="btn" onclick="addCustomerAiKnowledgeEntry()">${lang === 'zh' ? '+ 新增知识' : '+ Add knowledge'}</button></div><div id="customerAiKnowledgeEntries" class="customer-ai-knowledge-list"></div></section>
    <section class="customer-ai-rules-section"><div class="customer-ai-auto-reply-head"><div><h4>${lang === 'zh' ? '三、客户聊天顺序与每一步规则' : '3. Conversation sequence and step rules'}</h4><p>${lang === 'zh' ? '规则按页面顺序交给 AI。可以分别设置第一次、第二次、后续沟通、报价、邀约和转人工。' : 'Rules are passed to AI in this order. Configure first, second, ongoing, price, visit, and escalation behavior separately.'}</p></div><button class="btn" onclick="addCustomerAiPlaybookRule()">${lang === 'zh' ? '+ 新增规则' : '+ Add rule'}</button></div><div id="customerAiPlaybook" class="customer-ai-playbook"></div></section>
    <section class="customer-ai-rules-section"><div class="customer-ai-auto-reply-head"><div><h4>${lang === 'zh' ? '四、分店资料与服务城市' : '4. Branches and service cities'}</h4><p>${lang === 'zh' ? '客户最新明确说出的城市优先；服务城市用于推荐分店，地址空白时 AI 不会编造。' : 'The latest explicit customer city wins; service cities recommend a branch and missing addresses are never invented.'}</p></div><button class="btn" onclick="addCustomerAiBranchEditor()">${lang === 'zh' ? '+ 新增分店' : '+ Add branch'}</button></div><div id="customerAiBranches" class="customer-ai-branches"></div></section>
    <section class="customer-ai-rules-section"><div class="customer-ai-auto-reply-head"><div><h4>${lang === 'zh' ? '五、AI 待审核经验' : '5. AI experiences awaiting review'}</h4><p>${lang === 'zh' ? '聊天内“教AI”或人工修改草稿会进入这里。审核通过后才会用于客户回复。' : 'Teach-AI submissions and edited drafts appear here. Only approved experiences affect replies.'}</p></div></div><div id="customerAiExperiences" class="customer-ai-experience-list"></div></section>
    <div class="customer-ai-rules-footer"><button class="btn primary" onclick="saveCustomerAiRules()">${lang === 'zh' ? '保存全部规则' : 'Save all rules'}</button></div>
  </div>`;
}

function renderCustomerAiKnowledgeEditors() {
  const container = document.getElementById('customerAiKnowledgeEntries');
  if (!container) return;
  const categories = [['core','公司核心规则'],['product','产品知识'],['pricing_warranty','价格与质保'],['branch','分店规则'],['workflow','聊天流程'],['safety','禁止回答/转人工']];
  container.innerHTML = customerAiKnowledgeDrafts.map((row,index) => `<article class="customer-ai-knowledge-card" data-knowledge-index="${index}">
    <div class="customer-ai-playbook-row"><label>${lang==='zh'?'标题':'Title'}<input data-knowledge-field="title" value="${escapeHtml(row.title||'')}"></label><label>${lang==='zh'?'分类':'Category'}<select data-knowledge-field="category">${categories.map(([value,label])=>`<option value="${value}" ${row.category===value?'selected':''}>${lang==='zh'?label:value}</option>`).join('')}</select></label><label class="check-row"><input data-knowledge-field="enabled" type="checkbox" ${row.enabled!==false?'checked':''}><span>${lang==='zh'?'启用':'Enabled'}</span></label></div>
    <div class="customer-ai-playbook-row"><label>${lang==='zh'?'所属分店（可空）':'Branch (optional)'}<select data-knowledge-field="branchId"><option value="">${lang==='zh'?'全公司/不限':'Company / any'}</option>${customerAiBranchDrafts.map(branch=>`<option value="${escapeHtml(branch.id||'')}" ${row.branchId===branch.id?'selected':''}>${escapeHtml(branch.name||branch.city||'')}</option>`).join('')}</select></label><label>${lang==='zh'?'产品关键词（逗号分隔）':'Product keywords'}<input data-knowledge-field="productKeywords" value="${escapeHtml(row.productKeywords||'')}" placeholder="TPU, PPF, 窗膜"></label></div>
    <label>${lang==='zh'?'知识内容':'Knowledge content'}<textarea data-knowledge-field="content" rows="6" maxlength="20000">${escapeHtml(row.content||'')}</textarea></label>
    <div class="mini-actions"><button class="btn danger" type="button" onclick="removeCustomerAiKnowledgeEntry(${index})">${lang==='zh'?'删除知识':'Delete'}</button></div>
  </article>`).join('') || `<div class="empty">${lang==='zh'?'还没有知识条目，请新增。':'No knowledge entries yet.'}</div>`;
}

function readCustomerAiKnowledgeEntries() {
  return [...document.querySelectorAll('#customerAiKnowledgeEntries .customer-ai-knowledge-card')].map((card,index)=>{
    const existing=customerAiKnowledgeDrafts[index]||{}; const value=field=>String(card.querySelector(`[data-knowledge-field="${field}"]`)?.value||'').trim();
    return {id:existing.id||`knowledge-${Date.now()}-${index}`,title:value('title'),category:value('category')||'core',branchId:value('branchId'),productKeywords:value('productKeywords'),content:value('content'),enabled:Boolean(card.querySelector('[data-knowledge-field="enabled"]')?.checked)};
  });
}

function addCustomerAiKnowledgeEntry(){ customerAiKnowledgeDrafts=readCustomerAiKnowledgeEntries(); customerAiKnowledgeDrafts.push({id:`knowledge-${Date.now()}`,title:'',category:'product',branchId:'',productKeywords:'',content:'',enabled:true}); renderCustomerAiKnowledgeEditors(); }
function removeCustomerAiKnowledgeEntry(index){ if(!confirm(lang==='zh'?'确定删除这条知识吗？保存后生效。':'Delete this knowledge entry?'))return; customerAiKnowledgeDrafts=readCustomerAiKnowledgeEntries().filter((_,i)=>i!==index); renderCustomerAiKnowledgeEditors(); }

function renderCustomerAiExperienceEditors(){
  const container=document.getElementById('customerAiExperiences'); if(!container)return;
  container.innerHTML=customerAiExperienceDrafts.map(row=>`<article class="customer-ai-experience-card ${escapeHtml(row.status||'pending')}"><div class="customer-ai-experience-head"><strong>${escapeHtml(row.customerName||row.product||row.city||(lang==='zh'?'AI 教学经验':'AI experience'))}</strong><span>${row.status==='approved'?(lang==='zh'?'已通过':'Approved'):row.status==='rejected'?(lang==='zh'?'已拒绝':'Rejected'):(lang==='zh'?'待审核':'Pending')}</span></div><div class="customer-ai-experience-context"><small>${lang==='zh'?'当时客户场景':'Customer context'}</small><p>${escapeHtml(row.customerContext||'—')}</p></div><div class="customer-ai-experience-grid"><div><small>${lang==='zh'?'原错误回复':'Before'}</small><p>${escapeHtml(row.wrongReply||'—')}</p></div><div><small>${lang==='zh'?'正确说法':'Correction'}</small><p>${escapeHtml(row.correctGuidance||'')}</p></div></div><div class="customer-ai-experience-context reason"><small>${lang==='zh'?'为什么要这样回复':'Why this correction is needed'}</small><p>${escapeHtml(row.replyReason||'—')}</p></div><p class="note">${escapeHtml([row.conversationScenario,row.scope,row.city,row.vehicle,row.product,row.createdBy].filter(Boolean).join(' · '))} · ${formatAppDateTime(row.createdAt||'')}</p><p class="customer-ai-experience-stats">${lang==='zh'?`使用 ${Number(row.useCount||0)} 次 · 客户回复 ${Number(row.customerReplyCount||0)} 次 · 预约 ${Number(row.appointmentCount||0)} 次 · 成交 ${Number(row.saleCount||0)} 次`:`Used ${Number(row.useCount||0)} · Replies ${Number(row.customerReplyCount||0)} · Appointments ${Number(row.appointmentCount||0)} · Sales ${Number(row.saleCount||0)}`}</p><div class="mini-actions">${row.status!=='approved'?`<button class="btn primary" onclick="reviewCustomerAiExperience('${escapeHtml(row.id)}','approved')">${lang==='zh'?'审核通过':'Approve'}</button>`:''}${row.status!=='rejected'?`<button class="btn danger" onclick="reviewCustomerAiExperience('${escapeHtml(row.id)}','rejected')">${lang==='zh'?'拒绝':'Reject'}</button>`:''}</div></article>`).join('')||`<div class="empty">${lang==='zh'?'暂无教学经验。':'No experiences yet.'}</div>`;
}

async function reviewCustomerAiExperience(id,status){ if(!confirm(lang==='zh'?(status==='approved'?'确认审核通过？通过后 AI 会在相关客户中使用。':'确认拒绝这条经验？'):'Confirm review?'))return; try{await api(`/api/customer-ai/experiences/${encodeURIComponent(id)}`,{method:'PUT',body:JSON.stringify({status})}); await loadCustomerAiRules();}catch(err){alert(err.message);} }

function renderCustomerAiPlaybookEditors() {
  const container = document.getElementById('customerAiPlaybook');
  if (!container) return;
  const triggers = [['first','第一次回复'],['second','第二次回复'],['ongoing','第三次及后续'],['pricing','客户询问价格'],['visit','邀请到店'],['escalation','转人工'],['always','每次回复都执行']];
  const mediaCategories = replyTemplateCategories.filter(category => category.id !== 'uncategorized');
  container.innerHTML = customerAiPlaybookDrafts.map((rule, index) => `<article class="customer-ai-playbook-card" data-rule-index="${index}">
    <div class="customer-ai-playbook-number">${index + 1}</div><div class="customer-ai-playbook-fields">
      <div class="customer-ai-playbook-row"><label>${lang === 'zh' ? '规则名称' : 'Rule name'}<input data-rule-field="name" value="${escapeHtml(rule.name || '')}"></label><label>${lang === 'zh' ? '什么时候使用' : 'When to apply'}<select data-rule-field="trigger">${triggers.map(([value,label]) => `<option value="${value}" ${rule.trigger === value ? 'selected' : ''}>${lang === 'zh' ? label : value}</option>`).join('')}</select></label><label class="check-row"><input data-rule-field="enabled" type="checkbox" ${rule.enabled !== false ? 'checked' : ''}><span>${lang === 'zh' ? '启用' : 'Enabled'}</span></label></div>
      <label>${lang === 'zh' ? '这一步必须遵守的详细规则' : 'Instructions for this step'}<textarea data-rule-field="instruction" rows="4" maxlength="3000">${escapeHtml(rule.instruction || '')}</textarea></label>
      <div class="customer-ai-media-rule">
        <div class="customer-ai-media-rule-head"><div><strong>${lang === 'zh' ? '自动带入照片和地址' : 'Automatically include photos and address'}</strong><p>${lang === 'zh' ? 'AI 只会从已批准的云端素材中选择；不相关或已经发过的素材不会重复发送。' : 'AI may only choose approved cloud media and must avoid irrelevant or repeated items.'}</p></div><label class="check-row"><input data-rule-field="autoSelectMedia" type="checkbox" ${rule.autoSelectMedia ? 'checked' : ''}><span>${lang === 'zh' ? '允许 AI 自动选图' : 'Allow AI media selection'}</span></label></div>
        <div class="customer-ai-media-options"><label>${lang === 'zh' ? '本次最多发送图片' : 'Maximum images'}<select data-rule-field="maxImages">${[0,1,2,3].map(value => `<option value="${value}" ${Number(rule.maxImages || 0) === value ? 'selected' : ''}>${value === 0 ? (lang === 'zh' ? '不发送' : 'None') : `${value} ${lang === 'zh' ? '张' : 'image(s)'}`}</option>`).join('')}</select></label><label class="check-row"><input data-rule-field="includeBranchAddress" type="checkbox" ${rule.includeBranchAddress ? 'checked' : ''}><span>${lang === 'zh' ? '客户准备到店时附上已确认分店地址' : 'Include confirmed branch address for a visit'}</span></label></div>
        <fieldset class="customer-ai-media-categories"><legend>${lang === 'zh' ? '允许 AI 选择的图片分类' : 'Image categories AI may use'}</legend>${mediaCategories.map(category => `<label class="check-row"><input data-rule-category="${category.id}" type="checkbox" ${(rule.mediaCategories || []).includes(category.id) ? 'checked' : ''}><span>${escapeHtml(category[lang === 'zh' ? 'zh' : 'en'])}</span></label>`).join('')}</fieldset>
        <label>${lang === 'zh' ? 'AI 选图规则' : 'Media selection instructions'}<textarea data-rule-field="mediaInstruction" rows="3" maxlength="1200" placeholder="${lang === 'zh' ? '例如：PPF客户发断面图；改色膜发效果图和色卡；客户质疑品质时发品牌、施工或质保证明。' : 'Example: PPF cross-section; wrap examples and color cards; quality proof when quality is questioned.'}">${escapeHtml(rule.mediaInstruction || '')}</textarea></label>
        <p class="note">${lang === 'zh' ? `当前云端图片库共有 ${(state.replyTemplates || []).filter(item => item.type === 'image' && item.attachment?.url).length} 张可配置图片。需要新增或调整素材时，请到“云端回复素材库”。` : `${(state.replyTemplates || []).filter(item => item.type === 'image' && item.attachment?.url).length} cloud images are available for configuration.`}</p>
      </div>
      <div class="mini-actions"><button class="btn" onclick="moveCustomerAiPlaybookRule(${index},-1)">↑</button><button class="btn" onclick="moveCustomerAiPlaybookRule(${index},1)">↓</button><button class="btn danger" onclick="removeCustomerAiPlaybookRule(${index})">${lang === 'zh' ? '删除规则' : 'Delete'}</button></div>
    </div></article>`).join('');
}

function readCustomerAiPlaybook() {
  return [...document.querySelectorAll('#customerAiPlaybook .customer-ai-playbook-card')].map((card,index) => { const existing=customerAiPlaybookDrafts[index]||{}; const value=field=>String(card.querySelector(`[data-rule-field="${field}"]`)?.value||'').trim(); return { id:existing.id||`rule-${Date.now()}-${index}`, name:value('name'), trigger:value('trigger'), enabled:Boolean(card.querySelector('[data-rule-field="enabled"]')?.checked), instruction:value('instruction'), autoSelectMedia:Boolean(card.querySelector('[data-rule-field="autoSelectMedia"]')?.checked), includeBranchAddress:Boolean(card.querySelector('[data-rule-field="includeBranchAddress"]')?.checked), maxImages:Number(value('maxImages')||0), mediaCategories:[...card.querySelectorAll('[data-rule-category]:checked')].map(input=>input.dataset.ruleCategory), mediaInstruction:value('mediaInstruction') }; });
}

function addCustomerAiPlaybookRule() { customerAiPlaybookDrafts=readCustomerAiPlaybook(); customerAiPlaybookDrafts.push({id:`rule-${Date.now()}`,name:'',trigger:'always',enabled:true,instruction:'',autoSelectMedia:false,includeBranchAddress:false,maxImages:0,mediaCategories:[],mediaInstruction:''}); renderCustomerAiPlaybookEditors(); }
function removeCustomerAiPlaybookRule(index) { if(customerAiPlaybookDrafts.length<=1)return alert(lang==='zh'?'至少保留一条规则。':'Keep at least one rule.'); customerAiPlaybookDrafts=readCustomerAiPlaybook().filter((_,i)=>i!==index); renderCustomerAiPlaybookEditors(); }
function moveCustomerAiPlaybookRule(index,offset) { const rows=readCustomerAiPlaybook(); const target=index+offset; if(target<0||target>=rows.length)return; [rows[index],rows[target]]=[rows[target],rows[index]]; customerAiPlaybookDrafts=rows; renderCustomerAiPlaybookEditors(); }

async function loadCustomerAiRules() {
  const uiStateAtStart = captureCustomerAiRulesUiState();
  try {
    const info = await api('/api/customer-ai/rules');
    // Operators often start reading or scrolling while this request is still
    // loading. Preserve the position they reached, not the old position from
    // the moment the request began.
    const uiState = captureCustomerAiRulesUiState() || uiStateAtStart;
    customerAiKnowledgeDrafts = (info.knowledgeEntries || []).map(row => ({ ...row }));
    customerAiExperienceDrafts = (info.experiences || []).map(row => ({ ...row }));
    customerAiBranchDrafts = (info.branches || []).map(row => ({ ...row }));
    customerAiPlaybookDrafts = (info.playbook || []).map(row => ({ ...row }));
    renderCustomerAiBranchEditors();
    renderCustomerAiPlaybookEditors();
    renderCustomerAiKnowledgeEditors();
    renderCustomerAiExperienceEditors();
    const meta = document.getElementById('customerAiRulesMeta');
    if (meta) meta.textContent = info.updatedAt ? (lang === 'zh' ? `最后修改：${formatAppDateTime(info.updatedAt)}｜${info.updatedBy || ''}` : `Last updated: ${formatAppDateTime(info.updatedAt)} | ${info.updatedBy || ''}`) : (lang === 'zh' ? '尚未保存独立规则' : 'No saved rules yet');
    restoreCustomerAiRulesUiState(uiState);
  } catch (err) {
    const meta = document.getElementById('customerAiRulesMeta');
    if (meta) meta.textContent = err.message;
  }
}

async function loadAllCustomerAiRules() {
  await Promise.all([loadCustomerAiRules(), loadCustomerAiSettings()]);
}

async function saveCustomerAiRules() {
  const uiStateAtStart = captureCustomerAiRulesUiState();
  const knowledgeEntries=readCustomerAiKnowledgeEntries(); const branches=readCustomerAiBranches(); const playbook=readCustomerAiPlaybook();
  if(!knowledgeEntries.length||knowledgeEntries.some(row=>!row.title||!row.content))return alert(lang==='zh'?'请至少保留一条知识，并填写标题和内容。':'Keep at least one complete knowledge entry.');
  if(!branches.length||branches.some(row=>!row.name||!row.city))return alert(lang==='zh'?'请填写每个分店的名称和城市。':'Complete every branch name and city.');
  if(!playbook.length||playbook.some(row=>!row.name||!row.instruction))return alert(lang==='zh'?'请填写每一条流程规则的名称和详细内容。':'Complete every playbook rule.');
  try { if (!(await saveCustomerAiSettings(true))) return; const info=await api('/api/customer-ai/rules',{method:'PUT',body:JSON.stringify({knowledgeEntries,branches,playbook})}); const uiState=captureCustomerAiRulesUiState()||uiStateAtStart; customerAiKnowledgeDrafts=info.knowledgeEntries||[]; customerAiBranchDrafts=info.branches; customerAiPlaybookDrafts=info.playbook; renderCustomerAiKnowledgeEditors(); renderCustomerAiBranchEditors(); renderCustomerAiPlaybookEditors(); const meta=document.getElementById('customerAiRulesMeta'); if(meta)meta.textContent=lang==='zh'?`保存成功｜${formatAppDateTime(info.updatedAt)}｜${info.updatedBy||''}`:'Rules saved'; restoreCustomerAiRulesUiState(uiState); alert(lang==='zh'?'AI接入、自动回复和全部客服规则已经统一保存。':'AI access, auto reply, and all customer-service rules have been saved.'); } catch(err){alert(err.message);}
}

function renderCustomerAiBranchEditors() {
  const container = document.getElementById('customerAiBranches');
  if (!container) return;
  container.innerHTML = customerAiBranchDrafts.map((branch, index) => `
    <article class="customer-ai-branch-card" data-branch-index="${index}">
      <div class="customer-ai-branch-card-head"><strong>${escapeHtml(branch.name || (lang === 'zh' ? `分店 ${index + 1}` : `Branch ${index + 1}`))}</strong><button class="btn danger" type="button" onclick="removeCustomerAiBranchEditor(${index})">${lang === 'zh' ? '移除' : 'Remove'}</button></div>
      <div class="customer-ai-branch-grid">
        <label>${lang === 'zh' ? '分店名称' : 'Branch name'}<input data-branch-field="name" value="${escapeHtml(branch.name || '')}" placeholder="${lang === 'zh' ? '例如：拉斯维加斯分店' : 'Las Vegas Branch'}"></label>
        <label>${lang === 'zh' ? '主要城市' : 'Primary city'}<input data-branch-field="city" value="${escapeHtml(branch.city || '')}" placeholder="Las Vegas"></label>
        <label class="wide">${lang === 'zh' ? '城市别名（逗号分隔）' : 'City aliases (comma-separated)'}<input data-branch-field="aliases" value="${escapeHtml(branch.aliases || '')}" placeholder="Las Vegas, Vegas"></label>
        <label class="wide">${lang === 'zh' ? '服务城市（逗号分隔）' : 'Service cities (comma-separated)'}<input data-branch-field="serviceCities" value="${escapeHtml(branch.serviceCities || '')}" placeholder="San Diego, Orange County, Irvine"></label>
        <label class="wide">${lang === 'zh' ? '分店地址' : 'Branch address'}<input data-branch-field="address" value="${escapeHtml(branch.address || '')}" placeholder="${lang === 'zh' ? '未填写时 AI 不会编造地址' : 'AI will not invent a missing address'}"></label>
        <label class="wide">${lang === 'zh' ? '该分店专用 AI 规则 / 报价 / 政策' : 'Branch-specific AI rules / pricing / policy'}<textarea data-branch-field="aiKnowledge" rows="5" maxlength="6000" placeholder="${lang === 'zh' ? '只填写本分店独有的价格、营业时间、优惠、政策和话术。' : 'Rules, pricing, hours, promotions, and wording unique to this branch.'}">${escapeHtml(branch.aiKnowledge || '')}</textarea></label>
        <label class="check-row"><input data-branch-field="active" type="checkbox" ${branch.active !== false ? 'checked' : ''}><span>${lang === 'zh' ? '启用该分店' : 'Branch active'}</span></label>
      </div>
    </article>`).join('');
}

function readCustomerAiBranches() {
  return [...document.querySelectorAll('#customerAiBranches .customer-ai-branch-card')].map((card, index) => {
    const value = field => String(card.querySelector(`[data-branch-field="${field}"]`)?.value || '').trim();
    const existing = customerAiBranchDrafts[index] || {};
    return {
      id: existing.id || `branch-${Date.now()}-${index + 1}`,
      name: value('name'), city: value('city'), aliases: value('aliases'), serviceCities: value('serviceCities'), address: value('address'),
      aiKnowledge: value('aiKnowledge'), active: Boolean(card.querySelector('[data-branch-field="active"]')?.checked)
    };
  });
}

function addCustomerAiBranchEditor() {
  customerAiBranchDrafts = readCustomerAiBranches();
  customerAiBranchDrafts.push({ id: `branch-${Date.now()}`, name: '', city: '', aliases: '', serviceCities: '', address: '', aiKnowledge: '', active: true });
  renderCustomerAiBranchEditors();
}

function removeCustomerAiBranchEditor(index) {
  if (customerAiBranchDrafts.length <= 1) return alert(lang === 'zh' ? '至少保留一个分店。' : 'Keep at least one branch.');
  if (!confirm(lang === 'zh' ? '确定从设置中移除这个分店吗？已有客户记录不会删除。' : 'Remove this branch from settings? Existing customer records will not be deleted.')) return;
  customerAiBranchDrafts = readCustomerAiBranches().filter((_, rowIndex) => rowIndex !== index);
  renderCustomerAiBranchEditors();
}

function customerAiKnowledgeTemplate() {
  const zhLines = [
    '【1. AI角色和目标】',
    '- 身份：QUAD Film / QD Auto Image 客服。',
    '- 目标：先了解车型、年份、施工项目和客户时间，再推动报价、到店看样或预约。',
    '',
    '【2. 可以回答】',
    '- 公司服务：车窗膜、透明PPF、彩色PPF、改色膜、建筑膜。',
    '- 公司优势：（请填写材料、施工、质保、经验、门店等真实优势）',
    '',
    '【3. 不可以直接回答 / 必须转人工】',
    '- 未列明的价格、折扣、库存、工期和预约空档不得猜测。',
    '- 投诉、退款、法律责任、质保争议和最终交车承诺必须转人工。',
    '',
    '【4. 报价规则】',
    '- 全车改色膜：（按轿车/SUV/车型填写价格或范围）',
    '- 透明PPF：（按全车/前脸/部位填写价格或范围）',
    '- 彩色PPF：（填写价格或范围）',
    '- 车窗膜：（按车型、部位、膜系列填写价格）',
    '- 报价前必须确认：（车型、年份、施工部位、颜色/膜系列等）',
    '',
    '【5. 公司资料】',
    '- 地址：3359 W Oquendo Rd, Las Vegas, NV 89118',
    '- 联系人/签名：Sabrina / QD Auto Image / 725-304-1424',
    '- 营业时间：（请填写）',
    '- 质保政策：（请填写）',
    '',
    '【6. 回复风格和成交步骤】',
    '- 用英文回复客户，简短、热情、专业。',
    '- 每次只问最关键的一个问题。',
    '- 条件合适时邀请客户到店看膜样，或询问方便预约的日期。',
    '',
    '【7. 常用话术】',
    '- 首次咨询：（请填写）',
    '- 客户只问价格：（请填写）',
    '- 邀请到店：（请填写）'
  ];
  const enLines = [
    '1. AI role and goal',
    '- Act as QUAD Film / QD Auto Image customer service.',
    '- Collect vehicle, year, service, and timing details, then move toward a quote, sample visit, or appointment.',
    '',
    '2. Allowed answers',
    '- Add verified services and company advantages.',
    '',
    '3. Must escalate',
    '- Unlisted prices, discounts, stock, timing, complaints, refunds, legal issues, warranty disputes, and firm promises.',
    '',
    '4. Pricing rules',
    '- Add verified prices or ranges by service, vehicle, material, and required details.',
    '',
    '5. Company facts and approved wording',
    '- Add hours, warranty, verified advantages, and reply templates.'
  ];
  return (lang === 'zh' ? zhLines : enLines).join('\n');
}

function insertCustomerAiKnowledgeTemplate() {
  const knowledge = document.getElementById('customerAiKnowledge');
  if (!knowledge) return;
  if (knowledge.value.trim() && !confirm(lang === 'zh' ? '当前已经有内容。确定用填写模板替换吗？' : 'There is already content. Replace it with the template?')) return;
  knowledge.value = customerAiKnowledgeTemplate();
  knowledge.focus();
}

function renderCustomerAiStatus(info) {
  const status = document.getElementById('customerAiStatus');
  const model = document.getElementById('customerAiModel');
  const knowledge = document.getElementById('customerAiKnowledge');
  const knowledgeMeta = document.getElementById('customerAiKnowledgeMeta');
  if (!status) return;
  if (model && info?.model) model.value = info.model;
  if (knowledge && document.activeElement !== knowledge) knowledge.value = info?.knowledge || '';
  const branchEditorFocused = Boolean(document.activeElement?.closest?.('#customerAiBranches'));
  if (!branchEditorFocused && Array.isArray(info?.branches)) {
    customerAiBranchDrafts = info.branches.map(branch => ({ ...branch }));
    renderCustomerAiBranchEditors();
  }
  if (knowledgeMeta) {
    const updatedAt = info?.knowledgeUpdatedAt ? formatAppDateTime(info.knowledgeUpdatedAt) : '';
    const updatedBy = String(info?.knowledgeUpdatedBy || '').trim();
    knowledgeMeta.textContent = lang === 'zh'
      ? (updatedAt ? `已保存规则｜最后修改：${updatedAt}${updatedBy ? `｜${updatedBy}` : ''}` : '还没有保存规则，可插入模板后填写')
      : (updatedAt ? `Rules saved | Last updated: ${updatedAt}${updatedBy ? ` | ${updatedBy}` : ''}` : 'No rules saved yet; insert the template to begin');
  }
  const auto = info?.autoReply || {};
  const setChecked = (id, value) => { const node = document.getElementById(id); if (node) node.checked = Boolean(value); };
  const setValue = (id, value) => { const node = document.getElementById(id); if (node && value !== undefined) node.value = value; };
  setChecked('customerAiAutoEnabled', auto.enabled);
  setChecked('customerAiAutoMeta', auto.channels?.meta);
  setChecked('customerAiAutoYelp', auto.channels?.yelp);
  setChecked('customerAiAutoSms', auto.channels?.sms);
  setChecked('customerAiAutoLowRisk', auto.autoSendLowRisk !== false);
  setValue('customerAiAutoDelay', auto.delaySeconds || 30);
  setValue('customerAiAutoSchedule', auto.schedule || 'always');
  setValue('customerAiAutoStart', auto.businessStart || '09:00');
  setValue('customerAiAutoEnd', auto.businessEnd || '18:00');
  setValue('customerAiAutoMax', auto.maxConsecutive || 2);
  const logs = document.getElementById('customerAiAutoLogs');
  if (logs) logs.innerHTML = (info?.autoReplyLogs || []).length ? info.autoReplyLogs.map(row => `<div><time>${escapeHtml(formatAppDateTime(row.createdAt || ''))}</time><b>${escapeHtml(row.status || '')}</b><span>${escapeHtml(row.channel || '')} ${escapeHtml(row.customer || '')}</span><small>${escapeHtml(row.detail || '')}</small></div>`).join('') : `<p class="note">${lang === 'zh' ? '暂时没有自动回复记录' : 'No auto-reply activity yet'}</p>`;
  if (!info) {
    status.textContent = lang === 'zh' ? '状态读取失败' : 'Failed to load status';
    return;
  }
  const source = info.source === 'env'
    ? (lang === 'zh' ? 'Railway环境变量' : 'Railway env var')
    : info.source === 'settings'
      ? (lang === 'zh' ? '系统设置' : 'System settings')
      : (lang === 'zh' ? '未配置' : 'Not configured');
  const mask = info.keyMask ? ` ${info.keyMask}` : '';
  status.textContent = lang === 'zh'
    ? `状态：${info.configured ? '已配置' : '未配置'}｜来源：${source}${mask}`
    : `Status: ${info.configured ? 'Configured' : 'Not configured'} | Source: ${source}${mask}`;
}

async function loadCustomerAiSettings() {
  const status = document.getElementById('customerAiStatus');
  if (status) status.textContent = lang === 'zh' ? '正在读取状态...' : 'Loading status...';
  try {
    renderCustomerAiStatus(await api('/api/customer-ai/settings'));
  } catch (err) {
    if (status) status.textContent = err.message;
  }
}

async function saveCustomerAiSettings(silent = false) {
  const apiKeyInput = document.getElementById('customerAiApiKey');
  const modelInput = document.getElementById('customerAiModel');
  const apiKey = String(apiKeyInput?.value || '').trim();
  try {
    const info = await api('/api/customer-ai/settings', {
      method: 'PUT',
      body: JSON.stringify({
        apiKey,
        model: String(modelInput?.value || 'gpt-5-mini').trim(),
        autoReply: {
          enabled: Boolean(document.getElementById('customerAiAutoEnabled')?.checked),
          channels: {
            meta: Boolean(document.getElementById('customerAiAutoMeta')?.checked),
            yelp: Boolean(document.getElementById('customerAiAutoYelp')?.checked),
            sms: Boolean(document.getElementById('customerAiAutoSms')?.checked)
          },
          delaySeconds: Number(document.getElementById('customerAiAutoDelay')?.value || 30),
          schedule: document.getElementById('customerAiAutoSchedule')?.value || 'always',
          businessStart: document.getElementById('customerAiAutoStart')?.value || '09:00',
          businessEnd: document.getElementById('customerAiAutoEnd')?.value || '18:00',
          maxConsecutive: Number(document.getElementById('customerAiAutoMax')?.value || 2),
          autoSendLowRisk: Boolean(document.getElementById('customerAiAutoLowRisk')?.checked)
        }
      })
    });
    if (apiKeyInput) apiKeyInput.value = '';
    renderCustomerAiStatus(info);
    if (!silent) alert(lang === 'zh' ? 'AI运行设置已保存。' : 'AI runtime settings saved.');
    return true;
  } catch (err) {
    alert(err.message);
    return false;
  }
}

async function disableCustomerAiAutoReply() {
  if (!confirm(lang === 'zh' ? '确定立即关闭所有渠道的 AI 自动回复吗？' : 'Stop AI auto reply on every channel now?')) return;
  try {
    const info = await api('/api/customer-ai/auto-reply/disable', { method: 'POST', body: '{}' });
    renderCustomerAiStatus(info);
    alert(lang === 'zh' ? 'AI自动回复已关闭。' : 'AI auto reply stopped.');
  } catch (err) {
    alert(err.message);
  }
}

async function clearCustomerAiKey() {
  const message = lang === 'zh'
    ? '确定清除系统内保存的 OpenAI API Key 吗？如果 Railway 环境变量已配置，系统仍会继续使用环境变量。'
    : 'Clear the saved OpenAI API Key? If the Railway env var is configured, the system will still use it.';
  if (!confirm(message)) return;
  try {
    const info = await api('/api/customer-ai/settings', {
      method: 'PUT',
      body: JSON.stringify({
        clearApiKey: true,
        model: String(document.getElementById('customerAiModel')?.value || 'gpt-5-mini').trim()
      })
    });
    const apiKeyInput = document.getElementById('customerAiApiKey');
    if (apiKeyInput) apiKeyInput.value = '';
    renderCustomerAiStatus(info);
    alert(lang === 'zh' ? '系统内保存的AI钥匙已清除。' : 'Saved AI key cleared.');
  } catch (err) {
    alert(err.message);
  }
}

async function saveMyProfile() {
  try {
    const body = await api('/api/me', {
      method: 'PUT',
      body: JSON.stringify({
        name: document.getElementById('myName').value,
        email: document.getElementById('myEmail').value,
        avatarDataUrl: document.getElementById('myAvatarDataUrl')?.value || ''
      })
    });
    user = body.user;
    state = body.data;
    localStorage.setItem('filmShopCloud.lastEmail', user.email || '');
    broadcastDataChange();
    renderAuth();
    render();
    alert(lang === 'zh' ? '账号邮箱已保存。下次请用新邮箱登录。' : 'Account email saved. Please use the new email next time you log in.');
  } catch (err) {
    alert(err.message);
  }
}

async function changePassword() {
  try {
    await api('/api/change-password', {
      method: 'POST',
      body: JSON.stringify({
        oldPassword: document.getElementById('oldPassword').value,
        newPassword: document.getElementById('newPassword').value
      })
    });
    alert(lang === 'zh' ? '密码已修改。请用新密码重新登录。' : 'Password changed. Please log in again with the new password.');
    token = '';
    localStorage.removeItem('filmShopCloud.token');
    state = null;
    user = null;
    stopAutoSync();
    stopRealtimeSync();
    renderAuth();
  } catch (err) {
    alert(err.message);
  }
}

async function sendTomorrowScheduleReminder() {
  try {
    const result = await api('/api/schedules/send-reminders', {
      method: 'POST',
      body: JSON.stringify({})
    });
    await sync({ silent: true });
    if (result.message) return alert(result.message);
    alert(lang === 'zh'
      ? `明天提醒处理完成：发送 ${result.sent}，跳过 ${result.skipped}，失败 ${result.failed}`
      : `Reminder complete: sent ${result.sent}, skipped ${result.skipped}, failed ${result.failed}`);
  } catch (err) {
    alert(err.message);
  }
}

function renderMetaSettingsStatus(info) {
  const status = document.getElementById('metaSettingsStatus');
  const graphVersion = document.getElementById('metaGraphVersion');
  const messengerWebhook = document.getElementById('metaMessengerWebhookUrl');
  if (graphVersion && info?.graphVersion) graphVersion.value = info.graphVersion;
  if (messengerWebhook && (info?.unifiedWebhookUrl || info?.webhookUrl)) messengerWebhook.value = info.unifiedWebhookUrl || info.webhookUrl;
  if (!status) return;
  if (!info) {
    status.textContent = lang === 'zh' ? '状态读取失败' : 'Failed to load status';
    return;
  }
  const token = info.pageAccessTokenMask ? ` Page ${info.pageAccessTokenMask}` : '';
  const verify = info.verifyTokenMask ? ` Verify ${info.verifyTokenMask}` : '';
  status.textContent = lang === 'zh'
    ? `密钥：${info.messengerReady ? '已配置' : '未完整配置'}｜签名校验：${info.signatureCheckEnabled ? '已开启' : '未开启'}｜Meta 订阅/权限需在 Developers 后台另行确认${token}${verify}`
    : `Keys: ${info.messengerReady ? 'Configured' : 'Incomplete'} | Signature check: ${info.signatureCheckEnabled ? 'On' : 'Off'} | Verify Meta subscriptions/permissions separately in Developers${token}${verify}`;
}

async function loadMetaSettings() {
  const status = document.getElementById('metaSettingsStatus');
  if (status) status.textContent = lang === 'zh' ? '正在读取状态...' : 'Loading status...';
  try {
    renderMetaSettingsStatus(await api('/api/meta/settings'));
  } catch (err) {
    if (status) status.textContent = err.message;
  }
}

async function saveMetaSettings() {
  const pageAccessTokenInput = document.getElementById('metaPageAccessToken');
  const verifyTokenInput = document.getElementById('metaVerifyToken');
  const appSecretInput = document.getElementById('metaAppSecret');
  const pageAccessToken = String(pageAccessTokenInput?.value || '').trim();
  const verifyToken = String(verifyTokenInput?.value || '').trim();
  const appSecret = String(appSecretInput?.value || '').trim();
  if (!pageAccessToken && !verifyToken && !appSecret) return alert(lang === 'zh' ? '请至少填写一个要保存的 Meta 配置。' : 'Enter at least one Meta setting to save.');
  try {
    const info = await api('/api/meta/settings', {
      method: 'PUT',
      body: JSON.stringify({
        pageAccessToken,
        verifyToken,
        appSecret,
        graphVersion: String(document.getElementById('metaGraphVersion')?.value || 'v23.0').trim()
      })
    });
    if (pageAccessTokenInput) pageAccessTokenInput.value = '';
    if (verifyTokenInput) verifyTokenInput.value = '';
    if (appSecretInput) appSecretInput.value = '';
    renderMetaSettingsStatus(info);
    alert(lang === 'zh' ? 'Meta 设置已加密保存。' : 'Meta settings encrypted and saved.');
  } catch (err) {
    alert(err.message);
  }
}

async function clearMetaSettings() {
  const message = lang === 'zh'
    ? '确定清除系统内保存的 Meta Token、Verify Token 和 App Secret 吗？如果 Railway 环境变量已配置，系统仍会继续使用环境变量。'
    : 'Clear saved Meta Token, Verify Token, and App Secret? Railway env vars will still take priority if configured.';
  if (!confirm(message)) return;
  try {
    const info = await api('/api/meta/settings', {
      method: 'PUT',
      body: JSON.stringify({
        clearPageAccessToken: true,
        clearVerifyToken: true,
        clearAppSecret: true,
        graphVersion: String(document.getElementById('metaGraphVersion')?.value || 'v23.0').trim()
      })
    });
    renderMetaSettingsStatus(info);
    alert(lang === 'zh' ? '系统内保存的 Meta 密钥已清除。' : 'Saved Meta keys cleared.');
  } catch (err) {
    alert(err.message);
  }
}

async function showSystemInfo() {
  try {
    const info = await api('/api/system/info');
    const aiText = info.ai
      ? `\n客户AI：${info.ai.configured ? '已配置' : '未配置'}\nAI来源：${info.ai.source || '—'}\nAI模型：${info.ai.model || '—'}`
      : '';
    const metaText = info.meta
      ? `\nMeta私信：${info.meta.messengerReady ? '已配置' : '未完整配置'}\nMeta Webhook：${info.meta.webhookUrl || '—'}`
      : '';
    alert(`当前版本：${info.app.version}\n构建号：${info.app.build}\n升级通道：${info.update.channel}\n远程升级：${info.update.allowRemoteUpgrade ? '已开启' : '未开启'}${aiText}${metaText}`);
  } catch (err) {
    alert(err.message);
  }
}

async function checkUpdate() {
  try {
    const info = await api('/api/system/check-update');
    alert(info.message || '当前没有可用升级。');
  } catch (err) {
    alert(err.message);
  }
}

async function createManualBackup() {
  try {
    const result = await api('/api/backups', { method: 'POST', body: JSON.stringify({}) });
    alert(lang === 'zh' ? `备份已创建：${result.fileName}` : `Backup created: ${result.fileName}`);
  } catch (err) {
    alert(err.message);
  }
}

async function showBackups() {
  try {
    const result = await api('/api/backups');
    const rows = result.backups || [];
    const html = `<div class="table-wrap"><table><thead><tr><th>${lang === 'zh' ? '文件' : 'File'}</th><th>${lang === 'zh' ? '类型' : 'Type'}</th><th>${lang === 'zh' ? '时间' : 'Time'}</th><th>${lang === 'zh' ? '大小' : 'Size'}</th><th></th></tr></thead><tbody>
      ${rows.map(item => `<tr><td>${escapeHtml(item.name)}</td><td>${backupTypeName(item.type)}</td><td>${escapeHtml(new Date(item.createdAt).toLocaleString())}</td><td>${Math.ceil(Number(item.size || 0) / 1024)} KB</td><td><button class="btn" onclick="downloadBackup('${escapeHtml(item.name)}')">${lang === 'zh' ? '下载' : 'Download'}</button></td></tr>`).join('')}
      ${rows.length ? '' : `<tr><td colspan="5" class="note">${lang === 'zh' ? '还没有备份。' : 'No backups yet.'}</td></tr>`}
    </tbody></table></div>`;
    openModal(lang === 'zh' ? '数据库备份' : 'Database Backups', html, closeModal);
    document.getElementById('modalSave').textContent = lang === 'zh' ? '关闭' : 'Close';
  } catch (err) {
    alert(err.message);
  }
}

function backupTypeName(type) {
  return {
    daily: lang === 'zh' ? '每日自动' : 'Daily',
    manual: lang === 'zh' ? '手动' : 'Manual',
    system: lang === 'zh' ? '系统' : 'System'
  }[type] || type || '';
}

async function downloadBackup(fileName) {
  try {
    const res = await fetch(`/api/backups/${encodeURIComponent(fileName)}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || '下载失败');
    }
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(a.href);
  } catch (err) {
    alert(err.message);
  }
}

function readFileAsDataUrl(file) {
  return readBlobAsDataUrl(file);
}

async function readBlobAsDataUrl(blob) {
  if (blob?.arrayBuffer) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = '';
    const chunkSize = 0x8000;
    for (let index = 0; index < bytes.length; index += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
    }
    return `data:${blob.type || 'application/octet-stream'};base64,${btoa(binary)}`;
  }
  if (typeof FileReader !== 'undefined') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error || new Error('File read failed'));
      reader.readAsDataURL(blob);
    });
  }
  throw new Error(lang === 'zh' ? '这个浏览器暂时无法读取附件' : 'This browser cannot read the attachment');
}

async function importShipmentFile(file) {
  if (!file) return;
  try {
    const fileBase64 = await readFileAsDataUrl(file);
    const result = await api('/api/shipments/import', {
      method: 'POST',
      body: JSON.stringify({ fileName: file.name, fileBase64 })
    });
    state = result.data;
    render();
    broadcastDataChange();
    alert(lang === 'zh' ? `已导入 ${result.imported} 条在途货物。` : `Imported ${result.imported} inbound shipments.`);
  } catch (err) {
    alert(err.message || (lang === 'zh' ? '导入失败。' : 'Import failed.'));
  }
}

function handleShipmentPhotoUpload(file) {
  if (!file) return;
  alert(lang === 'zh'
    ? '拍照上传端口已经打开。图片自动识别需要后续配置 OCR 服务；目前请先用 Excel/CSV 导入，或手动新增在途货物。'
    : 'Photo upload is reserved. Automatic recognition requires an OCR service; for now, use Excel/CSV import or add the shipment manually.');
}

function installPrompt() {
  if (deferredInstall) {
    deferredInstall.prompt();
    deferredInstall.userChoice.finally(() => {
      deferredInstall = null;
    });
    return;
  }
  const url = window.location.origin;
  const content = `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0">\n<dict>\n  <key>URL</key>\n  <string>${url}</string>\n</dict>\n</plist>\n`;
  const blob = new Blob([content], { type: 'application/xml' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = lang === 'zh' ? 'QUAD全球管理系统.webloc' : 'QUAD Global Management System.webloc';
  a.click();
  URL.revokeObjectURL(a.href);
  alert(lang === 'zh'
    ? '如果浏览器弹出安装窗口，请选择安装，这样桌面图标会使用 QUAD FILM 品牌标。若没有弹窗，已下载备用快捷方式。'
    : 'If the browser shows an install prompt, choose Install so the desktop icon uses the QUAD FILM brand icon. If no prompt appears, a fallback shortcut was downloaded.');
}

function formHtml(fields) {
  return `<div class="form-grid">${fields.map(f => {
    const [id, label, type, value, options, cls] = f;
    if (type === 'textarea') return `<label class="${cls || ''}">${label}<textarea id="${id}">${escapeHtml(value || '')}</textarea></label>`;
    if (type === 'select') return `<label class="${cls || ''}">${label}<select id="${id}">${options.map(o => Array.isArray(o) ? `<option value="${o[0]}" ${String(value) === String(o[0]) ? 'selected' : ''}>${o[1]}</option>` : `<option value="${o}" ${String(value) === String(o) ? 'selected' : ''}>${o}</option>`).join('')}</select></label>`;
    if (type === 'skuSearch') return salesOrderSkuSearchHtml(id, label, value, cls);
    if (type === 'workshopSkuSearch') return workshopSkuSearchHtml(id, label, value, cls);
    if (type === 'shipmentSkuSearch') return shipmentSkuSearchHtml(id, label, value, cls);
    if (type === 'avatar') return profileAvatarEditor({ name: document.getElementById('myName')?.value || '', avatarDataUrl: value || '' }, id, 'employeeAvatarPreview', 'handleEmployeeAvatarUpload(event)', 'clearEmployeeAvatar()');
    if (type === 'readonly') return `<label class="${cls || ''}">${label}<input id="${id}" type="text" value="${escapeHtml(value ?? '')}" readonly /></label>`;
    if (type === 'multi') {
      const values = new Set(Array.isArray(value) ? value.map(String) : String(value || '').split(','));
      return `<div class="${cls || ''} field-block"><span>${label}</span><div class="check-list" id="${id}" data-multi-field="${id}">
        ${options.map(o => {
          const optionValue = Array.isArray(o) ? String(o[0]) : String(o);
          const optionLabel = Array.isArray(o) ? o[1] : o;
          return `<label class="check-row"><input type="checkbox" value="${escapeHtml(optionValue)}" ${values.has(optionValue) ? 'checked' : ''} /><span>${escapeHtml(optionLabel)}</span></label>`;
        }).join('')}
      </div></div>`;
    }
    return `<label class="${cls || ''}">${label}<input id="${id}" type="${type}" value="${escapeHtml(value ?? '')}" /></label>`;
  }).join('')}</div>`;
}

function shipmentSkuSearchRows(query = '') {
  const keyword = normalizeSearchText(query);
  return (state.products || []).filter(product => !keyword || normalizeSearchText([
    product.sku, product.name, product.category, product.location
  ].join(' ')).includes(keyword)).slice(0, 30);
}

function shipmentSkuSearchHtml(id, label, value, cls = '') {
  return `<label class="${cls || ''} shipment-sku-field">${label}
    <div class="shipment-sku-search">
      <input id="${id}" value="${escapeHtml(value || '')}" autocomplete="off" placeholder="${lang === 'zh' ? '输入 SKU、产品名、颜色搜索；也可直接填新型号' : 'Search SKU, product, or color; or enter a custom model'}" onfocus="updateShipmentSkuSearch(this,true)" oninput="updateShipmentSkuSearch(this,true)" onkeydown="handleShipmentSkuSearchKey(event)" onblur="setTimeout(()=>document.getElementById('${id}SearchResults')?.classList.remove('open'),150)">
      <div id="${id}SearchResults" class="shipment-sku-results"></div>
    </div>
    <small>${lang === 'zh' ? '搜索不到时可直接保留输入内容，作为个性化型号保存。' : 'If no match exists, keep the typed value as a custom model.'}</small>
  </label>`;
}

function updateShipmentSkuSearch(input, open = false) {
  const results = document.getElementById(`${input.id}SearchResults`);
  if (!results) return;
  const rows = shipmentSkuSearchRows(input.value);
  results.innerHTML = rows.length ? rows.map(product => `<button type="button" data-sku="${escapeHtml(product.sku)}" onmousedown="event.preventDefault();selectShipmentSku('${escapeJs(input.id)}',this.dataset.sku)"><strong>${escapeHtml(product.sku)}</strong><span>${escapeHtml(product.name || '')}</span><small>${escapeHtml(product.category || '')}${product.qty !== undefined ? ` · ${lang === 'zh' ? '库存' : 'Stock'} ${escapeHtml(product.qty)}` : ''}</small></button>`).join('') : `<div class="shipment-sku-custom-hint">${input.value.trim() ? (lang === 'zh' ? `没有找到，可直接使用“${escapeHtml(input.value.trim())}”作为新型号` : `No match. Use “${escapeHtml(input.value.trim())}” as a custom model.`) : (lang === 'zh' ? '输入内容开始搜索' : 'Type to search')}</div>`;
  results.classList.toggle('open', Boolean(open));
}

function selectShipmentSku(inputId, sku) {
  const input = document.getElementById(inputId);
  if (!input) return;
  input.value = sku || '';
  document.getElementById(`${inputId}SearchResults`)?.classList.remove('open');
  input.focus();
}

function handleShipmentSkuSearchKey(event) {
  if (event.key === 'Escape') event.target.closest('.shipment-sku-search')?.querySelector('.shipment-sku-results')?.classList.remove('open');
  if (event.key === 'Enter') {
    const first = event.target.closest('.shipment-sku-search')?.querySelector('.shipment-sku-results button');
    if (first) { event.preventDefault(); selectShipmentSku(event.target.id, first.dataset.sku); }
  }
}

function permissionEditor(permissions) {
  return `<div class="wide" style="margin-top:16px">
    <h4 style="margin:0 0 10px">${lang === 'zh' ? '权限设置' : 'Permissions'}</h4>
    <div class="permission-grid">
      ${permissionLabels.filter(([key]) => !ownerGrantedPermissions.includes(key) || user?.role === 'owner').map(([key, zh, en]) => `
        <label class="check-row">
          <input type="checkbox" data-permission="${key}" ${permissions[key] ? 'checked' : ''} />
          <span>${lang === 'zh' ? zh : en}</span>
        </label>
      `).join('')}
    </div>
    <p class="note">${lang === 'zh' ? '角色会提供默认权限，这里可以单独开关。老板账号始终拥有全部权限。' : 'Roles provide default permissions. You can override them here. Owner accounts always keep all permissions.'}</p>
  </div>`;
}

function readPermissions() {
  return Object.fromEntries([...document.querySelectorAll('[data-permission]')].map(input => [input.dataset.permission, input.checked]));
}

function applyRolePermissions(role) {
  const permissions = roleDefaultPermissions(role);
  document.querySelectorAll('[data-permission]').forEach(input => {
    if (ownerGrantedPermissions.includes(input.dataset.permission)) return;
    input.checked = Boolean(permissions[input.dataset.permission]);
  });
}

function roleDefaultPermissions(role) {
  const none = Object.fromEntries(permissionLabels.map(([key]) => [key, false]));
  const all = Object.fromEntries(permissionLabels.map(([key]) => [key, true]));
  const byRole = {
    owner: all,
    manager: { ...all, fieldSalesManage: false, customerCodexChat: false, websiteMessagesReceive: false, petOrdersManage: false, wrapProductionView: false, wrapProductionPrint: false },
    frontdesk: { ...none, jobsView: true, jobsCreate: true, pricingView: true, ordersView: true, ordersEdit: true, shipmentsView: true, schedulesView: true, leadsView: true, leadsEdit: true, prospectsView: true, prospectsEdit: true, reimbursementsView: true, reimbursementsCreate: true },
    sales: { ...none, jobsView: true, jobsCreate: true, pricingView: true, ordersView: true, ordersEdit: true, shipmentsView: true, schedulesView: true, leadsView: true, leadsEdit: true, prospectsView: true, prospectsEdit: true, reimbursementsView: true, reimbursementsCreate: true, fieldSalesView: true, fieldSalesEdit: true },
    clerk: { ...none, jobsView: true, jobsCreate: true, jobsEdit: true, pricingView: true, inventoryView: true, ordersView: true, ordersEdit: true, shipmentsView: true, shipmentsEdit: true, schedulesView: true, schedulesEdit: true, leadsView: true, leadsEdit: true, prospectsView: true, prospectsEdit: true, expensesView: true, expensesEdit: true, reimbursementsView: true, reimbursementsCreate: true },
    warehouse: { ...none, inventoryView: true, inventoryEdit: true, ordersView: true, shipmentsView: true, shipmentsEdit: true, schedulesView: true, reimbursementsView: true, reimbursementsCreate: true },
    installer: { ...none, jobsView: true, reimbursementsView: true, reimbursementsCreate: true },
    finance: { ...none, jobsView: true, ordersView: true, shipmentsView: true, schedulesView: true, leadsView: true, prospectsView: true, commissionView: true, reportsView: true, fullFinanceView: true, expensesView: true, expensesEdit: true, inventoryView: true, settingsEdit: true, reimbursementsView: true, reimbursementsCreate: true, reimbursementsApprove: true }
  };
  return byRole[role] || none;
}

function openModal(title, html, onSave) {
  uiNavigationRevision += 1;
  stopMessageTimeZones();
  document.getElementById('modal').classList.remove('message-modal-open', 'confirmation-modal-open', 'personal-note-modal-open', 'warranty-modal-open', 'portal-customer-mailbox-open');
  document.body.classList.add('modal-lock');
  const workspace = document.getElementById('prospectWorkspace');
  if (workspace) workspace.style.pointerEvents = 'none';
  document.getElementById('modalTitle').textContent = title;
  const headerAction = document.getElementById('modalHeaderAction');
  if (headerAction) {
    headerAction.hidden = true;
    headerAction.disabled = false;
    headerAction.textContent = '';
    headerAction.onclick = null;
  }
  const deleteButton = document.getElementById('modalDelete');
  if (deleteButton) {
    deleteButton.hidden = true;
    deleteButton.disabled = false;
    deleteButton.className = 'btn danger';
    deleteButton.textContent = lang === 'zh' ? '删除' : 'Delete';
    deleteButton.onclick = null;
  }
  document.getElementById('modalBody').innerHTML = html;
  document.getElementById('modalSave').onclick = onSave === closeModal ? closeModal : () => runModalSave(onSave);
  document.getElementById('modalSave').hidden = false;
  document.getElementById('modalSave').disabled = false;
  document.getElementById('modalSave').textContent = t('save');
  document.getElementById('modalSave').dataset.saveState = 'idle';
  const cancel = document.querySelector('.dialog footer .btn[onclick="closeModal()"]');
  if (cancel) cancel.textContent = t('cancel');
  document.getElementById('modal').classList.add('open');
}

function showActionFeedback(message, type = 'success') {
  let notice = document.getElementById('appActionFeedback');
  if (!notice) {
    notice = document.createElement('div');
    notice.id = 'appActionFeedback';
    notice.setAttribute('role', 'status');
    notice.setAttribute('aria-live', 'polite');
    document.body.appendChild(notice);
  }
  clearTimeout(showActionFeedback.timer);
  notice.textContent = String(message || '');
  notice.className = `app-action-feedback ${type} show`;
  showActionFeedback.timer = setTimeout(() => notice.classList.remove('show'), type === 'error' ? 7000 : 4200);
}

function closeModal() {
  internalHistory = null;
  uiNavigationRevision += 1;
  stopMessageTimeZones();
  closeReplyTemplateVideoPreview();
  if (document.getElementById('modal')?.classList.contains('personal-note-modal-open')) clearPersonalNoteDraftAttachments();
  if (messageRecorder && messageRecorder.state === 'recording') {
    messageVoiceDiscard = true;
    messageVoiceHeld = false;
    stopMessageVoiceTimer();
    messageRecorder.stop();
  }
  messageThreadResizeObserver?.disconnect();
  messageThreadResizeObserver = null;
  clearMessageThreadLatestTimers();
  document.getElementById('modal').classList.remove('open', 'message-modal-open', 'confirmation-modal-open', 'personal-note-modal-open', 'warranty-modal-open', 'portal-customer-mailbox-open');
  document.getElementById('modal').classList.remove('reply-library-open');
  document.body.classList.remove('modal-lock');
  const workspace = document.getElementById('prospectWorkspace');
  if (workspace) workspace.style.pointerEvents = '';
}
function readForm(ids) {
  return Object.fromEntries(ids.map(id => {
    const multi = document.querySelector(`[data-multi-field="${id}"]`);
    if (multi) return [id, [...multi.querySelectorAll('input:checked')].map(input => input.value)];
    return [id, document.getElementById(id).value];
  }));
}
function numeric(data, keys) { keys.forEach(k => data[k] = Number(data[k] || 0)); return data; }
function serviceOptions() { return [['tint',t('tint')], ['wrap',t('wrap')], ['vinylWrap',t('vinylWrap')], ['ppf',t('ppf')], ['ceramic',t('ceramic')]]; }
function installerOptions() { return [['',t('unassigned')], ...state.installers.map(i => [i.id, i.name])]; }
function installerMultiOptions() { return state.installers.map(i => [i.id, i.name]); }
function activeCustomerServiceReps() { return (state.customerServiceReps || []).filter(rep => rep.active !== false); }
function customerServiceOptions() { return [['',t('unassigned')], ...activeCustomerServiceReps().map(rep => [rep.id, rep.name])]; }
function activeEmployeeOptions() {
  return (state.users || []).filter(employee => employee.active && employee.role !== 'owner').map(employee => [employee.id, `${employee.name} · ${employee.email || ''}`]);
}
function scheduleTypeOptions() {
  return [['work', scheduleTypeName('work')], ['makeup', scheduleTypeName('makeup')], ['adjustedRest', scheduleTypeName('adjustedRest')], ['off', scheduleTypeName('off')]];
}
function salesOrderMovementOptions(sku = '') {
  const pendingOrders = (state.salesOrders || []).flatMap(order => {
    if (order.status !== '待出库') return [];
    return salesOrderLineItems(order)
      .filter(line => !isCustomPrintedFilmSku(line.item) && (!sku || line.item === sku))
      .map(line => ({ order, line }));
  });
  return [['', lang === 'zh' ? '不关联订单' : 'No related order'], ...pendingOrders.map(({ order, line }) => [
    order.id,
    `${order.orderNo || order.date} · ${order.customer || ''} · ${line.item} · ${Number(line.qty || 0)}`
  ])];
}
function leadSourceOptions() { return ['Yelp','Google Maps','Meta / Facebook','Meta / Instagram','Instagram','Website','Phone Call','Walk-in','Referral','Other']; }
function prospectStatusOptions(includeConverted = true) {
  const options = lang === 'zh'
    ? ['新意向','已邀约','暂时无需回复','已预约','已到店','未接通','无效']
    : [['新意向','New Intent'],['已邀约','Invited'],['暂时无需回复','No Reply Needed'],['已预约','Appointment Set'],['已到店','Arrived'],['未接通','No Answer'],['无效','Invalid']];
  if (!includeConverted) return options;
  const converted = lang === 'zh' ? '已转施工单' : ['已转施工单','Converted to Job'];
  options.splice(5, 0, converted);
  return options;
}
function normalizeProspectIntentValue(value) {
  const text = String(value || '').trim();
  const key = text.toLowerCase();
  if (['高','高意向','hot','high','high intent'].includes(key)) return '高意向';
  if (['中','优质','qualified','good','medium'].includes(key)) return '优质';
  if (['低','low'].includes(key)) return '低';
  return text || '普通';
}
function prospectIntentOptions() {
  return lang === 'zh'
    ? ['高意向','优质','普通','低']
    : [['高意向','High Intent'],['优质','Qualified'],['普通','Normal'],['低','Low']];
}
function leadTypeOptions() {
  return [['online', lang === 'zh' ? '线上引流' : 'Online Lead'], ['walkin', lang === 'zh' ? '自然到店' : 'Walk-in'], ['phone', lang === 'zh' ? '电话询问' : 'Phone Inquiry'], ['relationship', lang === 'zh' ? '自己关系' : 'Own Relationship']];
}
function customerTypeOptions() { return [['toc','TOC'], ['tob','TOB']]; }
function saleTypeOptions() { return [['install', lang === 'zh' ? '包工包料贴膜' : 'Install + Material'], ['materialOnly', lang === 'zh' ? '只卖膜' : 'Film Only']]; }
function salesOrderTypeOptions() {
  return [
    ['retail-us', t('retailUs')],
    ['retail-non-us', t('retailNonUs')],
    ['wholesale-us', t('wholesaleUs')],
    ['wholesale-non-us', t('wholesaleNonUs')]
  ];
}
function salesOrderTypeName(type) {
  const names = Object.fromEntries(salesOrderTypeOptions());
  return names[type] || (type === 'wholesale' ? t('wholesale') : type === 'retail' ? t('retail') : escapeHtml(type || ''));
}
function commissionPlanOptions() {
  return [
    ['judy','Judy / 自然到店 / TOB'],
    ['onlineTier',lang === 'zh' ? '线上TOC阶梯' : 'Online TOC Tier'],
    ['managerTier',lang === 'zh' ? '店长接待阶梯' : 'Manager Reception Tier'],
    ['operationTier',lang === 'zh' ? '杭州运营阶梯' : 'Operations Tier'],
    ['couple',lang === 'zh' ? 'Angelina/Jackson 阶梯' : 'Angelina/Jackson Tier'],
    ['salesPercent30',lang === 'zh' ? '美国销售 30%' : 'US Sales 30%'],
    ['foreignTrade6',lang === 'zh' ? '外贸引荐 6%' : 'Referral 6%'],
    ['foreignTrade20',lang === 'zh' ? '外贸1099 20%' : '1099 Foreign Trade 20%']
  ];
}
function leadTypeName(value) { return Object.fromEntries(leadTypeOptions())[value] || value || ''; }
function commissionPlanName(value) { return Object.fromEntries(commissionPlanOptions())[value || 'onlineTier'] || value || ''; }
function prospectStatusName(value) { return Object.fromEntries(prospectStatusOptions().map(option => Array.isArray(option) ? option : [option, option]))[value] || value || ''; }
function prospectIntentName(value) { return Object.fromEntries(prospectIntentOptions().map(option => Array.isArray(option) ? option : [option, option]))[value] || value || ''; }
function leadStatusOptions() {
  return lang === 'zh'
    ? ['新客资','已邀约','已到店','已成交','未成交','无效']
    : [['新客资','New'],['已邀约','Invited'],['已到店','Arrived'],['已成交','Closed'],['未成交','Not Closed'],['无效','Invalid']];
}
function roleOptions() { return ['manager','frontdesk','sales','clerk','warehouse','installer','finance'].map(k => [k, t(k)]); }

function setupMovementStockGuard() {
  const skuInput = document.getElementById('sku');
  const typeInput = document.getElementById('type');
  const qtyInput = document.getElementById('qty');
  const orderInput = document.getElementById('salesOrderId');
  const hint = document.getElementById('movementStockHint');
  if (!skuInput || !typeInput || !qtyInput || !hint) return;
  const refreshOrderOptions = () => {
    if (!orderInput) return;
    const previous = orderInput.value;
    const options = typeInput.value === 'out' ? salesOrderMovementOptions(skuInput.value) : [['', lang === 'zh' ? '不关联订单' : 'No related order']];
    orderInput.innerHTML = options.map(option => `<option value="${escapeHtml(option[0])}" ${String(previous) === String(option[0]) ? 'selected' : ''}>${escapeHtml(option[1])}</option>`).join('');
    if (![...orderInput.options].some(option => option.value === previous)) orderInput.value = '';
    orderInput.disabled = typeInput.value !== 'out';
  };
  const applySelectedOrder = () => {
    if (!orderInput?.value) return;
    const order = (state.salesOrders || []).find(item => item.id === orderInput.value);
    if (!order) return;
    skuInput.value = order.item || skuInput.value;
    qtyInput.value = Number(order.qty || 0);
  };
  const update = () => {
    const product = state.products.find(p => p.sku === skuInput.value);
    const currentQty = Number(product?.qty || 0);
    const unit = product?.unit || '';
    hint.textContent = typeInput.value === 'out'
      ? `${t('currentStock')}：${currentQty.toLocaleString()} ${unit}。${lang === 'zh' ? '出库必须选择待出库订单。' : 'Stock-out requires a ready-to-ship order.'}`
      : `${t('currentStock')}：${currentQty.toLocaleString()} ${unit}`;
    refreshOrderOptions();
    qtyInput.min = '1';
    if (typeInput.value === 'out') {
      qtyInput.max = String(currentQty);
      if (Number(qtyInput.value || 0) > currentQty) qtyInput.value = currentQty;
    } else {
      qtyInput.removeAttribute('max');
    }
  };
  skuInput.addEventListener('change', update);
  typeInput.addEventListener('change', update);
  orderInput?.addEventListener('change', () => {
    applySelectedOrder();
    update();
  });
  qtyInput.addEventListener('input', () => {
    if (typeInput.value === 'out') {
      const currentQty = Number(state.products.find(p => p.sku === skuInput.value)?.qty || 0);
      if (Number(qtyInput.value || 0) > currentQty) qtyInput.value = currentQty;
    }
  });
  update();
}

function setupWorkshopStockGuard() {
  const skuInput = document.getElementById('sku');
  const typeInput = document.getElementById('type');
  const qtyInput = document.getElementById('qty');
  const hint = document.getElementById('workshopStockHint');
  if (!skuInput || !typeInput || !qtyInput || !hint) return;
  const update = () => {
    const product = state.products.find(p => p.sku === skuInput.value);
    if (!product) {
      hint.textContent = lang === 'zh' ? '请先选择 SKU。' : 'Choose a SKU first.';
      qtyInput.removeAttribute('max');
      return;
    }
    const mainQty = Number(product.qty || 0);
    const workshopQty = workshopStockQty(product.sku);
    const mainUnit = product.unit || '';
    const workshopUnit = t('meter');
    const available = typeInput.value === 'transfer' ? mainQty : workshopQty;
    hint.textContent = typeInput.value === 'transfer'
      ? `${t('mainWarehouseStock')}：${mainQty.toLocaleString()} ${mainUnit}；${t('workshopCurrentStock')}：${workshopQty.toLocaleString()} ${workshopUnit}。${lang === 'zh' ? '保存后会扣大仓、加贴膜间。' : 'Saving subtracts main warehouse stock and adds workshop stock.'}`
      : `${t('workshopCurrentStock')}：${workshopQty.toLocaleString()} ${workshopUnit}。${lang === 'zh' ? '保存后只扣贴膜间库存。' : 'Saving only subtracts workshop stock.'}`;
    qtyInput.min = '1';
    qtyInput.step = '0.1';
    qtyInput.max = String(available);
    if (Number(qtyInput.value || 0) > available) qtyInput.value = available;
  };
  skuInput.addEventListener('change', update);
  typeInput.addEventListener('change', update);
  qtyInput.addEventListener('input', () => {
    const product = state.products.find(p => p.sku === skuInput.value);
    if (!product) return;
    const available = typeInput.value === 'transfer' ? Number(product.qty || 0) : workshopStockQty(product.sku);
    if (Number(qtyInput.value || 0) > available) qtyInput.value = available;
  });
  update();
}

function productCategories(currentCategory = '') {
  const options = [
    ['窗膜卷料', lang === 'zh' ? '窗膜卷料' : 'Window Tint Rolls'],
    ['TPU车衣', lang === 'zh' ? 'TPU车衣' : 'PPF'],
    ['改色膜', lang === 'zh' ? '改色膜' : 'Color Wrap'],
    ['工具耗材', lang === 'zh' ? '工具耗材' : 'Tools & Supplies'],
    ['零售商品', lang === 'zh' ? '零售商品' : 'Retail Product']
  ];
  const current = String(currentCategory || '').trim();
  if (current && !options.some(([value]) => value === current)) {
    options.unshift([current, `${current}${lang === 'zh' ? '（当前类别）' : ' (current category)'}`]);
  }
  return options;
}
function expenseCategories() {
  return lang === 'zh'
    ? ['房屋租金','水电费','网络电话','保险','广告投放','软件订阅','办公耗材','清洁维护','设备折旧','员工固定工资','其他']
    : ['Rent','Utilities','Internet / Phone','Insurance','Advertising','Software Subscription','Office Supplies','Cleaning / Maintenance','Equipment Depreciation','Fixed Payroll','Other'];
}
function statusOptions() {
  return lang === 'zh'
    ? ['排期','施工中','待质检','已交车','返工','取消']
    : [['排期','Scheduled'],['施工中','In Progress'],['待质检','QC Pending'],['已交车','Delivered'],['返工','Rework'],['取消','Canceled']];
}
function salesStatusOptions() {
  return lang === 'zh'
    ? ['待客服确认','待收款','待出库','已出库','已付款','已取消']
    : [['待客服确认','Customer Service Review'],['待收款','Payment Pending'],['待出库','Ready to Ship'],['已出库','Shipped'],['已付款','Paid'],['已取消','Canceled']];
}
function shipmentMethodOptions() {
  return [['ocean', lang === 'zh' ? '海运' : 'Ocean'], ['air', lang === 'zh' ? '空运' : 'Air']];
}
function shipmentStatusOptions() {
  return lang === 'zh'
    ? ['备货中','已发出','在途','已到港','已清关','送往拉斯维加斯','送往洛杉矶','已到货','异常到货']
    : [['备货中','Preparing'],['已发出','Departed'],['在途','In Transit'],['已到港','Arrived at Port'],['已清关','Customs Cleared'],['送往拉斯维加斯','To Las Vegas'],['送往洛杉矶','To Los Angeles'],['已到货','Arrived'],['异常到货','Received with Exception']];
}
function shipmentMethodName(method) {
  return method === 'air'
    ? `<span class="pill info">${lang === 'zh' ? '空运' : 'Air'}</span>`
    : `<span class="pill">${lang === 'zh' ? '海运' : 'Ocean'}</span>`;
}
function modeName(mode) { return { percent: t('percent'), fixed: t('fixed'), basePlus: t('basePlus') }[mode] || mode; }
function feeText(installer, key) { const v = Number(installer[key] || 0); return installer.mode === 'percent' ? `${v}%` : currency.format(v); }
function stockPill(p) {
  const qty = Number(p.qty || 0), reorder = Number(p.reorder || 0);
  if (qty <= reorder) return '<span class="pill bad">低库存</span>';
  if (qty <= reorder * 2) return '<span class="pill warn">需关注</span>';
  return '<span class="pill good">正常</span>';
}

function shortText(value, max = 80) {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max)}...` : text;
}

function hiddenValue() {
  return lang === 'zh' ? '无权限' : 'No access';
}
function statusPill(status) {
  const s = String(status || '');
  const cls = s.includes('已') ? 'good' : s.includes('待') || s.includes('排期') ? 'warn' : s.includes('取消') || s.includes('返工') ? 'bad' : 'info';
  return `<span class="pill ${cls}">${escapeHtml(translateStatus(s))}</span>`;
}
function leadStatusPill(status) {
  const s = String(status || '');
  const cls = s === '已成交' || s === '已到店' ? 'good' : s === '无效' || s === '未成交' ? 'bad' : 'warn';
  return `<span class="pill ${cls}">${escapeHtml(translateStatus(s))}</span>`;
}
function prospectStatusPill(status) {
  const s = String(status || '');
  const cls = s === '已预约' || s === '已到店' || s === '已转施工单' ? 'good' : s === '无效' || s === '未接通' ? 'bad' : s === '暂时无需回复' ? 'info' : 'warn';
  return `<span class="pill ${cls}">${escapeHtml(prospectStatusName(s))}</span>`;
}
function prospectIntentPill(level) {
  const value = String(level || '高');
  const cls = value === '高' ? 'good' : value === '低' ? 'bad' : 'info';
  return `<span class="pill ${cls}">${escapeHtml(prospectIntentName(value))}</span>`;
}
function translateStatus(status) {
  if (lang === 'zh') return status;
  return {
    '排期': 'Scheduled',
    '施工中': 'In Progress',
    '待质检': 'QC Pending',
    '已交车': 'Delivered',
    '返工': 'Rework',
    '取消': 'Canceled',
    '待收款': 'Payment Pending',
    '待出库': 'Ready to Ship',
    '已出库': 'Shipped',
    '已付款': 'Paid',
    '已取消': 'Canceled',
    '备货中': 'Preparing',
    '已发出': 'Departed',
    '在途': 'In Transit',
    '已到港': 'Arrived at Port',
    '已清关': 'Customs Cleared',
    '送往拉斯维加斯': 'To Las Vegas',
    '送往洛杉矶': 'To Los Angeles',
    '已到货': 'Arrived',
    '新客资': 'New',
    '已邀约': 'Invited',
    '暂时无需回复': 'No Reply Needed',
    '已到店': 'Arrived',
    '已成交': 'Closed',
    '未成交': 'Not Closed',
    '无效': 'Invalid'
  }[status] || status;
}
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch]));
}
function escapeJs(value) {
  return String(value ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
if (['customerTasks', 'recruiting'].includes(new URLSearchParams(window.location.search).get('page'))) current = new URLSearchParams(window.location.search).get('page');
document.getElementById('email').value = localStorage.getItem('filmShopCloud.lastEmail') || document.getElementById('email').value;
applyStaticTranslations();
startSidebarTimeZones();
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closePanelZoom();
});
window.addEventListener('popstate', () => {
  const modal = document.getElementById('panelZoom');
  if (!modal?.classList.contains('image-preview-open')) return;
  imagePreviewHistoryPushed = false;
  closePanelZoom();
});
if (token) sync(); else renderAuth();
