/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Download, FileSpreadsheet, FileCode2, FileText, Award } from 'lucide-react';
import { NavPageId, useWorkspaceStore } from '../store/useWorkspaceStore';
import {
  generateExcelReportWorkbook,
  generateHTMLReport,
  generatePythonPredictScript,
  generateSafeCSV
} from '../engine/exportReports';
import { formatOperationLabel } from '../engine/analytics';
import { PageHeader } from '../components/ui/PageHeader';
import { ChartCard } from '../components/ui/ChartCard';
import { EmptyState } from '../components/ui/EmptyState';
import { WorkflowGuideBanner } from '../components/ui/WorkflowGuideBanner';

interface DeliverablesPageProps {
  focusPage: NavPageId;
}

type ReportKind =
  | 'feature_level'
  | 'data_quality'
  | 'preprocessing'
  | 'leakage'
  | 'evaluation'
  | 'security';

export const DeliverablesPage: React.FC<DeliverablesPageProps> = ({ focusPage }) => {
  const { datasetState, auditTrail, selectModel, setActivePage, showToast } = useWorkspaceStore();
  const [selectedReport, setSelectedReport] = useState<ReportKind>('feature_level');

  if (!datasetState) {
    return (
      <EmptyState
        title="Aucun livrable généré"
        description="Importez un dataset pour consulter les rapports d'audit et exporter vos fichiers."
        actionLabel="Importer un dataset"
        onAction={() => setActivePage('import_dataset')}
      />
    );
  }

  const downloadFile = (content: string | Uint8Array, fileName: string, mime: string) => {
    const blob = new Blob([content as any], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    showToast({ type: 'success', title: 'Export téléchargé', detail: fileName });
  };

  const slug = datasetState.name.replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase();

  if (focusPage === 'model_registry') {
    return (
      <div className="space-y-6">
        <PageHeader
          meta={`${datasetState.models.length} modèle(s) enregistré(s)`}
          title="Registre des Modèles"
          subtitle="Historique des modèles entraînés, hyperparamètres retenus et accès direct à l'inférence API."
          primaryAction={{
            label: 'Entraîner un nouveau lot',
            onClick: () => setActivePage('model_training')
          }}
        />

        {datasetState.models.length === 0 ? (
          <EmptyState
            title="Registre vide"
            description="Exécutez un entraînement ML pour enregistrer les modèles et leurs paramètres."
            actionLabel="Aller à Entraînement ML"
            onAction={() => setActivePage('model_training')}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {datasetState.models.map((m) => (
              <article key={m.id} className="dw-surface rounded-xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-mono text-[var(--accent-cyan)]">{m.id}</div>
                    <h3 className="text-base font-bold text-[var(--text-primary)] mt-0.5">
                      {m.name}
                    </h3>
                  </div>
                  {m.is_best && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-primary)]">
                      <Award className="w-4 h-4" />
                      <span>Meilleur</span>
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums pt-2 border-t border-[var(--border-subtle)]">
                  <div>
                    <span className="text-[var(--text-muted)] block font-sans">Stratégie</span>
                    <span>{m.strategy}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)] block font-sans">
                      {m.type === 'regression' ? 'R²' : 'F2 / Recall'}
                    </span>
                    <span className="font-bold text-[var(--text-primary)]">
                      {m.type === 'regression'
                        ? m.r2?.toFixed(3)
                        : `${(m.f2_score * 100).toFixed(1)}% / ${(m.recall * 100).toFixed(1)}%`}
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)] block font-sans">CV Score</span>
                    <span>{m.cv_score_mean.toFixed(3)}</span>
                  </div>
                </div>

                {m.best_params && (
                  <div className="text-[11px] font-mono text-[var(--text-muted)] bg-[var(--bg-elevated)] p-2.5 rounded-lg">
                    Params: {JSON.stringify(m.best_params)}
                  </div>
                )}

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      selectModel(m.id);
                      setActivePage('evaluation');
                    }}
                    className="px-3 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs font-semibold cursor-pointer"
                  >
                    Voir Évaluation
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePage('ml_pipeline')}
                    className="px-3 py-1.5 rounded-lg dw-accent-gradient text-white text-xs font-semibold cursor-pointer"
                  >
                    Tester API
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (focusPage === 'export_center') {
    const cleanRows = datasetState.processed_train_data || datasetState.raw_data;
    const configPayload = {
      project_name: datasetState.name,
      pipeline_version: datasetState.pipeline_version,
      target: datasetState.target,
      split: {
        train_split: datasetState.train_split,
        test_split: datasetState.test_split,
        strategy: datasetState.split_strategy
      },
      feature_decisions: Object.values(datasetState.features).map((f) => ({
        name: f.name,
        detected_type: f.detected_type,
        user_type: f.user_type,
        rule_id: f.recommendation.rule_id,
        decision: f.user_decision.operation,
        secondary: f.user_decision.secondary_operation,
        train_params: f.applied_transformation?.train_parameters
      })),
      smote: datasetState.smote_result,
      models: datasetState.models.map((m) => ({
        id: m.id,
        name: m.name,
        accuracy: m.accuracy,
        precision: m.precision,
        recall: m.recall,
        f1_score: m.f1_score,
        f2_score: m.f2_score,
        roc_auc: m.roc_auc
      }))
    };

    const exportItems = [
      {
        title: 'Dataset Préparé (CSV Sécurisé)',
        desc: 'Export CSV de vos données prêtes pour le ML, protégé contre les injections DDE (=, +, -, @).',
        icon: <Download className="w-4 h-4" />,
        actionLabel: 'Télécharger mon dataset préparé',
        onClick: () => downloadFile(generateSafeCSV(cleanRows), `${slug}_clean.csv`, 'text/csv;charset=utf-8;')
      },
      {
        title: 'Classeur Audit Multi-Onglets (Excel)',
        desc: 'Rapport XLSX complet : Résumé, Profiling, Statistiques, Recommandations, Transformations, SMOTE, Résultats ML et Matrice.',
        icon: <FileSpreadsheet className="w-4 h-4" />,
        actionLabel: 'Télécharger .xlsx',
        onClick: () =>
          downloadFile(
            generateExcelReportWorkbook(datasetState),
            `${slug}_audit_report.xlsx`,
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
          )
      },
      {
        title: 'Rapport Exécutif Autonome (HTML / Print PDF)',
        desc: 'Document HTML autonome prêt à archiver ou imprimer en PDF avec traçabilité complète.',
        icon: <FileText className="w-4 h-4" />,
        actionLabel: 'Télécharger .html',
        onClick: () =>
          downloadFile(generateHTMLReport(datasetState), `${slug}_report.html`, 'text/html;charset=utf-8;')
      },
      {
        title: 'Client Python API Production (predict.py)',
        desc: 'Script Python prêt à interroger GET /api/health et POST /api/predict avec exemples JSON.',
        icon: <FileCode2 className="w-4 h-4" />,
        actionLabel: 'Télécharger .py',
        onClick: () =>
          downloadFile(
            generatePythonPredictScript(datasetState),
            'predict.py',
            'text/x-python;charset=utf-8;'
          )
      },
      {
        title: 'Configuration Pipeline & Artefacts (JSON)',
        desc: 'Export structuré de toutes les décisions, paramètres TRAIN gelés et métriques ML.',
        icon: <FileCode2 className="w-4 h-4" />,
        actionLabel: 'Télécharger .json',
        onClick: () =>
          downloadFile(
            JSON.stringify(configPayload, null, 2),
            `${slug}_pipeline_config.json`,
            'application/json'
          )
      }
    ];

    return (
      <div className="space-y-6">
        <PageHeader
          meta="Étape 5 · Exports sécurisés · Protection CSV DDE active"
          title="Centre d'Export & Livrables"
          subtitle="Téléchargez votre dataset préparé, les rapports d'audit Excel/HTML, le tableau avant/après et le client Python de production."
          secondaryAction={{
            label: 'Voir Aperçu Rapports',
            onClick: () => setActivePage('reports')
          }}
          primaryAction={{
            label: 'Télécharger mon dataset préparé',
            icon: <Download className="w-3.5 h-3.5" />,
            onClick: () => downloadFile(generateSafeCSV(cleanRows), `${slug}_clean.csv`, 'text/csv;charset=utf-8;')
          }}
        />

        <WorkflowGuideBanner
          stepLabel="Où suis-je ? Étape 5 / 5 · Livrables & Exportation"
          whatToDo="Téléchargez votre dataset préparé au format CSV ainsi que le rapport complet d'audit et de modélisation."
          nextLabel="Retour au Dashboard"
          nextPage="dashboard"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {exportItems.map((item) => (
            <article key={item.title} className="dw-surface rounded-xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="w-9 h-9 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--accent-cyan)]">
                  {item.icon}
                </div>
                <h3 className="text-sm font-bold text-[var(--text-primary)]">{item.title}</h3>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{item.desc}</p>
              </div>
              <button
                type="button"
                onClick={item.onClick}
                className="self-start inline-flex items-center gap-1.5 px-4 py-2 rounded-lg dw-accent-gradient text-white text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{item.actionLabel}</span>
              </button>
            </article>
          ))}
        </div>
      </div>
    );
  }

  // Default: Reports Preview Page
  const reportTabs: { id: ReportKind; label: string }[] = [
    { id: 'feature_level', label: 'Traçabilité Variables' },
    { id: 'data_quality', label: 'Qualité Données' },
    { id: 'preprocessing', label: 'Audit Prétraitement' },
    { id: 'leakage', label: 'Anti-Data Leakage' },
    { id: 'evaluation', label: 'Évaluation ML' },
    { id: 'security', label: 'Sécurité' }
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        meta={`${datasetState.name} · v${datasetState.pipeline_version}`}
        title="Rapports d'Audit & Traçabilité"
        subtitle="Prévisualisez chaque section du rapport scientifique avant exportation vers Excel, HTML ou JSON."
        primaryAction={{
          label: "Ouvrir Centre d'Export",
          onClick: () => setActivePage('export_center')
        }}
      />

      <div className="flex flex-wrap gap-1.5 p-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] w-fit">
        {reportTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSelectedReport(t.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              selectedReport === t.id
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <ChartCard title={reportTabs.find((t) => t.id === selectedReport)?.label || 'Rapport'}>
        {selectedReport === 'feature_level' && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs tabular-nums">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th className="py-2 px-3 text-left">Variable</th>
                  <th className="py-2 px-3 text-left">Type</th>
                  <th className="py-2 px-3 text-left">Règle ID</th>
                  <th className="py-2 px-3 text-left">Recommandation</th>
                  <th className="py-2 px-3 text-left">Décision</th>
                  <th className="py-2 px-3 text-left">Statut</th>
                </tr>
              </thead>
              <tbody>
                {Object.values(datasetState.features).map((f) => (
                  <tr key={f.name} className="border-b border-[var(--border-subtle)] last:border-b-0">
                    <td className="py-2 px-3 font-semibold text-[var(--text-primary)]">{f.name}</td>
                    <td className="py-2 px-3 font-mono">{f.user_type || f.detected_type}</td>
                    <td className="py-2 px-3 font-mono text-[var(--accent-cyan)]">{f.recommendation.rule_id}</td>
                    <td className="py-2 px-3">{formatOperationLabel(f.recommendation.operation)}</td>
                    <td className="py-2 px-3">{formatOperationLabel(f.user_decision.operation)}</td>
                    <td className="py-2 px-3 font-mono">{f.user_decision.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {selectedReport === 'data_quality' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono tabular-nums">
            <div className="p-3 rounded-lg bg-[var(--bg-elevated)]">
              <span className="font-sans text-[var(--text-muted)] block">Score qualité</span>
              <span className="text-lg font-bold">{datasetState.quality_score}/100</span>
            </div>
            <div className="p-3 rounded-lg bg-[var(--bg-elevated)]">
              <span className="font-sans text-[var(--text-muted)] block">Cellules manquantes</span>
              <span className="text-lg font-bold">{datasetState.total_missing} ({datasetState.missing_percentage}%)</span>
            </div>
            <div className="p-3 rounded-lg bg-[var(--bg-elevated)]">
              <span className="font-sans text-[var(--text-muted)] block">Lignes dupliquées</span>
              <span className="text-lg font-bold">{datasetState.duplicate_rows}</span>
            </div>
            <div className="p-3 rounded-lg bg-[var(--bg-elevated)]">
              <span className="font-sans text-[var(--text-muted)] block">Mémoire estimée</span>
              <span className="text-lg font-bold">{datasetState.memory_kb} Ko</span>
            </div>
          </div>
        )}

        {selectedReport === 'preprocessing' && (
          <div className="space-y-2 text-xs">
            {auditTrail.length === 0 ? (
              <p className="text-[var(--text-muted)]">
                Exécutez le pipeline de prétraitement pour générer le journal d&apos;audit des paramètres TRAIN.
              </p>
            ) : (
              auditTrail.map((rec, i) => (
                <div key={i} className="p-3 rounded-lg bg-[var(--bg-elevated)] flex flex-wrap justify-between gap-2 font-mono">
                  <span>
                    <strong className="text-[var(--text-primary)]">{rec.feature_name}</strong> · {rec.applied_action}
                  </span>
                  <span className="text-[var(--text-muted)]">
                    Params: {JSON.stringify(rec.train_learned_parameters)}
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {selectedReport === 'leakage' && (
          <div className="text-xs text-[var(--text-secondary)] space-y-2 leading-relaxed">
            <p>
              <strong>Isolation Train/Test :</strong> Split exécuté avant tout calcul statistique (
              {Math.round(datasetState.train_split * 100)}% Train / {Math.round(datasetState.test_split * 100)}% Test,
              stratégie <code className="font-mono">{datasetState.split_strategy}</code>).
            </p>
            <p>
              <strong>SMOTE :</strong>{' '}
              {datasetState.smote_result?.applied
                ? `${datasetState.smote_result.synthetic_samples_created} observations synthétiques générées sur TRAIN uniquement. Distribution TEST strictement inchangée.`
                : 'Aucun suréchantillonnage synthétique appliqué.'}
            </p>
          </div>
        )}

        {selectedReport === 'evaluation' && (
          <div className="text-xs">
            {datasetState.models.length === 0 ? (
              <p className="text-[var(--text-muted)]">Aucun modèle entraîné pour le moment.</p>
            ) : (
              <ul className="space-y-2 font-mono">
                {datasetState.models.map((m) => (
                  <li key={m.id} className="p-3 rounded-lg bg-[var(--bg-elevated)] flex flex-wrap justify-between gap-2">
                    <span className="font-semibold text-[var(--text-primary)]">{m.name}</span>
                    <span>
                      {m.type === 'regression'
                        ? `R²=${m.r2} · MAE=${m.mae} · RMSE=${m.rmse}`
                        : `Recall=${(m.recall * 100).toFixed(1)}% · Prec=${(m.precision * 100).toFixed(1)}% · F2=${(m.f2_score * 100).toFixed(1)}% · AUC=${m.roc_auc}`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {selectedReport === 'security' && (
          <div className="text-xs text-[var(--text-secondary)] space-y-2 leading-relaxed">
            <p>Protection active contre l&apos;injection de formules CSV/Excel (=, +, -, @, Tab, CR), la traversée de chemin (../) et les extensions non structurées.</p>
            <p>En-têtes HTTP de sécurité appliqués côté Express : X-Content-Type-Options, X-Frame-Options, X-XSS-Protection.</p>
          </div>
        )}
      </ChartCard>
    </div>
  );
};
