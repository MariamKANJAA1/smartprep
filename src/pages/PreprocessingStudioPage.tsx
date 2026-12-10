/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { Play, CheckCircle2, AlertTriangle, ArrowRight } from 'lucide-react';
import { NavPageId, useWorkspaceStore } from '../store/useWorkspaceStore';
import { computeBeforeAfterComparison, formatOperationLabel } from '../engine/analytics';
import { PageHeader } from '../components/ui/PageHeader';
import { ChartCard } from '../components/ui/ChartCard';
import { PipelineStepper, PipelineStepItem } from '../components/ui/PipelineStepper';
import { FeatureTable } from '../components/workspace/FeatureTable';
import { TransformationDrawer } from '../components/workspace/TransformationDrawer';
import { BeforeAfterComparison } from '../components/charts/BeforeAfterComparison';
import { EmptyState } from '../components/ui/EmptyState';
import { WorkflowGuideBanner } from '../components/ui/WorkflowGuideBanner';
import { FeatureProfile, PreprocessingMode } from '../types/data';

interface PreprocessingStudioPageProps {
  focusPage: NavPageId;
}

const STUDIO_META: Record<
  string,
  { title: string; subtitle: string; activeStepId: string }
> = {
  missing_values: {
    title: 'Traitement des Valeurs Manquantes',
    subtitle: 'Imputation médiane, moyenne, mode ou constante calculée strictement sur le jeu TRAIN.',
    activeStepId: 'imputation'
  },
  outliers_analysis: {
    title: 'Analyse & Traitement des Outliers',
    subtitle: 'Détection IQR / Z-score, winsorisation et transformations asymétriques (Log1p / Yeo-Johnson).',
    activeStepId: 'cleaning'
  },
  encoding_studio: {
    title: "Studio d'Encodage Catégoriel",
    subtitle: 'Conversion One-Hot, Ordinal, Frequency ou Binary Encoding apprise sur les modalités du TRAIN.',
    activeStepId: 'encoding'
  },
  scaling_studio: {
    title: 'Studio de Mise à l’Échelle (Scaling)',
    subtitle: 'StandardScaler, MinMaxScaler et RobustScaler pour normaliser les échelles numériques.',
    activeStepId: 'scaling'
  },
  feature_engineering: {
    title: 'Feature Engineering Temporel & Dérivé',
    subtitle: 'Extraction année, mois, jour, weekend et composantes cycliques sin/cos des horodatages.',
    activeStepId: 'cleaning'
  },
  feature_selection: {
    title: 'Sélection & Exclusion de Variables',
    subtitle: 'Élimination des colonnes vides, constantes ou identifiants techniques sans pouvoir prédictif.',
    activeStepId: 'selection'
  },
  before_after: {
    title: 'Comparaison Statistique Avant / Après',
    subtitle: 'Visualisez l’impact du pipeline sur les valeurs manquantes, la symétrie et les distributions du jeu TRAIN.',
    activeStepId: 'ready'
  }
};

