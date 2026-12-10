/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { X, AlertTriangle, CheckCircle2, ArrowRight } from 'lucide-react';
import { FeatureDataType, FeatureProfile } from '../../types/data';
import { formatOperationLabel } from '../../engine/analytics';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';

const FEATURE_TYPES: { value: FeatureDataType; label: string }[] = [
  { value: 'numeric_continuous', label: 'Numérique continu' },
  { value: 'numeric_discrete', label: 'Numérique discret' },
  { value: 'categorical_nominal', label: 'Catégoriel nominal' },
  { value: 'categorical_ordinal', label: 'Catégoriel ordinal' },
  { value: 'binary', label: 'Binaire' },
  { value: 'datetime', label: 'Date / Horodatage' },
  { value: 'text', label: 'Texte libre' },
  { value: 'identifier', label: 'Identifiant' },
  { value: 'constant', label: 'Constante' },
  { value: 'empty', label: 'Vide' }
];

export const FeatureDetailPanel: React.FC = () => {
  const {
    datasetState,
    selectedFeatureName,
    rightPanelOpen,
    setRightPanelOpen,
    updateFeatureType,
    updateFeatureDecision,
    setActivePage
  } = useWorkspaceStore();

  if (!rightPanelOpen || !datasetState || !selectedFeatureName) return null;
  const feature: FeatureProfile | undefined = datasetState.features[selectedFeatureName];
  if (!feature) return null;

  const effectiveType = feature.user_type || feature.detected_type;
  const isTarget = datasetState.target.column_name === feature.name;

  return (
    <aside
      aria-label="Inspecteur de variable"
      className="w-full xl:w-[340px] shrink-0 border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col h-full"
    >
      <div className="px-4 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] font-medium text-[var(--text-muted)]">Inspecteur de variable</div>
          <h3 className="text-sm font-bold text-[var(--text-primary)] truncate" title={feature.name}>
            {feature.name}
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setRightPanelOpen(false)}
          aria-label="Fermer le panneau d'inspection"
          className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
        {/* Type & Role */}
        <div className="space-y-2">
          <label
            htmlFor="inspector-type-select"
            className="block font-semibold text-[var(--text-secondary)]"
          >
            Type statistique {isTarget ? '(Variable cible)' : ''}
          </label>
          <select
            id="inspector-type-select"
            value={effectiveType}
            onChange={(e) => updateFeatureType(feature.name, e.target.value as FeatureDataType)}
            className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)] cursor-pointer"
          >
            {FEATURE_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
            {feature.detection_rule}
          </p>
        </div>

        {/* Key Statistics */}
        <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
          <div className="font-semibold text-[var(--text-secondary)]">Statistiques clés</div>
          <div className="grid grid-cols-2 gap-2.5 tabular-nums font-mono">
            <div className="p-2.5 rounded-lg bg-[var(--bg-elevated)]">
              <span className="text-[11px] font-sans text-[var(--text-muted)] block">Manquants</span>
              <span className="font-bold text-[var(--text-primary)]">
                {feature.common_stats.missing_count} ({feature.common_stats.missing_percentage}%)
              </span>
            </div>
            <div className="p-2.5 rounded-lg bg-[var(--bg-elevated)]">
              <span className="text-[11px] font-sans text-[var(--text-muted)] block">Uniques</span>
              <span className="font-bold text-[var(--text-primary)]">
                {feature.common_stats.unique_count} ({feature.common_stats.unique_percentage}%)
              </span>
            </div>
            {feature.numeric_stats && (
              <>
                <div className="p-2.5 rounded-lg bg-[var(--bg-elevated)]">
                  <span className="text-[11px] font-sans text-[var(--text-muted)] block">Moyenne / Méd.</span>
                  <span className="font-bold text-[var(--text-primary)]">
                    {feature.numeric_stats.mean} / {feature.numeric_stats.median}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--bg-elevated)]">
                  <span className="text-[11px] font-sans text-[var(--text-muted)] block">Skewness / IQR</span>
                  <span className="font-bold text-[var(--text-primary)]">
                    {feature.numeric_stats.skewness} / {feature.numeric_stats.iqr}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Detected Issues */}
        <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
          <div className="font-semibold text-[var(--text-secondary)]">Anomalies détectées</div>
          {feature.issues.length === 0 ? (
            <div className="flex items-center gap-2 text-[var(--status-success)] font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Aucune anomalie structurelle détectée</span>
            </div>
          ) : (
            <ul className="space-y-1.5">
              {feature.issues.map((iss) => (
                <li key={iss} className="flex items-center gap-2 text-[var(--status-warning)]">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span className="font-mono">{iss}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Recommendation Summary */}
        <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[var(--text-secondary)]">Recommandation</span>
            <span className="font-mono text-[11px] text-[var(--accent-cyan)]">
              {feature.recommendation.rule_id}
            </span>
          </div>
          <div className="p-3 rounded-lg bg-[var(--bg-elevated)] space-y-1.5">
            <div className="font-bold text-[var(--text-primary)]">
              {formatOperationLabel(feature.recommendation.operation)}
            </div>
            <p className="text-[var(--text-secondary)] leading-relaxed">
              {feature.recommendation.reason}
            </p>
          </div>
          <div className="text-[11px] text-[var(--text-muted)]">
            Décision actuelle :{' '}
            <span className="font-semibold text-[var(--text-primary)]">
              {formatOperationLabel(feature.user_decision.operation)} ({feature.user_decision.status})
            </span>
          </div>

          {!isTarget && (
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  updateFeatureDecision(
                    feature.name,
                    feature.recommendation.operation,
                    'accepted'
                  )
                }
                className="flex-1 px-3 py-2 rounded-lg dw-accent-gradient text-white font-semibold text-xs whitespace-nowrap cursor-pointer"
              >
                Accepter
              </button>
              <button
                type="button"
                onClick={() => setActivePage('data_profiling')}
                className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] font-semibold text-xs whitespace-nowrap cursor-pointer"
              >
                <span>Profiler</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
