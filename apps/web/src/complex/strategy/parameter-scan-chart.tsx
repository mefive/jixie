import { seriesStyles, matrixScale, returnScale } from '@src/styles/charts';
import { tradingDate } from './nav-labels';
import { colors } from '@src/styles/tokens';
import type { StrategyScanReport } from '@jixie/shared';
import { useTranslation } from 'react-i18next';
import { EChart, type ECOption, useSeriesStyles } from '@src/components/echart';
import { formatScanValue, metricValue, type ScanMetric } from './parameter-scan';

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
  const label = (value: number) => formatScanValue(metric, value);
  let option: ECOption;
  let cellWidth = 68;
  let legend: { color: string; label: string }[] = [];

  if (sizing) {
    option = {
      tooltip: { trigger: 'axis' },
      legend: { type: 'scroll', top: 0 },
      grid: { left: 8, right: 20, top: 54, bottom: 48, containLabel: true },
      xAxis: {
        type: 'category',
        data: cells[0]?.nav?.map((point) => tradingDate(point.date)) ?? [],
      },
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
      grid: { left: 8, right: 20, top: 54, bottom: 48, containLabel: true },
      xAxis: {
        type: 'category',
        nameLocation: 'middle',
        nameGap: 30,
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
      tooltip: {
        trigger: 'axis',
        valueFormatter: (value) => (value == null ? '—' : label(Number(value))),
      },
      grid: { left: 8, right: 20, top: 24, bottom: 46, containLabel: true },
      xAxis: {
        type: 'category',
        data: first.values.map(String),
        name: first.key,
        nameLocation: 'middle',
        nameGap: 30,
      },
      yAxis: { type: 'value', scale: true, axisLabel: { formatter: label } },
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
    cellWidth = Math.max(68, ...values.map((value) => label(value).length * 8 + 12));
    const returns = metric === 'annReturn' || metric === 'excessReturn';
    const scale = matrixScale(values, returns ? returnScale : undefined);
    // 独立排版图例，避免窄屏下遮住最后一列。
    // Keep the legend outside the plot so it never obscures the last column.
    if (scale.visualMap.show) {
      legend = scale.visualMap.pieces.map((piece) => ({
        color: piece.color,
        label: label(Number(piece.label)),
      }));
    }
    const data = cells.map((cell, index) => {
      const x = second.values.indexOf(cell.params[second.key]);
      const y = first.values.indexOf(cell.params[first.key]);

      return scale.cell(x, y, values[index], formatScanValue(metric, values[index]));
    });

    option = {
      tooltip: {
        formatter: (params: any) => {
          const [x, y, value] = params.value;
          return `${first.key}=${first.values[y]}<br/>${second.key}=${second.values[x]}<br/>${formatScanValue(metric, value)}`;
        },
      },
      grid: { left: 12, right: 12, top: 36, bottom: 48, containLabel: true },
      visualMap: { ...scale.visualMap, show: false },
      xAxis: {
        type: 'category',
        data: second.values.map(String),
        name: second.key,
        nameLocation: 'middle',
        nameGap: 32,
      },
      yAxis: {
        type: 'category',
        data: first.values.map(String),
        name: first.key,
        nameLocation: 'end',
        nameTextStyle: { align: 'left' },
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

  return (
    <>
      {second ? (
        <div className="jx-parameterScan-scroll">
          <div
            className="jx-parameterScan-matrix"
            style={{
              minWidth: second.values.length * cellWidth + 64,
              height: Math.max(280, first.values.length * 42 + 112),
            }}
          >
            <EChart option={option} className="jx-parameterScan-chart jx-parameterScan-heatmap" />
          </div>
        </div>
      ) : (
        <EChart option={option} className="jx-parameterScan-chart" />
      )}
      {legend.length > 0 && (
        <div className="jx-parameterScan-legend">
          {legend.map(({ color, label }) => (
            <span key={color}>
              <i style={{ backgroundColor: color }} />
              {label}
            </span>
          ))}
        </div>
      )}
    </>
  );
}

function formatCapital(value: number, language?: string): string {
  return new Intl.NumberFormat(language?.startsWith('en') ? 'en-US' : 'zh-CN', {
    style: 'currency',
    currency: 'CNY',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
}
