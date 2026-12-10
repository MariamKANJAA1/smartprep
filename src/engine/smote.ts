/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SmoteConfig, SmoteResult } from '../types/data';

/**
 * Splits dataset into TRAIN and TEST sets with stratification
 * Absolute Rule E.3: Preprocessing & SMOTE must run ONLY on TRAIN.
 */
export function stratifiedTrainTestSplit(
  rows: Record<string, any>[],
  targetColumn: string,
  trainRatio: number = 0.9,
  randomState: number = 42
): { trainRows: Record<string, any>[]; testRows: Record<string, any>[] } {
  // Simple pseudo-random number generator for reproducible split
  let seed = randomState;
  function pseudoRandom() {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  }

  // Group indices by target class for stratification
  const classGroups: Record<string, number[]> = {};
  rows.forEach((r, idx) => {
    const cls = String(r[targetColumn]);
    if (!classGroups[cls]) classGroups[cls] = [];
    classGroups[cls].push(idx);
  });

  const trainIndices: number[] = [];
  const testIndices: number[] = [];
  const classCount = Object.keys(classGroups).length;

  // If targetColumn is empty or has high cardinality (continuous regression target), use random split
  if (!targetColumn || classCount > rows.length * 0.3 || classCount <= 1) {
    const allIndices = Array.from({ length: rows.length }, (_, i) => i).sort(() => pseudoRandom() - 0.5);
    const splitPoint = Math.floor(allIndices.length * trainRatio);
    for (let i = 0; i < allIndices.length; i++) {
      if (i < splitPoint) trainIndices.push(allIndices[i]);
      else testIndices.push(allIndices[i]);
    }
  } else {
    Object.values(classGroups).forEach((indices) => {
      // Shuffle indices with deterministic PRNG
      const shuffled = [...indices].sort(() => pseudoRandom() - 0.5);
      const splitPoint = Math.floor(shuffled.length * trainRatio);
      for (let i = 0; i < shuffled.length; i++) {
        if (i < splitPoint) trainIndices.push(shuffled[i]);
        else testIndices.push(shuffled[i]);
      }
    });
  }

  return {
    trainRows: trainIndices.map((i) => ({ ...rows[i] })),
    testRows: testIndices.map((i) => ({ ...rows[i] }))
  };
}

/**
 * Euclidean distance between two numerical feature vectors
 */
function euclideanDistance(
  a: Record<string, any>,
  b: Record<string, any>,
  featureNames: string[]
): number {
  let sum = 0;
  for (const f of featureNames) {
    const valA = Number(a[f]) || 0;
    const valB = Number(b[f]) || 0;
    sum += Math.pow(valA - valB, 2);
  }
  return Math.sqrt(sum);
}

/**
 * Strict Anti-Data Leakage SMOTE / SMOTENC implementation
 * Generates synthetic samples for minority class ONLY on the TRAIN set.
 */
