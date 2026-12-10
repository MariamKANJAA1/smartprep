/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ConfusionMatrixData } from '../types/data';

/**
 * Computes confusion matrix and detailed evaluation metrics on unseen test set (Section 17)
 */
export function calculateConfusionMatrix(
  yTrue: (string | number)[],
  yPred: (string | number)[],
  providedClasses?: string[]
): ConfusionMatrixData {
  if (yTrue.length !== yPred.length) {
    throw new Error('Les tailles de yTrue et yPred doivent être identiques.');
  }

  // Determine unique classes with stable ordering
  const classSet = new Set<string>();
  if (providedClasses && providedClasses.length > 0) {
    providedClasses.forEach((c) => classSet.add(String(c)));
  }
  yTrue.forEach((y) => classSet.add(String(y)));
  yPred.forEach((y) => classSet.add(String(y)));

  const classes = Array.from(classSet).sort();
  const numClasses = classes.length;
  const isBinary = numClasses === 2;

  // Initialize N x N matrix [actual_i][predicted_j]
  const matrix: number[][] = Array.from({ length: numClasses }, () =>
    Array(numClasses).fill(0)
  );

  const classIndices: Record<string, number> = {};
  classes.forEach((c, idx) => {
    classIndices[c] = idx;
  });

  const totalSamples = yTrue.length;

  for (let k = 0; k < totalSamples; k++) {
    const actualStr = String(yTrue[k]);
    const predStr = String(yPred[k]);
    const i = classIndices[actualStr];
    const j = classIndices[predStr];
    if (i !== undefined && j !== undefined) {
      matrix[i][j]++;
    }
  }

  // Normalized matrix in % by actual row support
  const normalizedMatrix: number[][] = Array.from({ length: numClasses }, () =>
    Array(numClasses).fill(0)
  );

  for (let i = 0; i < numClasses; i++) {
    const rowSum = matrix[i].reduce((a, b) => a + b, 0);
    for (let j = 0; j < numClasses; j++) {
      normalizedMatrix[i][j] =
        rowSum > 0 ? Number(((matrix[i][j] / rowSum) * 100).toFixed(1)) : 0;
    }
  }

  const classMetrics: Record<string, { precision: number; recall: number; f1: number; support: number }> = {};

  for (let i = 0; i < numClasses; i++) {
    const cls = classes[i];
    const tp = matrix[i][i];
    const support = matrix[i].reduce((a, b) => a + b, 0);

    let colSum = 0;
    for (let r = 0; r < numClasses; r++) {
      colSum += matrix[r][i];
    }

    const precision = colSum > 0 ? tp / colSum : 0;
    const recall = support > 0 ? tp / support : 0;
    const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

    classMetrics[cls] = {
      precision: Number(precision.toFixed(4)),
      recall: Number(recall.toFixed(4)),
      f1: Number(f1.toFixed(4)),
      support
    };
  }

  // Binary metrics calculation (assuming classes[0] is negative, classes[1] is positive e.g. 0 / 1)
  if (isBinary) {
    const tn = matrix[0][0];
    const fp = matrix[0][1];
    const fn = matrix[1][0];
    const tp = matrix[1][1];

    const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
    const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
    const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
    // F2-Score: (1 + 2^2) * (P * R) / (2^2 * P + R) = 5 * P * R / (4 * P + R)
    const f2 = 4 * precision + recall > 0 ? (5 * precision * recall) / (4 * precision + recall) : 0;

    return {
      is_binary: true,
      classes,
      matrix,
      normalized_matrix: normalizedMatrix,
      total_samples: totalSamples,
      tp,
      fp,
      tn,
      fn,
      precision: Number(precision.toFixed(4)),
      recall: Number(recall.toFixed(4)),
      f1: Number(f1.toFixed(4)),
      f2: Number(f2.toFixed(4)),
      class_metrics: classMetrics
    };
  }

  return {
    is_binary: false,
    classes,
    matrix,
    normalized_matrix: normalizedMatrix,
    total_samples: totalSamples,
    class_metrics: classMetrics
  };
}
