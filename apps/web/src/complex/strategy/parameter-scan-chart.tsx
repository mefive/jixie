import { seriesStyles, matrixScale, returnScale } from '@src/styles/charts';
import { colors } from '@src/styles/tokens';
import type { StrategyScanReport } from '@jixie/shared';
import { useTranslation } from 'react-i18next';
import { EChart, type ECOption, useSeriesStyles } from '@src/components/echart';
import { metricValue, type ScanMetric } from './parameter-scan';

/**
 * 按扫描维度构造参数或容量图，保留结果指标与缺失点。
 *
 * Plot parameter or capacity scans by dimension with explicit metrics and missing points.
 */
export default function ParameterScanChart({
  report,
  metric,
}: {
  report: StrategyScanReport;
  metric: ScanMetric;
}) {
  const { t, i18n } = useTranslation('strategy');
  const [first, second] = report.spec.dimensions;
  const cells = report.payload?.cells ?? [];
  const sample = report.spec.splitDate ? 'outOfSample' : 'full';
  const sizing = report.spec.view === 'sizing';
  const styles = useSeriesStyles(sizing ? cells.map((cell) => String(cell.params[first.key])) : []);
  let option: ECOption;

  if (sizing) {
    option = {
      tooltip: { trigger: 'axis' },
      legend: { type: 'scroll', top: 0 },
      grid: { left: 58, right: 24, top: 42, bottom: 42 },
      xAxis: { type: 'category', data: cells[0]?.nav?.map((point) => point.date) ?? [] },
      yAxis: { type: 'value', scale: true },
      series: cells.map((cell) => ({
        name: String(cell.params[first.key]),
        lineStyle: styles.get(String(cell.params[first.key])),
        itemStyle: { color: styles.get(String(cell.params[first.key]))?.color },
        type: 'line' as const,
        showSymbol: false,
        data: cell.nav?.map((point) => point.value) ?? [],
      })),
    };
  } else if (report.spec.view === 'capacity') {
    const ordered = [...cells].sort(
      (firstCell, secondCell) =>
        Number(firstCell.params[first.key]) - Number(secondCell.params[first.key]),
    );
    option = {
      tooltip: { trigger: 'axis' },
      legend: { top: 0 },
      grid: { left: 58, right: 24, top: 42, bottom: 42 },
      xAxis: {
        type: 'category',
        data: ordered.map((cell) =>
          formatCapital(Number(cell.params[first.key]), i18n.resolvedLanguage),
        ),
        name: t('scanCapital'),
      },
      yAxis: {
        type: 'value',
        scale: true,
        name: '%',
        axisLabel: { formatter: '{value}%' },
      },
      series: [
        {
          name: t('metricAnnReturn'),
          type: 'line',
          symbolSize: 7,
          data: ordered.map((cell) =>
            cell.full?.annReturn == null ? null : Number((cell.full.annReturn * 100).toFixed(4)),
          ),
          lineStyle: seriesStyles[0],
          itemStyle: { color: colors.ink },
        },
        {
          name: t('scanMetricSlippageDrag'),
          type: 'line',
          symbolSize: 7,
          data: ordered.map((cell) =>
            cell.full?.annSlippageDrag == null
              ? null
              : Number((cell.full.annSlippageDrag * 100).toFixed(4)),
          ),
          lineStyle: seriesStyles[1],
          itemStyle: { color: seriesStyles[1].color },
        },
      ],
    };
  } else if (!second) {
    option = {
      tooltip: { trigger: 'axis' },
      grid: { left: 58, right: 24, top: 24, bottom: 42 },
      xAxis: { type: 'category', data: first.values.map(String), name: first.key },
      yAxis: { type: 'value', scale: true },
      series: [
        {
          type: 'line',
          smooth: false,
          symbolSize: 7,
          data: first.values.map((value) => {
            const cell = cells.find((candidate) => candidate.params[first.key] === value);
            return metricValue(metric, cell?.[sample]);
          }),
          lineStyle: seriesStyles[0],
          itemStyle: { color: colors.ink },
        },
      ],
    };
  } else {
    const values = cells.map((cell) => metricValue(metric, cell[sample]) ?? null);
    const returns = metric === 'annReturn' || metric === 'excessReturn';
    const scale = matrixScale(values, returns ? returnScale : undefined);
    const data = cells.map((cell, index) => {
      const x = second.values.indexOf(cell.params[second.key]);
      const y = first.values.indexOf(cell.params[first.key]);

      return scale.cell(x, y, values[index], formatValue(metric, values[index]));
    });

    option = {
      tooltip: {
        formatter: (params: any) => {
          const [x, y, value] = params.value;
          return `${first.key}=${first.values[y]}<br/>${second.key}=${second.values[x]}<br/>${formatValue(metric, value)}`;
        },
      },
      grid: { left: 70, right: 56, top: 20, bottom: 48 },
      xAxis: { type: 'category', data: second.values.map(String), name: second.key },
      yAxis: { type: 'category', data: first.values.map(String), name: first.key },
      visualMap: {
        ...scale.visualMap,
        orient: 'vertical',
        right: 0,
        top: 'middle',
      },
      series: [
        {
          type: 'heatmap',
          data,
          itemStyle: { borderColor: colors.card, borderWidth: 1 },
        },
      ],
    };
  }

  return <EChart option={option} className="jx-parameterScan-chart" />;
}

/**
 * 按扫描参数值类型格式化图表标签。
 *
 * Format scan parameter labels according to their value type.
 */
function formatValue(metric: ScanMetric, numeric: number | null): string {
  if (!Number.isFinite(numeric)) {
    return '—';
  }
  if (
    metric === 'annReturn' ||
    metric === 'maxDrawdown' ||
    metric === 'excessReturn' ||
    metric === 'annVolatility' ||
    metric === 'annSlippageDrag'
  ) {
    return `${(numeric * 100).toFixed(2)}%`;
  }
  if (metric === 'turnover') {
    return `${numeric.toFixed(1)}×`;
  }
  if (metric === 'totalSlippage') {
    return `¥${Math.round(numeric).toLocaleString()}`;
  }
  if (metric === 'maxUnderwaterDays') {
    return `${Math.round(numeric)}`;
  }
  return numeric.toFixed(2);
}

function formatCapital(value: number, language?: string): string {
  return new Intl.NumberFormat(language?.startsWith('en') ? 'en-US' : 'zh-CN', {
    style: 'currency',
    currency: 'CNY',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
}
