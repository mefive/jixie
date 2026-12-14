// Stock detail page (full-page candlestick / PE / volume chart). zh is the source-of-truth shape.
export const zhStock = {
  asset: { stock: '股票', etf: 'ETF', index: '指数' },
  empty: '暂无行情数据',
  retry: '重新加载',
  adjust: {
    qfq: '前复权',
    hfq: '后复权',
    none: '不复权',
  },
  scale: {
    linear: '线性',
    log: '对数',
  },
  loadFailed: '行情加载失败：{{message}}',
  loadingLabel: '加载行情…',
  chart: {
    candlestick: 'K 线',
    price: '价格',
    pe: 'PE',
    volume: '成交量（手）',
    priceAxis: '价格（元）',
    indexAxis: '指数（点）',
  },
};
