import type { Locale } from '../../i18n.js';

// Bilingual doc comments for the factor SDK ambient types. The TS signatures never vary by locale — only
// this copy does — so re-registering on a language switch keeps type-checking identical.
const FACTOR_DOCS: Record<string, Record<Locale, string>> = {
  pe: { zh: '市盈率', en: 'P/E' },
  peTtm: { zh: '市盈率 TTM', en: 'P/E (TTM)' },
  pb: { zh: '市净率', en: 'P/B' },
  ps: { zh: '市销率', en: 'P/S' },
  psTtm: { zh: '市销率 TTM', en: 'P/S (TTM)' },
  dvRatio: { zh: '股息率 %', en: 'Dividend yield %' },
  dvTtm: { zh: '股息率 TTM %', en: 'Dividend yield (TTM) %' },
  totalMv: { zh: '总市值(万元)', en: 'Total market cap (10k yuan)' },
  circMv: { zh: '流通市值(万元)', en: 'Float market cap (10k yuan)' },
  turnoverRate: { zh: '换手率 %', en: 'Turnover rate %' },
  roe: {
    zh: '净资产收益率（%），取截至当日已公告的最新报告，未披露时返回 null。',
    en: 'Return on equity % (latest report with annDate ≤ today, point-in-time; null if none published)',
  },
  roa: {
    zh: '总资产收益率（%），取截至当日已公告的最新报告，未披露时返回 null。',
    en: 'Return on assets % (latest report with annDate ≤ today, point-in-time; null if none published)',
  },
  grossprofitMargin: {
    zh: '当时可得的毛利率（%），未披露时返回 null。',
    en: 'Gross profit margin % (as-of, point-in-time; null if none published)',
  },
  debtToAssets: {
    zh: '当时可得的资产负债率（%），未披露时返回 null。',
    en: 'Debt-to-assets ratio % (as-of, point-in-time; null if none published)',
  },
  historyClose: {
    zh: '截至当日的 n 个后复权收盘价，按日期升序排列。历史不足时返回 []。须在 defineFactor 中声明 window ≥ n。',
    en: 'Adjusted (hfq) close window, [oldest … today] of n values; returns [] if history is insufficient. Declare window ≥ n in defineFactor.',
  },
  historyDate: {
    zh: '窗口内的交易日（YYYYMMDD），与收盘价一一对应，可用于检查交易日期是否连续。',
    en: 'Trade dates (YYYYMMDD) for the window, aligned position-by-position with the closes — usable for suspension-gap checks.',
  },
  historyAmount: {
    zh: '历史成交额（千元），与收盘价一一对应。数据缺失时返回 null。',
    en: 'Daily turnover amount history (thousand yuan), aligned with closes; null when unavailable.',
  },
  historyRoe: {
    zh: '历史净资产收益率（%）。每天取截至当日已公告的最新报告值，首份报告公告前返回 null。',
    en: 'Point-in-time ROE (%) history: each day carries the latest report announced on/before it (a step series jumping on announcement days); null before the first report.',
  },
  historyGrossProfitMargin: {
    zh: '历史毛利率（%）。每天取截至当日已公告的最新报告值，首份报告公告前返回 null。',
    en: 'Point-in-time gross profit margin (%) history: each day carries the latest report announced on/before it; null before the first report.',
  },
  historyMarketClose: {
    zh: '中证全指（000985.CSI）的历史收盘价，按日期与个股数据对齐。当日缺失时返回 null，不沿用此前的数值。',
    en: 'CSI All Share (000985.CSI) close history aligned with the stock-history dates; null when the benchmark has no exact-date close, never forward-filled.',
  },
  name: { zh: '因子显示名称', en: 'Factor name (for display)' },
  window: {
    zh: '所需历史交易日数，含当日。声明后才能在 compute 中使用 ctx.history。',
    en: 'Required history length (trading days, including today). Declaring it enables ctx.history inside compute.',
  },
  compute: {
    zh: '逐只计算因子值。返回数值，或返回 null 排除该股票。保留原始得分方向，再根据 IC 的正负判断相关方向。',
    en: "Compute the factor value per stock: return a number, or null to drop the stock. Direction is revealed by the IC sign in analysis — don't pre-negate.",
  },
  defineFactor: {
    zh: '使用 export default defineFactor({ name, window?, compute(bar, ctx) { … } }) 定义因子。',
    en: 'Define a factor. Usage: export default defineFactor({ name, window?, compute(bar, ctx) { … } })',
  },
};

