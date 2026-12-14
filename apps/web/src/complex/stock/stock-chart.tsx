import { seriesStyles } from '@src/styles/charts';
import { colors } from '@src/styles/tokens';
import { useTranslation } from 'react-i18next';
import type { StockSeries } from '@jixie/shared';
import { EChart, type ECOption } from '@src/components/echart';

export type Adjust = 'none' | 'qfq' | 'hfq';

/**
 * 提供证券行情、复权方式和时间范围，供价格成交量图。
 *
 * Supply prices, adjustment mode and dates to the instrument chart.
 */
interface Props {
  series: StockSeries;
  index: boolean;
  logY?: boolean; // log price axis
  adjust?: Adjust; // unadjusted / forward-adjusted (qfq) / after-adjusted (hfq)
  className?: string;
}

const UP = colors.up; // A-share red up
const DOWN = colors.down; // green down
const PE_COLOR = seriesStyles[1].color;

/**
 * 惰性加载双网格证券图表，上层展示价格、下层展示成交量。
 *
 * Stock chart, lazy-loaded so echarts (incl. candlestick) lands in its own chunk.
 * Two grids: price (candlestick on the left axis + PE line on a right second axis) and volume.
 * Price axis switches linear↔log via `logY`; OHLC adjusted per `adjust` (none/qfq/hfq).
 */
