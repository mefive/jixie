import type { zhStrategy } from '../zh/strategy';

// English mirror of zhStrategy (structurally identical — enforced by typeof).
export const enStrategy: typeof zhStrategy = {
  // New-strategy hero + prompt block
  factorStarterPrompt:
    'Design a strategy using the published factor “{{name}}” (immutable key: {{key}}). Explain the universe, rebalance schedule, portfolio construction, and risk controls before generating backtestable code; use this key directly in both factors and ctx.factor.',
  factorTimeSeriesStarterPrompt:
    'Design an ETF rotation strategy using the published time-series signal “{{name}}” (immutable key: {{key}}). The research assets are {{assets}}. Put them in an explicit watch list, declare the key in factors, and read each ETF’s daily score with ctx.factor(key, ETF). Filter nulls, rank the scores, rebalance monthly with ctx.period, and equal-weight the strongest two; hold cash when fewer than two are valid. This is a research backtest—do not attempt deployment.',
  factorPanelStarterPrompt:
    'Design a multi-asset ETF rotation strategy using the published cross-asset panel factor “{{name}}” (immutable key: {{key}}). The research assets are {{assets}}. Put them in an explicit watch list, declare the key in factors, and read comparable scores with ctx.factor(key, ETF) on each common rebalance date. Filter nulls, rank scores, rebalance monthly with ctx.period, and equal-weight the strongest two; hold cash when fewer than two are valid. The report long-short is a research diagnostic, so validate the actual long-only ETF trades in the strategy backtest.',
  heroTitle: 'New strategy',
  heroHint: 'Describe your strategy in one sentence; the AI writes the code, then you tune it',
  newModalHint:
    'Describe your new strategy in one sentence; the AI writes the code, then you tune it',
  recentVisits: 'Recent',
  sendPrompt: 'Send',
  promptPlaceholder:
    'e.g. "Buy the 20 highest-dividend-yield stocks each month, equal weight" or "The 30 CSI 300 names with ROE above 15%, rebalanced monthly"',
  examplesLabel: 'Try:',
  writeCodeDirectly: 'Or write code directly →',
  strategyLanguage: 'Strategy language',
  newButton: 'New',

  // Example starter prompts (chip label + the sentence sent to the agent)
  exampleHighDivLabel: 'Top 20 dividend',
  exampleHighDivPrompt: 'Buy the 20 highest-dividend-yield stocks each month, equal weight',
  exampleLowValLabel: 'CSI 300 value',
  exampleLowValPrompt:
    'The 30 CSI 300 names with ROE above 15% and the lowest P/E, rebalanced monthly, equal weight',
  exampleMomentumLabel: 'CSI 500 momentum',
  exampleMomentumPrompt:
    'The 20 CSI 500 names with the strongest 20-day momentum, rotated weekly, equal weight',
  exampleEtfRotationLabel: 'Major ETF rotation',
  exampleEtfRotationPrompt:
    'Among the synced CSI 300, CSI 500, ChiNext, dividend, gold, and 5-year government-bond ETFs, select the two with the strongest trailing 60-trading-day momentum each month and hold them equal weight; stay in cash until enough history exists',

  // Unrun-edits leave guard
  unrunTitle: 'Unsaved changes',
  discardChanges: 'Discard changes',
  unrunBody:
    "The current strategy's code / parameter changes have not been run yet and will be lost if you leave. Run the backtest to save first, or discard the changes to continue.",

  // Agent panel
  agentUnsavedName: 'New strategy (unsaved)',
  historyTab: 'History',
  chatPlaceholder:
    'Keep chatting to adjust the strategy, e.g. "add a 5% stop loss" or "switch to weekly rebalancing" — Enter to send',
  chatEmpty:
    'Tell the Agent what strategy you want, or ask it to edit the current code. Changes are written straight into the editor in the middle.',
  historyEmpty: 'No strategies yet — running a backtest saves one automatically.',

  // Run-config header
  runStart: 'Start',
  runEnd: 'End',
  runCapital: 'Capital',
  runSlippageBps: 'Base slippage',
  runImpactCoef: 'Impact coefficient',
  runSummary: '{{start}} — {{end}} · {{capital}} × 10k',
  runParameters: 'Run parameters',
  runEditParameters: 'Edit run parameters',
  unitWan: 'w',
  runBacktest: 'Run backtest',
  runDisabledHint: 'Change the strategy to re-run',

  // Code editor
  loadingEditor: 'Loading editor…',
  sdkDocTooltip: 'SDK docs: {{name}}',
  sdkDocMenuLabel: '📖 View SDK docs',
  factorLinkTooltip: 'View factor implementation: {{name}}',
  factorImplementationLink: 'View factor implementation',
  languageSwitchTitle: 'Switch strategy language',
  languageSwitchBody: 'Switching replaces the current code with the selected language template.',
  languageSwitchConfirm: 'Switch and replace',
  pythonRuntimeHint: 'Stock / ETF preview',

  // Result overview
  runningCalc: 'Running backtest… live logs in the "Logs" panel below',
  runFailed: 'Backtest failed: {{error}}',
  resultEmpty: 'Write a strategy on the left, then click "Run backtest" to see equity and metrics.',
  loadingChart: 'Loading chart…',

  // Metrics (Sharpe / Calmar stay untranslated)
  metricAnnReturn: 'Ann. return',
  metricTotalReturn: 'Total return',
  metricExcessReturn: 'Excess return',
  metricInfoRatio: 'Info ratio',
  metricMaxDrawdown: 'Max drawdown',
  metricWinRate: 'Win rate',
  metricProfitFactor: 'Profit factor',
  metricTurnover: 'Turnover',
  metricFinalValue: 'Final equity',
  metricTrades: 'Trades',
  metricFees: 'Explicit fees (CNY)',
  metricSlippage: 'Slippage loss (CNY)',
  metricStockSleeve: 'Stock sleeve',
  metricNetExposure: 'Net exposure',
  factorDependenciesTitle: 'Factors used by this backtest',
  factorDependenciesFrozen: 'Frozen by Factor ID and code hash',
  factorKind: {
    cross_sectional: 'Stock cross-section',
    time_series: 'Time series',
    panel: 'Cross-asset panel',
  },
  panelExecutionTitle: 'Strategy backtest · actual long-only ETF execution',
  panelExecutionDescription:
    "The results below come from the strategy's actual holdings, cash, fees, and fill constraints; they are not the factor report's equal-weight benchmark or long-short diagnostic return.",
  allocation: {
    cashAccountScope: 'Scope: stock / ETF cash account, including uninvested cash.',
    legacyScope: 'Historical report: preserves the portfolio scope used when generated.',
    cashAccountReconciled: 'Reconciled to cash-account equity',
    cashAccountPnl: 'Cash-account P&L (CNY)',
    classificationUnavailable:
      'Class correlation analysis is unavailable without cash-account capital or research asset classifications. Unclassified holdings appear as Other.',
    title: 'Multi-asset allocation attribution',
    methodology:
      'Calculated from actual daily holdings, fills, and costs; risk uses component-return covariance',
    reconciled: 'Reconciled to portfolio equity',
    notReconciled: 'Unexplained residual detected',
    portfolioPnl: 'Portfolio P&L (CNY)',
    attributedPnl: 'Attributed P&L (CNY)',
    totalCosts: 'Trading costs (CNY)',
    rebalances: 'Rebalances',
    classTab: 'Asset classes',
    assetTab: 'Assets',
    correlationTab: 'Correlation',
    driftTab: 'Allocation drift',
    assetClass: 'Asset class',
    asset: 'Asset',
    averageWeight: 'Avg. weight',
    returnContribution: 'Return contribution',
    riskContribution: 'Risk contribution',
    costs: 'Costs (CNY)',
    netPnl: 'Net P&L (CNY)',
    decisionDate: 'Decision date',
    executionDate: 'Execution date',
    preTradeDrift: 'Pre-trade drift',
    postTradeDrift: 'Post-trade drift',
    maxDeviation: 'Max deviation',
    correlationWindow: '{{days}}-day window',
    correlationMeta:
      'As of {{date}}; each window requires at least {{observations}} paired daily returns',
    correlationWarning:
      'The highest class correlation reached {{value}}; diversification may be weakening',
    correlationNormal:
      'The highest class correlation is {{value}} and remains below the warning threshold',
    correlationEmpty: 'This result does not contain enough asset classes for correlation analysis.',
    tenYearYield: '10-year government yield',
    tenYearChange: '60-observation change',
    curveSlope: '10Y−2Y spread',
    curveMedian: 'Historical median spread',
    assetClasses: {
      cn_equity: 'China equity',
      overseas_equity: 'Overseas equity',
      fixed_income: 'Fixed income',
      gold: 'Gold',
      commodity: 'Commodity',
      other: 'Other',
    },
  },

  // Performance charts
  navEquity: 'Equity',
  benchmarkMissing: '{{name}} has no data for {{ranges}}.',
  navStrategy: 'Strategy equity',
  chartEquity: 'Equity',
  chartDrawdown: 'Drawdown',
  benchmarkCompare: 'Compare indices',
  benchmarkFilter: 'Filter comparison indices',
  benchmarkRebasedHint: 'Indices are rebased to the strategy starting equity',
  benchmarkCsi300: 'CSI 300 Total Return',
  benchmarkCsi500: 'CSI 500',
  benchmarkCsi1000: 'CSI 1000',
  benchmarkChiNext: 'ChiNext',
  drawdownPeak: 'Peak',
  drawdownTrough: 'Trough',
  drawdownRecovery: 'Recovery',
  drawdownNotRecovered: 'Not recovered',
  drawdownPeriod: 'Peak {{peak}} → trough {{trough}} → {{recovery}}',

  // Log dock
  logStarting: 'Starting the backtest process…',
  queuePosition: 'Queued — position {{position}}',
  logEmpty: 'Run a strategy to see logs here (system progress + your console output)',
  logTab: 'Logs',

  // Result tabs
  tabOverview: 'Overview',
  tabTradeDetail: 'Trades ({{count}})',
  loadingTrades: 'Loading trades…',
  openInPage: 'Open in page',
  resultNeedsRerun:
    'Code or settings changed. The result below belongs to the previous run. Run the backtest again.',
  resultSettings: 'Result: {{start}} — {{end}} · initial capital {{capital}}',
  openResultResearch: 'Analyze result in Research',
  scanNeedsRerun: 'Code or settings changed. Run the scan again.',
  scanTab: 'Parameter scan',
  scanAction: 'Parameter scan',
  scanTitle: 'Scan experiments',
  scanStart: 'Start scan',
  scanIntro:
    'Reuse one backtest configuration to compare parameters, sizing schemes, or capital scales without rewriting strategy code.',
  scanViewParameters: 'Parameter robustness',
  scanViewSizing: 'Sizing comparison',
  scanViewCapacity: 'Capacity estimate',
  scanReadingParams: 'Reading strategy parameters…',
  scanNoParams: 'Declare params in defineStrategy and read them through ctx.params first.',
  scanNoSizingParam:
    "Sizing comparison needs a string parameter, for example params: { sizing: 'equal' }.",
  scanCapitalValues: 'Capital levels (CNY 10k)',
  scanCapitalValuesPlaceholder: 'For example 50, 200, 1000, 5000, 20000',
  scanCapitalValuesHint:
    'Enter 3–7 levels; each runs the same strategy and cost model independently.',
  scanCapitalValuesInvalid: 'Enter 3–7 distinct levels between CNY 10k and CNY 10 billion',
  scanDimensionOne: 'First dimension',
  scanDimensionTwo: 'Second dimension',
  scanTwoDimensions: 'Scan a second parameter',
  scanValuesPlaceholder: 'Comma-separated, e.g. 10, 20, 40',
  scanUseSplit: 'Also run in-sample / out-of-sample',
  scanSplitRequired: 'Choose a trading-day split',
  scanValuesInvalid: 'Enter at least two same-type finite values or non-empty names',
  scanStarting: 'Starting parameter scan…',
  scanEmpty:
    'Declare strategy params, then test neighboring values and out-of-sample behavior here.',
  scanMeta: '{{count}} combinations · data through {{cutoff}}',
  scanInSample: 'In sample',
  scanOutOfSample: 'Out of sample',
  scanFullSample: 'Full sample',
  scanMetricSharpe: 'Sharpe',
  scanMetricVolatility: 'Annual volatility',
  scanMetricUnderwater: 'Longest underwater days',
  scanMetricSlippageDrag: 'Annual slippage drag',
  scanCapital: 'Initial capital',
  scanCapacityBaseline: 'Small-capital baseline',
  scanCapacitySlippageThreshold: 'Annual slippage drag ≥ 1%',
  scanCapacityHalfReturnThreshold: 'Annual return falls to half baseline',
  scanNotReached: 'Not reached',
  scanSubmitFailed: 'Failed to submit the parameter scan',
  scanLoadFailed: 'Failed to load the parameter-scan report',
  scanInterrupted: 'Parameter scan interrupted (service restarted); please retry',
  scanFailed: 'Parameter scan failed',
  scanStatus: {
    running: 'Running',
    done: 'Done',
    error: 'Failed',
    stale: 'Interrupted',
  },

  // Monthly returns table
  monthlyTitle: 'Monthly returns',
  monthLabel: '{{month}}',
  yearTotal: 'Year',

  // Trade execution detail
  tdMetricInstruments: 'Instruments',
  tdMetricBuySell: 'Buys / sells',
  tdMetricBuySellValue: '{{buy}} / {{sell}}',
  tdMetricTurnover: 'Gross turnover',
  tdMetricFees: 'Total fees',
  tdMetricSlippage: 'Total slippage',
  tdMetricAverage: 'Average fill',
  tdFilteredCount: '{{count}} fills',
  tdLedgerTitle: 'Fill ledger',
  tdFilterInstrument: 'All instruments',
  tdFilterSide: 'Side',
  tdFilterAsset: 'Asset',
  tdClearFilters: 'Clear',
  tdNoMatchingTrades: 'No fills match these filters',
  tdColInstrument: 'Instrument',
  tdColDate: 'Date',
  tdColSide: 'Side',
  tdColQuantity: 'Qty / contracts',
  tdColPrice: 'Price',
  tdColAmount: 'Amount',
  tdColFee: 'Fee (CNY)',
  tdColSlippage: 'Slippage (CNY)',
  tdActualContract: 'Actual {{code}}',
  assetStock: 'Stock',
  assetEtf: 'ETF',
  sideBuy: 'Buy',
  sideSell: 'Sell',

  // Standalone trade-detail page
  tpTitle: 'Trade detail',
  tpMissingId: 'Missing strategy id',
  tpNotFound: 'Strategy not found or access denied',
  tpLoading: 'Loading…',
  tpNoTrades: 'This strategy has no trades yet',
  tpLoadingDetail: 'Loading trade detail…',
  tradesUnit: '{{count}} trades',

  // Strategy card + picker
  deleteConfirmTitle: 'Confirm delete',
  deleteConfirmContent: 'Delete "{{name}}"? This cannot be undone.',
  delete: 'Delete',
  cancel: 'Cancel',
  notBacktested: 'Not run',

  // Store-driven messages (agent bubbles + backtest errors)
  storeError: 'Something went wrong: {{message}}',
  storeRequestFailed: 'Request failed',
  storeChatStartFailed: 'Something went wrong: failed to save the strategy, cannot start the chat',
  storeTurnStopped: '(this turn was stopped)',
  storeSaveFailedNoBacktest: 'Failed to save the strategy, cannot run the backtest',
  storeSaveFailed: 'Failed to save the strategy',
  storeSubmitFailed: 'Failed to submit the backtest',
  storeBacktestInterrupted: 'Backtest interrupted (service restarted), please retry',
  storeBacktestFailed: 'Backtest failed',
};
