/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useId } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  LabelList,
  ReferenceLine
} from 'recharts';
import { FeatureProfile } from '../../types/data';
import { formatAxisTick, getChartAnimationProps } from './chartTheme';

interface DistributionChartProps {
  feature: FeatureProfile;
  height?: number;
}

export const DistributionChart: React.FC<DistributionChartProps> = ({ feature, height = 248 }) => {
  const uid = useId().replace(/:/g, '');
  const animProps = getChartAnimationProps(620);

  if (feature.numeric_stats && feature.numeric_stats.histogram.length > 0) {
    const hist = feature.numeric_stats.histogram;
    const totalObs = hist.reduce((acc, b) => acc + b.count, 0) || 1;
    let runningCum = 0;

    const data = hist.map((bin, idx) => {
      runningCum += bin.count;
      const prev = hist[idx - 1]?.count ?? bin.count;
      const next = hist[idx + 1]?.count ?? bin.count;
      const densitySmooth = Number((0.25 * prev + 0.5 * bin.count + 0.25 * next).toFixed(1));
      return {
        shortRange: `${formatAxisTick(bin.binStart)}–${formatAxisTick(bin.binEnd)}`,
        fullRange: `[${bin.binStart.toLocaleString('fr-FR')} ; ${bin.binEnd.toLocaleString('fr-FR')}]`,
        count: bin.count,
        density: densitySmooth,
        pct: Number(((bin.count / totalObs) * 100).toFixed(1)),
        cumPct: Number(((runningCum / totalObs) * 100).toFixed(1)),
        binStart: bin.binStart,
        binEnd: bin.binEnd
      };
    });

    const meanVal = feature.numeric_stats.mean;
    const medianVal = feature.numeric_stats.median;
    const meanBin = data.find((d) => meanVal >= d.binStart && meanVal <= d.binEnd)?.shortRange;
    const medianBin = data.find((d) => medianVal >= d.binStart && medianVal <= d.binEnd)?.shortRange;
    const gradId = `histGrad-${uid}`;
    const densityGradId = `densGrad-${uid}`;
    const xInterval = data.length > 9 ? 'preserveStartEnd' : 0;

    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] px-1">
          <span>Histogramme des fréquences &amp; courbe de densité lissée</span>
          <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
            <span className="inline-flex items-center gap-1.5 text-[var(--accent-primary)]">
              <span className="w-2.5 h-2 rounded-xs bg-[var(--accent-primary)] inline-block" />
              Effectif
            </span>
            <span className="inline-flex items-center gap-1.5 text-[var(--accent-violet)]">
              <span className="w-3 h-0 border-t-2 border-dashed border-[var(--accent-violet)] inline-block" />
              Q2={formatAxisTick(medianVal)}
            </span>
            <span className="inline-flex items-center gap-1.5 text-[var(--accent-coral)]">
              <span className="w-3 h-0.5 bg-[var(--accent-coral)] inline-block" />
              Densité · μ={formatAxisTick(meanVal)}
            </span>
          </div>
        </div>

        <div style={{ width: '100%', height }}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 20, right: 16, left: -6, bottom: 10 }}>
              <defs>
                <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity={0.92} />
                  <stop offset="100%" stopColor="var(--accent-cyan)" stopOpacity={0.36} />
                </linearGradient>
                <linearGradient id={densityGradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--accent-coral)" stopOpacity={0.26} />
                  <stop offset="100%" stopColor="var(--accent-coral)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="shortRange"
                tick={{ fill: 'var(--chart-axis)', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                axisLine={{ stroke: 'var(--border-subtle)' }}
                tickLine={false}
                interval={xInterval}
                angle={-16}
                textAnchor="end"
                height={46}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: 'var(--chart-axis)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                axisLine={false}
                tickLine={false}
                label={{
                  value: 'Obs.',
                  angle: -90,
                  position: 'insideLeft',
                  offset: 14,
                  fill: 'var(--text-muted)',
                  fontSize: 10
                }}
              />
              <Tooltip
                cursor={{ fill: 'var(--bg-elevated)', opacity: 0.45 }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const d = payload[0].payload;
                  return (
                    <div className="dw-surface rounded-xl px-3.5 py-2.5 text-xs shadow-lg border border-[var(--border-strong)] space-y-1.5 tabular-nums min-w-[190px]">
                      <div className="font-mono text-[11px] font-semibold text-[var(--text-primary)] border-b border-[var(--border-subtle)] pb-1">
                        {d.fullRange}
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-[var(--text-secondary)]">Effectif observé</span>
                        <span className="font-mono font-bold text-[var(--accent-primary)]">
                          {d.count} ({d.pct}%)
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-4 text-[11px]">
                        <span className="text-[var(--text-muted)]">Densité lissée</span>
                        <span className="font-mono text-[var(--accent-coral)] font-semibold">{d.density}</span>
                      </div>
                      <div className="flex items-center justify-between gap-4 text-[11px]">
                        <span className="text-[var(--text-muted)]">Part cumulée</span>
                        <span className="font-mono text-[var(--text-primary)]">{d.cumPct}%</span>
                      </div>
                    </div>
                  );
                }}
              />
              {medianBin && (
                <ReferenceLine
                  x={medianBin}
                  stroke="var(--accent-violet)"
                  strokeDasharray="4 3"
                  strokeWidth={1.6}
                  label={{
                    value: 'Q2',
                    position: 'top',
                    fill: 'var(--accent-violet)',
                    fontSize: 10,
                    fontFamily: 'JetBrains Mono'
                  }}
                />
              )}
              {meanBin && meanBin !== medianBin && (
                <ReferenceLine
                  x={meanBin}
                  stroke="var(--accent-coral)"
                  strokeDasharray="4 3"
                  strokeWidth={1.6}
                  label={{
                    value: 'μ',
                    position: 'top',
                    fill: 'var(--accent-coral)',
                    fontSize: 10,
                    fontFamily: 'JetBrains Mono'
                  }}
                />
              )}
              <Bar
                dataKey="count"
                name="Effectif"
                fill={`url(#${gradId})`}
                radius={[5, 5, 0, 0]}
                maxBarSize={42}
                {...animProps}
              />
              <Area
                type="monotone"
                dataKey="density"
                name="Courbe de densité"
                stroke="var(--accent-coral)"
                strokeWidth={2.2}
                fill={`url(#${densityGradId})`}
                dot={false}
                activeDot={{ r: 4.5, fill: 'var(--accent-coral)', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                {...animProps}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {/* Crisp IT Numeric Telemetry Strip */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-2 border-t border-[var(--border-subtle)] text-[11px] tabular-nums">
          <div>
            <span className="text-[var(--text-muted)] block">Min</span>
            <span className="font-mono font-semibold text-[var(--text-primary)]">
              {formatAxisTick(feature.numeric_stats.min)}
            </span>
          </div>
          <div>
            <span className="text-[var(--text-muted)] block">Q1 (25%)</span>
            <span className="font-mono font-semibold text-[var(--text-primary)]">
              {formatAxisTick(feature.numeric_stats.q1)}
            </span>
          </div>
          <div>
            <span className="text-[var(--text-muted)] block">Médiane</span>
            <span className="font-mono font-semibold text-[var(--accent-violet)]">
              {formatAxisTick(feature.numeric_stats.median)}
            </span>
          </div>
          <div>
            <span className="text-[var(--text-muted)] block">Moyenne (μ)</span>
            <span className="font-mono font-semibold text-[var(--accent-coral)]">
              {formatAxisTick(feature.numeric_stats.mean)}
            </span>
          </div>
          <div>
            <span className="text-[var(--text-muted)] block">Q3 (75%)</span>
            <span className="font-mono font-semibold text-[var(--text-primary)]">
              {formatAxisTick(feature.numeric_stats.q3)}
            </span>
          </div>
          <div>
            <span className="text-[var(--text-muted)] block">Skewness</span>
            <span className="font-mono font-semibold text-[var(--text-primary)]">
              {feature.numeric_stats.skewness}
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (feature.categorical_stats && feature.categorical_stats.top_categories.length > 0) {
    const data = feature.categorical_stats.top_categories.slice(0, 8).map((c, i) => ({
      rank: i + 1,
      label: c.label.length > 18 ? c.label.slice(0, 16) + '…' : c.label,
      fullLabel: c.label,
      count: c.count,
      percentage: c.percentage,
      displayPct: `${c.percentage}%`
    }));

    const palette = [
      'var(--accent-primary)',
      'var(--accent-violet)',
      'var(--accent-coral)',
      'var(--status-info)',
      'var(--status-success)',
      'var(--accent-cyan)'
    ];

    return (
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] px-1">
          <span>Top {data.length} modalités · Entropie {feature.categorical_stats.entropy}</span>
          <span className="font-mono tabular-nums">
            Cardinalité : {feature.categorical_stats.cardinality}
          </span>
        </div>
        <div style={{ width: '100%', height }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout="vertical" margin={{ top: 6, right: 52, left: 8, bottom: 12 }}>
              <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" horizontal={false} />
              <XAxis
                type="number"
                allowDecimals={false}
                tick={{ fill: 'var(--chart-axis)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                axisLine={{ stroke: 'var(--border-subtle)' }}
                tickLine={false}
                label={{
                  value: 'Observations',
                  position: 'insideBottom',
                  offset: -6,
                  fill: 'var(--text-muted)',
                  fontSize: 10
                }}
              />
              <YAxis
                type="category"
                dataKey="label"
                width={116}
                tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: 'var(--bg-elevated)', opacity: 0.45 }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const d = payload[0].payload;
                  return (
                    <div className="dw-surface rounded-xl px-3.5 py-2.5 text-xs shadow-lg border border-[var(--border-strong)] space-y-1 tabular-nums">
                      <div className="font-semibold text-[var(--text-primary)]">
                        #{d.rank} · {d.fullLabel}
                      </div>
                      <div className="font-mono text-[var(--accent-primary)] font-bold">
                        {d.count.toLocaleString('fr-FR')} obs. ({d.percentage}%)
                      </div>
                    </div>
                  );
                }}
              />
              <Bar
                dataKey="count"
                barSize={16}
                radius={[0, 6, 6, 0]}
                background={{ fill: 'var(--bg-elevated)', radius: 6 }}
                {...animProps}
              >
                {data.map((_, idx) => (
                  <Cell key={idx} fill={palette[idx % palette.length]} fillOpacity={0.9} />
                ))}
                <LabelList
                  dataKey="displayPct"
                  position="right"
                  style={{ fill: 'var(--text-muted)', fontSize: 10.5, fontFamily: 'JetBrains Mono' }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  }

  return (
    <div className="h-44 flex items-center justify-center text-xs text-[var(--text-muted)]">
      Aucune distribution numérique ou catégorielle disponible pour cette variable.
    </div>
  );
};
