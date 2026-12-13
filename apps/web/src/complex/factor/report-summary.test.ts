import assert from 'node:assert/strict';
import test from 'node:test';
import { factorSummary } from './report-summary';

const gross = { annReturn: 0.1, maxDrawdown: -0.05, sharpe: 1, navEnd: 1.1 };
const net = { ...gross, annReturn: 0, navEnd: 1 };
const buckets = [{ bucket: 0, ...gross }];
const report = { periods: 21, longShort: gross, buckets };

test('legacy reports do not invent coverage, skipped periods or net results', () => {
  const summary = factorSummary(report, 'equal');

  assert.equal(summary.analyzed, 21);
  assert.equal(summary.considered, null);
  assert.equal(summary.skipped, null);
  assert.equal(summary.net, undefined);
});

test('report coverage is based on the frozen audit, including empty and inconsistent totals', () => {
  const summarize = (periodsConsidered: number) =>
    factorSummary(
      {
        ...report,
        methodology: { periodsConsidered, periodsAnalyzed: 21 },
      },
      'equal',
    );

  assert.equal(summarize(36).skipped, 15);
  assert.equal(summarize(21).skipped, 0);
  assert.equal(summarize(0).considered, null);
  assert.equal(summarize(20).considered, null);
});

test('keep zero net returns and do not mix equal-weighted and cap-weighted returns', () => {
  const weightedGross = { ...gross, annReturn: -0.04 };
  const weightedBuckets = [{ bucket: 0, ...weightedGross }];
  const weightedReport = {
    ...report,
    longShortNet: net,
    longShortMktcap: weightedGross,
    bucketsMktcap: weightedBuckets,
  };

  const equal = factorSummary(weightedReport, 'equal');
  const weighted = factorSummary(weightedReport, 'mktcap');

  assert.equal(equal.net.annReturn, 0);
  assert.equal(weighted.net, undefined);
  assert.equal(weighted.gross, weightedGross);
  assert.equal(weighted.buckets, weightedBuckets);
  assert.equal(factorSummary(report, 'mktcap').weighted, false);
});
