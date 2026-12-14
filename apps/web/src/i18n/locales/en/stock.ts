import type { zhStock } from '../zh/stock';

// English mirror of zhStock (structurally identical — enforced by typeof).
export const enStock: typeof zhStock = {
  asset: { stock: 'Stock', etf: 'ETF', index: 'Index' },
  empty: 'No price data available',
  retry: 'Retry',
  adjust: {
    qfq: 'Pre-adjusted',
    hfq: 'Post-adjusted',
    none: 'Raw',
  },
  scale: {
    linear: 'Linear',
    log: 'Log',
  },
  loadFailed: 'Failed to load quotes: {{message}}',
  loadingLabel: 'Loading quotes…',
  chart: {
    candlestick: 'Candlestick',
    price: 'Price',
    pe: 'PE',
    volume: 'Volume (lots)',
    priceAxis: 'Price (CNY)',
    indexAxis: 'Index (points)',
  },
};
