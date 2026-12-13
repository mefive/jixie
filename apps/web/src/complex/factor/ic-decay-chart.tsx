import { seriesStyles } from '@src/styles/charts';
import { colors } from '@src/styles/tokens';
import { useTranslation } from 'react-i18next';
import type { IcDecayPoint } from '@jixie/shared';
import { EChart, type ECOption } from '@src/components/echart';

/**
 * 提供前瞻窗口与 IC 值，供衰减曲线渲染。
 *
 * Supply forward horizons and IC values to the decay chart.
 */
interface Props {
  points: IcDecayPoint[]; // Rank IC at forward horizons (1/5/10/20/60 trading days)
}

// Lazy-loaded (echarts in its own chunk). The IC-decay curve: how the factor's Rank IC changes with the
// forward horizon → its natural holding period (peak = best hold; fast decay = short-term factor).

/**
 * 绘制不同前瞻期 Rank IC，供观察信号衰减。
 *
 * Plot Rank IC over forward horizons to inspect signal decay.
 */
export default function IcDecayChart({ points }: Props) {
  const { t } = useTranslation('factor');
  const option: ECOption = {
    grid: { left: 52, right: 16, top: 16, bottom: 28 },
    tooltip: {
      trigger: 'axis',
      formatter: (params: any) => {
        const p = Array.isArray(params) ? params[0] : params;
        const d = points[p.dataIndex];
        return `${t('icDecayTipHorizon', { days: d.horizonDays })}<br/>Rank IC ${d.icMean.toFixed(4)}<br/>ICIR ${d.icir.toFixed(2)}`;
      },
    },
    xAxis: {
      type: 'category',
      data: points.map((p) => t('days', { days: p.horizonDays })),
      axisLabel: { color: colors.muted, fontSize: 12 },
      axisLine: { lineStyle: { color: colors.line } },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      axisLabel: { formatter: (v: number) => v.toFixed(2), color: colors.muted },
      splitLine: { lineStyle: { color: colors.line } },
    },
    series: [
      {
        type: 'line',
        data: points.map((p) => p.icMean),
        smooth: true,
        showSymbol: true,
        symbolSize: 7,
        lineStyle: seriesStyles[0],
        itemStyle: { color: colors.ink },
        areaStyle: { color: colors.ink, opacity: 0.05 },
        // Zero reference — above = chase (positive direction), below = fade (negative direction).
        markLine: {
          silent: true,
          symbol: 'none',
          lineStyle: { color: colors.controlBorder, type: 'dashed' },
          data: [{ yAxis: 0 }],
        },
      },
    ],
  };
  return <EChart option={option} className="jx-factor-chart" />;
}
