import { colors } from '@src/styles/tokens';
import { useTranslation } from 'react-i18next';
import type { BucketStat } from '@jixie/shared';
import { EChart, type ECOption } from '@src/components/echart';

/**
 * 提供分位组统计与方向，供收益图渲染。
 *
 * Supply quantile statistics and direction to the decile chart.
 */
interface Props {
  buckets: BucketStat[]; // length 10, ascending by factor value (D1 low … D10 high)
}

// Lazy-loaded so echarts stays in its own chunk (apps/web/CLAUDE.md §3).

/**
 * 展示分位组收益比较，供检查因子单调性。
 *
 * Render quantile-return comparisons for factor monotonicity inspection.
 */
export default function DecileChart({ buckets }: Props) {
  const { t } = useTranslation('factor');
  const n = buckets.length;
  const labels = buckets.map((b) =>
    b.bucket === 0
      ? t('decileD1Low')
      : b.bucket === n - 1
        ? t('decileDnHigh', { n })
        : `D${b.bucket + 1}`,
  );
  const option: ECOption = {
    grid: { left: 48, right: 28, top: 26, bottom: 38 },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (params: any) => {
        const p = Array.isArray(params) ? params[0] : params;
        const b = buckets[p.dataIndex];
        return (
          `${labels[p.dataIndex]}<br/>` +
          `${t('decileTipAnn', { pct: (b.annReturn * 100).toFixed(2) })}<br/>` +
          `${t('decileTipSharpe', { sharpe: b.sharpe.toFixed(2), nav: b.navEnd.toFixed(2) })}`
        );
      },
    },
    xAxis: {
      type: 'category',
      data: buckets.map(({ bucket }) => 'D' + (bucket + 1)),
      axisLabel: {
        color: colors.secondary,
        fontSize: 12,
        showMinLabel: true,
        showMaxLabel: true,
        hideOverlap: true,
      },
      axisLine: { lineStyle: { color: colors.line } },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      axisLabel: { formatter: (v: number) => `${(v * 100).toFixed(0)}%`, color: colors.muted },
      splitLine: { lineStyle: { color: colors.line } },
    },
    series: [
      {
        type: 'bar',
        data: buckets.map((b, index) => ({
          value: b.annReturn,
          label: {
            show: index === 0 || index === n - 1,
            position: b.annReturn < 0 ? ('bottom' as const) : ('top' as const),
            color: colors.ink,
            fontWeight: 600,
            formatter: (b.annReturn * 100).toFixed(2) + '%',
          },
          itemStyle: { color: colors.secondary, borderRadius: [3, 3, 0, 0] },
        })),
        barWidth: '60%',
      },
    ],
  };
  return <EChart option={option} className="jx-factor-chart" />;
}
