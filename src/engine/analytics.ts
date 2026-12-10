/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  CurvePoint,
  FeatureDataType,
  FeatureProfile,
  TransformationOperation
} from '../types/data';
import { calculateKurtosis, calculateSkewness, getPercentile } from './profiling';
import { generateRecommendationsForFeature } from './recommendations';

export interface CorrelationEntry {
  x: string;
  y: string;
  value: number;
}

export interface CorrelationMatrixResult {
  columns: string[];
  matrix: number[][];
  pairs: CorrelationEntry[];
}

/**
 * Computes real Pearson correlation matrix across numerical columns
 */
export function computeCorrelationMatrix(
  rows: Record<string, any>[],
  numericColumns: string[]
): CorrelationMatrixResult {
  const cols = numericColumns.slice(0, 12);
  const nCols = cols.length;
  const matrix: number[][] = Array.from({ length: nCols }, () => Array(nCols).fill(0));
  const pairs: CorrelationEntry[] = [];

  if (rows.length === 0 || nCols === 0) {
    return { columns: cols, matrix, pairs };
  }

  for (let i = 0; i < nCols; i++) {
    matrix[i][i] = 1;
    for (let j = i + 1; j < nCols; j++) {
      const xs: number[] = [];
      const ys: number[] = [];

      for (const row of rows) {
        const vx = row[cols[i]];
        const vy = row[cols[j]];
        if (typeof vx === 'number' && !isNaN(vx) && typeof vy === 'number' && !isNaN(vy)) {
          xs.push(vx);
          ys.push(vy);
        }
      }

      let r = 0;
      if (xs.length > 1) {
        const meanX = xs.reduce((a, b) => a + b, 0) / xs.length;
        const meanY = ys.reduce((a, b) => a + b, 0) / ys.length;
        let num = 0;
        let denX = 0;
        let denY = 0;
        for (let k = 0; k < xs.length; k++) {
          const dx = xs[k] - meanX;
          const dy = ys[k] - meanY;
          num += dx * dy;
          denX += dx * dx;
          denY += dy * dy;
        }
        const den = Math.sqrt(denX * denY);
        r = den > 0 ? Number((num / den).toFixed(3)) : 0;
      }

      matrix[i][j] = r;
      matrix[j][i] = r;
    }
  }

  for (let i = 0; i < nCols; i++) {
    for (let j = 0; j < nCols; j++) {
      pairs.push({ x: cols[i], y: cols[j], value: matrix[i][j] });
    }
  }

  return { columns: cols, matrix, pairs };
}

export interface ScatterPointDatum {
  x: number;
  y: number;
  group: string;
  rowIndex: number;
}

export interface BivariateScatterResult {
  xColumn: string;
  yColumn: string;
  points: ScatterPointDatum[];
  pearsonR: number;
  slope: number;
  intercept: number;
  trendline: { x: number; y: number }[];
}

/**
 * Computes real bivariate scatter plot points, Pearson r, and OLS linear trendline
 */
