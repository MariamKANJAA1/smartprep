/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  LabelList
} from 'recharts';
import { Play, ShieldCheck, Cpu } from 'lucide-react';
import { NavPageId, useWorkspaceStore } from '../store/useWorkspaceStore';
import { PageHeader } from '../components/ui/PageHeader';
import { ChartCard } from '../components/ui/ChartCard';
import { AntiLeakageDiagram } from '../components/workspace/AntiLeakageDiagram';
import { EmptyState } from '../components/ui/EmptyState';
import { PredictionSimulation } from '../components/PredictionSimulation';
import { ThreeLatentSpace } from '../components/ThreeLatentSpace';

interface MLWorkspacePageProps {
  focusPage: NavPageId;
}

const AVAILABLE_CLASSIFIERS = [
  { id: 'dummy_classifier', label: 'Baseline Dummy (Classe Majoritaire)' },
  { id: 'logistic_regression', label: 'Régression Logistique (L2)' },
  { id: 'decision_tree', label: 'Arbre de Décision (CART)' },
  { id: 'random_forest', label: 'Forêt Aléatoire (Random Forest)' },
  { id: 'knn_classifier', label: 'K-Plus Proches Voisins (KNN)' },
  { id: 'svm_classifier', label: 'SVM (Noyau RBF)' },
  { id: 'gradient_boosting', label: 'Gradient Boosting' }
];

const AVAILABLE_REGRESSORS = [
  { id: 'dummy_regressor', label: 'Baseline Dummy (Moyenne)' },
  { id: 'linear_regression', label: 'Régression Linéaire OLS' },
  { id: 'ridge_regression', label: 'Régression Ridge (L2)' },
  { id: 'decision_tree_reg', label: 'Arbre de Décision (CART)' },
  { id: 'random_forest_reg', label: 'Forêt Aléatoire (Régression)' }
];

