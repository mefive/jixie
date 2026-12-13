// Shared components (agent stream, cards, log/loading views). zh is the source-of-truth shape.
export const zhComponents = {
  codeChange: {
    acceptedHint: '修改已接受并保存。如需分析或回测，请手动运行。',
    title: '代码修改建议',
    hint: '当前代码未修改。请查看差异后决定是否接受。',
    pending: '待审阅',
    accepted: '已接受',
    view: '查看修改',
    accept: '接受修改',
    conflict: '当前代码或编程语言已更改，请重新对比代码或生成修改建议。',
    loading: '正在加载差异…',
  },
  // Agent turn stream (transient status lines)
  streamConnectionFailed: '无法连接到助手',
  queryingTool: '正在调用 {{name}}…',
  repairingCode: '代码编译失败，正在进行第 {{round}} 次修复…',
  writingCode: '正在编写代码…',
  thinking: '思考中…',
  agentPhase: {
    reading_context: '正在读取研究内容…',
    querying_sdk: '正在查询研究 SDK…',
    generating_changes: '正在生成研究内容…',
    validating_proposal: '正在检查修改建议…',
    awaiting_review: '等待审阅…',
  },
  stop: '停止',

  // Generic states
  queryFailed: '查询失败',
  saveFailed: '保存失败',
  loadFailed: '加载失败',
  retry: '重试',
  noData: '暂无数据',

  // Confirm dialog
  confirmTitle: '确认',
  confirmOk: '确认',
  cancel: '取消',

  // Tool trace / DB query counts
  queriedDb: '调用了 {{count}} 次工具：',
  queriedDbDone: '已调用 {{count}} 次工具：',
  traceRows: ' → {{rows}} 行',
  traceFailed: ' → 失败',
  traceShow: '查看执行记录',
  traceHide: '收起执行记录',
  traceLoading: '正在加载执行记录…',
  reasoning: '模型推理记录',
  traceArguments: '调用参数',
  traceObservation: '工具返回结果',
  traceModel: '第 {{count}} 次模型调用',
  traceTool: '调用工具 {{name}}',
  traceValidation: '第 {{round}} 次代码验证',
  traceError: '执行失败',
  traceCancelled: '执行已取消',
  traceDuration: '{{duration}} ms',
  tracePassed: '验证通过',
  traceFailedStatus: '验证失败',

  // Retired historical artifacts
  retiredChartTitle: '历史图表',
  retiredChartDescription: '旧版对话图表已停用，请在研究工作台中重新分析。',

  // Query card
  unnamedScreen: '未命名筛选',
  pinnedToWall: '已钉到卡片墙(选股页)',
  stockCount: '共 {{count}} 只',
  pinTooltip: '钉到卡片墙(保存这条筛选,选股页可反复重跑)',
  queryFailedMaybeExpired: '查询失败(条件可能已过期):',
  moreRows: '前 {{count}} 条,钉住后到选股页看全部',
  nameColumn: '名称',
  marketValueUnit: '亿',
  field: {
    close: '现价',
    pctChg: '涨跌',
    dvRatio: '股息率',
    totalMv: '总市值',
    circMv: '流通市值',
    turnoverRate: '换手率',
  },

  // Log view (line source tags)
  tagUser: '用户',
  tagSystem: '系统',
};