export function computeBivariateScatter(
  rows: Record<string, any>[],
  xColumn: string,
  yColumn: string,
  groupColumn?: string,
  maxPoints: number = 300
): BivariateScatterResult {
  const points: ScatterPointDatum[] = [];
  if (!xColumn || !yColumn || rows.length === 0) {
    return { xColumn, yColumn, points, pearsonR: 0, slope: 0, intercept: 0, trendline: [] };
  }

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const vx = Number(r[xColumn]);
    const vy = Number(r[yColumn]);
    if (
      r[xColumn] !== null &&
      r[xColumn] !== undefined &&
      r[xColumn] !== '' &&
      r[yColumn] !== null &&
      r[yColumn] !== undefined &&
      r[yColumn] !== '' &&
      Number.isFinite(vx) &&
      Number.isFinite(vy)
    ) {
      const grp = groupColumn && r[groupColumn] !== null && r[groupColumn] !== undefined
        ? String(r[groupColumn])
        : 'Observation';
      points.push({ x: vx, y: vy, group: grp, rowIndex: i + 1 });
    }
  }

  if (points.length === 0) {
    return { xColumn, yColumn, points, pearsonR: 0, slope: 0, intercept: 0, trendline: [] };
  }

  const n = points.length;
  const meanX = points.reduce((s, p) => s + p.x, 0) / n;
  const meanY = points.reduce((s, p) => s + p.y, 0) / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  let minX = Infinity;
  let maxX = -Infinity;

  for (const p of points) {
    const dx = p.x - meanX;
    const dy = p.y - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
  }

  const pearsonR = denX > 0 && denY > 0 ? Number((num / Math.sqrt(denX * denY)).toFixed(3)) : 0;
  const slope = denX > 0 ? num / denX : 0;
  const intercept = meanY - slope * meanX;
  const trendline =
    minX < maxX
      ? [
          { x: minX, y: Number((slope * minX + intercept).toFixed(4)) },
          { x: maxX, y: Number((slope * maxX + intercept).toFixed(4)) }
        ]
      : [];

  // Deterministic stride sampling if dataset exceeds maxPoints
  const sampled =
    points.length > maxPoints
      ? points.filter((_, idx) => idx % Math.ceil(points.length / maxPoints) === 0)
      : points;

  return {
    xColumn,
    yColumn,
    points: sampled,
    pearsonR,
    slope: Number(slope.toFixed(4)),
    intercept: Number(intercept.toFixed(4)),
    trendline
  };
}

/**
 * Extracts real IQR outlier numeric values from raw rows for accurate BoxPlot plotting
 */
export function extractNumericOutliers(
  rows: Record<string, any>[],
  column: string,
  q1: number,
  q3: number,
  maxMarkers: number = 40
): number[] {
  const iqr = q3 - q1;
  const low = q1 - 1.5 * iqr;
  const high = q3 + 1.5 * iqr;
  const vals: number[] = [];
  for (const r of rows) {
    const v = Number(r[column]);
    if (r[column] !== null && r[column] !== undefined && r[column] !== '' && Number.isFinite(v)) {
      if (v < low || v > high) vals.push(v);
    }
  }
  vals.sort((a, b) => a - b);
  if (vals.length <= maxMarkers) return vals;
  const step = Math.ceil(vals.length / maxMarkers);
  return vals.filter((_, idx) => idx % step === 0);
}

export interface BeforeAfterFeatureSummary {
  feature: string;
  beforeMissing: number;
  afterMissing: number;
  beforeMean: number | null;
  afterMean: number | null;
  beforeMedian: number | null;
  afterMedian: number | null;
  beforeStd: number | null;
  afterStd: number | null;
  beforeSkewness: number | null;
  afterSkewness: number | null;
  beforeMin: number | null;
  afterMin: number | null;
  beforeMax: number | null;
  afterMax: number | null;
  status: 'transformed' | 'encoded_expanded' | 'dropped' | 'unchanged';
  createdColumns: string[];
}

function summarizeNumericArray(values: number[]) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mean = sorted.reduce((a, b) => a + b, 0) / sorted.length;
  const variance =
    sorted.length > 1
      ? sorted.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / (sorted.length - 1)
      : 0;
  const std = Math.sqrt(variance);
  const median = getPercentile(sorted, 50);
  const skewness = calculateSkewness(sorted, mean, std);
  return {
    mean: Number(mean.toFixed(3)),
    median: Number(median.toFixed(3)),
    std: Number(std.toFixed(3)),
    skewness: Number(skewness.toFixed(3)),
    min: Number(sorted[0].toFixed(3)),
    max: Number(sorted[sorted.length - 1].toFixed(3))
  };
}

/**
 * Computes authentic before/after statistics comparing raw vs transformed TRAIN subsets
 */
