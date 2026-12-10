/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  CommonStatistics,
  DataIssue,
  DatetimeStatistics,
  FeatureDataType,
  FeatureProfile,
  NumericStatistics,
  CategoricalStatistics,
  TargetAnalysis
} from '../types/data';
import { generateRecommendationsForFeature } from './recommendations';

/**
 * Calculates Fisher-Pearson coefficient of skewness
 */
export function calculateSkewness(values: number[], mean: number, std: number): number {
  const n = values.length;
  if (n < 3 || std === 0) return 0;
  let sumCubed = 0;
  for (let i = 0; i < n; i++) {
    sumCubed += Math.pow((values[i] - mean) / std, 3);
  }
  return (n / ((n - 1) * (n - 2))) * sumCubed;
}

/**
 * Calculates sample kurtosis (excess kurtosis relative to normal distribution = 0)
 */
export function calculateKurtosis(values: number[], mean: number, std: number): number {
  const n = values.length;
  if (n < 4 || std === 0) return 0;
  let sum4 = 0;
  for (let i = 0; i < n; i++) {
    sum4 += Math.pow((values[i] - mean) / std, 4);
  }
  const term1 = (n * (n + 1)) / ((n - 1) * (n - 2) * (n - 3));
  const term2 = (3 * Math.pow(n - 1, 2)) / ((n - 2) * (n - 3));
  return term1 * sum4 - term2;
}

/**
 * Computes percentile from a pre-sorted array of numbers
 */
export function getPercentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const index = (p / 100) * (sorted.length - 1);
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  const weight = index - lower;
  return sorted[lower] * (1 - weight) + sorted[upper] * weight;
}

/**
 * Detects the data type of a column with explicit, audit-ready reasoning
 */
