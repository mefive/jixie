import { seriesStyles } from '@src/styles/charts';
import { colors } from '@src/styles/tokens';
import { useTranslation } from 'react-i18next';
import type { LongShortNav } from '@jixie/shared';
import { EChart, type ECOption } from '@src/components/echart';

/**
 * 提供多空净值、频率和费用口径，供收益路径图。
 *
 * Supply long-short NAV, frequency and cost conventions to its chart.
 */
interface Props {
  nav: LongShortNav; // equal-weight long-short NAV, gross vs net-of-cost
}

// Lazy-loaded (echarts in its own chunk). The long-short leg's cumulative NAV, before vs after trading
// cost — the tradability gate: a high-turnover factor's gross curve can look great while its net curve
// (after ~30bps round-trip per name churned each rebalance) flattens or reverses.

/**
 * 绘制多空净值与相关收益序列，保留报告频率口径。
 *
 * Plot long-short NAV and related return series at the report frequency.
 */
export default function LsNavChart({ nav }: Props) {
  const { t } = useTranslation('factor');
  const labels = nav.dates.map((d) => `${d.slice(0, 4)}-${d.slice(4, 6)}`);
  const option: ECOption = {
    grid: { left: 44, right: 16, top: 28, bottom: 28 },
    legend: {
      data: [t('lsNavGross'), t('lsNavNet')],
      top: 0,
      right: 0,
      itemWidth: 18,
      itemHeight: 8,
      textStyle: { color: colors.muted, fontSize: 12 },
    },
    tooltip: {
      trigger: 'axis',
      valueFormatter: (v) => (typeof v === 'number' ? v.toFixed(3) : String(v)),
    },
    xAxis: {
      type: 'category',
      data: labels,
      axisLabel: { color: colors.muted, fontSize: 12 },
      axisLine: { lineStyle: { color: colors.line } },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      scale: true,
      axisLabel: { formatter: (v: number) => v.toFixed(2), color: colors.muted },
      splitLine: { lineStyle: { color: colors.line } },
    },
    series: [
      {
        name: t('lsNavGross'),
        type: 'line',
        data: nav.gross,
        smooth: true,
        showSymbol: false,
        lineStyle: seriesStyles[0],
        itemStyle: { color: colors.ink },
      },
      {
        name: t('lsNavNet'),
        type: 'line',
        data: nav.net,
        smooth: true,
        showSymbol: false,
        lineStyle: seriesStyles[1],
        itemStyle: { color: seriesStyles[1].color },
      },
      {
        // NAV = 1 reference line (break-even).
        type: 'line',
        data: [],
        markLine: {
          silent: true,
          symbol: 'none',
          lineStyle: { color: colors.controlBorder, type: 'dashed' },
          data: [{ yAxis: 1 }],
        },
      },
    ],
  };
  return <EChart option={option} className="jx-factor-chart" />;
}
