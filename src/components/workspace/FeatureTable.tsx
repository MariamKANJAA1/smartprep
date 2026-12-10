/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { ArrowUpDown, ArrowUp, ArrowDown, SlidersHorizontal } from 'lucide-react';
import { FeatureDataType, FeatureProfile } from '../../types/data';
import { formatOperationLabel } from '../../engine/analytics';

interface FeatureTableProps {
  features: FeatureProfile[];
  targetColumn: string;
  searchFilter?: string;
  onSelectFeature: (name: string) => void;
  onConfigureFeature?: (feature: FeatureProfile) => void;
  onChangeType?: (name: string, type: FeatureDataType) => void;
}

type SortKey = 'name' | 'type' | 'missing' | 'unique' | 'outliers' | 'operation' | 'status';

const STATUS_META: Record<string, { label: string; color: string }> = {
  proposed: { label: 'Proposé', color: 'text-[var(--status-info)]' },
  accepted: { label: 'Accepté', color: 'text-[var(--status-success)]' },
  modified: { label: 'Modifié', color: 'text-[var(--accent-violet)]' },
  ignored: { label: 'Ignoré', color: 'text-[var(--text-muted)]' },
  applied: { label: 'Appliqué', color: 'text-[var(--status-success)]' },
  failed: { label: 'Échec', color: 'text-[var(--status-error)]' }
};