export function applySmoteOnTrain(
  trainRows: Record<string, any>[],
  testRows: Record<string, any>[],
  targetColumn: string,
  config: SmoteConfig
): { resampledTrain: Record<string, any>[]; result: SmoteResult } {
  const trainBefore: Record<string, number> = {};
  trainRows.forEach((r) => {
    const cls = String(r[targetColumn]);
    trainBefore[cls] = (trainBefore[cls] || 0) + 1;
  });

  const testDistribution: Record<string, number> = {};
  testRows.forEach((r) => {
    const cls = String(r[targetColumn]);
    testDistribution[cls] = (testDistribution[cls] || 0) + 1;
  });

  const classes = Object.keys(trainBefore);
  if (classes.length !== 2 || !config.enabled || config.method === 'none' || config.method === 'class_weight') {
    return {
      resampledTrain: [...trainRows],
      result: {
        applied: false,
        method: config.method,
        train_before: trainBefore,
        train_after: { ...trainBefore },
        synthetic_samples_created: 0,
        test_distribution_unchanged: testDistribution,
        k_neighbors_used: 0,
        notes: config.method === 'class_weight'
          ? "Stratégie 'class_weight' activée : pénalisation algorithmique sans génération de données synthétiques."
          : "Aucun rééquilibrage appliqué (baseline sans SMOTE)."
      }
    };
  }

  // Binary classification: sort majority & minority
  const sorted = Object.entries(trainBefore).sort((a, b) => b[1] - a[1]);
  const majorityClass = sorted[0][0];
  const minorityClass = sorted[1][0];
  const majorityCount = sorted[0][1];
  const minorityCount = sorted[1][1];

  // Feature names (excluding target)
  const sampleRow = trainRows[0] || {};
  const featureNames = Object.keys(sampleRow).filter((c) => c !== targetColumn);

  // Target count of minority samples
  const targetMinorityCount = Math.min(
    majorityCount,
    Math.round(majorityCount * (config.sampling_strategy || 1.0))
  );
  const syntheticNeeded = Math.max(0, targetMinorityCount - minorityCount);

  if (syntheticNeeded === 0) {
    return {
      resampledTrain: [...trainRows],
      result: {
        applied: false,
        method: config.method,
        train_before: trainBefore,
        train_after: { ...trainBefore },
        synthetic_samples_created: 0,
        test_distribution_unchanged: testDistribution,
        k_neighbors_used: config.k_neighbors,
        notes: 'Les classes sont déjà équilibrées au ratio cible.'
      }
    };
  }

  const minoritySamples = trainRows.filter((r) => String(r[targetColumn]) === minorityClass);
  // Clamping k_neighbors to available minority samples - 1
  const k = Math.max(1, Math.min(config.k_neighbors || 5, minoritySamples.length - 1));

  let seed = config.random_state || 42;
  function prng() {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  }

  const syntheticSamples: Record<string, any>[] = [];

  for (let s = 0; s < syntheticNeeded; s++) {
    // Pick a random minority instance
    const baseIdx = Math.floor(prng() * minoritySamples.length);
    const base = minoritySamples[baseIdx];

    // Find k nearest neighbors among minority samples
    const distances: { index: number; dist: number }[] = [];
    for (let m = 0; m < minoritySamples.length; m++) {
      if (m === baseIdx) continue;
      const d = euclideanDistance(base, minoritySamples[m], featureNames);
      distances.push({ index: m, dist: d });
    }

    distances.sort((a, b) => a.dist - b.dist);
    const neighborIdx = distances.length > 0 ? distances[Math.floor(prng() * Math.min(k, distances.length))].index : baseIdx;
    const neighbor = minoritySamples[neighborIdx];

    // Interpolate features
    const lambda = prng();
    const synth: Record<string, any> = {};

    for (const f of featureNames) {
      const valBase = base[f];
      const valNeigh = neighbor[f];

      if (typeof valBase === 'number' && typeof valNeigh === 'number') {
        // Continuous interpolation
        synth[f] = Number((valBase + lambda * (valNeigh - valBase)).toFixed(4));
      } else {
        // Categorical / Binary (SMOTENC mode): choose randomly or mode
        synth[f] = prng() > 0.5 ? valBase : valNeigh;
      }
    }

    // Assign minority class label (never synthesize the target separately)
    synth[targetColumn] = base[targetColumn];
    synth['_is_synthetic'] = 1;
    syntheticSamples.push(synth);
  }

  const resampledTrain = [...trainRows, ...syntheticSamples];
  const trainAfter: Record<string, number> = {
    [majorityClass]: majorityCount,
    [minorityClass]: minorityCount + syntheticSamples.length
  };

  return {
    resampledTrain,
    result: {
      applied: true,
      method: config.method.toUpperCase(),
      train_before: trainBefore,
      train_after: trainAfter,
      synthetic_samples_created: syntheticSamples.length,
      test_distribution_unchanged: testDistribution,
      k_neighbors_used: k,
      notes: `Génération réussie de ${syntheticSamples.length} observations synthétiques pour la classe '${minorityClass}' sur TRAIN uniquement (k=${k}). Le dataset de TEST conserve rigoureusement sa distribution réelle (${Object.entries(testDistribution).map(([k, v]) => `${k}:${v}`).join(', ')}).`
    }
  };
}
