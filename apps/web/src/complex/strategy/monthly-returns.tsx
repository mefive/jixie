import { formatSignedNumber } from '@src/components/table-values';
import { heatCell, returnScale } from '@src/styles/charts';
import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import './monthly-returns.css';

/**
 * 展示年度与月份收益热图，并按复利汇总全年收益；上涨红色、下跌绿色。
 *
 * Monthly return table — year × month heatmap (A-share red up / green down), with a compounded full-year column.
 */
export function MonthlyReturns({ monthly }: { monthly: { month: string; ret: number }[] }) {
  const { t } = useTranslation('strategy');
  if (!monthly?.length) {
    return null;
  }

  const byYear = new Map<string, Map<number, number>>(); // year → month(1-12) → return
  for (const { month, ret } of monthly) {
    const year = month.slice(0, 4);
    const m = Number(month.slice(4, 6));
    if (!byYear.has(year)) {
      byYear.set(year, new Map());
    }
    byYear.get(year)!.set(m, ret);
  }
  const years = [...byYear.keys()].sort();
  const yearTotal = (year: string) => {
    let acc = 1;
    for (const r of byYear.get(year)!.values()) {
      acc *= 1 + r;
    }
    return acc - 1;
  };

  return (
    <div className="jx-mret">
      <div className="jx-mret-title">{t('monthlyTitle')}</div>
      <div className="jx-mret-scroll">
        <table className="jx-mret-table">
          <thead>
            <tr>
              <th className="jx-mret-corner" />
              {MONTHS.map((m) => (
                <th key={m}>{t('monthLabel', { month: m })}</th>
              ))}
              <th className="jx-mret-totalHead">{t('yearTotal')}</th>
            </tr>
          </thead>
          <tbody>
            {years.map((year) => (
              <tr key={year}>
                <td className="jx-mret-year">{year}</td>
                {MONTHS.map((m) => {
                  const r = byYear.get(year)!.get(m);
                  return (
                    <td key={m} style={heatCell(r, 0.05, returnScale)}>
                      {r == null ? '—' : fmt(r)}
                    </td>
                  );
                })}
                <td
                  className={classNames('jx-mret-total')}
                  style={heatCell(yearTotal(year), 0.05, returnScale)}
                >
                  {fmt(yearTotal(year))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {years.some((year) => byYear.get(year).size < 12) && (
        <span className="jx-mret-note">{t('monthlyMissing')}</span>
      )}
    </div>
  );
}

// —— helpers ——

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

function fmt(r: number): string {
  return formatSignedNumber(r * 100, 2);
}
