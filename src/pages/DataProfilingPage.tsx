/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  Search,
  ArrowRight,
  BarChart3
} from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { computeCorrelationMatrix, extractNumericOutliers, formatOperationLabel } from '../engine/analytics';
import { PageHeader } from '../components/ui/PageHeader';
import { EmptyState } from '../components/ui/EmptyState';
import { DistributionChart } from '../components/charts/DistributionChart';
import { BoxPlot } from '../components/charts/BoxPlot';
import { CorrelationHeatmap } from '../components/charts/CorrelationHeatmap';
import { ScatterPlotChart } from '../components/charts/ScatterPlotChart';
type ProfileTab =
  | 'overview'
  | 'statistics'
  | 'distribution'
  | 'missing'
  | 'outliers'
  | 'correlations'
  | 'scatter'
  | 'history';

export const DataProfilingPage: React.FC = () => {
  const {
    datasetState,
    selectedFeatureName,
    selectFeature,
    auditTrail,
    setActivePage
  } = useWorkspaceStore();

  const [featureSearch, setFeatureSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'numeric' | 'categorical' | 'issues'>('all');
  const [activeTab, setActiveTab] = useState<ProfileTab>('overview');

  const featuresList = useMemo(() => {
    if (!datasetState) return [];
    const q = featureSearch.trim().toLowerCase();
    return Object.values(datasetState.features).filter((f) => {
      const t = f.user_type || f.detected_type;
      if (filterMode === 'numeric' && !t.startsWith('numeric')) return false;
      if (filterMode === 'categorical' && !t.startsWith('categorical') && t !== 'binary') return false;
      if (filterMode === 'issues' && f.issues.length === 0) return false;
      if (q && !f.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [datasetState, featureSearch, filterMode]);

  const activeFeature =
    (selectedFeatureName && datasetState?.features[selectedFeatureName]) ||
    featuresList[0] ||
    null;

  const correlationMatrix = useMemo(() => {
    if (!datasetState) return { columns: [], matrix: [], pairs: [] };
    const numericCols = Object.values(datasetState.features)
      .filter((f) => (f.user_type || f.detected_type).startsWith('numeric') || f.detected_type === 'binary')
      .map((f) => f.name);
    return computeCorrelationMatrix(datasetState.raw_data, numericCols);
  }, [datasetState]);

  if (!datasetState || !activeFeature) {
    return (
      <EmptyState
        title="Aucun profil de variable disponible"
        description="Importez un dataset pour inspecter les distributions, quartiles, outliers IQR et corrélations."
        actionLabel="Importer un dataset"
        onAction={() => setActivePage('import_dataset')}
      />
    );
  }

  const featureHistory = auditTrail.filter((a) => a.feature_name === activeFeature.name);
  const isTarget = datasetState.target.column_name === activeFeature.name;

  const tabs: { id: ProfileTab; label: string }[] = [
    { id: 'overview', label: 'Vue générale' },
    { id: 'statistics', label: 'Statistiques' },
    { id: 'distribution', label: 'Distribution' },
    { id: 'missing', label: 'Manquants' },
    { id: 'outliers', label: 'Outliers' },
    { id: 'correlations', label: 'Corrélations' },
    { id: 'scatter', label: 'Nuage de points' },
    { id: 'history', label: 'Historique' }
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <PageHeader
        meta={`${datasetState.name} · ${datasetState.total_columns} variables analysées`}
        title="Analyse Exploratoire des Données (EDA)"
        subtitle="Explorez les distributions, relations multivariées, valeurs aberrantes et profilage individuel de chaque variable."
      />

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* LEFT: Feature selector for exploration */}
          <section className="xl:col-span-3 dw-surface rounded-xl p-4 space-y-3 border border-[var(--border-subtle)]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="search"
                value={featureSearch}
                onChange={(e) => setFeatureSearch(e.target.value)}
                placeholder="Filtrer les colonnes..."
                aria-label="Filtrer les colonnes"
                className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg pl-8 pr-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[var(--bg-elevated)] text-[11px]">
              {[
                { id: 'all', label: 'Toutes' },
                { id: 'numeric', label: 'Numériques' },
                { id: 'categorical', label: 'Catégorielles' },
                { id: 'issues', label: 'Anomalies' }
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilterMode(f.id as any)}
                  className={`py-1 px-2 rounded-md font-semibold transition-colors cursor-pointer ${
                    filterMode === f.id
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="space-y-1 max-h-[500px] overflow-y-auto pr-1">
              {featuresList.map((f) => {
                const isSelected = f.name === activeFeature.name;
                const isTargetCol = f.name === datasetState.target.column_name;
                return (
                  <button
                    key={f.name}
                    type="button"
                    onClick={() => selectFeature(f.name, false)}
                    className={`w-full text-left p-2.5 rounded-lg text-xs transition-all flex items-center justify-between cursor-pointer ${
                      isSelected
                        ? 'bg-blue-600 text-white font-semibold shadow-xs'
                        : 'hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 truncate">
                        <span className="truncate">{f.name}</span>
                        {isTargetCol && (
                          <span className={`px-1 py-0.2 rounded text-[9px] font-mono font-bold ${isSelected ? 'bg-white/20 text-white' : 'bg-blue-500/15 text-blue-600'}`}>
                            Cible
                          </span>
                        )}
                      </div>
                      <div className={`text-[10px] font-mono mt-0.5 truncate ${isSelected ? 'text-blue-100' : 'text-[var(--text-muted)]'}`}>
                        {f.user_type || f.detected_type}
                      </div>
                    </div>
                    {f.issues.length > 0 && (
                      <span className={`w-2 h-2 rounded-full shrink-0 ml-2 ${isSelected ? 'bg-amber-300' : 'bg-amber-500'}`} />
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* MAIN EXPLORATION VIEW */}
          <section className="xl:col-span-9 dw-surface rounded-xl p-5 space-y-5 border border-[var(--border-subtle)]">
            {/* Header of the active feature */}
            <div className="flex items-center justify-between flex-wrap gap-3 pb-3 border-b border-[var(--border-subtle)]">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold font-mono text-[var(--text-primary)]">
                    {activeFeature.name}
                  </h2>
                  <span className="px-2 py-0.5 rounded-md bg-[var(--bg-elevated)] text-[var(--text-secondary)] text-xs font-mono font-semibold border border-[var(--border-subtle)]">
                    {activeFeature.user_type || activeFeature.detected_type}
                  </span>
                  {isTarget && (
                    <span className="px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-600 text-xs font-mono font-bold border border-blue-500/20">
                      Variable Cible
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  {activeFeature.common_stats.count} observations non nulles • {activeFeature.common_stats.unique_count} valeurs uniques • {activeFeature.common_stats.missing_count} manquantes ({activeFeature.common_stats.missing_percentage}%)
                </p>
              </div>
            </div>

            {/* Tabs Bar (8 Views) */}
            <div className="flex items-center gap-1 overflow-x-auto pb-1 border-b border-[var(--border-subtle)]">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    activeTab === tab.id
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* TAB CONTENT */}
            <div className="pt-2">
              {activeTab === 'overview' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                      <span className="text-[10px] text-[var(--text-muted)] uppercase font-mono block">Complétude</span>
                      <span className="text-base font-bold font-mono text-emerald-600 dark:text-emerald-400 block mt-1">
                        {(100 - activeFeature.common_stats.missing_percentage).toFixed(1)}%
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                      <span className="text-[10px] text-[var(--text-muted)] uppercase font-mono block">Valeurs distinctes</span>
                      <span className="text-base font-bold font-mono text-[var(--text-primary)] block mt-1">
                        {activeFeature.common_stats.unique_count}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                      <span className="text-[10px] text-[var(--text-muted)] uppercase font-mono block">Manquants</span>
                      <span className="text-base font-bold font-mono text-amber-500 block mt-1">
                        {activeFeature.common_stats.missing_count}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                      <span className="text-[10px] text-[var(--text-muted)] uppercase font-mono block">Anomalies détectées</span>
                      <span className="text-base font-bold font-mono text-rose-500 block mt-1">
                        {activeFeature.issues.length}
                      </span>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-[var(--bg-elevated)]/50 border border-[var(--border-subtle)] space-y-3">
                    <h4 className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-blue-600" />
                      {activeFeature.categorical_stats ? 'Répartition des modalités' : 'Profil statistique rapide'}
                    </h4>
                    {activeFeature.categorical_stats ? (
                      <div className="space-y-2">
                        <div className="text-[11px] text-[var(--text-muted)] font-mono">
                          Top {activeFeature.categorical_stats.top_categories.length} modalités · Entropie {activeFeature.categorical_stats.entropy} · Cardinalité : {activeFeature.categorical_stats.cardinality}
                        </div>
                        <div className="space-y-1.5">
                          {activeFeature.categorical_stats.top_categories.map((cat) => (
                            <div key={cat.label} className="flex items-center gap-2 text-xs">
                              <span className="w-28 truncate font-mono font-semibold text-[var(--text-primary)]" title={cat.label}>{cat.label}</span>
                              <div className="flex-1 h-5 bg-[var(--bg-elevated)] rounded-md overflow-hidden relative">
                                <div
                                  className="h-full rounded-md transition-all"
                                  style={{
                                    width: `${Math.max(2, cat.percentage)}%`,
                                    backgroundColor: '#93c5fd'
                                  }}
                                />
                              </div>
                              <span className="w-14 text-right font-mono text-[var(--text-muted)]">{cat.percentage}%</span>
                            </div>
                          ))}
                        </div>
                        {activeFeature.sample_values && activeFeature.sample_values.length > 0 && (
                          <div className="pt-2 border-t border-[var(--border-subtle)]">
                            <span className="text-[10px] text-[var(--text-muted)] block mb-1">Échantillon de valeurs observées</span>
                            <span className="text-[11px] font-mono text-[var(--text-secondary)]">
                              {activeFeature.sample_values.slice(0, 6).map(String).join(' · ')}
                            </span>
                          </div>
                        )}
                      </div>
                    ) : activeFeature.numeric_stats ? (
                      <div className="space-y-3">
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-xs font-mono tabular-nums">
                          <div className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            <span className="text-[9px] text-[var(--text-muted)] font-sans block uppercase">Min</span>
                            <span className="font-bold">{activeFeature.numeric_stats.min}</span>
                          </div>
                          <div className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            <span className="text-[9px] text-[var(--text-muted)] font-sans block uppercase">Q1</span>
                            <span className="font-bold">{activeFeature.numeric_stats.q1}</span>
                          </div>
                          <div className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            <span className="text-[9px] text-[var(--text-muted)] font-sans block uppercase">Médiane</span>
                            <span className="font-bold text-blue-600">{activeFeature.numeric_stats.median}</span>
                          </div>
                          <div className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            <span className="text-[9px] text-[var(--text-muted)] font-sans block uppercase">Moyenne</span>
                            <span className="font-bold">{activeFeature.numeric_stats.mean}</span>
                          </div>
                          <div className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            <span className="text-[9px] text-[var(--text-muted)] font-sans block uppercase">Q3</span>
                            <span className="font-bold">{activeFeature.numeric_stats.q3}</span>
                          </div>
                          <div className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            <span className="text-[9px] text-[var(--text-muted)] font-sans block uppercase">Max</span>
                            <span className="font-bold">{activeFeature.numeric_stats.max}</span>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono tabular-nums">
                          <div className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            <span className="text-[9px] text-[var(--text-muted)] font-sans block uppercase">Écart-type</span>
                            <span className="font-bold">{activeFeature.numeric_stats.std}</span>
                          </div>
                          <div className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            <span className="text-[9px] text-[var(--text-muted)] font-sans block uppercase">Skewness</span>
                            <span className={`font-bold ${Math.abs(activeFeature.numeric_stats.skewness) > 1 ? 'text-amber-500' : 'text-emerald-600'}`}>{activeFeature.numeric_stats.skewness}</span>
                          </div>
                          <div className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            <span className="text-[9px] text-[var(--text-muted)] font-sans block uppercase">Kurtosis</span>
                            <span className="font-bold">{activeFeature.numeric_stats.kurtosis}</span>
                          </div>
                          <div className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            <span className="text-[9px] text-[var(--text-muted)] font-sans block uppercase">Outliers IQR</span>
                            <span className={`font-bold ${activeFeature.numeric_stats.outlier_percentage > 5 ? 'text-rose-500' : ''}`}>{activeFeature.numeric_stats.outlier_percentage}%</span>
                          </div>
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] font-mono pt-1 border-t border-[var(--border-subtle)]">
                          IQR : {activeFeature.numeric_stats.iqr} · CV : {activeFeature.numeric_stats.cv} · Zéros : {activeFeature.numeric_stats.zeros_count} · Négatifs : {activeFeature.numeric_stats.negative_count}
                        </div>
                      </div>
                    ) : (
                      <DistributionChart feature={activeFeature} height={260} />
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'statistics' && (
                <div className="space-y-4 text-xs">
                  {activeFeature.numeric_stats ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums">
                      <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                        <span className="text-[11px] font-sans text-[var(--text-muted)] block">Moyenne</span>
                        <span className="text-base font-bold">{activeFeature.numeric_stats.mean.toFixed(3)}</span>
                      </div>
                      <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                        <span className="text-[11px] font-sans text-[var(--text-muted)] block">Écart-type</span>
                        <span className="text-base font-bold">{activeFeature.numeric_stats.std.toFixed(3)}</span>
                      </div>
                      <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                        <span className="text-[11px] font-sans text-[var(--text-muted)] block">Médiane</span>
                        <span className="text-base font-bold">{activeFeature.numeric_stats.median.toFixed(3)}</span>
                      </div>
                      <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                        <span className="text-[11px] font-sans text-[var(--text-muted)] block">IQR</span>
                        <span className="text-base font-bold">{activeFeature.numeric_stats.iqr.toFixed(3)}</span>
                      </div>
                      <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                        <span className="text-[11px] font-sans text-[var(--text-muted)] block">Min</span>
                        <span className="text-base font-bold">{activeFeature.numeric_stats.min}</span>
                      </div>
                      <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                        <span className="text-[11px] font-sans text-[var(--text-muted)] block">Q1 (25%)</span>
                        <span className="text-base font-bold">{activeFeature.numeric_stats.q1.toFixed(3)}</span>
                      </div>
                      <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                        <span className="text-[11px] font-sans text-[var(--text-muted)] block">Q3 (75%)</span>
                        <span className="text-base font-bold">{activeFeature.numeric_stats.q3.toFixed(3)}</span>
                      </div>
                      <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                        <span className="text-[11px] font-sans text-[var(--text-muted)] block">Max</span>
                        <span className="text-base font-bold">{activeFeature.numeric_stats.max}</span>
                      </div>
                    </div>
                  ) : activeFeature.categorical_stats ? (
                    <div className="space-y-3">
                      <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                        <span className="text-[11px] text-[var(--text-muted)] block">Mode le plus fréquent</span>
                        <span className="text-sm font-bold font-mono text-[var(--text-primary)]">
                          {activeFeature.categorical_stats.mode} ({activeFeature.categorical_stats.dominant_percentage}%)
                        </span>
                      </div>
                      <div className="border border-[var(--border-subtle)] rounded-xl overflow-hidden">
                        <table className="w-full font-mono text-xs">
                          <thead className="bg-[var(--bg-elevated)]">
                            <tr>
                              <th className="py-2 px-3 text-left">Modalité</th>
                              <th className="py-2 px-3 text-right">Fréquence</th>
                              <th className="py-2 px-3 text-right">Proportion</th>
                            </tr>
                          </thead>
                          <tbody>
                            {activeFeature.categorical_stats.top_categories.map((c) => (
                              <tr key={c.label} className="border-t border-[var(--border-subtle)]">
                                <td className="py-1.5 px-3">{c.label}</td>
                                <td className="py-1.5 px-3 text-right">{c.count}</td>
                                <td className="py-1.5 px-3 text-right">{c.percentage}%</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : (
                    <div className="py-6 text-center text-[var(--text-muted)]">
                      Statistiques détaillées non disponibles pour ce type.
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'distribution' && <DistributionChart feature={activeFeature} height={280} />}

              {activeTab === 'missing' && (
                <div className="space-y-4 text-xs">
                  <div className="grid grid-cols-3 gap-3 font-mono tabular-nums">
                    <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                      <span className="text-[11px] font-sans text-[var(--text-muted)] block">Présentes</span>
                      <span className="text-base font-bold text-emerald-600">{activeFeature.common_stats.count}</span>
                    </div>
                    <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                      <span className="text-[11px] font-sans text-[var(--text-muted)] block">Manquantes</span>
                      <span className="text-base font-bold text-amber-500">{activeFeature.common_stats.missing_count}</span>
                    </div>
                    <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                      <span className="text-[11px] font-sans text-[var(--text-muted)] block">Taux</span>
                      <span className="text-base font-bold">{activeFeature.common_stats.missing_percentage}%</span>
                    </div>
                  </div>
                  <div className="h-3 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                    <div
                      className="h-full bg-emerald-500"
                      style={{ width: `${100 - activeFeature.common_stats.missing_percentage}%` }}
                    />
                  </div>
                </div>
              )}

              {activeTab === 'outliers' && (
                <div>
                  {activeFeature.numeric_stats ? (
                    <BoxPlot
                      stats={activeFeature.numeric_stats}
                      featureName={activeFeature.name}
                      outlierValues={extractNumericOutliers(
                        datasetState.raw_data,
                        activeFeature.name,
                        activeFeature.numeric_stats.q1,
                        activeFeature.numeric_stats.q3
                      )}
                    />
                  ) : (
                    <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                      La détection d&apos;outliers s&apos;applique uniquement aux variables numériques.
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'correlations' && (
                <CorrelationHeatmap
                  correlation={correlationMatrix}
                  highlightFeature={activeFeature.name}
                />
              )}

              {activeTab === 'scatter' && (
                <ScatterPlotChart
                  rows={datasetState.raw_data}
                  features={Object.values(datasetState.features)}
                  targetColumn={datasetState.target.column_name}
                  initialX={
                    (activeFeature.user_type || activeFeature.detected_type).startsWith('numeric')
                      ? activeFeature.name
                      : undefined
                  }
                />
              )}

              {activeTab === 'history' && (
                <div className="space-y-2 text-xs">
                  {featureHistory.length === 0 ? (
                    <div className="py-8 text-center text-[var(--text-muted)]">
                      Aucune transformation appliquée sur cette variable pour l&apos;instant.
                    </div>
                  ) : (
                    featureHistory.map((rec, i) => (
                      <div key={i} className="p-3 rounded-lg bg-[var(--bg-elevated)] space-y-1 font-mono border border-[var(--border-subtle)]">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[var(--text-primary)]">{rec.applied_action}</span>
                          <span className="text-emerald-500">{rec.status}</span>
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          Paramètres : {JSON.stringify(rec.train_learned_parameters)}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </section>
        </div>


      {/* BOTTOM ACTION BUTTON: Navigate to Recommendations */}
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
          onClick={() => setActivePage('recommendations')}
          className="inline-flex items-center gap-2.5 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-600/20 hover:shadow-blue-600/30 transition-all cursor-pointer"
        >
          <span>Accéder aux recommandations de prétraitement</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
