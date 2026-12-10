/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Professional Modern SaaS 12-Stage Pipeline Navigation Rail
 */

import React from 'react';
import {
  Upload,
  LayoutDashboard,
  SlidersHorizontal,
  GitCompare,
  FileSpreadsheet,
  Check,
  ArrowRight,
  Scale,
  Compass,
  Award,
  FileCheck2,
  Rocket,
  Activity,
  Sparkles
} from 'lucide-react';
import { DatasetState } from '../../types/data';
import { NavPageId, useWorkspaceStore } from '../../store/useWorkspaceStore';

export interface ModulePipelineStep {
  num: number;
  id: NavPageId;
  matchPages: NavPageId[];
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  isCompleted: (s: DatasetState | null) => boolean;
  statusBadge: (s: DatasetState | null) => string;
  isApplicable?: (targetTask?: string, hasImbalance?: boolean) => boolean;
}

export const MODULE_PIPELINE_STEPS: ModulePipelineStep[] = [
  {
    num: 1,
    id: 'import_dataset',
    matchPages: ['import_dataset', 'home', 'recent_projects'],
    label: '01. Import & Setup',
    icon: Upload,
    isCompleted: (s) => Boolean(s),
    statusBadge: (s) => (s ? `${s.total_rows.toLocaleString()} lig.` : 'En attente')
  },
  {
    num: 2,
    id: 'dashboard',
    matchPages: ['dashboard', 'data_profiling', 'feature_explorer', 'data_quality'],
    label: '02. EDA & Profilage',
    icon: LayoutDashboard,
    isCompleted: (s) => Boolean(s),
    statusBadge: (s) => (s ? `${s.quality_score}/100 Santé` : 'Non profilé')
  },
  {
    num: 3,
    id: 'recommendations',
    matchPages: ['recommendations'],
    label: '03. Recommandations',
    icon: Sparkles,
    isCompleted: (s) =>
      Boolean(
        s &&
          Object.values(s.features).some(
            (f) =>
              f.user_decision.status === 'accepted' ||
              f.user_decision.status === 'modified' ||
              f.user_decision.status === 'applied'
          )
      ),
    statusBadge: (s) => {
      if (!s) return '0 déc.';
      const count = Object.values(s.features).filter((f) => f.user_decision.status !== 'proposed').length;
      return `${count}/${s.total_columns} décidées`;
    }
  },
  {
    num: 4,
    id: 'missing_values',
    matchPages: [
      'missing_values',
      'outliers_analysis',
      'encoding_studio',
      'scaling_studio',
      'feature_engineering',
      'feature_selection',
      'before_after'
    ],
    label: '04. Cleaning & Prep',
    icon: SlidersHorizontal,
    isCompleted: (s) => Boolean(s && s.processed_train_data),
    statusBadge: (s) => (s?.processed_train_data ? 'Train/Test Prêts' : 'En attente')
  },
  {
    num: 5,
    id: 'smote_module',
    matchPages: ['smote_module', 'class_imbalance'],
    label: '05. Class Imbalance',
    icon: Scale,
    isCompleted: (s) => Boolean(s && (s.smote_result || !s.target.is_imbalanced)),
    statusBadge: (s) =>
      s?.target.task_type.startsWith('regression')
        ? 'Désactivé (Rég.)'
        : (s?.target.imbalance_ratio || 1) <= 1.5
        ? 'Équilibré (OK)'
        : s?.smote_result?.applied
        ? 'SMOTE Appliqué'
        : 'À calibrer',
    isApplicable: (taskType, isImbalanced) =>
      Boolean(taskType?.startsWith('classification') && isImbalanced)
  },
  {
    num: 6,
    id: 'cross_validation',
    matchPages: ['cross_validation', 'leakage_audit', 'dataset_splitting'],
    label: '06. Cross-Validation',
    icon: GitCompare,
    isCompleted: (s) => Boolean(s && s.models.length > 0),
    statusBadge: (s) => (s && s.models.length > 0 ? `${s.models.length} folds testés` : 'Non exécutée')
  },
  {
    num: 7,
    id: 'model_lab',
    matchPages: ['model_lab', 'model_training', 'hyperparameter_tuning'],
    label: '07. Model Lab',
    icon: Compass,
    isCompleted: (s) => Boolean(s && s.selected_model_id),
    statusBadge: (s) => (s?.selected_model_id ? 'Modèle Retenu ✓' : 'À choisir')
  },
  {
    num: 8,
    id: 'final_evaluation',
    matchPages: ['final_evaluation', 'evaluation'],
    label: '08. Final Eval',
    icon: Award,
    isCompleted: (s) => Boolean(s && s.models.length > 0),
    statusBadge: (s) => (s && s.models.length > 0 ? 'Test Isolé ✓' : 'En attente')
  },
  {
    num: 9,
    id: 'explainability',
    matchPages: ['explainability'],
    label: '09. Interprétabilité',
    icon: FileCheck2,
    isCompleted: (s) => Boolean(s && s.human_approval?.approved),
    statusBadge: (s) => (s?.human_approval?.approved ? 'Validé ✓' : 'Non signé')
  },
  {
    num: 10,
    id: 'deployment',
    matchPages: ['deployment', 'ml_pipeline', 'api_simulation', 'latent_space_3d'],
    label: '10. Déploiement',
    icon: Rocket,
    isCompleted: (s) => Boolean(s && s.deployment_artifact),
    statusBadge: (s) => (s?.deployment_artifact ? 'API Prête' : 'Non packagé')
  },
  {
    num: 11,
    id: 'monitoring',
    matchPages: ['monitoring'],
    label: '11. Monitoring',
    icon: Activity,
    isCompleted: (s) => Boolean(s && (s.monitoring_state?.total_inferences || 0) > 0),
    statusBadge: (s) => (s && s.monitoring_state?.data_drift_detected ? 'Dérive !' : 'Stable')
  },
  {
    num: 12,
    id: 'reports',
    matchPages: ['reports', 'export_center', 'model_registry'],
    label: '12. Rapports',
    icon: FileSpreadsheet,
    isCompleted: (s) => Boolean(s && s.processed_train_data),
    statusBadge: (s) => (s?.processed_train_data ? 'Exports prêts' : 'En attente')
  }
];