export function detectFeatureType(
  name: string,
  values: any[],
  totalRows: number
): { detectedType: FeatureDataType; rule: string } {
  const nonNull = values.filter((v) => v !== null && v !== undefined && v !== '');
  const nonNullCount = nonNull.length;

  if (nonNullCount === 0) {
    return {
      detectedType: 'empty',
      rule: 'RULE_TYPE_EMPTY: 100% des valeurs sont manquantes ou nulles.'
    };
  }

  const uniqueSet = new Set(nonNull);
  const uniqueCount = uniqueSet.size;
  const uniqueRatio = uniqueCount / totalRows;
  const lowerName = name.toLowerCase();

  // Constant check
  if (uniqueCount === 1) {
    return {
      detectedType: 'constant',
      rule: `RULE_TYPE_CONSTANT: Une seule valeur unique observée (${String(nonNull[0])}).`
    };
  }

  // Binary check
  if (uniqueCount === 2) {
    const list = Array.from(uniqueSet).map((v) => String(v).toLowerCase());
    const isStandardBinary =
      (list.includes('0') && list.includes('1')) ||
      (list.includes('true') && list.includes('false')) ||
      (list.includes('oui') && list.includes('non')) ||
      (list.includes('yes') && list.includes('no'));
    return {
      detectedType: 'binary',
      rule: isStandardBinary
        ? `RULE_TYPE_BINARY: Deux modalités distinctes reconnues (${list.join(', ')}).`
        : `RULE_TYPE_BINARY: Deux modalités distinctes (${list.join(', ')}).`
    };
  }

  // Datetime & Time check: explicit temporal check
  const isTemporalName =
    lowerName.includes('date') ||
    lowerName.includes('time') ||
    lowerName.includes('jour') ||
    lowerName.includes('heure') ||
    lowerName.includes('hour') ||
    lowerName.includes('annee') ||
    lowerName.includes('year') ||
    lowerName.includes('timestamp');

  // Check for time format (e.g. "14:30", "14:30:00", "08:15") or numeric hour 0-23
  let timeFormatCount = 0;
  const sampleChecked = Math.min(nonNull.length, 100);
  for (let i = 0; i < sampleChecked; i++) {
    const v = String(nonNull[i]).trim();
    if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(v)) {
      timeFormatCount++;
    }
  }

  let dateParseSuccess = 0;
  for (let i = 0; i < sampleChecked; i++) {
    const v = String(nonNull[i]);
    // Filter out simple small numbers being parsed by Date
    if (/^\d{1,4}$/.test(v)) continue;
    const parsed = Date.parse(v);
    if (!isNaN(parsed) && (v.includes('-') || v.includes('/') || v.includes(':') || v.includes('T'))) {
      dateParseSuccess++;
    }
  }

  if (
    (sampleChecked > 0 && (dateParseSuccess / sampleChecked >= 0.7 || timeFormatCount / sampleChecked >= 0.7)) ||
    (isTemporalName && (dateParseSuccess > 0 || timeFormatCount > 0 || nonNull.every((v) => typeof v === 'number' && v >= 0 && v <= 24)))
  ) {
    return {
      detectedType: 'datetime',
      rule: `RULE_TYPE_DATETIME: Sémantique temporelle reconnue (${isTemporalName ? 'colonne temporelle: ' + name : 'format horodatage/heure détecté'}).`
    };
  }

  // Identifier check (Name contains id/matricule/code or >= 95% unique)
  const isIdName =
    lowerName.includes('id') ||
    lowerName.includes('matricule') ||
    lowerName.includes('code_client') ||
    lowerName.includes('uuid') ||
    lowerName.startsWith('ref');

  if (
    !isTemporalName &&
    uniqueRatio >= 0.95 &&
    (isIdName || nonNull.every((v) => typeof v === 'string' && v.length > 5))
  ) {
    return {
      detectedType: 'identifier',
      rule: `RULE_TYPE_IDENTIFIER: Unicité de ${(uniqueRatio * 100).toFixed(1)}% et format/nom évocateur d'identifiant.`
    };
  }

  // Numeric check
  const numericCount = nonNull.filter((v) => typeof v === 'number').length;
  const isMostlyNumeric = numericCount / nonNullCount >= 0.95;

  if (isMostlyNumeric) {
    const numbers = nonNull.filter((v) => typeof v === 'number') as number[];
    const allIntegers = numbers.every((n) => Number.isInteger(n));

    if (allIntegers && uniqueCount <= 20) {
      return {
        detectedType: 'numeric_discrete',
        rule: `RULE_TYPE_NUMERIC_DISCRETE: Nombres entiers avec cardinalité restreinte (${uniqueCount} valeurs distinctes).`
      };
    }

    return {
      detectedType: 'numeric_continuous',
      rule: `RULE_TYPE_NUMERIC_CONTINUOUS: Valeurs numériques continues (${uniqueCount} valeurs distinctes, étendue ${Math.min(...numbers)} à ${Math.max(...numbers)}).`
    };
  }

  // Ordinal check: known ordered scales
  const ordinalScales = [
    ['faible', 'moyen', 'fort', 'très fort'],
    ['low', 'medium', 'high', 'critical'],
    ['primaire', 'secondaire', 'supérieur', 'doctorat'],
    ['mauvais', 'passable', 'bon', 'excellent']
  ];
  const stringValues = Array.from(uniqueSet).map((v) => String(v).toLowerCase());
  for (const scale of ordinalScales) {
    const matchCount = stringValues.filter((sv) => scale.includes(sv)).length;
    if (matchCount >= 2 && matchCount === stringValues.length) {
      return {
        detectedType: 'categorical_ordinal',
        rule: `RULE_TYPE_CATEGORICAL_ORDINAL: Échelle ordonnée naturelle reconnue (${stringValues.join(' < ')}).`
      };
    }
  }

  // Text vs Nominal check: average string length
  const avgStrLength = nonNull.reduce((acc, curr) => acc + String(curr).length, 0) / nonNullCount;
  if (avgStrLength > 60 && uniqueRatio > 0.5) {
    return {
      detectedType: 'text',
      rule: `RULE_TYPE_TEXT: Texte libre long (longueur moyenne de ${avgStrLength.toFixed(1)} caractères).`
    };
  }

  return {
    detectedType: 'categorical_nominal',
    rule: `RULE_TYPE_CATEGORICAL_NOMINAL: Variable qualitative nominale sans ordre intrinsèque (${uniqueCount} modalités distinctes).`
  };
}

/**
 * Computes deep descriptive statistics for a feature
 */
