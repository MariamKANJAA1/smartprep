/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine
} from 'recharts';
import { BeforeAfterFeatureSummary } from '../../engine/analytics';
import { getChartAnimationProps } from './chartTheme';

interface BeforeAfterComparisonProps {
  rows: BeforeAfterFeatureSummary[];
  rawTrainRows?: Record<string, any>[];
  processedTrainRows?: Record<string, any>[];
}

function buildMiniHistogram(values: number[], binCount: number = 8) {
  if (values.length === 0) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const width = span / binCount;
  const bins = Array.from({ length: binCount }, (_, idx) => {
    const start = min + idx * width;
    const end = start + width;
    const fmt = (n: number) =>
      Math.abs(n) >= 1000 ? `${(n / 1000).toFixed(1)}k` : Number.isInteger(n) ? String(n) : n.toFixed(1);
    return {
      range: `${fmt(start)}–${fmt(end)}`,
      count: 0
    };
  });
  for (const v of values) {
    const idx = Math.min(binCount - 1, Math.max(0, Math.floor(((v - min) / span) * binCount)));
    bins[idx].count++;
  }
  return bins;
}

export const BeforeAfterComparison: React.FC<BeforeAfterComparisonProps> = ({
  rows,
  rawTrainRows,
  processedTrainRows
}) => {
  const animProps = getChartAnimationProps(580);
  const numericComparable = useMemo(
    () => rows.filter((r) => r.beforeMean !== null && r.afterMean !== null),
    [rows]
  );

  const [selectedFeature, setSelectedFeature] = useState<string>(
    numericComparable[0]?.feature || ''
  );

  const resolvedFeature = numericComparable.some((r) => r.feature === selectedFeature)
    ? selectedFeature
    : numericComparable[0]?.feature || '';

  const missingChartData = useMemo(() => {
    const withMissing = rows.filter((r) => r.beforeMissing > 0 || r.afterMissing > 0);
    const source = withMissing.length > 0 ? withMissing : rows.slice(0, 6);
    return source.slice(0, 8).map((r) => ({
      name: r.feature.length > 14 ? r.feature.slice(0, 12) + '…' : r.feature,
      fullName: r.feature,
      Avant: r.beforeMissing,
      Après: r.afterMissing
    }));
  }, [rows]);

  const skewChartData = useMemo(() => {
    return numericComparable.slice(0, 8).map((r) => ({
      name: r.feature.length > 14 ? r.feature.slice(0, 12) + '…' : r.feature,
      fullName: r.feature,
      Avant: Number(Math.abs(r.beforeSkewness ?? 0).toFixed(2)),
      Après: Number(Math.abs(r.afterSkewness ?? 0).toFixed(2))
    }));
  }, [numericComparable]);

  const distPair = useMemo(() => {
    if (!resolvedFeature || !rawTrainRows?.length || !processedTrainRows?.length) return null;
    const rawVals = rawTrainRows
      .map((r) => Number(r[resolvedFeature]))
      .filter((v) => Number.isFinite(v));
    const procVals = processedTrainRows
      .map((r) => Number(r[resolvedFeature]))
      .filter((v) => Number.isFinite(v));
    return {
      beforeHist: buildMiniHistogram(rawVals, 8),
      afterHist: buildMiniHistogram(procVals, 8)
    };
  }, [resolvedFeature, rawTrainRows, processedTrainRows]);

  const statusLabels: Record<BeforeAfterFeatureSummary['status'], { text: string; cls: string }> = {
    transformed: { text: 'Transformée', cls: 'text-[var(--status-success)]' },
    encoded_expanded: { text: 'Encodée / Éclatée', cls: 'text-[var(--accent-cyan)]' },
    dropped: { text: 'Supprimée', cls: 'text-[var(--status-warning)]' },
    unchanged: { text: 'Inchangée', cls: 'text-[var(--text-muted)]' }
  };

  return (
    <div className="space-y-6">
      {/* Visual Before / After Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="p-4 rounded-xl bg-[var(--bg-elevated)]/55 border border-[var(--border-subtle)] space-y-2">
          <div className="text-xs font-semibold text-[var(--text-primary)]">
            Cellules manquantes Avant vs Après (TRAIN)
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={missingChartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: 'var(--chart-axis)', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                  axisLine={{ stroke: 'var(--border-subtle)' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: 'var(--chart-axis)', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'var(--bg-elevated)', opacity: 0.5 }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const p = payload[0].payload;
                    const delta = p.Après - p.Avant;
                    return (
                      <div className="dw-surface rounded-xl px-3.5 py-2.5 text-xs shadow-lg border border-[var(--border-strong)] space-y-1 tabular-nums">
                        <div className="font-semibold text-[var(--text-primary)] border-b border-[var(--border-subtle)] pb-1">
                          {p.fullName}
                        </div>
                        <div className="font-mono text-[var(--accent-coral)]">Avant : {p.Avant} NaN</div>
                        <div className="font-mono text-[var(--status-success)]">Après : {p.Après} NaN</div>
                        <div className="font-mono text-[11px] text-[var(--text-muted)]">
                          Variation : {delta > 0 ? `+${delta}` : delta} NaN
                        </div>
                      </div>
                    );
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="Avant" fill="var(--accent-coral)" radius={[5, 5, 0, 0]} {...animProps} />
                <Bar dataKey="Après" fill="var(--status-success)" radius={[5, 5, 0, 0]} {...animProps} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[var(--bg-elevated)]/55 border border-[var(--border-subtle)] space-y-2">
          <div className="text-xs font-semibold text-[var(--text-primary)]">
            Asymétrie absolue |Skewness| Avant vs Après
          </div>
          {skewChartData.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-xs text-[var(--text-muted)]">
              Aucune variable numérique conservée pour comparaison de skewness.
            </div>
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={skewChartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                  <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: 'var(--chart-axis)', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                    axisLine={{ stroke: 'var(--border-subtle)' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: 'var(--chart-axis)', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <ReferenceLine
                    y={1}
                    stroke="var(--status-warning)"
                    strokeDasharray="3 3"
                    strokeOpacity={0.7}
                    label={{
                      value: 'Seuil |1.0|',
                      position: 'insideTopRight',
                      fill: 'var(--status-warning)',
                      fontSize: 9.5,
                      fontFamily: 'JetBrains Mono'
                    }}
                  />
                  <Tooltip
                    cursor={{ fill: 'var(--bg-elevated)', opacity: 0.5 }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const p = payload[0].payload;
                      const delta = Number((p.Après - p.Avant).toFixed(2));
                      return (
                        <div className="dw-surface rounded-xl px-3.5 py-2.5 text-xs shadow-lg border border-[var(--border-strong)] space-y-1 tabular-nums">
                          <div className="font-semibold text-[var(--text-primary)] border-b border-[var(--border-subtle)] pb-1">
                            {p.fullName}
                          </div>
                          <div className="font-mono text-[var(--accent-violet)]">|Skew| Avant : {p.Avant}</div>
                          <div className="font-mono text-[var(--accent-primary)]">|Skew| Après : {p.Après}</div>
                          <div className="font-mono text-[11px] text-[var(--text-muted)]">
                            Δ asymétrie : {delta > 0 ? `+${delta}` : delta}
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="Avant" fill="var(--accent-violet)" radius={[5, 5, 0, 0]} {...animProps} />
                  <Bar dataKey="Après" fill="var(--accent-primary)" radius={[5, 5, 0, 0]} {...animProps} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Side-by-Side Numeric Distribution Shift (Before vs After Transformation) */}
      {distPair && resolvedFeature && (
        <div className="p-4 rounded-xl bg-[var(--bg-elevated)]/45 border border-[var(--border-subtle)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-semibold text-[var(--text-primary)]">
              Comparaison visuelle de la distribution (TRAIN) :{' '}
              <span className="font-mono text-[var(--accent-primary)]">{resolvedFeature}</span>
            </div>
            <select
              aria-label="Variable à comparer avant/après"
              value={resolvedFeature}
              onChange={(e) => setSelectedFeature(e.target.value)}
              className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
            >
              {numericComparable.map((r) => (
                <option key={r.feature} value={r.feature}>
                  {r.feature}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className="text-[11px] font-mono text-[var(--accent-coral)] mb-1">
                Avant prétraitement (brut)
              </div>
              <div className="h-40 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={distPair.beforeHist} margin={{ top: 4, right: 8, left: -16, bottom: 4 }}>
                    <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="range"
                      tick={{ fill: 'var(--chart-axis)', fontSize: 9.5, fontFamily: 'JetBrains Mono' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: 'var(--chart-axis)', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: 'var(--bg-elevated)', opacity: 0.45 }}
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const d = payload[0].payload;
                        return (
                          <div className="dw-surface rounded-lg px-2.5 py-1.5 text-xs border border-[var(--border-strong)] font-mono shadow-md">
                            [{d.range}] : {d.count} obs.
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="count" fill="var(--accent-coral)" radius={[5, 5, 0, 0]} {...animProps} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div>
              <div className="text-[11px] font-mono text-[var(--accent-primary)] mb-1">
                Après prétraitement (imputé / scalé / transformé)
              </div>
              <div className="h-40 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={distPair.afterHist} margin={{ top: 4, right: 8, left: -16, bottom: 4 }}>
                    <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="range"
                      tick={{ fill: 'var(--chart-axis)', fontSize: 9.5, fontFamily: 'JetBrains Mono' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: 'var(--chart-axis)', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: 'var(--bg-elevated)', opacity: 0.45 }}
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const d = payload[0].payload;
                        return (
                          <div className="dw-surface rounded-lg px-2.5 py-1.5 text-xs border border-[var(--border-strong)] font-mono shadow-md">
                            [{d.range}] : {d.count} obs.
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="count" fill="var(--accent-primary)" radius={[5, 5, 0, 0]} {...animProps} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Detailed Numeric Audit Matrix */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs tabular-nums">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
              <th className="py-2.5 px-3 text-left font-medium">Variable</th>
              <th className="py-2.5 px-3 text-right font-medium">NaN Avant</th>
              <th className="py-2.5 px-3 text-right font-medium">NaN Après</th>
              <th className="py-2.5 px-3 text-right font-medium">Moy. Avant</th>
              <th className="py-2.5 px-3 text-right font-medium">Moy. Après</th>
              <th className="py-2.5 px-3 text-right font-medium">Skew Avant → Après</th>
              <th className="py-2.5 px-3 text-left font-medium">Statut</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const st = statusLabels[r.status];
              return (
                <tr
                  key={r.feature}
                  className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]/50 transition-colors"
                >
                  <td className="py-2.5 px-3 font-semibold text-[var(--text-primary)]">
                    <div>{r.feature}</div>
                    {r.createdColumns.length > 0 && (
                      <div className="text-[11px] font-mono text-[var(--text-muted)] font-normal">
                        → {r.createdColumns.slice(0, 3).join(', ')}
                        {r.createdColumns.length > 3 ? ` +${r.createdColumns.length - 3}` : ''}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono">{r.beforeMissing}</td>
                  <td
                    className={`py-2.5 px-3 text-right font-mono font-semibold ${
                      r.afterMissing === 0 ? 'text-[var(--status-success)]' : 'text-[var(--status-error)]'
                    }`}
                  >
                    {r.afterMissing}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono">
                    {r.beforeMean !== null ? r.beforeMean : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono">
                    {r.afterMean !== null ? r.afterMean : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono">
                    {r.beforeSkewness !== null ? r.beforeSkewness : '—'}
                    {' → '}
                    {r.afterSkewness !== null ? r.afterSkewness : '—'}
                  </td>
                  <td className={`py-2.5 px-3 font-semibold ${st.cls}`}>{st.text}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
