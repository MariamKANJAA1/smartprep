/** CSS index.css
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useEffect } from 'react';
import { X, CheckCircle2, AlertTriangle, Info } from 'lucide-react';
import { useWorkspaceStore } from './store/useWorkspaceStore';
import { AppSidebar } from './components/ui/AppSidebar';
import { Topbar } from './components/ui/Topbar';
import { HeaderPipelineRail } from './components/ui/HeaderPipelineRail';
import { FeatureDetailPanel } from './components/workspace/FeatureDetailPanel';
import { GeminiChatbot } from './components/GeminiChatbot';
import { LoadingState } from './components/ui/LoadingState';
import { ErrorBoundary } from './components/ui/ErrorBoundary';

// Pages are code-split so heavy dependencies (three.js, charts, xlsx) load on demand.
const page = <K extends string>(loader: () => Promise<Record<K, React.ComponentType<any>>>, name: K) =>
  lazy(() => loader().then((m) => ({ default: m[name] })));

// 4 Main Tabs (TP 4)
const TabImportConfig = page(() => import('./components/tabs/TabImportConfig'), 'TabImportConfig');
const TabExplorationEda = page(() => import('./components/tabs/TabExplorationEda'), 'TabExplorationEda');
const TabPreprocessingCleaning = page(() => import('./components/tabs/TabPreprocessingCleaning'), 'TabPreprocessingCleaning');
const TabExecutionExport = page(() => import('./components/tabs/TabExecutionExport'), 'TabExecutionExport');

const HomePage = page(() => import('./pages/HomePage'), 'HomePage');
const DashboardPage = page(() => import('./pages/DashboardPage'), 'DashboardPage');
const RecentProjectsPage = page(() => import('./pages/RecentProjectsPage'), 'RecentProjectsPage');
const ImportDatasetPage = page(() => import('./pages/ImportDatasetPage'), 'ImportDatasetPage');
const DataProfilingPage = page(() => import('./pages/DataProfilingPage'), 'DataProfilingPage');
const FeatureExplorerPage = page(() => import('./pages/FeatureExplorerPage'), 'FeatureExplorerPage');
const DataQualityPage = page(() => import('./pages/DataQualityPage'), 'DataQualityPage');
const RecommendationsPage = page(() => import('./pages/RecommendationsPage'), 'RecommendationsPage');
const PreprocessingStudioPage = page(() => import('./pages/PreprocessingStudioPage'), 'PreprocessingStudioPage');
const MLWorkspacePage = page(() => import('./pages/MLWorkspacePage'), 'MLWorkspacePage');
const EvaluationCenterPage = page(() => import('./pages/EvaluationCenterPage'), 'EvaluationCenterPage');
const DeliverablesPage = page(() => import('./pages/DeliverablesPage'), 'DeliverablesPage');
const SystemPage = page(() => import('./pages/SystemPage'), 'SystemPage');

export function App() {
  const {
    theme,
    activePage,
    datasetState,
    rightPanelOpen,
    selectedFeatureName,
    setRightPanelOpen,
    toast,
    clearToast
  } = useWorkspaceStore();

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      clearToast();
    }, 5000);
    return () => clearTimeout(timer);
  }, [toast, clearToast]);

  const renderPage = () => {
    switch (activePage) {
      // ONGLET 1 — Importation & Configuration
      case 'home':
      case 'recent_projects':
      case 'import_dataset':
        return <TabImportConfig />;

      // ONGLET 2 — Analyse Exploratoire (EDA) (Dashboard, Profiling, Explorer, Quality)
      case 'dashboard':
      case 'data_profiling':
      case 'feature_explorer':
      case 'data_quality':
        return <TabExplorationEda />;

      // ONGLET 3 — Preprocessing & Cleaning (Recommandations, Ateliers, Avant/Après)
      case 'recommendations':
      case 'missing_values':
      case 'outliers_analysis':
      case 'encoding_studio':
      case 'scaling_studio':
      case 'feature_engineering':
      case 'feature_selection':
      case 'before_after':
        return <TabPreprocessingCleaning />;

      // ONGLET 4 — Exécution & Export (Anti-Leakage, SMOTE, ML, Évaluation, Exports Excel)
      case 'model_training':
      case 'leakage_audit':
      case 'class_imbalance':
      case 'dataset_splitting':
      case 'hyperparameter_tuning':
      case 'latent_space_3d':
      case 'api_simulation':
      case 'ml_pipeline':
      case 'evaluation':
      case 'reports':
      case 'export_center':
      case 'model_registry':
        return <TabExecutionExport />;

      case 'security':
      case 'settings':
        return <SystemPage focusPage={activePage} />;
      default:
        return <TabImportConfig />;
    }
  };

  const showInspector = Boolean(rightPanelOpen && selectedFeatureName && datasetState);

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)] ">
      <AppSidebar />

      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        <Topbar />
        <HeaderPipelineRail />

        <div className="flex-1 flex min-w-0 relative">
          <main className="flex-1 min-w-0 w-full px-3 sm:px-4 lg:px-5 pt-4 pb-24">
            <ErrorBoundary resetKey={activePage}>
              <Suspense fallback={<LoadingState label="Chargement de l'atelier..." />}>
                {renderPage()}
              </Suspense>
            </ErrorBoundary>
          </main>

          {/* Desktop docked Feature Detail Inspector */}
          {showInspector && (
            <div className="hidden xl:block shrink-0">
              <div className="sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto">
                <FeatureDetailPanel />
              </div>
            </div>
          )}

          {/* Responsive slide-over Feature Detail Inspector (< xl) */}
          {showInspector && (
            <div className="xl:hidden fixed inset-0 z-50 flex justify-end">
              <button
                type="button"
                aria-label="Fermer l'inspecteur de variable"
                onClick={() => setRightPanelOpen(false)}
                className="fixed inset-0 bg-black/60"
              />
              <div className="relative z-10 w-[340px] max-w-[92vw] h-full overflow-y-auto">
                <FeatureDetailPanel />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Non-blocking Toast Banner */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-4 sm:left-auto sm:right-40 z-50 max-w-sm dw-surface rounded-xl px-4 py-3 shadow-xl flex items-start gap-3"
        >
          <span className="mt-0.5 shrink-0">
            {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 text-[var(--status-success)]" />}
            {toast.type === 'error' && <AlertTriangle className="w-4 h-4 text-[var(--status-error)]" />}
            {toast.type === 'warning' && <AlertTriangle className="w-4 h-4 text-[var(--status-warning)]" />}
            {toast.type === 'info' && <Info className="w-4 h-4 text-[var(--status-info)]" />}
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-[var(--text-primary)]">{toast.title}</div>
            {toast.detail && (
              <div className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                {toast.detail}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={clearToast}
            aria-label="Fermer la notification"
            className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <GeminiChatbot
        currentDatasetName={datasetState?.name || 'DATAWISE Workspace'}
        targetColumn={datasetState?.target.column_name}
        qualityScore={datasetState?.quality_score}
      />
    </div>
  );
}

export default App;
