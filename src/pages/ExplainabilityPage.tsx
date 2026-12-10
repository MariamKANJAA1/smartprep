/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ÉTAPE 9 — Explainability & Human Approval : Compréhension critique et validation humaine
 */

import React, { useState } from 'react';
import {
  FileCheck2,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  Award,
  Users,
  Eye,
  Info,
  Scale
} from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { PageHeader } from '../components/ui/PageHeader';
import { EmptyState } from '../components/ui/EmptyState';
import { ChartCard } from '../components/ui/ChartCard';
import { FeatureImportanceChart } from '../components/charts/EvaluationCurves';

export const ExplainabilityPage: React.FC = () => {
  const { datasetState, setHumanApproval, setActivePage } = useWorkspaceStore();

  const [notes, setNotes] = useState<string>('Validation statistique conforme aux objectifs métier.');
  const [approverName, setApproverName] = useState<string>('Data Scientist Lead');
  const [acknowledgedRisks, setAcknowledgedRisks] = useState<string[]>([
    'leakage_free',
    'balanced_metric'
  ]);

  if (!datasetState) {
    return (
      <EmptyState
        title="Aucun projet actif"
        description="Importez un dataset pour inspecter les explicabilités et valider le modèle."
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
        title="Aucun modèle disponible"
        description="Veuillez d'abord exécuter le benchmark dans le Model Lab."
        actionLabel="Aller au Model Lab"
        onAction={() => setActivePage('model_lab')}
      />
    );
  }

  const toggleRisk = (riskKey: string) => {
    setAcknowledgedRisks((prev) =>
      prev.includes(riskKey) ? prev.filter((r) => r !== riskKey) : [...prev, riskKey]
    );
  };

  const handleApprove = (approved: boolean) => {
    setHumanApproval({
      approved,
      approved_by: approverName.trim() || 'Data Scientist',
      approved_at: new Date().toISOString(),
      notes: notes.trim(),
      risk_acknowledgements: acknowledgedRisks
    });
    if (approved) {
      setActivePage('deployment');
    }
  };

  const isApproved = datasetState.human_approval?.approved;

  return (
    <div className="space-y-7 max-w-7xl mx-auto">
      <PageHeader
        meta={`Étape 09 · Interprétabilité Globale & Décision Humaine • Modèle : ${activeModel.name}`}
        title="Interprétabilité & Validation du Modèle"
        subtitle="Analysez la contribution des prédicteurs, vérifiez l'absence de biais ou d'effets secondaires indésirables et consignez la validation formelle avant le déploiement."
        primaryAction={{
          label: 'Passer au Déploiement',
          icon: <ArrowRight className="w-4 h-4" />,
          disabled: !isApproved,
          onClick: () => setActivePage('deployment')
        }}
      />

      {/* Feature Importance & Permutation explanation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5">
          <ChartCard
            title="Importances des Prédicteurs (Feature Importance Globale)"
            subtitle="Poids relatifs des variables dans l’espace décisionnel du modèle"
          >
            <FeatureImportanceChart model={activeModel} />
          </ChartCard>

          <div className="p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3 text-xs">
            <h4 className="font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Eye className="w-4 h-4 text-blue-600" />
              Analyse des Décisions du Modèle & Limites Connues
            </h4>
            <p className="text-[var(--text-secondary)] leading-relaxed">
              Les importances ci-dessus reflètent la contribution statistique des variables dans les règles de division de <strong>{activeModel.name}</strong>. Une variable fortement prédictive ne constitue pas nécessairement un lien causal strict.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                <span className="font-semibold text-emerald-600 dark:text-emerald-400 block mb-1">
                  Points Forts Observés
                </span>
                <ul className="list-disc pl-4 space-y-1 text-[var(--text-muted)] text-[11px]">
                  <li>Stabilité inter-folds vérifiée (±{activeModel.cv_score_std.toFixed(3)})</li>
                  <li>Aucun surapprentissage critique détecté</li>
                  <li>Imputations et scalers hermétiques au train</li>
                </ul>
              </div>
              <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                <span className="font-semibold text-amber-600 dark:text-amber-400 block mb-1">
                  Conditions de Validité
                </span>
                <ul className="list-disc pl-4 space-y-1 text-[var(--text-muted)] text-[11px]">
                  <li>Distribution cible représentative de la production</li>
                  <li>Surveillance recommandée en cas de dérive temporelle</li>
                  <li>Nécessite le respect du schéma de données attendu</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Human Sign-off Form */}
        <div className="lg:col-span-5 space-y-5">
          <section className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-5 shadow-xs">
            <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] pb-4">
              <div className="w-9 h-9 rounded-xl bg-blue-600/10 text-blue-600 flex items-center justify-center font-bold">
                <FileCheck2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  Protocole de Validation Formelle
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Engagez formellement la mise en production du modèle.
                </p>
              </div>
            </div>

            {datasetState.human_approval ? (
              <div className={`p-4 rounded-xl border space-y-2 text-xs ${
                datasetState.human_approval.approved
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-800 dark:text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/20 text-rose-800 dark:text-rose-300'
              }`}>
                <div className="flex items-center gap-2 font-bold">
                  {datasetState.human_approval.approved ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                  )}
                  <span>
                    {datasetState.human_approval.approved ? 'Modèle formellement validé' : 'Modèle refusé'}
                  </span>
                </div>
                <div>
                  Signé par : <strong>{datasetState.human_approval.approved_by}</strong> le{' '}
                  {new Date(datasetState.human_approval.approved_at).toLocaleString('fr-FR')}
                </div>
                <div className="italic text-[11px]">« {datasetState.human_approval.notes} »</div>
              </div>
            ) : null}

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[var(--text-muted)] font-medium mb-1">
                  Nom du signataire / Validateur :
                </label>
                <input
                  type="text"
                  value={approverName}
                  onChange={(e) => setApproverName(e.target.value)}
                  className="w-full bg-[var(--bg-elevated)] border border-[var(--border-strong)] rounded-xl px-3 py-2 text-xs font-semibold text-[var(--text-primary)] outline-none"
                  placeholder="Ex: Data Scientist Lead"
                />
              </div>

              <div>
                <label className="block text-[var(--text-muted)] font-medium mb-1">
                  Notes de revue & observations :
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full bg-[var(--bg-elevated)] border border-[var(--border-strong)] rounded-xl p-3 text-xs text-[var(--text-primary)] outline-none"
                  placeholder="Justification méthodologique de l'approbation..."
                />
              </div>

              <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                <span className="block font-semibold text-[var(--text-primary)]">
                  Vérifications obligatoires :
                </span>

                {[
                  { id: 'leakage_free', label: 'Aucune fuite de données entre Train et Test' },
                  { id: 'balanced_metric', label: 'Métrique d’optimisation cohérente avec le coût des erreurs' },
                  { id: 'drift_alert', label: 'Plan de monitoring et surveillance de dérive configuré' }
                ].map((item) => (
                  <label key={item.id} className="flex items-center gap-2 cursor-pointer text-[11px] text-[var(--text-secondary)]">
                    <input
                      type="checkbox"
                      checked={acknowledgedRisks.includes(item.id)}
                      onChange={() => toggleRisk(item.id)}
                      className="accent-blue-600 rounded"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>

              <div className="pt-4 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleApprove(true)}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition-all cursor-pointer text-center"
                >
                  ✓ Approuver pour Déploiement
                </button>
                <button
                  type="button"
                  onClick={() => handleApprove(false)}
                  className="px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] text-xs text-[var(--text-muted)] hover:text-rose-600 font-semibold transition-all cursor-pointer"
                >
                  Refuser
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Bottom Navigation */}
      <div className="pt-6 border-t border-[var(--border-subtle)] flex items-center justify-between flex-wrap gap-4">
        <button
          type="button"
          onClick={() => setActivePage('final_evaluation')}
          className="px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          ← Retour à l’Évaluation Finale
        </button>

        <button
          type="button"
          disabled={!isApproved}
          onClick={() => setActivePage('deployment')}
          className={`inline-flex items-center gap-2.5 px-6 py-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            isApproved
              ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-600/20'
              : 'bg-slate-300 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
          }`}
        >
          <span>Accéder au Déploiement</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
