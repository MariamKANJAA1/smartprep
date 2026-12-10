/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ÉTAPE 10 — Deployment : Assemblage du pipeline complet de production et simulation
 */

import React, { useState } from 'react';
import {
  Rocket,
  CheckCircle2,
  FileCode2,
  Download,
  Play,
  ArrowRight,
  Server,
  Layers,
  Copy,
  Terminal
} from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { PageHeader } from '../components/ui/PageHeader';
import { EmptyState } from '../components/ui/EmptyState';
import { generatePythonPredictScript } from '../engine/exportReports';
import { PredictionSimulation } from '../components/PredictionSimulation';

export const DeploymentPage: React.FC = () => {
  const { datasetState, createDeploymentArtifact, setActivePage, showToast } =
    useWorkspaceStore();

  const [serviceStatus, setServiceStatus] = useState<
    'local_ready' | 'service_running' | 'exported'
  >(datasetState?.deployment_artifact?.status === 'service_running' ? 'service_running' : 'local_ready');

  if (!datasetState) {
    return (
      <EmptyState
        title="Aucun projet actif"
        description="Importez un dataset pour accéder aux fonctionnalités de déploiement."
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
        title="Aucun modèle prêt"
        description="Veuillez d'abord comparer et retenir un modèle dans le Model Lab."
        actionLabel="Aller au Model Lab"
        onAction={() => setActivePage('model_lab')}
      />
    );
  }

  const artifact =
    datasetState.deployment_artifact ||
    createDeploymentArtifact(serviceStatus);

  const sampleRecord = datasetState.raw_data[0] || {};
  const pythonScript = generatePythonPredictScript(datasetState);

  const handleDownloadScript = () => {
    const blob = new Blob([pythonScript], { type: 'text/x-python' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `predict_${datasetState.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}.py`;
    a.click();
    URL.revokeObjectURL(url);
    showToast({ type: 'success', title: 'Script client exporté', detail: 'predict.py généré' });
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(pythonScript);
    showToast({ type: 'info', title: 'Code copié dans le presse-papier' });
  };

  const handleStartService = () => {
    setServiceStatus('service_running');
    createDeploymentArtifact('service_running');
    showToast({
      type: 'success',
      title: 'Service d’inférence local actif',
      detail: 'Écoute sur http://localhost:3000/api/predict'
    });
  };

  return (
    <div className="space-y-7 max-w-7xl mx-auto">
      <PageHeader
        meta={`Étape 10 · Déploiement & Pipeline End-to-End • Modèle : ${activeModel.name}`}
        title="Déploiement du Modèle & API d’Inférence"
        subtitle="Rendez votre modèle opérationnel avec son pipeline complet de transformations prétraitées (encodages, imputations, scalers). Générez le package Python, lancez le service local et testez l'inférence en direct."
        primaryAction={{
          label: 'Passer au Monitoring & Dérive',
          icon: <ArrowRight className="w-4 h-4" />,
          onClick: () => setActivePage('monitoring')
        }}
      />

      {/* Deployment Status Bar */}
      <section className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4 shadow-xs">
        <div className="flex items-center justify-between flex-wrap gap-4 border-b border-[var(--border-subtle)] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/10 text-blue-600 flex items-center justify-center font-bold">
              <Rocket className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-[var(--text-primary)]">
                  Statut du Déploiement :{' '}
                  <span className={serviceStatus === 'service_running' ? 'text-emerald-600 dark:text-emerald-400' : 'text-blue-600'}>
                    {serviceStatus === 'service_running' ? 'Service Local En Écoute' : 'Artefact Local Prêt'}
                  </span>
                </h3>
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Modèle validé par {datasetState.human_approval?.approved_by || 'Data Scientist'} • Pipeline v{datasetState.pipeline_version}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {serviceStatus !== 'service_running' ? (
              <button
                type="button"
                onClick={handleStartService}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all cursor-pointer shadow-xs"
              >
                <Play className="w-4 h-4" />
                <span>Démarrer le service local (Port 3000)</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-mono text-xs font-semibold border border-emerald-500/20">
                <CheckCircle2 className="w-4 h-4" />
                <span>Endpoint actif : POST /api/predict</span>
              </span>
            )}

            <button
              type="button"
              onClick={handleDownloadScript}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] hover:bg-[var(--border-subtle)] text-xs font-semibold transition-all cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Télécharger predict.py</span>
            </button>
          </div>
        </div>

        {/* Expected Schema Specification */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
            <span className="text-[10px] text-[var(--text-muted)] uppercase font-mono block">Schéma attendu</span>
            <span className="text-sm font-bold font-mono text-[var(--text-primary)] block mt-1">
              {artifact?.expected_schema.length || 0} variables d&apos;entrée
            </span>
          </div>
          <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
            <span className="text-[10px] text-[var(--text-muted)] uppercase font-mono block">Package de production</span>
            <span className="text-sm font-bold font-mono text-blue-600 dark:text-blue-400 block mt-1">
              pipeline.joblib + predict.py
            </span>
          </div>
          <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
            <span className="text-[10px] text-[var(--text-muted)] uppercase font-mono block">Latence estimée</span>
            <span className="text-sm font-bold font-mono text-emerald-600 dark:text-emerald-400 block mt-1">
              &lt; 15 ms / observation
            </span>
          </div>
        </div>
      </section>

      {/* Interactive Prediction Playground */}
      <section className="space-y-4">
        <div>
          <h3 className="text-sm font-bold text-[var(--text-primary)]">
            Playground d’Inférence en Temps Réel
          </h3>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Testez l’inférence unitaire et par lot directement sur le pipeline complet entraîné.
          </p>
        </div>

        <PredictionSimulation
          model={activeModel}
          targetColumn={datasetState.target.column_name}
          sampleFeatures={sampleRecord}
        />
      </section>

      {/* Code Snippet */}
      <section className="p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-blue-600" />
            <h4 className="text-xs font-bold text-[var(--text-primary)]">
              Code client d’intégration (Python requests)
            </h4>
          </div>
          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copier</span>
          </button>
        </div>
        <pre className="p-4 rounded-xl bg-[var(--bg-elevated)] text-[11px] font-mono text-[var(--text-primary)] overflow-x-auto max-h-52 border border-[var(--border-subtle)]">
          {pythonScript}
        </pre>
      </section>

      {/* Bottom Navigation */}
      <div className="pt-6 border-t border-[var(--border-subtle)] flex items-center justify-between flex-wrap gap-4">
        <button
          type="button"
          onClick={() => setActivePage('explainability')}
          className="px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          ← Retour à l’Interprétabilité
        </button>

        <button
          type="button"
          onClick={() => setActivePage('monitoring')}
          className="inline-flex items-center gap-2.5 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-600/20 hover:shadow-blue-600/30 transition-all cursor-pointer"
        >
          <span>Accéder au Monitoring & Dérive</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
