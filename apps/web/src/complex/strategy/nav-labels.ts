// 金额按元显示，保留到分，避免小幅波动被整万元刻度抹去。
// Show yuan down to cents so small changes remain visible on the equity axis.
const amount = new Intl.NumberFormat('zh-CN', {
  style: 'currency',
  currency: 'CNY',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function equityAmount(value: number): string {
  return amount.format(value);
}

export function drawdownPercent(value: number): string {
  return `${value.toFixed(2)}%`;
}

export function tradingDate(date?: string): string {
  if (!date) {
    return '—';
  }

  return `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`;
}