export const PreprocessingStudioPage: React.FC<PreprocessingStudioPageProps> = ({ focusPage }) => {
  const {
    datasetState,
    setActivePage,
    setPreprocessingMode,
    updateFeatureDecision,
    updateFeatureType,
    selectFeature,
    executePreprocessing,
    globalSearch
  } = useWorkspaceStore();

  const [drawerFeature, setDrawerFeature] = useState<FeatureProfile | null>(null);
  const [showAllCols, setShowAllCols] = useState(true);

  const meta = STUDIO_META[focusPage] || STUDIO_META.missing_values;

  const filteredFeatures = useMemo(() => {
    if (!datasetState) return [];
    const list = Object.values(datasetState.features);
    if (showAllCols) return list;

    if (focusPage === 'missing_values') {
      return list.filter((f) => f.common_stats.missing_count > 0);
    }
    if (focusPage === 'outliers_analysis') {
      return list.filter(
        (f) => f.issues.includes('outliers') || f.issues.includes('right_skewed') || f.issues.includes('left_skewed')
      );
    }
    if (focusPage === 'encoding_studio') {
      return list.filter((f) => {
        const t = f.user_type || f.detected_type;
        return t.startsWith('categorical') || t === 'binary';
      });
    }
    if (focusPage === 'scaling_studio') {
      return list.filter((f) => (f.user_type || f.detected_type).startsWith('numeric'));
    }
    if (focusPage === 'feature_engineering') {
      return list.filter((f) => (f.user_type || f.detected_type) === 'datetime');
    }
    if (focusPage === 'feature_selection') {
      return list.filter(
        (f) =>
          f.detected_type === 'identifier' ||
          f.detected_type === 'constant' ||
          f.detected_type === 'empty' ||
          f.user_decision.operation === 'drop_column'
      );
    }
    return list;
  }, [datasetState, focusPage, showAllCols]);

  const beforeAfterRows = useMemo(() => {
    if (
      !datasetState ||
      !datasetState.raw_train_split ||
      !datasetState.processed_train_data
    ) {
      return [];
    }
    return computeBeforeAfterComparison(
      datasetState.raw_train_split,
      datasetState.processed_train_data,
      datasetState.features,
      datasetState.target.column_name
    );
  }, [datasetState]);

  if (!datasetState) {
    return (
      <EmptyState
        title="Studio de prétraitement vide"
        description="Importez un dataset pour configurer les transformations et exécuter le pipeline anti-leakage."
        actionLabel="Importer un dataset"
        onAction={() => setActivePage('import_dataset')}
      />
    );
  }

  const isProcessed = Boolean(datasetState.processed_train_data);
  const steps: PipelineStepItem[] = [
    { id: 'raw', label: 'Dataset Brut', status: 'completed', count: datasetState.total_columns },
    {
      id: 'cleaning',
      label: 'Nettoyage & Outliers',
      status: isProcessed ? 'completed' : meta.activeStepId === 'cleaning' ? 'active' : 'pending'
    },
    {
      id: 'imputation',
      label: 'Imputation',
      status: isProcessed ? 'completed' : meta.activeStepId === 'imputation' ? 'active' : 'pending'
    },
    {
      id: 'encoding',
      label: 'Encodage',
      status: isProcessed ? 'completed' : meta.activeStepId === 'encoding' ? 'active' : 'pending'
    },
    {
      id: 'scaling',
      label: 'Scaling',
      status: isProcessed ? 'completed' : meta.activeStepId === 'scaling' ? 'active' : 'pending'
    },
    {
      id: 'selection',
      label: 'Sélection',
      status: isProcessed ? 'completed' : meta.activeStepId === 'selection' ? 'active' : 'pending'
    },
    {
      id: 'ready',
      label: 'Dataset Prêt ML',
      status:
        isProcessed && datasetState.preprocessing_validation?.is_valid
          ? 'completed'
          : isProcessed
          ? 'active'
          : 'pending'
    }
  ];

  const stepRoutes: Record<string, NavPageId> = {
    raw: 'import_dataset',
    cleaning: 'outliers_analysis',
    imputation: 'missing_values',
    encoding: 'encoding_studio',
    scaling: 'scaling_studio',
    selection: 'feature_selection',
    ready: 'model_training'
  };

  return (
    <div className="space-y-6">
      <PageHeader
        meta={`Pipeline v${datasetState.pipeline_version} · Split ${Math.round(
          datasetState.train_split * 100
        )}% TRAIN / ${Math.round(datasetState.test_split * 100)}% TEST`}
        title={meta.title}
        subtitle={meta.subtitle}
        secondaryAction={
          isProcessed
            ? {
                label: 'Entraîner les Modèles',
                icon: <ArrowRight className="w-3.5 h-3.5" />,
                onClick: () => setActivePage('model_training')
              }
            : undefined
        }
        primaryAction={{
          label: 'Exécuter le Pipeline',
          icon: <Play className="w-3.5 h-3.5" />,
          onClick: executePreprocessing
        }}
      >
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
          {(['automatic', 'hybrid', 'manual'] as PreprocessingMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setPreprocessingMode(m)}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                datasetState.preprocessing_mode === m
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {m === 'automatic' ? 'Auto' : m === 'hybrid' ? 'Hybride' : 'Manuel'}
            </button>
          ))}
        </div>
      </PageHeader>

      {/* Horizontal Pipeline Stepper */}
      <PipelineStepper
        steps={steps}
        onSelectStep={(id) => {
          const target = stepRoutes[id];
          if (target) setActivePage(target);
        }}
      />

      <WorkflowGuideBanner
        stepLabel="Où suis-je ? Étape 4 / 5 · Configuration, Exécution & Comparaison Avant/Après"
        whatToDo="Vérifiez vos règles (Acceptées, Modifiées, Ignorées), puis cliquez sur « Exécuter le Pipeline » pour générer les jeux Train/Test préparés."
        nextLabel="Entraînement ML"
        nextPage="model_training"
      />

      {focusPage === 'before_after' && !isProcessed && (
        <div className="dw-surface rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-[var(--border-strong)]">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              Comparaison Avant / Après en attente d&apos;exécution
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Exécutez le pipeline pour comparer les données brutes et prétraitées (cellules manquantes, skewness et histogrammes sur le jeu TRAIN).
            </p>
          </div>
          <button
            type="button"
            onClick={executePreprocessing}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg dw-accent-gradient text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Exécuter le Pipeline maintenant</span>
          </button>
        </div>
      )}

      {focusPage === 'before_after' && isProcessed && (
        <ChartCard
          title="Comparaison Statistique Avant / Après (Jeu TRAIN)"
          subtitle="Vérification chiffrée et visuelle de l'impact des transformations appliquées sans fuite vers le jeu TEST"
        >
          <BeforeAfterComparison
            rows={beforeAfterRows}
            rawTrainRows={datasetState.raw_train_split}
            processedTrainRows={datasetState.processed_train_data}
          />
        </ChartCard>
      )}

      {/* Decision Summary Strip */}
      {(() => {
        const allFeats = Object.values(datasetState.features).filter(
          (f) => f.name !== datasetState.target.column_name
        );
        const acceptedCount = allFeats.filter(
          (f) => f.user_decision.status === 'accepted' || f.user_decision.status === 'applied'
        ).length;
        const manualCount = allFeats.filter((f) => f.user_decision.status === 'modified').length;
        const ignoredCount = allFeats.filter((f) => f.user_decision.status === 'ignored').length;
        const proposedCount = allFeats.filter((f) => f.user_decision.status === 'proposed').length;
        return (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
            <div className="dw-surface rounded-xl px-4 py-3">
              <span className="text-[var(--text-muted)] block">Recommandations acceptées</span>
              <span className="text-base font-bold font-mono text-[var(--status-success)]">
                {acceptedCount}
              </span>
            </div>
            <div className="dw-surface rounded-xl px-4 py-3">
              <span className="text-[var(--text-muted)] block">Configurées manuellement</span>
              <span className="text-base font-bold font-mono text-[var(--accent-violet)]">
                {manualCount}
              </span>
            </div>
            <div className="dw-surface rounded-xl px-4 py-3">
              <span className="text-[var(--text-muted)] block">Recommandations ignorées</span>
              <span className="text-base font-bold font-mono text-[var(--text-secondary)]">
                {ignoredCount}
              </span>
            </div>
            <div className="dw-surface rounded-xl px-4 py-3">
              <span className="text-[var(--text-muted)] block">En attente de validation</span>
              <span className="text-base font-bold font-mono text-[var(--status-info)]">
                {proposedCount}
              </span>
            </div>
          </div>
        );
      })()}

      {/* Interactive Transformation Table */}
      <ChartCard
        title="Plan de transformation par variable"
        subtitle="Cliquez sur « Configurer » sur n'importe quelle ligne pour ouvrir le tiroir de prévisualisation et ajuster l'opération"
        rightSlot={
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setShowAllCols(false)}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                !showAllCols
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              Ciblées étape
            </button>
            <button
              type="button"
              onClick={() => setShowAllCols(true)}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                showAllCols
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              Toutes ({datasetState.total_columns})
            </button>
          </div>
        }
      >
        <FeatureTable
          features={filteredFeatures}
          targetColumn={datasetState.target.column_name}
          searchFilter={globalSearch}
          onSelectFeature={(name) => selectFeature(name, true)}
          onConfigureFeature={(feat) => setDrawerFeature(feat)}
          onChangeType={(name, type) => updateFeatureType(name, type)}
        />
      </ChartCard>

      {/* Validation & Before / After Section */}
      {isProcessed && (
        <div className="space-y-5">
          <div className="dw-surface rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              {datasetState.preprocessing_validation?.is_valid ? (
                <CheckCircle2 className="w-5 h-5 text-[var(--status-success)] shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-[var(--status-warning)] shrink-0 mt-0.5" />
              )}
              <div>
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  {datasetState.preprocessing_validation?.is_valid
                    ? 'Prêt pour le ML — Validation complète réussie (0 NaN, 0 texte brut résiduel)'
                    : `${datasetState.preprocessing_validation?.errors.length} alerte(s) de validation détectée(s)`}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  TRAIN prêt : {datasetState.processed_train_data?.length} lignes · TEST isolé :{' '}
                  {datasetState.processed_test_data?.length} lignes ·{' '}
                  {Object.keys(datasetState.processed_train_data?.[0] || {}).length} colonnes finales
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('model_training')}
              className="px-4 py-2 rounded-lg dw-accent-gradient text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Passer à l&apos;Entraînement ML →
            </button>
          </div>

          {datasetState.preprocessing_validation &&
            !datasetState.preprocessing_validation.is_valid && (
              <ChartCard title="Colonnes nécessitant un encodage ou une imputation complémentaire">
                <div className="space-y-2 text-xs">
                  {datasetState.preprocessing_validation.errors.map((err, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-lg bg-[var(--bg-elevated)] flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <span className="font-bold text-[var(--status-warning)]">{err.column}</span>
                        <span className="mx-2 text-[var(--text-muted)]">·</span>
                        <span className="text-[var(--text-primary)]">{err.issue} ({err.count})</span>
                        <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{err.fix}</div>
                      </div>
                      {datasetState.features[err.column] && (
                        <button
                          type="button"
                          onClick={() => setDrawerFeature(datasetState.features[err.column])}
                          className="px-3 py-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] font-semibold cursor-pointer"
                        >
                          Corriger {formatOperationLabel(datasetState.features[err.column].user_decision.operation)}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </ChartCard>
            )}

          {focusPage !== 'before_after' && (
            <ChartCard
              title="Comparaison Statistique Avant / Après (Jeu TRAIN)"
              subtitle="Vérification chiffrée de l'impact des transformations appliquées sans fuite vers le jeu TEST"
            >
              <BeforeAfterComparison
                rows={beforeAfterRows}
                rawTrainRows={datasetState.raw_train_split}
                processedTrainRows={datasetState.processed_train_data}
              />
            </ChartCard>
          )}
        </div>
      )}

      {/* BOTTOM ACTION BUTTON: Navigate to next module */}
      <div className="pt-6 border-t border-[var(--border-subtle)] flex items-center justify-between flex-wrap gap-4">
        <button
          type="button"
          onClick={() => setActivePage('recommendations')}
          className="px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          ← Recommandations par Variable
        </button>

        <button
          type="button"
          onClick={() => {
            if (!isProcessed) {
              executePreprocessing();
            }
            if (datasetState.target.task_type.startsWith('regression')) {
              setActivePage('cross_validation');
            } else {
              setActivePage('smote_module');
            }
          }}
          className="inline-flex items-center gap-2.5 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-600/20 hover:shadow-blue-600/30 transition-all cursor-pointer"
        >
          <span>
            {datasetState.target.task_type.startsWith('regression')
              ? 'Continuer vers Cross-Validation'
              : 'Continuer vers le Module SMOTE'}
          </span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      <TransformationDrawer
        feature={drawerFeature}
        rawRows={datasetState.raw_data}
        onClose={() => setDrawerFeature(null)}
        onApplyDecision={(name, op, secondaryOp, constantVal) =>
          updateFeatureDecision(name, op, 'modified', {
            secondaryOperation: secondaryOp,
            parameters: constantVal ? { fill_value: constantVal } : undefined
          })
        }
      />
    </div>
  );
};
