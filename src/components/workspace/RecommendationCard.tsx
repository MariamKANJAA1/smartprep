/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  Ban,
  Eye,
  Search,
  AlertTriangle
} from 'lucide-react';
import { FeatureProfile, TransformationOperation } from '../../types/data';
import { formatOperationLabel } from '../../engine/analytics';
import { applyTransform, fitFeatureTransformer } from '../../engine/preprocessing';

export const PRIORITY_META: Record<string, { label: string; color: string }> = {
  critical: { label: 'Critique', color: 'var(--status-error)' },
  high: { label: 'Haute', color: 'var(--accent-primary)' },
  medium: { label: 'Moyenne', color: 'var(--status-warning)' },
  low: { label: 'Basse', color: 'var(--status-info)' }
};

const STATUS_META: Record<string, { label: string; color: string }> = {
  proposed: { label: 'À valider', color: 'var(--status-warning)' },
  accepted: { label: 'Acceptée', color: 'var(--status-success)' },
  modified: { label: 'Modifiée', color: 'var(--accent-violet)' },
  ignored: { label: 'Ignorée', color: 'var(--text-muted)' },
  applied: { label: 'Appliquée', color: 'var(--status-success)' },
  failed: { label: 'Échec', color: 'var(--status-error)' }
};

interface RecommendationCardProps {
  feature: FeatureProfile;
  isTarget: boolean;
  rawRows?: Record<string, any>[];
  onAccept: () => void;
  onReject: () => void;
  onSelectAlternative: (op: TransformationOperation) => void;
  onConfigure: () => void;
  onInspectInProfiling?: (featureName: string) => void;
}

