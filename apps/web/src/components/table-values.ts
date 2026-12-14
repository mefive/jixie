/**
 * 对原始数值排序。无论升序还是降序，缺失值排在最后。
 *
 * Sort raw values and keep missing entries last in either direction.
 */
export function compareTableValues(left: unknown, right: unknown, order?: string) {
  if (left == null || right == null) {
    const missing = Number(left == null) - Number(right == null);

    return order === 'descend' ? -missing : missing;
  }
  if (typeof left === 'number' && typeof right === 'number') {
    return left - right;
  }

  return String(left).localeCompare(String(right), undefined, { numeric: true });
}

/**
 * 按整列确定精度，极小值用科学计数法，避免把非零值显示为零。
 *
 * Pick precision per column and use scientific notation for very small nonzero values.
 */
export function columnDecimals(values: number[]) {
  let digits = 0;

  for (const value of values) {
    if (!Number.isInteger(value)) {
      digits = Math.max(digits, 4, Math.min(8, 1 - Math.floor(Math.log10(Math.abs(value)))));
    }
  }

  return digits;
}

export function formatTableNumber(value: number, decimals: number) {
  if (value !== 0 && Math.abs(value) < 10 ** -decimals) {
    return value.toExponential(4);
  }

  return value.toFixed(decimals);
}

export function formatSignedNumber(value: number, decimals: number) {
  const formatted = formatTableNumber(value, decimals);

  return value > 0 ? '+' + formatted : formatted;
}
