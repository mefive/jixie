import { seriesByKey, matrixScale } from '@src/styles/charts';
import { colors } from '@src/styles/tokens';
import type { ResearchChartOutputV1 } from '@jixie/shared';
import { EChart, type ECOption, useSeriesStyles } from '@src/components/echart';

/**
 * 提供结构化研究图表及尺寸，供 ECharts 映射。
 *
 * Supply structured research charts and sizing for ECharts rendering.
 */
interface ResearchCellChartProps {
  chart: ResearchChartOutputV1;
}

export default function ResearchCellChart({ chart }: ResearchCellChartProps) {
  const styles = useSeriesStyles(chart.series.map((series) => series.column));

  return <EChart className="jx-research-cellChart" option={chartOption(chart, styles)} />;
}

// —— Helpers ——

/**
 * 根据研究图表种类生成 ECharts 配置，统一坐标、图例和提示。
 *
 * Build ECharts options by research chart kind with consistent axes, legends and tooltips.
 */
export function chartOption(
  chart: ResearchChartOutputV1,
  styles = seriesByKey(chart.series.map((series) => series.column)),
): ECOption {
  if (chart.kind === 'boxplot') {
    return boxplotOption(chart);
  }
  if (chart.kind === 'heatmap') {
    return heatmapOption(chart);
  }

  const scatter = chart.kind === 'scatter';
  const bars = chart.kind === 'bar' || chart.kind === 'histogram' || chart.kind === 'stackedBar';

  return {
    animationDuration: 280,
    grid: { left: 58, right: 22, top: chart.title ? 52 : 30, bottom: 52 },
    title: chartTitle(chart),
    tooltip: { trigger: scatter ? 'item' : 'axis' },
    legend:
      chart.series.length > 1
        ? {
            type: 'scroll',
            top: chart.title ? 30 : 8,
            right: 12,
            textStyle: { color: colors.muted, fontSize: 12 },
          }
        : undefined,
    xAxis: {
      type: scatter ? 'value' : 'category',
      ...(scatter ? {} : { data: chart.rows.map((row) => formatDate(row[chart.x])) }),
      axisLabel: { color: colors.muted, hideOverlap: true },
      axisLine: { lineStyle: { color: colors.line } },
    },
    yAxis: {
      type: 'value',
      scale: !bars,
      axisLabel: { color: colors.muted },
      splitLine: { lineStyle: { color: colors.line } },
    },
    dataZoom: [{ type: 'inside' }, { type: 'slider', height: 16, bottom: 8 }],
    series: chart.series.map((series) => ({
      name: series.label ?? series.column,
      type: series.type ?? (bars ? 'bar' : scatter ? 'scatter' : 'line'),
      stack: chart.kind === 'stackedBar' ? 'total' : undefined,
      data: scatter
        ? chart.rows.map((row) => [numberValue(row[chart.x]), numberValue(row[series.column])])
        : chart.rows.map((row) => numberValue(row[series.column])),
      showSymbol: scatter,
      symbolSize: scatter ? 7 : 3,
      smooth: false,
      lineStyle: styles.get(series.column),
      areaStyle: chart.kind === 'area' ? { opacity: 0.14 } : undefined,
      barCategoryGap: chart.kind === 'histogram' ? '2%' : undefined,
      markLine:
        chart.kind === 'event_path'
          ? {
              silent: true,
              symbol: 'none',
              lineStyle: { color: colors.controlBorder, type: 'dashed', width: 1 },
              data: [
                ...(eventTimeMarker(chart) ? [{ name: 't=0', xAxis: eventTimeMarker(chart) }] : []),
                { name: '0', yAxis: 0 },
              ],
            }
          : undefined,
      itemStyle: { color: styles.get(series.column)?.color },
    })),
  } as ECOption;
}

/**
 * 将箱线图统计值映射为 ECharts 箱体与异常值系列。
 *
 * Map boxplot statistics into ECharts box and outlier series.
 */