export function computeBeforeAfterComparison(
  beforeRows: Record<string, any>[],
  afterRows: Record<string, any>[],
  features: Record<string, FeatureProfile>,
  targetColumn: string
): BeforeAfterFeatureSummary[] {
  const afterKeys = Object.keys(afterRows[0] || {});

  return Object.values(features)
    .filter((f) => f.name !== targetColumn)
    .map((feat) => {
      const col = feat.name;
      const rawVals = beforeRows.map((r) => r[col]);
      const beforeMissing = rawVals.filter((v) => v === null || v === undefined || v === '').length;
      const rawNums = rawVals.filter((v) => typeof v === 'number' && !isNaN(v)) as number[];
      const rawSum = summarizeNumericArray(rawNums);

      const existsAfter = afterKeys.includes(col);
      const sanitizedPrefix = col.replace(/[^a-zA-Z0-9]/g, '_');
      const createdCols = afterKeys.filter(
        (k) => k !== col && (k.startsWith(`${col}_`) || k.startsWith(`${sanitizedPrefix}_`))
      );

      if (!existsAfter && createdCols.length === 0) {
        return {
          feature: col,
          beforeMissing,
          afterMissing: 0,
          beforeMean: rawSum?.mean ?? null,
          afterMean: null,
          beforeMedian: rawSum?.median ?? null,
          afterMedian: null,
          beforeStd: rawSum?.std ?? null,
          afterStd: null,
          beforeSkewness: rawSum?.skewness ?? null,
          afterSkewness: null,
          beforeMin: rawSum?.min ?? null,
          afterMin: null,
          beforeMax: rawSum?.max ?? null,
          afterMax: null,
          status: 'dropped',
          createdColumns: []
        };
      }

      if (!existsAfter && createdCols.length > 0) {
        return {
          feature: col,
          beforeMissing,
          afterMissing: 0,
          beforeMean: rawSum?.mean ?? null,
          afterMean: null,
          beforeMedian: rawSum?.median ?? null,
          afterMedian: null,
          beforeStd: rawSum?.std ?? null,
          afterStd: null,
          beforeSkewness: rawSum?.skewness ?? null,
          afterSkewness: null,
          beforeMin: rawSum?.min ?? null,
          afterMin: null,
          beforeMax: rawSum?.max ?? null,
          afterMax: null,
          status: 'encoded_expanded',
          createdColumns: createdCols
        };
      }

      const afterVals = afterRows.map((r) => r[col]);
      const afterMissing = afterVals.filter((v) => v === null || v === undefined || v === '').length;
      const afterNums = afterVals.filter((v) => typeof v === 'number' && !isNaN(v)) as number[];
      const afterSum = summarizeNumericArray(afterNums);

      const changed =
        beforeMissing !== afterMissing ||
        (rawSum?.mean ?? null) !== (afterSum?.mean ?? null) ||
        (rawSum?.std ?? null) !== (afterSum?.std ?? null);

      return {
        feature: col,
        beforeMissing,
        afterMissing,
        beforeMean: rawSum?.mean ?? null,
        afterMean: afterSum?.mean ?? null,
        beforeMedian: rawSum?.median ?? null,
        afterMedian: afterSum?.median ?? null,
        beforeStd: rawSum?.std ?? null,
        afterStd: afterSum?.std ?? null,
        beforeSkewness: rawSum?.skewness ?? null,
        afterSkewness: afterSum?.skewness ?? null,
        beforeMin: rawSum?.min ?? null,
        afterMin: afterSum?.min ?? null,
        beforeMax: rawSum?.max ?? null,
        afterMax: afterSum?.max ?? null,
        status: changed ? 'transformed' : 'unchanged',
        createdColumns: []
      };
    });
}

/**
 * Computes ROC Curve points via real threshold sweep over test labels and probabilities
 */
