/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Cpu,
  FlaskConical,
  Landmark,
  MessageSquareQuote,
  RadioTower,
  Rows3,
  Columns3,
  Target,
  Upload,
  Users
} from 'lucide-react';
import { PRELOADED_DATASETS } from '../engine/datasets';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { PageHeader } from '../components/ui/PageHeader';
import { SegmentedControl } from '../components/ui/SegmentedControl';

type TaskFilter = 'all' | 'classification_binary' | 'classification_multiclass' | 'regression';

const DOMAIN_VISUALS: Record<string, { icon: React.ElementType; color: string }> = {
  bank_fraud: { icon: Landmark, color: 'var(--accent-primary)' },
  iot_time_series: { icon: Cpu, color: 'var(--accent-violet)' },
  survey_categorical: { icon: MessageSquareQuote, color: 'var(--accent-coral)' },
  hr_attrition: { icon: Users, color: 'var(--status-info)' },
  telecom_churn: { icon: RadioTower, color: 'var(--status-warning)' },
  real_estate: { icon: Building2, color: 'var(--status-success)' },
  synthetic_edge: { icon: FlaskConical, color: 'var(--status-error)' }
};

const TASK_LABELS: Record<string, string> = {
  classification_binary: 'Classification binaire',
  classification_multiclass: 'Multiclasse',
  regression: 'Régression'
};

/** Strip "(Exigence 16)"-style suffixes so titles stay readable on cards. */
const shortTitle = (name: string) => name.replace(/\s*\((Exigence[^)]*|Dataset Indépendant)\)\s*$/i, '');

export const RecentProjectsPage: React.FC = () => {
  const { datasetState, loadPreloadedDataset, setActivePage } = useWorkspaceStore();
  const [taskFilter, setTaskFilter] = useState<TaskFilter>('all');

  // Generators are cheap (≤ 250 rows) — compute real shapes once for display.
  const shapes = useMemo(() => {
    const out: Record<string, { rows: number; cols: number }> = {};
    for (const ds of PRELOADED_DATASETS) {
      try {
        const rows = ds.generate();
        out[ds.id] = { rows: rows.length, cols: rows[0] ? Object.keys(rows[0]).length : 0 };
      } catch {
        out[ds.id] = { rows: 0, cols: 0 };
      }
    }
    return out;
  }, []);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const ds of PRELOADED_DATASETS) c[ds.taskType] = (c[ds.taskType] || 0) + 1;
    return c;
  }, []);

  const visible = PRELOADED_DATASETS.filter((ds) => taskFilter === 'all' || ds.taskType === taskFilter);

  return (
    <div className="space-y-6">
      <PageHeader
        meta={`Multi-domaines · ${PRELOADED_DATASETS.length} datasets de référence`}
        title="Projets récents & Datasets de référence"
        subtitle="Basculez instantanément entre différents domaines structurés (banque, séries temporelles IoT, enquêtes 100% catégorielles, RH, télécoms, immobilier) pour vérifier l'adaptabilité complète du moteur."
        primaryAction={{
          label: 'Importer un fichier',
          icon: <Upload className="w-3.5 h-3.5" />,
          onClick: () => setActivePage('import_dataset')
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl<TaskFilter>
          ariaLabel="Filtrer par type de tâche"
          value={taskFilter}
          onChange={setTaskFilter}
          options={[
            { id: 'all', label: 'Tous', count: PRELOADED_DATASETS.length },
            { id: 'classification_binary', label: 'Binaire', count: counts.classification_binary || 0 },
            { id: 'classification_multiclass', label: 'Multiclasse', count: counts.classification_multiclass || 0 },
            { id: 'regression', label: 'Régression', count: counts.regression || 0 }
          ]}
        />
        {datasetState && (
          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--status-success)]" />
            Actif : <span className="text-[var(--text-primary)] font-medium">{shortTitle(datasetState.name)}</span>
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {visible.map((ds) => {
          const isCurrent = datasetState?.name === ds.name;
          const visual = DOMAIN_VISUALS[ds.id] ?? { icon: Rows3, color: 'var(--accent-primary)' };
          const Icon = visual.icon;
          const shape = shapes[ds.id];

          return (
            <article
              key={ds.id}
              className={`group dw-surface rounded-xl flex flex-col overflow-hidden transition-all hover:-translate-y-0.5 hover:shadow-[var(--shadow-elevated)] ${
                isCurrent ? 'ring-2 ring-[var(--accent-primary)] ring-offset-2 ring-offset-[var(--bg-canvas)]' : ''
              }`}
            >
              <div className="h-1" style={{ background: visual.color }} aria-hidden="true" />
              <div className="p-5 flex flex-col gap-4 flex-1">
                <div className="flex items-start gap-3">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-[var(--bg-elevated)]"
                    style={{ color: visual.color }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: visual.color }}>
                      {ds.domain}
                    </div>
                    <h3 className="text-[15px] font-bold text-[var(--text-primary)] leading-snug mt-0.5">{shortTitle(ds.name)}</h3>
                  </div>
                  {isCurrent && (
                    <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[var(--bg-elevated)] text-[var(--status-success)] shrink-0">
                      Actif
                    </span>
                  )}
                </div>

                <p className="text-xs text-[var(--text-secondary)] leading-relaxed flex-1">{ds.description}</p>

                <dl className="grid grid-cols-3 gap-2 text-[11px]">
                  <div className="rounded-lg bg-[var(--bg-elevated)] px-2.5 py-2">
                    <dt className="flex items-center gap-1 text-[var(--text-muted)]"><Rows3 className="w-3 h-3" />Lignes</dt>
                    <dd className="font-mono font-semibold tabular-nums text-[var(--text-primary)] mt-0.5">{shape?.rows ?? '—'}</dd>
                  </div>
                  <div className="rounded-lg bg-[var(--bg-elevated)] px-2.5 py-2">
                    <dt className="flex items-center gap-1 text-[var(--text-muted)]"><Columns3 className="w-3 h-3" />Colonnes</dt>
                    <dd className="font-mono font-semibold tabular-nums text-[var(--text-primary)] mt-0.5">{shape?.cols ?? '—'}</dd>
                  </div>
                  <div className="rounded-lg bg-[var(--bg-elevated)] px-2.5 py-2 min-w-0">
                    <dt className="flex items-center gap-1 text-[var(--text-muted)]"><Target className="w-3 h-3" />Cible</dt>
                    <dd className="font-mono font-semibold text-[var(--text-primary)] mt-0.5 truncate" title={ds.recommendedTarget}>
                      {ds.recommendedTarget}
                    </dd>
                  </div>
                </dl>

                <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3 text-xs">
                  <span className="text-[var(--text-muted)]">{TASK_LABELS[ds.taskType] ?? ds.taskType}</span>
                  <button
                    type="button"
                    onClick={() => loadPreloadedDataset(ds.id, 'data_profiling')}
                    aria-label={isCurrent ? `Ouvrir le profilage de ${ds.name}` : `Charger ${ds.name}`}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all whitespace-nowrap cursor-pointer ${
                      isCurrent
                        ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-strong)] hover:border-[var(--accent-primary)]'
                        : 'dw-accent-gradient text-white hover:opacity-95'
                    }`}
                  >
                    <span>{isCurrent ? 'Ouvrir' : 'Charger'}</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