// The factor authoring surface as an ambient .d.ts in the active locale — mirrors the strategy SDK.

/**
 * 从因子参考条目生成当前语言的 Monaco 声明，保持作者签名唯一来源。
 *
 * Render localized Monaco declarations from the canonical factor reference entries.
 */
export function buildFactorSdkDts(locale: Locale): string {
  const doc = (key: string) => FACTOR_DOCS[key][locale];
  return `
interface FactorBar {
  readonly code: string;
  /** ${doc('pe')} */ readonly pe: number | null;
  /** ${doc('peTtm')} */ readonly peTtm: number | null;
  /** ${doc('pb')} */ readonly pb: number | null;
  /** ${doc('ps')} */ readonly ps: number | null;
  /** ${doc('psTtm')} */ readonly psTtm: number | null;
  /** ${doc('dvRatio')} */ readonly dvRatio: number | null;
  /** ${doc('dvTtm')} */ readonly dvTtm: number | null;
  /** ${doc('totalMv')} */ readonly totalMv: number | null;
  /** ${doc('circMv')} */ readonly circMv: number | null;
  /** ${doc('turnoverRate')} */ readonly turnoverRate: number | null;
  /** ${doc('roe')} */ readonly roe: number | null;
  /** ${doc('roa')} */ readonly roa: number | null;
  /** ${doc('grossprofitMargin')} */ readonly grossprofitMargin: number | null;
  /** ${doc('debtToAssets')} */ readonly debtToAssets: number | null;
}
interface FactorCtx {
  /** ${doc('historyClose')} */
  history(n: number): number[];
  /** ${doc('historyDate')} */
  history(n: number, field: 'date'): string[];
  /** ${doc('historyAmount')} */
  history(n: number, field: 'amount'): (number | null)[];
  /** Free-float turnover-rate (%) history; null means unavailable that day. */
  history(n: number, field: 'turnoverRateF'): (number | null)[];
  /** ${doc('historyRoe')} */
  history(n: number, field: 'roe'): (number | null)[];
  /** ${doc('historyGrossProfitMargin')} */
  history(n: number, field: 'grossprofitMargin'): (number | null)[];
  /** ${doc('historyMarketClose')} */
  history(n: number, field: 'marketClose'): (number | null)[];
}
interface CustomFactor {
  /** ${doc('name')} */
  name: string;
  /** ${doc('window')} */
  window?: number;
  /** Minimum fraction of market trading days required inside the declared window (0.1–1). */
  minCoverage?: number;
  /** ${doc('compute')} */
  compute: (bar: FactorBar, ctx: FactorCtx) => number | null;
}
/** ${doc('defineFactor')} */
declare function defineFactor(factor: CustomFactor): CustomFactor;

type FactorV2Field =
  | 'etf.adjustedClose'



;
type FactorV2AssetClass = 'equity' | 'fixed_income' | 'commodity';
interface TimeSeriesFactorCtxV2 {
  /** Current point-in-time value for a declared field. */
  value(field: FactorV2Field): number | null;
  /** Value N observations before the current decision date. */
  lag(field: FactorV2Field, periods: number): number | null;
}
interface AssetFactorV2 {
  version: 2;
  name: string;
  analysisKind: 'time_series' | 'panel';
  outputScope: 'asset';
  frequency: 'daily';
  inputs: FactorV2Field[];
  targetAssetClasses: FactorV2AssetClass[];
  /** Required trading-day history, including the current observation. */
  window: number;
  compute: (ctx: TimeSeriesFactorCtxV2) => number | null;
}
/** Define an asset-scope time-series or cross-asset panel factor with explicit point-in-time inputs. */
declare function defineFactorV2(factor: AssetFactorV2): AssetFactorV2;
`;
}

/**
 * 从 Monaco 共用作者签名生成 API 类型，避免实现契约漂移。
 *
 * Generate API types from the exact same authoring signatures used by Monaco.
 */
export function renderFactorSdkContract(): string {
  const declarations = buildFactorSdkDts('en').replace(
    /^declare function (defineFactor(?:V2)?)\((.*)\): (.*);$/gm,
    (_match, name: string, parameters: string, result: string) =>
      `type ${name[0].toUpperCase()}${name.slice(1)} = (${parameters}) => ${result};`,
  );
  return (
    '// Generated by scripts/sandbox/setup.ts from reference.ts. Do not edit by hand.\n' +
    declarations.replace(/^(interface|type) /gm, 'export $1 ')
  );
}
