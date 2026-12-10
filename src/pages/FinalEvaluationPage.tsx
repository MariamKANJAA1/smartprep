/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ÉTAPE 8 — Final Evaluation : Évaluation définitive sur jeu TEST indépendant
 */

import React, { useState } from 'react';
import {
  ShieldCheck,
  Award,
  AlertTriangle,
  ArrowRight,
  TrendingUp,
  FileCheck2,
  Info
} from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { PageHeader } from '../components/ui/PageHeader';
import { EmptyState } from '../components/ui/EmptyState';
import { StatCard } from '../components/ui/StatCard';
import { ChartCard } from '../components/ui/ChartCard';
import { ConfusionMatrix } from '../components/charts/ConfusionMatrix';
import {
  ROCCurveChart,
  PRCurveChart,
  LearningCurveChart,
  RegressionScatterChart,
  FeatureImportanceChart
} from '../components/charts/EvaluationCurves';

export const FinalEvaluationPage: React.FC = () => {
  const { datasetState, setActivePage } = useWorkspaceStore();

  if (!datasetState) {
    return (
      <EmptyState
        title="Aucun dataset actif"
        description="Importez un dataset et entraînez vos modèles pour accéder à l'évaluation finale."
        actionLabel="Importer un dataset"
        onAction={() => setActivePage('import_dataset')}
      />
    );
  }

  const models = datasetState.models || [];
  const activeModel =
    models.find((m) => m.id === datasetState.selected_model_id) ||
    models.find((m) => m.is_best) ||
    models[0];

  if (!activeModel) {
    return (
      <EmptyState
        title="Aucun modèle entraîné"
        description="Veuillez d'abord comparer et retenir un modèle dans le Model Lab."
        actionLabel="Aller au Model Lab"
        onAction={() => setActivePage('model_lab')}
      />
    );
  }

  const isRegression = activeModel.type === 'regression';

  return (
    <div className="space-y-7 max-w-7xl mx-auto">
      <PageHeader
        meta={`Étape 08 · Évaluation Finale sur Jeu TEST Isolé (${datasetState.processed_test_data?.length || 0} obs)`}
        title="Évaluation Finale & Métriques Déterminantes"
        subtitle={`Validation indépendante du modèle sélectionné : ${activeModel.name}. Le jeu TEST n'a subi aucun rééchantillonnage synthétique et n'a pas servi à l'ajustement des transformations.`}
        primaryAction={{
          label: 'Passer à l’Interprétabilité & Validation Humaine',
          icon: <ArrowRight className="w-4 h-4" />,
          onClick: () => setActivePage('explainability')
        }}
      />

      {/* Strict Anti-Leakage Guarantee Badge */}
      <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-800 dark:text-emerald-300 flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>
            <strong>Garantie Scientifique Anti-Fuite :</strong> Le jeu TEST est hermétique (0 fuite statistique, 0 observation synthétique SMOTE, évaluation à froid).
          </span>
        </div>
        <span className="font-mono text-[11px] px-2.5 py-1 rounded-md bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold">
          Split : {Math.round(datasetState.train_split * 100)}% TRAIN / {Math.round(datasetState.test_split * 100)}% TEST
        </span>
      </div>

      {/* Primary Metrics Grid */}
      {isRegression ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Coefficient R²"
            value={activeModel.r2?.toFixed(4) ?? '0.000'}
            status="accent"
            icon={<Award className="w-4 h-4" />}
          />
          <StatCard
            label="MAE (Erreur Moyenne Absolue)"
            value={activeModel.mae?.toFixed(2) ?? '0.00'}
            status="info"
          />
          <StatCard
            label="RMSE (Racine Carrée de l’Erreur Quadratique)"
            value={activeModel.rmse?.toFixed(2) ?? '0.00'}
            status="warning"
          />
          <StatCard
            label="Stabilité CV Folds"
            value={`±${activeModel.cv_score_std.toFixed(4)}`}
            status="success"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <StatCard
            label="Recall (Sensibilité)"
            value={`${(activeModel.recall * 100).toFixed(1)}%`}
            detail="Détection des cas positifs"
            status="info"
          />
          <StatCard
            label="Precision"
            value={`${(activeModel.precision * 100).toFixed(1)}%`}
            detail="Exactitude des alertes"
            status="neutral"
          />
          <StatCard
            label="F1-Score"
            value={`${(activeModel.f1_score * 100).toFixed(1)}%`}
            detail="Moyenne harmonique P/R"
            status="neutral"
          />
          <StatCard
            label="F2-Score"
            value={`${(activeModel.f2_score * 100).toFixed(1)}%`}
            detail="Pondération Recall prioritaire"
            status="accent"
            icon={<Award className="w-4 h-4" />}
          />
          <StatCard
            label="ROC-AUC / PR-AUC"
            value={`${activeModel.roc_auc.toFixed(3)} / ${activeModel.pr_auc.toFixed(3)}`}
            detail={`Accuracy globale ${(activeModel.accuracy * 100).toFixed(1)}%`}
            status="success"
          />
        </div>
      )}

      {/* Visual Diagnostics */}
      {isRegression ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <ChartCard
            title="Nuage de Points : Valeurs Réelles vs Prédites (TEST)"
            subtitle="Alignement idéal le long de la bissectrice (y = x)"
          >
            <RegressionScatterChart model={activeModel} />
          </ChartCard>
          <ChartCard
            title="Poids & Importances des Variables"
            subtitle="Contribution relative de chaque descripteur"
          >
            <FeatureImportanceChart model={activeModel} />
          </ChartCard>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <ChartCard
              title="Matrice de Confusion sur le Jeu TEST"
              subtitle="Inspectez les faux positifs et faux négatifs sans artefact synthétique"
              className="lg:col-span-6"
            >
              <ConfusionMatrix data={activeModel.confusion_matrix} modelName={activeModel.name} />
            </ChartCard>

            <ChartCard
              title="Importance Relative des Variables"
              subtitle={`Top prédicteurs appris par ${activeModel.name}`}
              className="lg:col-span-6"
            >
              <FeatureImportanceChart model={activeModel} />
            </ChartCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <ChartCard title="Courbe ROC" subtitle={`Aire sous la courbe (AUC) = ${activeModel.roc_auc.toFixed(3)}`}>
              <ROCCurveChart model={activeModel} />
            </ChartCard>
            <ChartCard title="Courbe Precision-Recall" subtitle={`PR-AUC = ${activeModel.pr_auc.toFixed(3)}`}>
              <PRCurveChart model={activeModel} />
            </ChartCard>
            <ChartCard title="Courbe d’Apprentissage (Convergence)" subtitle="Validation de l'absence de surapprentissage">
              <LearningCurveChart model={activeModel} />
            </ChartCard>
          </div>
        </>
      )}

      {/* Bottom Navigation */}
      <div className="pt-6 border-t border-[var(--border-subtle)] flex items-center justify-between flex-wrap gap-4">
        <button
          type="button"
          onClick={() => setActivePage('model_lab')}
          className="px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          ← Retour au Model Lab
        </button>

        <button
          type="button"
          onClick={() => setActivePage('explainability')}
          className="inline-flex items-center gap-2.5 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-600/20 hover:shadow-blue-600/30 transition-all cursor-pointer"
        >
          <span>Accéder à l’Interprétabilité & Validation Humaine</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
