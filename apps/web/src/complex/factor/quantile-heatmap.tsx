import { heatCell, returnScale } from '@src/styles/charts';
import { useTranslation } from 'react-i18next';
import type { QuantileHorizon, FactorWeight } from '@jixie/shared';
import './quantile-heatmap.css';

/**
 * 渲染分位组与前瞻窗口热图，行列和色值对应冻结报告的收益口径。
 *
 * Quantile × forward-period heatmap —— rows = forward period, cols = quantile D1..D10, cell = daily
 * average forward return (in ‱, basis-of-ten-thousand), red up / green down. Read off which forward
 * period gives the strongest monotonic quantile spread (low on the left → high on the right) and whether
 * the signal decays. After daily normalization the forward periods are directly comparable.
 */
export function QuantileHeatmap({
  rows,
  weight,
}: {
  rows: QuantileHorizon[];
  weight: FactorWeight;
}) {
  const { t } = useTranslation('factor');
  if (!rows?.length) {
    return null;
  }
  const n = rows[0][weight].length;
  return (
    <div className="jx-qh-scroll">
      <table className="jx-qh-table">
        <thead>
          <tr>
            <th className="jx-qh-corner">{t('qhCorner')}</th>
            {Array.from({ length: n }, (_, i) => (
              <th key={i}>D{i + 1}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.horizonDays}>
              <td className="jx-qh-h">{t('days', { days: row.horizonDays })}</td>
              {row[weight].map((v, i) => (
                <td key={i} style={heatCell(v, 0.001, returnScale)}>
                  {v == null ? '—' : (v * 10000).toFixed(0)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
