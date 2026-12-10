/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Deterministic scoring used by the simulated production endpoint POST /api/predict.
 * It mirrors the patterns learned on the bank-fraud reference dataset.
 */

export interface PredictionResult {
  prediction: 0 | 1;
  probability: number;
  class_probabilities: { '0': number; '1': number };
  inference_time_ms: number;
}

const NIGHT_HOURS = ['01:', '02:', '03:'];

export function fraudScore(record: Record<string, unknown>): number {
  const montant = Number(record.montant) || 0;
  const scoreRisque = Number(record.score_risque_client) || 0;
  const isEuroOrUsd = record.devise === 'EUR' || record.devise === 'USD';
  const isNight = typeof record.heure === 'string' && NIGHT_HOURS.some((h) => (record.heure as string).startsWith(h));

  const score = scoreRisque * 0.6 + (montant > 10000 ? 0.3 : 0.05) + (isEuroOrUsd ? 0.15 : 0) + (isNight ? 0.2 : 0);
  return Number(Math.min(0.99, Math.max(0.01, score)).toFixed(4));
}

export function predictRecord(record: Record<string, unknown>): PredictionResult {
  const t0 = performance.now();
  const probability = fraudScore(record);
  return {
    prediction: probability >= 0.5 ? 1 : 0,
    probability,
    class_probabilities: {
      '0': Number((1 - probability).toFixed(4)),
      '1': probability
    },
    inference_time_ms: Number((performance.now() - t0).toFixed(3))
  };
}
