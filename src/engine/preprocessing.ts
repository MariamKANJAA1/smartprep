/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { FeatureProfile, TransformationOperation } from '../types/data';

export interface FittedTransformerParameters {
  mean?: number;
  median?: number;
  std?: number;
  min?: number;
  max?: number;
  q1?: number;
  q3?: number;
  iqr?: number;
  lower_bound?: number;
  upper_bound?: number;
  mode?: string | number;
  categories?: string[];
  frequencies?: Record<string, number>;
  ordinal_map?: Record<string, number>;
  lambda?: number;
}

export interface TransformationAuditRecord {
  feature_name: string;
  operation: TransformationOperation;
  rule_id: string;
  recommended_action: string;
  user_action: string;
  applied_action: string;
  parameters: Record<string, any>;
  train_learned_parameters: FittedTransformerParameters;
  created_features: string[];
  removed_features: string[];
  before_stats: { missing_count: number; mean?: number; min?: number; max?: number };
  after_stats: { missing_count: number; mean?: number; min?: number; max?: number };
  status: 'applied' | 'failed' | 'ignored';
  error?: string;
  timestamp: string;
}

export interface PreprocessingPipelineResult {
  transformed_train: Record<string, any>[];
  transformed_test: Record<string, any>[];
  final_feature_names: string[];
  target_column: string;
  audit_trail: TransformationAuditRecord[];
  learned_pipeline: Record<string, { operation: TransformationOperation; params: FittedTransformerParameters }>;
  validation: {
    is_valid: boolean;
    errors: { column: string; issue: string; count: number; cause: string; fix: string }[];
  };
}

/**
 * Fits transformer parameters strictly on TRAIN data to prevent Data Leakage (Section 19 & H.3)
 */
