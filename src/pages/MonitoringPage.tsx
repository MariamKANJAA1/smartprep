/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ÉTAPE 11 — Monitoring & Model Maintenance : Détection de dérive (Data Drift, Concept Drift) et suivi
 */

import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  TrendingDown,
  RefreshCw,
  Plus,
  ArrowRight,
  ShieldCheck,
  Zap,
  Info
} from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { PageHeader } from '../components/ui/PageHeader';
import { EmptyState } from '../components/ui/EmptyState';
import { StatCard } from '../components/ui/StatCard';
import { ChartCard } from '../components/ui/ChartCard';

export const MonitoringPage: React.FC = () => {
  const { datasetState, addMonitoringObservation, resetMonitoringState, setActivePage, showToast } =
    useWorkspaceStore();

  const [inputVal, setInputVal] = useState<string>('35000');
  const [isSimulatingStream, setIsSimulatingStream] = useState(false);

  if (!datasetState) {
    return (
      <EmptyState
        title="Aucun projet actif"
        description="Importez un dataset pour suivre les métriques en production."
        actionLabel="Importer un dataset"
        onAction={() => setActivePage('import_dataset')}
      />
    );
  }

  const monitoring = datasetState.monitoring_state || {
    baseline_reference_id: datasetState.id,
    total_inferences: 0,
    data_drift_detected: false,
    concept_drift_detected: false,
    alerts: [],
    drift_per_feature: {},
    observations: []
  };

  const handleSimulateNormalBatch = () => {
    // Generate 3 in-distribution samples
    for (let i = 0; i < 3; i++) {
      const sample = { ...(datasetState.raw_data[i % datasetState.raw_data.length] || {}) };
      addMonitoringObservation(sample);
    }
    showToast({ type: 'success', title: '3 observations en distribution ajoutées' });
  };

  const handleSimulateDriftedBatch = () => {
    // Generate 3 out-of-distribution drifted samples
    const sample = { ...(datasetState.raw_data[0] || {}) };
    const numericCol = Object.keys(sample).find((k) => typeof sample[k] === 'number');
    if (numericCol) {
      sample[numericCol] = (Number(sample[numericCol]) || 100) * 12; // Massive shift
    }
    addMonitoringObservation(sample);
    showToast({
      type: 'warning',
      title: 'Observation atypique injectée',
      detail: 'Détection d’anomalie Z-score > 2.5'
    });
  };

  return (
    <div className="space-y-7 max-w-7xl mx-auto">
      <PageHeader
        meta={`Étape 11 · Surveillance Post-Déploiement • Base de référence : ${datasetState.name}`}
        title="Monitoring en Production & Maintenance"
        subtitle="Surveillez l’arrivée de nouvelles observations, détectez les dérives de données (Data Drift) et de concepts (Concept Drift) et planifiez les réentraînements sans écrasement automatique."
        secondaryAction={{
          label: 'Réinitialiser le flux',
          onClick: resetMonitoringState
        }}
        primaryAction={{
          label: 'Injecter une dérive test',
          icon: <AlertTriangle className="w-4 h-4" />,
          onClick: handleSimulateDriftedBatch
        }}
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Inférences Enregistrées"
          value={String(monitoring.total_inferences)}
          detail="Total requêtes POST /api/predict"
          status="info"
          icon={<Activity className="w-4 h-4" />}
        />
        <StatCard
          label="Statut Data Drift"
          value={monitoring.data_drift_detected ? 'Dérive Détectée' : 'Stable'}
          detail={monitoring.data_drift_detected ? 'Écart significatif avec TRAIN' : 'Distribution conforme'}
          status={monitoring.data_drift_detected ? 'warning' : 'success'}
          icon={monitoring.data_drift_detected ? <AlertTriangle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
        />
        <StatCard
          label="Alertes Actives"
          value={String(monitoring.alerts.length)}
          detail="Seuil de confiance & anomalies"
          status={monitoring.alerts.length > 0 ? 'accent' : 'neutral'}
        />
        <StatCard
          label="Santé du Pipeline"
          value={monitoring.data_drift_detected ? 'Réentraînement Conseillé' : 'Opérationnel'}
          detail="Validation humaine requise pour réentraînement"
          status={monitoring.data_drift_detected ? 'warning' : 'success'}
        />
      </div>

      {/* Control Strip & Live Ingestion Playground */}
      <section className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4 shadow-xs">
        <div className="flex items-center justify-between flex-wrap gap-4 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              Simulateur de Flux de Données en Production
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Injectez des observations conformes ou atypiques pour tester la résilience et le calcul de dérive.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSimulateNormalBatch}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs font-semibold hover:bg-[var(--border-subtle)] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+3 Données Conformes</span>
            </button>
            <button
              type="button"
              onClick={handleSimulateDriftedBatch}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-400 text-xs font-semibold hover:bg-amber-500/20 cursor-pointer"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Simuler Dérive Critique</span>
            </button>
          </div>
        </div>

        {/* Alerts display */}
        {monitoring.alerts.length > 0 ? (
          <div className="space-y-2">
            {monitoring.alerts.map((al, idx) => (
              <div
                key={idx}
                className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                  <span>{al.message}</span>
                </div>
                <span className="font-mono text-[10px] text-[var(--text-muted)] shrink-0">
                  {new Date(al.timestamp).toLocaleTimeString('fr-FR')}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/20 text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>Aucune alerte de dérive active. Les nouvelles observations s&apos;alignent sur la distribution de référence.</span>
          </div>
        )}
      </section>

      {/* Observations History Log */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-bold text-[var(--text-primary)]">
            Journal des dernières inférences captées ({monitoring.observations.length})
          </h4>
          <span className="text-xs font-mono text-[var(--text-muted)]">
            Fenêtre glissante (50 max)
          </span>
        </div>

        {monitoring.observations.length === 0 ? (
          <div className="p-8 text-center text-xs text-[var(--text-muted)] border border-dashed border-[var(--border-strong)] rounded-2xl">
            Aucune observation injectée dans le flux de production. Utilisez les boutons de simulation ci-dessus ou effectuez un test dans l’onglet Déploiement.
          </div>
        ) : (
          <div className="border border-[var(--border-subtle)] rounded-xl overflow-x-auto bg-[var(--bg-surface)]">
            <table className="w-full text-xs font-mono tabular-nums">
              <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                <tr>
                  <th className="py-2.5 px-3 text-left">ID Inférence</th>
                  <th className="py-2.5 px-3 text-left">Horodatage</th>
                  <th className="py-2.5 px-3 text-left">Prédiction</th>
                  <th className="py-2.5 px-3 text-right">Score Dérive (Z)</th>
                  <th className="py-2.5 px-3 text-right">Diagnostic</th>
                </tr>
              </thead>
              <tbody>
                {monitoring.observations.map((obs) => {
                  const isAnomaly = (obs.drift_score || 0) > 2.0;
                  return (
                    <tr key={obs.id} className="border-b border-[var(--border-subtle)] last:border-b-0 hover:bg-[var(--bg-elevated)]/30">
                      <td className="py-2 px-3 text-[var(--text-muted)]">{obs.id}</td>
                      <td className="py-2 px-3">{new Date(obs.timestamp).toLocaleTimeString('fr-FR')}</td>
                      <td className="py-2 px-3 font-bold text-blue-600 dark:text-blue-400">
                        {String(obs.predicted_value)}
                      </td>
                      <td className="py-2 px-3 text-right">
                        {obs.drift_score !== undefined ? `${obs.drift_score}σ` : '—'}
                      </td>
                      <td className="py-2 px-3 text-right">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          isAnomaly
                            ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                            : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        }`}>
                          {isAnomaly ? 'Atypique (Drift)' : 'Conforme'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Bottom Navigation */}
      <div className="pt-6 border-t border-[var(--border-subtle)] flex items-center justify-between flex-wrap gap-4">
        <button
          type="button"
          onClick={() => setActivePage('deployment')}
          className="px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          ← Retour au Déploiement
        </button>

        <button
          type="button"
          onClick={() => setActivePage('reports')}
          className="inline-flex items-center gap-2.5 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-600/20 hover:shadow-blue-600/30 transition-all cursor-pointer"
        >
          <span>Consulter les Rapports d’Audit & Livrables</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
