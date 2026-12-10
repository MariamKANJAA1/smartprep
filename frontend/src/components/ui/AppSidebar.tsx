/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  LayoutDashboard,
  Upload,
  Sparkles,
  Download,
  Bot,
  PanelLeftClose,
  PanelLeftOpen,
  X
} from 'lucide-react';
import { NavPageId, useWorkspaceStore } from '../../store/useWorkspaceStore';
import { PRELOADED_DATASETS } from '../../engine/datasets';

export interface MainTabItem {
  id: NavPageId;
  label: string;
  icon: React.ReactNode;
  matchPages: NavPageId[];
}

export const MAIN_TABS: MainTabItem[] = [
  {
    id: 'import_dataset',
    label: '1. Import & Configuration',
    icon: <Upload className="w-4 h-4 text-[var(--accent-primary)]" />,
    matchPages: ['import_dataset', 'home', 'recent_projects']
  },
  {
    id: 'dashboard',
    label: '2. Analyse EDA & Profiling',
    icon: <LayoutDashboard className="w-4 h-4 text-[var(--accent-cyan)]" />,
    matchPages: ['dashboard', 'eda', 'data_profiling', 'feature_explorer', 'data_quality']
  },
  {
    id: 'recommendations',
    label: '3. Preprocessing & Cleaning',
    icon: <Sparkles className="w-4 h-4 text-[var(--accent-violet)]" />,
    matchPages: [
      'recommendations',
      'preprocessing',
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
    id: 'model_training',
    label: '4. Exécution & Export',
    icon: <Download className="w-4 h-4 text-[var(--status-success)]" />,
    matchPages: [
      'model_training',
      'execution',
      'class_imbalance',
      'dataset_splitting',
      'leakage_audit',
      'hyperparameter_tuning',
      'evaluation',
      'latent_space_3d',
      'api_simulation',
      'ml_pipeline',
      'export_center',
      'reports',
      'model_registry'
    ]
  }
];

const PAGE_TITLES: Record<string, { group: string; label: string }> = {
  import_dataset: { group: 'Onglet 1', label: 'Importation & Configuration' },
  home: { group: 'Onglet 1', label: 'Accueil' },
  recent_projects: { group: 'Onglet 1', label: 'Projets Récents' },
  dashboard: { group: 'Onglet 2', label: 'Analyse Exploratoire (EDA)' },
  eda: { group: 'Onglet 2', label: 'Analyse Exploratoire (EDA)' },
  data_profiling: { group: 'Onglet 2 - EDA', label: 'Profilage des Variables' },
  feature_explorer: { group: 'Onglet 2 - EDA', label: 'Explorateur de Données' },
  data_quality: { group: 'Onglet 2 - EDA', label: 'Qualité des Données' },
  recommendations: { group: 'Onglet 3', label: 'Preprocessing & Cleaning' },
  preprocessing: { group: 'Onglet 3', label: 'Preprocessing & Cleaning' },
  missing_values: { group: 'Onglet 3 - Nettoyage', label: 'Valeurs Manquantes' },
  outliers_analysis: { group: 'Onglet 3 - Nettoyage', label: 'Analyse des Outliers' },
  encoding_studio: { group: 'Onglet 3 - Preprocessing', label: "Studio d'Encodage" },
  scaling_studio: { group: 'Onglet 3 - Preprocessing', label: 'Studio de Scaling' },
  before_after: { group: 'Onglet 3 - Preprocessing', label: 'Comparaison Avant / Après' },
  model_training: { group: 'Onglet 4', label: 'Exécution & Export' },
  execution: { group: 'Onglet 4', label: 'Exécution & Export' },
  class_imbalance: { group: 'Onglet 4 - ML', label: 'Déséquilibre & SMOTE' },
  leakage_audit: { group: 'Onglet 4 - ML', label: 'Audit Anti-Leakage' },
  evaluation: { group: 'Onglet 4 - ML', label: 'Évaluation & Métriques' },
  export_center: { group: 'Onglet 4 - Export', label: "Centre d'Export" },
};

export function getPageMeta(page: NavPageId): { group: string; label: string } {
  if (PAGE_TITLES[page]) return PAGE_TITLES[page];
  const found = MAIN_TABS.find((t) => t.matchPages.includes(page) || t.id === page);
  if (found) return { group: 'Navigation', label: found.label };
  return { group: 'Workspace', label: 'SmartPrep AI' };
}

export const AppSidebar: React.FC = () => {
  const {
    activePage,
    setActivePage,
    sidebarCollapsed,
    setSidebarCollapsed,
    mobileNavOpen,
    setMobileNavOpen,
    datasetState,
    loadPreloadedDataset
  } = useWorkspaceStore();

  const selectedPreloadedId =
    PRELOADED_DATASETS.find((d) => d.name === datasetState?.name)?.id || 'custom';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[var(--bg-sidebar)] border-r border-[var(--border-subtle)] select-none">
      {/* Brand Lockup */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-[var(--border-subtle)] shrink-0">
        <button
          type="button"
          onClick={() => setActivePage('import_dataset')}
          className="flex items-center gap-2.5 min-w-0 cursor-pointer text-left"
        >
          <img
            src="/assets/smartprep-head.png"
            alt="Logo SmartPrep AI"
            referrerPolicy="no-referrer"
            className="w-8 h-8 object-contain shrink-0"
          />
          {!sidebarCollapsed && (
            <span className="font-serif-display font-semibold text-lg tracking-wide text-[var(--text-primary)] whitespace-nowrap truncate">
              SmartPrep AI
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          aria-label={sidebarCollapsed ? 'Déplier la barre latérale' : 'Réduire la barre latérale'}
          className="hidden lg:inline-flex p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
        >
          {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Fermer le menu"
          className="lg:hidden p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Dataset Selector */}
      {!sidebarCollapsed && (
        <div className="px-3 py-3 border-b border-[var(--border-subtle)] shrink-0">
          <label
            htmlFor="sidebar-dataset-select"
            className="block text-[11px] font-medium text-[var(--text-muted)] mb-1.5"
          >
            Dataset actif
          </label>
          <select
            id="sidebar-dataset-select"
            value={selectedPreloadedId}
            onChange={(e) => {
              if (e.target.value !== 'custom') loadPreloadedDataset(e.target.value);
            }}
            className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)] cursor-pointer"
          >
            {selectedPreloadedId === 'custom' && (
              <option value="custom">{datasetState?.name || 'Dataset importé'}</option>
            )}
            {PRELOADED_DATASETS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Navigation: 4 Main Tabs Only */}
      <nav aria-label="Navigation principale" className="flex-1 overflow-y-auto px-2.5 py-3 space-y-3">
        <div>
          {!sidebarCollapsed && (
            <div className="px-2 py-1 text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
              Onglets Principaux
            </div>
          )}

          <div className="mt-1 space-y-1">
            {MAIN_TABS.map((item) => {
              const isActive = activePage === item.id || item.matchPages.includes(activePage);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActivePage(item.id)}
                  title={sidebarCollapsed ? item.label : undefined}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] font-semibold border border-[var(--border-strong)] shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60 border border-transparent'
                  } ${sidebarCollapsed ? 'justify-center px-0' : ''}`}
                >
                  <span
                    className={`shrink-0 ${
                      isActive ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {item.icon}
                  </span>
                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </div>
        </div>

        {/* Mentor IA Gemini shortcut */}
        <div className="pt-2 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => {
              window.dispatchEvent(new CustomEvent('smartprep:open-mentor'));
              setMobileNavOpen(false);
            }}
            title={sidebarCollapsed ? 'Mentor IA Gemini' : undefined}
            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60 border border-transparent ${
              sidebarCollapsed ? 'justify-center px-0' : ''
            }`}
          >
            <span className="shrink-0 text-[var(--accent-primary)]">
              <Bot className="w-4 h-4" />
            </span>
            {!sidebarCollapsed && <span className="truncate">Mentor IA Gemini</span>}
          </button>
        </div>
      </nav>

      {/* Workspace Mode Footer */}
      {!sidebarCollapsed && datasetState && (
        <div className="p-3 border-t border-[var(--border-subtle)] shrink-0">
          <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
            Mode : {datasetState.preprocessing_mode === 'hybrid' ? 'Hybride guidé' : datasetState.preprocessing_mode}
          </div>
          <div className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums truncate">
            {datasetState.total_rows} lignes · {datasetState.total_columns} variables
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ${
          sidebarCollapsed ? 'w-[68px]' : 'w-[252px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <button
            type="button"
            aria-label="Fermer le menu latéral"
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 bg-black/60"
          />
          <aside className="relative z-10 w-[264px] max-w-[85vw] h-full">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
};
