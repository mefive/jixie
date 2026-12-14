import type { zhValuation } from '../zh/valuation';

export const enValuation: typeof zhValuation = {
  catalogFailed: 'Could not load the index list',
  retry: 'Retry',
  empty: 'No valuation data available',
  pageTitle: 'Index valuation',
  selectIndex: 'Index',
  updated: 'Data through {{date}}',
  loading: 'Loading latest data',
  loadFailed: 'Failed to load index valuation',
  summaryLabel: 'Current valuation summary',
  tenYearPercentile: '10-year percentile',
  allHistoryPercentile: 'All history',
  low: 'Low',
  high: 'High',
  chartTitle: '{{index}} valuation history',
  chartSubtitle:
    'The solid line shows the valuation metric and the dashed line shows the index close. Drag the slider to adjust the date range.',
  indexClose: 'Index close',
  closeAxis: '{{index}} level',
  methodLabel: 'Method',
  methodText:
    'Percentiles are weighted by trading day: valid historical days at or below the current value divided by all valid days. A level that persists longer carries more weight. The 10-year view uses a calendar-date cutoff; all history begins with the first available valuation observation.',
  metrics: {
    peTtm: 'P/E (TTM)',
    pb: 'P/B',
    pe: 'Static P/E',
    turnoverRate: 'Turnover',
  },
  range: {
    fiveYear: '5 years',
    tenYear: '10 years',
    all: 'All',
  },
  indices: {
    sseComposite: 'SSE Composite',
    sse50: 'SSE 50',
    csi300: 'CSI 300',
    csi500: 'CSI 500',
    szComponent: 'SZSE Component',
    sme: 'SME Board',
    chiNext: 'ChiNext',
    unknown: 'Index',
  },
};
