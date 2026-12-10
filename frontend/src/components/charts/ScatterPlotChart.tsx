/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Legend
} from 'recharts';
import { computeBivariateScatter } from '../../engine/analytics';
import { FeatureProfile } from '../../types/data';
import { formatAxisTick, getChartAnimationProps } from './chartTheme';

interface ScatterPlotChartProps {
  rows: Record<string, any>[];
  features: FeatureProfile[];
  targetColumn?: string;
  initialX?: string;
  initialY?: string;
}

const GROUP_COLORS = [
  'var(--accent-primary)',
  'var(--accent-coral)',
  'var(--accent-violet)',
  'var(--status-info)',
  'var(--status-success)'
];

export const ScatterPlotChart: React.FC<ScatterPlotChartProps> = ({
  rows,
  features,
  targetColumn,
  initialX,
  initialY
}) => {
  const numericCols = useMemo(
    () =>
      features
        .filter((f) => {
          const t = f.user_type || f.detected_type;
          return t.startsWith('numeric') || t === 'binary';
        })
        .map((f) => f.name),
    [features]
  );

  const [xCol, setXCol] = useState<string>(initialX || numericCols[0] || '');
  const [yCol, setYCol] = useState<string>(initialY || numericCols[1] || numericCols[0] || '');
  const [showTrendline, setShowTrendline] = useState<boolean>(true);

  const resolvedX = numericCols.includes(xCol) ? xCol : numericCols[0] || '';
  const resolvedY = numericCols.includes(yCol) ? yCol : numericCols[1] || numericCols[0] || '';

  const scatter = useMemo(() => {
    if (!resolvedX || !resolvedY) return null;
    const grpCol =
      targetColumn && targetColumn !== resolvedX && targetColumn !== resolvedY
        ? targetColumn
        : undefined;
    return computeBivariateScatter(rows, resolvedX, resolvedY, grpCol, 320);
  }, [rows, resolvedX, resolvedY, targetColumn]);

  const groups = useMemo(() => {
    if (!scatter) return [];
    const grouped = new Map<string, typeof scatter.points>();
    scatter.points.forEach((p) => {
      const list = grouped.get(p.group) || [];
      list.push(p);
      grouped.set(p.group, list);
    });
    return Array.from(grouped.entries()).slice(0, 5);
  }, [scatter]);

  const olsEquation = useMemo(() => {
    if (!scatter || scatter.trendline.length !== 2) return null;
    const [p1, p2] = scatter.trendline;
    const dx = p2.x - p1.x;
    if (Math.abs(dx) < 1e-12) return null;
    const slope = (p2.y - p1.y) / dx;
    const intercept = p1.y - slope * p1.x;
    const sign = intercept >= 0 ? '+' : '-';
    return `y = ${slope.toFixed(2)}x ${sign} ${Math.abs(intercept).toFixed(2)}`;
  }, [scatter]);

  if (numericCols.length < 2) {
    return (
      <div className="py-8 text-center text-xs text-[var(--text-muted)]">
        Au moins 2 variables numériques sont nécessaires pour tracer un nuage de points bivarié.
      </div>
    );
  }

  const strengthLabel = (r: number) => {
    const abs = Math.abs(r);
    if (abs >= 0.7) return 'Forte corrélation';
    if (abs >= 0.4) return 'Corrélation modérée';
    if (abs >= 0.2) return 'Corrélation faible';
    return 'Relation quasi nulle';
  };

  const animProps = getChartAnimationProps(560);

  return (
    <div className="space-y-4">
      {/* Controls & Pearson r Telemetry Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-[var(--text-muted)]">
            <span>Axe X :</span>
            <select
              aria-label="Variable axe X"
              value={resolvedX}
              onChange={(e) => setXCol(e.target.value)}
              className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
            >
              {numericCols.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-1.5 text-[var(--text-muted)]">
            <span>Axe Y :</span>
            <select
              aria-label="Variable axe Y"
              value={resolvedY}
              onChange={(e) => setYCol(e.target.value)}
              className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
            >
              {numericCols.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <label className="inline-flex items-center gap-1.5 text-[var(--text-secondary)] cursor-pointer ml-1">
            <input
              type="checkbox"
              checked={showTrendline}
              onChange={(e) => setShowTrendline(e.target.checked)}
              className="accent-[var(--accent-primary)]"
            />
            <span>Droite OLS</span>
          </label>
        </div>

        {scatter && (
          <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums text-[11px]">
            <span className="text-[var(--text-muted)]">{strengthLabel(scatter.pearsonR)}</span>
            <span className="font-bold text-[var(--accent-primary)]">
              r = {scatter.pearsonR.toFixed(3)}
            </span>
            <span className="text-[var(--text-secondary)]">
              R² = {(scatter.pearsonR * scatter.pearsonR * 100).toFixed(1)}%
            </span>
            {showTrendline && olsEquation && (
              <span className="text-[var(--accent-coral)] font-semibold">
                {olsEquation}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Chart */}
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 12, right: 18, left: 2, bottom: 16 }}>
            <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" />
            <XAxis
              dataKey="x"
              name={resolvedX}
              type="number"
              tickFormatter={formatAxisTick}
              tick={{ fill: 'var(--chart-axis)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
              axisLine={{ stroke: 'var(--border-subtle)' }}
              tickLine={false}
              label={{
                value: resolvedX,
                position: 'insideBottom',
                offset: -10,
                fill: 'var(--text-muted)',
                fontSize: 10.5
              }}
            />
            <YAxis
              dataKey="y"
              name={resolvedY}
              type="number"
              width={52}
              tickFormatter={formatAxisTick}
              tick={{ fill: 'var(--chart-axis)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
              axisLine={false}
              tickLine={false}
              label={{
                value: resolvedY,
                angle: -90,
                position: 'insideLeft',
                offset: 8,
                fill: 'var(--text-muted)',
                fontSize: 10.5
              }}
            />
            {showTrendline && scatter && scatter.trendline.length === 2 && (
              <ReferenceLine
                segment={[scatter.trendline[0], scatter.trendline[1]]}
                stroke="var(--accent-coral)"
                strokeWidth={2}
                strokeDasharray="5 4"
              />
            )}
            <Tooltip
              cursor={{ strokeDasharray: '3 3', stroke: 'var(--border-strong)' }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload;
                return (
                  <div className="dw-surface rounded-lg px-3 py-2 text-xs shadow-lg border border-[var(--border-strong)] space-y-1 tabular-nums">
                    <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                      Observation #{p.rowIndex} · {p.group}
                    </div>
                    <div className="font-mono text-[var(--text-primary)]">
                      {resolvedX} : <strong className="text-[var(--accent-primary)]">{Number(p.x).toLocaleString('fr-FR')}</strong>
                    </div>
                    <div className="font-mono text-[var(--text-primary)]">
                      {resolvedY} : <strong className="text-[var(--accent-coral)]">{Number(p.y).toLocaleString('fr-FR')}</strong>
                    </div>
                  </div>
                );
              }}
            />
            {groups.length > 1 && <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />}
            {groups.map(([groupName, pts], idx) => (
              <Scatter
                key={groupName}
                name={targetColumn ? `${targetColumn} = ${groupName}` : groupName}
                data={pts}
                fill={GROUP_COLORS[idx % GROUP_COLORS.length]}
                fillOpacity={0.78}
                {...animProps}
              />
            ))}
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