export default function StockChart({
  series,
  index,
  logY = false,
  adjust = 'qfq',
  className = 'jx-stock-chart',
}: Props) {
  const { t } = useTranslation('stock');
  const p = series.points;
  const dates = p.map((d) => d.date);
  const isShortHistory = p.length <= 120 && dates[0]?.slice(0, 4) === dates.at(-1)?.slice(0, 4);
  const hasPe = p.some((point) => point.pe != null);
  const hasVolume = p.some((point) => point.vol != null);
  const right = hasPe ? 50 : 16;
  const priceAxis = t(index ? 'chart.indexAxis' : 'chart.priceAxis');
  const hasTrueOhlc = p.some(
    (point) =>
      point.open !== point.close || point.high !== point.close || point.low !== point.close,
  );
  const priceSeriesName = hasTrueOhlc ? t('chart.candlestick') : t('chart.price');

  // Adjustment factor per mode: none→1, hfq→adjFactor, qfq→adjFactor / latest-factor (anchor = most
  // recent day, so the newest bar matches the raw quote and history is scaled).
  let latest = 1;
  for (let i = p.length - 1; i >= 0; i--) {
    if (p[i].adjFactor != null) {
      latest = p[i].adjFactor!;
      break;
    }
  }
  const factorOf = (d: (typeof p)[number]): number => {
    if (adjust === 'none' || d.adjFactor == null) {
      return 1;
    }
    return adjust === 'hfq' ? d.adjFactor : d.adjFactor / latest;
  };

  // Candlestick item = [open, close, low, high] (× adjustment); missing day → NaN tuple (gap).
  const candle: number[][] = p.map((d) => {
    if (d.open == null || d.close == null || d.low == null || d.high == null) {
      return [NaN, NaN, NaN, NaN];
    }
    const f = factorOf(d);
    return [d.open * f, d.close * f, d.low * f, d.high * f];
  });
  const isUp = (d: (typeof p)[number]) => (d.close ?? 0) >= (d.open ?? 0);
  const vols = p.map((d) => ({ value: d.vol ?? NaN, itemStyle: { color: isUp(d) ? UP : DOWN } }));
  const pes: (number | null)[] = p.map((d) => d.pe ?? null);

  const option: ECOption = {
    animation: false,
    tooltip: { trigger: 'axis', axisPointer: { type: 'cross' } },
    axisPointer: { link: [{ xAxisIndex: 'all' }] },
    legend: {
      data: hasPe ? [priceSeriesName, t('chart.pe')] : [priceSeriesName],
      left: 'center',
      top: 0,
      textStyle: { color: colors.muted },
    },
    grid: [
      hasVolume
        ? { left: 56, right, top: 52, height: '56%' }
        : { left: 56, right, top: 52, bottom: 72 },
      ...(hasVolume ? [{ left: 56, right, top: '75%', bottom: 72 }] : []),
    ],
    xAxis: (hasVolume ? [0, 1] : [0]).map((gridIndex) => ({
      type: 'category' as const,
      gridIndex,
      data: dates,
      boundaryGap: true,
      axisLabel: {
        show: !hasVolume || gridIndex === 1,
        hideOverlap: true,
        formatter: (date: string) =>
          isShortHistory
            ? date.slice(4, 6) + '-' + date.slice(6, 8)
            : date.slice(0, 4) + '-' + date.slice(4, 6),
        color: colors.muted,
      },
      axisLine: { lineStyle: { color: colors.line } },
    })),
    yAxis: [
      // price (left): linear or log
      {
        type: logY ? 'log' : 'value',
        scale: !logY,
        name: priceAxis,
        position: 'left',
        nameTextStyle: { color: colors.muted, align: 'left' as const },
        axisLabel: { color: colors.muted },
        splitLine: { lineStyle: { color: colors.line } },
      },
      {
        show: hasPe,
        type: 'value',
        scale: true,
        name: t('chart.pe'),
        position: 'right',
        nameTextStyle: { color: PE_COLOR, align: 'right' },
        axisLabel: { color: PE_COLOR },
        axisLine: { show: true, lineStyle: { color: PE_COLOR } },
        splitLine: { show: false },
      },
      ...(hasVolume
        ? [
            {
              gridIndex: 1,
              type: 'value' as const,
              name: t('chart.volume'),
              nameTextStyle: { color: colors.muted, align: 'left' as const },
              axisLabel: { show: false },
              splitLine: { show: false },
            },
          ]
        : []),
    ],
    dataZoom: [
      { type: 'inside', xAxisIndex: hasVolume ? [0, 1] : [0], start: 0, end: 100 },
      {
        type: 'slider',
        xAxisIndex: hasVolume ? [0, 1] : [0],
        bottom: 16,
        height: 30,
        handleSize: '90%',
        showDetail: false,
        start: 0,
        end: 100,
      },
    ],
    series: [
      hasTrueOhlc
        ? {
            name: priceSeriesName,
            type: 'candlestick',
            xAxisIndex: 0,
            yAxisIndex: 0,
            data: candle,
            barMaxWidth: 18,
            itemStyle: { color: UP, color0: DOWN, borderColor: UP, borderColor0: DOWN },
            tooltip: { valueFormatter: formatPrice },
          }
        : {
            name: priceSeriesName,
            type: 'line',
            xAxisIndex: 0,
            yAxisIndex: 0,
            data: p.map((point) => point.close),
            showSymbol: false,
            lineStyle: seriesStyles[0],
            itemStyle: { color: colors.ink },
            tooltip: { valueFormatter: formatPrice },
          },
      ...(hasPe
        ? [
            {
              name: t('chart.pe'),
              type: 'line' as const,
              xAxisIndex: 0,
              yAxisIndex: 1,
              data: pes,
              showSymbol: false,
              lineStyle: seriesStyles[1],
              itemStyle: { color: PE_COLOR },
              tooltip: { valueFormatter: formatRatio },
            },
          ]
        : []),
      ...(hasVolume
        ? [
            {
              name: t('chart.volume'),
              type: 'bar' as const,
              xAxisIndex: 1,
              yAxisIndex: 2,
              data: vols,
              barMaxWidth: 22,
              tooltip: { valueFormatter: formatVolume },
            },
          ]
        : []),
    ],
  };

  return <EChart option={option} className={className} />;
}

// —— Helpers ——

function formatPrice(value: unknown): string {
  return typeof value === 'number' && Number.isFinite(value) ? value.toFixed(2) : '—';
}

function formatRatio(value: unknown): string {
  return typeof value === 'number' && Number.isFinite(value) ? value.toFixed(2) : '—';
}

function formatVolume(value: unknown): string {
  return typeof value === 'number' && Number.isFinite(value)
    ? value.toLocaleString(undefined, { maximumFractionDigits: 2 })
    : '—';
}
