/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Tab 1: Importation & Configuration (TP 4)
 */

import React, { useRef, useState } from 'react';
import {
  Upload,
  FileSpreadsheet,
  ArrowRight,
  Shield,
  Layers,
  Sliders,
  CheckCircle2,
  AlertTriangle,
  Info,
  HelpCircle,
  Sparkles,
  BarChart2,
  RefreshCw
} from 'lucide-react';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { PRELOADED_DATASETS } from '../../engine/datasets';
import { PageHeader } from '../ui/PageHeader';
import { ChartCard } from '../ui/ChartCard';
import { StatCard } from '../ui/StatCard';
import { ErrorState } from '../ui/ErrorState';
import { LoadingState } from '../ui/LoadingState';

export const TabImportConfig: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const {
    datasetState,
    importCustomFile,
    loadPreloadedDataset,
    selectTargetColumn,
    uploadError,
    isProcessing,
    setActivePage,
    setSplitConfig,
    showToast
  } = useWorkspaceStore();

  // Local state for learning mode and advanced configuration
  const [learningMode, setLearningMode] = useState<'supervised' | 'unsupervised'>(
    datasetState?.target?.column_name ? 'supervised' : 'supervised'
  );
  const [taskOverride, setTaskOverride] = useState<string>(
    datasetState?.target?.task_type || 'classification_binary'
  );
  const [testSize, setTestSize] = useState<number>(0.2);
  const [randomState, setRandomState] = useState<number>(42);
  const [stratify, setStratify] = useState<boolean>(true);

  const handleFiles = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    const ok = await importCustomFile(file);
    if (ok) {
      showToast({
        type: 'success',
        title: 'Fichier importé avec succès',
        detail: `${file.name} (${(file.size / 1024).toFixed(1)} Ko)`
      });
    }
  };

  const handleTargetChange = (colName: string) => {
    selectTargetColumn(colName);
    showToast({
      type: 'info',
      title: 'Variable cible modifiée',
      detail: `Cible sélectionnée : ${colName}`
    });
  };

  const currentTarget = datasetState?.target?.column_name || '';
  const targetFeature = currentTarget && datasetState?.features[currentTarget];

  // Imbalance computation for target
  const classCounts = datasetState?.target?.class_counts || {};
  const classPercentages = datasetState?.target?.class_percentages || {};
  const classKeys = Object.keys(classCounts);
  const countValues = Object.values(classCounts);
  const maxCount = countValues.length ? Math.max(...countValues) : 0;
  const minCount = countValues.length ? Math.min(...countValues) : 1;
  const imbalanceRatio = minCount > 0 ? (maxCount / minCount).toFixed(1) : '1.0';
  const isImbalanced = Number(imbalanceRatio) >= 5.0 && classKeys.length >= 2;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <PageHeader
        meta="Onglet 1 / 4 · Importation & Configuration du Projet ML"
        title="Importation & Définition du Contexte"
        subtitle="Importez votre jeu de données tabulaire (CSV, Excel XLS/XLSX, JSON), définissez le type d'apprentissage (supervisé ou non supervisé) et configurez la variable cible."
        primaryAction={
          datasetState
            ? {
                label: "Continuer vers l'Analyse EDA",
                icon: <ArrowRight className="w-3.5 h-3.5" />,
                onClick: () => setActivePage('eda')
              }
            : undefined
        }
      />

      {/* SECTION 1: IMPORTATION DU FICHIER */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold tracking-wide uppercase text-[var(--text-muted)] flex items-center gap-2">
            <Upload className="w-4 h-4 text-[var(--accent-primary)]" />
            1. Source des données
          </h2>
          {datasetState && (
            <span className="text-xs text-[var(--status-success)] font-medium flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Fichier chargé : {datasetState.name}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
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
              className={`dw-surface rounded-xl p-8 sm:p-10 text-center border-dashed transition-all ${
                isDragging
                  ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] ring-2 ring-[var(--accent-primary)]/20'
                  : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.tsv,.txt,.xlsx,.xls,.json"
                onChange={(e) => handleFiles(e.target.files)}
                className="sr-only"
                id="dataset-file-input"
              />
              <div className="w-12 h-12 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center mx-auto text-[var(--accent-primary)] mb-4 shadow-sm">
                <Upload className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                Glissez-déposez votre fichier ici
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-1.5 max-w-md mx-auto leading-relaxed">
                Formats acceptés : <strong className="text-[var(--text-primary)]">CSV, Excel (.xlsx, .xls), TSV, JSON</strong>.
                Taille maximale : <strong className="text-[var(--text-primary)]">50 Mo</strong>.
              </p>
              <div className="mt-5">
                <label
                  htmlFor="dataset-file-input"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold dw-accent-gradient text-white hover:opacity-95 cursor-pointer shadow-md transition-transform active:scale-95"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>{isProcessing ? 'Analyse du fichier...' : 'Parcourir mes fichiers'}</span>
                </label>
              </div>
            </div>

            {isProcessing && (
              <LoadingState
                label="Lecture et profilage statistique en cours..."
                detail="Détection des types, calcul des valeurs manquantes et préparation des structures."
              />
            )}

            {uploadError && (
              <ErrorState
                title="Erreur lors de la lecture du fichier"
                message={uploadError}
              />
            )}
          </div>

          {/* Preloaded Demo Datasets */}
          <ChartCard
            title="Datasets de démonstration"
            subtitle="Explorez immédiatement un cas réel ou reproduisez les exigences du TP"
            className="lg:col-span-5"
          >
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {PRELOADED_DATASETS.map((ds) => {
                const active = datasetState?.name === ds.name;
                return (
                  <button
                    key={ds.id}
                    type="button"
                    onClick={() => {
                      loadPreloadedDataset(ds.id);
                      showToast({
                        type: 'success',
                        title: 'Dataset de démonstration chargé',
                        detail: ds.name
                      });
                    }}
                    className={`w-full text-left p-3 rounded-lg border transition-all cursor-pointer ${
                      active
                        ? 'bg-[var(--bg-elevated)] border-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)]'
                        : 'border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--text-primary)] truncate">
                        {ds.name}
                      </span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[var(--bg-surface)] text-[var(--accent-cyan)] border border-[var(--border-subtle)] shrink-0">
                        {ds.taskType}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-1 truncate">
                      {ds.domain} · Cible : <strong className="text-[var(--text-secondary)]">{ds.recommendedTarget}</strong>
                    </div>
                  </button>
                );
              })}
            </div>
          </ChartCard>
        </div>
      </section>

      {/* SECTION 2: APERÇU ET STATISTIQUES IMMÉDIATES */}
      {datasetState && (
        <section className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <StatCard
              label="Nombre de lignes"
              value={datasetState.total_rows.toLocaleString('fr-FR')}
              detail={`Format : ${datasetState.file_format}`}
              icon={<Layers className="w-4 h-4 text-[var(--accent-cyan)]" />}
            />
            <StatCard
              label="Nombre de colonnes"
              value={datasetState.total_columns}
              detail={`${Object.values(datasetState.features).filter((f) => f.detected_type.startsWith('num')).length} numériques`}
              icon={<Sliders className="w-4 h-4 text-[var(--accent-violet)]" />}
            />
            <StatCard
              label="Valeurs manquantes"
              value={`${datasetState.missing_percentage}%`}
              detail={`${datasetState.total_missing} cellules nulles`}
              status={datasetState.missing_percentage > 5 ? 'warning' : 'success'}
              icon={<AlertTriangle className="w-4 h-4" />}
            />
            <StatCard
              label="Score de santé"
              value={`${datasetState.quality_score}/100`}
              detail={`${datasetState.duplicate_rows} doublon(s)`}
              status={datasetState.quality_score > 75 ? 'success' : 'warning'}
              icon={<Shield className="w-4 h-4 text-[var(--status-success)]" />}
            />
          </div>

          {/* SECTION 3: CONFIGURATION DU TYPE D'APPRENTISSAGE */}
          <ChartCard
            title="Configuration du Problème Machine Learning"
            subtitle="Indiquez si votre étude relève de l'apprentissage supervisé (avec variable cible) ou non supervisé"
          >
            <div className="space-y-6 pt-2">
              {/* Radio Group : Supervised vs Unsupervised */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label
                  className={`p-4 rounded-xl border cursor-pointer transition-all flex items-start gap-3.5 ${
                    learningMode === 'supervised'
                      ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] ring-1 ring-[var(--accent-primary)]/40'
                      : 'border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]/40'
                  }`}
                >
                  <input
                    type="radio"
                    name="learning_mode"
                    value="supervised"
                    checked={learningMode === 'supervised'}
                    onChange={() => setLearningMode('supervised')}
                    className="mt-1 text-[var(--accent-primary)] focus:ring-[var(--accent-primary)]"
                  />
                  <div>
                    <span className="text-sm font-bold text-[var(--text-primary)] block">
                      Apprentissage Supervisé (Supervised Learning)
                    </span>
                    <span className="text-xs text-[var(--text-muted)] mt-1 block leading-relaxed">
                      Prédiction d'une variable cible (Target) : Classification binaire, multiclasse ou Régression.
                      Permet la séparation X / y et le split Train/Test anti-fuite.
                    </span>
                  </div>
                </label>

                <label
                  className={`p-4 rounded-xl border cursor-pointer transition-all flex items-start gap-3.5 ${
                    learningMode === 'unsupervised'
                      ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] ring-1 ring-[var(--accent-primary)]/40'
                      : 'border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]/40'
                  }`}
                >
                  <input
                    type="radio"
                    name="learning_mode"
                    value="unsupervised"
                    checked={learningMode === 'unsupervised'}
                    onChange={() => {
                      setLearningMode('unsupervised');
                      selectTargetColumn('');
                    }}
                    className="mt-1 text-[var(--accent-primary)] focus:ring-[var(--accent-primary)]"
                  />
                  <div>
                    <span className="text-sm font-bold text-[var(--text-primary)] block">
                      Apprentissage Non Supervisé (Unsupervised Learning)
                    </span>
                    <span className="text-xs text-[var(--text-muted)] mt-1 block leading-relaxed">
                      Clustering, détection d'anomalies, réduction de dimensionnalité.
                      Aucune variable cible requise : toutes les variables éligibles sont traitées comme features.
                    </span>
                  </div>
                </label>
              </div>

              {/* Si SUPERVISÉ : Sélection et Détection de la Cible */}
              {learningMode === 'supervised' && (
                <div className="p-5 rounded-xl bg-[var(--bg-elevated)]/50 border border-[var(--border-subtle)] space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {/* Dropdown Colonne Cible */}
                    <div>
                      <label htmlFor="target-select-main" className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">
                        Sélectionner la Variable Cible (Target) <span className="text-[var(--status-error)]">*</span>
                      </label>
                      <select
                        id="target-select-main"
                        value={currentTarget}
                        onChange={(e) => handleTargetChange(e.target.value)}
                        className="w-full bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg px-3 py-2 text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                      >
                        <option value="" disabled>-- Choisissez une colonne --</option>
                        {datasetState.headers.map((col) => (
                          <option key={col} value={col}>
                            {col} ({datasetState.features[col]?.detected_type || 'variable'})
                          </option>
                        ))}
                      </select>
                      <span className="text-[11px] text-[var(--text-muted)] mt-1 block">
                        La cible sera exclue des étapes de transformation réservées aux features explicatives X.
                      </span>
                    </div>

                    {/* Type de problème détecté & Vérification utilisateur */}
                    <div>
                      <label htmlFor="task-override-select" className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">
                        Type de Problème Machine Learning
                      </label>
                      <select
                        id="task-override-select"
                        value={taskOverride}
                        onChange={(e) => setTaskOverride(e.target.value)}
                        className="w-full bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg px-3 py-2 text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                      >
                        <option value="classification_binary">Classification Binaire (2 classes)</option>
                        <option value="classification_multiclass">Classification Multiclasse (&gt; 2 classes)</option>
                        <option value="regression_linear">Régression Linéaire (Variable continue)</option>
                        <option value="regression_multilinear">Régression Multi-Linéaire</option>
                        <option value="regression_nonlinear">Régression Non-Linéaire</option>
                      </select>
                      <span className="text-[11px] text-[var(--text-muted)] mt-1 block">
                        Vérifiez la nature du problème : une cible numérique discrète peut être une classification !
                      </span>
                    </div>
                  </div>

                  {/* Analyse du déséquilibre si classification */}
                  {currentTarget && classKeys.length > 0 && (
                    <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                          <BarChart2 className="w-3.5 h-3.5 text-[var(--accent-cyan)]" />
                          Distribution des classes de la variable cible ({currentTarget}) :
                        </span>
                        {isImbalanced ? (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[var(--status-error)]/10 text-[var(--status-error)] border border-[var(--status-error)]/20 flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            Déséquilibre majeur détecté (Ratio {imbalanceRatio} : 1)
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[var(--status-success)]/10 text-[var(--status-success)] border border-[var(--status-success)]/20 flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            Distribution équilibrée
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {classKeys.map((cls) => (
                          <div key={cls} className="p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            <span className="text-[10px] text-[var(--text-muted)] block truncate">Classe : {cls}</span>
                            <span className="text-xs font-bold text-[var(--text-primary)] font-mono">
                              {classCounts[cls]} obs. ({classPercentages[cls]}%)
                            </span>
                          </div>
                        ))}
                      </div>

                      {isImbalanced && (
                        <div className="p-3 rounded-lg bg-[var(--status-warning)]/10 border border-[var(--status-warning)]/20 text-xs text-[var(--text-primary)] flex items-start gap-2">
                          <Info className="w-4 h-4 text-[var(--status-warning)] shrink-0 mt-0.5" />
                          <span>
                            <strong>Recommandation Anti-Biais :</strong> Un fort déséquilibre est présent.
                            Une stratégie de rééchantillonnage (SMOTE / SMOTENC) ou des poids de classes (class_weight)
                            vous seront automatiquement proposés dans l'onglet Exécution & Export.
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Si NON-SUPERVISÉ */}
              {learningMode === 'unsupervised' && (
                <div className="p-4 rounded-xl bg-[var(--bg-elevated)]/40 border border-[var(--border-subtle)] text-xs text-[var(--text-muted)] flex items-center gap-3">
                  <CheckCircle2 className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                  <span>
                    Le mode non supervisé est actif. L'ensemble des {datasetState.total_columns} variables sera exploré
                    pour les corrélations, la détection des clusters et le prétraitement sans étiquette cible.
                  </span>
                </div>
              )}

              {/* SECTION 4: PARAMÈTRES COMPLÉMENTAIRES (SPLIT) */}
              <div className="pt-4 border-t border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="test-size-range" className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                    Taille du jeu de test (Test Size) : <strong className="font-mono text-[var(--accent-primary)]">{Math.round(testSize * 100)}%</strong>
                  </label>
                  <input
                    id="test-size-range"
                    type="range"
                    min="0.1"
                    max="0.4"
                    step="0.05"
                    value={testSize}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      setTestSize(val);
                      setSplitConfig({ train_split: 1 - val });
                    }}
                    className="w-full accent-[var(--accent-primary)] cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-[var(--text-muted)] mt-0.5">
                    <span>10%</span>
                    <span>20% (recommandé)</span>
                    <span>40%</span>
                  </div>
                </div>

                <div>
                  <label htmlFor="random-state-input" className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                    Graine aléatoire (Random State)
                  </label>
                  <input
                    id="random-state-input"
                    type="number"
                    value={randomState}
                    onChange={(e) => {
                      const val = parseInt(e.target.value) || 42;
                      setRandomState(val);
                      setSplitConfig({ random_state: val });
                    }}
                    className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-3 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                  />
                  <span className="text-[10px] text-[var(--text-muted)] block mt-0.5">Garantit la reproductibilité scientifique</span>
                </div>

                <div className="flex flex-col justify-center">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-[var(--text-primary)]">
                    <input
                      type="checkbox"
                      checked={stratify}
                      onChange={(e) => setStratify(e.target.checked)}
                      className="rounded text-[var(--accent-primary)] focus:ring-[var(--accent-primary)]"
                    />
                    <span>Stratification activée (stratify=y)</span>
                  </label>
                  <span className="text-[10px] text-[var(--text-muted)] block mt-1">
                    Conserve les proportions réelles de classes dans Train et Test.
                  </span>
                </div>
              </div>
            </div>
          </ChartCard>

          {/* SECTION 5: APERÇU DES PREMIÈRES LIGNES */}
          <ChartCard
            title={`Aperçu des données : ${datasetState.name}`}
            subtitle="Premières lignes du jeu de données pour vérifier la détection des types et séparateurs"
            rightSlot={
              <button
                type="button"
                onClick={() => setActivePage('eda')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold dw-accent-gradient text-white hover:opacity-95 shadow cursor-pointer"
              >
                <span>Accéder à l'Analyse EDA</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            }
          >
            <div className="overflow-x-auto max-h-80 border border-[var(--border-subtle)] rounded-lg">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="sticky top-0 bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                  <tr>
                    <th className="py-2.5 px-3 text-[var(--text-muted)] font-mono text-[11px] w-12">#</th>
                    {datasetState.headers.map((h) => {
                      const isTarget = h === currentTarget;
                      return (
                        <th
                          key={h}
                          className={`py-2.5 px-3 whitespace-nowrap font-semibold ${
                            isTarget
                              ? 'text-[var(--accent-primary)] bg-[var(--accent-primary)]/10 border-b-2 border-[var(--accent-primary)]'
                              : 'text-[var(--text-primary)]'
                          }`}
                        >
                          <div className="flex items-center gap-1.5">
                            <span>{h}</span>
                            {isTarget && (
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-[var(--accent-primary)] text-white">
                                Target
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] font-normal text-[var(--text-muted)] block">
                            {datasetState.features[h]?.detected_type || 'dtype'}
                          </span>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--bg-surface)]">
                  {datasetState.raw_data.slice(0, 10).map((row, idx) => (
                    <tr key={idx} className="hover:bg-[var(--bg-elevated)]/40 transition-colors">
                      <td className="py-2 px-3 text-[var(--text-muted)] font-mono text-[10px]">{idx + 1}</td>
                      {datasetState.headers.map((h) => {
                        const val = row[h];
                        const isNull = val === null || val === undefined || val === '';
                        const isTarget = h === currentTarget;
                        return (
                          <td
                            key={h}
                            className={`py-2 px-3 whitespace-nowrap font-mono text-[11px] ${
                              isTarget ? 'bg-[var(--accent-primary)]/5 font-semibold text-[var(--accent-primary)]' : ''
                            } ${isNull ? 'text-[var(--status-error)] italic bg-[var(--status-error)]/5' : 'text-[var(--text-primary)]'}`}
                          >
                            {isNull ? 'NaN' : String(val)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="text-[11px] text-[var(--text-muted)] mt-2 flex items-center justify-between">
              <span>Affichage des 10 premières lignes sur {datasetState.total_rows.toLocaleString('fr-FR')}.</span>
              <span>Total : {datasetState.total_columns} colonnes</span>
            </div>
          </ChartCard>
        </section>
      )}
    </div>
  );
};
