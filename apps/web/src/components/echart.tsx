import { useTranslation } from 'react-i18next';
import { seriesByKey, seriesStyles } from '@src/styles/charts';
import { colors, fonts, typography } from '@src/styles/tokens';
import { useMediaQuery } from '@src/styles/use-media-query';
import {
  BarChart,
  CandlestickChart,
  LineChart,
  ScatterChart,
  HeatmapChart,
  BoxplotChart,
  type BarSeriesOption,
  type CandlestickSeriesOption,
  type LineSeriesOption,
  type ScatterSeriesOption,
  type HeatmapSeriesOption,
  type BoxplotSeriesOption,
} from 'echarts/charts';
import {
  GridComponent,
  MarkPointComponent,
  MarkLineComponent,
  TooltipComponent,
  LegendComponent,
  DataZoomComponent,
  AxisPointerComponent,
  VisualMapComponent,
  TitleComponent,
  type GridComponentOption,
  type MarkPointComponentOption,
  type MarkLineComponentOption,
  type TooltipComponentOption,
  type LegendComponentOption,
  type DataZoomComponentOption,
  type VisualMapComponentOption,
  type TitleComponentOption,
} from 'echarts/components';
import * as echarts from 'echarts/core';
import type { ComposeOption } from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { useEffect, useRef } from 'react';

// On-demand registration: line/bar/candlestick + grid/tooltip/legend/markPoint/dataZoom/axisPointer + canvas
echarts.use([
  LineChart,
  BarChart,
  CandlestickChart,
  ScatterChart,
  HeatmapChart,
  BoxplotChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  MarkPointComponent,
  MarkLineComponent,
  DataZoomComponent,
  AxisPointerComponent,
  VisualMapComponent,
  TitleComponent,
  CanvasRenderer,
]);

// Compose only the module types we use, avoiding type imports from the full 'echarts' (that would bundle the whole package)
export type ECOption = ComposeOption<
  | LineSeriesOption
  | BarSeriesOption
  | CandlestickSeriesOption
  | ScatterSeriesOption
  | HeatmapSeriesOption
  | BoxplotSeriesOption
  | GridComponentOption
  | TooltipComponentOption
  | LegendComponentOption
  | MarkPointComponentOption
  | MarkLineComponentOption
  | DataZoomComponentOption
  | VisualMapComponentOption
  | TitleComponentOption
>;

/**
 * 提供 ECharts 配置、尺寸及就绪回调，供图表壳。
 *
 * Supply ECharts options, sizing and readiness callbacks to the chart shell.
 */
interface Props {
  option: ECOption;
  className?: string; // Container must have a height (ECharts won't size itself), e.g. .jx-xxxChart { height: 260px }
  onClick?: (params: echarts.ECElementEvent) => void; // chart 'click' (e.g. select a trade point)
}

/**
 * 统一封装 ECharts 初始化、配置、尺寸变化与销毁，供各图表复用。
 *
 * Ultra-thin ECharts shell: wraps init / setOption / resize / dispose once, reused directly by later charts.
 */
export function EChart(props: Props) {
  const { series } = props.option;
  const limit = seriesStyles.length;
  if (
    !Array.isArray(series) ||
    series.length <= limit ||
    !series.every((item) => item.type === 'line')
  ) {
    return <ChartCanvas {...props} />;
  }

  const charts = [];

  for (let start = 0; start < series.length; start += limit) {
    const option = { ...props.option, series: series.slice(start, start + limit) };
    charts.push(<ChartCanvas {...props} key={start} option={option} />);
  }

  return <>{charts}</>;
}

// —— 图表公共样式与键盘读数 / Shared theme and keyboard navigation ——

const axis = {
  axisLabel: { color: colors.muted, fontSize: typography.caption.fontSize },
  axisLine: { lineStyle: { color: colors.controlBorder } },
  splitLine: { lineStyle: { color: colors.line } },
};

const chartTheme = {
  color: seriesStyles.map((style) => style.color),
  backgroundColor: colors.card,
  textStyle: { fontFamily: fonts.ui, color: colors.ink },
  categoryAxis: axis,
  valueAxis: axis,
  logAxis: axis,
  legend: { textStyle: { color: colors.secondary } },
  tooltip: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    textStyle: { color: colors.ink },
  },
  dataZoom: { fillerColor: colors.ink + '14', borderColor: colors.line },
};

function ChartCanvas({ option, className, onClick }: Props) {
  const { t } = useTranslation('common');
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const cursor = useRef(-1);
  const series = Array.isArray(option.series) ? option.series : [option.series];
  const firstSeries = series.findIndex((item) => item?.data?.length);
  const count = series[firstSeries]?.data?.length ?? 0;
  const elRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const onClickRef = useRef(onClick);
  onClickRef.current = onClick; // keep latest handler without re-init

  useEffect(() => {
    if (!elRef.current) {
      return;
    }
    const chart = echarts.init(elRef.current, chartTheme);
    chartRef.current = chart;
    chart.on('click', (p) => onClickRef.current?.(p as echarts.ECElementEvent));
    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(elRef.current);
    return () => {
      ro.disconnect();
      chart.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    cursor.current = -1;
    chartRef.current?.setOption(reducedMotion ? { ...option, animation: false } : option, true);
  }, [option, reducedMotion]);

  function hideTooltip() {
    cursor.current = -1;
    chartRef.current?.dispatchAction({ type: 'hideTip' });
  }

  return (
    <div
      ref={elRef}
      className={className}
      tabIndex={count ? 0 : undefined}
      role="group"
      aria-label={t('chartKeyboard')}
      onBlur={hideTooltip}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          hideTooltip();
          return;
        }

        if (!count || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) {
          return;
        }

        event.preventDefault();
        const next = cursor.current + (event.key === 'ArrowRight' ? 1 : -1);
        cursor.current = Math.max(0, Math.min(count - 1, next));
        chartRef.current?.dispatchAction({
          type: 'showTip',
          seriesIndex: firstSeries,
          dataIndex: cursor.current,
        });
      }}
    />
  );
}

/**
 * 按图表实例保留上次渲染的序列样式，避免新增同色序列时改变已有曲线。
 *
 * Retain styles per chart so inserting a colliding key does not recolor existing series.
 */
export function useSeriesStyles(keys: string[]) {
  const previous = useRef<ReturnType<typeof seriesByKey>>(undefined);
  const styles = seriesByKey(keys, previous.current);

  useEffect(() => {
    previous.current = styles;
  }, [styles]);

  return styles;
}
