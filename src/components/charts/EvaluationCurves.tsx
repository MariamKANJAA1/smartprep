/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useId, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  ScatterChart,
  Scatter,
  Legend,
  ReferenceLine,
  LabelList
} from 'recharts';
import { ModelResult } from '../../types/data';
import { formatAxisTick, getChartAnimationProps } from './chartTheme';

export const ModelBenchmarkChart: React.FC<{
  models: ModelResult[];
  selectedModelId?: string;
  onSelectModel?: (id: string) => void;
}> = ({ models, selectedModelId, onSelectModel }) => {
  if (!models || models.length === 0) return null;
  const isRegression = models[0].type === 'regression';
  const animProps = getChartAnimationProps(620);

  const data = models.map((m) => {
    const shortName = m.name.replace(/\s*\(.*?\)\s*/g, '');
    return isRegression
      ? {
          id: m.id,
          name: shortName.length > 18 ? shortName.slice(0, 16) + '…' : shortName,
          fullName: m.name,
          R2: Number(((m.r2 ?? 0) * 100).toFixed(1)),
          CV: Number((m.cv_score_mean * 100).toFixed(1)),
          mae: m.mae ?? 0,
          rmse: m.rmse ?? 0,
          isSelected: m.id === selectedModelId
        }
      : {
          id: m.id,
          name: shortName.length > 18 ? shortName.slice(0, 16) + '…' : shortName,
          fullName: m.name,
          F2: Number((m.f2_score * 100).toFixed(1)),
          Recall: Number((m.recall * 100).toFixed(1)),
          ROC_AUC: Number((m.roc_auc * 100).toFixed(1)),
          isSelected: m.id === selectedModelId
        };
  });

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 14, right: 16, left: -10, bottom: 10 }}
          onClick={(state: any) => {
            const clickedId = state?.activePayload?.[0]?.payload?.id;
            if (clickedId && onSelectModel) onSelectModel(clickedId);
          }}
        >
          <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="name"
            tick={{ fill: 'var(--chart-axis)', fontSize: 10.5 }}
            axisLine={{ stroke: 'var(--border-subtle)' }}
            tickLine={false}
          />
          <YAxis
            domain={[0, 100]}
            unit="%"
            tick={{ fill: 'var(--chart-axis)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: 'var(--bg-elevated)', opacity: 0.45 }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload;
              return (
                <div className="dw-surface rounded-xl px-3.5 py-2.5 text-xs shadow-lg border border-[var(--border-strong)] space-y-1 tabular-nums">
                  <div className="font-semibold text-[var(--text-primary)] border-b border-[var(--border-subtle)] pb-1">
                    {p.fullName}
                  </div>
                  {isRegression ? (
                    <>
                      <div className="font-mono text-[var(--accent-primary)] font-semibold">R² : {p.R2}%</div>
                      <div className="font-mono text-[var(--accent-violet)]">CV Score : {p.CV}%</div>
                      <div className="font-mono text-[11px] text-[var(--text-muted)]">MAE : {p.mae} · RMSE : {p.rmse}</div>
                    </>
                  ) : (
                    <>
                      <div className="font-mono text-[var(--accent-primary)] font-semibold">F2-Score : {p.F2}%</div>
                      <div className="font-mono text-[var(--status-info)]">Recall : {p.Recall}%</div>
                      <div className="font-mono text-[var(--accent-violet)]">ROC-AUC : {p.ROC_AUC}%</div>
                    </>
                  )}
                </div>
              );
            }}
          />
          <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
          {isRegression ? (
            <>
              <Bar dataKey="R2" name="R² (%)" fill="var(--accent-primary)" radius={[5, 5, 0, 0]} className="cursor-pointer" {...animProps} />
              <Bar dataKey="CV" name="CV Score (%)" fill="var(--accent-violet)" radius={[5, 5, 0, 0]} className="cursor-pointer" {...animProps} />
            </>
          ) : (
            <>
              <Bar dataKey="F2" name="F2-Score (%)" fill="var(--accent-primary)" radius={[5, 5, 0, 0]} className="cursor-pointer" {...animProps} />
              <Bar dataKey="Recall" name="Recall (%)" fill="var(--status-info)" radius={[5, 5, 0, 0]} className="cursor-pointer" {...animProps} />
              <Bar dataKey="ROC_AUC" name="ROC-AUC (%)" fill="var(--accent-violet)" radius={[5, 5, 0, 0]} className="cursor-pointer" {...animProps} />
            </>
          )}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export const ROCCurveChart: React.FC<{ model: ModelResult }> = ({ model }) => {
  const uid = useId().replace(/:/g, '');
  const gradId = `rocArea-${uid}`;
  const animProps = getChartAnimationProps(680);
  const data = model.roc_curve || [
    { x: 0, y: 0 },
    { x: 1, y: 1 }
  ];

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 text-xs px-1">
        <span className="text-[var(--text-muted)]">Ligne pointillée = classifieur aléatoire (AUC 0.500)</span>
        <span className="font-mono font-bold text-[var(--accent-primary)] tabular-nums whitespace-nowrap shrink-0">
          AUC = {model.roc_auc.toFixed(3)}
        </span>
      </div>
      <div className="h-60 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 16, left: -6, bottom: 14 }}>
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity={0.34} />
                <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" />
            <XAxis
              dataKey="x"
              type="number"
              domain={[0, 1]}
              tick={{ fill: 'var(--chart-axis)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
              axisLine={{ stroke: 'var(--border-subtle)' }}
              tickLine={false}
              label={{ value: 'FPR (Taux faux positifs)', position: 'insideBottom', offset: -8, fill: 'var(--text-muted)', fontSize: 10.5 }}
            />
            <YAxis
              type="number"
              domain={[0, 1]}
              tick={{ fill: 'var(--chart-axis)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
              axisLine={false}
              tickLine={false}
              label={{ value: 'TPR (Sensibilité)', angle: -90, position: 'insideLeft', offset: 14, fill: 'var(--text-muted)', fontSize: 10.5 }}
            />
            <ReferenceLine
              segment={[{ x: 0, y: 0 }, { x: 1, y: 1 }]}
              stroke="var(--text-muted)"
              strokeDasharray="4 4"
              strokeOpacity={0.65}
            />
            <Tooltip
              cursor={{ stroke: 'var(--border-strong)', strokeDasharray: '3 3' }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const pt = payload[0].payload;
                const youden = Number(pt.y) - Number(pt.x);
                return (
                  <div className="dw-surface rounded-xl px-3.5 py-2.5 text-xs shadow-lg border border-[var(--border-strong)] space-y-1 tabular-nums">
                    <div className="font-mono text-[var(--text-primary)] font-semibold">
                      TPR : {Number(pt.y).toFixed(3)} · FPR : {Number(pt.x).toFixed(3)}
                    </div>
                    <div className="font-mono text-[11px] text-[var(--accent-primary)]">
                      Indice de Youden (J) : {youden.toFixed(3)}
                    </div>
                  </div>
                );
              }}
            />
            <Area
              type="monotone"
              dataKey="y"
              name={`ROC (AUC ${model.roc_auc.toFixed(3)})`}
              stroke="var(--accent-primary)"
              strokeWidth={2.5}
              fill={`url(#${gradId})`}
              dot={false}
              activeDot={{ r: 5, fill: 'var(--accent-primary)', stroke: '#FFFFFF', strokeWidth: 2 }}
              {...animProps}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export const PRCurveChart: React.FC<{ model: ModelResult }> = ({ model }) => {
  const uid = useId().replace(/:/g, '');
  const gradId = `prArea-${uid}`;
  const animProps = getChartAnimationProps(680);
  const data = model.pr_curve || [
    { x: 0, y: 1 },
    { x: 1, y: 0.5 }
  ];

  const cm = model.confusion_matrix;
  const posSupport = (cm.tp ?? 0) + (cm.fn ?? 0);
  const prevalence = cm.total_samples > 0 && posSupport > 0 ? posSupport / cm.total_samples : null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 text-xs px-1">
        <span className="text-[var(--text-muted)]">
          Compromis Precision / Recall{prevalence !== null ? ` (base ${(prevalence * 100).toFixed(1)}%)` : ''}
        </span>
        <span className="font-mono font-bold text-[var(--status-success)] tabular-nums whitespace-nowrap shrink-0">
          PR-AUC = {model.pr_auc.toFixed(3)}
        </span>
      </div>
      <div className="h-60 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 16, left: -6, bottom: 14 }}>
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--status-success)" stopOpacity={0.34} />
                <stop offset="100%" stopColor="var(--status-success)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" />
            <XAxis
              dataKey="x"
              type="number"
              domain={[0, 1]}
              tick={{ fill: 'var(--chart-axis)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
              axisLine={{ stroke: 'var(--border-subtle)' }}
              tickLine={false}
              label={{ value: 'Recall (Rappel)', position: 'insideBottom', offset: -8, fill: 'var(--text-muted)', fontSize: 10.5 }}
            />
            <YAxis
              type="number"
              domain={[0, 1]}
              tick={{ fill: 'var(--chart-axis)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
              axisLine={false}
              tickLine={false}
              label={{ value: 'Precision', angle: -90, position: 'insideLeft', offset: 14, fill: 'var(--text-muted)', fontSize: 10.5 }}
            />
            {prevalence !== null && (
              <ReferenceLine
                y={prevalence}
                stroke="var(--text-muted)"
                strokeDasharray="4 4"
                strokeOpacity={0.65}
              />
            )}
            <Tooltip
              cursor={{ stroke: 'var(--border-strong)', strokeDasharray: '3 3' }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const pt = payload[0].payload;
                const rec = Number(pt.x);
                const prec = Number(pt.y);
                const f1 = rec + prec > 0 ? (2 * rec * prec) / (rec + prec) : 0;
                return (
                  <div className="dw-surface rounded-xl px-3.5 py-2.5 text-xs shadow-lg border border-[var(--border-strong)] space-y-1 tabular-nums">
                    <div className="font-mono text-[var(--text-primary)] font-semibold">
                      Recall : {rec.toFixed(3)} · Precision : {prec.toFixed(3)}
                    </div>
                    <div className="font-mono text-[11px] text-[var(--status-success)]">
                      F1 local : {f1.toFixed(3)}
                    </div>
                  </div>
                );
              }}
            />
            <Area
              type="monotone"
              dataKey="y"
              name={`PR (AUC ${model.pr_auc.toFixed(3)})`}
              stroke="var(--status-success)"
              strokeWidth={2.5}
              fill={`url(#${gradId})`}
              dot={false}
              activeDot={{ r: 5, fill: 'var(--status-success)', stroke: '#FFFFFF', strokeWidth: 2 }}
              {...animProps}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export const FeatureImportanceChart: React.FC<{ model: ModelResult }> = ({ model }) => {
  const uid = useId().replace(/:/g, '');
  const gradId = `impGrad-${uid}`;
  const animProps = getChartAnimationProps(620);
  const data = model.feature_importances.slice(0, 10).map((f, idx) => {
    const val = Number((f.importance * 100).toFixed(1));
    return {
      rank: idx + 1,
      feature: f.feature.length > 20 ? f.feature.slice(0, 18) + '…' : f.feature,
      fullName: f.feature,
      importance: val,
      label: `${val}%`
    };
  });

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 6, right: 48, left: 10, bottom: 4 }}>
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="var(--accent-violet)" stopOpacity={0.78} />
              <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity={0.96} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" horizontal={false} />
          <XAxis
            type="number"
            tick={{ fill: 'var(--chart-axis)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
            unit="%"
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="feature"
            width={126}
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
                    #{d.rank} · {d.fullName}
                  </div>
                  <div className="font-mono text-[var(--accent-primary)] font-bold">
                    Contribution relative : {d.importance}%
                  </div>
                </div>
              );
            }}
          />
          <Bar
            dataKey="importance"
            fill={`url(#${gradId})`}
            barSize={15}
            radius={[0, 6, 6, 0]}
            background={{ fill: 'var(--bg-elevated)', radius: 6 }}
            {...animProps}
          >
            <LabelList
              dataKey="label"
              position="right"
              style={{ fill: 'var(--text-muted)', fontSize: 10.5, fontFamily: 'JetBrains Mono' }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export const LearningCurveChart: React.FC<{ model: ModelResult }> = ({ model }) => {
  const animProps = getChartAnimationProps(650);
  const data = model.learning_curve || [];
  if (data.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-xs text-[var(--text-muted)]">
        Courbe d&apos;apprentissage disponible après entraînement de classification.
      </div>
    );
  }

  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 12, right: 18, left: -4, bottom: 14 }}>
          <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" />
          <XAxis
            dataKey="train_pct"
            tick={{ fill: 'var(--chart-axis)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
            unit="%"
            axisLine={{ stroke: 'var(--border-subtle)' }}
            tickLine={false}
            label={{
              value: 'Taille échantillon TRAIN (%)',
              position: 'insideBottom',
              offset: -8,
              fill: 'var(--text-muted)',
              fontSize: 10.5
            }}
          />
          <YAxis
            domain={[0, 1]}
            tick={{ fill: 'var(--chart-axis)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
            axisLine={false}
            tickLine={false}
            label={{
              value: 'Score',
              angle: -90,
              position: 'insideLeft',
              offset: 14,
              fill: 'var(--text-muted)',
              fontSize: 10.5
            }}
          />
          <ReferenceLine y={0.8} stroke="var(--status-success)" strokeDasharray="4 4" strokeOpacity={0.5} />
          <Tooltip
            cursor={{ stroke: 'var(--border-strong)', strokeDasharray: '3 3' }}
            content={({ active, payload, label }) => {
              if (!active || !payload?.length) return null;
              const trainScore = Number(payload.find((p) => p.dataKey === 'train_score')?.value ?? 0);
              const valScore = Number(payload.find((p) => p.dataKey === 'val_score')?.value ?? 0);
              const gap = Math.abs(trainScore - valScore);
              return (
                <div className="dw-surface rounded-xl px-3.5 py-2.5 text-xs shadow-lg border border-[var(--border-strong)] space-y-1 tabular-nums">
                  <div className="font-mono text-[11px] font-semibold text-[var(--text-muted)]">
                    Taille TRAIN : {label}%
                  </div>
                  <div className="font-mono text-[var(--accent-primary)]">
                    Score Train : {trainScore.toFixed(3)}
                  </div>
                  <div className="font-mono text-[var(--accent-coral)]">
                    Validation CV : {valScore.toFixed(3)}
                  </div>
                  <div className="font-mono text-[11px] text-[var(--text-secondary)] pt-1 border-t border-[var(--border-subtle)]">
                    Écart (Overfit Gap) : {gap.toFixed(3)}
                  </div>
                </div>
              );
            }}
          />
          <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
          <Line
            type="monotone"
            dataKey="train_score"
            name="Score Train"
            stroke="var(--accent-primary)"
            strokeWidth={2.5}
            dot={{ r: 3.5, fill: 'var(--accent-primary)' }}
            activeDot={{ r: 5.5, stroke: '#FFFFFF', strokeWidth: 2 }}
            {...animProps}
          />
          <Line
            type="monotone"
            dataKey="val_score"
            name="Validation CV"
            stroke="var(--accent-coral)"
            strokeWidth={2.5}
            dot={{ r: 3.5, fill: 'var(--accent-coral)' }}
            activeDot={{ r: 5.5, stroke: '#FFFFFF', strokeWidth: 2 }}
            {...animProps}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

export const RegressionScatterChart: React.FC<{ model: ModelResult }> = ({ model }) => {
  const [mode, setMode] = useState<'fit' | 'residuals'>('fit');
  const animProps = getChartAnimationProps(580);
  const pts = model.regression_points || [];
  const allVals = pts.flatMap((p) => [p.actual, p.predicted]);
  const minVal = allVals.length ? Math.min(...allVals) : 0;
  const maxVal = allVals.length ? Math.max(...allVals) : 1;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-[var(--text-muted)]">
          {mode === 'fit'
            ? `Diagonale pointillée = prédiction parfaite (y = x) · R² = ${(model.r2 ?? 0).toFixed(3)}`
            : `Dispersion des erreurs résiduelles (Δ = Prédit − Réel) · RMSE = ${model.rmse ?? '—'}`}
        </span>
        <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => setMode('fit')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
              mode === 'fit'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                : 'text-[var(--text-muted)]'
            }`}
          >
            Réel vs Prédit
          </button>
          <button
            type="button"
            onClick={() => setMode('residuals')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
              mode === 'residuals'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                : 'text-[var(--text-muted)]'
            }`}
          >
            Résidus (Δ)
          </button>
        </div>
      </div>

      <div className="h-60 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 10, right: 18, left: 2, bottom: 16 }}>
            <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" />
            <XAxis
              dataKey={mode === 'fit' ? 'actual' : 'predicted'}
              name={mode === 'fit' ? 'Réel' : 'Prédit'}
              type="number"
              tickFormatter={formatAxisTick}
              tick={{ fill: 'var(--chart-axis)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
              axisLine={{ stroke: 'var(--border-subtle)' }}
              tickLine={false}
              label={{
                value: mode === 'fit' ? 'Valeur réelle (y)' : 'Valeur prédite (ŷ)',
                position: 'insideBottom',
                offset: -10,
                fill: 'var(--text-muted)',
                fontSize: 10.5
              }}
            />
            <YAxis
              dataKey={mode === 'fit' ? 'predicted' : 'residual'}
              name={mode === 'fit' ? 'Prédit' : 'Résidu'}
              type="number"
              tickFormatter={formatAxisTick}
              tick={{ fill: 'var(--chart-axis)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
              axisLine={false}
              tickLine={false}
            />
            {mode === 'fit' ? (
              <ReferenceLine
                segment={[{ x: minVal, y: minVal }, { x: maxVal, y: maxVal }]}
                stroke="var(--accent-coral)"
                strokeDasharray="4 4"
                strokeOpacity={0.75}
              />
            ) : (
              <ReferenceLine y={0} stroke="var(--accent-coral)" strokeDasharray="4 4" strokeOpacity={0.75} />
            )}
            <Tooltip
              cursor={{ strokeDasharray: '3 3', stroke: 'var(--border-strong)' }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload;
                const err = Number(p.predicted) - Number(p.actual);
                return (
                  <div className="dw-surface rounded-xl px-3.5 py-2.5 text-xs shadow-lg border border-[var(--border-strong)] space-y-1 tabular-nums">
                    <div className="font-mono text-[var(--text-primary)]">
                      Réel : {Number(p.actual).toFixed(2)} · Prédit : {Number(p.predicted).toFixed(2)}
                    </div>
                    <div className="font-mono text-[11px] text-[var(--accent-coral)]">
                      Résidu (Δ) : {err >= 0 ? '+' : ''}{err.toFixed(2)}
                    </div>
                  </div>
                );
              }}
            />
            <Scatter
              name={mode === 'fit' ? 'Observations TEST' : 'Résidus TEST'}
              data={pts}
              fill={mode === 'fit' ? 'var(--accent-primary)' : 'var(--accent-violet)'}
              fillOpacity={0.78}
              {...animProps}
            />
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