function boxplotOption(chart: ResearchChartOutputV1): ECOption {
  const points = chart.rows.flatMap((row) => {
    const values = ['min', 'q1', 'median', 'q3', 'max'].map((column) => numberValue(row[column]));
    return values.every((value): value is number => value !== null)
      ? [{ category: String(row[chart.x] ?? ''), values }]
      : [];
  });
  return {
    animationDuration: 280,
    grid: { left: 58, right: 22, top: chart.title ? 52 : 30, bottom: 58 },
    title: chartTitle(chart),
    tooltip: { trigger: 'item' },
    xAxis: {
      type: 'category',
      data: points.map((point) => point.category),
      axisLabel: { color: colors.muted, hideOverlap: true },
      axisLine: { lineStyle: { color: colors.line } },
    },
    yAxis: {
      type: 'value',
      scale: true,
      axisLabel: { color: colors.muted },
      splitLine: { lineStyle: { color: colors.line } },
    },
    dataZoom: [{ type: 'inside' }, { type: 'slider', height: 16, bottom: 8 }],
    series: [
      {
        name: chart.series[0]?.label ?? 'distribution',
        type: 'boxplot',
        data: points.map((point) => point.values),
        itemStyle: { color: colors.selected, borderColor: colors.ink },
      },
    ],
  } as ECOption;
}

/**
 * 将研究热图的分类轴和单元值转换为 ECharts 配置。
 *
 * Map research heatmap categories and cell values into ECharts options.
 */
function heatmapOption(chart: ResearchChartOutputV1): ECOption {
  const yColumn = chart.y ?? 'y';
  const xCategories = unique(chart.rows.map((row) => formatDate(row[chart.x])));
  const yCategories = unique(chart.rows.map((row) => String(row[yColumn] ?? '')));
  const column = chart.series[0]?.column ?? 'value';
  const values = chart.rows.map((row) => numberValue(row[column]));
  const correlation = column.toLowerCase() === 'correlation';
  const scale = matrixScale(correlation ? [-1, 1] : values);
  const cells = chart.rows.map((row, index) => {
    const x = xCategories.indexOf(formatDate(row[chart.x]));
    const y = yCategories.indexOf(String(row[yColumn] ?? ''));

    // 未指定业务含义的热图保留可拖动的范围筛选，相关系数使用固定分档。
    // Preserve range filtering for generic matrices and fixed bins for correlations.
    if (!correlation && values[index] != null) {
      return [x, y, values[index]];
    }

    return scale.cell(x, y, values[index]);
  });

  return {
    animationDuration: 280,
    grid: { left: 76, right: 22, top: chart.title ? 52 : 30, bottom: 82 },
    title: chartTitle(chart),
    tooltip: { trigger: 'item' },
    xAxis: {
      type: 'category',
      data: xCategories,
      axisLabel: { color: colors.muted, hideOverlap: true },
      axisLine: { lineStyle: { color: colors.line } },
    },
    yAxis: {
      type: 'category',
      data: yCategories,
      inverse: true,
      axisLabel: { color: colors.muted, hideOverlap: true },
      axisLine: { lineStyle: { color: colors.line } },
    },
    visualMap: {
      ...(correlation ? scale.visualMap : { ...scale.range, calculable: true }),
      orient: 'horizontal',
      left: 'center',
      bottom: 8,
    },
    series: [
      {
        name: chart.series[0]?.label ?? 'value',
        type: 'heatmap',
        data: cells,
        itemStyle: { borderColor: colors.card, borderWidth: 1 },
        emphasis: { itemStyle: { borderColor: colors.ink, borderWidth: 1 } },
      },
    ],
  } as ECOption;
}

function chartTitle(chart: ResearchChartOutputV1) {
  return chart.title
    ? { text: chart.title, left: 12, top: 8, textStyle: { fontSize: 13, color: colors.ink } }
    : undefined;
}

function eventTimeMarker(chart: ResearchChartOutputV1): string | undefined {
  const row = chart.rows.find((candidate) => numberValue(candidate[chart.x]) === 0);
  return row ? formatDate(row[chart.x]) : undefined;
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

function numberValue(value: unknown): number | null {
  if (value === null || typeof value === 'boolean' || value === '') {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function formatDate(value: unknown): string {
  const text = String(value ?? '');
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) {
    return text.slice(0, 10);
  }
  if (/^\d{8}$/.test(text)) {
    return `${text.slice(0, 4)}-${text.slice(4, 6)}-${text.slice(6)}`;
  }
  return text;
}
