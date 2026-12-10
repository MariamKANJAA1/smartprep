/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  CheckCheck,
  Play,
  ListChecks,
  Sparkles,
  Target,
  ArrowRight,
  Filter,
  RotateCcw
} from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { PageHeader } from '../components/ui/PageHeader';
import { RecommendationCard, PRIORITY_META } from '../components/workspace/RecommendationCard';
import { TransformationDrawer } from '../components/workspace/TransformationDrawer';
import { EmptyState } from '../components/ui/EmptyState';
import { ProgressMeter } from '../components/ui/ProgressMeter';
import { FeatureProfile } from '../types/data';
import { formatOperationLabel } from '../engine/analytics';

type PriorityFilter = 'all' | 'critical' | 'high' | 'medium' | 'low';
type StatusFilter = 'all' | 'pending' | 'validated' | 'ignored';

const PRIORITY_ORDER: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };

const getStatusBucket = (f: FeatureProfile): Exclude<StatusFilter, 'all'> => {
  const s = f.user_decision.status;
  if (s === 'ignored') return 'ignored';
  if (s === 'proposed') return 'pending';
  return 'validated'; // accepted, modified, applied
};

export const RecommendationsPage: React.FC = () => {
  const {
    datasetState,
    globalSearch,
    setGlobalSearch,
    updateFeatureDecision,
    acceptAllRecommendations,
    executePreprocessing,
    selectFeature,
    setActivePage
  } = useWorkspaceStore();

  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [drawerFeature, setDrawerFeature] = useState<FeatureProfile | null>(null);

  const targetName = datasetState?.target.column_name;

  // Reviewable features: all features EXCEPT the target column
  const reviewable = useMemo(() => {
    if (!datasetState) return [];
    return Object.values(datasetState.features).filter((f) => f.name !== targetName);
  }, [datasetState, targetName]);

  const stats = useMemo(() => {
    const byStatus = { pending: 0, validated: 0, ignored: 0 };
    const byPriority: Record<string, number> = { critical: 0, high: 0, medium: 0, low: 0 };
    const byOperation = new Map<string, number>();
    let confidenceSum = 0;

    for (const f of reviewable) {
      const bucket = getStatusBucket(f);
      byStatus[bucket] = (byStatus[bucket] || 0) + 1;
      const prio = f.recommendation.priority || 'medium';
      byPriority[prio] = (byPriority[prio] || 0) + 1;
      const op = f.recommendation.operation;
      byOperation.set(op, (byOperation.get(op) || 0) + 1);
      confidenceSum += f.recommendation.confidence || 0.8;
    }

    const topOperations = [...byOperation.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
    return {
      byStatus,
      byPriority,
      topOperations,
      avgConfidence: reviewable.length ? confidenceSum / reviewable.length : 0
    };
  }, [reviewable]);

  // Robust filtered list
  const filteredFeatures = useMemo(() => {
    const q = (globalSearch || '').trim().toLowerCase();
    return reviewable
      .filter((f) => {
        if (priorityFilter !== 'all' && f.recommendation.priority !== priorityFilter) return false;
        if (statusFilter !== 'all' && getStatusBucket(f) !== statusFilter) return false;
        if (q && !f.name.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort(
        (a, b) =>
          (PRIORITY_ORDER[a.recommendation.priority] ?? 9) - (PRIORITY_ORDER[b.recommendation.priority] ?? 9) ||
          b.recommendation.confidence - a.recommendation.confidence
      );
  }, [reviewable, priorityFilter, statusFilter, globalSearch]);

  const resetFilters = () => {
    setStatusFilter('all');
    setPriorityFilter('all');
    setGlobalSearch('');
  };

  const handleInspectInProfiling = (featureName: string) => {
    selectFeature(featureName, false);
    setActivePage('data_profiling');
  };

  if (!datasetState) {
    return (
      <EmptyState
        icon={<Sparkles className="w-5 h-5" />}
        title="Aucune recommandation disponible"
        description="Importez un dataset pour obtenir les recommandations statistiques automatiques par variable."
        actionLabel="Importer un dataset"
        onAction={() => setActivePage('import_dataset')}
      />
    );
  }

  const total = reviewable.length;
  const decided = stats.byStatus.validated + stats.byStatus.ignored;
  const pct = total ? Math.round((decided / total) * 100) : 0;
  const targetFeature = targetName ? datasetState.features[targetName] : undefined;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <PageHeader
        meta={`Moteur de recommandations explicables · ${total} variables à traiter`}
        title="Recommandations & Décisions par Variable"
        subtitle="Consultez les diagnostics statistiques, validez ou modifiez les transformations proposées par colonne. Chaque décision reste traçable entre recommandation moteur, choix utilisateur et opération appliquée."
        secondaryAction={{
          label: 'Tout accepter',
          icon: <CheckCheck className="w-4 h-4" />,
          onClick: acceptAllRecommendations,
          disabled: stats.byStatus.pending === 0
        }}
        primaryAction={{
          label: 'Exécuter le Prétraitement',
          icon: <Play className="w-4 h-4" />,
          onClick: () => {
            executePreprocessing();
            setActivePage('missing_values');
          }
        }}
      />

      {/* KPI & Summary Dashboard */}
      <section aria-label="Synthèse des décisions" className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr_1fr] gap-4">
        <div className="dw-surface rounded-xl p-5 space-y-4 border border-[var(--border-subtle)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
                <ListChecks className="w-3.5 h-3.5 text-blue-600" />
                <span>Revue des décisions</span>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="font-mono text-3xl font-bold tabular-nums text-[var(--text-primary)]">{decided}</span>
                <span className="text-sm text-[var(--text-muted)]">/ {total} variables décidées</span>
              </div>
            </div>
            <span
              className={`font-mono text-xs font-bold px-2.5 py-1 rounded-lg tabular-nums border ${
                pct === 100
                  ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
              }`}
            >
              {pct}%
            </span>
          </div>
          <ProgressMeter
            ariaLabel="Progression des décisions"
            total={total}
            segments={[
              { key: 'validated', label: 'Validées', value: stats.byStatus.validated, color: 'var(--status-success)' },
              { key: 'ignored', label: 'Ignorées', value: stats.byStatus.ignored, color: 'var(--text-muted)' },
              { key: 'pending', label: 'À valider', value: stats.byStatus.pending, color: 'var(--status-warning)' }
            ]}
          />
          {targetFeature && (
            <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)] pt-2 border-t border-[var(--border-subtle)]">
              <Target className="w-3.5 h-3.5 text-indigo-500" />
              <span>
                Cible <strong className="font-mono text-[var(--text-primary)]">{targetFeature.name}</strong> préservée hors revue.
              </span>
            </div>
          )}
        </div>

        <div className="dw-surface rounded-xl p-5 space-y-4 border border-[var(--border-subtle)]">
          <div className="text-xs font-medium text-[var(--text-muted)]">Répartition par priorité</div>
          <ProgressMeter
            ariaLabel="Répartition par priorité"
            total={total}
            segments={([
              'critical',
              'high',
              'medium',
              'low'
            ] as const).map((p) => ({
              key: p,
              label: PRIORITY_META[p].label,
              value: stats.byPriority[p] || 0,
              color: PRIORITY_META[p].color
            }))}
          />
          <div className="text-[11px] text-[var(--text-muted)]">
            Confiance moyenne du moteur :{' '}
            <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
              {(stats.avgConfidence * 100).toFixed(0)}%
            </span>
          </div>
        </div>

        <div className="dw-surface rounded-xl p-5 space-y-3 border border-[var(--border-subtle)]">
          <div className="text-xs font-medium text-[var(--text-muted)]">Opérations les plus proposées</div>
          <ul className="space-y-2">
            {stats.topOperations.map(([op, count]) => (
              <li key={op} className="flex items-center gap-3 text-xs">
                <span className="flex-1 min-w-0 truncate text-[var(--text-secondary)]">
                  {formatOperationLabel(op as any)}
                </span>
                <span className="w-16 h-1.5 rounded-full bg-[var(--bg-muted)] overflow-hidden shrink-0" aria-hidden="true">
                  <span
                    className="block h-full rounded-full bg-indigo-500"
                    style={{ width: `${(count / Math.max(total, 1)) * 100}%` }}
                  />
                </span>
                <span className="font-mono tabular-nums font-semibold text-[var(--text-primary)] w-5 text-right">
                  {count}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
        <div className="flex flex-wrap items-center gap-2">
          {/* Status filter buttons */}
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs">
            {[
              { id: 'all', label: `Toutes (${total})` },
              { id: 'pending', label: `À valider (${stats.byStatus.pending})` },
              { id: 'validated', label: `Validées (${stats.byStatus.validated})` },
              { id: 'ignored', label: `Ignorées (${stats.byStatus.ignored})` }
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id as StatusFilter)}
                className={`px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                  statusFilter === opt.id
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Priority filter buttons */}
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs">
            {[
              { id: 'all', label: 'Toute priorité' },
              { id: 'critical', label: 'Critique' },
              { id: 'high', label: 'Haute' },
              { id: 'medium', label: 'Moyenne' },
              { id: 'low', label: 'Basse' }
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPriorityFilter(opt.id as PriorityFilter)}
                className={`px-2 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                  priorityFilter === opt.id
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {(statusFilter !== 'all' || priorityFilter !== 'all' || globalSearch) && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[var(--text-secondary)] hover:text-blue-600 hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Réinitialiser les filtres</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
            {filteredFeatures.length} règle(s) affichée(s) sur {total}
          </span>
        </div>
      </div>

      {/* Cards List */}
      {filteredFeatures.length === 0 ? (
        <EmptyState
          icon={<Filter className="w-5 h-5" />}
          title="Aucune variable ne correspond aux filtres actuels"
          description={
            statusFilter === 'pending'
              ? 'Toutes les recommandations ont été traitées ! Vous pouvez lancer le prétraitement ou afficher toutes les variables.'
              : 'Modifiez les filtres de statut, de priorité ou de recherche pour afficher les variables.'
          }
          actionLabel="Réinitialiser les filtres"
          onAction={resetFilters}
        />
      ) : (
        <div className="space-y-3.5">
          {filteredFeatures.map((f) => (
            <RecommendationCard
              key={f.name}
              feature={f}
              isTarget={false}
              rawRows={datasetState.raw_data}
              onAccept={() => updateFeatureDecision(f.name, f.recommendation.operation, 'accepted')}
              onReject={() => updateFeatureDecision(f.name, 'keep_as_is', 'ignored')}
              onSelectAlternative={(op) => updateFeatureDecision(f.name, op, 'modified')}
              onConfigure={() => setDrawerFeature(f)}
              onInspectInProfiling={handleInspectInProfiling}
            />
          ))}
        </div>
      )}

      {/* BOTTOM ACTION BUTTON */}
      <div className="pt-6 border-t border-[var(--border-subtle)] flex items-center justify-between flex-wrap gap-4">
        <button
          type="button"
          onClick={() => setActivePage('dashboard')}
          className="px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          ← Retour à l&apos;EDA
        </button>

        <button
          type="button"
          onClick={() => {
            executePreprocessing();
            setActivePage('missing_values');
          }}
          className="inline-flex items-center gap-2.5 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-600/20 hover:shadow-blue-600/30 transition-all cursor-pointer"
        >
          <span>Passer à Cleaning & Preparation</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      <TransformationDrawer
        feature={drawerFeature}
        rawRows={datasetState.raw_data}
        onClose={() => setDrawerFeature(null)}
        onApplyDecision={(name, op, secondaryOp, constantVal) =>
          updateFeatureDecision(name, op, 'modified', {
            secondaryOperation: secondaryOp,
            parameters: constantVal ? { fill_value: constantVal } : undefined
          })
        }
      />
    </div>
  );
};
