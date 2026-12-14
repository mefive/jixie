import assert from 'node:assert/strict';
import test from 'node:test';
import {
  compareTableValues,
  columnDecimals,
  formatSignedNumber,
  formatTableNumber,
} from './table-values';

test('column precision distinguishes small observations from zero', () => {
  const decimals = columnDecimals([0, 1.2, -0.000012]);
  assert.equal(formatTableNumber(0, decimals), '0.000000');
  assert.equal(formatTableNumber(-0.000012, decimals), '-0.000012');
  assert.equal(formatTableNumber(1.2, decimals), '1.200000');
  assert.equal(columnDecimals([2, 5, 12]), 0);
  assert.equal(columnDecimals([0.6521, 0.5]), 4);
  assert.equal(formatTableNumber(1e-10, columnDecimals([1e-10])), '1.0000e-10');
});

test('return labels distinguish signs, zero and small values', () => {
  assert.equal(formatSignedNumber(0, 2), '0.00');
  assert.equal(formatSignedNumber(0.4, 1), '+0.4');
  assert.equal(formatSignedNumber(-0.4, 1), '-0.4');
  assert.equal(formatSignedNumber(0.001, 2), '+1.0000e-3');
});

test('sort by original values and keep missing values last in both directions', () => {
  const values = [null, 10, -0.000001, 2, 0];
  assert.deepEqual([...values].sort(compareTableValues), [-0.000001, 0, 2, 10, null]);
  assert.deepEqual(
    [...values].sort((left, right) => -compareTableValues(left, right, 'descend')),
    [10, 2, 0, -0.000001, null],
  );
  assert.ok(compareTableValues('D2', 'D10') < 0);
});
