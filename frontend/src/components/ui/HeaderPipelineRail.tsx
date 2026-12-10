/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  ArrowRight
} from 'lucide-react';
import { DatasetState } from '../../types/data';
import { NavPageId, useWorkspaceStore } from '../../store/useWorkspaceStore';

export interface PipelineHeaderStep {
  num: number;
  id: NavPageId;
  matchPages: NavPageId[];
  shortLabel: string;
  description: string;
  isCompleted: (s: DatasetState | null) => boolean;
  metricBadge: (s: DatasetState | null) => string;
}

export const HEADER_PIPELINE_STEPS: PipelineHeaderStep[] = [
  {
    num: 1,
    id: 'import_dataset',
    matchPages: ['import_dataset', 'home', 'recent_projects'],
    shortLabel: '1. Importation & Config',
    description: 'Ingestion CSV/Excel, Target & Type d’apprentissage',
    isCompleted: (s) => Boolean(s),
    metricBadge: (s) => (s ? `${s.file_format} · ${s.total_rows} lig.` : 'En attente')
  },
  {
    num: 2,
    id: 'dashboard',
    matchPages: ['dashboard', 'data_profiling', 'feature_explorer', 'data_quality'],
    shortLabel: '2. Analyse EDA & Profiling',
    description: 'Dashboard Synthétique, Distributions & Qualité',
    isCompleted: (s) => Boolean(s),
    metricBadge: (s) => (s ? `${s.quality_score}/100 Qualité` : '0/100')
  },
  {
    num: 3,
    id: 'recommendations',
    matchPages: [
      'recommendations',
      'missing_values',
      'outliers_analysis',
      'encoding_studio',
      'scaling_studio',
      'feature_engineering',
      'feature_selection',
      'before_after'
    ],
    shortLabel: '3. Preprocessing & Cleaning',
    description: 'Recommandations statistiques, Ateliers & Avant/Après',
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
    metricBadge: (s) => {
      if (!s) return '0 règle';
      const reviewable = Object.values(s.features).filter((f) => f.name !== s.target.column_name);
      const decided = reviewable.filter((f) => f.user_decision.status !== 'proposed').length;
      return `${decided}/${reviewable.length} décidées`;
    }
  },
  {
    num: 4,
    id: 'model_training',
    matchPages: [
      'class_imbalance',
      'dataset_splitting',
      'leakage_audit',
      'model_training',
      'hyperparameter_tuning',
      'evaluation',
      'latent_space_3d',
      'api_simulation',
      'ml_pipeline',
      'export_center',
      'reports',
      'model_registry'
    ],
    shortLabel: '4. Exécution & Export',
    description: 'Split anti-leakage, SMOTE Train-only & Rapport Excel',
    isCompleted: (s) => Boolean(s?.models && s.models.length > 0),
    metricBadge: (s) => {
      if (!s) return 'À lancer';
      if (s.models && s.models.length > 0) return `${s.models.length} modèles`;
      return 'Prêt';
    }
  }
];

export const HeaderPipelineRail: React.FC = () => {
  const { activePage, setActivePage, datasetState } = useWorkspaceStore();
  const [collapsed, setCollapsed] = useState(false);

  const currentStepIdx = HEADER_PIPELINE_STEPS.findIndex((step) =>
    step.matchPages.includes(activePage)
  );

  const activeStepNum = currentStepIdx === -1 ? 1 : HEADER_PIPELINE_STEPS[currentStepIdx].num;

  const currentStep =
    currentStepIdx === -1 ? HEADER_PIPELINE_STEPS[0] : HEADER_PIPELINE_STEPS[currentStepIdx];
  const canGoPrev = currentStepIdx > 0;
  const canGoNext =
    currentStepIdx >= 0 && currentStepIdx < HEADER_PIPELINE_STEPS.length - 1 && Boolean(datasetState);

  const goToPrev = () => {
    if (canGoPrev) {
      setActivePage(HEADER_PIPELINE_STEPS[currentStepIdx - 1].id);
    }
  };

  const goToNext = () => {
    if (canGoNext) {
      setActivePage(HEADER_PIPELINE_STEPS[currentStepIdx + 1].id);
    }
  };

  return (
    <section
      aria-label="Progression du pipeline de données"
      className="bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] px-3 sm:px-4 lg:px-5 py-2 select-none"
    >
      <div className="flex items-center justify-between gap-3">
        {/* Step dots / tabs */}
        <div className="flex-1 min-w-0 flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-0.5">
          {HEADER_PIPELINE_STEPS.map((step) => {
            const isActive = step.matchPages.includes(activePage);
            const isDone = step.isCompleted(datasetState);
            const isPast = step.num < activeStepNum;

            return (
              <button
                key={step.num}
                type="button"
                onClick={() => setActivePage(step.id)}
                className={`group flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  isActive
                    ? 'dw-accent-gradient text-white shadow-sm ring-1 ring-[var(--accent-primary)]/40'
                    : isDone || isPast
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : isDone
                      ? 'bg-[var(--status-success)] text-white'
                      : 'bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)]'
                  }`}
                >
                  {isDone && !isActive ? <Check className="w-3 h-3" /> : step.num}
                </span>

                <span className="truncate">{step.shortLabel}</span>

                <span
                  className={`hidden md:inline-block text-[10px] font-mono px-1.5 py-0.5 rounded ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
                  }`}
                >
                  {step.metricBadge(datasetState)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Prev / Next controls */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={goToPrev}
            disabled={!canGoPrev}
            aria-label="Étape précédente"
            className="p-1.5 rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={goToNext}
            disabled={!canGoNext}
            aria-label="Étape suivante"
            className="p-1.5 rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
};