export function profileFeature(
  name: string,
  rawValues: any[],
  totalRows: number
): FeatureProfile {
  const missingCount = rawValues.filter((v) => v === null || v === undefined || v === '').length;
  const missingPercentage = totalRows > 0 ? (missingCount / totalRows) * 100 : 0;
  const nonNull = rawValues.filter((v) => v !== null && v !== undefined && v !== '');
  const uniqueSet = new Set(nonNull);
  const uniqueCount = uniqueSet.size;
  const uniquePercentage = totalRows > 0 ? (uniqueCount / totalRows) * 100 : 0;

  // Approximate memory bytes
  const memoryBytes = rawValues.reduce((acc, curr) => {
    if (typeof curr === 'number') return acc + 8;
    if (typeof curr === 'string') return acc + curr.length * 2;
    if (typeof curr === 'boolean') return acc + 4;
    return acc + 8;
  }, 0);

  const { detectedType, rule } = detectFeatureType(name, rawValues, totalRows);
  const sampleValues = nonNull.slice(0, 5);

  const commonStats: CommonStatistics = {
    count: nonNull.length,
    missing_count: missingCount,
    missing_percentage: Number(missingPercentage.toFixed(2)),
    unique_count: uniqueCount,
    unique_percentage: Number(uniquePercentage.toFixed(2)),
    memory_bytes: memoryBytes
  };

  const issues: DataIssue[] = [];
  if (missingPercentage > 0 && missingPercentage <= 40) issues.push('missing_values');
  if (missingPercentage > 40 && missingPercentage <= 60) issues.push('high_missingness');
  if (missingPercentage > 60) issues.push('critical_missingness');
  if (detectedType === 'empty') issues.push('all_empty');
  if (detectedType === 'constant') issues.push('constant_value');
  if (detectedType === 'identifier') issues.push('identifier_column');

  let numericStats: NumericStatistics | undefined = undefined;
  let categoricalStats: CategoricalStatistics | undefined = undefined;
  let datetimeStats: DatetimeStatistics | undefined = undefined;

  // Numerical profiling
  if (detectedType === 'numeric_continuous' || detectedType === 'numeric_discrete' || detectedType === 'binary') {
    const nums = nonNull.filter((v) => typeof v === 'number') as number[];
    if (nums.length > 0) {
      const sorted = [...nums].sort((a, b) => a - b);
      const count = sorted.length;
      const min = sorted[0];
      const max = sorted[count - 1];
      const sum = sorted.reduce((acc, v) => acc + v, 0);
      const mean = sum / count;
      const variance = sorted.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / (count > 1 ? count - 1 : 1);
      const std = Math.sqrt(variance);

      const q1 = getPercentile(sorted, 25);
      const median = getPercentile(sorted, 50);
      const q3 = getPercentile(sorted, 75);
      const iqr = q3 - q1;
      const range = max - min;
      const skewness = calculateSkewness(sorted, mean, std);
      const kurtosis = calculateKurtosis(sorted, mean, std);
      const cv = mean !== 0 ? (std / Math.abs(mean)) * 100 : 0;

      const zerosCount = sorted.filter((v) => v === 0).length;
      const negativeCount = sorted.filter((v) => v < 0).length;
      if (negativeCount > 0) issues.push('negative_values');

      // Outlier calculations (IQR method: [Q1 - 1.5*IQR, Q3 + 1.5*IQR])
      const lowerBound = q1 - 1.5 * iqr;
      const upperBound = q3 + 1.5 * iqr;
      const outliersIqr = sorted.filter((v) => v < lowerBound || v > upperBound);
      const outliersIqrCount = outliersIqr.length;

      // Z-score outliers (|z| > 3)
      const outliersZscore = std > 0 ? sorted.filter((v) => Math.abs((v - mean) / std) > 3) : [];
      const outliersZscoreCount = outliersZscore.length;
      const outlierPercentage = count > 0 ? (outliersIqrCount / count) * 100 : 0;

      if (outlierPercentage > 0) issues.push('outliers');
      if (skewness > 1.0) issues.push('right_skewed');
      if (skewness < -1.0) issues.push('left_skewed');

      // Histogram bins
      const binCount = Math.min(10, Math.max(3, uniqueCount));
      const binWidth = range > 0 ? range / binCount : 1;
      const histogram: { binStart: number; binEnd: number; count: number }[] = [];
      for (let b = 0; b < binCount; b++) {
        const bStart = min + b * binWidth;
        const bEnd = b === binCount - 1 ? max : bStart + binWidth;
        const bMatches = sorted.filter((v) => v >= bStart && (b === binCount - 1 ? v <= bEnd : v < bEnd)).length;
        histogram.push({
          binStart: Number(bStart.toFixed(2)),
          binEnd: Number(bEnd.toFixed(2)),
          count: bMatches
        });
      }

      const isNormal = Math.abs(skewness) <= 0.5 && Math.abs(kurtosis) <= 1.0;

      numericStats = {
        count,
        missing_count: missingCount,
        missing_percentage: Number(missingPercentage.toFixed(2)),
        unique_count: uniqueCount,
        unique_percentage: Number(uniquePercentage.toFixed(2)),
        mean: Number(mean.toFixed(2)),
        median: Number(median.toFixed(2)),
        std: Number(std.toFixed(2)),
        variance: Number(variance.toFixed(2)),
        min: Number(min.toFixed(2)),
        max: Number(max.toFixed(2)),
        q1: Number(q1.toFixed(2)),
        q2: Number(median.toFixed(2)),
        q3: Number(q3.toFixed(2)),
        iqr: Number(iqr.toFixed(2)),
        range: Number(range.toFixed(2)),
        skewness: Number(skewness.toFixed(3)),
        kurtosis: Number(kurtosis.toFixed(3)),
        cv: Number(cv.toFixed(2)),
        zeros_count: zerosCount,
        negative_count: negativeCount,
        outliers_iqr_count: outliersIqrCount,
        outliers_zscore_count: outliersZscoreCount,
        outlier_percentage: Number(outlierPercentage.toFixed(2)),
        is_normal: isNormal,
        histogram
      };
    }
  }

  // Categorical profiling
  if (
    detectedType === 'categorical_nominal' ||
    detectedType === 'categorical_ordinal' ||
    detectedType === 'binary' ||
    detectedType === 'text'
  ) {
    const freqMap: Record<string, number> = {};
    nonNull.forEach((v) => {
      const key = String(v);
      freqMap[key] = (freqMap[key] || 0) + 1;
    });

    const entries = Object.entries(freqMap).sort((a, b) => b[1] - a[1]);
    const mode = entries.length > 0 ? entries[0][0] : '';
    const dominantCount = entries.length > 0 ? entries[0][1] : 0;
    const dominantPercentage = nonNull.length > 0 ? (dominantCount / nonNull.length) * 100 : 0;

    const percentages: Record<string, number> = {};
    const rareCategories: string[] = [];

    entries.forEach(([cat, cnt]) => {
      const pct = (cnt / nonNull.length) * 100;
      percentages[cat] = Number(pct.toFixed(2));
      // Rare category: < 1% or count < 5
      if (pct < 1.0 || cnt < 5) {
        rareCategories.push(cat);
      }
    });

    if (uniqueCount > 15) issues.push('high_cardinality');
    if (rareCategories.length > 0) issues.push('rare_categories');

    // Shannon Entropy
    let entropy = 0;
    entries.forEach(([_, cnt]) => {
      const p = cnt / nonNull.length;
      if (p > 0) entropy -= p * Math.log2(p);
    });

    const lowestFreq = entries.length > 1 ? entries[entries.length - 1][1] : dominantCount;
    const imbalanceRatio = lowestFreq > 0 ? dominantCount / lowestFreq : 1;

    const topCategories = entries.slice(0, 10).map(([label, count]) => ({
      label,
      count,
      percentage: Number(((count / nonNull.length) * 100).toFixed(1))
    }));

    categoricalStats = {
      count: nonNull.length,
      missing_count: missingCount,
      missing_percentage: Number(missingPercentage.toFixed(2)),
      unique_count: uniqueCount,
      unique_percentage: Number(uniquePercentage.toFixed(2)),
      cardinality: uniqueCount,
      mode,
      frequencies: freqMap,
      percentages,
      dominant_category: mode,
      dominant_percentage: Number(dominantPercentage.toFixed(1)),
      rare_categories: rareCategories,
      entropy: Number(entropy.toFixed(3)),
      imbalance_ratio: Number(imbalanceRatio.toFixed(2)),
      top_categories: topCategories
    };
  }

  // Datetime profiling
  if (detectedType === 'datetime') {
    const dates: number[] = [];
    let invalidCount = 0;
    nonNull.forEach((v) => {
      const parsed = Date.parse(String(v));
      if (!isNaN(parsed)) dates.push(parsed);
      else invalidCount++;
    });

    dates.sort((a, b) => a - b);
    const minD = dates.length > 0 ? new Date(dates[0]).toISOString() : '';
    const maxD = dates.length > 0 ? new Date(dates[dates.length - 1]).toISOString() : '';
    const spanDays = dates.length > 1 ? (dates[dates.length - 1] - dates[0]) / (1000 * 60 * 60 * 24) : 0;
    const hasTime = nonNull.some((v) => String(v).includes(':'));

    datetimeStats = {
      count: dates.length,
      missing_count: missingCount,
      missing_percentage: Number(missingPercentage.toFixed(2)),
      unique_count: uniqueCount,
      unique_percentage: Number(uniquePercentage.toFixed(2)),
      min_date: minD,
      max_date: maxD,
      span_days: Number(spanDays.toFixed(1)),
      invalid_dates: invalidCount,
      detected_frequency: spanDays > 30 ? 'Journalière / Mensuelle' : 'Infra-journalière',
      has_time: hasTime
    };
  }

  // Generate recommendation based on computed statistics and issues
  const recommendation = generateRecommendationsForFeature(
    name,
    detectedType,
    issues,
    commonStats,
    numericStats,
    categoricalStats,
    datetimeStats
  );

  return {
    name,
    original_type: typeof rawValues[0],
    detected_type: detectedType,
    detection_rule: rule,
    sample_values: sampleValues,
    common_stats: commonStats,
    numeric_stats: numericStats,
    categorical_stats: categoricalStats,
    datetime_stats: datetimeStats,
    issues,
    recommendation,
    user_decision: {
      operation: recommendation.operation,
      parameters: { ...recommendation.parameters },
      status: 'proposed'
    }
  };
}

