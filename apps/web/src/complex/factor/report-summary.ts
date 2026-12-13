import type { FactorReport, FactorWeight } from '@jixie/shared';

type ReportInputs = Pick<
  FactorReport,
  | 'periods'
  | 'buckets'
  | 'bucketsMktcap'
  | 'longShort'
  | 'longShortNet'
  | 'longShortMktcap'
  | 'longShortNetMktcap'
> & {
  methodology?: Pick<FactorReport['methodology'], 'periodsAnalyzed' | 'periodsConsidered'>;
};

/**
 * 指标和曲线采用同一加权方式。旧报告缺少总期数或费后结果时不推算。
 *
 * Keep metrics and series on the same weighting. Never infer unavailable coverage or net returns.
 */
export function factorSummary(report: ReportInputs, weight: FactorWeight) {
  const weighted = weight === 'mktcap' && !!report.bucketsMktcap && !!report.longShortMktcap;
  const analyzed = report.methodology?.periodsAnalyzed ?? report.periods;
  const considered = report.methodology?.periodsConsidered;
  const knownCoverage = considered > 0 && considered >= analyzed;

  return {
    weighted,
    analyzed,
    considered: knownCoverage ? considered : null,
    skipped: knownCoverage ? considered - analyzed : null,
    buckets: weighted ? report.bucketsMktcap : report.buckets,
    gross: weighted ? report.longShortMktcap : report.longShort,
    net: weighted ? report.longShortNetMktcap : report.longShortNet,
  };
}
