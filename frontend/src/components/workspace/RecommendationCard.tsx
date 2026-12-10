/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, ChevronDown, ChevronUp, SlidersHorizontal, Ban, Eye } from 'lucide-react';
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
}

export const RecommendationCard: React.FC<RecommendationCardProps> = ({
  feature,
  isTarget,
  rawRows = [],
  onAccept,
  onReject,
  onSelectAlternative,
  onConfigure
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
      className={`dw-surface rounded-xl relative overflow-hidden transition-opacity ${isIgnored ? 'opacity-75' : ''}`}
      aria-label={`Recommandation pour ${feature.name}`}
    >
      <span className="absolute inset-y-0 left-0 w-1" style={{ background: priority.color }} aria-hidden="true" />
      <div className="p-5 pl-6 space-y-4">
        {/* Header Row */}
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-mono text-[15px] font-semibold text-[var(--text-primary)] truncate">{feature.name}</h3>
              {isTarget && (
                <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--accent-coral)]">
                  Cible
                </span>
              )}
              <span
                className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[var(--bg-elevated)]"
                style={{ color: status.color }}
              >
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: status.color }} aria-hidden="true" />
                {status.label}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
              <span className="font-semibold" style={{ color: priority.color }}>
                Priorité {priority.label.toLowerCase()}
              </span>
              <span className="text-[var(--text-muted)]" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
                Confiance
                <span className="w-12 h-1 rounded-full bg-[var(--bg-muted)] overflow-hidden" aria-hidden="true">
                  <span
                    className="block h-full rounded-full bg-[var(--accent-primary)]"
                    style={{ width: `${recommendation.confidence * 100}%` }}
                  />
                </span>
                <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                  {(recommendation.confidence * 100).toFixed(0)}%
                </span>
              </span>
              <span className="text-[var(--text-muted)]" aria-hidden="true">·</span>
              <span className="font-mono text-[var(--text-muted)] break-all">{recommendation.rule_id}</span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              <strong className="text-[var(--text-primary)] font-semibold">Pourquoi ?</strong> {recommendation.reason}
            </p>
          </div>

          {!isTarget && (
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onAccept}
                aria-pressed={isAccepted}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                  isAccepted
                    ? 'bg-[var(--bg-elevated)] text-[var(--status-success)] border border-[var(--status-success)]'
                    : 'dw-accent-gradient text-white border border-transparent hover:opacity-95'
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
                      ? 'border-[var(--accent-cyan)] bg-[var(--bg-elevated)] text-[var(--accent-cyan)]'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--accent-cyan)]'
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
                    ? 'text-[var(--text-primary)] bg-[var(--bg-elevated)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--status-error)]'
                }`}
              >
                <Ban className="w-3.5 h-3.5" />
                <span>{isIgnored ? 'Ignorée' : 'Ignorer'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Decision trail: engine → user → applied */}
        <ol
          className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr_auto_1fr] items-stretch gap-2 text-xs"
          aria-label="Traçabilité de la décision"
        >
          <li className="rounded-lg bg-[var(--bg-elevated)] px-3 py-2 min-w-0">
            <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] block">Moteur</span>
            <span className="font-semibold text-[var(--text-primary)] block truncate">
              {formatOperationLabel(recommendation.operation)}
            </span>
          </li>
          <li aria-hidden="true" className="hidden md:flex items-center text-[var(--text-muted)]">
            <ArrowRight className="w-3.5 h-3.5" />
          </li>
          <li className="rounded-lg bg-[var(--bg-elevated)] px-3 py-2 min-w-0">
            <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] block">Décision</span>
            <span className="font-semibold text-[var(--accent-violet)] block truncate">
              {isTarget ? 'Cible préservée' : formatOperationLabel(user_decision.operation)}
            </span>
          </li>
          <li aria-hidden="true" className="hidden md:flex items-center text-[var(--text-muted)]">
            <ArrowRight className="w-3.5 h-3.5" />
          </li>
          <li
            className={`rounded-lg px-3 py-2 min-w-0 border ${
              applied_transformation
                ? 'border-[var(--status-success)] bg-[var(--bg-elevated)]'
                : 'border-dashed border-[var(--border-strong)]'
            }`}
          >
            <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] block">Appliqué</span>
            <span
              className={`font-semibold block truncate ${
                applied_transformation ? 'text-[var(--status-success)]' : 'text-[var(--text-muted)]'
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
                      <td className="py-1 px-2 text-[var(--status-success)]">{p.after}</td>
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
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-cyan)] hover:opacity-85 cursor-pointer"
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
              <div className="p-3 rounded-lg bg-[var(--bg-elevated)] space-y-1.5">
                <div className="font-semibold text-[var(--text-primary)]">Preuve statistique détaillée</div>
                <p className="text-[var(--text-secondary)] leading-relaxed">{recommendation.detailed_justification}</p>
                <div className="text-[var(--status-success)] font-medium pt-1">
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
                          className={`p-3 rounded-lg border bg-[var(--bg-elevated)] flex flex-col justify-between gap-2 ${
                            chosen ? 'border-[var(--accent-violet)]' : 'border-[var(--border-subtle)]'
                          }`}
                        >
                          <div className="space-y-1">
                            <div className="font-bold text-[var(--text-primary)]">{alt.label}</div>
                            <p className="text-[var(--text-secondary)]">{alt.description}</p>
                            <div className="text-[11px] text-[var(--status-success)]">+ {alt.pros}</div>
                            <div className="text-[11px] text-[var(--status-warning)]">− {alt.cons}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onSelectAlternative(alt.operation)}
                            disabled={chosen}
                            className="self-start px-3 py-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-60 disabled:cursor-default cursor-pointer"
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
