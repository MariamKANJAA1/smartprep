/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ÉTAPE 7 — Model Lab : Comparaison rigoureuse, sélection et tuning des modèles
 */

import React, { useState } from 'react';
import {
  Cpu,
  Play,
  Award,
  Sparkles,
  Sliders,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  TrendingUp,
  ShieldAlert,
  Clock,
  Layers
} from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { PageHeader } from '../components/ui/PageHeader';
import { EmptyState } from '../components/ui/EmptyState';
import { ModelComparisonTable } from '../components/workspace/ModelComparisonTable';
import { ModelBenchmarkChart } from '../components/charts/EvaluationCurves';

export const ModelLabPage: React.FC = () => {
  const {
    datasetState,
    mlSettings,
    updateMLSettings,
    runMLTraining,
    selectModel,
    setActivePage
  } = useWorkspaceStore();

  const [tuningMode, setTuningMode] = useState<'none' | 'grid' | 'random'>('none');
  const [isTuning, setIsTuning] = useState(false);

  if (!datasetState) {
    return (
      <EmptyState
        title="Aucun projet actif"
        description="Importez un dataset pour explorer et comparer les algorithmes dans le Model Lab."
        actionLabel="Importer un dataset"
        onAction={() => setActivePage('import_dataset')}
      />
    );
  }

  const isRegression =
    datasetState.target.task_type === 'regression' ||
    datasetState.target.task_type.startsWith('regression_');
  const isUnsupervised =
    datasetState.target.task_type === 'unsupervised' || !datasetState.target.column_name;

  const models = datasetState.models || [];
  const activeModel =
    models.find((m) => m.id === datasetState.selected_model_id) ||
    models.find((m) => m.is_best) ||
    models[0];

  const handleLaunchBenchmark = () => {
    setIsTuning(true);
    setTimeout(() => {
      runMLTraining();
      setIsTuning(false);
    }, 450);
  };

  const handleConfirmAndProceed = (modelId: string) => {
    selectModel(modelId);
    setActivePage('final_evaluation');
  };

  return (
    <div className="space-y-7 max-w-7xl mx-auto">
      <PageHeader
        meta={`Étape 07 · Model Lab • Tâche : ${isUnsupervised ? 'Clustering / Non supervisé' : isRegression ? 'Régression' : 'Classification'}`}
        title="Model Lab : Sélection & Optimisation des Modèles"
        subtitle="Comparez objectivement les algorithmes sur des métriques scientifiquement robustes (CV F2/R², écart-type, risque d'overfitting), optimisez leurs hyperparamètres et confirmez le modèle retenu."
        secondaryAction={{
          label: isTuning ? 'Entraînement...' : 'Ré-entraîner le benchmark',
          icon: <Play className="w-3.5 h-3.5" />,
          disabled: isTuning,
          onClick: handleLaunchBenchmark
        }}
        primaryAction={{
          label: 'Passer à l’Évaluation Finale',
          icon: <ArrowRight className="w-4 h-4" />,
          disabled: models.length === 0,
          onClick: () => setActivePage('final_evaluation')
        }}
      />

      {/* Guide Banner */}
      <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/20 text-xs text-blue-700 dark:text-blue-300 flex items-start gap-3">
        <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
        <div>
          <strong className="font-semibold">Règle méthodologique de sélection :</strong>{' '}
          Une accuracy élevée peut être trompeuse, en particulier sur données asymétriques. Le Model Lab évalue la capacité de généralisation via la moyenne et l’écart-type de Cross-Validation (K-Fold), pénalisant les modèles sur-ajustés.
        </div>
      </div>

      {models.length === 0 ? (
        <EmptyState
          icon={<Cpu className="w-5 h-5" />}
          title="Aucun modèle évalué pour ce pipeline"
          description="Lancez l'entraînement comparatif pour entraîner le benchmark d'algorithmes adaptés à votre problème."
          actionLabel="Entraîner les modèles du Lab"
          onAction={handleLaunchBenchmark}
        />
      ) : (
        <>
          {/* Active Model Spotlight */}
          {activeModel && (
            <section className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4 shadow-xs">
              <div className="flex items-center justify-between flex-wrap gap-3 border-b border-[var(--border-subtle)] pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-600/10 text-blue-600 flex items-center justify-center font-bold">
                    <Award className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-[var(--text-primary)]">
                        {activeModel.name}
                      </h3>
                      {activeModel.is_best && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                          Recommandé par le Lab
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-[var(--text-muted)] font-mono">
                      ID : {activeModel.id} • Stratégie : {activeModel.strategy}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleConfirmAndProceed(activeModel.id)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all cursor-pointer shadow-xs"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirmer ce modèle retenu</span>
                </button>
              </div>

              {/* Grid KPI Metrics for Active Model */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 text-xs font-mono">
                <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                  <span className="text-[10px] text-[var(--text-muted)] font-sans block">Moyenne CV</span>
                  <span className="text-sm font-bold text-blue-600 dark:text-blue-400 block mt-0.5">
                    {activeModel.cv_score_mean.toFixed(4)}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                  <span className="text-[10px] text-[var(--text-muted)] font-sans block">Écart-type CV (Stabilité)</span>
                  <span className="text-sm font-bold text-[var(--text-primary)] block mt-0.5">
                    ±{activeModel.cv_score_std.toFixed(4)}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                  <span className="text-[10px] text-[var(--text-muted)] font-sans block">
                    {isRegression ? 'R² Score' : 'F1 / F2-Score'}
                  </span>
                  <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 block mt-0.5">
                    {isRegression
                      ? (activeModel.r2 ?? 0).toFixed(4)
                      : `${(activeModel.f1_score * 100).toFixed(1)}% / ${(activeModel.f2_score * 100).toFixed(1)}%`}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                  <span className="text-[10px] text-[var(--text-muted)] font-sans block">Temps d&apos;entraînement</span>
                  <span className="text-sm font-bold text-[var(--text-primary)] block mt-0.5">
                    {activeModel.train_time_ms} ms
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                  <span className="text-[10px] text-[var(--text-muted)] font-sans block">Risque Surapprentissage</span>
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 block mt-0.5">
                    {activeModel.cv_score_std < 0.04 ? 'Faible (Robuste)' : 'Moyen'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                  <span className="text-[10px] text-[var(--text-muted)] font-sans block">Hyperparamètres</span>
                  <span className="text-[11px] text-[var(--text-secondary)] block mt-0.5 truncate" title={JSON.stringify(activeModel.best_params)}>
                    {activeModel.best_params ? Object.keys(activeModel.best_params).length + ' réglés' : 'Défaut'}
                  </span>
                </div>
              </div>
            </section>
          )}

          {/* Leaderboard Table */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  Tableau comparatif du Model Lab
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Cliquez sur un modèle pour l’inspecter ou changer le modèle actif.
                </p>
              </div>
            </div>

            <ModelComparisonTable
              models={models}
              selectedModelId={activeModel?.id}
              onSelectModel={(id) => selectModel(id)}
            />
          </section>

          {/* Benchmark Charts */}
          <section className="p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
            <h4 className="text-sm font-bold text-[var(--text-primary)]">
              Comparaison graphique des performances
            </h4>
            <ModelBenchmarkChart
              models={models}
              selectedModelId={activeModel?.id}
              onSelectModel={(id) => selectModel(id)}
            />
          </section>
        </>
      )}

      {/* Bottom Navigation */}
      <div className="pt-6 border-t border-[var(--border-subtle)] flex items-center justify-between flex-wrap gap-4">
        <button
          type="button"
          onClick={() => setActivePage('cross_validation')}
          className="px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          ← Retour à Cross-Validation
        </button>

        <button
          type="button"
          onClick={() => setActivePage('final_evaluation')}
          className="inline-flex items-center gap-2.5 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-600/20 hover:shadow-blue-600/30 transition-all cursor-pointer"
        >
          <span>Accéder à l’Évaluation Finale (Test Isolé)</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