export const MLWorkspacePage: React.FC<MLWorkspacePageProps> = ({ focusPage }) => {
  const {
    datasetState,
    mlSettings,
    updateMLSettings,
    setSplitConfig,
    runMLTraining,
    executePreprocessing,
    setActivePage
  } = useWorkspaceStore();

  if (!datasetState) {
    return (
      <EmptyState
        title="Espace ML indisponible"
        description="Importez un dataset pour configurer la séparation Train/Test, SMOTE et l'entraînement."
        actionLabel="Importer un dataset"
        onAction={() => setActivePage('import_dataset')}
      />
    );
  }

  const isRegression = datasetState.target.task_type === 'regression';
  const isUnsupervised = !datasetState.target.is_selected || datasetState.target.task_type === 'unsupervised';
  const modelOptions = isRegression ? AVAILABLE_REGRESSORS : AVAILABLE_CLASSIFIERS;

  const smoteComparisonData = datasetState.smote_result?.applied
    ? Object.keys(datasetState.smote_result.train_before).map((cls) => ({
        classe: cls,
        Avant: datasetState.smote_result!.train_before[cls] || 0,
        Après: datasetState.smote_result!.train_after[cls] || 0,
        Test: datasetState.smote_result!.test_distribution_unchanged[cls] || 0
      }))
    : Object.entries(datasetState.target.class_counts).map(([cls, count]) => ({
        classe: cls,
        Avant: Math.round(count * datasetState.train_split),
        Après: Math.round(count * datasetState.train_split),
        Test: Math.round(count * datasetState.test_split)
      }));

  const toggleModelSelection = (id: string) => {
    const exists = mlSettings.modelsToRun.includes(id);
    const next = exists
      ? mlSettings.modelsToRun.filter((m) => m !== id)
      : [...mlSettings.modelsToRun, id];
    if (next.length > 0) updateMLSettings({ modelsToRun: next });
  };

  const handleTrainAndNavigate = () => {
    runMLTraining();
    setActivePage('evaluation');
  };

  const bestModel = datasetState.models.find((m) => m.is_best) || datasetState.models[0];

  const titles: Record<string, { title: string; subtitle: string }> = {
    leakage_audit: {
      title: 'Audit Anti-Data Leakage',
      subtitle: 'Vérification architecturale de la séparation hermétique entre FIT/RESAMPLE (TRAIN) et TRANSFORM/EVALUATE (TEST).'
    },
    class_imbalance: {
      title: 'Déséquilibre des Classes & SMOTE',
      subtitle: 'Calibration du rééquilibrage synthétique SMOTE/SMOTENC ou de la pondération des classes sur TRAIN uniquement.'
    },
    dataset_splitting: {
      title: 'Configuration du Split Train / Test',
      subtitle: 'Choisissez le ratio de séparation et la stratégie (stratifiée, chronologique ou groupée).'
    },
    model_training: {
      title: 'Entraînement & Benchmark ML',
      subtitle: 'Sélectionnez les algorithmes et la stratégie de rééquilibrage pour entraîner et comparer les modèles sur le TEST non vu.'
    },
    hyperparameter_tuning: {
      title: 'Réglage des Hyperparamètres & Validation Croisée',
      subtitle: 'Ajustez la profondeur, le nombre d’arbres, les k-voisins, la régularisation et le seuil décisionnel.'
    },
    ml_pipeline: {
      title: 'Pipeline REST API & Espace Latent 3D',
      subtitle: 'Testez l’inférence temps réel via POST /api/predict et inspectez la séparabilité des classes en 3D.'
    },
    latent_space_3d: {
      title: 'Projection 3D de l’Espace Latent (Three.js)',
      subtitle: 'Inspectez la séparabilité géométrique des classes, la frontière de décision et les points SMOTE sur TRAIN.'
    },
    api_simulation: {
      title: 'Simulation API REST (Inférence Temps Réel)',
      subtitle: 'Testez vos prédictions unitaires via POST /api/predict avec score de probabilité et latence mesurée.'
    }
  };

  const pageCopy = titles[focusPage] || titles.model_training;

  return (
    <div className="space-y-6">
      <PageHeader
        meta={`Cible : ${datasetState.target.column_name || 'Aucune'} · Tâche : ${datasetState.target.task_type}`}
        title={pageCopy.title}
        subtitle={pageCopy.subtitle}
        secondaryAction={{
          label: datasetState.processed_train_data ? 'Re-exécuter Prétraitement' : 'Exécuter Prétraitement',
          onClick: executePreprocessing
        }}
        primaryAction={{
          label: 'Lancer Entraînement & Évaluer',
          icon: <Play className="w-3.5 h-3.5" />,
          disabled: isUnsupervised,
          onClick: handleTrainAndNavigate
        }}
      />

      {/* Persistent Anti-Leakage Schematic */}
      <AntiLeakageDiagram
        trainPct={datasetState.train_split}
        testPct={datasetState.test_split}
        trainRowsCount={datasetState.processed_train_data?.length}
        testRowsCount={datasetState.processed_test_data?.length}
        syntheticCreated={datasetState.smote_result?.synthetic_samples_created || 0}
        splitStrategy={datasetState.split_strategy}
      />

      {focusPage === 'ml_pipeline' || focusPage === 'api_simulation' || focusPage === 'latent_space_3d' ? (
        <div className="space-y-6">
          {(focusPage === 'ml_pipeline' || focusPage === 'api_simulation') && (
            <PredictionSimulation
              model={bestModel}
              targetColumn={datasetState.target.column_name}
              sampleFeatures={datasetState.raw_data[0] || {}}
              onExecutePredict={async (payload) => {
                const t0 = performance.now();
                const resp = await fetch('/api/predict', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ records: [payload] })
                });
                if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
                const data = await resp.json();
                const first = data.predictions?.[0];
                return {
                  prediction: first?.prediction ?? 0,
                  probability: first?.probability ?? 0.5,
                  latency_ms: Number((performance.now() - t0).toFixed(1))
                };
              }}
            />
          )}

          {(focusPage === 'ml_pipeline' || focusPage === 'latent_space_3d') && (
            <ChartCard
              title="Projection 3D de l'Espace Latent (Three.js)"
              subtitle="Inspectez la séparation géométrique des classes et des points synthétiques générés sur TRAIN"
            >
              <ThreeLatentSpace
                dataPoints={datasetState.processed_train_data || datasetState.raw_data}
                targetColumn={datasetState.target.column_name}
                featureNames={Object.keys((datasetState.processed_train_data || datasetState.raw_data)[0] || {})}
                majorityClass={datasetState.target.majority_class}
                minorityClass={datasetState.target.minority_class}
              />
            </ChartCard>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column: Split & Imbalance / SMOTE */}
          <div className="lg:col-span-6 space-y-5">
            <ChartCard
              title="Paramètres de séparation Train / Test"
              subtitle="Le split intervient avant toute estimation statistique ou SMOTE"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="space-y-1.5">
                  <label htmlFor="split-ratio-select" className="block font-semibold text-[var(--text-secondary)]">
                    Ratio Train / Test
                  </label>
                  <select
                    id="split-ratio-select"
                    value={datasetState.train_split}
                    onChange={(e) => setSplitConfig({ train_split: Number(e.target.value) })}
                    className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] cursor-pointer"
                  >
                    <option value={0.9}>90% Train / 10% Test</option>
                    <option value={0.8}>80% Train / 20% Test</option>
                    <option value={0.7}>70% Train / 30% Test</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="split-strategy-select" className="block font-semibold text-[var(--text-secondary)]">
                    Stratégie de split
                  </label>
                  <select
                    id="split-strategy-select"
                    value={datasetState.split_strategy}
                    onChange={(e) => setSplitConfig({ split_strategy: e.target.value as any })}
                    className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] cursor-pointer"
                  >
                    <option value="random_stratified">Aléatoire stratifié</option>
                    <option value="chronological">Chronologique (Time Series)</option>
                    <option value="group">Groupé (GroupSplit)</option>
                  </select>
                </div>

                {datasetState.split_strategy === 'group' && (
                  <div className="space-y-1.5 sm:col-span-2">
                    <label htmlFor="group-col-select" className="block font-semibold text-[var(--text-secondary)]">
                      Colonne de groupement (ex: client_id)
                    </label>
                    <select
                      id="group-col-select"
                      value={datasetState.group_column || datasetState.headers[0]}
                      onChange={(e) => setSplitConfig({ group_column: e.target.value })}
                      className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] cursor-pointer"
                    >
                      {datasetState.headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Visual Split Proportion Strip */}
              {(() => {
                const trainPctNum = Math.round(datasetState.train_split * 100);
                const testPctNum = 100 - trainPctNum;
                const trainRowsEst = datasetState.processed_train_data?.length ?? Math.round(datasetState.total_rows * datasetState.train_split);
                const testRowsEst = datasetState.processed_test_data?.length ?? Math.max(0, datasetState.total_rows - Math.round(datasetState.total_rows * datasetState.train_split));
                return (
                  <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] space-y-1.5 text-xs">
                    <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                      <span className="text-[var(--accent-primary)] font-semibold">
                        TRAIN {trainPctNum}% ({trainRowsEst.toLocaleString('fr-FR')} obs.)
                      </span>
                      <span className="text-[var(--status-success)] font-semibold">
                        TEST {testPctNum}% ({testRowsEst.toLocaleString('fr-FR')} obs.)
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-[var(--bg-elevated)]">
                      <div
                        className="h-full bg-[var(--accent-primary)] transition-all"
                        style={{ width: `${trainPctNum}%` }}
                      />
                      <div
                        className="h-full bg-[var(--status-success)] transition-all"
                        style={{ width: `${testPctNum}%` }}
                      />
                    </div>
                  </div>
                );
              })()}
            </ChartCard>

            <ChartCard
              title="Stratégie de rééquilibrage & SMOTE (TRAIN uniquement)"
              subtitle={datasetState.target.recommendation}
            >
              {isRegression || isUnsupervised ? (
                <div className="py-4 text-xs text-[var(--text-secondary)]">
                  SMOTE est automatiquement désactivé pour les tâches de régression ou d&apos;exploration non-supervisée.
                </div>
              ) : (
                <div className="space-y-4 text-xs">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { id: 'smotenc', label: 'SMOTENC' },
                      { id: 'smote', label: 'SMOTE' },
                      { id: 'class_weight', label: 'Class Weight' },
                      { id: 'none', label: 'Sans SMOTE' }
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateMLSettings({ smoteMethod: opt.id as any })}
                        className={`px-3 py-2 rounded-lg font-semibold border transition-colors cursor-pointer ${
                          mlSettings.smoteMethod === opt.id
                            ? 'dw-accent-gradient text-white border-transparent'
                            : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-primary)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="smote-k" className="block text-[var(--text-muted)] mb-1">
                        Voisins k_neighbors ({mlSettings.kNeighborsSmote})
                      </label>
                      <input
                        id="smote-k"
                        type="range"
                        min={1}
                        max={9}
                        value={mlSettings.kNeighborsSmote}
                        onChange={(e) => updateMLSettings({ kNeighborsSmote: Number(e.target.value) })}
                        className="w-full accent-[var(--accent-primary)]"
                      />
                    </div>
                    <div>
                      <label htmlFor="smote-ratio" className="block text-[var(--text-muted)] mb-1">
                        Ratio cible ({mlSettings.samplingStrategy.toFixed(1)})
                      </label>
                      <input
                        id="smote-ratio"
                        type="range"
                        min={0.3}
                        max={1.0}
                        step={0.1}
                        value={mlSettings.samplingStrategy}
                        onChange={(e) => updateMLSettings({ samplingStrategy: Number(e.target.value) })}
                        className="w-full accent-[var(--accent-primary)]"
                      />
                    </div>
                  </div>

                  <div className="h-52 w-full pt-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={smoteComparisonData} margin={{ top: 18, right: 12, left: -12, bottom: 4 }}>
                        <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                        <XAxis
                          dataKey="classe"
                          tick={{ fill: 'var(--chart-axis)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                          axisLine={{ stroke: 'var(--border-subtle)' }}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fill: 'var(--chart-axis)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: 'var(--bg-elevated)', opacity: 0.45 }}
                          content={({ active, payload, label }) => {
                            if (!active || !payload?.length) return null;
                            return (
                              <div className="dw-surface rounded-lg px-3 py-2 text-xs shadow-lg border border-[var(--border-strong)] space-y-1 tabular-nums">
                                <div className="font-semibold text-[var(--text-primary)]">Classe {label}</div>
                                {payload.map((entry) => (
                                  <div key={String(entry.name)} className="flex items-center justify-between gap-4 font-mono">
                                    <span style={{ color: entry.color }}>{entry.name} :</span>
                                    <strong className="text-[var(--text-primary)]">{Number(entry.value).toLocaleString('fr-FR')}</strong>
                                  </div>
                                ))}
                              </div>
                            );
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '4px' }} />
                        <Bar dataKey="Avant" fill="var(--accent-violet)" radius={[5, 5, 0, 0]} animationDuration={580}>
                          <LabelList dataKey="Avant" position="top" style={{ fill: 'var(--text-muted)', fontSize: 10, fontFamily: 'JetBrains Mono' }} />
                        </Bar>
                        <Bar dataKey="Après" fill="var(--accent-primary)" radius={[5, 5, 0, 0]} animationDuration={580}>
                          <LabelList dataKey="Après" position="top" style={{ fill: 'var(--accent-primary)', fontSize: 10, fontFamily: 'JetBrains Mono' }} />
                        </Bar>
                        <Bar dataKey="Test" fill="var(--status-success)" radius={[5, 5, 0, 0]} animationDuration={580}>
                          <LabelList dataKey="Test" position="top" style={{ fill: 'var(--status-success)', fontSize: 10, fontFamily: 'JetBrains Mono' }} />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </ChartCard>
          </div>

          {/* Right Column: Algorithm Selection & Hyperparameters */}
          <div className="lg:col-span-6 space-y-5">
            <ChartCard
              title="Sélection des algorithmes & métriques"
              subtitle="Les modèles sélectionnés seront entraînés sur TRAIN et benchmarkés sur TEST"
            >
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {modelOptions.map((mod) => {
                    const checked = mlSettings.modelsToRun.includes(mod.id);
                    return (
                      <label
                        key={mod.id}
                        className={`flex items-center gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors ${
                          checked
                            ? 'bg-[var(--bg-elevated)] border-[var(--accent-cyan)] text-[var(--text-primary)]'
                            : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleModelSelection(mod.id)}
                          className="accent-[var(--accent-primary)]"
                        />
                        <span className="font-medium">{mod.label}</span>
                      </label>
                    );
                  })}
                </div>

                {/* Hyperparameters */}
                <div className="pt-3 border-t border-[var(--border-subtle)] grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label htmlFor="hp-trees" className="block text-[11px] text-[var(--text-muted)] mb-1">
                      n_estimators
                    </label>
                    <input
                      id="hp-trees"
                      type="number"
                      min={10}
                      max={500}
                      value={mlSettings.hyperparams.n_estimators}
                      onChange={(e) =>
                        updateMLSettings({
                          hyperparams: { ...mlSettings.hyperparams, n_estimators: Number(e.target.value) || 100 }
                        })
                      }
                      className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="hp-depth" className="block text-[11px] text-[var(--text-muted)] mb-1">
                      max_depth
                    </label>
                    <input
                      id="hp-depth"
                      type="number"
                      min={2}
                      max={30}
                      value={mlSettings.hyperparams.max_depth}
                      onChange={(e) =>
                        updateMLSettings({
                          hyperparams: { ...mlSettings.hyperparams, max_depth: Number(e.target.value) || 8 }
                        })
                      }
                      className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="hp-k" className="block text-[11px] text-[var(--text-muted)] mb-1">
                      KNN k
                    </label>
                    <input
                      id="hp-k"
                      type="number"
                      min={1}
                      max={25}
                      value={mlSettings.hyperparams.k_neighbors}
                      onChange={(e) =>
                        updateMLSettings({
                          hyperparams: { ...mlSettings.hyperparams, k_neighbors: Number(e.target.value) || 5 }
                        })
                      }
                      className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="hp-cv" className="block text-[11px] text-[var(--text-muted)] mb-1">
                      CV Folds
                    </label>
                    <input
                      id="hp-cv"
                      type="number"
                      min={3}
                      max={10}
                      value={mlSettings.cvFolds}
                      onChange={(e) => updateMLSettings({ cvFolds: Number(e.target.value) || 5 })}
                      className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 font-mono text-xs"
                    />
                  </div>
                </div>

                {!isRegression && (
                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                    <label className="flex items-center gap-2 cursor-pointer text-[var(--text-secondary)]">
                      <input
                        type="checkbox"
                        checked={mlSettings.optimizeThreshold}
                        onChange={(e) => updateMLSettings({ optimizeThreshold: e.target.checked })}
                        className="accent-[var(--accent-primary)]"
                      />
                      <span>Optimiser le seuil de décision (0.35 haute sensibilité)</span>
                    </label>

                    <div className="flex items-center gap-2">
                      <span className="text-[var(--text-muted)]">Critère :</span>
                      <select
                        aria-label="Métrique de sélection du meilleur modèle"
                        value={mlSettings.metricForBest}
                        onChange={(e) => updateMLSettings({ metricForBest: e.target.value as any })}
                        className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1 text-xs"
                      >
                        <option value="f2_score">F2-Score (Priorité Recall)</option>
                        <option value="recall">Recall</option>
                        <option value="f1_score">F1-Score</option>
                        <option value="roc_auc">ROC-AUC</option>
                        <option value="accuracy">Accuracy</option>
                      </select>
                    </div>
                  </div>
                )}

                <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-[var(--status-success)]">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Validation sur TEST non rééchantillonné</span>
                  </div>
                  <button
                    type="button"
                    disabled={isUnsupervised}
                    onClick={handleTrainAndNavigate}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg dw-accent-gradient text-white font-semibold disabled:opacity-45 cursor-pointer"
                  >
                    <Cpu className="w-4 h-4" />
                    <span>Exécuter l&apos;entraînement ({mlSettings.modelsToRun.length})</span>
                  </button>
                </div>
              </div>
            </ChartCard>
          </div>
        </div>
      )}
    </div>
  );
};
