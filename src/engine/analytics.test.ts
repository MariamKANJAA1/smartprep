/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCorrelationMatrix,
  computeBeforeAfterComparison,
  computeROCCurve,
  computePRCurve,
  computeMissingnessOverview,
  reprofileFeatureWithUserType,
  computeBivariateScatter,
  extractNumericOutliers
} from './analytics';
import { profileFeature } from './profiling';

test('Analytics: Correlation matrix computes accurate positive, negative and diagonal Pearson values', () => {
  const rows = [
    { a: 1, b: 2, c: 10 },
    { a: 2, b: 4, c: 8 },
    { a: 3, b: 6, c: 6 },
    { a: 4, b: 8, c: 4 }
  ];
  const res = computeCorrelationMatrix(rows, ['a', 'b', 'c']);
  assert.deepEqual(res.columns, ['a', 'b', 'c']);
  assert.equal(res.matrix[0][0], 1);
  assert.equal(res.matrix[0][1], 1);
  assert.equal(res.matrix[0][2], -1);
});

test('Analytics: Before/After comparison captures imputation and dropped columns accurately', () => {
  const raw = [
    { amount: 100, id_col: 'A1', target: 0 },
    { amount: null, id_col: 'A2', target: 1 },
    { amount: 200, id_col: 'A3', target: 0 }
  ];
  const after = [
    { amount: 100, target: 0 },
    { amount: 150, target: 1 },
    { amount: 200, target: 0 }
  ];
  const features = {
    amount: profileFeature('amount', raw.map((r) => r.amount), raw.length),
    id_col: profileFeature('id_col', raw.map((r) => r.id_col), raw.length),
    target: profileFeature('target', raw.map((r) => r.target), raw.length)
  };
  const summary = computeBeforeAfterComparison(raw, after, features, 'target');
  const amountRow = summary.find((s) => s.feature === 'amount');
  const idRow = summary.find((s) => s.feature === 'id_col');

  assert.equal(amountRow?.beforeMissing, 1);
  assert.equal(amountRow?.afterMissing, 0);
  assert.equal(amountRow?.status, 'transformed');
  assert.equal(idRow?.status, 'dropped');
});

test('Analytics: ROC and PR curves produce bounded monotone/valid coordinate sweeps', () => {
  const yTrue = [0, 0, 1, 1];
  const probs = [0.1, 0.3, 0.7, 0.9];
  const roc = computeROCCurve(yTrue, probs, '1');
  const pr = computePRCurve(yTrue, probs, '1');

  assert.ok(roc.length > 5);
  assert.ok(roc.every((p) => p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1));
  assert.ok(pr.length > 5);
  assert.ok(pr.every((p) => p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1));
});

test('Analytics: Missingness overview & manual feature type override recompute stats', () => {
  const rows = [
    { code: 1, note: null },
    { code: 2, note: 'ok' },
    { code: 3, note: null },
    { code: 4, note: 'ok' }
  ];
  const miss = computeMissingnessOverview(rows, ['code', 'note'], 4);
  const noteMiss = miss.find((m) => m.column === 'note');
  assert.equal(noteMiss?.missingCount, 2);
  assert.equal(noteMiss?.missingPct, 50);

  const prof = profileFeature('code', [1, 2, 3, 4], 4);
  const updated = reprofileFeatureWithUserType(prof, [1, 2, 3, 4], 'categorical_nominal');
  assert.equal(updated.user_type, 'categorical_nominal');
  assert.ok(updated.categorical_stats !== undefined);
});

test('Analytics: Bivariate scatter computes exact Pearson r, OLS trendline, and outlier extraction', () => {
  const rows = [
    { x: 1, y: 3, grp: 'A' },
    { x: 2, y: 5, grp: 'A' },
    { x: 3, y: 7, grp: 'B' },
    { x: 4, y: 9, grp: 'B' },
    { x: 100, y: 201, grp: 'B' }
  ];
  const scatter = computeBivariateScatter(rows.slice(0, 4), 'x', 'y', 'grp');
  assert.equal(scatter.points.length, 4);
  assert.equal(scatter.pearsonR, 1);
  assert.equal(scatter.slope, 2);
  assert.equal(scatter.intercept, 1);
  assert.equal(scatter.trendline.length, 2);

  const outliers = extractNumericOutliers(rows, 'x', 1.5, 3.5);
  assert.deepEqual(outliers, [100]);
});

