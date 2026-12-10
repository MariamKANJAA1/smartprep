/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Tab 4: Exécution & Export (TP 4)
 * Contrôle Anti-Data Leakage, Gestion du Déséquilibre & SMOTE sur Train seul,
 * Entraînement et Évaluation ML, et Centre d'Exportation & Rapport Excel complet.
 */

import React, { useState } from 'react';
import {
  Lock,
  Scale,
  Cpu,
  Target,
  Download,
  FileSpreadsheet,
  Award,
  ArrowRight,
  ShieldCheck,
  CheckCircle2
} from 'lucide-react';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { MLWorkspacePage } from '../../pages/MLWorkspacePage';
import { EvaluationCenterPage } from '../../pages/EvaluationCenterPage';
import { DeliverablesPage } from '../../pages/DeliverablesPage';
import { EmptyState } from '../ui/EmptyState';

type ExecutionSubView =
  | 'leakage_split'
  | 'imbalance_smote'
  | 'training'
  | 'evaluation'
  | 'export';

export const TabExecutionExport: React.FC = () => {
  const { datasetState, setActivePage, showToast } = useWorkspaceStore();
  const [subView, setSubView] = useState<ExecutionSubView>('leakage_split');
  const [isExportingExcel, setIsExportingExcel] = useState(false);

  if (!datasetState) {
    return (
      <EmptyState
        title="Aucun dataset actif pour l'exécution ML"
        description="Veuillez d'abord importer un dataset et configurer vos transformations dans les onglets précédents."
        actionLabel="Aller à l'Importation"
        onAction={() => setActivePage('import_dataset')}
      />
    );
  }

  // Handle direct Excel export via backend API or fallback
  const handleDownloadExcelReport = async () => {
    setIsExportingExcel(true);
    try {
      // First attempt to call the FastAPI backend
      const response = await fetch('/api/upload', { method: 'GET' }).catch(() => null);
      
      // If backend is active or direct export
      const directUrl = `/api/report_excel`;
      window.location.href = directUrl;
      showToast({
        type: 'success',
        title: 'Génération du Rapport Excel lancée',
        detail: 'Rapport complet 7 feuilles (.xlsx) avec audit anti-leakage et SMOTE.'
      });
    } catch (e) {
      // Fallback to client side generator
      const { generateExcelReportWorkbook } = await import('../../engine/exportReports');
      const bytes = generateExcelReportWorkbook(datasetState);
      const blob = new Blob([bytes as any], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `SmartPrep_Rapport_Complet_${datasetState.name.replace(/[^a-zA-Z0-9]/g, '_')}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      showToast({
        type: 'success',
        title: 'Rapport Excel généré avec succès',
        detail: 'Fichier Excel multi-feuilles téléchargé.'
      });
    } finally {
      setIsExportingExcel(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Barre de navigation interne de l'Exécution & Export */}
      <div className="dw-surface rounded-xl p-2 flex flex-wrap items-center justify-between gap-3 shadow-sm border border-[var(--border-subtle)]">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSubView('leakage_split')}
            className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              subView === 'leakage_split'
                ? 'dw-accent-gradient text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <Lock className="w-4 h-4" />
            <span>Anti-Leakage & Split</span>
          </button>

          <button
            type="button"
            onClick={() => setSubView('imbalance_smote')}
            className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              subView === 'imbalance_smote'
                ? 'dw-accent-gradient text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <Scale className="w-4 h-4" />
            <span>Déséquilibre & SMOTE</span>
          </button>

          <button
            type="button"
            onClick={() => setSubView('training')}
            className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              subView === 'training'
                ? 'dw-accent-gradient text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <Cpu className="w-4 h-4" />
            <span>Entraînement ML</span>
          </button>

          <button
            type="button"
            onClick={() => setSubView('evaluation')}
            className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              subView === 'evaluation'
                ? 'dw-accent-gradient text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <Target className="w-4 h-4" />
            <span>Évaluation & Matrice</span>
          </button>

          <button
            type="button"
            onClick={() => setSubView('export')}
            className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              subView === 'export'
                ? 'dw-accent-gradient text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <Download className="w-4 h-4" />
            <span>Exports & Rapport Excel</span>
          </button>
        </div>

        {/* Bouton rapide d'export du rapport Excel */}
        <button
          type="button"
          onClick={handleDownloadExcelReport}
          disabled={isExportingExcel}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[var(--status-success)]/15 text-[var(--status-success)] border border-[var(--status-success)]/30 hover:bg-[var(--status-success)]/25 cursor-pointer transition-all"
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          <span>{isExportingExcel ? 'Génération...' : 'Télécharger Rapport Excel (.xlsx)'}</span>
        </button>
      </div>

      {/* SOUS-SECTIONS ACTIVES */}
      <div>
        {subView === 'leakage_split' && (
          <div className="space-y-4">
            <MLWorkspacePage focusPage="leakage_audit" />
          </div>
        )}

        {subView === 'imbalance_smote' && (
          <div className="space-y-4">
            <MLWorkspacePage focusPage="class_imbalance" />
          </div>
        )}

        {subView === 'training' && (
          <div className="space-y-4">
            <MLWorkspacePage focusPage="model_training" />
          </div>
        )}

        {subView === 'evaluation' && (
          <div className="space-y-4">
            <EvaluationCenterPage />
          </div>
        )}

        {subView === 'export' && (
          <div className="space-y-4">
            <DeliverablesPage focusPage="export_center" />
          </div>
        )}
      </div>
    </div>
  );
};
