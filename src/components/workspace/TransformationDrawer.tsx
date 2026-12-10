/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { X, Check } from 'lucide-react';
import { FeatureProfile, TransformationOperation } from '../../types/data';
import { formatOperationLabel, getOperationFormula } from '../../engine/analytics';
import { applyTransform, fitFeatureTransformer } from '../../engine/preprocessing';

interface TransformationDrawerProps {
  feature: FeatureProfile | null;
  rawRows: Record<string, any>[];
  onClose: () => void;
  onApplyDecision: (
    featureName: string,
    op: TransformationOperation,
    secondaryOp?: TransformationOperation,
    constantVal?: string
  ) => void;
}

const ALL_OPERATIONS: TransformationOperation[] = [
  'median_imputation',
  'mean_imputation',
  'mode_imputation',
  'constant_imputation',
  'knn_imputation',
  'winsorize_iqr',
  'winsorize_percentile',
  'log1p_transform',
  'yeo_johnson_transform',
  'standard_scaler',
  'minmax_scaler',
  'robust_scaler',
  'one_hot_encode',
  'ordinal_encode',
  'frequency_encode',
  'binary_encode',
  'extract_temporal_components',
  'drop_column',
  'keep_as_is'
];

export const TransformationDrawer: React.FC<TransformationDrawerProps> = ({
  feature,
  rawRows,
  onClose,
  onApplyDecision
}) => {
  const [selectedOp, setSelectedOp] = useState<TransformationOperation>('keep_as_is');
  const [secondaryOp, setSecondaryOp] = useState<TransformationOperation>('keep_as_is');
  const [constantVal, setConstantVal] = useState<string>('UNKNOWN');

  useEffect(() => {
    if (feature) {
      setSelectedOp(feature.user_decision.operation);
      setSecondaryOp(feature.user_decision.secondary_operation || 'keep_as_is');
      setConstantVal(String(feature.user_decision.parameters?.fill_value || 'UNKNOWN'));
    }
  }, [feature]);

  if (!feature) return null;

  // Compute live preview on first 6 sample rows strictly in-memory
  const sampleSlice = rawRows.slice(0, 6).map((r) => ({ ...r }));
  const trainVals = rawRows.map((r) => r[feature.name]);
  const fittedParams = fitFeatureTransformer(feature.name, selectedOp, trainVals, feature);
  const previewRes = applyTransform(sampleSlice, feature.name, selectedOp, fittedParams, {
    fill_value: constantVal
  });

  const isForbiddenLog =
    selectedOp === 'log1p_transform' &&
    feature.numeric_stats &&
    feature.numeric_stats.negative_count > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Configuration de transformation pour ${feature.name}`}
    >
      <button
        type="button"
        aria-label="Fermer le tiroir"
        onClick={onClose}
        className="fixed inset-0 bg-black/60"
      />
      <div className="relative z-10 w-full max-w-lg bg-[var(--bg-surface)] border-l border-[var(--border-strong)] h-full flex flex-col shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs text-[var(--text-muted)]">Configuration de transformation</div>
            <h3 className="text-lg font-bold text-[var(--text-primary)] truncate">{feature.name}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
          {/* Primary Operation */}
          <div className="space-y-2">
            <label
              htmlFor="drawer-primary-op"
              className="block font-semibold text-[var(--text-primary)]"
            >
              Transformation principale
            </label>
            <select
              id="drawer-primary-op"
              value={selectedOp}
              onChange={(e) => setSelectedOp(e.target.value as TransformationOperation)}
              className="w-full bg-[var(--bg-elevated)] border border-[var(--border-strong)] rounded-lg px-3 py-2 text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)] cursor-pointer"
            >
              {ALL_OPERATIONS.map((op) => (
                <option key={op} value={op}>
                  {formatOperationLabel(op)}
                </option>
              ))}
            </select>
          </div>

          {selectedOp === 'constant_imputation' && (
            <div className="space-y-1.5">
              <label
                htmlFor="drawer-const-val"
                className="block font-semibold text-[var(--text-secondary)]"
              >
                Valeur de remplacement
              </label>
              <input
                id="drawer-const-val"
                type="text"
                value={constantVal}
                onChange={(e) => setConstantVal(e.target.value)}
                className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-xs font-mono text-[var(--text-primary)]"
              />
            </div>
          )}

          {isForbiddenLog && (
            <div className="p-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--status-error)] text-[var(--status-error)] font-medium">
              Attention : cette colonne contient {feature.numeric_stats?.negative_count} valeur(s) négative(s).
              Log1p est mathématiquement déconseillé ; préférez Yeo-Johnson ou RobustScaler.
            </div>
          )}

          {/* Secondary Chained Operation */}
          {selectedOp !== 'drop_column' && selectedOp !== 'keep_as_is' && (
            <div className="space-y-2">
              <label
                htmlFor="drawer-secondary-op"
                className="block font-semibold text-[var(--text-primary)]"
              >
                Étape secondaire chaînée (optionnel)
              </label>
              <select
                id="drawer-secondary-op"
                value={secondaryOp}
                onChange={(e) => setSecondaryOp(e.target.value as TransformationOperation)}
                className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)] cursor-pointer"
              >
                <option value="keep_as_is">Aucune étape secondaire</option>
                <option value="standard_scaler">StandardScaler (Z-score)</option>
                <option value="minmax_scaler">MinMaxScaler [0, 1]</option>
                <option value="robust_scaler">RobustScaler</option>
                <option value="one_hot_encode">One-Hot Encoding</option>
                <option value="frequency_encode">Frequency Encoding</option>
                <option value="ordinal_encode">Ordinal Encoding</option>
                <option value="binary_encode">Binary Encoding</option>
              </select>
            </div>
          )}

          {/* Formula & Justification */}
          <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-2">
            <div className="text-[11px] font-semibold text-[var(--text-muted)]">
              Formule mathématique (apprise sur TRAIN uniquement)
            </div>
            <code className="block font-mono text-xs text-[var(--accent-cyan)] break-all">
              {getOperationFormula(selectedOp)}
            </code>
            <p className="text-[var(--text-secondary)] leading-relaxed pt-1">
              {feature.recommendation.detailed_justification}
            </p>
          </div>

          {/* Before / After Live Sample Preview */}
          <div className="space-y-2">
            <div className="font-semibold text-[var(--text-primary)]">
              Aperçu Avant / Après (6 premières lignes)
            </div>
            <div className="overflow-x-auto border border-[var(--border-subtle)] rounded-lg">
              <table className="w-full text-xs tabular-nums font-mono">
                <thead>
                  <tr className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                    <th className="py-2 px-3 text-left font-sans font-medium">#</th>
                    <th className="py-2 px-3 text-left font-sans font-medium">Avant</th>
                    <th className="py-2 px-3 text-left font-sans font-medium">Après</th>
                  </tr>
                </thead>
                <tbody>
                  {sampleSlice.map((row, idx) => {
                    const before = row[feature.name];
                    const afterRow = previewRes.updatedRows[idx];
                    const afterDisplay =
                      selectedOp === 'drop_column'
                        ? '(supprimée)'
                        : previewRes.createdColumns.length > 0
                        ? `${previewRes.createdColumns[0]}=${afterRow[previewRes.createdColumns[0]]} (+${
                            previewRes.createdColumns.length - 1
                          })`
                        : afterRow[feature.name];

                    return (
                      <tr key={idx} className="border-b border-[var(--border-subtle)] last:border-b-0">
                        <td className="py-2 px-3 text-[var(--text-muted)]">{idx + 1}</td>
                        <td className="py-2 px-3 text-[var(--text-secondary)]">
                          {before === null || before === undefined ? 'NaN' : String(before)}
                        </td>
                        <td className="py-2 px-3 text-[var(--accent-cyan)] font-semibold">
                          {afterDisplay === null || afterDisplay === undefined ? 'NaN' : String(afterDisplay)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[var(--border-subtle)] flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-semibold border border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={() => {
              onApplyDecision(
                feature.name,
                selectedOp,
                secondaryOp !== 'keep_as_is' ? secondaryOp : undefined,
                constantVal
              );
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold dw-accent-gradient text-white cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Confirmer la règle</span>
          </button>
        </div>
      </div>
    </div>
  );
};