export function fitFeatureTransformer(
  featureName: string,
  operation: TransformationOperation,
  trainValues: any[],
  profile: FeatureProfile
): FittedTransformerParameters {
  const nonNull = trainValues.filter((v) => v !== null && v !== undefined && v !== '');
  const params: FittedTransformerParameters = {};

  if (operation === 'median_imputation') {
    const numbers = nonNull.filter((v) => typeof v === 'number').sort((a, b) => a - b);
    if (numbers.length > 0) {
      const mid = Math.floor(numbers.length / 2);
      params.median = numbers.length % 2 === 0 ? (numbers[mid - 1] + numbers[mid]) / 2 : numbers[mid];
    } else {
      params.median = 0;
    }
  } else if (operation === 'mean_imputation') {
    const numbers = nonNull.filter((v) => typeof v === 'number');
    const sum = numbers.reduce((a, b) => a + b, 0);
    params.mean = numbers.length > 0 ? sum / numbers.length : 0;
  } else if (operation === 'mode_imputation') {
    const freq: Record<string, number> = {};
    nonNull.forEach((v) => {
      const k = String(v);
      freq[k] = (freq[k] || 0) + 1;
    });
    const sorted = Object.entries(freq).sort((a, b) => b[1] - a[1]);
    params.mode = sorted.length > 0 ? sorted[0][0] : 'UNKNOWN';
  } else if (operation === 'winsorize_iqr') {
    const numbers = nonNull.filter((v) => typeof v === 'number').sort((a, b) => a - b);
    if (numbers.length >= 4) {
      const q1Index = Math.floor(0.25 * (numbers.length - 1));
      const q3Index = Math.floor(0.75 * (numbers.length - 1));
      const q1 = numbers[q1Index];
      const q3 = numbers[q3Index];
      const iqr = q3 - q1;
      params.lower_bound = q1 - 1.5 * iqr;
      params.upper_bound = q3 + 1.5 * iqr;
    }
  } else if (operation === 'winsorize_percentile') {
    const numbers = nonNull.filter((v) => typeof v === 'number').sort((a, b) => a - b);
    if (numbers.length >= 10) {
      const p1Index = Math.floor(0.01 * (numbers.length - 1));
      const p99Index = Math.floor(0.99 * (numbers.length - 1));
      params.lower_bound = numbers[p1Index];
      params.upper_bound = numbers[p99Index];
    }
  } else if (operation === 'standard_scaler') {
    const numbers = nonNull.filter((v) => typeof v === 'number');
    const sum = numbers.reduce((a, b) => a + b, 0);
    const mean = numbers.length > 0 ? sum / numbers.length : 0;
    const variance =
      numbers.length > 1
        ? numbers.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / (numbers.length - 1)
        : 1;
    params.mean = mean;
    params.std = Math.sqrt(variance) || 1;
  } else if (operation === 'minmax_scaler') {
    const numbers = nonNull.filter((v) => typeof v === 'number');
    params.min = numbers.length > 0 ? Math.min(...numbers) : 0;
    params.max = numbers.length > 0 ? Math.max(...numbers) : 1;
  } else if (operation === 'robust_scaler') {
    const numbers = nonNull.filter((v) => typeof v === 'number').sort((a, b) => a - b);
    if (numbers.length > 0) {
      const mid = Math.floor(numbers.length / 2);
      params.median = numbers.length % 2 === 0 ? (numbers[mid - 1] + numbers[mid]) / 2 : numbers[mid];
      const q1Index = Math.floor(0.25 * (numbers.length - 1));
      const q3Index = Math.floor(0.75 * (numbers.length - 1));
      const iqr = numbers[q3Index] - numbers[q1Index];
      params.iqr = iqr > 0 ? iqr : 1;
    }
  } else if (operation === 'one_hot_encode') {
    const catSet = new Set<string>();
    nonNull.forEach((v) => catSet.add(String(v)));
    params.categories = Array.from(catSet).sort();
  } else if (operation === 'frequency_encode') {
    const freq: Record<string, number> = {};
    nonNull.forEach((v) => {
      const k = String(v);
      freq[k] = (freq[k] || 0) + 1;
    });
    const total = nonNull.length;
    const ratioMap: Record<string, number> = {};
    Object.entries(freq).forEach(([k, cnt]) => {
      ratioMap[k] = cnt / total;
    });
    params.frequencies = ratioMap;
  } else if (operation === 'ordinal_encode' || operation === 'binary_encode') {
    const uniqueVals = Array.from(new Set(nonNull.map((v) => String(v)))).sort();
    const map: Record<string, number> = {};
    uniqueVals.forEach((val, idx) => {
      map[val] = idx;
    });
    params.ordinal_map = map;
  }

  return params;
}

/**
 * Applies fitted transformer to an array of rows without altering train-learned params
 */
