/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useId, useState } from 'react';
import { NumericStatistics } from '../../types/data';
import { formatAxisTick } from './chartTheme';

interface BoxPlotProps {
  stats: NumericStatistics;
  featureName: string;
  outlierValues?: number[];
}

interface HoveredLandmark {
  title: string;
  value: string;
  xPct: number;
}

export const BoxPlot: React.FC<BoxPlotProps> = ({ stats, featureName, outlierValues = [] }) => {
  const uid = useId().replace(/:/g, '');
  const gradId = `boxGrad-${uid}`;
  const [hovered, setHovered] = useState<HoveredLandmark | null>(null);

  const { min, max, q1, median, q3, mean, iqr } = stats;
  const lowerFence = Math.max(min, q1 - 1.5 * iqr);
  const upperFence = Math.min(max, q3 + 1.5 * iqr);
  const span = max - min || 1;

  const toX = (val: number) => 44 + ((val - min) / span) * 432;
  const toPct = (val: number) => ((toX(val) / 520) * 100);

  const xLow = toX(lowerFence);
  const xQ1 = toX(q1);
  const xMed = toX(median);
  const xMean = toX(mean);
  const xQ3 = toX(q3);
  const xHigh = toX(upperFence);

  const plottedOutliers =
    outlierValues.length > 0
      ? outlierValues
      : [
          ...(min < lowerFence ? [min] : []),
          ...(max > upperFence ? [max] : [])
        ];

  const boxIsCompressed = xQ3 - xQ1 < 95;
  const axisTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    t,
    x: 44 + t * 432,
    label: formatAxisTick(min + t * span)
  }));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[var(--text-muted)]">
        <span className="truncate">Boîte à moustaches (Tukey 1.5 × IQR)</span>
        <div className="flex items-center gap-3 text-[10.5px]">
          <span className="inline-flex items-center gap-1 text-[var(--accent-coral)]">
            <span className="w-2 h-2 rounded-xs bg-[var(--accent-coral)] inline-block" />
            Médiane
          </span>
          <span className="inline-flex items-center gap-1 text-[var(--accent-violet)]">
            <span className="w-2 h-2 rotate-45 bg-[var(--accent-violet)] inline-block" />
            Moyenne μ
          </span>
          <span className="inline-flex items-center gap-1 text-[var(--status-error)]">
            <span className="w-2 h-2 rounded-full bg-[var(--status-error)] inline-block" />
            Outliers
          </span>
        </div>
      </div>

      <div className="relative">
        {hovered && (
          <div
            className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 dw-surface rounded-lg px-2.5 py-1.5 text-[11px] font-mono shadow-lg border border-[var(--border-strong)] whitespace-nowrap tabular-nums"
            style={{ left: `${Math.min(84, Math.max(16, hovered.xPct))}%` }}
          >
            <span className="text-[var(--text-muted)] mr-1.5">{hovered.title} :</span>
            <strong className="text-[var(--text-primary)]">{hovered.value}</strong>
          </div>
        )}

        <svg
          viewBox="0 0 520 144"
          className="w-full h-36 overflow-visible"
          role="img"
          aria-label={`Diagramme boîte à moustaches de ${featureName}`}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.24" />
              <stop offset="100%" stopColor="var(--accent-violet)" stopOpacity="0.34" />
            </linearGradient>
          </defs>

          {/* Soft shaded Tukey acceptable band */}
          <rect
            x={xLow}
            y="26"
            width={Math.max(4, xHigh - xLow)}
            height="72"
            rx="4"
            fill="var(--accent-primary)"
            fillOpacity={0.05}
          />

          {/* Graduated vertical gridlines */}
          {axisTicks.map(({ t, x }) => (
            <line
              key={t}
              x1={x}
              y1="26"
              x2={x}
              y2="100"
              stroke="var(--chart-grid)"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
          ))}

          {/* Graduated numeric bottom axis */}
          <line x1="44" y1="100" x2="476" y2="100" stroke="var(--border-strong)" strokeWidth="1" />
          {axisTicks.map(({ t, x, label }) => (
            <g key={`tick-${t}`}>
              <line x1={x} y1="100" x2={x} y2="105" stroke="var(--border-strong)" strokeWidth="1" />
              <text
                x={x}
                y="119"
                textAnchor={t === 0 ? 'start' : t === 1 ? 'end' : 'middle'}
                fill="var(--chart-axis)"
                fontSize="9.5"
                fontFamily="JetBrains Mono"
              >
                {label}
              </text>
            </g>
          ))}

          {/* Whiskers */}
          <line
            x1={xLow}
            y1="58"
            x2={xQ1}
            y2="58"
            stroke="var(--accent-primary)"
            strokeWidth="2"
            strokeDasharray="3 2"
          />
          <line
            x1={xQ3}
            y1="58"
            x2={xHigh}
            y2="58"
            stroke="var(--accent-primary)"
            strokeWidth="2"
            strokeDasharray="3 2"
          />

          {/* Fence caps */}
          <line
            x1={xLow}
            y1="44"
            x2={xLow}
            y2="72"
            stroke="var(--accent-primary)"
            strokeWidth="2.2"
            onMouseEnter={() =>
              setHovered({
                title: 'Borne inf.',
                value: lowerFence.toLocaleString('fr-FR'),
                xPct: toPct(lowerFence)
              })
            }
            onMouseLeave={() => setHovered(null)}
            className="cursor-pointer"
          />
          <line
            x1={xHigh}
            y1="44"
            x2={xHigh}
            y2="72"
            stroke="var(--accent-primary)"
            strokeWidth="2.2"
            onMouseEnter={() =>
              setHovered({
                title: 'Borne sup.',
                value: upperFence.toLocaleString('fr-FR'),
                xPct: toPct(upperFence)
              })
            }
            onMouseLeave={() => setHovered(null)}
            className="cursor-pointer"
          />

          {/* IQR Box */}
          <rect
            x={xQ1}
            y="36"
            width={Math.max(6, xQ3 - xQ1)}
            height="44"
            rx="5"
            fill={`url(#${gradId})`}
            stroke="var(--accent-primary)"
            strokeWidth="2"
            onMouseEnter={() =>
              setHovered({
                title: 'IQR (Q1–Q3)',
                value: `[${q1.toLocaleString('fr-FR')} ; ${q3.toLocaleString('fr-FR')}]`,
                xPct: toPct((q1 + q3) / 2)
              })
            }
            onMouseLeave={() => setHovered(null)}
            className="cursor-pointer transition-opacity hover:opacity-90"
          />

          {/* Mean Diamond */}
          <polygon
            points={`${xMean},51 ${xMean + 6},58 ${xMean},65 ${xMean - 6},58`}
            fill="var(--accent-violet)"
            stroke="#FFFFFF"
            strokeWidth="1.2"
            onMouseEnter={() =>
              setHovered({
                title: 'Moyenne μ',
                value: mean.toLocaleString('fr-FR'),
                xPct: toPct(mean)
              })
            }
            onMouseLeave={() => setHovered(null)}
            className="cursor-pointer"
          />

          {/* Median Line */}
          <line
            x1={xMed}
            y1="32"
            x2={xMed}
            y2="84"
            stroke="var(--accent-coral)"
            strokeWidth="3.2"
            strokeLinecap="round"
            onMouseEnter={() =>
              setHovered({
                title: 'Médiane (Q2)',
                value: median.toLocaleString('fr-FR'),
                xPct: toPct(median)
              })
            }
            onMouseLeave={() => setHovered(null)}
            className="cursor-pointer"
          />

          {/* Real Individual Outlier Points */}
          {plottedOutliers.map((ov, idx) => (
            <circle
              key={`${ov}-${idx}`}
              cx={toX(ov)}
              cy="58"
              r="4"
              fill="var(--status-error)"
              fillOpacity={0.85}
              stroke="#FFFFFF"
              strokeWidth="1.2"
              onMouseEnter={() =>
                setHovered({
                  title: 'Outlier IQR',
                  value: ov.toLocaleString('fr-FR'),
                  xPct: toPct(ov)
                })
              }
              onMouseLeave={() => setHovered(null)}
              className="cursor-pointer transition-transform hover:scale-125"
              style={{ transformOrigin: `${toX(ov)}px 58px` }}
            />
          ))}

          {/* Adaptive Non-Overlapping Labels */}
          {boxIsCompressed ? (
            <>
              <text
                x={Math.max(58, Math.min(460, xMed))}
                y="18"
                textAnchor="middle"
                fill="var(--accent-coral)"
                fontSize="10.5"
                fontWeight="700"
                fontFamily="JetBrains Mono"
              >
                Med {formatAxisTick(median)}
              </text>
              <text
                x={Math.max(44, xQ1)}
                y="93"
                textAnchor="start"
                fill="var(--text-muted)"
                fontSize="9.5"
                fontFamily="JetBrains Mono"
              >
                IQR [{formatAxisTick(q1)} ; {formatAxisTick(q3)}]
              </text>
            </>
          ) : (
            <>
              <text x={Math.max(44, xQ1 - 4)} y="24" textAnchor="end" fill="var(--text-muted)" fontSize="9.5" fontFamily="JetBrains Mono">
                Q1 {formatAxisTick(q1)}
              </text>
              <text x={xMed} y="16" textAnchor="middle" fill="var(--accent-coral)" fontSize="10.5" fontWeight="700" fontFamily="JetBrains Mono">
                Med {formatAxisTick(median)}
              </text>
              <text x={Math.min(476, xQ3 + 4)} y="24" textAnchor="start" fill="var(--text-muted)" fontSize="9.5" fontFamily="JetBrains Mono">
                Q3 {formatAxisTick(q3)}
              </text>
            </>
          )}
        </svg>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[var(--border-subtle)] text-xs">
        <div>
          <span className="text-[var(--text-muted)] block">IQR (Q3 - Q1)</span>
          <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">{iqr}</span>
        </div>
        <div>
          <span className="text-[var(--text-muted)] block">Borne inf. IQR</span>
          <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
            {(q1 - 1.5 * iqr).toFixed(2)}
          </span>
        </div>
        <div>
          <span className="text-[var(--text-muted)] block">Borne sup. IQR</span>
          <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
            {(q3 + 1.5 * iqr).toFixed(2)}
          </span>
        </div>
        <div>
          <span className="text-[var(--text-muted)] block">Outliers détectés</span>
          <span
            className={`font-mono font-semibold tabular-nums ${
              stats.outliers_iqr_count > 0 ? 'text-[var(--status-warning)]' : 'text-[var(--status-success)]'
            }`}
          >
            {stats.outliers_iqr_count} ({stats.outlier_percentage}%)
          </span>
        </div>
      </div>
    </div>
  );
};
