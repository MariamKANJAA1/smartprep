/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { CheckCheck, Play, ListChecks, Sparkles, Target } from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { PageHeader } from '../components/ui/PageHeader';
import { RecommendationCard, PRIORITY_META } from '../components/workspace/RecommendationCard';
import { TransformationDrawer } from '../components/workspace/TransformationDrawer';
import { EmptyState } from '../components/ui/EmptyState';
import { WorkflowGuideBanner } from '../components/ui/WorkflowGuideBanner';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { ProgressMeter } from '../components/ui/ProgressMeter';
import { FeatureProfile } from '../types/data';
import { formatOperationLabel } from '../engine/analytics';

type PriorityFilter = 'all' | 'critical' | 'high' | 'medium' | 'low';
type StatusFilter = 'all' | 'pending' | 'validated' | 'ignored';

const PRIORITY_ORDER: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };

const statusBucket = (f: FeatureProfile): Exclude<StatusFilter, 'all'> => {
  const s = f.user_decision.status;
  if (s === 'ignored') return 'ignored';
  if (s === 'proposed') return 'pending';
  return 'validated';
};

export const RecommendationsPage: React.FC = () => {
  const {
    datasetState,
    globalSearch,
    updateFeatureDecision,
    acceptAllRecommendations,
    executePreprocessing,
    setActivePage
  } = useWorkspaceStore();

  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [drawerFeature, setDrawerFeature] = useState<FeatureProfile | null>(null);

  const targetName = datasetState?.target.column_name;

  // Target column is preserved, not decided on — keep it out of the review queue.
  const reviewable = useMemo(
    () => (datasetState ? Object.values(datasetState.features).filter((f) => f.name !== targetName) : []),
    [datasetState, targetName]
  );

  const stats = useMemo(() => {
    const byStatus = { pending: 0, validated: 0, ignored: 0 };
    const byPriority: Record<string, number> = { critical: 0, high: 0, medium: 0, low: 0 };
    const byOperation = new Map<string, number>();
    let confidenceSum = 0;
    for (const f of reviewable) {
      byStatus[statusBucket(f)]++;
      byPriority[f.recommendation.priority] = (byPriority[f.recommendation.priority] || 0) + 1;
      const op = f.recommendation.operation;
      byOperation.set(op, (byOperation.get(op) || 0) + 1);
      confidenceSum += f.recommendation.confidence;
    }
    const topOperations = [...byOperation.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
    return {
      byStatus,
      byPriority,
      topOperations,
      avgConfidence: reviewable.length ? confidenceSum / reviewable.length : 0
    };
  }, [reviewable]);

  const features = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return reviewable
      .filter((f) => {
        if (priorityFilter !== 'all' && f.recommendation.priority !== priorityFilter) return false;
        if (statusFilter !== 'all' && statusBucket(f) !== statusFilter) return false;
        if (q && !f.name.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort(
        (a, b) =>
          (PRIORITY_ORDER[a.recommendation.priority] ?? 9) - (PRIORITY_ORDER[b.recommendation.priority] ?? 9) ||
          b.recommendation.confidence - a.recommendation.confidence
      );
  }, [reviewable, priorityFilter, statusFilter, globalSearch]);

  if (!datasetState) {
    return (
      <EmptyState
        icon={<Sparkles className="w-5 h-5" />}
        title="Aucune recommandation générée"
        description="Importez un dataset pour obtenir les recommandations statistiques par variable."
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
    <div className="space-y-6">
      <PageHeader
        meta={`Moteur de règles explicables · ${total} variables à décider`}
        title="Recommandations & Décisions par Variable"
        subtitle="Validez, modifiez ou comparez les alternatives proposées pour chaque colonne. Chaque décision reste traçable entre recommandation moteur, choix utilisateur et opération appliquée."
        secondaryAction={{
          label: 'Tout accepter',
          icon: <CheckCheck className="w-3.5 h-3.5" />,
          onClick: acceptAllRecommendations,
          disabled: stats.byStatus.pending === 0
        }}
        primaryAction={{
          label: 'Exécuter le Prétraitement',
          icon: <Play className="w-3.5 h-3.5" />,
          onClick: () => {
            executePreprocessing();
            setActivePage('missing_values');
          }
        }}
      />

      <WorkflowGuideBanner
        stepLabel="Où suis-je ? Étape 3 / 5 · Recommandations explicables"
        whatToDo="Validez les recommandations automatiques ou cliquez sur « Modifier » / « Aperçu » pour ajuster le traitement d’une colonne."
        nextLabel="Studio de Préparation"
        nextPage="missing_values"
      />

      {/* Decision review summary */}
      <section aria-label="Synthèse des décisions" className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr_1fr] gap-4">
        <div className="dw-surface rounded-xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
                <ListChecks className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                Revue des décisions
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="font-mono text-3xl font-bold tabular-nums text-[var(--text-primary)]">{decided}</span>
                <span className="text-sm text-[var(--text-muted)]">/ {total} variables décidées</span>
              </div>
            </div>
            <span
              className={`font-mono text-xs font-semibold px-2 py-1 rounded-md tabular-nums ${
                pct === 100
                  ? 'bg-[var(--bg-elevated)] text-[var(--status-success)]'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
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
            <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-subtle)]">
              <Target className="w-3.5 h-3.5 text-[var(--accent-coral)]" />
              Cible <span className="font-mono text-[var(--text-primary)]">{targetFeature.name}</span> préservée hors revue.
            </div>
          )}
        </div>

        <div className="dw-surface rounded-xl p-5 space-y-4">
          <div className="text-xs font-medium text-[var(--text-muted)]">Répartition par priorité</div>
          <ProgressMeter
            ariaLabel="Répartition par priorité"
            total={total}
            segments={(['critical', 'high', 'medium', 'low'] as const).map((p) => ({
              key: p,
              label: PRIORITY_META[p].label,
              value: stats.byPriority[p] || 0,
              color: PRIORITY_META[p].color
            }))}
          />
          <div className="text-[11px] text-[var(--text-muted)]">
            Confiance moyenne du moteur{' '}
            <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
              {(stats.avgConfidence * 100).toFixed(0)}%
            </span>
          </div>
        </div>

        <div className="dw-surface rounded-xl p-5 space-y-3">
          <div className="text-xs font-medium text-[var(--text-muted)]">Opérations les plus proposées</div>
          <ul className="space-y-2">
            {stats.topOperations.map(([op, count]) => (
              <li key={op} className="flex items-center gap-3 text-xs">
                <span className="flex-1 min-w-0 truncate text-[var(--text-secondary)]">{formatOperationLabel(op as any)}</span>
                <span className="w-16 h-1.5 rounded-full bg-[var(--bg-muted)] overflow-hidden shrink-0" aria-hidden="true">
                  <span
                    className="block h-full rounded-full bg-[var(--accent-violet)]"
                    style={{ width: `${(count / Math.max(total, 1)) * 100}%` }}
                  />
                </span>
                <span className="font-mono tabular-nums font-semibold text-[var(--text-primary)] w-5 text-right">{count}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl<StatusFilter>
            ariaLabel="Filtrer par statut"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { id: 'all', label: 'Toutes', count: total },
              { id: 'pending', label: 'À valider', count: stats.byStatus.pending, dot: 'var(--status-warning)' },
              { id: 'validated', label: 'Validées', count: stats.byStatus.validated, dot: 'var(--status-success)' },
              { id: 'ignored', label: 'Ignorées', count: stats.byStatus.ignored, dot: 'var(--text-muted)' }
            ]}
          />
          <SegmentedControl<PriorityFilter>
            ariaLabel="Filtrer par priorité"
            value={priorityFilter}
            onChange={setPriorityFilter}
            options={[
              { id: 'all', label: 'Toute priorité' },
              ...(['critical', 'high', 'medium', 'low'] as const).map((p) => ({
                id: p,
                label: PRIORITY_META[p].label,
                count: stats.byPriority[p] || 0,
                dot: PRIORITY_META[p].color
              }))
            ]}
          />
        </div>
        <span className="text-xs text-[var(--text-muted)] tabular-nums">
          {features.length} règle(s) affichée(s) · triées par priorité
        </span>
      </div>

      {/* Cards */}
      {features.length === 0 ? (
        <EmptyState
          icon={<CheckCheck className="w-5 h-5" />}
          title="Aucune variable ne correspond à ces filtres"
          description={
            statusFilter === 'pending'
              ? 'Toutes les recommandations ont été traitées. Vous pouvez lancer le prétraitement.'
              : 'Modifiez les filtres de statut ou de priorité pour afficher d’autres variables.'
          }
          actionLabel="Réinitialiser les filtres"
          onAction={() => {
            setStatusFilter('all');
            setPriorityFilter('all');
          }}
        />
      ) : (
        <div className="space-y-3">
          {features.map((f) => (
            <RecommendationCard
              key={f.name}
              feature={f}
              isTarget={false}
              rawRows={datasetState.raw_data}
              onAccept={() => updateFeatureDecision(f.name, f.recommendation.operation, 'accepted')}
              onReject={() => updateFeatureDecision(f.name, 'keep_as_is', 'ignored')}
              onSelectAlternative={(op) => updateFeatureDecision(f.name, op, 'modified')}
              onConfigure={() => setDrawerFeature(f)}
            />
          ))}
        </div>
      )}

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
