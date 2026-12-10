/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ConfusionMatrixData } from '../../types/data';

interface ConfusionMatrixProps {
  data: ConfusionMatrixData;
  modelName: string;
}

export const ConfusionMatrix: React.FC<ConfusionMatrixProps> = ({ data, modelName }) => {
  const [showNormalized, setShowNormalized] = useState(false);
  const [hoveredCell, setHoveredCell] = useState<{
    actual: string;
    predicted: string;
    count: number;
    pct: number;
    isDiag: boolean;
  } | null>(null);

  if (!data || data.classes.length === 0) {
    return (
      <div className="py-8 text-center text-xs text-[var(--text-muted)]">
        Matrice de confusion non applicable (tâche de régression ou aucune prédiction).
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-[var(--text-secondary)]">
          Échantillons TEST évalués : <span className="font-mono font-bold text-[var(--text-primary)] tabular-nums">{data.total_samples}</span>
          <span className="mx-2 text-[var(--text-muted)]">·</span>
          <span>{modelName}</span>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => setShowNormalized(false)}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              !showNormalized
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Effectifs bruts
          </button>
          <button
            type="button"
            onClick={() => setShowNormalized(true)}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              showNormalized
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Normalisée (%)
          </button>
        </div>
      </div>

      {/* Live Cell Inspector Line */}
      <div className="text-[11px] font-mono text-[var(--text-muted)] min-h-[18px] tabular-nums">
        {hoveredCell ? (
          <span>
            Réel <strong className="text-[var(--text-primary)]">{hoveredCell.actual}</strong> → Prédit{' '}
            <strong className="text-[var(--text-primary)]">{hoveredCell.predicted}</strong> :{' '}
            <strong className={hoveredCell.isDiag ? 'text-[var(--status-success)]' : 'text-[var(--status-error)]'}>
              {hoveredCell.count} obs. ({hoveredCell.pct}%)
            </strong>{' '}
            · {hoveredCell.isDiag ? 'Prédiction exacte' : 'Erreur de classification'}
          </span>
        ) : (
          <span>Survolez une cellule de la matrice pour inspecter les prédictions détaillées.</span>
        )}
      </div>

      {/* Matrix Grid */}
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-1 text-xs">
          <thead>
            <tr>
              <th className="p-2.5 text-left text-[var(--text-muted)] font-medium rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
                Réel \ Prédit
              </th>
              {data.classes.map((cls) => (
                <th
                  key={cls}
                  className="p-2.5 text-center font-semibold text-[var(--text-primary)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
                >
                  Prédit : {cls}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.classes.map((rowCls, i) => (
              <tr key={rowCls}>
                <td className="p-2.5 font-semibold text-[var(--text-primary)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
                  Réel : {rowCls}
                </td>
                {data.classes.map((colCls, j) => {
                  const count = data.matrix[i]?.[j] ?? 0;
                  const pct = data.normalized_matrix[i]?.[j] ?? 0;
                  const isDiag = i === j;
                  const isHovered =
                    hoveredCell?.actual === rowCls && hoveredCell?.predicted === colCls;
                  return (
                    <td
                      key={colCls}
                      onMouseEnter={() =>
                        setHoveredCell({ actual: rowCls, predicted: colCls, count, pct, isDiag })
                      }
                      onMouseLeave={() => setHoveredCell(null)}
                      className={`p-4 text-center rounded-lg border transition-all duration-150 tabular-nums cursor-default ${
                        isHovered
                          ? 'border-[var(--text-primary)] ring-1 ring-[var(--text-primary)]'
                          : 'border-[var(--border-subtle)]'
                      }`}
                      style={{
                        backgroundColor: isDiag
                          ? `rgba(33, 181, 138, ${0.12 + (pct / 100) * 0.28})`
                          : count > 0
                          ? `rgba(230, 90, 104, ${0.09 + (pct / 100) * 0.28})`
                          : 'transparent'
                      }}
                    >
                      <div className="text-lg font-bold font-mono text-[var(--text-primary)]">
                        {showNormalized ? `${pct}%` : count}
                      </div>
                      <div className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5">
                        {showNormalized ? `${count} obs.` : `${pct}%`}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Binary Summary or Class Breakdown */}
      {data.is_binary ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[var(--border-subtle)] text-xs tabular-nums">
          <div className="p-3 rounded-lg bg-[var(--bg-elevated)]">
            <span className="text-[var(--text-muted)] block">Vrais Positifs (TP)</span>
            <span className="font-mono font-bold text-base text-[var(--status-success)]">{data.tp ?? 0}</span>
          </div>
          <div className="p-3 rounded-lg bg-[var(--bg-elevated)]">
            <span className="text-[var(--text-muted)] block">Vrais Négatifs (TN)</span>
            <span className="font-mono font-bold text-base text-[var(--status-info)]">{data.tn ?? 0}</span>
          </div>
          <div className="p-3 rounded-lg bg-[var(--bg-elevated)]">
            <span className="text-[var(--text-muted)] block">Faux Positifs (FP)</span>
            <span className="font-mono font-bold text-base text-[var(--status-warning)]">{data.fp ?? 0}</span>
          </div>
          <div className="p-3 rounded-lg bg-[var(--bg-elevated)]">
            <span className="text-[var(--text-muted)] block">Faux Négatifs (FN)</span>
            <span className="font-mono font-bold text-base text-[var(--status-error)]">{data.fn ?? 0}</span>
          </div>
        </div>
      ) : (
        data.class_metrics && (
          <div className="overflow-x-auto pt-2 border-t border-[var(--border-subtle)]">
            <table className="w-full text-xs tabular-nums">
              <thead>
                <tr className="text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                  <th className="py-2 text-left font-medium">Classe</th>
                  <th className="py-2 text-right font-medium">Precision</th>
                  <th className="py-2 text-right font-medium">Recall</th>
                  <th className="py-2 text-right font-medium">F1-Score</th>
                  <th className="py-2 text-right font-medium">Support</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(data.class_metrics).map(([cls, m]) => (
                  <tr key={cls} className="border-b border-[var(--border-subtle)]">
                    <td className="py-2 font-semibold text-[var(--text-primary)]">{cls}</td>
                    <td className="py-2 text-right font-mono">{(m.precision * 100).toFixed(1)}%</td>
                    <td className="py-2 text-right font-mono">{(m.recall * 100).toFixed(1)}%</td>
                    <td className="py-2 text-right font-mono">{(m.f1 * 100).toFixed(1)}%</td>
                    <td className="py-2 text-right font-mono text-[var(--text-muted)]">{m.support}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
    </div>
  );
};
