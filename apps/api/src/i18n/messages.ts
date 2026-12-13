import { DEFAULT_LOCALE, type Locale } from '@jixie/shared';

// User-facing message catalog. Keys are English identifiers the code references; values are per-locale
// strings with {name}-style placeholders. This is ONLY for text a user reads (HTTP errors, response
// notes, code-generated reply chrome). LLM prompt text is NOT here — prompts are static English strings
// in code, never routed through i18n (see docs/design/i18n.md).
const MESSAGES = {
  administratorRequired: {
    zh: '此操作需要管理员或开发环境权限。',
    en: 'This action requires administrator or development-environment permission.',
  },
  ingestionCandidateConflict: {
    zh: '采集副本状态或版本不匹配，请核对采集任务后重试。',
    en: 'The candidate phase or version does not match. Inspect the run before retrying.',
  },
  ingestionCandidateBaseline: {
    zh: '主库基线已变化，副本已保留，发布需要重新核验。',
    en: 'The main database baseline changed. The candidate was retained for review.',
  },
  ingestionCandidateMissing: {
    zh: '工作副本缺失，请核对副本文件和采集任务，再选择恢复方式。',
    en: 'The candidate database is missing. Check the file and run before recovery.',
  },
  repairPriceRange: {
    zh: '修复后的最高、最低、开盘与收盘价不一致。',
    en: 'The corrected OHLC range is inconsistent.',
  },
  repairPriceChange: {
    zh: '修复后的收盘、前收盘和涨跌幅不一致。',
    en: 'The corrected close, previous close and percentage change disagree.',
  },
  repairDividendKind: {
    zh: '分红值与业务键中的分配形态不一致。',
    en: 'The dividend values do not match the distribution kind.',
  },
  repairDividendDates: {
    zh: '分红阶段、报告期、公告日、登记日或除权日不一致。',
    en: 'The dividend stage, reporting period, announcement, record or ex-date is inconsistent.',
  },
  repairDividendRatio: {
    zh: '送转合计与送股、转增分量不一致。',
    en: 'The stock dividend total disagrees with its components.',
  },
  repairTargetChanged: {
    zh: '目标记录的版本或存在状态与预期不符，请重新导出。',
    en: 'The target differs from the expected record version or absence. Export again.',
  },
  repairSecurity: {
    zh: '修复需要股票目录中的规范证券代码。',
    en: 'Repair requires a canonical security code in the stock catalog.',
  },
  repairDividendIdentity: {
    zh: '分红业务身份已存在或有歧义。',
    en: 'The dividend identity already exists or is ambiguous.',
  },
  ingestionRepairScopeMismatch: {
    zh: '修复目标不属于该问题的可写范围，或计划存在重复及冲突操作。',
    en: 'The repair is outside the issue scope or contains duplicate or conflicting actions.',
  },
  ingestionRepairPlanChanged: {
    zh: '修复计划或其依赖状态已变化，请重新导出并预览。',
    en: 'The repair plan or its underlying state changed. Export and preview again.',
  },
  ingestionRepairNoChange: {
    zh: '目标业务值已相同。请确认保留或重新检查修复范围。',
    en: 'The business values already match. Accept them or review the repair scope.',
  },
  ingestionResolutionNotReady: {
    zh: '只能处理已结束的采集任务中仍然有效的问题。',
    en: 'Only effective issues from finished runs can be handled.',
  },
  ingestionResolutionVerificationFailed: {
    zh: '修复后的业务字段或市场数据版本未通过核验，事务应回滚。',
    en: 'Repaired fields or the market revision failed verification; roll back the transaction.',
  },
  ingestionResolutionAlreadyHandled: {
    zh: '该问题已有处理结果，不能覆盖处理历史。',
    en: 'This issue already has a handling result; its history cannot be overwritten.',
  },
  ingestionExportDatabasePath: {
    zh: '诊断文件不能写到数据库或其日志文件路径，请选择独立的 JSON 文件。',
    en: 'Diagnostics cannot be written to the database or its journal paths. Choose a separate JSON file.',
  },
  ingestionExportRunNotFound: {
    zh: '找不到该采集任务，无法导出诊断包。',
    en: 'The ingestion run does not exist; diagnostics cannot be exported.',
  },
  ingestionExportIssueNotCurrent: {
    zh: '该问题不属于指定运行的当前有效问题，无法按此范围导出。',
    en: 'The issue is not current in the specified run and cannot be exported in this scope.',
  },
  ingestionExportFileExists: {
    zh: '导出文件已存在，请选择新的路径；原文件未覆盖。',
    en: 'The export file already exists. Choose a new path; the original file was preserved.',
  },
  ambiguousDividendEvent: {
    zh: '现金分红实施记录无法唯一匹配或内容冲突，请先处理分红数据问题。',
    en: 'Cash dividend implementations are ambiguous or conflicting. Resolve the dividend records first.',
  },
  researchDatasetRetired: {
    zh: '已停止提供这项数据，请从研究数据目录选择当前支持的股票、ETF 或境内指数行情。',
    en: 'This dataset is retired. Select supported stock, ETF or domestic-index prices from the Research catalog.',
  },
  marketInputsNotReady: {
    zh: '所需市场数据尚未核验完整，请稍后重试。',
    en: 'Required market inputs are not fully verified yet. Please retry later.',
  },
  codeProposalNotFound: {
    zh: '待审修改不存在或无权访问。',
    en: 'The proposed change was not found or is not accessible.',
  },
  codeProposalConflict: {
    zh: '当前代码或编程语言已更改，原有内容未被覆盖。请重新对比代码或生成修改建议。',
    en: 'The current code or language has changed. Compare again or generate a new change; your code was not overwritten.',
  },
  orderDecisionConflict: {
    zh: '同一次决策不能混用目标仓位与增量订单（账户：{account}，标的：{code}）。清仓后也不能追加增量订单。',
    en: 'A decision cannot mix position targets and incremental orders (account: {account}, instrument: {code}). Incremental orders after closePosition are also rejected.',
  },
  researchLanguagePositionInvalid: {
    zh: '请求的位置超出文档范围',
    en: 'The requested Research Cell position is outside the virtual document.',
  },
  researchLanguageRenameInvalid: {
    zh: '重命名必须提供新的符号名称',
    en: 'A new symbol name is required for rename.',
  },
  universeUnknownMeasure: {
    zh: '股票池包含未知指标：{measures}',
    en: 'Invalid universe spec: unknown measure {measures}',
  },
  universeDuplicateMeasure: {
    zh: '股票池重复选择指标：{measure}',
    en: 'Invalid universe spec: duplicate selected measure {measure}',
  },
  universeNumericPredicate: {
    zh: '股票池的指标筛选条件必须为数值',
    en: 'Invalid universe spec: V1 universe measures require numeric predicate values',
  },
  codeDiagnostics: {
    zh: '代码校验失败：{diagnostic}',
    en: '{diagnostic}',
  },
  loginRequired: { zh: '请先登录', en: 'Login required' },
  sessionExpired: { zh: '登录已过期，请重新登录', en: 'Session expired. Please sign in again.' },
  internalError: {
    zh: '服务内部错误，请稍后重试',
    en: 'An internal error occurred. Please try again later.',
  },
  unsupportedInstrumentType: { zh: '不支持的证券类型', en: 'Unsupported instrument type.' },
  invalidInput: { zh: '请求参数有误，请检查后重试。', en: 'Invalid input' },
  ingestionInvalidTargetDate: {
    zh: '采集目标日期无效，请使用 YYYYMMDD 格式的有效日期。',
    en: 'Invalid ingestion target date. Use a valid date in YYYYMMDD format.',
  },
  maintenanceInProgress: {
    zh: '市场数据正在维护，请稍后再试',
    en: 'Market data maintenance is in progress; try again shortly',
  },

  // —— Agent reply chrome (code-generated, not model output; localized by the turn's locale) ——
  codeUpdated: { zh: '修改建议已生成，请审阅。', en: '(proposed changes ready for review)' },
  changeDidNotCompile: {
    zh: '修改后的代码编译失败，已保留原代码。请调整要求后重试。错误信息：{error}',
    en: '(⚠️ The generated change did not compile; the original code was kept. Try rephrasing. Error: {error})',
  },
  invalidAgentReply: {
    zh: '助手未能生成有效回答，请重试。',
    en: 'The model did not produce a valid answer; please try again',
  },
  turnHostGone: {
    zh: '这段对话关联的内容已不存在。',
    en: 'The conversation host no longer exists (it may have been deleted)',
  },

  // —— Not-found (entities) ——
  strategyNotFound: { zh: '策略不存在', en: 'Strategy not found' },
  factorNotFound: { zh: '因子不存在', en: 'Factor not found' },
  screenNotFound: { zh: '选股不存在', en: 'Screen not found' },
  conversationNotFound: { zh: '会话不存在', en: 'Conversation not found' },
  researchArtifactNotFound: { zh: '找不到研究结果', en: 'Research artifact not found' },
  researchCellChangeProposalNotFound: {
    zh: '找不到单元修改建议',
    en: 'Research Cell change proposal not found',
  },
  researchClarificationNotFound: {
    zh: '找不到需要确认的问题',
    en: 'Research clarification not found',
  },
  researchClarificationAlreadyResolved: {
    zh: '该问题已回答或已失效',
    en: 'This research clarification has already been answered or superseded',
  },
  researchClarificationInvalidAnswer: {
    zh: '请选择每个问题的有效选项，或填写允许的自定义回答',
    en: 'Choose a valid option for every question or provide an allowed custom answer',
  },
  researchClarificationPending: {
    zh: '请先回答助手的问题，再发送消息。',
    en: 'Answer the pending research clarification before sending another message',
  },
  researchClarificationAnswerMessage: {
    zh: '已确认研究选项：{selections}',
    en: 'Confirmed research choices: {selections}',
  },
  researchCellChangeAttemptNotFound: {
    zh: '找不到单元运行记录',
    en: 'Research Cell execution attempt not found',
  },
  researchCellChangeAttemptProposalNotApplied: {
    zh: '请先应用修改建议，再运行单元。',
    en: 'Only an applied Cell change proposal can be executed',
  },
  researchCellChangeAttemptRevisionUnavailable: {
    zh: '无法核实应用这条历史建议后的文档版本，无法按该建议运行。',
    en: 'This legacy proposal has no verifiable applied revision and cannot run as a controlled attempt',
  },
  researchCellChangeAttemptDocumentChanged: {
    zh: '应用修改后，文档又有改动。请让助手重新提出修改建议，或直接运行单元。',
    en: 'The document changed after the proposal was applied; create a new proposal or run the current Cells directly',
  },
  researchCellChangeAttemptNoExecutableCells: {
    zh: '本次只修改了说明文字，没有需要运行的 Python 单元。',
    en: 'This proposal contains only descriptive changes and has no Python Cell to execute',
  },
  researchCellChangeReviewDeleteRequiresApplication: {
    zh: '删除单元前，请先审阅并应用修改建议。删除操作不支持随本次修改一起撤销。',
    en: 'Cell deletions still require explicit review and cannot enter a reversible change session',
  },
  researchCellChangeReviewNotOpen: {
    zh: '本次助手修改已处理完毕。',
    en: 'This Agent change review is no longer open',
  },
  researchCellChangeReviewAlreadyOpen: {
    zh: '请先接受或撤销助手的修改，再应用其他修改建议。',
    en: 'Accept or revert the current Agent changes before applying a standalone proposal',
  },
  researchCellChangeReviewDocumentChanged: {
    zh: '研究文档已更新，请刷新页面后重新审阅助手的修改。',
    en: 'The research document changed; refresh before resolving the Agent changes',
  },
  researchCellChangeReviewMustResolve: {
    zh: '请先接受或撤销助手的修改，再运行单元。',
    en: 'Accept or revert the current Agent changes before running research Cells',
  },
  researchCellRevisionConflict: {
    zh: '该单元已在其他位置更新，请先处理保存冲突。',
    en: 'This Cell changed elsewhere; resolve the save conflict before continuing',
  },
  researchLanguageServiceUnavailable: {
    zh: 'Python 语言服务暂不可用，请稍后重试',
    en: 'The Python language service is temporarily unavailable; try again shortly',
  },
  researchAffectedRunDuplicateDefinitions: {
    zh: '相关单元重复定义了同一变量，请修改后再运行。',
    en: 'The affected branch has duplicate variable definitions; resolve them before running',
  },
  researchAffectedRunCyclicDependency: {
    zh: '相关单元之间存在循环依赖，请调整依赖关系后再运行。',
    en: 'The affected branch has a dependency cycle; break the cycle before running',
  },
  researchCellDependencyBlocked: {
    zh: '部分单元依赖的上游单元已删除，请补全缺失的定义后再运行。',
    en: 'Some Cells depend on deleted upstream Cells; repair the dependencies before running',
  },
  researchDocumentRunInProgress: {
    zh: '文档正在运行，请等待运行结束或停止当前运行。',
    en: 'This research document already has an active run; wait for it or stop it first',
  },
  researchEmbeddedNotFound: {
    zh: '找不到对应的分析、版本、运行记录或数据来源',
    en: 'The analysis, version, run, or source was not found',
  },
  researchEmbeddedContinuationNote: {
    zh: '# {title}\n\n本研究文档创建自对话中的分析，原运行记录 ID 为 {runId}。\n\n分析范围：{scope}\n\n文档保留了创建时的代码和参数，未保存原始输入数据和运行快照。运行时会重新读取可用数据。',
    en: '# {title}\n\nContinue an embedded analysis. Original run: {runId}.\n\nScope: {scope}\n\nThis copy contains the current code and parameters at continuation. Running fetches currently available data. Original inputs and execution snapshots are not retained.',
  },
  researchEmbeddedRevisionConflict: {
    zh: '草稿已发生变化，请刷新后重试',
    en: 'The draft has changed; refresh before retrying',
  },
  researchEmbeddedRunInProgress: {
    zh: '该分析已有排队或运行中的任务，请等待或取消',
    en: 'This analysis has a queued or running task; wait or cancel it',
  },
  researchEmbeddedRequestConflict: {
    zh: '该请求编号已用于另一版草稿，请使用新的请求编号',
    en: 'This request ID belongs to another draft revision; use a new request ID',
  },
  researchEmbeddedInvalidReport: {
    zh: '所选报告不可用或尚未完成',
    en: 'The selected report is unavailable or incomplete',
  },
  researchEmbeddedInputLimit: {
    zh: '输入数据量超过上限，请缩小范围后重新分析',
    en: 'Input data exceeds the execution budget; reduce the scope and try again',
  },
  researchEmbeddedRequestLimit: {
    zh: '数据请求次数超过上限，请减少请求后重新分析',
    en: 'The data request limit was exceeded; reduce requests and try again',
  },
  researchEmbeddedTimeout: {
    zh: '分析执行超时，请缩小范围或简化计算后重试',
    en: 'The analysis timed out; reduce the scope or simplify the calculation',
  },
  researchEmbeddedCancelled: {
    zh: '本次分析已取消，运行记录已保留',
    en: 'This analysis was cancelled; its run record is retained',
  },
  researchEmbeddedInterrupted: {
    zh: '运行因服务中断而停止，记录已保留，可以重新运行',
    en: 'The run stopped when the service was interrupted; its record is retained and you can rerun it',
  },
  researchEmbeddedExecutionFailed: {
    zh: '分析失败，请查看错误详情并修改后重试',
    en: 'The analysis failed; inspect the error details and revise before retrying',
  },

  // —— Turn already running for an entity ——
  strategyTurnInProgress: {
    zh: '策略助手正在回复，请等待回复结束或停止本轮回复。',
    en: 'This strategy already has a reply in progress; wait for it to finish or cancel it',
  },
  factorTurnInProgress: {
    zh: '因子助手正在回复，请等待回复结束或停止本轮回复。',
    en: 'This factor already has a reply in progress; wait for it to finish or cancel it',
  },
  factorQuestionRefreshRequired: {
    zh: '无法确定要询问的因子，请刷新页面后重试。',
    en: 'Factor questions have been updated. Refresh the page and retry; this older request does not identify the factor.',
  },
  factorQuestionReportUnavailable: {
    zh: '本次提问无法使用所选报告。请选择当前因子已完成的报告，或取消选择，仅询问因子定义。',
    en: 'This report cannot be used for the question. Select a completed report for this factor, or clear the report selection to ask about the definition.',
  },
  factorQuestionContextTooLarge: {
    zh: '所选定义或报告摘要超过问答上下文限制，未提交问题。请在报告页查看完整内容。',
    en: 'The definition or report summary exceeds the question context limit. The question was not submitted; inspect the full content in the report workbench.',
  },
  conversationTurnInProgress: {
    zh: '助手正在回复，请等待回复结束或停止本轮回复。',
    en: 'This conversation already has a reply in progress; wait for it to finish or cancel it',
  },

  // —— Naming (strategy / factor) ——
  needCodeOrPrompt: { zh: '请输入代码或描述你的需求。', en: 'code or prompt required' },
  nameFailed: { zh: '命名失败', en: 'Naming failed' },
  unnamedStrategy: { zh: '未命名策略', en: 'Untitled strategy' },
  unnamedFactor: { zh: '未命名因子', en: 'Untitled factor' },
  copySuffix: { zh: '副本', en: 'copy' },

  // —— Factor ——
  factorCodeInvalid: { zh: '因子代码无效', en: 'Invalid factor code' },
  factorKeyInvalid: {
    zh: '因子标识须以小写英文字母开头，只能包含小写英文字母、数字和下划线，最长 32 个字符。',
    en: 'The Factor key may contain only lowercase letters, digits, and underscores, must start with a letter, and cannot exceed 32 characters',
  },
  factorKeyUnavailable: {
    zh: '该因子标识已被使用，请更换标识。',
    en: 'The Factor key is already used or reserved by a built-in Factor; choose another key',
  },
  presetFactorReadonlyEdit: {
    zh: '内置因子不可修改。请点击“复制为自定义因子”，再编辑副本。',
    en: 'Preset factors are read-only and cannot be modified; copy to a custom factor and edit the copy',
  },
  presetFactorReadonlyDelete: {
    zh: '内置因子不可删除。',
    en: 'Preset factors are read-only and cannot be deleted',
  },
  unknownFactor: { zh: '未知因子 {factor}', en: 'Unknown factor {factor}' },
  publishedFactorReadonly: {
    zh: '已发布或已归档的因子不可修改，请先复制为新草稿',
    en: 'Published or archived factors are immutable; copy one into a new draft to edit it',
  },
  publishedFactorCannotDelete: {
    zh: '已发布的因子不能删除，只能归档',
    en: 'A published factor cannot be deleted; archive it instead',
  },
  factorPublishReportInvalid: {
    zh: '无法使用这份报告发布因子。请选择与当前因子代码和研究类型匹配的已完成报告。',
    en: 'Choose a completed report matching the current factor code and research type.',
  },
  factorPublishReportOutdated: {
    zh: '报告生成后因子代码已修改，请重新分析。',
    en: 'The factor code changed after this report; run the research again before publishing',
  },
  windowNotComputed: {
    zh: '尚未计算该窗口的数据，请先运行分析。',
    en: 'This window has not been computed yet; run it first',
  },
  factorReportNotFound: { zh: '报告不存在或已被清理', en: 'Report not found or already removed' },
  factorJobNotFound: { zh: '任务不存在或已过期', en: 'Job not found or expired' },
  factorAnalysisFailed: {
    zh: '因子分析失败，请查看任务日志后重试',
    en: 'Factor analysis failed; review the job log and try again',
  },
  factorAnalysisKindUnsupported: {
    zh: '研究类型 {kind} 不受支持',
    en: 'Analysis kind {kind} is not supported',
  },
  factorTimeSeriesLoading: {
    zh: '正在加载 {count} 只 ETF 的历史复权行情…',
    en: 'Loading adjusted ETF history for {count} asset(s)…',
  },
  factorTimeSeriesEvaluating: {
    zh: '正在评估 {count} 条时点观测…',
    en: 'Evaluating {count} point-in-time observation(s)…',
  },
  factorPanelLoading: {
    zh: '正在加载 {count} 只 ETF 的跨资产面板数据…',
    en: 'Loading the ETF panel cross-section for {count} asset(s)…',
  },
  factorPanelEvaluating: {
    zh: '正在分析跨资产面板中的 {count} 条观测…',
    en: 'Evaluating {count} panel point-in-time observation(s)…',
  },
  factorUniverseHistoryMissing: {
    zh: '指数 {index} 在 {date} 之前没有历史成分，无法按历史成分股进行因子分析',
    en: 'Index {index} has no constituent snapshot on or before {date}; point-in-time factor research cannot continue',
  },
  factorUniverseHistoryStale: {
    zh: '指数 {index} 在研究日 {date} 只能查到 {snapshot} 的成分股记录，数据已过期，请先同步历史指数成分',
    en: 'Index {index} only has the stale {snapshot} constituent snapshot for research date {date}; sync historical constituents first',
  },
  factorProcExited: {
    zh: '因子分析进程异常退出（退出码：{code}）',
    en: 'Factor analysis process exited abnormally (code {code})',
  },

  // —— Date range (shared across backtest / factor / screen) ——
  startAfterEnd: {
    zh: '起始日期必须早于结束日期',
    en: 'Start date must be earlier than end date',
  },

  // —— Backtest ——
  backtestJobNotFound: {
    zh: '回测任务不存在或已过期',
    en: 'Backtest job not found or expired',
  },
  researchBacktestTitle: {
    zh: '{name} · 回测复核',
    en: '{name} · Backtest review',
  },
  researchBacktestIntroduction: {
    zh: '# 回测报告复核\n\n本研究引用回测报告 `{reportId}`。请先确定要复核的指标、基准和判断标准，再运行 Python 单元读取结果。再次提交回测后，旧报告可能会被清理，届时将无法通过原 ID 读取结果。',
    en: '# Backtest review\n\nThis document reads the retained BacktestReport `{reportId}`. Specify the metrics, benchmark and criteria before running the Python Cell. Resubmission may remove this report; reads of an old ID will fail.',
  },
  backtestReportNotFound: {
    zh: '回测报告不存在或无权访问',
    en: 'Backtest report not found or access denied',
  },
  strategyBacktestInProgress: {
    zh: '该策略正在回测，请等待回测结束后重试。',
    en: 'This strategy already has a backtest in progress; wait for it to finish',
  },
  backtestStartFailed: {
    zh: '回测进程启动失败',
    en: 'Could not start the backtest process',
  },
  backtestProcExited: {
    zh: '回测进程异常退出（退出码：{code}）',
    en: 'Backtest process exited abnormally (code {code})',
  },
  strategyScanParamsNotStatic: {
    zh: '无法静态识别 {field}（第 {line} 行，第 {column} 列）。请使用 export default defineStrategy({ params: { lookback: 20, threshold: -0.5, sizing: "equal" }, onBar(ctx) {} })；params 只支持内联对象、固定键及有限数字或非空字符串字面量（最长 100 字符），最多 256 项。不要使用变量、计算、调用、展开、计算属性、getter 或重复键；策略可用仅供默认导出的顶层 const 声明。缺省 params 返回空对象，不执行用户代码。',
    en: 'Cannot statically inspect {field} (line {line}, column {column}). Use export default defineStrategy({ params: { lookback: 20, threshold: -0.5, sizing: "equal" }, onBar(ctx) {} }). Use an inline params object with fixed keys and finite numeric or non-blank string literals (up to 100 characters), at most 256 entries. Variables, calculations, calls, spreads, computed keys, getters and duplicate keys are unsupported. A top-level const strategy used only for the default export is also supported. Omitted params returns an empty object; user code is never executed.',
  },
  strategyScanCodeInvalid: {
    zh: '策略代码无法读取参数，请检查 params 声明',
    en: 'Could not inspect strategy parameters; check the params declaration',
  },
  strategyPythonScanUnsupported: {
    zh: '当前 Python 运行环境（py-v1）不支持参数扫描，可运行普通回测。',
    en: 'py-v1 does not support parameter scans yet; run a regular backtest instead',
  },
  strategyScanInvalid: {
    zh: '参数扫描设置有误，请检查后重试。',
    en: 'Invalid parameter-scan configuration',
  },
  strategyScanNoParameters: {
    zh: '策略尚未声明可扫描的数值参数',
    en: 'The strategy does not declare any numeric parameters to scan',
  },
  strategyScanSplitInvalid: {
    zh: '样本切分日必须是回测区间内的交易日，且之后仍有交易日',
    en: 'The split must be a trading day inside the backtest range with a later trading day available',
  },
  strategyScanInProgress: {
    zh: '该策略正在扫描参数，请等待扫描结束。',
    en: 'This strategy already has a parameter scan in progress',
  },
  strategyScanStartFailed: {
    zh: '参数扫描进程启动失败',
    en: 'Could not start the parameter-scan process',
  },
  strategyScanProcExited: {
    zh: '参数扫描进程异常退出（退出码：{code}）',
    en: 'Parameter-scan process exited abnormally (code {code})',
  },
  strategyScanNotFound: {
    zh: '参数扫描报告不存在',
    en: 'Parameter-scan report not found',
  },
  strategyScanJobNotFound: {
    zh: '参数扫描任务不存在或已过期',
    en: 'Parameter-scan job not found or expired',
  },
  strategyScanCell: {
    zh: '参数组合 {current}/{total} · {values}',
    en: 'Parameter combination {current}/{total} · {values}',
  },

  // —— Backtest engine progress logs (system-tagged, streamed to the job) ——
  backtestFuturesRetired: {
    zh: '已停止支持期货账户、期货设置和期货交易。',
    en: 'Futures accounts, configuration and trading are retired',
  },
  backtestStart: {
    zh: '开始回测 · {start} 至 {end} · 初始资金 {cash}',
    en: 'Backtest started · {start} ~ {end} · initial cash {cash}',
  },
  backtestRebalance: {
    zh: '{date} 调仓 → 持仓 {count} 只',
    en: '{date} rebalanced → {count} holdings',
  },
  backtestYearlyHeartbeat: {
    zh: '{year} · 权益 {equity} · 进度 {pct}%',
    en: '{year} · equity {equity} · progress {pct}%',
  },
  backtestDone: {
    zh: '回测完成 · {days} 个交易日 · 成交 {trades} 笔 · 期末权益 {finalValue} · 累计收益率 {ret}%',
    en: 'Done · {days} days · {trades} trades · final {finalValue} · return {ret}%',
  },
  indexNoConstituents: {
    zh: '没有指数 {indexCode} 的成分股数据，无法将股票池限定为该指数的成分股。',
    en: 'Index {indexCode} has no constituent data on record (cannot restrict to this index)',
  },
  unknownEngineFactor: {
    zh: '找不到因子 {key}。请使用以下标识或已发布的因子标识：{available}',
    en: 'Unknown factor {key} (available: {available}, or a published factor key)',
  },
  customFactorExecutionUnavailable: {
    zh: '当前执行环境未配置因子沙箱。',
    en: 'Custom Factor execution is unavailable on this engine lane',
  },
  customFactorNotPrepared: {
    zh: '因子 {key} 在 {date} 的标的 {code} 尚未准备，请先加载截面或历史 K 线。',
    en: 'Factor {key} for {code} on {date} is not prepared; load its cross-section or bars first',
  },
  customFactorMissing: {
    zh: '找不到自定义因子：{keys}。只能引用自己创建的自定义因子。',
    en: 'Custom factor missing or deleted: {keys} (only your own factors can be referenced)',
  },
  factorInputsUnavailable: {
    zh: '以下因子输入字段已停用或暂不可用：{fields}',
    en: 'Factor input fields are retired or unavailable: {fields}',
  },
  factorResearchAssetsUnsupported: {
    zh: '当前因子不支持以下资产：{assets}',
    en: 'This Factor does not support the following research assets: {assets}',
  },
  indexCoverageGap: {
    zh: '指数 {indexCode} 的成分股数据始于 {date}，此前各交易日的股票池均按空集处理。',
    en: '⚠️ Index {indexCode} constituent data starts from {date}; earlier trading days are treated as an empty universe (no selections)',
  },

  // —— Factor-analysis progress logs (system-tagged, streamed to the job during analysis) ——
  freqWeek: { zh: '周度', en: 'weekly' },
  freqMonth: { zh: '月度', en: 'monthly' },
  factorMissing: {
    zh: '找不到因子 {factor}，请核对因子标识。',
    en: '⚠️ Factor {factor} does not exist (preset not seeded or already deleted)',
  },
  factorRebalanceDates: {
    zh: '按{freq}调仓，共 {count} 个调仓日。正在加载行情快照…',
    en: '{count} rebalance dates ({freq}) · loading price snapshots…',
  },
  factorComputingValues: {
    zh: '计算因子 {factor} 的值…',
    en: 'Computing values for factor {factor}…',
  },
  factorDailyCrossSection: {
    zh: '正在按交易日计算横截面因子值…',
    en: 'Computing daily cross-section…',
  },
  factorLoadingSections: {
    zh: '正在加载 {count} 个交易日的估值数据…',
    en: 'Loading valuation cross-sections ({count} days)…',
  },
  factorPerStockWindow: {
    zh: '正在逐只计算因子值，共 {count} 只股票，窗口长度为 {window}…',
    en: 'Computing windowed factor per stock (window={window}, {count} stocks)…',
  },
  factorComputeProgress: {
    zh: '  已计算 {done} / {total} 只股票',
    en: '  computed {done}/{total} stocks',
  },
  factorComputeErrors: {
    zh: '因子计算出错，已剔除受影响的股票。首条错误信息：{error}',
    en: '⚠️ Factor compute threw (affected stocks were dropped); first error: {error}',
  },
  factorLoadingDecaySnapshots: {
    zh: '正在加载计算 IC 衰减所需的行情，共 {count} 个交易日…',
    en: 'Loading IC-decay forward snapshots ({count} days)…',
  },
  factorNeutralizing: {
    zh: '正在对因子值做中性化处理（方法：{mode}）…',
    en: 'Neutralizing factor values (mode: {mode})…',
  },
  factorCorrelating: {
    zh: '正在计算 {count} 列数据两两之间的相关系数…',
    en: 'Computing pairwise correlation across {count} columns…',
  },
  factorAggregating: {
    zh: '正在汇总 IC、分组收益率和 IC 衰减结果…',
    en: 'Aggregating IC / buckets / IC-decay…',
  },

  // —— Sandbox console (strategy / factor user code) ——
  userLogCapped: {
    zh: '代码输出已超过 {cap} 行，后续内容已省略。',
    en: 'User log exceeded {cap} lines; further output omitted',
  },

  // —— Agent turn subscription ——
  turnNotFound: {
    zh: '本轮对话不存在或已结束，请查看已保存的对话记录。',
    en: 'Turn not found or already ended (the saved conversation is the source of truth)',
  },
  turnForbidden: { zh: '无权查看本轮对话的实时更新', en: 'Not allowed to subscribe to this turn' },
  queryFailed: { zh: '查询失败', en: 'Query failed' },
  onlyGetSubscribe: { zh: '仅支持 GET 订阅', en: 'Only GET is supported for subscriptions' },

  // —— Screen ——
  noDataInRange: {
    zh: '该标的在区间内无数据',
    en: 'No data for this instrument in the range',
  },

  // —— Auth (verification code / invite code / account) ——
  emailAlreadyRegistered: {
    zh: '该邮箱已注册，登录无需邀请码',
    en: 'This email is already registered; no invite code is needed to log in',
  },
  accountDisabled: { zh: '账号已被禁用', en: 'Account has been disabled' },
  inviteCodeRequired: {
    zh: '首次注册需填写邀请码',
    en: 'Registering a new email requires an invite code',
  },
  inviteCodeInvalidFormat: { zh: '邀请码格式不正确', en: 'Invite code format is incorrect' },
  inviteCodeInvalidOrUsed: {
    zh: '邀请码无效或已使用',
    en: 'Invite code is invalid or already used',
  },
  codeAlreadySent: {
    zh: '验证码已发送，请稍后再试',
    en: 'Verification code already sent; please try again later',
  },
  emailSendFailed: {
    zh: '邮件发送失败，请稍后重试',
    en: 'Failed to send email; please try again later',
  },
  codeInvalidated: {
    zh: '验证码已失效，请重新申请',
    en: 'Verification code is no longer valid; please request a new one',
  },
  codeAlreadyUsed: { zh: '验证码已被使用', en: 'Verification code has already been used' },
  codeExpired: {
    zh: '验证码已过期，请重新申请',
    en: 'Verification code has expired; please request a new one',
  },
  tooManyAttempts: {
    zh: '验证次数过多，请重新申请验证码',
    en: 'Too many attempts; please request a new verification code',
  },
  codeWrong: { zh: '验证码错误', en: 'Incorrect verification code' },
  registerNeedsInvite: {
    zh: '注册需要邀请码，请重新申请',
    en: 'Registration requires an invite code; please request again',
  },
  inviteCodeExpired: {
    zh: '邀请码已失效，请重新申请',
    en: 'Invite code is no longer valid; please request again',
  },

  // —— Login verification-code email (subject + HTML body) ——
  emailLoginSubject: {
    zh: '机械交易系登录验证码：{code}',
    en: 'Jixie login code: {code}',
  },
  emailLoginHeading: {
    zh: '登录机械交易系',
    en: 'Jixie login',
  },
  emailLoginPrompt: {
    zh: '请使用以下验证码登录：',
    en: 'Your login verification code:',
  },
  emailLoginValidity: {
    zh: '10 分钟内有效。',
    en: 'Valid for 10 minutes.',
  },
  emailLoginIgnore: {
    zh: '如果不是你本人操作，请忽略此邮件。',
    en: 'If you did not request this, please ignore this email.',
  },
} satisfies Record<string, Record<Locale, string>>;

export type MessageKey = keyof typeof MESSAGES;

type MessageParams = Record<string, string | number>;

// Render a message key in the given locale, substituting {name} placeholders.
export function t(locale: Locale, key: MessageKey, params?: MessageParams): string {
  const entry = MESSAGES[key];
  let text = entry[locale] ?? entry[DEFAULT_LOCALE];
  if (params) {
    for (const [name, value] of Object.entries(params)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }
  return text;
}
