/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Tab 2: Analyse Exploratoire (EDA) (TP 4)
 * Intègre intégralement le Dashboard existant, le Data Profiling,
 * l'Explorateur de Variables et la Qualité des Données.
 */

import React, { useState } from 'react';
import {
  LayoutDashboard,
  BarChart3,
  Table2,
  ShieldCheck,
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { DashboardPage } from '../../pages/DashboardPage';
import { DataProfilingPage } from '../../pages/DataProfilingPage';
import { FeatureExplorerPage } from '../../pages/FeatureExplorerPage';
import { DataQualityPage } from '../../pages/DataQualityPage';
import { EmptyState } from '../ui/EmptyState';

type EdaSubView = 'dashboard' | 'profiling' | 'explorer' | 'quality';

export const TabExplorationEda: React.FC = () => {
  const { datasetState, setActivePage } = useWorkspaceStore();
  const [subView, setSubView] = useState<EdaSubView>('dashboard');

  if (!datasetState) {
    return (
      <EmptyState
        title="Aucun dataset actif pour l'analyse exploratoire"
        description="Veuillez d'abord importer un fichier ou charger un jeu de données de démonstration dans l'onglet Importation & Configuration."
        actionLabel="Aller à l'Importation"
        onAction={() => setActivePage('import_dataset')}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Barre de navigation interne de l'EDA */}
      <div className="dw-surface rounded-xl p-2 flex flex-wrap items-center justify-between gap-3 shadow-sm border border-[var(--border-subtle)]">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSubView('dashboard')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
              subView === 'dashboard'
                ? 'dw-accent-gradient text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>Dashboard Général</span>
          </button>

          <button
            type="button"
            onClick={() => setSubView('profiling')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
              subView === 'profiling'
                ? 'dw-accent-gradient text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Profilage des Variables</span>
          </button>

          <button
            type="button"
            onClick={() => setSubView('explorer')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
              subView === 'explorer'
                ? 'dw-accent-gradient text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <Table2 className="w-4 h-4" />
            <span>Explorateur de Données</span>
          </button>

          <button
            type="button"
            onClick={() => setSubView('quality')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
              subView === 'quality'
                ? 'dw-accent-gradient text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Qualité & Corrélations</span>
          </button>
        </div>

        {/* Bouton rapide vers l'étape suivante */}
        <button
          type="button"
          onClick={() => setActivePage('preprocessing')}
          className="text-xs font-semibold text-[var(--accent-primary)] hover:underline flex items-center gap-1.5 px-3 py-1.5"
        >
          <span>Passer au Preprocessing</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* VUE ACTIVE SÉLECTIONNÉE DANS L'ONGLET EDA */}
      <div>
        {subView === 'dashboard' && (
          <div className="space-y-4">
            {/* Le Dashboard original est inséré ici INTÉGRALEMENT avec ses cartes, son score de santé, ses graphiques Recharts et son design */}
            <DashboardPage />
          </div>
        )}

        {subView === 'profiling' && (
          <div className="space-y-4">
            <DataProfilingPage />
          </div>
        )}

        {subView === 'explorer' && (
          <div className="space-y-4">
            <FeatureExplorerPage />
          </div>
        )}

        {subView === 'quality' && (
          <div className="space-y-4">
            <DataQualityPage />
          </div>
        )}
      </div>
    </div>
  );
};
