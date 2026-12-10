/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Tab 3: Preprocessing & Cleaning (TP 4)
 * Regroupe toutes les fonctionnalités de prétraitement, recommandations,
 * ateliers spécialisés et comparaison Avant / Après.
 */

import React, { useState } from 'react';
import {
  Sparkles,
  Droplets,
  Activity,
  Binary,
  SlidersHorizontal,
  CalendarClock,
  GitCompare,
  ArrowRight,
  Filter
} from 'lucide-react';
import { NavPageId, useWorkspaceStore } from '../../store/useWorkspaceStore';
import { RecommendationsPage } from '../../pages/RecommendationsPage';
import { PreprocessingStudioPage } from '../../pages/PreprocessingStudioPage';
import { EmptyState } from '../ui/EmptyState';

type PreprocessSubView =
  | 'recommendations'
  | 'missing_values'
  | 'outliers_analysis'
  | 'encoding_studio'
  | 'scaling_studio'
  | 'feature_engineering'
  | 'before_after';

export const TabPreprocessingCleaning: React.FC = () => {
  const { datasetState, setActivePage } = useWorkspaceStore();
  const [subView, setSubView] = useState<PreprocessSubView>('recommendations');

  if (!datasetState) {
    return (
      <EmptyState
        title="Aucun dataset actif pour le prétraitement"
        description="Veuillez importer ou sélectionner un jeu de données dans l'onglet Importation & Configuration avant d'appliquer les transformations."
        actionLabel="Importer un dataset"
        onAction={() => setActivePage('import_dataset')}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Barre de navigation interne du Preprocessing */}
      <div className="dw-surface rounded-xl p-2 flex flex-wrap items-center justify-between gap-3 shadow-sm border border-[var(--border-subtle)]">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSubView('recommendations')}
            className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              subView === 'recommendations'
                ? 'dw-accent-gradient text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Recommandations</span>
          </button>

          <button
            type="button"
            onClick={() => setSubView('missing_values')}
            className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              subView === 'missing_values'
                ? 'dw-accent-gradient text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <Droplets className="w-4 h-4" />
            <span>Valeurs Manquantes</span>
          </button>

          <button
            type="button"
            onClick={() => setSubView('outliers_analysis')}
            className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              subView === 'outliers_analysis'
                ? 'dw-accent-gradient text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <Activity className="w-4 h-4" />
            <span>Outliers (IQR/Z)</span>
          </button>

          <button
            type="button"
            onClick={() => setSubView('encoding_studio')}
            className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              subView === 'encoding_studio'
                ? 'dw-accent-gradient text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <Binary className="w-4 h-4" />
            <span>Encodage</span>
          </button>

          <button
            type="button"
            onClick={() => setSubView('scaling_studio')}
            className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              subView === 'scaling_studio'
                ? 'dw-accent-gradient text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Scaling</span>
          </button>

          <button
            type="button"
            onClick={() => setSubView('feature_engineering')}
            className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              subView === 'feature_engineering'
                ? 'dw-accent-gradient text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <CalendarClock className="w-4 h-4" />
            <span>Engineering & Sélection</span>
          </button>

          <button
            type="button"
            onClick={() => setSubView('before_after')}
            className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              subView === 'before_after'
                ? 'dw-accent-gradient text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <GitCompare className="w-4 h-4" />
            <span>Avant / Après</span>
          </button>
        </div>

        {/* Bouton vers Exécution & Export */}
        <button
          type="button"
          onClick={() => setActivePage('execution')}
          className="text-xs font-semibold text-[var(--accent-primary)] hover:underline flex items-center gap-1.5 px-3 py-1.5"
        >
          <span>Exécution & Export</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* SOUS-SECTIONS ACTIVES */}
      <div>
        {subView === 'recommendations' && <RecommendationsPage />}
        {subView === 'missing_values' && <PreprocessingStudioPage focusPage="missing_values" />}
        {subView === 'outliers_analysis' && <PreprocessingStudioPage focusPage="outliers_analysis" />}
        {subView === 'encoding_studio' && <PreprocessingStudioPage focusPage="encoding_studio" />}
        {subView === 'scaling_studio' && <PreprocessingStudioPage focusPage="scaling_studio" />}
        {subView === 'feature_engineering' && <PreprocessingStudioPage focusPage="feature_engineering" />}
        {subView === 'before_after' && <PreprocessingStudioPage focusPage="before_after" />}
      </div>
    </div>
  );
};
