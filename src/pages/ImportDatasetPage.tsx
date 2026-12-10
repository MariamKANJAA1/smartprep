/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import {
  Upload,
  FileSpreadsheet,
  ArrowRight,
  Brain,
  Layers,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { PRELOADED_DATASETS } from '../engine/datasets';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { PageHeader } from '../components/ui/PageHeader';
import { ErrorState } from '../components/ui/ErrorState';
import { LoadingState } from '../components/ui/LoadingState';
import { TaskType } from '../types/data';

const ROWS_PER_PAGE = 10;

export const ImportDatasetPage: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [previewPage, setPreviewPage] = useState(0);

  const {
    datasetState,
    importCustomFile,
    loadPreloadedDataset,
    selectTargetColumn,
    setLearningAndTaskType,
    uploadError,
    isProcessing,
    setActivePage
  } = useWorkspaceStore();

  const handleFiles = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setPreviewPage(0);
    await importCustomFile(file);
  };

  const handleLoadPreloaded = (id: string) => {
    setPreviewPage(0);
    loadPreloadedDataset(id);
  };

  // State derived from datasetState
  const currentLearningType: 'supervised' | 'unsupervised' =
    datasetState?.target.learning_type ||
    (datasetState?.target.column_name ? 'supervised' : 'unsupervised');

  const currentTaskType: TaskType = datasetState?.target.task_type || 'classification_binary';
  const targetCol = datasetState?.target.column_name || '';
  const targetFeature = targetCol && datasetState ? datasetState.features[targetCol] : undefined;

  // Validation logic
  const isSupervised = currentLearningType === 'supervised';
  const isTargetSelected = !isSupervised || Boolean(targetCol && targetCol.trim() !== '');

  // Compatibility check between target and task
  let compatibilityWarning: string | null = null;
  if (isSupervised && targetFeature) {
    const isNum = targetFeature.detected_type.startsWith('numeric');
    const isCat = targetFeature.detected_type.startsWith('categorical') || targetFeature.detected_type === 'binary';
    const isRegTask = currentTaskType === 'regression' || currentTaskType.startsWith('regression_');
    const isClfTask = currentTaskType.startsWith('classification');

    if (isRegTask && isCat) {
      compatibilityWarning = `Attention : '${targetCol}' est de type qualitatif (${targetFeature.detected_type}) alors qu'une tâche de régression est choisie. Une variable numérique continue est fortement conseillée.`;
    } else if (isClfTask && isNum && (targetFeature.numeric_stats?.unique_count || 0) > 25) {
      compatibilityWarning = `Attention : '${targetCol}' possède ${targetFeature.numeric_stats?.unique_count} valeurs numériques continues distinctes. Pour une classification, un nombre restreint de classes est attendu.`;
    }
  }

  const canProceed = Boolean(datasetState && isTargetSelected);

  // Pagination for preview table
  const totalRows = datasetState?.raw_data.length || 0;
  const totalPages = Math.ceil(totalRows / ROWS_PER_PAGE);
  const startRowIdx = previewPage * ROWS_PER_PAGE;
  const endRowIdx = Math.min(startRowIdx + ROWS_PER_PAGE, totalRows);
  const currentRows = datasetState?.raw_data.slice(startRowIdx, endRowIdx) || [];

  return (
    <div className="space-y-7 max-w-7xl mx-auto">
      <PageHeader
        meta="Module 01 · Ingestion & Cadrage de l'Apprentissage"
        title="Importation & Configuration"
        subtitle="Importez vos données tabulaires (.csv, .xlsx, .json), définissez explicitement le type d'apprentissage et configurez votre variable cible."
      />

      {/* =========================================================================
          ÉTAPE 1 — IMPORTER UN DATASET (CSV, EXCEL, JSON)
          ========================================================================= */}
      <section className="relative overflow-hidden rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-xs">
        <div className="p-6 sm:p-7 border-b border-[var(--border-subtle)] flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <span className="w-8 h-8 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400 font-bold flex items-center justify-center text-sm font-mono border border-blue-500/20">
              01
            </span>
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Étape 1 — Importer un dataset
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Formats acceptés : CSV, Excel (.xlsx, .xls), JSON • Limite : 50 Mo
              </p>
            </div>
          </div>

          {datasetState && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-semibold">
              <CheckCircle2 className="w-4 h-4" />
              <span>Dataset actif chargé</span>
            </div>
          )}
        </div>

        <div className="p-6 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Dropzone */}
          <div className="lg:col-span-7 space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                handleFiles(e.dataTransfer.files);
              }}
              className={`rounded-2xl p-8 sm:p-10 text-center border-2 border-dashed transition-all relative ${
                isDragging
                  ? 'border-blue-500 bg-blue-500/5'
                  : 'border-[var(--border-subtle)] hover:border-blue-500/40 bg-[var(--bg-elevated)]/40'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.tsv,.xlsx,.xls,.json"
                onChange={(e) => handleFiles(e.target.files)}
                className="sr-only"
                id="dataset-file-input"
              />
              <div className="w-14 h-14 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center mx-auto text-blue-600 dark:text-blue-400 mb-4 shadow-xs">
                <Upload className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                Déposez votre fichier CSV ou Excel ici
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-1.5 max-w-sm mx-auto leading-relaxed">
                Glissez-déposez un fichier tabulaire ou parcourez votre ordinateur.
              </p>
              <div className="mt-5">
                <label
                  htmlFor="dataset-file-input"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer shadow-md shadow-blue-600/20 transition-all"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>{isProcessing ? 'Lecture en cours...' : 'Sélectionner un fichier'}</span>
                </label>
              </div>
            </div>

            {isProcessing && (
              <LoadingState
                label="Lecture et profilage en mémoire..."
                detail="Calcul des statistiques descriptives et inférence des colonnes."
              />
            )}

            {uploadError && (
              <ErrorState title="Erreur lors de l'importation" message={uploadError} />
            )}
          </div>

          {/* Quick Demo Datasets */}
          <div className="lg:col-span-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/30 p-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[var(--border-subtle)]">
              <span className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500" />
                Jeux de données d’exemple
              </span>
              <span className="text-[10px] text-[var(--text-muted)] font-mono">1-Clic</span>
            </div>
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {PRELOADED_DATASETS.map((ds) => {
                const active = datasetState?.name === ds.name;
                return (
                  <button
                    key={ds.id}
                    type="button"
                    onClick={() => handleLoadPreloaded(ds.id)}
                    className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                      active
                        ? 'bg-blue-500/10 border-blue-500 text-[var(--text-primary)] shadow-xs'
                        : 'border-[var(--border-subtle)] hover:bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold truncate text-[var(--text-primary)]">
                        {ds.name}
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] text-blue-500 border border-[var(--border-subtle)]">
                        {ds.taskType}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                      {ds.domain} • Cible recommandée : {ds.recommendedTarget}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          APERÇU DES DONNÉES DU DATASET AVEC PAGINATION PAR 10 LIGNES
          ========================================================================= */}
      {datasetState && (
        <section className="relative rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 sm:p-7 shadow-xs space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3 border-b border-[var(--border-subtle)] pb-4">
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                Aperçu des données du dataset
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Feuilletez l&apos;intégralité des observations par tranches de 10 lignes.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs font-mono text-[var(--text-secondary)] bg-[var(--bg-elevated)] px-3 py-1 rounded-lg border border-[var(--border-subtle)]">
                Lignes {startRowIdx + 1} à {endRowIdx} sur {totalRows}
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPreviewPage((p) => Math.max(0, p - 1))}
                  disabled={previewPage === 0}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    previewPage === 0
                      ? 'text-[var(--text-muted)] bg-[var(--bg-elevated)] opacity-40 cursor-not-allowed border border-transparent'
                      : 'text-[var(--text-primary)] bg-[var(--bg-elevated)] hover:bg-[var(--border-subtle)] border border-[var(--border-subtle)] cursor-pointer'
                  }`}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Lignes précédentes</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPreviewPage((p) => Math.min(totalPages - 1, p + 1))}
                  disabled={previewPage >= totalPages - 1}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    previewPage >= totalPages - 1
                      ? 'text-[var(--text-muted)] bg-[var(--bg-elevated)] opacity-40 cursor-not-allowed border border-transparent'
                      : 'text-[var(--text-primary)] bg-[var(--bg-elevated)] hover:bg-[var(--border-subtle)] border border-[var(--border-subtle)] cursor-pointer'
                  }`}
                >
                  <span>Afficher les 10 lignes suivantes</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto border border-[var(--border-subtle)] rounded-xl">
            <table className="w-full text-xs tabular-nums">
              <thead>
                <tr className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                  <th className="py-2.5 px-3 text-left font-mono text-[11px] text-[var(--text-muted)] w-12">
                    #
                  </th>
                  {datasetState.headers.map((h) => {
                    const isTargetCol = h === datasetState.target.column_name;
                    return (
                      <th
                        key={h}
                        className={`py-2.5 px-3.5 text-left font-semibold whitespace-nowrap ${
                          isTargetCol
                            ? 'text-blue-600 dark:text-blue-400 bg-blue-500/10'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span>{h}</span>
                          {isTargetCol && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] bg-blue-600 text-white font-mono">
                              Cible
                            </span>
                          )}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {currentRows.map((row, rIdx) => {
                  const actualRowNumber = startRowIdx + rIdx + 1;
                  return (
                    <tr
                      key={rIdx}
                      className="border-b border-[var(--border-subtle)] last:border-b-0 hover:bg-[var(--bg-elevated)]/30 transition-colors"
                    >
                      <td className="py-2 px-3 font-mono text-[11px] text-[var(--text-muted)] bg-[var(--bg-elevated)]/20">
                        {actualRowNumber}
                      </td>
                      {datasetState.headers.map((h) => {
                        const val = row[h];
                        const isTargetCol = h === datasetState.target.column_name;
                        return (
                          <td
                            key={h}
                            className={`py-2 px-3.5 whitespace-nowrap font-mono ${
                              isTargetCol
                                ? 'bg-blue-500/5 font-semibold text-blue-700 dark:text-blue-300'
                                : 'text-[var(--text-primary)]'
                            }`}
                          >
                            {val === null || val === undefined || val === '' ? (
                              <span className="text-rose-500 italic">NaN</span>
                            ) : (
                              String(val)
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* =========================================================================
          ÉTAPE 2 — CHOISISSEZ LE TYPE D'APPRENTISSAGE
          ========================================================================= */}
      {datasetState && (
        <section className="relative rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 sm:p-7 shadow-xs space-y-6">
          <div className="flex items-center gap-3">
            <span className="w-8 h-8 rounded-xl bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 font-bold flex items-center justify-center text-sm font-mono border border-indigo-500/20">
              02
            </span>
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Étape 2 — Choisissez le type d’apprentissage
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Veuillez choisir le type d’apprentissage correspondant à votre objectif Machine Learning. Cette sélection permettra d’adapter les étapes suivantes à votre problème.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* OPTION A: Apprentissage supervisé */}
            <div
              onClick={() => {
                if (currentLearningType !== 'supervised') {
                  setLearningAndTaskType('supervised', 'classification_binary');
                }
              }}
              className={`p-5 rounded-2xl border-2 transition-all cursor-pointer relative flex flex-col justify-between ${
                currentLearningType === 'supervised'
                  ? 'border-blue-600 bg-blue-500/5 shadow-md shadow-blue-500/10'
                  : 'border-[var(--border-subtle)] hover:border-slate-300 dark:hover:border-slate-700 bg-[var(--bg-surface)]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
                      <Brain className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[var(--text-primary)]">
                        A. Apprentissage supervisé
                      </h3>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        Prédiction guidée par une variable cible (Target)
                      </span>
                    </div>
                  </div>
                  <input
                    type="radio"
                    name="learning_type"
                    checked={currentLearningType === 'supervised'}
                    onChange={() => {}}
                    className="accent-blue-600 w-4 h-4 cursor-pointer"
                  />
                </div>

                <p className="text-xs text-[var(--text-secondary)] leading-relaxed mb-4">
                  Le dataset contient une variable à prédire. Choisissez la sous-tâche exacte :
                </p>

                {/* Sous-tâches supervisées */}
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider font-mono">
                    Classification
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      { id: 'classification_binary', label: 'Classification binaire', desc: '2 modalités distinctes' },
                      { id: 'classification_multiclass', label: 'Classification multiclasse', desc: '3 classes ou plus' }
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setLearningAndTaskType('supervised', t.id as TaskType);
                        }}
                        className={`p-2.5 rounded-xl border text-left transition-all text-xs cursor-pointer ${
                          currentLearningType === 'supervised' && currentTaskType === t.id
                            ? 'bg-blue-600 text-white border-blue-600 font-semibold shadow-xs'
                            : 'border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                        }`}
                      >
                        <div className="font-semibold">{t.label}</div>
                        <div className={`text-[10px] mt-0.5 ${currentLearningType === 'supervised' && currentTaskType === t.id ? 'text-blue-100' : 'text-[var(--text-muted)]'}`}>
                          {t.desc}
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider font-mono pt-2">
                    Régression
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {[
                      { id: 'regression_linear', label: 'Régression linéaire', desc: 'Relations linéaires' },
                      { id: 'regression_nonlinear', label: 'Régression non linéaire', desc: 'Arbres, non-linéaire' },
                      { id: 'regression_multiple', label: 'Régression multiple', desc: 'Prédicteurs multiples' }
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setLearningAndTaskType('supervised', t.id as TaskType);
                        }}
                        className={`p-2 rounded-xl border text-left transition-all text-xs cursor-pointer ${
                          currentLearningType === 'supervised' && currentTaskType === t.id
                            ? 'bg-blue-600 text-white border-blue-600 font-semibold shadow-xs'
                            : 'border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                        }`}
                      >
                        <div className="font-semibold">{t.label}</div>
                        <div className={`text-[10px] mt-0.5 ${currentLearningType === 'supervised' && currentTaskType === t.id ? 'text-blue-100' : 'text-[var(--text-muted)]'}`}>
                          {t.desc}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* OPTION B: Apprentissage non supervisé */}
            <div
              onClick={() => setLearningAndTaskType('unsupervised')}
              className={`p-5 rounded-2xl border-2 transition-all cursor-pointer relative flex flex-col justify-between ${
                currentLearningType === 'unsupervised'
                  ? 'border-indigo-600 bg-indigo-500/5 shadow-md shadow-indigo-500/10'
                  : 'border-[var(--border-subtle)] hover:border-slate-300 dark:hover:border-slate-700 bg-[var(--bg-surface)]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
                      <Layers className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[var(--text-primary)]">
                        B. Apprentissage non supervisé
                      </h3>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        Aucun target requis • Clustering & Réduction de dimension
                      </span>
                    </div>
                  </div>
                  <input
                    type="radio"
                    name="learning_type"
                    checked={currentLearningType === 'unsupervised'}
                    onChange={() => {}}
                    className="accent-indigo-600 w-4 h-4 cursor-pointer"
                  />
                </div>

                <p className="text-xs text-[var(--text-secondary)] leading-relaxed mb-4">
                  Dans ce mode, vous explorez la géométrie des données, découvrez des patterns cachés, effectuez des segmentations (K-Means, PCA) ou de la détection d’anomalies sans variable cible.
                </p>

                <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/10 p-3.5 space-y-2 text-xs">
                  <div className="font-semibold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Propriétés du mode Non Supervisé</span>
                  </div>
                  <ul className="text-[11px] text-[var(--text-secondary)] space-y-1 pl-4 list-disc">
                    <li>Toutes les variables sont traitées comme des descripteurs / features.</li>
                    <li>SMOTE est automatiquement désactivé (aucun label à rééquilibrer).</li>
                    <li>Prétraitement complet disponible : imputation, encodage et scaling sur l&apos;ensemble de la matrice.</li>
                  </ul>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                Sélectionnez cette option si votre objectif est l&apos;analyse descriptive ou le clustering.
              </div>
            </div>
          </div>
        </section>
      )}

      {/* =========================================================================
          ÉTAPE 3 — SÉLECTIONNEZ VOTRE VARIABLE CIBLE (TARGET)
          Strictement réservé au mode supervisé, placé APRÈS l'Étape 2
          ========================================================================= */}
      {datasetState && isSupervised && (
        <section className="relative rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 sm:p-7 shadow-xs space-y-5">
          <div className="flex items-center gap-3">
            <span className="w-8 h-8 rounded-xl bg-emerald-600/10 text-emerald-600 dark:text-emerald-400 font-bold flex items-center justify-center text-sm font-mono border border-emerald-500/20">
              03
            </span>
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Étape 3 — Sélectionnez votre variable cible (Target)
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Veuillez choisir la colonne que vous souhaitez prédire. Cette variable sera utilisée comme cible pour votre problème de Machine Learning.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Target Selector */}
            <div className="lg:col-span-5 space-y-3">
              <label htmlFor="target-select-main" className="block text-xs font-semibold text-[var(--text-primary)]">
                Colonne cible :
              </label>
              <select
                id="target-select-main"
                value={targetCol}
                onChange={(e) => selectTargetColumn(e.target.value)}
                className="w-full bg-[var(--bg-elevated)] border-2 border-[var(--border-strong)] focus:border-blue-600 rounded-xl px-4 py-3 text-sm font-bold text-[var(--text-primary)] cursor-pointer outline-none transition-all"
              >
                <option value="">-- Sélectionnez la variable cible --</option>
                {datasetState.headers.map((h) => {
                  const feat = datasetState.features[h];
                  return (
                    <option key={h} value={h}>
                      {h} ({feat?.detected_type || 'variable'})
                    </option>
                  );
                })}
              </select>

              {!targetCol && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400 text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Veuillez désigner la variable cible pour finaliser la configuration supervisée.
                  </span>
                </div>
              )}

              {compatibilityWarning && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-400 text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{compatibilityWarning}</span>
                </div>
              )}
            </div>

            {/* Target Statistics Card */}
            {targetFeature && (
              <div className="lg:col-span-7 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">Profil statistique</span>
                    <h3 className="text-sm font-bold text-[var(--text-primary)] mt-0.5">
                      Variable cible : <span className="text-blue-600 dark:text-blue-400">{targetCol}</span>
                    </h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 text-xs font-mono font-semibold">
                    {targetFeature.detected_type}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                    <span className="text-[10px] text-[var(--text-muted)] block">Modalités uniques</span>
                    <span className="text-sm font-bold font-mono text-[var(--text-primary)] block mt-0.5">
                      {targetFeature.common_stats.unique_count}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                    <span className="text-[10px] text-[var(--text-muted)] block">Manquants</span>
                    <span className="text-sm font-bold font-mono text-amber-500 block mt-0.5">
                      {targetFeature.common_stats.missing_count} ({targetFeature.common_stats.missing_percentage}%)
                    </span>
                  </div>
                  {targetFeature.numeric_stats ? (
                    <>
                      <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                        <span className="text-[10px] text-[var(--text-muted)] block">Moyenne / Médiane</span>
                        <span className="text-xs font-bold font-mono text-[var(--text-primary)] block mt-0.5">
                          {targetFeature.numeric_stats.mean.toFixed(2)} / {targetFeature.numeric_stats.median.toFixed(2)}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                        <span className="text-[10px] text-[var(--text-muted)] block">Étendue [Min - Max]</span>
                        <span className="text-xs font-bold font-mono text-[var(--text-primary)] block mt-0.5">
                          {targetFeature.numeric_stats.min} - {targetFeature.numeric_stats.max}
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                        <span className="text-[10px] text-[var(--text-muted)] block">Mode majoritaire</span>
                        <span className="text-xs font-bold font-mono text-[var(--text-primary)] block mt-0.5 truncate">
                          {targetFeature.categorical_stats?.mode || '—'}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                        <span className="text-[10px] text-[var(--text-muted)] block">Ratio déséquilibre</span>
                        <span className="text-xs font-bold font-mono text-indigo-500 block mt-0.5">
                          {datasetState.target.imbalance_ratio}:1 ({datasetState.target.imbalance_severity})
                        </span>
                      </div>
                    </>
                  )}
                </div>

                <p className="text-xs text-[var(--text-secondary)] italic bg-[var(--bg-surface)] p-3 rounded-xl border border-[var(--border-subtle)]">
                  {datasetState.target.recommendation}
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* =========================================================================
          BOUTON DE VALIDATION STRICTEMENT AU BAS DE LA PAGE IMPORT
          ========================================================================= */}
      {datasetState && (
        <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-end">
          <button
            type="button"
            disabled={!canProceed}
            onClick={() => setActivePage('dashboard')}
            className={`inline-flex items-center gap-2.5 px-7 py-3 rounded-xl text-sm font-bold shadow-lg transition-all cursor-pointer ${
              canProceed
                ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-600/25 hover:shadow-blue-600/35 hover:-translate-y-0.5'
                : 'bg-slate-300 dark:bg-slate-800 text-slate-400 cursor-not-allowed shadow-none'
            }`}
          >
            <span>Valider et accéder à l’EDA</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