export const RecommendationCard: React.FC<RecommendationCardProps> = ({
  feature,
  isTarget,
  rawRows = [],
  onAccept,
  onReject,
  onSelectAlternative,
  onConfigure,
  onInspectInProfiling
}) => {
  const [expanded, setExpanded] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const { recommendation, user_decision, applied_transformation } = feature;

  const previewRows = useMemo(() => {
    if (!showPreview || rawRows.length === 0 || isTarget) return [];
    const sample = rawRows.slice(0, 5);
    const op = user_decision.operation;
    try {
      const colVals = rawRows.map((r) => r[feature.name]);
      const fitted = fitFeatureTransformer(feature.name, op, colVals, feature);
      const transformed = applyTransform(sample, feature.name, op, fitted, user_decision.parameters || {});
      return sample.map((r, idx) => {
        const beforeVal = r[feature.name];
        const afterRow = transformed.updatedRows[idx] || {};
        const afterText =
          transformed.createdColumns.length > 0
            ? transformed.createdColumns.map((c: string) => `${c}: ${afterRow[c]}`).join(', ')
            : op === 'drop_column'
            ? '(colonne supprimée)'
            : String(afterRow[feature.name] ?? '—');
        return {
          before: beforeVal === null || beforeVal === undefined || beforeVal === '' ? 'NaN' : String(beforeVal),
          after: afterText
        };
      });
    } catch {
      return [];
    }
  }, [showPreview, rawRows, isTarget, feature, user_decision.operation, user_decision.parameters]);

  const priority = PRIORITY_META[recommendation.priority] ?? PRIORITY_META.medium;
  const status = STATUS_META[user_decision.status] ?? STATUS_META.proposed;
  const isAccepted = user_decision.status === 'accepted' && user_decision.operation === recommendation.operation;
  const isIgnored = user_decision.status === 'ignored';

  return (
    <article
      className={`dw-surface rounded-xl relative overflow-hidden transition-opacity border border-[var(--border-subtle)] ${
        isIgnored ? 'opacity-75' : ''
      }`}
      aria-label={`Recommandation pour ${feature.name}`}
    >
      <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: priority.color }} aria-hidden="true" />
      <div className="p-5 pl-6 space-y-4">
        {/* Header Row */}
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
          <div className="min-w-0 space-y-1.5 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-mono text-base font-bold text-[var(--text-primary)] truncate">
                {feature.name}
              </h3>
              <span className="text-[11px] font-mono font-medium px-2 py-0.5 rounded-md bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                {feature.user_type || feature.detected_type}
              </span>
              {isTarget && (
                <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                  Cible
                </span>
              )}
              <span
                className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                style={{ color: status.color }}
              >
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: status.color }} aria-hidden="true" />
                {status.label}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
              <span className="font-semibold" style={{ color: priority.color }}>
                Priorité {priority.label.toLowerCase()}
              </span>
              <span className="text-[var(--text-muted)]" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
                Confiance
                <span className="w-12 h-1.5 rounded-full bg-[var(--bg-muted)] overflow-hidden" aria-hidden="true">
                  <span
                    className="block h-full rounded-full bg-[var(--accent-primary)]"
                    style={{ width: `${recommendation.confidence * 100}%` }}
                  />
                </span>
                <span className="font-mono tabular-nums text-[var(--text-secondary)] font-semibold">
                  {(recommendation.confidence * 100).toFixed(0)}%
                </span>
              </span>
              <span className="text-[var(--text-muted)]" aria-hidden="true">·</span>
              <span className="font-mono text-[var(--text-muted)] text-[11px]">{recommendation.rule_id}</span>
            </div>

            {/* Statistical badges summary */}
            <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-mono">
              <span className="px-2 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
                Uniques : <strong className="text-[var(--text-primary)]">{feature.common_stats.unique_count}</strong>
              </span>
              <span className={`px-2 py-0.5 rounded bg-[var(--bg-elevated)] ${feature.common_stats.missing_count > 0 ? 'text-amber-500 font-semibold' : 'text-[var(--text-secondary)]'}`}>
                Manquants : {feature.common_stats.missing_count} ({feature.common_stats.missing_percentage}%)
              </span>
              {feature.numeric_stats && (
                <>
                  <span className="px-2 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
                    Moyenne : {feature.numeric_stats.mean.toFixed(2)}
                  </span>
                  {feature.numeric_stats.outliers_iqr_count > 0 && (
                    <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-semibold">
                      Outliers : {feature.numeric_stats.outliers_iqr_count} ({feature.numeric_stats.outlier_percentage}%)
                    </span>
                  )}
                </>
              )}
              {feature.issues.length > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                  <AlertTriangle className="w-3 h-3" />
                  {feature.issues.join(', ')}
                </span>
              )}
            </div>

            <p className="text-xs text-[var(--text-secondary)] leading-relaxed pt-1">
              <strong className="text-[var(--text-primary)] font-semibold">Diagnostic & Recommandation :</strong> {recommendation.reason}
            </p>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap items-center gap-1.5 shrink-0 self-start">
            {onInspectInProfiling && (
              <button
                type="button"
                onClick={() => onInspectInProfiling(feature.name)}
                title="Inspecter dans la station de profilage"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-blue-600 hover:border-blue-500/40 cursor-pointer whitespace-nowrap transition-colors"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Inspecter</span>
              </button>
            )}

            {!isTarget && (
              <>
                <button
                  type="button"
                  onClick={onAccept}
                  aria-pressed={isAccepted}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                    isAccepted
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 font-bold'
                      : 'bg-blue-600 text-white border border-transparent hover:bg-blue-700 shadow-xs'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{isAccepted ? 'Acceptée' : 'Accepter'}</span>
                </button>
                <button
                  type="button"
                  onClick={onConfigure}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer whitespace-nowrap transition-colors"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Modifier</span>
                </button>
                {rawRows.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowPreview(!showPreview)}
                    aria-expanded={showPreview}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap transition-colors ${
                      showPreview
                        ? 'border-indigo-500 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-indigo-500'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Aperçu</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onReject}
                  aria-pressed={isIgnored}
                  title="Conserver la colonne telle quelle"
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                    isIgnored
                      ? 'text-[var(--text-primary)] bg-[var(--bg-elevated)] border border-[var(--border-strong)] font-bold'
                      : 'text-[var(--text-muted)] hover:text-rose-600'
                  }`}
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>{isIgnored ? 'Ignorée' : 'Ignorer'}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Decision trail: engine → user → applied */}
        <ol
          className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr_auto_1fr] items-stretch gap-2 text-xs"
          aria-label="Traçabilité de la décision"
        >
          <li className="rounded-lg bg-[var(--bg-elevated)] px-3 py-2 min-w-0 border border-[var(--border-subtle)]">
            <span className="text-[10px] uppercase font-mono tracking-wider text-[var(--text-muted)] block">1. Recommandation Moteur</span>
            <span className="font-semibold text-[var(--text-primary)] block truncate mt-0.5">
              {formatOperationLabel(recommendation.operation)}
            </span>
          </li>
          <li aria-hidden="true" className="hidden md:flex items-center justify-center text-[var(--text-muted)]">
            <ArrowRight className="w-3.5 h-3.5" />
          </li>
          <li className="rounded-lg bg-[var(--bg-elevated)] px-3 py-2 min-w-0 border border-[var(--border-subtle)]">
            <span className="text-[10px] uppercase font-mono tracking-wider text-[var(--text-muted)] block">2. Décision Utilisateur</span>
            <span className="font-bold text-indigo-600 dark:text-indigo-400 block truncate mt-0.5">
              {isTarget ? 'Cible préservée' : formatOperationLabel(user_decision.operation)}
            </span>
          </li>
          <li aria-hidden="true" className="hidden md:flex items-center justify-center text-[var(--text-muted)]">
            <ArrowRight className="w-3.5 h-3.5" />
          </li>
          <li
            className={`rounded-lg px-3 py-2 min-w-0 border ${
              applied_transformation
                ? 'border-emerald-500/40 bg-emerald-500/10'
                : 'border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)]/40'
            }`}
          >
            <span className="text-[10px] uppercase font-mono tracking-wider text-[var(--text-muted)] block">3. Exécution Prétraitement</span>
            <span
              className={`font-semibold block truncate mt-0.5 ${
                applied_transformation ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--text-muted)]'
              }`}
            >
              {applied_transformation
                ? formatOperationLabel(applied_transformation.operation)
                : 'En attente d’exécution'}
            </span>
          </li>
        </ol>

        {/* Inline Sample Preview */}
        {showPreview && previewRows.length > 0 && (
          <div className="p-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-2 text-xs">
            <div className="font-semibold text-[var(--text-primary)]">
              Aperçu de la transformation ({formatOperationLabel(user_decision.operation)}) sur 5 observations
            </div>
            <div className="overflow-x-auto">
              <table className="w-full font-mono tabular-nums text-[11px]">
                <thead>
                  <tr className="text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                    <th className="py-1 px-2 text-left">Avant (Brut)</th>
                    <th className="py-1 px-2 text-left">Après (Transformé)</th>
                  </tr>
                </thead>
                <tbody>
                  {previewRows.map((p, idx) => (
                    <tr key={idx} className="border-b border-[var(--border-subtle)] last:border-b-0">
                      <td className="py-1 px-2 text-[var(--text-secondary)]">{p.before}</td>
                      <td className="py-1 px-2 text-emerald-600 dark:text-emerald-400 font-semibold">{p.after}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Expandable Technical Details Accordion & Alternatives */}
        <div>
          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            aria-expanded={expanded}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
          >
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>
              {expanded
                ? 'Masquer les détails techniques et alternatives'
                : `Voir détails techniques et ${recommendation.alternatives.length} alternative(s)`}
            </span>
          </button>

          {expanded && (
            <div className="mt-3 space-y-3 text-xs">
              <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] space-y-1.5 border border-[var(--border-subtle)]">
                <div className="font-semibold text-[var(--text-primary)]">Preuve statistique détaillée</div>
                <p className="text-[var(--text-secondary)] leading-relaxed">{recommendation.detailed_justification}</p>
                <div className="text-emerald-600 dark:text-emerald-400 font-semibold pt-1">
                  Impact attendu : {recommendation.expected_impact}
                </div>
              </div>

              {!isTarget && recommendation.alternatives.length > 0 && (
                <div className="space-y-2">
                  <div className="font-semibold text-[var(--text-secondary)]">Méthodes alternatives comparées</div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {recommendation.alternatives.map((alt) => {
                      const chosen = user_decision.operation === alt.operation;
                      return (
                        <div
                          key={alt.operation}
                          className={`p-3 rounded-xl border bg-[var(--bg-elevated)] flex flex-col justify-between gap-2.5 transition-all ${
                            chosen ? 'border-indigo-500 bg-indigo-500/5 shadow-xs' : 'border-[var(--border-subtle)]'
                          }`}
                        >
                          <div className="space-y-1">
                            <div className="font-bold text-[var(--text-primary)]">{alt.label}</div>
                            <p className="text-[var(--text-secondary)] text-[11px] leading-relaxed">{alt.description}</p>
                            <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">+ {alt.pros}</div>
                            <div className="text-[11px] text-amber-600 dark:text-amber-400">− {alt.cons}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onSelectAlternative(alt.operation)}
                            disabled={chosen}
                            className={`self-start px-3 py-1 rounded-lg border text-[11px] font-semibold transition-all ${
                              chosen
                                ? 'bg-indigo-600 text-white border-indigo-600 cursor-default'
                                : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-indigo-500 cursor-pointer'
                            }`}
                          >
                            {chosen ? 'Alternative retenue' : 'Choisir cette alternative'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
};