/**
 * Computes global data quality score (0-100) using a transparent documented formula:
 * 100 - (missing_cell_% * 0.4) - (duplicate_% * 0.2) - (critical_cols * 5) - (extreme_outliers * 3)
 */
export function calculateQualityScore(
  totalCells: number,
  totalMissing: number,
  duplicateRows: number,
  totalRows: number,
  features: Record<string, FeatureProfile>
): number {
  if (totalCells === 0) return 0;
  const missingPct = (totalMissing / totalCells) * 100;
  const dupPct = totalRows > 0 ? (duplicateRows / totalRows) * 100 : 0;

  let score = 100;
  score -= missingPct * 0.4;
  score -= dupPct * 0.2;

  Object.values(features).forEach((feat) => {
    if (feat.issues.includes('critical_missingness')) score -= 5;
    if (feat.issues.includes('all_empty') || feat.issues.includes('constant_value')) score -= 4;
    if (feat.numeric_stats && feat.numeric_stats.outlier_percentage > 10) score -= 2;
    if (feat.categorical_stats && feat.categorical_stats.cardinality > 50 && feat.detected_type !== 'identifier') score -= 2;
  });

  return Math.max(5, Math.min(100, Math.round(score)));
}

/**
 * Analyzes the user's chosen target column dynamically (Section 16.3)
 */
