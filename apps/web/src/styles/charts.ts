import { colors } from './tokens';

export const seriesStyles = [
  { color: colors.ink, type: 'solid', width: 2 },
  { color: '#365f99', type: 'dashed', width: 1.5 },
  { color: '#0f726d', type: 'dotted', width: 1.5 },
  { color: '#6046a1', type: [8, 3, 2, 3], width: 1.5 },
  { color: '#92560e', type: [10, 4], width: 1.5 },
  { color: '#ac4772', type: [5, 2, 1, 2], width: 1.5 },
] satisfies { color: string; type: 'solid' | 'dashed' | 'dotted' | number[]; width: number }[];

export const valuationScale = [colors.stale, '#dcdcdc', '#b2b2b2', '#626262', '#262626'];
export const correlationScale = [
  seriesStyles[3].color,
  '#dcd3f3',
  '#f1f1f1',
  '#f8d7af',
  seriesStyles[4].color,
];
export const returnScale = [colors.down, '#cdebdd', '#f1f1f1', '#fbd6d9', colors.up];

/**
 * 在相邻刻度的中点分档，超出范围时保留端点色。零点两侧按绝对值对称分档。
 *
 * Bin at tick midpoints and clamp outliers to endpoint colors. Resolve ties away from zero.
 */
export function scaleIndex(value: number, step: number) {
  const distance = Math.min(2, Math.round(Math.abs(value) / step));

  return 2 + Math.sign(value) * distance;
}

export function heatCell(value: number | null | undefined, step: number, scale: string[]) {
  if (value == null || !Number.isFinite(value)) {
    return { background: colors.card, color: colors.muted };
  }

  const index = scaleIndex(value, step);

  return {
    background: scale[index],
    color: index === 0 || index === 4 ? colors.card : colors.ink,
  };
}

/**
 * 以列名分配样式，切换图例和重新排序时保持不变。同图内优先使用未占用的样式。
 *
 * Map column identities to stable styles, resolving collisions independently of display order.
 */
export function seriesByKey(
  keys: string[],
  previous = new Map<string, (typeof seriesStyles)[number]>(),
) {
  const styles = new Map<string, (typeof seriesStyles)[number]>();
  const limit = seriesStyles.length;

  for (let offset = 0; offset < keys.length; offset += limit) {
    const group = [...new Set(keys.slice(offset, offset + limit))].sort();
    const used = new Set<number>();

    // 保留已有序列的样式，新增序列再从剩余颜色中选择。
    // Reserve styles for retained keys before assigning new keys to the remaining slots.
    for (const key of group) {
      const style = previous.get(key);
      const index = seriesStyles.indexOf(style);

      if (index >= 0 && !used.has(index)) {
        styles.set(key, style);
        used.add(index);
      }
    }

    for (const key of group) {
      if (styles.has(key)) {
        continue;
      }

      let hash = 0;

      for (const character of key) {
        hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
      }

      let index = hash % limit;

      while (used.has(index)) {
        index = (index + 1) % limit;
      }

      used.add(index);
      styles.set(key, seriesStyles[index]);
    }
  }

  return styles;
}

/**
 * 自定义热图没有固定的数值范围，跨零时使用对称刻度。缺失值只参与定位，不参与分档。
 *
 * Custom matrices use data bounds, symmetric around zero for signed data. Never bin missing values.
 */
export function matrixScale(values: (number | null)[], signedPalette = correlationScale) {
  let low = Infinity;
  let high = -Infinity;

  for (const value of values) {
    if (value != null && Number.isFinite(value)) {
      low = Math.min(low, value);
      high = Math.max(high, value);
    }
  }

  if (low === Infinity) {
    low = 0;
    high = 0;
  }

  const signed = low < 0 && high > 0;
  const limit = Math.max(Math.abs(low), Math.abs(high));
  const min = signed ? -limit : low;
  const max = signed ? limit : high;
  const palette = signed ? signedPalette : valuationScale;
  const step = (max - min) / 4;
  const midpoint = (min + max) / 2;

  function cell(x: number, y: number, value: number | null, label?: string) {
    if (value == null || !Number.isFinite(value)) {
      // ECharts 不绘制 NaN 热图单元。仅提供绘图坐标，禁用该项的色阶与数值提示。
      // ECharts skips NaN cells. Supply a drawing coordinate only and bypass color and value lookup.
      return {
        value: [x, y, min],
        visualMap: false,
        itemStyle: { color: colors.card },
        label: { show: true, formatter: '—', color: colors.muted },
        tooltip: { formatter: '—' },
      };
    }

    const index = step ? scaleIndex(value - midpoint, step) : 2;
    const dark = index === 4 || (signed ? index === 0 : index === 3);

    return {
      value: [x, y, value],
      visualMap: false,
      itemStyle: { color: palette[index] },
      label: {
        show: true,
        color: dark ? colors.card : colors.ink,
        formatter: label ?? String(value),
      },
    };
  }

  const pieces = palette.map((color, index) => {
    const lower = min + (index - 0.5) * step;
    const upper = min + (index + 0.5) * step;
    const left = index <= 2 ? { gt: lower } : { gte: lower };
    const right = index < 2 ? { lte: upper } : { lt: upper };

    return {
      color,
      ...(index > 0 ? left : {}),
      ...(index < 4 ? right : {}),
      label: String(Number((min + index * step).toPrecision(3))),
    };
  });

  return {
    cell,
    range: { min, max, inRange: { color: palette } },
    visualMap: {
      type: 'piecewise' as const,
      selectedMode: false as const,
      show: step > 0,
      pieces,
      itemWidth: 12,
      textStyle: { color: colors.muted },
    },
  };
}
