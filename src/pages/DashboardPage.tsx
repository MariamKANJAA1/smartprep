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
  Tooltip,
  CartesianGrid,
  Cell,
  LabelList,
  PieChart,
  Pie
} from 'recharts';
import {
  Database,
  Columns3,
  AlertCircle,
  Copy,
  ShieldCheck,
  Target,
  Activity,
  Cpu,
  ArrowRight
} from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { PageHeader } from '../components/ui/PageHeader';
import { ChartCard } from '../components/ui/ChartCard';
import { EmptyState } from '../components/ui/EmptyState';
import { ModelComparisonTable } from '../components/workspace/ModelComparisonTable';
import { DistributionChart } from '../components/charts/DistributionChart';
import { getChartAnimationProps } from '../components/charts/chartTheme';

export const DashboardPage: React.FC = () => {
  const { datasetState, setActivePage, selectModel } = useWorkspaceStore();
  const animProps = getChartAnimationProps(620);

  const [visibleMissingCount, setVisibleMissingCount] = useState(10);
  const [unsupervisedSelectedCol, setUnsupervisedSelectedCol] = useState<string>('');

  const stats = useMemo(() => {
    if (!datasetState) return null;
    const feats = Object.values(datasetState.features);
    const numCount = feats.filter((f) => (f.user_type || f.detected_type).startsWith('numeric')).length;
    const catCount = feats.filter((f) => {
      const t = f.user_type || f.detected_type;
      return t.startsWith('categorical') || t === 'binary';
    }).length;
    const dtCount = feats.filter((f) => (f.user_type || f.detected_type) === 'datetime').length;
    const otherCount = Math.max(0, feats.length - numCount - catCount - dtCount);

    const outlierTotal = feats.reduce((acc, f) => acc + (f.numeric_stats?.outliers_iqr_count || 0), 0);

    const typeBreakdown = [
      { name: 'Numériques', count: numCount, color: 'var(--accent-cyan)' },
      { name: 'Catégorielles', count: catCount, color: 'var(--accent-violet)' },
      { name: 'Temporelles', count: dtCount, color: 'var(--accent-primary)' },
      { name: 'ID / Texte / Autres', count: otherCount, color: 'var(--status-warning)' }
    ].filter((d) => d.count > 0);

    const schemaChart = [
      { type: 'Numériques', count: numCount, pct: Math.round((numCount / Math.max(1, feats.length)) * 100), color: 'var(--accent-cyan)' },
      { type: 'Catégorielles', count: catCount, pct: Math.round((catCount / Math.max(1, feats.length)) * 100), color: 'var(--accent-violet)' },
      { type: 'Temporelles', count: dtCount, pct: Math.round((dtCount / Math.max(1, feats.length)) * 100), color: 'var(--accent-primary)' },
      { type: 'ID / Autres', count: otherCount, pct: Math.round((otherCount / Math.max(1, feats.length)) * 100), color: 'var(--status-warning)' }
    ].filter((d) => d.count > 0);

    // On garde jusqu'à 20 caractères pour les noms pour qu'ils soient plus lisibles
    const missingByCol = feats
      .map((f) => ({
        name: f.name.length > 20 ? f.name.slice(0, 18) + '…' : f.name,
        fullName: f.name,
        missingPct: Number(f.common_stats.missing_percentage) || 0,
        missingCount: Number(f.common_stats.missing_count) || 0
      }))
      .sort((a, b) => b.missingPct - a.missingPct);

    const targetBalance = Object.entries(datasetState.target.class_counts).map(([cls, count], idx) => ({
      name: cls,
      count,
      pct: datasetState.target.class_percentages[cls] || 0,
      color: idx === 0 ? 'var(--accent-cyan)' : idx === 1 ? 'var(--accent-primary)' : 'var(--accent-violet)'
    }));

    const completeness = Math.max(0, Number((100 - datasetState.missing_percentage).toFixed(1)));
    const uniqueness = datasetState.total_rows > 0
        ? Number(((1 - datasetState.duplicate_rows / datasetState.total_rows) * 100).toFixed(1))
        : 100;
    const healthyRatio = feats.length > 0
        ? Number(((feats.filter((f) => f.issues.length === 0).length / feats.length) * 100).toFixed(1))
        : 100;

    const qualityChartData = [
      { metric: 'Complétude', score: completeness, color: 'var(--status-success)' },
      { metric: 'Unicité', score: uniqueness, color: 'var(--status-success)' },
      { metric: 'Colonnes saines', score: healthyRatio, color: 'var(--status-success)' }
    ];

    return {
      numCount, catCount, outlierTotal,
      typeBreakdown, schemaChart, missingByCol, targetBalance,
      completeness, uniqueness, healthyRatio, qualityChartData
    };
  }, [datasetState]);

  if (!datasetState || !stats) {
    return (
      <EmptyState
        icon={<Database className="w-5 h-5" />}
        title="Aucun dataset actif"
        description="Importez un fichier CSV, Excel ou JSON, ou sélectionnez un jeu de données de démonstration pour démarrer l'analyse statistique."
        actionLabel="Importer un dataset"
        onAction={() => setActivePage('import_dataset')}
      />
    );
  }

  const sortedMissingColumns = stats.missingByCol;
  const visibleMissingColumns = sortedMissingColumns.slice(0, visibleMissingCount);
  
  const bestModel = datasetState.models.find((m) => m.is_best) || datasetState.models[0];
  const maxMissingPct = Math.max(0, ...stats.missingByCol.map((m) => m.missingPct));
  const missingDomainMax = Math.max(5, Math.ceil(maxMissingPct * 1.25));
  const targetFeature = datasetState.target.column_name && datasetState.features[datasetState.target.column_name];
  
  const score = Math.max(0, Math.min(100, datasetState.quality_score));
  const r = 55; 
  const c = 2 * Math.PI * r;
  const arc = c * 0.78;
  const filled = arc * (score / 100);

  return (
    <div className="max-w-7xl mx-auto py-2 sm:py-4 space-y-6">
      <PageHeader
        meta={`${datasetState.file_format} · Créé le ${new Date(datasetState.created_at).toLocaleDateString('fr-FR')}`}
        title={datasetState.name}
        subtitle={`Cible active : ${datasetState.target.column_name || 'Mode non-supervisé'} · Tâche : ${datasetState.target.task_type}`}
        secondaryAction={{
          label: 'Importer Dataset',
          onClick: () => setActivePage('import_dataset')
        }}
        primaryAction={{
          label: datasetState.processed_train_data ? 'Entraîner les Modèles' : 'Profiler les Variables',
          icon: <ArrowRight className="w-3.5 h-3.5" />,
          onClick: () => setActivePage(datasetState.processed_train_data ? 'model_training' : 'data_profiling')
        }}
      />

      {/* LIGNE 1 : Qualité des données */}
      <section className="w-full">
        <ChartCard 
          title="Qualité des données" 
          subtitle="Indicateurs dynamiques et score de santé"
          rightSlot={
            <button onClick={() => setActivePage('recommendations')} className="text-xs font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer">
              Gérer les règles →
            </button>
          }
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center h-72 mt-2">
            <div className="relative h-full w-full max-w-[280px] mx-auto flex items-center justify-center">
              <svg viewBox="0 0 140 140" className="w-full h-full -rotate-[230deg]" aria-hidden="true">
                <defs>
                  <linearGradient id="health-arc-grad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="var(--accent-primary)" />
                    <stop offset="100%" stopColor="var(--status-success)" />
                  </linearGradient>
                </defs>
                <circle cx="70" cy="70" r={r} fill="none" stroke="var(--bg-elevated)" strokeWidth="12" strokeDasharray={`${arc} ${c}`} strokeLinecap="round" />
                <circle cx="70" cy="70" r={r} fill="none" stroke="url(#health-arc-grad)" strokeWidth="12" strokeDasharray={`${filled} ${c}`} strokeLinecap="round" style={{ transition: 'stroke-dasharray 700ms cubic-bezier(0.22, 1, 0.36, 1)' }} />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pb-2">
                <span className="font-mono text-4xl font-bold text-[var(--text-primary)] tabular-nums leading-none">{score}%</span>
                <span className="text-xs text-[var(--text-muted)] mt-1.5 leading-tight">Score Santé</span>
              </div>
            </div>

            <div className="h-full w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.qualityChartData} layout="vertical" margin={{ top: 2, right: 40, left: 10, bottom: 2 }}>
                  <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fill: 'var(--chart-axis)', fontSize: 11, fontFamily: 'JetBrains Mono' }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="metric" width={110} tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip 
                    cursor={{ fill: 'var(--bg-elevated)', opacity: 0.45 }} 
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const row = payload[0].payload;
                      return <div className="dw-surface rounded-xl px-3 py-2 text-xs shadow-lg border border-[var(--border-strong)]"><div className="font-semibold">{row.metric}</div><div className="font-mono text-[var(--status-success)]">{row.score}%</div></div>;
                    }} 
                  />
                  <Bar dataKey="score" barSize={22} radius={[0, 6, 6, 0]} background={{ fill: 'var(--bg-elevated)', radius: 6 }} {...animProps}>
                    {stats.qualityChartData.map((entry, idx) => <Cell key={idx} fill={entry.color} />)}
                    <LabelList dataKey="score" position="right" formatter={(v: any) => `${v}%`} style={{ fill: 'var(--text-muted)', fontSize: 12, fontFamily: 'JetBrains Mono' }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </ChartCard>
      </section>

      {/* LIGNE 2 : Infos de Profiling (8 KPIs) */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <button onClick={() => setActivePage('import_dataset')} className="dw-surface rounded-2xl p-5 text-left flex flex-col justify-between hover:border-[var(--accent-primary)] transition-colors">
          <div className="flex items-center justify-between mb-4">
            <span className="w-9 h-9 rounded-xl bg-[var(--status-info)]/12 text-[var(--status-info)] flex items-center justify-center"><Database className="w-4 h-4" /></span>
            <span className="font-mono text-[11px] text-[var(--text-muted)]">{datasetState.file_format}</span>
          </div>
          <div>
            <div className="font-mono text-2xl font-bold text-[var(--text-primary)]">{datasetState.total_rows.toLocaleString('fr-FR')}</div>
            <div className="text-xs font-medium text-[var(--text-secondary)] mt-1">Observations</div>
          </div>
        </button>

        <button onClick={() => setActivePage('feature_explorer')} className="dw-surface rounded-2xl p-5 text-left flex flex-col justify-between hover:border-[var(--accent-primary)] transition-colors">
          <div className="flex items-center justify-between mb-4">
            <span className="w-9 h-9 rounded-xl bg-[var(--status-success)]/12 text-[var(--status-success)] flex items-center justify-center"><Columns3 className="w-4 h-4" /></span>
            <span className="font-mono text-[11px] text-[var(--text-muted)]">{stats.numCount} num · {stats.catCount} cat</span>
          </div>
          <div>
            <div className="font-mono text-2xl font-bold text-[var(--text-primary)]">{datasetState.total_columns}</div>
            <div className="text-xs font-medium text-[var(--text-secondary)] mt-1">Variables</div>
          </div>
        </button>

        <button onClick={() => setActivePage('data_quality')} className="dw-surface rounded-2xl p-5 text-left flex flex-col justify-between hover:border-[var(--accent-primary)] transition-colors">
          <div className="flex items-center justify-between mb-4">
            <span className="w-9 h-9 rounded-xl bg-[var(--accent-primary)]/12 text-[var(--accent-primary)] flex items-center justify-center"><ShieldCheck className="w-4 h-4" /></span>
          </div>
          <div>
            <div className="font-mono text-2xl font-bold text-[var(--text-primary)]">{datasetState.quality_score}/100</div>
            <div className="text-xs font-medium text-[var(--text-secondary)] mt-1">Score Qualité</div>
          </div>
        </button>

        <button onClick={() => setActivePage('data_quality')} className="dw-surface rounded-2xl p-5 text-left flex flex-col justify-between hover:border-[var(--accent-primary)] transition-colors">
          <div className="flex items-center justify-between mb-4">
            <span className="w-9 h-9 rounded-xl bg-[var(--status-error)]/12 text-[var(--status-error)] flex items-center justify-center"><Copy className="w-4 h-4" /></span>
          </div>
          <div>
            <div className="font-mono text-2xl font-bold text-[var(--text-primary)]">{datasetState.duplicate_rows}</div>
            <div className="text-xs font-medium text-[var(--text-secondary)] mt-1">Lignes dupliquées</div>
          </div>
        </button>

        <button onClick={() => setActivePage('class_imbalance')} className="dw-surface rounded-2xl p-5 text-left flex flex-col justify-between hover:border-[var(--accent-primary)] transition-colors">
          <div className="flex items-center justify-between mb-4">
            <span className="w-9 h-9 rounded-xl bg-[var(--accent-coral)]/12 text-[var(--accent-coral)] flex items-center justify-center"><Target className="w-4 h-4" /></span>
            <span className="font-mono text-[11px] text-[var(--status-warning)]">{datasetState.target.imbalance_severity}</span>
          </div>
          <div>
            <div className="font-mono text-2xl font-bold text-[var(--text-primary)]">{datasetState.target.imbalance_ratio}:1</div>
            <div className="text-xs font-medium text-[var(--text-secondary)] mt-1">Déséquilibre cible</div>
          </div>
        </button>

        <button onClick={() => setActivePage('missing_values')} className="dw-surface rounded-2xl p-5 text-left flex flex-col justify-between hover:border-[var(--accent-primary)] transition-colors">
          <div className="flex items-center justify-between mb-4">
            <span className="w-9 h-9 rounded-xl bg-[var(--status-warning)]/12 text-[var(--status-warning)] flex items-center justify-center"><AlertCircle className="w-4 h-4" /></span>
          </div>
          <div>
            <div className="font-mono text-2xl font-bold text-[var(--text-primary)]">{datasetState.missing_percentage}%</div>
            <div className="text-xs font-medium text-[var(--text-secondary)] mt-1">Valeurs manquantes</div>
          </div>
        </button>

        <button onClick={() => setActivePage('outliers_analysis')} className="dw-surface rounded-2xl p-5 text-left flex flex-col justify-between hover:border-[var(--accent-primary)] transition-colors">
          <div className="flex items-center justify-between mb-4">
            <span className="w-9 h-9 rounded-xl bg-[var(--status-error)]/12 text-[var(--status-error)] flex items-center justify-center"><Activity className="w-4 h-4" /></span>
          </div>
          <div>
            <div className="font-mono text-2xl font-bold text-[var(--text-primary)]">{stats.outlierTotal}</div>
            <div className="text-xs font-medium text-[var(--text-secondary)] mt-1">Outliers IQR</div>
          </div>
        </button>

        <button onClick={() => setActivePage(bestModel ? 'evaluation' : 'model_training')} className="dw-surface rounded-2xl p-5 text-left flex flex-col justify-between hover:border-[var(--accent-primary)] transition-colors">
          <div className="flex items-center justify-between mb-4">
            <span className="w-9 h-9 rounded-xl bg-[var(--accent-violet)]/12 text-[var(--accent-violet)] flex items-center justify-center"><Cpu className="w-4 h-4" /></span>
          </div>
          <div>
            <div className="font-mono text-2xl font-bold text-[var(--text-primary)]">
              {bestModel ? (bestModel.type === 'regression' ? `R² ${bestModel.r2?.toFixed(2)}` : `F2 ${(bestModel.f2_score * 100).toFixed(1)}%`) : 'Aucun'}
            </div>
            <div className="text-xs font-medium text-[var(--text-secondary)] mt-1">{bestModel ? 'Meilleur Modèle' : 'Pipeline ML'}</div>
          </div>
        </button>
      </section>

      {/* LIGNE 3 : Répartition des types de variables */}
      <section className="w-full">
        <ChartCard title="Répartition des types de variables" subtitle="Classification automatique des colonnes">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center h-72 mt-2">
            <div className="relative h-full w-full max-w-[280px] mx-auto">
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none pb-4">
                <span className="font-mono text-4xl font-bold text-[var(--text-primary)] tabular-nums">{datasetState.total_columns}</span>
                <span className="text-xs text-[var(--text-muted)]">variables</span>
              </div>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={stats.typeBreakdown} dataKey="count" nameKey="name" cx="50%" cy="50%" innerRadius={75} outerRadius={110} paddingAngle={4} cornerRadius={6} stroke="var(--bg-surface)" strokeWidth={2} {...animProps}>
                    {stats.typeBreakdown.map((entry, idx) => <Cell key={idx} fill={entry.color} />)}
                  </Pie>
                  <Tooltip content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const p = payload[0].payload;
                    const pct = Math.round((p.count / Math.max(1, datasetState.total_columns)) * 100);
                    return <div className="dw-surface rounded-xl px-3 py-2 text-xs shadow-lg border border-[var(--border-strong)]"><div className="font-semibold">{p.name}</div><div className="font-mono text-[var(--accent-primary)]">{p.count} col. ({pct}%)</div></div>;
                  }} />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="h-full w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.schemaChart} layout="vertical" margin={{ top: 2, right: 40, left: 10, bottom: 2 }}>
                  <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fill: 'var(--chart-axis)', fontSize: 11, fontFamily: 'JetBrains Mono' }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="type" width={110} tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: 'var(--bg-elevated)', opacity: 0.45 }} content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0].payload;
                    return <div className="dw-surface rounded-xl px-3 py-2 text-xs shadow-lg border border-[var(--border-strong)]"><div className="font-semibold">{row.type}</div><div className="font-mono text-[var(--accent-primary)]">{row.count} var ({row.pct}%)</div></div>;
                  }} />
                  <Bar dataKey="count" barSize={22} radius={[0, 6, 6, 0]} background={{ fill: 'var(--bg-elevated)', radius: 6 }} {...animProps}>
                    {stats.schemaChart.map((entry, idx) => <Cell key={idx} fill={entry.color} />)}
                    <LabelList dataKey="count" position="right" style={{ fill: 'var(--text-muted)', fontSize: 12, fontFamily: 'JetBrains Mono' }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </ChartCard>
      </section>

      {/* LIGNE 4 : Valeurs manquantes & Distribution cible */}
      {/* Astuce : items-stretch force les cartes à faire la même hauteur */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        
        {/* Carte des valeurs manquantes */}
        <ChartCard 
          title="Taux de valeurs manquantes" 
          subtitle="Toutes les colonnes du dataset — triées par taux décroissant"
          className="flex flex-col h-full"
        >
          {/* flex-1 permet au contenu de prendre tout l'espace disponible pour s'étirer */}
          <div className="flex-1 flex flex-col w-full mt-4 min-h-[350px]">
            
            {/* Le graphique prend tout l'espace (flex-1) */}
            <div className="flex-1 w-full relative">
              <div className="absolute inset-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart 
                    data={visibleMissingColumns} 
                    layout="vertical" 
                    margin={{ top: 5, right: 45, left: 10, bottom: 5 }}
                  >
                    <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" domain={[0, missingDomainMax]} unit="%" tick={{ fill: 'var(--chart-axis)', fontSize: 11, fontFamily: 'JetBrains Mono' }} axisLine={false} tickLine={false} />
                    {/* Augmentation de la largeur à 140px pour que les noms soient lisibles */}
                    <YAxis 
                      type="category" 
                      dataKey="name" 
                      width={140} 
                      tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} 
                      axisLine={false} 
                      tickLine={false} 
                      interval={0} 
                    />
                    <Tooltip 
                      cursor={{ fill: 'var(--bg-elevated)', opacity: 0.45 }} 
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const row = payload[0].payload;
                        return <div className="dw-surface rounded-xl px-3 py-2 text-xs shadow-lg border border-[var(--border-strong)]"><div className="font-semibold">{row.fullName}</div><div className="font-mono text-[var(--status-warning)]">{row.missingPct}% ({row.missingCount} manq.)</div></div>;
                      }} 
                    />
                    <Bar dataKey="missingPct" fill="var(--status-warning)" barSize={18} radius={[0, 6, 6, 0]} {...animProps}>
                       <LabelList dataKey="missingPct" position="right" formatter={(v: any) => `${v}%`} style={{ fill: 'var(--text-muted)', fontSize: 11, fontFamily: 'JetBrains Mono' }} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Le bouton et le compteur restent fixes en bas */}
            <div className="mt-4 pt-4 border-t border-[var(--border-subtle)] flex flex-col items-center">
              {visibleMissingCount < sortedMissingColumns.length && (
                <button
                  onClick={() => setVisibleMissingCount((prev) => prev + 10)}
                  className="px-4 py-1.5 flex items-center justify-center gap-2 rounded-lg text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--accent-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
                >
                  <span>Afficher les {Math.min(10, sortedMissingColumns.length - visibleMissingCount)} suivantes</span>
                  <span className="text-base">↓</span>
                </button>
              )}
              
              {visibleMissingCount >= sortedMissingColumns.length && sortedMissingColumns.length > 10 && (
                <button
                  onClick={() => setVisibleMissingCount(10)}
                  className="px-4 py-1.5 flex items-center justify-center gap-2 rounded-lg text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--accent-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
                >
                  <span>Réduire la liste</span>
                  <span className="text-base">↑</span>
                </button>
              )}

              <div className="text-center mt-2 text-[10px] text-[var(--text-muted)] font-mono">
                {visibleMissingColumns.length} / {sortedMissingColumns.length} colonnes affichées
              </div>
            </div>

          </div>
        </ChartCard>

        {/* Carte de la cible */}
        <ChartCard 
          title="Distribution de la variable cible" 
          subtitle={datasetState.target.column_name || 'Non supervisé'}
          className="flex flex-col h-full"
        >
          {stats.targetBalance.length > 0 && datasetState.target.task_type !== 'regression' ? (
            <div className="flex-1 w-full mt-4 min-h-[350px] relative">
              <div className="absolute inset-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.targetBalance} margin={{ top: 20, right: 12, left: -12, bottom: 8 }}>
                    <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: 'var(--chart-axis)', fontSize: 11, fontFamily: 'JetBrains Mono' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fill: 'var(--chart-axis)', fontSize: 11, fontFamily: 'JetBrains Mono' }} axisLine={false} tickLine={false} />
                    <Tooltip cursor={{ fill: 'var(--bg-elevated)', opacity: 0.45 }} content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const p = payload[0].payload;
                      return <div className="dw-surface rounded-xl px-3 py-2 text-xs shadow-lg border border-[var(--border-strong)]"><div className="font-semibold">Classe {p.name}</div><div className="font-mono text-[var(--accent-primary)]">{p.count} obs ({p.pct}%)</div></div>;
                    }} />
                    <Bar dataKey="count" barSize={60} radius={[6, 6, 0, 0]} {...animProps}>
                      {stats.targetBalance.map((entry, idx) => <Cell key={idx} fill={entry.color} />)}
                      <LabelList dataKey="pct" position="top" formatter={(v: any) => `${v}%`} style={{ fill: 'var(--text-secondary)', fontSize: 11, fontFamily: 'JetBrains Mono' }} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          ) : datasetState.target.task_type === 'regression' && targetFeature ? (
            <div className="flex-1 w-full mt-4 min-h-[350px]">
              <DistributionChart feature={targetFeature} height={350} />
            </div>
          ) : (
            <div className="flex-1 w-full mt-4 min-h-[350px] flex flex-col space-y-3">
              <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs">
                <span className="text-[var(--text-muted)] font-medium">Afficher la distribution de :</span>
                <select
                  value={unsupervisedSelectedCol || (datasetState.headers[0] || '')}
                  onChange={(e) => setUnsupervisedSelectedCol(e.target.value)}
                  className="bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-md px-2 py-1 font-mono text-xs font-semibold text-[var(--text-primary)] cursor-pointer outline-none"
                >
                  {datasetState.headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
              {(() => {
                const chosenCol = unsupervisedSelectedCol || datasetState.headers[0];
                const feat = chosenCol ? datasetState.features[chosenCol] : undefined;
                if (!feat) return null;
                return <DistributionChart feature={feat} height={290} />;
              })()}
            </div>
          )}
        </ChartCard>

      </section>

      {/* LIGNE 5 : Tableau ML */}
      <section className="w-full">
        <ChartCard 
          title="Expériences Machine Learning" 
          subtitle="Comparaison sur le jeu de TEST non vu" 
          className="w-full"
          rightSlot={
            <button onClick={() => setActivePage('model_training')} className="text-xs font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer">
              Configurer & entraîner →
            </button>
          }
        >
          {datasetState.models.length > 0 ? (
            <ModelComparisonTable
              models={datasetState.models}
              selectedModelId={datasetState.selected_model_id}
              onSelectModel={(id) => { selectModel(id); setActivePage('evaluation'); }}
            />
          ) : (
            <div className="py-12 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-[var(--bg-elevated)] flex items-center justify-center mx-auto text-[var(--text-muted)]">
                <Cpu className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">Aucun modèle entraîné</p>
                <p className="text-xs text-[var(--text-muted)] mt-1">Lancez votre premier benchmark pour voir les résultats ici.</p>
              </div>
              <button onClick={() => setActivePage('model_training')} className="px-4 py-2 rounded-lg text-xs font-semibold dw-accent-gradient text-white cursor-pointer shadow-sm hover:opacity-90">
                Lancer le benchmark ML
              </button>
            </div>
          )}
        </ChartCard>
      </section>

      {/* BOTTOM ACTION BUTTON: Navigate to EDA profiling station */}
      <div className="pt-6 border-t border-[var(--border-subtle)] flex items-center justify-between flex-wrap gap-4">
        <button
          type="button"
          onClick={() => setActivePage('import_dataset')}
          className="px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          ← Retour à l&apos;Importation
        </button>

        <button
          type="button"
          onClick={() => setActivePage('data_profiling')}
          className="inline-flex items-center gap-2.5 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-600/20 hover:shadow-blue-600/30 transition-all cursor-pointer"
        >
          <span>Accéder à l'analyse exploratoire (EDA)</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};