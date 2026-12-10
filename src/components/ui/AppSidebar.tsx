/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Professional Modern SaaS Sidebar Navigation (12 Pipeline Modules)
 */

import React from 'react';
import {
  Upload,
  LayoutDashboard,
  SlidersHorizontal,
  Scale,
  GitCompare,
  FileSpreadsheet,
  Layers,
  ChevronRight,
  Sparkles,
  Cpu,
  Compass,
  Award,
  FileCheck2,
  Rocket,
  Activity,
  X
} from 'lucide-react';
import { NavPageId, useWorkspaceStore } from '../../store/useWorkspaceStore';
import { PRELOADED_DATASETS } from '../../engine/datasets';

export interface MainModuleTab {
  id: NavPageId;
  label: string;
  sublabel: string;
  icon: React.ComponentType<{ className?: string }>;
  matchPages: NavPageId[];
  isApplicable?: (targetTask?: string, hasImbalance?: boolean) => boolean;
}

export const MAIN_MODULE_TABS: MainModuleTab[] = [
  {
    id: 'import_dataset',
    label: '01. Import & Setup',
    sublabel: 'Problème ML & Cible',
    icon: Upload,
    matchPages: ['import_dataset', 'home', 'recent_projects']
  },
  {
    id: 'dashboard',
    label: '02. EDA & Profilage',
    sublabel: 'Exploration & Santé Données',
    icon: LayoutDashboard,
    matchPages: ['dashboard', 'data_profiling', 'feature_explorer', 'data_quality']
  },
  {
    id: 'recommendations',
    label: '03. Recommandations',
    sublabel: 'Diagnostics Statistiques',
    icon: Sparkles,
    matchPages: ['recommendations']
  },
  {
    id: 'missing_values',
    label: '04. Cleaning & Prep',
    sublabel: 'Pipeline de Transformations',
    icon: SlidersHorizontal,
    matchPages: [
      'missing_values',
      'outliers_analysis',
      'encoding_studio',
      'scaling_studio',
      'feature_engineering',
      'feature_selection',
      'before_after'
    ]
  },
  {
    id: 'smote_module',
    label: '05. Class Imbalance',
    sublabel: 'Déséquilibre & SMOTE (Train)',
    icon: Scale,
    matchPages: ['smote_module', 'class_imbalance'],
    isApplicable: (taskType, isImbalanced) =>
      Boolean(taskType?.startsWith('classification') && isImbalanced)
  },
  {
    id: 'cross_validation',
    label: '06. Cross-Validation',
    sublabel: 'K-Fold & Robustesse',
    icon: GitCompare,
    matchPages: ['cross_validation', 'leakage_audit', 'dataset_splitting']
  },
  {
    id: 'model_lab',
    label: '07. Model Lab',
    sublabel: 'Sélection & Hyperparamètres',
    icon: Compass,
    matchPages: ['model_lab', 'model_training', 'hyperparameter_tuning']
  },
  {
    id: 'final_evaluation',
    label: '08. Final Evaluation',
    sublabel: 'Test Isolé & Métriques',
    icon: Award,
    matchPages: ['final_evaluation', 'evaluation']
  },
  {
    id: 'explainability',
    label: '09. Interprétabilité',
    sublabel: 'Biais & Validation',
    icon: FileCheck2,
    matchPages: ['explainability']
  },
  {
    id: 'deployment',
    label: '10. Déploiement',
    sublabel: 'Package Joblib & API REST',
    icon: Rocket,
    matchPages: ['deployment', 'ml_pipeline', 'api_simulation', 'latent_space_3d']
  },
  {
    id: 'monitoring',
    label: '11. Monitoring',
    sublabel: 'Data Drift & Maintenance',
    icon: Activity,
    matchPages: ['monitoring']
  },
  {
    id: 'reports',
    label: '12. Rapports & Export',
    sublabel: 'Cahier Excel & Audits',
    icon: FileSpreadsheet,
    matchPages: ['reports', 'export_center', 'model_registry']
  }
];

export function getPageMeta(pageId: NavPageId): { group: string; label: string } {
  const mod = MAIN_MODULE_TABS.find((m) => m.matchPages.includes(pageId));
  if (mod) return { group: 'Module', label: mod.label };
  return { group: 'Workspace', label: pageId };
}