export function computeROCCurve(
  yTrue: (string | number)[],
  probabilities: number[],
  positiveClass: string
): CurvePoint[] {
  if (yTrue.length === 0 || yTrue.length !== probabilities.length) return [];

  const totalPos = yTrue.filter((y) => String(y) === positiveClass).length;
  const totalNeg = yTrue.length - totalPos;
  if (totalPos === 0 || totalNeg === 0) {
    return [
      { x: 0, y: 0, threshold: 1 },
      { x: 1, y: 1, threshold: 0 }
    ];
  }

  const thresholds = Array.from({ length: 21 }, (_, idx) => Number((1 - idx * 0.05).toFixed(2)));
  const points: CurvePoint[] = [];

  for (const th of thresholds) {
    let tp = 0;
    let fp = 0;
    for (let i = 0; i < yTrue.length; i++) {
      const predictedPos = probabilities[i] >= th;
      const actualPos = String(yTrue[i]) === positiveClass;
      if (predictedPos && actualPos) tp++;
      else if (predictedPos && !actualPos) fp++;
    }
    points.push({
      x: Number((fp / totalNeg).toFixed(3)),
      y: Number((tp / totalPos).toFixed(3)),
      threshold: th
    });
  }

  return points.sort((a, b) => a.x - b.x || a.y - b.y);
}

/**
 * Computes Precision-Recall Curve points via threshold sweep
 */
export function computePRCurve(
  yTrue: (string | number)[],
  probabilities: number[],
  positiveClass: string
): CurvePoint[] {
  if (yTrue.length === 0 || yTrue.length !== probabilities.length) return [];

  const totalPos = yTrue.filter((y) => String(y) === positiveClass).length;
  if (totalPos === 0) return [];

  const thresholds = Array.from({ length: 21 }, (_, idx) => Number((1 - idx * 0.05).toFixed(2)));
  const points: CurvePoint[] = [];

  for (const th of thresholds) {
    let tp = 0;
    let fp = 0;
    for (let i = 0; i < yTrue.length; i++) {
      const predictedPos = probabilities[i] >= th;
      const actualPos = String(yTrue[i]) === positiveClass;
      if (predictedPos && actualPos) tp++;
      else if (predictedPos && !actualPos) fp++;
    }
    const recall = tp / totalPos;
    const precision = tp + fp > 0 ? tp / (tp + fp) : 1;
    points.push({
      x: Number(recall.toFixed(3)),
      y: Number(precision.toFixed(3)),
      threshold: th
    });
  }

  return points.sort((a, b) => a.x - b.x);
}

/**
 * Computes a sampled cell-level missingness overview for Data Quality view
 */
export function computeMissingnessOverview(
  rows: Record<string, any>[],
  headers: string[],
  maxBuckets: number = 20
): { column: string; missingPct: number; missingCount: number; buckets: number[] }[] {
  if (rows.length === 0 || headers.length === 0) return [];
  const bucketSize = Math.max(1, Math.ceil(rows.length / maxBuckets));

  return headers.map((col) => {
    let totalMiss = 0;
    const buckets: number[] = [];
    for (let start = 0; start < rows.length; start += bucketSize) {
      const end = Math.min(rows.length, start + bucketSize);
      let sliceMiss = 0;
      for (let i = start; i < end; i++) {
        const val = rows[i][col];
        if (val === null || val === undefined || val === '') {
          sliceMiss++;
          totalMiss++;
        }
      }
      buckets.push(Number((sliceMiss / (end - start)).toFixed(2)));
    }
    return {
      column: col,
      missingCount: totalMiss,
      missingPct: Number(((totalMiss / rows.length) * 100).toFixed(2)),
      buckets
    };
  });
}

/**
 * Allows manual override of a feature's statistical type while recomputing relevant recommendation rules
 */