export const HeaderPipelineRail: React.FC = () => {
  const { activePage, setActivePage, datasetState } = useWorkspaceStore();
  const isImbalanced =
    datasetState?.target?.is_imbalanced ||
    (datasetState?.target?.imbalance_ratio || 1) > 1.5;

  return (
    <div className="bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] px-4 sm:px-6 py-2">
      <nav aria-label="Progression du pipeline ML" className="overflow-x-auto dw-rail-scroll pb-0.5">
        <ol className="flex items-center gap-1.5 min-w-max">
          {MODULE_PIPELINE_STEPS.map((step, idx) => {
            const isActive = step.matchPages.includes(activePage);
            const done = step.isCompleted(datasetState);
            const isApplicable =
              !step.isApplicable ||
              step.isApplicable(datasetState?.target.task_type, isImbalanced);

            return (
              <React.Fragment key={step.id}>
                <li>
                  <button
                    type="button"
                    onClick={() => setActivePage(step.id)}
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      isActive
                        ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-600 text-blue-600 dark:text-blue-400 shadow-xs'
                        : !isApplicable
                        ? 'bg-transparent border-transparent text-[var(--text-muted)] opacity-55 hover:opacity-85'
                        : done
                        ? 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-blue-400'
                        : 'bg-transparent border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-lg flex items-center justify-center text-[10px] font-bold shrink-0 ${
                        done && !isActive && isApplicable
                          ? 'bg-emerald-500 text-white'
                          : isActive
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-200 dark:bg-slate-800 text-[var(--text-muted)]'
                      }`}
                    >
                      {done && !isActive && isApplicable ? <Check className="w-3 h-3" /> : step.num}
                    </span>

                    <span className="truncate">{step.label}</span>

                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0 ${
                        isActive
                          ? 'bg-blue-600/10 text-blue-600 dark:text-blue-400 font-bold'
                          : !isApplicable
                          ? 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                          : done
                          ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {!isApplicable ? 'N/A' : step.statusBadge(datasetState)}
                    </span>
                  </button>
                </li>

                {idx < MODULE_PIPELINE_STEPS.length - 1 && (
                  <li aria-hidden="true" className="text-[var(--text-muted)] opacity-30 shrink-0">
                    <ArrowRight className="w-3 h-3" />
                  </li>
                )}
              </React.Fragment>
            );
          })}
        </ol>
      </nav>
    </div>
  );
};
