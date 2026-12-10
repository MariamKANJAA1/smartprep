/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { sniffDelimiter, normalizeValue, parseCSV } from './dataParser';
import { calculateSkewness, getPercentile, calculateQualityScore, detectFeatureType } from './profiling';
import { generateRecommendationsForFeature } from './recommendations';
import { stratifiedTrainTestSplit, applySmoteOnTrain } from './smote';
import { calculateConfusionMatrix } from './confusionMatrix';
import { sanitizeCellForSpreadsheetExport, validateUploadFile } from './security';
import { generateBankFraudDataset } from './datasets';

test('DataParser: Delimiter Sniffing correctly detects comma, semicolon, tab', () => {
  const csvComma = 'id,name,amount\n1,Alice,100\n2,Bob,200';
  const csvSemi = 'id;name;amount\n1;Alice;100\n2;Bob;200';
  const csvTab = 'id\tname\tamount\n1\tAlice\t100\n2\tBob\t200';

  assert.equal(sniffDelimiter(csvComma), ',');
  assert.equal(sniffDelimiter(csvSemi), ';');
  assert.equal(sniffDelimiter(csvTab), '\t');
});

test('DataParser: Normalizes missing tokens and European comma decimal notation', () => {
  assert.equal(normalizeValue(''), null);
  assert.equal(normalizeValue('NA'), null);
  assert.equal(normalizeValue('?'), null);
  assert.equal(normalizeValue('None'), null);
  // European comma decimal "1250,50" -> 1250.5
  assert.equal(normalizeValue('1250,50'), 1250.5);
  // Standard number
  assert.equal(normalizeValue('42.8'), 42.8);
});

test('Profiling: Skewness and Percentiles calculated accurately', () => {
  const sorted = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
  const q1 = getPercentile(sorted, 25);
  const median = getPercentile(sorted, 50);
  const q3 = getPercentile(sorted, 75);

  assert.equal(median, 55);
  assert.ok(q1 >= 25 && q1 <= 35);
  assert.ok(q3 >= 70 && q3 <= 80);

  // Symmetric distribution should have near 0 skewness
  const mean = 55;
  const std = 28.72;
  const skew = calculateSkewness(sorted, mean, std);
  assert.ok(Math.abs(skew) < 0.1);
});

test('Profiling: Detects Feature Types correctly', () => {
  // Empty
  assert.equal(detectFeatureType('vide', [null, null, null], 3).detectedType, 'empty');
  // Constant
  assert.equal(detectFeatureType('fixe', [5, 5, 5, 5], 4).detectedType, 'constant');
  // Binary
  assert.equal(detectFeatureType('flag', ['oui', 'non', 'oui'], 3).detectedType, 'binary');
  // Continuous Numeric
  const nums = Array.from({ length: 50 }, (_, i) => i * 1.5);
  assert.equal(detectFeatureType('montant', nums, 50).detectedType, 'numeric_continuous');
});

test('Recommendations: Generates Rule-Based Explicable Decisions with IDs', () => {
  // Rule for negative values forbids log1p and triggers Yeo-Johnson
  const recoNeg = generateRecommendationsForFeature(
    'valeur_avec_negatifs',
    'numeric_continuous',
    ['negative_values', 'right_skewed'],
    { count: 100, missing_count: 0, missing_percentage: 0, unique_count: 80, unique_percentage: 80, memory_bytes: 800 },
    {
      count: 100,
      missing_count: 0,
      missing_percentage: 0,
      unique_count: 80,
      unique_percentage: 80,
      mean: 10,
      median: 5,
      std: 20,
      variance: 400,
      min: -50,
      max: 200,
      q1: 0,
      q2: 5,
      q3: 15,
      iqr: 15,
      range: 250,
      skewness: 2.5,
      kurtosis: 4,
      cv: 200,
      zeros_count: 2,
      negative_count: 15,
      outliers_iqr_count: 4,
      outliers_zscore_count: 2,
      outlier_percentage: 4,
      is_normal: false,
      histogram: []
    }
  );

  assert.equal(recoNeg.rule_id, 'RULE_NUM_SKEW_NEGATIVE_YEO_JOHNSON');
  assert.equal(recoNeg.operation, 'yeo_johnson_transform');

  // Rule for empty column
  const recoEmpty = generateRecommendationsForFeature(
    'colonne_vide',
    'empty',
    ['all_empty'],
    { count: 0, missing_count: 10, missing_percentage: 100, unique_count: 0, unique_percentage: 0, memory_bytes: 80 }
  );
  assert.equal(recoEmpty.rule_id, 'RULE_EMPTY_DROP');
  assert.equal(recoEmpty.operation, 'drop_column');
});

