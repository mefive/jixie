import assert from 'node:assert/strict';
import test from 'node:test';
import { drawdownPercent, equityAmount, tradingDate } from './nav-labels';

test('nearby equity ticks remain distinct within one ten-thousand-yuan band', () => {
  const labels = [96000, 98000, 100000, 102000, 104000].map(equityAmount);

  assert.equal(new Set(labels).size, labels.length);
  assert.match(labels[0], /96,000$/);
  assert.match(equityAmount(100000.01), /100,000\.01$/);
});

test('sub-percent drawdowns and dates within the same month keep their precision', () => {
  assert.equal(drawdownPercent(-0.25), '-0.25%');
  assert.equal(drawdownPercent(0), '0.00%');
  assert.equal(tradingDate('20250102'), '2025-01-02');
  assert.equal(tradingDate('20250103'), '2025-01-03');
});
