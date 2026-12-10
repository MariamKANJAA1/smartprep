/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Dedicated Module 04: SMOTE & Class Imbalance Workspace
 * Séparé de la Cross-Validation.
 */

import React, { useState } from 'react';
import {
  Scale,
  Play,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Info,
  Sliders,
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { PageHeader } from '../components/ui/PageHeader';
import { EmptyState } from '../components/ui/EmptyState';
import { applySmoteOnTrain } from '../engine/smote';

export const SmoteModulePage: React.FC = () => {
  const { datasetState, mlSettings, updateMLSettings, executePreprocessing, setActivePage } =
    useWorkspaceStore();

  const [samplingStrategy, setSamplingStrategy] = useState<number>(mlSettings.samplingStrategy || 1.0);
  const [kNeighbors, setKNeighbors] = useState<number>(mlSettings.kNeighborsSmote || 5);
  const [method, setMethod] = useState<'smote' | 'smotenc' | 'class_weight' | 'none'>(
    mlSettings.smoteMethod || 'smotenc'
  );
  const [smoteApplied, setSmoteApplied] = useState<boolean>(false);
  const [syntheticCount, setSyntheticCount] = useState<number>(0);

  if (!datasetState) {
    return (
      <EmptyState
        title="Aucun dataset chargé"
        description="Veuillez importer un dataset pour configurer la gestion du déséquilibre des classes."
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
  const isClassification = !isRegression && !isUnsupervised;

  const handleApplySmote = () => {
    updateMLSettings({
      smoteMethod: method,
      samplingStrategy,
      kNeighborsSmote: kNeighbors
    });

    if (datasetState.processed_train_data && datasetState.processed_test_data) {
      const res = applySmoteOnTrain(
        datasetState.processed_train_data,
        datasetState.processed_test_data,
        datasetState.target.column_name,
        {
          enabled: method === 'smote' || method === 'smotenc',
          method,
          sampling_strategy: samplingStrategy,
          k_neighbors: kNeighbors,
          random_state: datasetState.random_state
        }
      );
      setSyntheticCount(res.resampledTrain.length - datasetState.processed_train_data.length);
      setSmoteApplied(true);
    } else {
      executePreprocessing();
      setSmoteApplied(true);
    }
  };

  const classCounts = datasetState.target.class_counts || {};
  const chartData = Object.entries(classCounts).map(([cls, count]) => ({
    classe: cls,
    Avant: count,
    Apres:
      method === 'none' || method === 'class_weight'
        ? count
        : Math.max(count, Math.round(count * (cls === datasetState.target.minority_class ? 1 + samplingStrategy : 1)))
  }));

  const isImbalanced = datasetState.target.is_imbalanced || (datasetState.target.imbalance_ratio || 1) > 1.5;

  return (
    <div className="space-y-7 max-w-7xl mx-auto">
      <PageHeader
        meta={`Étape 05 · Gestion du Déséquilibre & SMOTE • Cible : ${datasetState.target.column_name || 'Aucune'}`}
        title="Déséquilibre des Classes & Resampling"
        subtitle="Sur-échantillonnez synthétiquement la classe minoritaire via SMOTE/SMOTENC ou activez la pondération des classes strictement sur le jeu d’entraînement."
        secondaryAction={{
          label: datasetState.processed_train_data ? 'Pipeline Prétraité ✓' : 'Prétraiter les données',
          onClick: executePreprocessing
        }}
        primaryAction={{
          label: smoteApplied ? 'Configuration Enregistrée ✓' : 'Appliquer sur le Train',
          icon: <Play className="w-4 h-4" />,
          disabled: !isClassification,
          onClick: handleApplySmote
        }}
      />

      {/* Exigence formelle : Remarque si le dataset est équilibré */}
      {isClassification && !isImbalanced && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-xs flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <strong>Remarque : Le dataset est équilibré</strong> (Ratio {datasetState.target.imbalance_ratio || 1}:1).
              <p className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80 mt-0.5">
                Aucun sur-échantillonnage n&apos;est nécessaire. Vous pouvez continuer directement vers la Cross-Validation avec la distribution originale.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActivePage('cross_validation')}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition-all cursor-pointer"
          >
            Passer à la Cross-Validation →
          </button>
        </div>
      )}

      {isRegression && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-300 text-xs flex items-center gap-3">
          <Info className="w-5 h-5 shrink-0" />
          <span>
            La tâche sélectionnée est une <strong>Régression</strong> ({datasetState.target.task_type}). L’algorithme SMOTE est conçu pour les classes discrètes et est automatiquement désactivé pour les cibles continues.
          </span>
        </div>
      )}

      {isUnsupervised && (
        <div className="p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-xs flex items-center gap-3">
          <Info className="w-5 h-5 shrink-0" />
          <span>
            Mode <strong>Non Supervisé</strong> actif : aucun label de classe n’est défini. SMOTE ne s’applique pas.
          </span>
        </div>
      )}

      {/* Main SMOTE Workbench */}
      <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 sm:p-7 shadow-sm space-y-6">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4 flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <span className="w-8 h-8 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400 font-bold flex items-center justify-center text-sm font-mono border border-blue-500/20">
              04
            </span>
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Stratégie de Rééquilibrage
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Règle absolue : Le rééchantillonnage s&apos;applique exclusivement sur les plis d&apos;entraînement.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-semibold border border-emerald-500/20">
            <ShieldCheck className="w-4 h-4" />
            <span>Anti-Leakage : Plis de Test Intacts</span>
          </div>
        </div>

        {/* Method selection */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[
            {
              id: 'smotenc',
              label: 'SMOTE-NC (Recommandé)',
              desc: 'Gère à la fois les variables continues et catégorielles nominales.',
              badge: 'Hybride'
            },
            {
              id: 'smote',
              label: 'SMOTE Standard',
              desc: 'Interpolation euclidienne linéaire k-NN sur variables numériques.',
              badge: 'Numérique'
            },
            {
              id: 'class_weight',
              label: 'Pondération (Class Weights)',
              desc: 'Ajuste la fonction de coût sans générer de points synthétiques.',
              badge: 'Algorithmique'
            },
            {
              id: 'none',
              label: 'Aucun (Distribution Brute)',
              desc: 'Conserve les fréquences de classe originales sans rééchantillonnage.',
              badge: 'Neutre'
            }
          ].map((m) => {
            const isSel = method === m.id;
            return (
              <div
                key={m.id}
                onClick={() => isClassification && setMethod(m.id as any)}
                className={`p-4 rounded-xl border-2 transition-all cursor-pointer flex flex-col justify-between ${
                  !isClassification
                    ? 'opacity-40 cursor-not-allowed'
                    : isSel
                    ? 'border-blue-600 bg-blue-500/5 shadow-sm'
                    : 'border-[var(--border-subtle)] hover:border-slate-300 dark:hover:border-slate-700 bg-[var(--bg-surface)]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1 mb-1.5">
                    <span className="text-xs font-bold text-[var(--text-primary)]">{m.label}</span>
                    <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${isSel ? 'bg-blue-600 text-white' : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'}`}>
                      {m.badge}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                    {m.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Parameters */}
        {(method === 'smote' || method === 'smotenc') && isClassification && (
          <div className="p-4 rounded-xl bg-[var(--bg-elevated)]/40 border border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-[var(--text-primary)]">
                  Ratio de sur-échantillonnage (Sampling Strategy) : <span className="font-mono text-blue-600 dark:text-blue-400">{samplingStrategy.toFixed(2)}</span>
                </label>
                <span className="text-[10px] font-mono text-[var(--text-muted)]">
                  {samplingStrategy === 1.0 ? 'Équilibre 1:1 parfait' : `${Math.round(samplingStrategy * 100)}% de la classe maj.`}
                </span>
              </div>
              <input
                type="range"
                min={0.2}
                max={1.0}
                step={0.05}
                value={samplingStrategy}
                onChange={(e) => setSamplingStrategy(Number(e.target.value))}
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-[var(--text-primary)]">
                  Voisins k-NN (k_neighbors) : <span className="font-mono text-blue-600 dark:text-blue-400">{kNeighbors}</span>
                </label>
                <span className="text-[10px] font-mono text-[var(--text-muted)]">Défaut: 5</span>
              </div>
              <input
                type="range"
                min={2}
                max={15}
                step={1}
                value={kNeighbors}
                onChange={(e) => setKNeighbors(Number(e.target.value))}
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>
          </div>
        )}

        {/* Visual Distribution Chart */}
        {isClassification && (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/20 p-5 space-y-3">
            <h4 className="text-xs font-bold text-[var(--text-primary)]">
              Simulation de la Répartition des Classes (Train)
            </h4>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                  <XAxis dataKey="classe" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      borderRadius: '8px',
                      fontSize: '11px'
                    }}
                  />
                  <Bar dataKey="Avant" name="Effectif Initial" fill="#94A3B8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Apres" name="Effectif après Rééquilibrage" fill="#2563EB" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {smoteApplied && syntheticCount > 0 && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs flex items-center justify-between">
                <span>
                  ✓ <strong>{syntheticCount}</strong> exemples synthétiques générés avec succès sur le jeu d&apos;entraînement.
                </span>
                <button
                  type="button"
                  onClick={() => setActivePage('cross_validation')}
                  className="font-bold underline cursor-pointer"
                >
                  Passer à la Cross-Validation →
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Bottom Navigation */}
      <div className="pt-6 border-t border-[var(--border-subtle)] flex items-center justify-between flex-wrap gap-4">
        <button
          type="button"
          onClick={() => setActivePage('missing_values')}
          className="px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          ← Retour à Cleaning & Prep
        </button>

        <button
          type="button"
          onClick={() => setActivePage('cross_validation')}
          className="inline-flex items-center gap-2.5 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-600/20 hover:shadow-blue-600/30 transition-all cursor-pointer"
        >
          <span>Continuer vers Cross-Validation</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
export default SmoteModulePage;