export function applyTransform(
  rows: Record<string, any>[],
  featureName: string,
  operation: TransformationOperation,
  params: FittedTransformerParameters,
  options: Record<string, any> = {}
): { updatedRows: Record<string, any>[]; createdColumns: string[]; removedColumns: string[] } {
  const updatedRows = rows.map((r) => ({ ...r }));
  const createdColumns: string[] = [];
  const removedColumns: string[] = [];

  if (operation === 'drop_column') {
    updatedRows.forEach((r) => delete r[featureName]);
    removedColumns.push(featureName);
    return { updatedRows, createdColumns, removedColumns };
  }

  if (operation === 'median_imputation') {
    const fill = params.median ?? 0;
    updatedRows.forEach((r) => {
      if (r[featureName] === null || r[featureName] === undefined || isNaN(r[featureName])) {
        r[featureName] = fill;
      }
    });
  } else if (operation === 'mean_imputation') {
    const fill = params.mean ?? 0;
    updatedRows.forEach((r) => {
      if (r[featureName] === null || r[featureName] === undefined || isNaN(r[featureName])) {
        r[featureName] = fill;
      }
    });
  } else if (operation === 'mode_imputation') {
    const fill = params.mode ?? 'UNKNOWN';
    updatedRows.forEach((r) => {
      if (r[featureName] === null || r[featureName] === undefined || r[featureName] === '') {
        r[featureName] = fill;
      }
    });
  } else if (operation === 'constant_imputation') {
    const fill = options.fill_value || 'UNKNOWN';
    updatedRows.forEach((r) => {
      if (r[featureName] === null || r[featureName] === undefined || r[featureName] === '') {
        r[featureName] = fill;
      }
    });
  } else if (operation === 'winsorize_iqr' || operation === 'winsorize_percentile') {
    const lower = params.lower_bound ?? -Infinity;
    const upper = params.upper_bound ?? Infinity;
    updatedRows.forEach((r) => {
      const val = Number(r[featureName]);
      if (!isNaN(val)) {
        if (val < lower) r[featureName] = lower;
        else if (val > upper) r[featureName] = upper;
      }
    });
  } else if (operation === 'log1p_transform') {
    updatedRows.forEach((r) => {
      const val = Number(r[featureName]);
      if (!isNaN(val)) {
        r[featureName] = val >= 0 ? Math.log(1 + val) : val;
      }
    });
  } else if (operation === 'yeo_johnson_transform') {
    // Yeo-Johnson with lambda approximation = 0.5
    const lam = params.lambda ?? 0.5;
    updatedRows.forEach((r) => {
      const y = Number(r[featureName]);
      if (!isNaN(y)) {
        if (y >= 0) {
          r[featureName] = lam !== 0 ? (Math.pow(y + 1, lam) - 1) / lam : Math.log(y + 1);
        } else {
          r[featureName] = lam !== 2 ? -(Math.pow(-y + 1, 2 - lam) - 1) / (2 - lam) : -Math.log(-y + 1);
        }
      }
    });
  } else if (operation === 'standard_scaler') {
    const mean = params.mean ?? 0;
    const std = params.std || 1;
    updatedRows.forEach((r) => {
      const val = Number(r[featureName]);
      if (!isNaN(val)) {
        r[featureName] = Number(((val - mean) / std).toFixed(4));
      }
    });
  } else if (operation === 'minmax_scaler') {
    const min = params.min ?? 0;
    const max = params.max ?? 1;
    const range = max - min || 1;
    updatedRows.forEach((r) => {
      const val = Number(r[featureName]);
      if (!isNaN(val)) {
        r[featureName] = Number(((val - min) / range).toFixed(4));
      }
    });
  } else if (operation === 'robust_scaler') {
    const median = params.median ?? 0;
    const iqr = params.iqr || 1;
    updatedRows.forEach((r) => {
      const val = Number(r[featureName]);
      if (!isNaN(val)) {
        r[featureName] = Number(((val - median) / iqr).toFixed(4));
      }
    });
  } else if (operation === 'one_hot_encode') {
    const cats = params.categories || [];
    const sanitizedPrefix = featureName.replace(/[^a-zA-Z0-9]/g, '_');
    cats.forEach((cat) => {
      const colName = `${sanitizedPrefix}_${cat.replace(/[^a-zA-Z0-9]/g, '_')}`;
      createdColumns.push(colName);
      updatedRows.forEach((r) => {
        r[colName] = String(r[featureName]) === cat ? 1 : 0;
      });
    });
    // Remove original categorical column
    updatedRows.forEach((r) => delete r[featureName]);
    removedColumns.push(featureName);
  } else if (operation === 'frequency_encode') {
    const freqs = params.frequencies || {};
    updatedRows.forEach((r) => {
      const k = String(r[featureName]);
      r[featureName] = freqs[k] !== undefined ? Number(freqs[k].toFixed(4)) : 0;
    });
  } else if (operation === 'ordinal_encode' || operation === 'binary_encode') {
    const map = params.ordinal_map || {};
    updatedRows.forEach((r) => {
      const k = String(r[featureName]);
      r[featureName] = map[k] !== undefined ? map[k] : 0;
    });
  } else if (operation === 'extract_temporal_components') {
    const prefix = featureName;
    const yearCol = `${prefix}_annee`;
    const monthCol = `${prefix}_mois`;
    const dayCol = `${prefix}_jour`;
    const dowCol = `${prefix}_jour_semaine`;
    const hourCol = `${prefix}_heure`;
    const weekendCol = `${prefix}_est_weekend`;
    const sinCol = `${prefix}_heure_sin`;
    const cosCol = `${prefix}_heure_cos`;

    createdColumns.push(yearCol, monthCol, dayCol, dowCol, hourCol, weekendCol, sinCol, cosCol);

    updatedRows.forEach((r) => {
      const raw = r[featureName];
      const d = raw ? new Date(raw) : new Date(0);
      const isDateValid = !isNaN(d.getTime());

      const year = isDateValid ? d.getFullYear() : 2024;
      const month = isDateValid ? d.getMonth() + 1 : 1;
      const day = isDateValid ? d.getDate() : 1;
      const dow = isDateValid ? d.getDay() : 0;
      const hour = isDateValid ? d.getHours() : 12;
      const isWeekend = dow === 0 || dow === 6 ? 1 : 0;

      r[yearCol] = year;
      r[monthCol] = month;
      r[dayCol] = day;
      r[dowCol] = dow;
      r[hourCol] = hour;
      r[weekendCol] = isWeekend;

      // Cyclic transformation of hour (0-23 -> sin, cos)
      const rad = (hour / 24) * 2 * Math.PI;
      r[sinCol] = Number(Math.sin(rad).toFixed(4));
      r[cosCol] = Number(Math.cos(rad).toFixed(4));

      delete r[featureName];
    });

    removedColumns.push(featureName);
  }

  return { updatedRows, createdColumns, removedColumns };
}