export const FeatureTable: React.FC<FeatureTableProps> = ({
  features,
  targetColumn,
  searchFilter = '',
  onSelectFeature,
  onConfigureFeature,
  onChangeType
}) => {
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [typeFilter, setTypeFilter] = useState<string>('all');

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      if (sortDir === 'asc') {
        setSortDir('desc');
      } else {
        setSortKey(null);
      }
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const filteredAndSorted = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    const filtered = features.filter((f) => {
      const effectiveType = f.user_type || f.detected_type;
      if (typeFilter === 'numeric' && !effectiveType.startsWith('numeric')) return false;
      if (
        typeFilter === 'categorical' &&
        !effectiveType.startsWith('categorical') &&
        effectiveType !== 'binary'
      ) {
        return false;
      }
      if (typeFilter === 'issues' && f.issues.length === 0) return false;
      if (q && !f.name.toLowerCase().includes(q)) return false;
      return true;
    });

    if (!sortKey) return filtered;

    return [...filtered].sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'name':
          cmp = a.name.localeCompare(b.name);
          break;
        case 'type':
          cmp = (a.user_type || a.detected_type).localeCompare(b.user_type || b.detected_type);
          break;
        case 'missing':
          cmp = a.common_stats.missing_percentage - b.common_stats.missing_percentage;
          break;
        case 'unique':
          cmp = a.common_stats.unique_count - b.common_stats.unique_count;
          break;
        case 'outliers':
          cmp = (a.numeric_stats?.outlier_percentage ?? -1) - (b.numeric_stats?.outlier_percentage ?? -1);
          break;
        case 'operation':
          cmp = a.user_decision.operation.localeCompare(b.user_decision.operation);
          break;
        case 'status':
          cmp = a.user_decision.status.localeCompare(b.user_decision.status);
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [features, searchFilter, typeFilter, sortKey, sortDir]);

  const SortHeader = ({ label, k }: { label: string; k: SortKey }) => (
    <button
      type="button"
      onClick={() => toggleSort(k)}
      className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
    >
      <span>{label}</span>
      {sortKey === k ? (
        sortDir === 'asc' ? (
          <ArrowUp className="w-3 h-3 text-[var(--accent-primary)]" />
        ) : (
          <ArrowDown className="w-3 h-3 text-[var(--accent-primary)]" />
        )
      ) : (
        <ArrowUpDown className="w-3 h-3 text-[var(--text-muted)]" />
      )}
    </button>
  );

  return (
    <div className="space-y-3">
      {/* Filter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
          {[
            { id: 'all', label: `Toutes (${features.length})` },
            { id: 'numeric', label: 'Numériques' },
            { id: 'categorical', label: 'Catégorielles' },
            { id: 'issues', label: 'Avec anomalies' }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTypeFilter(tab.id)}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                typeFilter === tab.id
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <span className="text-xs text-[var(--text-muted)] tabular-nums">
          {filteredAndSorted.length} variable(s) affichée(s)
        </span>
      </div>

      {/* Table */}
      <div className="overflow-x-auto border border-[var(--border-subtle)] rounded-xl">
        <table className="w-full text-xs tabular-nums">
          <thead>
            <tr className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
              <th className="py-2.5 px-3 text-left font-semibold text-[var(--text-secondary)]">
                <SortHeader label="Variable" k="name" />
              </th>
              <th className="py-2.5 px-3 text-left font-semibold text-[var(--text-secondary)]">
                <SortHeader label="Type" k="type" />
              </th>
              <th className="py-2.5 px-3 text-left font-semibold text-[var(--text-secondary)]">
                <SortHeader label="Manquants" k="missing" />
              </th>
              <th className="py-2.5 px-3 text-left font-semibold text-[var(--text-secondary)]">
                <SortHeader label="Uniques" k="unique" />
              </th>
              <th className="py-2.5 px-3 text-left font-semibold text-[var(--text-secondary)]">
                <SortHeader label="Outliers" k="outliers" />
              </th>
              <th className="py-2.5 px-3 text-left font-semibold text-[var(--text-secondary)]">
                Recommandation Moteur
              </th>
              <th className="py-2.5 px-3 text-left font-semibold text-[var(--text-secondary)]">
                <SortHeader label="Décision Utilisateur" k="operation" />
              </th>
              <th className="py-2.5 px-3 text-left font-semibold text-[var(--text-secondary)]">
                <SortHeader label="Statut" k="status" />
              </th>
              {onConfigureFeature && <th className="py-2.5 px-3 text-right" />}
            </tr>
          </thead>
          <tbody>
            {filteredAndSorted.length === 0 ? (
              <tr>
                <td
                  colSpan={onConfigureFeature ? 9 : 8}
                  className="py-8 text-center text-[var(--text-muted)]"
                >
                  Aucune variable ne correspond à vos critères de filtrage.
                </td>
              </tr>
            ) : (
              filteredAndSorted.map((f) => {
                const isTarget = f.name === targetColumn;
                const effectiveType = f.user_type || f.detected_type;
                const missingPct = f.common_stats.missing_percentage;
                const outlierPct = f.numeric_stats?.outlier_percentage;
                const statusMeta = STATUS_META[f.user_decision.status] || {
                  label: f.user_decision.status,
                  color: 'text-[var(--text-secondary)]'
                };

                return (
                  <tr
                    key={f.name}
                    className="border-b border-[var(--border-subtle)] last:border-b-0 hover:bg-[var(--bg-elevated)]/40 transition-colors"
                  >
                    <td className="py-2.5 px-3">
                      <button
                        type="button"
                        onClick={() => onSelectFeature(f.name)}
                        className="text-left font-semibold text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
                      >
                        <span>{f.name}</span>
                        {isTarget && (
                          <span className="ml-2 text-[11px] font-mono text-[var(--accent-primary)]">
                            [Cible]
                          </span>
                        )}
                      </button>
                    </td>

                    <td className="py-2.5 px-3">
                      {onChangeType ? (
                        <select
                          aria-label={`Type pour ${f.name}`}
                          value={effectiveType}
                          onChange={(e) => onChangeType(f.name, e.target.value as FeatureDataType)}
                          className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded px-2 py-1 text-[11px] font-mono text-[var(--text-primary)] cursor-pointer"
                        >
                          <option value="numeric_continuous">numeric_continuous</option>
                          <option value="numeric_discrete">numeric_discrete</option>
                          <option value="categorical_nominal">categorical_nominal</option>
                          <option value="categorical_ordinal">categorical_ordinal</option>
                          <option value="binary">binary</option>
                          <option value="datetime">datetime</option>
                          <option value="identifier">identifier</option>
                          <option value="text">text</option>
                          <option value="constant">constant</option>
                          <option value="empty">empty</option>
                        </select>
                      ) : (
                        <span className="font-mono text-[var(--text-secondary)]">{effectiveType}</span>
                      )}
                    </td>

                    <td className="py-2.5 px-3">
                      <span
                        className={`font-mono ${
                          missingPct > 40
                            ? 'text-[var(--status-error)] font-semibold'
                            : missingPct > 0
                            ? 'text-[var(--status-warning)]'
                            : 'text-[var(--status-success)]'
                        }`}
                      >
                        {missingPct}%
                      </span>
                    </td>

                    <td className="py-2.5 px-3 font-mono text-[var(--text-secondary)]">
                      {f.common_stats.unique_count}
                    </td>

                    <td className="py-2.5 px-3">
                      {outlierPct === undefined ? (
                        <span className="text-[var(--text-muted)]">—</span>
                      ) : (
                        <span
                          className={`font-mono ${
                            outlierPct > 5
                              ? 'text-[var(--status-warning)] font-semibold'
                              : 'text-[var(--text-secondary)]'
                          }`}
                        >
                          {outlierPct}%
                        </span>
                      )}
                    </td>

                    <td className="py-2.5 px-3">
                      {isTarget ? (
                        <span className="text-[var(--text-muted)]">—</span>
                      ) : (
                        <span className="text-[var(--text-secondary)] font-mono text-[11px]">
                          {formatOperationLabel(f.recommendation.operation)}
                        </span>
                      )}
                    </td>

                    <td className="py-2.5 px-3">
                      {isTarget ? (
                        <span className="text-[var(--text-muted)]">Cible préservée</span>
                      ) : (
                        <span className="text-[var(--text-primary)] font-semibold">
                          {formatOperationLabel(f.user_decision.operation)}
                          {f.user_decision.secondary_operation
                            ? ` + ${formatOperationLabel(f.user_decision.secondary_operation)}`
                            : ''}
                        </span>
                      )}
                    </td>

                    <td className="py-2.5 px-3">
                      <span className={`font-semibold ${statusMeta.color}`}>{statusMeta.label}</span>
                    </td>

                    {onConfigureFeature && (
                      <td className="py-2.5 px-3 text-right">
                        {!isTarget && (
                          <button
                            type="button"
                            onClick={() => onConfigureFeature(f)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent-primary)] text-[11px] font-semibold text-[var(--text-primary)] whitespace-nowrap cursor-pointer"
                          >
                            <SlidersHorizontal className="w-3 h-3" />
                            <span>Configurer</span>
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
