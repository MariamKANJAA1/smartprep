/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Award } from 'lucide-react';
import { ModelResult } from '../../types/data';

interface ModelComparisonTableProps {
  models: ModelResult[];
  selectedModelId?: string;
  onSelectModel: (id: string) => void;
}

export const ModelComparisonTable: React.FC<ModelComparisonTableProps> = ({
  models,
  selectedModelId,
  onSelectModel
}) => {
  if (models.length === 0) return null;
  const isRegression = models[0].type === 'regression';

  return (
    <div className="overflow-x-auto border border-[var(--border-subtle)] rounded-xl">
      <table className="w-full text-xs tabular-nums">
        <thead>
          <tr className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
            <th className="py-2.5 px-3 text-left font-semibold">Modèle</th>
            <th className="py-2.5 px-3 text-left font-semibold">Stratégie</th>
            {isRegression ? (
              <>
                <th className="py-2.5 px-3 text-right font-semibold">MAE</th>
                <th className="py-2.5 px-3 text-right font-semibold">RMSE</th>
                <th className="py-2.5 px-3 text-right font-semibold">R²</th>
              </>
            ) : (
              <>
                <th className="py-2.5 px-3 text-right font-semibold">Recall</th>
                <th className="py-2.5 px-3 text-right font-semibold">Precision</th>
                <th className="py-2.5 px-3 text-right font-semibold">F1-Score</th>
                <th className="py-2.5 px-3 text-right font-semibold">F2-Score</th>
                <th className="py-2.5 px-3 text-right font-semibold">ROC-AUC</th>
                <th className="py-2.5 px-3 text-right font-semibold">Accuracy</th>
              </>
            )}
            <th className="py-2.5 px-3 text-right font-semibold">Temps</th>
          </tr>
        </thead>
        <tbody>
          {models.map((m) => {
            const isSelected = m.id === selectedModelId;
            return (
              <tr
                key={m.id}
                onClick={() => onSelectModel(m.id)}
                className={`border-b border-[var(--border-subtle)] last:border-b-0 cursor-pointer transition-colors ${
                  isSelected ? 'bg-[var(--bg-elevated)]' : 'hover:bg-[var(--bg-elevated)]/40'
                }`}
              >
                <td className="py-2.5 px-3 font-semibold text-[var(--text-primary)]">
                  <div className="flex items-center gap-2">
                    {m.is_best && (
                      <Award className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" aria-label="Meilleur modèle" />
                    )}
                    <span>{m.name}</span>
                  </div>
                </td>
                <td className="py-2.5 px-3 font-mono text-[var(--text-muted)]">{m.strategy}</td>
                {isRegression ? (
                  <>
                    <td className="py-2.5 px-3 text-right font-mono">{m.mae?.toFixed(2)}</td>
                    <td className="py-2.5 px-3 text-right font-mono">{m.rmse?.toFixed(2)}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-[var(--accent-cyan)]">
                      {m.r2?.toFixed(4)}
                    </td>
                  </>
                ) : (
                  <>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-[var(--accent-cyan)]">
                      {(m.recall * 100).toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono">{(m.precision * 100).toFixed(1)}%</td>
                    <td className="py-2.5 px-3 text-right font-mono">{(m.f1_score * 100).toFixed(1)}%</td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-[var(--accent-primary)]">
                      {(m.f2_score * 100).toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono">{m.roc_auc.toFixed(3)}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-[var(--text-muted)]">
                      {(m.accuracy * 100).toFixed(1)}%
                    </td>
                  </>
                )}
                <td className="py-2.5 px-3 text-right font-mono text-[var(--text-muted)]">
                  {m.train_time_ms} ms
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