test('SMOTE Anti-Leakage: Never alters TEST distribution and generates minority samples on TRAIN only', () => {
  const dataset = generateBankFraudDataset(100);
  const targetCol = 'is_fraud';

  const { trainRows, testRows } = stratifiedTrainTestSplit(dataset, targetCol, 0.9, 42);
  assert.equal(trainRows.length + testRows.length, 100);
  assert.ok(testRows.length >= 8 && testRows.length <= 15, 'Test size should be approximately 10% of dataset');

  const testPosCountBefore = testRows.filter((r) => r[targetCol] === 1).length;

  const { resampledTrain, result } = applySmoteOnTrain(trainRows, testRows, targetCol, {
    enabled: true,
    method: 'smote',
    sampling_strategy: 1.0,
    k_neighbors: 3,
    random_state: 42
  });

  // Verify TEST distribution has NOT changed by even 1 record
  const testPosCountAfter = testRows.filter((r) => r[targetCol] === 1).length;
  assert.equal(testPosCountBefore, testPosCountAfter);
  assert.equal(result.test_distribution_unchanged['1'], testPosCountBefore);

  // Verify TRAIN minority count has been boosted
  const minorityBefore = result.train_before['1'] || 0;
  const minorityAfter = result.train_after['1'] || 0;
  if (minorityBefore > 1) {
    assert.ok(minorityAfter > minorityBefore, 'Train minority count should increase after SMOTE');
    assert.equal(resampledTrain.length, trainRows.length + result.synthetic_samples_created);
  }
});

test('Confusion Matrix: Accurately computes TN, FP, FN, TP, Recall and F2-Score', () => {
  const yTrue = [0, 0, 0, 0, 0, 1, 1, 1, 1, 1];
  const yPred = [0, 0, 0, 0, 1, 0, 1, 1, 1, 1]; // 4 TN, 1 FP, 1 FN, 4 TP

  const cm = calculateConfusionMatrix(yTrue, yPred, ['0', '1']);
  assert.equal(cm.tn, 4);
  assert.equal(cm.fp, 1);
  assert.equal(cm.fn, 1);
  assert.equal(cm.tp, 4);

  // Precision: 4 / (4 + 1) = 0.8
  assert.equal(cm.precision, 0.8);
  // Recall: 4 / (4 + 1) = 0.8
  assert.equal(cm.recall, 0.8);
  // F1: 0.8
  assert.equal(cm.f1, 0.8);
  // F2: (5 * 0.8 * 0.8) / (4 * 0.8 + 0.8) = 3.2 / 4 = 0.8
  assert.equal(cm.f2, 0.8);
});

test('Cybersecurity: Disarms CSV Formula Injection (DDE) and validates files', () => {
  // Cells starting with dangerous formula characters
  assert.equal(sanitizeCellForSpreadsheetExport('=cmd|"/C calc"!A0'), '\'=cmd|"/C calc"!A0');
  assert.equal(sanitizeCellForSpreadsheetExport('+SUM(A1:B1)'), '\'+SUM(A1:B1)');
  assert.equal(sanitizeCellForSpreadsheetExport('@HYPERLINK("http://evil.com")'), '\'@HYPERLINK("http://evil.com")');
  // Safe numbers should remain unchanged
  assert.equal(sanitizeCellForSpreadsheetExport(125.5), '125.5');
  assert.equal(sanitizeCellForSpreadsheetExport(-45), '-45');

  // File upload validation
  assert.equal(validateUploadFile('data.exe', 1000).valid, false);
  assert.equal(validateUploadFile('report.pdf', 1000).valid, false);
  assert.equal(validateUploadFile('../../../etc/passwd', 1000).valid, false);
  assert.equal(validateUploadFile('dataset.csv', 1000).valid, true);
  assert.equal(validateUploadFile('bank_data.xlsx', 1000).valid, true);
});
