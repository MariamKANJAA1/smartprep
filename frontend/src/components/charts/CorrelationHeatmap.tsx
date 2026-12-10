/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { CorrelationMatrixResult } from '../../engine/analytics';

interface CorrelationHeatmapProps {
  correlation: CorrelationMatrixResult;
  highlightFeature?: string | null;
}

export const CorrelationHeatmap: React.FC<CorrelationHeatmapProps> = ({
  correlation,
  highlightFeature
}) => {
  const [hovered, setHovered] = useState<{ x: string; y: string; r: number } | null>(null);
  const { columns, matrix } = correlation;

  const topPairs = useMemo(() => {
    const out: { a: string; b: string; r: number }[] = [];
    for (let i = 0; i < columns.length; i++) {
      for (let j = i + 1; j < columns.length; j++) {
        out.push({ a: columns[i], b: columns[j], r: matrix[i]?.[j] ?? 0 });
      }
    }
    return out.sort((u, v) => Math.abs(v.r) - Math.abs(u.r)).slice(0, 4);
  }, [columns, matrix]);

  if (columns.length < 2) {
    return (
      <div className="py-8 text-center text-xs text-[var(--text-muted)]">
        Au moins 2 variables numériques sont requises pour calculer la matrice de corrélation de Pearson.
      </div>
    );
  }

  const getCellStyle = (r: number): React.CSSProperties => {
    const abs = Math.min(1, Math.abs(r));
    if (r >= 0) {
      return {
        backgroundColor: `rgba(58, 133, 129, ${0.12 + abs * 0.72})`,
        color: abs > 0.52 ? '#FFFFFF' : 'var(--text-primary)'
      };
    }
    return {
      backgroundColor: `rgba(197, 122, 92, ${0.12 + abs * 0.72})`,
      color: abs > 0.52 ? '#FFFFFF' : 'var(--text-primary)'
    };
  };

  const describeStrength = (r: number) => {
    const abs = Math.abs(r);
    const dir = r >= 0 ? 'positive' : 'négative';
    if (abs >= 0.7) return `Forte ${dir}`;
    if (abs >= 0.4) return `Modérée ${dir}`;
    if (abs >= 0.2) return `Faible ${dir}`;
    return 'Négligeable';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--text-muted)]">
        <div className="flex items-center gap-2.5">
          <span>Pearson r :</span>
          <span className="font-mono text-[11px] text-[var(--accent-coral)]">-1.0</span>
          <div
            className="w-28 h-2 rounded-full border border-[var(--border-subtle)]"
            style={{
              background:
                'linear-gradient(90deg, rgba(197,122,92,0.85) 0%, rgba(255,255,255,0.15) 50%, rgba(58,133,129,0.85) 100%)'
            }}
          />
          <span className="font-mono text-[11px] text-[var(--accent-primary)]">+1.0</span>
        </div>
        <div className="font-mono text-[11px] text-[var(--text-primary)] tabular-nums">
          {hovered ? (
            <span>
              <strong>{hovered.x}</strong> × <strong>{hovered.y}</strong> · r ={' '}
              <span className={hovered.r >= 0 ? 'text-[var(--accent-primary)]' : 'text-[var(--accent-coral)]'}>
                {hovered.r >= 0 ? '+' : ''}
                {hovered.r.toFixed(3)}
              </span>{' '}
              · R² = {(hovered.r * hovered.r * 100).toFixed(1)}% · {describeStrength(hovered.r)}
            </span>
          ) : (
            <span className="text-[var(--text-muted)]">Survolez une cellule pour analyser r et R²</span>
          )}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-1 text-[11px] font-mono tabular-nums">
          <thead>
            <tr>
              <th className="p-1.5 text-left text-[var(--text-muted)] font-medium" />
              {columns.map((c) => (
                <th
                  key={c}
                  className={`p-1.5 text-center font-semibold truncate max-w-[84px] transition-colors ${
                    highlightFeature === c || hovered?.y === c
                      ? 'text-[var(--accent-primary)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                  title={c}
                >
                  {c.length > 10 ? c.slice(0, 9) + '…' : c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {columns.map((rowCol, i) => (
              <tr key={rowCol}>
                <td
                  className={`p-1.5 font-semibold truncate max-w-[110px] transition-colors ${
                    highlightFeature === rowCol || hovered?.x === rowCol
                      ? 'text-[var(--accent-primary)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                  title={rowCol}
                >
                  {rowCol.length > 14 ? rowCol.slice(0, 12) + '…' : rowCol}
                </td>
                {columns.map((colCol, j) => {
                  const val = matrix[i]?.[j] ?? 0;
                  const isExact = hovered?.x === rowCol && hovered?.y === colCol;
                  const inCrosshair = hovered ? hovered.x === rowCol || hovered.y === colCol : true;
                  return (
                    <td
                      key={colCol}
                      onMouseEnter={() => setHovered({ x: rowCol, y: colCol, r: val })}
                      onMouseLeave={() => setHovered(null)}
                      style={{
                        ...getCellStyle(val),
                        opacity: inCrosshair ? 1 : 0.45
                      }}
                      className={`p-2 text-center rounded-md border transition-all duration-150 cursor-default ${
                        isExact
                          ? 'border-[var(--text-primary)] ring-1 ring-[var(--text-primary)] scale-[1.03]'
                          : 'border-[var(--border-subtle)]'
                      }`}
                    >
                      {val.toFixed(2)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Top Correlated Pairs Bar */}
      {topPairs.length > 0 && (
        <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
          <div className="text-[11px] font-semibold text-[var(--text-muted)]">
            Paires les plus corrélées (colinéarité)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs tabular-nums">
            {topPairs.map((pair) => (
              <div
                key={`${pair.a}-${pair.b}`}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
              >
                <span className="truncate text-[var(--text-secondary)]">
                  {pair.a} <span className="text-[var(--text-muted)]">×</span> {pair.b}
                </span>
                <span
                  className={`font-mono font-bold shrink-0 ${
                    pair.r >= 0 ? 'text-[var(--accent-primary)]' : 'text-[var(--accent-coral)]'
                  }`}
                >
                  r = {pair.r >= 0 ? '+' : ''}
                  {pair.r.toFixed(3)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
