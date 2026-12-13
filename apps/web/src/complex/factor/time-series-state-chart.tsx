import { colors } from '@src/styles/tokens';
import { useTranslation } from 'react-i18next';
import type { FactorTimeSeriesReportV1 } from '@jixie/shared';
import { EChart, type ECOption } from '@src/components/echart';

/**
 * 绘制时间序列状态与资产路径，供信号区间比较。
 *
 * Plot time-series states and asset paths for signal-period comparison.
 */
export default function TimeSeriesStateChart({ report }: { report: FactorTimeSeriesReportV1 }) {
  const { t } = useTranslation('factor');
  const labels = report.byAsset.map((row) => t(`timeSeries.assetNames.${row.assetId}`));
  const option: ECOption = {
    grid: { left: 58, right: 18, top: 42, bottom: 34 },
    legend: {
      top: 4,
      data: [t('timeSeries.positiveState'), t('timeSeries.negativeState')],
    },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      valueFormatter: (value) => `${(Number(value) * 100).toFixed(2)}%`,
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
      axisLabel: {
        formatter: (value: number) => `${(value * 100).toFixed(1)}%`,
        color: colors.muted,
      },
      splitLine: { lineStyle: { color: colors.line } },
    },
    series: [
      {
        name: t('timeSeries.positiveState'),
        type: 'bar',
        data: report.byAsset.map((row) => row.positiveStateMeanReturn),
        itemStyle: { color: colors.ink, borderRadius: [3, 3, 0, 0] },
      },
      {
        name: t('timeSeries.negativeState'),
        type: 'bar',
        data: report.byAsset.map((row) => row.negativeStateMeanReturn),
        itemStyle: { color: colors.muted, borderRadius: [3, 3, 0, 0] },
      },
    ],
  };
  return <EChart option={option} className="jx-factor-chart" />;
}