export function reprofileFeatureWithUserType(
  existing: FeatureProfile,
  rawValues: any[],
  userType: FeatureDataType
): FeatureProfile {
  const nonNull = rawValues.filter((v) => v !== null && v !== undefined && v !== '');
  let numericStats = existing.numeric_stats;
  let categoricalStats = existing.categorical_stats;

  if (
    (userType === 'numeric_continuous' || userType === 'numeric_discrete') &&
    !numericStats
  ) {
    const nums = nonNull.map((v) => Number(v)).filter((n) => !isNaN(n)).sort((a, b) => a - b);
    if (nums.length > 0) {
      const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
      const variance =
        nums.length > 1
          ? nums.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / (nums.length - 1)
          : 0;
      const std = Math.sqrt(variance);
      const q1 = getPercentile(nums, 25);
      const median = getPercentile(nums, 50);
      const q3 = getPercentile(nums, 75);
      const iqr = q3 - q1;
      const lower = q1 - 1.5 * iqr;
      const upper = q3 + 1.5 * iqr;
      const outliers = nums.filter((v) => v < lower || v > upper);
      numericStats = {
        count: nums.length,
        missing_count: existing.common_stats.missing_count,
        missing_percentage: existing.common_stats.missing_percentage,
        unique_count: new Set(nums).size,
        unique_percentage: existing.common_stats.unique_percentage,
        mean: Number(mean.toFixed(2)),
        median: Number(median.toFixed(2)),
        std: Number(std.toFixed(2)),
        variance: Number(variance.toFixed(2)),
        min: Number(nums[0].toFixed(2)),
        max: Number(nums[nums.length - 1].toFixed(2)),
        q1: Number(q1.toFixed(2)),
        q2: Number(median.toFixed(2)),
        q3: Number(q3.toFixed(2)),
        iqr: Number(iqr.toFixed(2)),
        range: Number((nums[nums.length - 1] - nums[0]).toFixed(2)),
        skewness: Number(calculateSkewness(nums, mean, std).toFixed(3)),
        kurtosis: Number(calculateKurtosis(nums, mean, std).toFixed(3)),
        cv: mean !== 0 ? Number(((std / Math.abs(mean)) * 100).toFixed(2)) : 0,
        zeros_count: nums.filter((v) => v === 0).length,
        negative_count: nums.filter((v) => v < 0).length,
        outliers_iqr_count: outliers.length,
        outliers_zscore_count: std > 0 ? nums.filter((v) => Math.abs((v - mean) / std) > 3).length : 0,
        outlier_percentage: Number(((outliers.length / nums.length) * 100).toFixed(2)),
        is_normal: false,
        histogram: []
      };
    }
  }

  if (
    (userType === 'categorical_nominal' || userType === 'categorical_ordinal' || userType === 'binary') &&
    !categoricalStats
  ) {
    const freq: Record<string, number> = {};
    nonNull.forEach((v) => {
      const k = String(v);
      freq[k] = (freq[k] || 0) + 1;
    });
    const entries = Object.entries(freq).sort((a, b) => b[1] - a[1]);
    const mode = entries[0]?.[0] || '';
    const domCount = entries[0]?.[1] || 0;
    const percentages: Record<string, number> = {};
    entries.forEach(([k, c]) => {
      percentages[k] = Number(((c / (nonNull.length || 1)) * 100).toFixed(2));
    });
    categoricalStats = {
      count: nonNull.length,
      missing_count: existing.common_stats.missing_count,
      missing_percentage: existing.common_stats.missing_percentage,
      unique_count: entries.length,
      unique_percentage: existing.common_stats.unique_percentage,
      cardinality: entries.length,
      mode,
      frequencies: freq,
      percentages,
      dominant_category: mode,
      dominant_percentage: Number(((domCount / (nonNull.length || 1)) * 100).toFixed(1)),
      rare_categories: entries.filter(([, c]) => c < 5).map(([k]) => k),
      entropy: 0,
      imbalance_ratio: 1,
      top_categories: entries.slice(0, 10).map(([label, count]) => ({
        label,
        count,
        percentage: Number(((count / (nonNull.length || 1)) * 100).toFixed(1))
      }))
    };
  }

  const recommendation = generateRecommendationsForFeature(
    existing.name,
    userType,
    existing.issues,
    existing.common_stats,
    numericStats,
    categoricalStats,
    existing.datetime_stats
  );

  return {
    ...existing,
    user_type: userType,
    numeric_stats: numericStats,
    categorical_stats: categoricalStats,
    recommendation,
    user_decision: {
      operation: recommendation.operation,
      parameters: { ...recommendation.parameters },
      status: 'modified',
      decided_at: new Date().toISOString()
    }
  };
}

