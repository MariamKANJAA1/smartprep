/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Award, Cpu } from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { PageHeader } from '../components/ui/PageHeader';
import { StatCard } from '../components/ui/StatCard';
import { ChartCard } from '../components/ui/ChartCard';
import { EmptyState } from '../components/ui/EmptyState';
import { ModelComparisonTable } from '../components/workspace/ModelComparisonTable';
import { ConfusionMatrix } from '../components/charts/ConfusionMatrix';
import {
  FeatureImportanceChart,
  LearningCurveChart,
  ModelBenchmarkChart,
  PRCurveChart,
  RegressionScatterChart,
  ROCCurveChart
} from '../components/charts/EvaluationCurves';

export const EvaluationCenterPage: React.FC = () => {
  const { datasetState, selectModel, runMLTraining, setActivePage } = useWorkspaceStore();

  if (!datasetState) {
    return (
      <EmptyState
        title="Aucun dataset chargé"
        description="Importez un dataset et exécutez l'entraînement pour consulter les résultats d'évaluation."
        actionLabel="Importer un dataset"
        onAction={() => setActivePage('import_dataset')}
      />
    );
  }

  if (datasetState.models.length === 0) {
    return (
      <EmptyState
        icon={<Cpu className="w-5 h-5" />}
        title="Aucun modèle entraîné pour l'instant"
        description="Lancez le benchmark sur le jeu TRAIN prétraité pour inspecter la matrice de confusion, les courbes ROC/PR et l'importance des variables."
        actionLabel="Configurer & Entraîner"
        onAction={() => setActivePage('model_training')}
        secondaryLabel="Entraîner avec config par défaut"
        onSecondary={() => runMLTraining()}
      />
    );
  }

  const activeModel =
    datasetState.models.find((m) => m.id === datasetState.selected_model_id) ||
    datasetState.models.find((m) => m.is_best) ||
    datasetState.models[0];

  const isRegression = activeModel.type === 'regression';

  return (
    <div className="space-y-6">
      <PageHeader
        meta={`${datasetState.name} · Évaluation sur TEST (${activeModel.confusion_matrix.total_samples} obs.)`}
        title="Centre d'Évaluation & Matrice de Confusion"
        subtitle="Comparez les algorithmes sur le jeu TEST strictement isolé et inspectez les courbes de performance, matrices de confusion et importances des variables."
        secondaryAction={{
          label: 'Pipeline API & 3D',
          onClick: () => setActivePage('ml_pipeline')
        }}
        primaryAction={{
          label: 'Exporter les Rapports',
          onClick: () => setActivePage('export_center')
        }}
      />

      {/* Selected Model KPI Strip */}
      {isRegression ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Coefficient R²" value={activeModel.r2?.toFixed(4) ?? '0'} status="accent" icon={<Award className="w-4 h-4" />} />
          <StatCard label="MAE (Erreur absolue moy.)" value={activeModel.mae?.toFixed(2) ?? '0'} status="info" />
          <StatCard label="RMSE" value={activeModel.rmse?.toFixed(2) ?? '0'} status="warning" />
          <StatCard label="Temps d'entraînement" value={`${activeModel.train_time_ms} ms`} status="success" />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <StatCard label="Recall (Sensibilité)" value={`${(activeModel.recall * 100).toFixed(1)}%`} detail="Prioritaire sur déséquilibre" status="info" />
          <StatCard label="Precision" value={`${(activeModel.precision * 100).toFixed(1)}%`} status="neutral" />
          <StatCard label="F1-Score" value={`${(activeModel.f1_score * 100).toFixed(1)}%`} status="neutral" />
          <StatCard label="F2-Score" value={`${(activeModel.f2_score * 100).toFixed(1)}%`} detail="Pondération Recall 2×" status="accent" icon={<Award className="w-4 h-4" />} />
          <StatCard label="ROC-AUC" value={activeModel.roc_auc.toFixed(3)} detail={`PR-AUC ${activeModel.pr_auc.toFixed(3)} · Acc ${(activeModel.accuracy * 100).toFixed(1)}%`} status="success" />
        </div>
      )}

      {/* Benchmark Bar Chart & Comparison Leaderboard */}
      <ChartCard
        title="Benchmark Graphique des Modèles"
        subtitle="Cliquez sur une barre ou sur une ligne du tableau ci-dessous pour inspecter les courbes du modèle"
      >
        <ModelBenchmarkChart
          models={datasetState.models}
          selectedModelId={activeModel.id}
          onSelectModel={selectModel}
        />
      </ChartCard>

      <ChartCard
        title="Comparaison détaillée des modèles entraînés"
        subtitle="Scores calculés sur le jeu TEST strictement isolé"
      >
        <ModelComparisonTable
          models={datasetState.models}
          selectedModelId={activeModel.id}
          onSelectModel={selectModel}
        />
      </ChartCard>

      {/* Detailed Charts for Active Model */}
      {isRegression ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <ChartCard
            title="Valeurs Réelles vs Prédites (TEST)"
            subtitle={activeModel.name}
          >
            <RegressionScatterChart model={activeModel} />
          </ChartCard>
          <ChartCard
            title="Importance des Variables"
            subtitle="Poids relatifs des prédicteurs"
          >
            <FeatureImportanceChart model={activeModel} />
          </ChartCard>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <ChartCard
              title="Matrice de Confusion sur Jeu TEST"
              subtitle="Basculez entre effectifs bruts et pourcentages normalisés par classe réelle"
              className="lg:col-span-6"
            >
              <ConfusionMatrix data={activeModel.confusion_matrix} modelName={activeModel.name} />
            </ChartCard>

            <ChartCard
              title="Importance des Variables"
              subtitle={`Top prédicteurs pour ${activeModel.name}`}
              className="lg:col-span-6"
            >
              <FeatureImportanceChart model={activeModel} />
            </ChartCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <ChartCard title="Courbe ROC" subtitle={`AUC = ${activeModel.roc_auc.toFixed(3)}`}>
              <ROCCurveChart model={activeModel} />
            </ChartCard>
            <ChartCard title="Courbe Precision-Recall" subtitle={`PR-AUC = ${activeModel.pr_auc.toFixed(3)}`}>
              <PRCurveChart model={activeModel} />
            </ChartCard>
            <ChartCard title="Courbe d'Apprentissage" subtitle="Score Train vs Validation CV">
              <LearningCurveChart model={activeModel} />
            </ChartCard>
          </div>
        </>
      )}
    </div>
  );
};