export const AppSidebar: React.FC = () => {
  const {
    activePage,
    setActivePage,
    mobileNavOpen,
    setMobileNavOpen,
    datasetState,
    loadPreloadedDataset
  } = useWorkspaceStore();

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileNavOpen && (
        <div
          role="presentation"
          onClick={() => setMobileNavOpen(false)}
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-40 lg:hidden"
        />
      )}

      {/* Main High-End Obsidian Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#0B132B] text-slate-300 flex flex-col border-r border-slate-800 transition-transform duration-300 lg:static lg:translate-x-0 shrink-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 px-4 sm:px-5 border-b border-slate-800/80 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setActivePage('import_dataset');
              setMobileNavOpen(false);
            }}
            className="flex items-center gap-3 cursor-pointer group text-left min-w-0"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-blue-500/25 group-hover:scale-105 transition-transform shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-base tracking-tight text-white font-sans truncate">
                  SmartPrep<span className="text-blue-500">.AI</span>
                </span>
              </div>
              <span className="text-[10px] font-mono tracking-wider uppercase text-slate-400 block -mt-0.5">
                ML Studio
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Fermer la navigation"
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 12 Primary Modules Navigation */}
        <div className="flex-1 px-3 py-5 overflow-y-auto space-y-6">
          <div>
            <div className="px-3 mb-2.5 flex items-center justify-between">
              <span className="text-[10px] font-bold tracking-widest text-slate-400 uppercase font-mono">
                Modules du Pipeline
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
            </div>

            <nav aria-label="Navigation principale" className="space-y-1">
              {MAIN_MODULE_TABS.map((tab) => {
                const isActive = tab.matchPages.includes(activePage);
                const Icon = tab.icon;

                // Check condition for SMOTE/Class Imbalance
                const isImbalanced =
                  datasetState?.target?.is_imbalanced ||
                  (datasetState?.target?.imbalance_ratio || 1) > 1.5;
                const isApplicable =
                  !tab.isApplicable ||
                  tab.isApplicable(datasetState?.target.task_type, isImbalanced);

                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActivePage(tab.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full group text-left px-3 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-2.5 relative ${
                      isActive
                        ? 'bg-blue-600 text-white font-semibold shadow-lg shadow-blue-600/30'
                        : isApplicable
                        ? 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                        : 'text-slate-500 hover:text-slate-300 opacity-65'
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-800/80 text-slate-400 group-hover:text-blue-400 group-hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium truncate flex items-center gap-1.5">
                        <span className="truncate">{tab.label}</span>
                        {!isApplicable && (
                          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 shrink-0">
                            N/A
                          </span>
                        )}
                      </div>
                      <div
                        className={`text-[10px] truncate ${
                          isActive ? 'text-blue-100' : 'text-slate-400'
                        }`}
                      >
                        {tab.sublabel}
                      </div>
                    </div>

                    {isActive && <ChevronRight className="w-3.5 h-3.5 text-white/80 shrink-0" />}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Quick Demo Dataset Switcher */}
          <div className="pt-4 border-t border-slate-800/80">
            <div className="px-3 mb-2 flex items-center justify-between">
              <span className="text-[10px] font-bold tracking-widest text-slate-400 uppercase font-mono">
                Jeux de Données Démo
              </span>
              <Sparkles className="w-3 h-3 text-amber-400" />
            </div>

            <div className="space-y-1 px-1">
              {PRELOADED_DATASETS.slice(0, 3).map((ds) => (
                <button
                  key={ds.id}
                  type="button"
                  onClick={() => {
                    loadPreloadedDataset(ds.id);
                    setActivePage('dashboard');
                    setMobileNavOpen(false);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-slate-400 hover:text-white hover:bg-slate-800/50 transition-colors truncate block cursor-pointer"
                >
                  <span className="font-medium text-slate-300">» {ds.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Sidebar Footer with Engine Status */}
        <div className="p-4 border-t border-slate-800 bg-[#070D1E] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center shrink-0 border border-blue-500/20">
              <Cpu className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-white flex items-center gap-1.5">
                <span>SmartPrep Engine</span>
              </div>
              <p className="text-[10px] text-slate-400 truncate">Machine Learning Studio</p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