/**
 * Formats transformation operation IDs into clean human-readable labels
 */
export function formatOperationLabel(op: TransformationOperation): string {
  const labels: Record<TransformationOperation, string> = {
    median_imputation: 'Imputation Médiane',
    mean_imputation: 'Imputation Moyenne',
    mode_imputation: 'Imputation Mode',
    constant_imputation: 'Imputation Constante',
    knn_imputation: 'Imputation KNN (k=5)',
    drop_column: 'Suppression de colonne',
    log1p_transform: 'Transformation Log(1+x)',
    yeo_johnson_transform: 'Yeo-Johnson',
    box_cox_transform: 'Box-Cox',
    standard_scaler: 'StandardScaler (Z-score)',
    minmax_scaler: 'MinMaxScaler [0, 1]',
    robust_scaler: 'RobustScaler (Médiane/IQR)',
    one_hot_encode: 'One-Hot Encoding',
    ordinal_encode: 'Ordinal Encoding',
    frequency_encode: 'Frequency Encoding',
    binary_encode: 'Binary Encoding',
    group_rare_categories: 'Regroupement Modalités Rares',
    extract_temporal_components: 'Extraction Temporelle + Cyclique',
    cyclic_temporal_encode: 'Encodage Cyclique Sin/Cos',
    winsorize_iqr: 'Winsorisation IQR',
    winsorize_percentile: 'Winsorisation 1%–99%',
    keep_as_is: 'Conserver tel quel'
  };
  return labels[op] || op;
}

/**
 * Formula strings shown in Preprocessing Studio / Feature Detail Drawer
 */
export function getOperationFormula(op: TransformationOperation): string {
  const formulas: Partial<Record<TransformationOperation, string>> = {
    median_imputation: 'x_i = median(X_train) if x_i is NaN',
    mean_imputation: 'x_i = mean(X_train) if x_i is NaN',
    mode_imputation: 'x_i = argmax_c count(X_train == c) if x_i is NaN',
    standard_scaler: 'z = (x - μ_train) / σ_train',
    minmax_scaler: 'x_scaled = (x - min_train) / (max_train - min_train)',
    robust_scaler: 'x_scaled = (x - Q2_train) / IQR_train',
    log1p_transform: 'x_new = ln(1 + x), domain x >= 0',
    yeo_johnson_transform: 'ψ(λ, x) = ((x+1)^λ - 1)/λ if x >= 0 else -((-x+1)^(2-λ)-1)/(2-λ)',
    winsorize_iqr: 'clip(x, Q1 - 1.5·IQR, Q3 + 1.5·IQR) fitted on TRAIN',
    winsorize_percentile: 'clip(x, P1_train, P99_train)',
    one_hot_encode: 'v_c = 1 if x == c else 0  ∀ c ∈ Categories(X_train)',
    frequency_encode: 'x_new = count_train(x) / N_train',
    ordinal_encode: 'x_new = rank_index(x) ∈ {0, ..., K-1}',
    binary_encode: 'x_new = 1 if x == pos_class else 0',
    extract_temporal_components: 'year, month, day, dow, hour, sin(2πh/24), cos(2πh/24)',
    drop_column: 'X_out = X \\ {col}',
    keep_as_is: 'f(x) = x'
  };
  return formulas[op] || 'f(x; θ_train)';
}
