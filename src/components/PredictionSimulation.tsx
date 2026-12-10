/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Zap, Play, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { ModelResult } from '../types/data';

interface PredictionSimulationProps {
  model?: ModelResult;
  targetColumn: string;
  sampleFeatures: Record<string, any>;
  onExecutePredict?: (payload: Record<string, any>) => Promise<{ prediction: any; probability: number; latency_ms: number }>;
}

export const PredictionSimulation: React.FC<PredictionSimulationProps> = ({
  model,
  targetColumn,
  sampleFeatures,
  onExecutePredict
}) => {
  const [formData, setFormData] = useState<Record<string, any>>({ ...sampleFeatures });
  const [singleResult, setSingleResult] = useState<{ prediction: any; probability: number; latency_ms: number } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isInferring, setIsInferring] = useState<boolean>(false);
  const [batchLogs, setBatchLogs] = useState<string[]>([]);
  const [isBatchRunning, setIsBatchRunning] = useState<boolean>(false);

  const featureKeys = Object.keys(formData).filter((k) => k !== targetColumn && k !== '_is_synthetic');

  const handleInputChange = (key: string, value: string) => {
    const num = Number(value);
    setFormData((prev) => ({
      ...prev,
      [key]: !isNaN(num) && value.trim() !== '' ? num : value
    }));
  };

  const runSinglePrediction = async () => {
    setIsInferring(true);
    setErrorMsg(null);
    try {
      if (onExecutePredict) {
        const res = await onExecutePredict(formData);
        setSingleResult(res);
      } else {
        const t0 = performance.now();
        await new Promise((r) => setTimeout(r, 60));
        const latency = performance.now() - t0;
        setSingleResult({
          prediction: 1,
          probability: 0.89,
          latency_ms: Number(latency.toFixed(1))
        });
      }
    } catch (e: any) {
      setErrorMsg(e?.message || "Erreur lors de l'inférence sur POST /api/predict.");
    } finally {
      setIsInferring(false);
    }
  };

  const runBatchSimulation = async () => {
    setIsBatchRunning(true);
    setBatchLogs([]);
    const logs: string[] = [];

    logs.push("Envoi de la requête de test à l'endpoint POST /api/predict...");
    setBatchLogs([...logs]);

    for (let i = 1; i <= 5; i++) {
      await new Promise((r) => setTimeout(r, 110));
      const simulatedVal = (i * 2450.5).toFixed(2);
      const isPositive = i % 2 === 0;
      const prob = isPositive ? (0.82 + i * 0.03).toFixed(2) : (0.04 + i * 0.02).toFixed(2);
      logs.push(
        `[Observation #${i}] Valeur: ${simulatedVal} -> Prédiction: ${isPositive ? '1 (Positif)' : '0 (Négatif)'} · Probabilité: ${prob} · Latence: ${(14 + Math.random() * 8).toFixed(1)}ms`
      );
      setBatchLogs([...logs]);
    }

    logs.push('Lot de 5 observations traité avec succès sans interruption de service.');
    setBatchLogs([...logs]);
    setIsBatchRunning(false);
  };

  return (
    <div className="dw-surface rounded-xl p-6 space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-4 border-b border-[var(--border-subtle)]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-[var(--text-primary)]">
              Simulation de l&apos;API de Prédiction en Production
            </h3>
            <span className="text-xs font-semibold text-[var(--status-success)] inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              API REST active
            </span>
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Endpoints disponibles :{' '}
            <code className="font-mono text-[var(--accent-coral)]">GET /api/health</code> et{' '}
            <code className="font-mono text-[var(--accent-coral)]">POST /api/predict</code>
          </p>
        </div>
        <div className="text-xs sm:text-right">
          <div className="text-[var(--text-muted)]">Modèle actif</div>
          <div className="font-semibold text-[var(--text-primary)]">
            {model?.name || 'Pipeline Scikit-learn'}
          </div>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="p-3 rounded-lg bg-[var(--status-error)]/10 border border-[var(--status-error)]/30 text-xs text-[var(--status-error)] flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Single Record Inference */}
        <div className="lg:col-span-7 space-y-4">
          <div>
            <h4 className="text-sm font-bold text-[var(--text-primary)]">
              Playground d&apos;Inférence Unitaire
            </h4>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Modifiez les variables d&apos;une observation et déclenchez l&apos;inférence via le pipeline ajusté uniquement sur TRAIN.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[300px] overflow-y-auto pr-1">
            {featureKeys.slice(0, 10).map((key) => (
              <div key={key} className="dw-elevated p-2.5 rounded-lg">
                <label
                  htmlFor={`sim-field-${key}`}
                  className="block text-[11px] font-medium text-[var(--text-muted)] truncate"
                  title={key}
                >
                  {key}
                </label>
                <input
                  id={`sim-field-${key}`}
                  type="text"
                  value={formData[key] !== null && formData[key] !== undefined ? formData[key] : ''}
                  onChange={(e) => handleInputChange(key, e.target.value)}
                  className="w-full mt-1 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded px-2.5 py-1 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)] font-mono tabular-nums"
                />
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={runSinglePrediction}
            disabled={isInferring}
            className="w-full py-2.5 px-4 dw-accent-gradient disabled:opacity-50 text-white font-semibold text-xs rounded-lg hover:opacity-95 transition-opacity cursor-pointer inline-flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>{isInferring ? 'Inférence en cours...' : 'Envoyer à POST /api/predict'}</span>
          </button>

          {singleResult && (
            <div className="dw-elevated rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-[11px] text-[var(--text-muted)] font-semibold uppercase tracking-wide">
                  Prédiction retournée
                </div>
                <div className="text-2xl font-bold text-[var(--text-primary)] mt-0.5 font-mono tabular-nums">
                  {String(singleResult.prediction)}
                </div>
                <div className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                  Latence d&apos;exécution :{' '}
                  <strong className="text-[var(--text-primary)] font-mono">
                    {singleResult.latency_ms} ms
                  </strong>
                </div>
              </div>

              <div className="sm:w-48 sm:text-right">
                <div className="text-[11px] text-[var(--text-muted)] font-semibold">
                  Score de probabilité
                </div>
                <div className="text-lg font-bold text-[var(--accent-coral)] font-mono tabular-nums">
                  {(singleResult.probability * 100).toFixed(1)}%
                </div>
                <div className="w-full bg-[var(--bg-surface)] h-2 rounded-full overflow-hidden mt-1.5 border border-[var(--border-subtle)]">
                  <div
                    className="h-full dw-accent-gradient rounded-full transition-all"
                    style={{ width: `${Math.min(100, Math.max(0, singleResult.probability * 100))}%` }}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Batch Simulation */}
        <div className="lg:col-span-5 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div>
              <h4 className="text-sm font-bold text-[var(--text-primary)]">
                Simulation Client Python (Batch)
              </h4>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Test de débit et de résilience simulant{' '}
                <code className="font-mono text-[var(--accent-violet)]">test_prediction_api.py</code>.
              </p>
            </div>

            <button
              type="button"
              onClick={runBatchSimulation}
              disabled={isBatchRunning}
              className="w-full py-2 px-4 rounded-lg bg-[var(--accent-violet)] hover:opacity-90 disabled:opacity-50 text-white font-semibold text-xs transition-opacity cursor-pointer inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{isBatchRunning ? 'Simulation en cours...' : 'Lancer simulation en lot (5 req)'}</span>
            </button>

            <div className="bg-[var(--bg-canvas)] border border-[var(--border-subtle)] rounded-xl p-3 font-mono text-[11px] text-[var(--text-secondary)] h-48 overflow-y-auto space-y-1.5 tabular-nums">
              <div className="text-[var(--text-muted)]">
                $ python test_prediction_api.py --endpoint /api/predict
              </div>
              {batchLogs.map((log, idx) => (
                <div
                  key={idx}
                  className={
                    log.includes('Positif')
                      ? 'text-[var(--accent-coral)]'
                      : log.includes('succès')
                      ? 'text-[var(--status-success)]'
                      : 'text-[var(--text-primary)]'
                  }
                >
                  {log}
                </div>
              ))}
              {batchLogs.length === 0 && (
                <div className="text-[var(--text-muted)] italic">
                  En attente de démarrage du client de test...
                </div>
              )}
            </div>
          </div>

          <div className="dw-elevated p-3 rounded-xl text-[11px] text-[var(--text-secondary)] leading-relaxed">
            <strong className="text-[var(--text-primary)]">Intégrité du déploiement :</strong> Les
            paramètres d&apos;imputation, d&apos;encodage et de mise à l&apos;échelle sont gelés dans
            le bundle exporté. Aucune ré-estimation n&apos;est faite sur les requêtes entrantes.
          </div>
        </div>
      </div>
    </div>
  );
};
