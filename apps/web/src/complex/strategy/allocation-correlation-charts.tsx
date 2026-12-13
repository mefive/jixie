import { seriesStyles, matrixScale } from '@src/styles/charts';
import { colors } from '@src/styles/tokens';
import type { AllocationCorrelationPairSeries, AllocationCorrelationWindow } from '@jixie/shared';
import { EChart, type ECOption } from '@src/components/echart';

/**
 * 提供配置相关性矩阵与窗口选择，供相关性图。
 *
 * Supply allocation correlations and window selection to correlation charts.
 */
interface Props {
  data: AllocationCorrelationWindow;
  pair: AllocationCorrelationPairSeries;
  labels: Record<string, string>;
}

/**
 * 绘制资产或资产类别相关性及窗口对比，供配置分散化检查。
 *
 * Plot asset and class correlations across windows for diversification inspection.
 */
export default function AllocationCorrelationCharts({ data, pair, labels }: Props) {
  const count = data.assetClasses.length;
  const classLabels = data.assetClasses.map((assetClass) => labels[assetClass] ?? assetClass);
  // 所有相关矩阵共用完整的 [-1, 1] 范围，便于比较不同窗口。
  // Use the full [-1, 1] domain for every correlation window.
  const scale = matrixScale([-1, 1]);
  const heatmapCells = data.latest.flatMap((values, row) =>
    values.map((value, column) => scale.cell(column, count - 1 - row, value, value?.toFixed(2))),
  );

  const heatmap: ECOption = {
    grid: { left: 88, right: 18, top: 82, bottom: 42 },
    tooltip: {
      position: 'top',
      formatter: (params: any) => {
        const column = params.value[0];
        const row = count - 1 - params.value[1];
        const observations = data.latestObservations[row][column];
        const pairName = `${classLabels[row]} × ${classLabels[column]}`;
        const coefficient = data.latest[row][column]?.toFixed(2) ?? '—';

        return `${pairName}<br/>ρ = ${coefficient}<br/>n = ${observations}`;
      },
    },
    xAxis: {
      type: 'category',
      data: classLabels,
      position: 'top',
      axisLabel: { color: colors.muted, fontSize: 12, interval: 0, rotate: 25 },
      axisLine: { show: false },
      axisTick: { show: false },
      splitArea: { show: true },
    },
    yAxis: {
      type: 'category',
      data: [...classLabels].reverse(),
      axisLabel: { color: colors.muted, fontSize: 12, interval: 0 },
      axisLine: { show: false },
      axisTick: { show: false },
      splitArea: { show: true },
    },
    visualMap: {
      ...scale.visualMap,
      orient: 'horizontal',
      left: 'center',
      bottom: 0,
    },
    series: [
      {
        type: 'heatmap',
        data: heatmapCells,
        label: {
          show: true,
          fontSize: 12,
        },
        itemStyle: { borderColor: colors.card, borderWidth: 1 },
      },
    ],
  };
  const pairLabel = `${labels[pair.left] ?? pair.left} × ${labels[pair.right] ?? pair.right}`;
  const rolling: ECOption = {
    grid: { left: 48, right: 20, top: 42, bottom: 38 },
    tooltip: {
      trigger: 'axis',
      formatter: (params: any) => {
        const point = Array.isArray(params) ? params[0] : params;
        const source = pair.points[point.dataIndex];
        return `${formatDate(source.date)}<br/>${pairLabel}: ${source.value == null ? '—' : source.value.toFixed(3)}<br/>n = ${source.observations}`;
      },
    },
    xAxis: {
      type: 'category',
      data: pair.points.map((point) => formatDate(point.date)),
      boundaryGap: false,
      axisLabel: { color: colors.muted, fontSize: 12 },
      axisLine: { lineStyle: { color: colors.line } },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      min: -1,
      max: 1,
      interval: 0.5,
      axisLabel: { color: colors.muted, fontSize: 12 },
      splitLine: { lineStyle: { color: colors.line } },
    },
    series: [
      {
        name: pairLabel,
        type: 'line',
        data: pair.points.map((point) => point.value),
        showSymbol: false,
        connectNulls: false,
        lineStyle: seriesStyles[0],
        itemStyle: { color: colors.ink },
      },
    ],
  };

  return (
    <div className="jx-strategy-correlationCharts">
      <EChart option={heatmap} className="jx-strategy-correlationHeatmap" />
      <EChart option={rolling} className="jx-strategy-correlationRolling" />
    </div>
  );
}

function formatDate(date: string): string {
  return `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`;
}