export function analyzeTargetColumn(
  columnName: string,
  rawValues: any[],
  featureProfile?: FeatureProfile
): TargetAnalysis {
  const nonNull = Array.isArray(rawValues)
    ? rawValues.filter((v) => v !== null && v !== undefined && v !== '')
    : [];

  if (!columnName || columnName.trim() === '' || nonNull.length === 0) {
    return {
      is_selected: false,
      column_name: columnName || '',
      task_type: 'unsupervised',
      classes: [],
      class_counts: {},
      class_percentages: {},
      majority_class: '',
      minority_class: '',
      imbalance_ratio: 1,
      is_imbalanced: false,
      imbalance_severity: 'aucun',
      recommendation: 'Aucune variable cible définie. Mode non-supervisé / EDA actif : analyse exploratoire et prétraitement sans entraînement supervisé (Exigence 16.3).'
    };
  }

  const uniqueVals = Array.from(new Set(nonNull)).map((v) => String(v));
  const uniqueCount = uniqueVals.length;

  const classCounts: Record<string, number> = {};
  nonNull.forEach((v) => {
    const k = String(v);
    classCounts[k] = (classCounts[k] || 0) + 1;
  });

  const classPercentages: Record<string, number> = {};
  Object.entries(classCounts).forEach(([k, cnt]) => {
    classPercentages[k] = Number(((cnt / nonNull.length) * 100).toFixed(2));
  });

  const sortedClasses = Object.entries(classCounts).sort((a, b) => b[1] - a[1]);
  const majorityClass = sortedClasses.length > 0 ? sortedClasses[0][0] : '';
  const minorityClass = sortedClasses.length > 1 ? sortedClasses[sortedClasses.length - 1][0] : majorityClass;

  const majorityCount = sortedClasses.length > 0 ? sortedClasses[0][1] : 0;
  const minorityCount = sortedClasses.length > 1 ? sortedClasses[sortedClasses.length - 1][1] : majorityCount;
  const imbalanceRatio = minorityCount > 0 ? Number((majorityCount / minorityCount).toFixed(2)) : 1;

  let taskType: TargetAnalysis['task_type'] = 'classification_binary';
  let isImbalanced = false;
  let severity: TargetAnalysis['imbalance_severity'] = 'aucun';
  let recommendation = '';

  const isNumericContinuous =
    featureProfile?.detected_type === 'numeric_continuous' && uniqueCount > 10;

  if (isNumericContinuous) {
    taskType = 'regression';
    recommendation = `Variable numérique continue avec ${uniqueCount} valeurs distinctes. Tâche identifiée : Régression supervisée (SMOTE désactivé).`;
  } else if (uniqueCount === 2) {
    taskType = 'classification_binary';
    if (imbalanceRatio >= 5.0) {
      isImbalanced = true;
      severity = 'critique';
      recommendation = `Déséquilibre sévère (Ratio ${imbalanceRatio}:1). Le modèle par défaut risque de privilégier la classe majoritaire '${majorityClass}'. SMOTE / SMOTENC sur TRAIN fortement recommandé.`;
    } else if (imbalanceRatio >= 1.5) {
      isImbalanced = true;
      severity = 'modéré';
      recommendation = `Déséquilibre modéré (Ratio ${imbalanceRatio}:1). Comparer l'entraînement sans rééchantillonnage vs avec SMOTE ou class_weight.`;
    } else {
      severity = 'faible';
      recommendation = `Distribution équilibrée des deux classes (${classPercentages[majorityClass]}% vs ${classPercentages[minorityClass]}%).`;
    }
  } else if (uniqueCount > 2 && uniqueCount <= 20) {
    taskType = 'classification_multiclass';
    if (imbalanceRatio >= 3.0) {
      isImbalanced = true;
      severity = 'modéré';
      recommendation = `Classification multiclasse (${uniqueCount} classes) avec déséquilibre notable. Évaluer la matrice de confusion normalisée par classe.`;
    } else {
      severity = 'faible';
      recommendation = `Classification multiclasse équilibrée (${uniqueCount} classes).`;
    }
  } else {
    taskType = 'classification_multiclass';
    recommendation = `Classification multiclasse à forte cardinalité (${uniqueCount} classes). Vérifier le regroupement des classes rares.`;
  }

  return {
    is_selected: true,
    column_name: columnName,
    task_type: taskType,
    classes: sortedClasses.map(([c]) => c),
    class_counts: classCounts,
    class_percentages: classPercentages,
    majority_class: majorityClass,
    minority_class: minorityClass,
    imbalance_ratio: imbalanceRatio,
    is_imbalanced: isImbalanced,
    imbalance_severity: severity,
    recommendation
  };
}