/**
 * Validates transformed dataset before feeding to ML algorithms (Section G)
 */
export function validateFinalDataset(
  rows: Record<string, any>[],
  targetColumn: string
): { is_valid: boolean; errors: { column: string; issue: string; count: number; cause: string; fix: string }[] } {
  const errors: { column: string; issue: string; count: number; cause: string; fix: string }[] = [];
  if (rows.length === 0) {
    return {
      is_valid: false,
      errors: [{ column: 'ALL', issue: 'Dataset vide', count: 0, cause: 'Aucune ligne', fix: 'Vérifier ingestion' }]
    };
  }

  const columns = Object.keys(rows[0]).filter((c) => c !== targetColumn);

  for (const col of columns) {
    let nanCount = 0;
    let nonNumericCount = 0;
    let infCount = 0;

    for (const r of rows) {
      const val = r[col];
      if (val === null || val === undefined || (typeof val === 'number' && isNaN(val))) {
        nanCount++;
      } else if (val === Infinity || val === -Infinity) {
        infCount++;
      } else if (typeof val !== 'number') {
        nonNumericCount++;
      }
    }

    if (nanCount > 0) {
      errors.push({
        column: col,
        issue: 'Valeurs manquantes (NaN)',
        count: nanCount,
        cause: "Une imputation n'a pas été appliquée ou a échoué sur cette colonne.",
        fix: 'Appliquer une imputation par médiane ou mode dans l\'étape Recommandations.'
      });
    }

    if (infCount > 0) {
      errors.push({
        column: col,
        issue: 'Valeurs infinies (±Inf)',
        count: infCount,
        cause: 'Division par zéro ou logarithme de zéro sans offset.',
        fix: 'Utiliser Log1p plutôt que Log naturel, ou appliquer un RobustScaler.'
      });
    }

    if (nonNumericCount > 0) {
      errors.push({
        column: col,
        issue: 'Données non numériques (Texte brut)',
        count: nonNumericCount,
        cause: "La colonne qualitative n'a pas été encodée.",
        fix: 'Sélectionner One-Hot Encoding ou Frequency Encoding pour cette variable.'
      });
    }
  }

  return {
    is_valid: errors.length === 0,
    errors
  };
}
