/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { Search, CheckCircle2, AlertTriangle, Check, SlidersHorizontal } from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { computeCorrelationMatrix, extractNumericOutliers, formatOperationLabel } from '../engine/analytics';
import { PageHeader } from '../components/ui/PageHeader';
import { EmptyState } from '../components/ui/EmptyState';
import { DistributionChart } from '../components/charts/DistributionChart';
import { BoxPlot } from '../components/charts/BoxPlot';
import { CorrelationHeatmap } from '../components/charts/CorrelationHeatmap';
import { ScatterPlotChart } from '../components/charts/ScatterPlotChart';
import { TransformationDrawer } from '../components/workspace/TransformationDrawer';
import { FeatureProfile } from '../types/data';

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
    updateFeatureDecision,
    auditTrail,
    setActivePage
  } = useWorkspaceStore();

  const [featureSearch, setFeatureSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'numeric' | 'categorical' | 'issues'>('all');
  const [activeTab, setActiveTab] = useState<ProfileTab>('overview');
  const [drawerFeature, setDrawerFeature] = useState<FeatureProfile | null>(null);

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
    <div className="space-y-5">
      <PageHeader
        meta={`${datasetState.name} · ${datasetState.total_columns} variables analysées`}
        title="Station de Profilage Statistique"
        subtitle="Sélectionnez une variable à gauche pour inspecter sa distribution, ses quartiles, ses valeurs aberrantes et le diagnostic automatique."
        primaryAction={{
          label: 'Studio Prétraitement',
          onClick: () => setActivePage('missing_values')
        }}
      />

      {/* 3-Pane Workstation */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT PANE: Feature List */}
        <section className="xl:col-span-3 dw-surface rounded-xl p-4 space-y-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="search"
              value={featureSearch}
              onChange={(e) => setFeatureSearch(e.target.value)}
              placeholder="Filtrer les colonnes..."
              aria-label="Filtrer les colonnes"
              className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg pl-8 pr-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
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
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="space-y-1 max-h-[540px] overflow-y-auto pr-1">
            {featuresList.map((f) => {
              const selected = f.name === activeFeature.name;
              const t = f.user_type || f.detected_type;
              return (
                <button
                  key={f.name}
                  type="button"
                  onClick={() => selectFeature(f.name)}
                  className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[var(--bg-elevated)] border-[var(--accent-primary)]'
                      : 'border-transparent hover:bg-[var(--bg-elevated)]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                      {f.name}
                    </span>
                    {f.issues.length > 0 && (
                      <span className="text-[10px] font-mono text-[var(--status-warning)] shrink-0">
                        {f.issues.length} alerte{f.issues.length > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] mt-0.5 font-mono">
                    <span className="truncate">{t}</span>
                    <span>{f.common_stats.missing_percentage}% NaN</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* CENTER PANE: Selected Feature Deep Profile */}
        <section className="xl:col-span-6 dw-surface rounded-xl p-5 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
            <div className="min-w-0">
              <div className="text-xs text-[var(--text-muted)] font-mono">
                {activeFeature.user_type || activeFeature.detected_type}
                {isTarget ? ' · Variable Cible' : ''}
              </div>
              <h2 className="text-xl font-bold text-[var(--text-primary)] truncate mt-0.5">
                {activeFeature.name}
              </h2>
            </div>
            <div className="text-xs font-mono text-[var(--text-secondary)] tabular-nums text-right">
              <div>{activeFeature.common_stats.count} valides</div>
              <div>{activeFeature.common_stats.unique_count} uniques ({activeFeature.common_stats.unique_percentage}%)</div>
            </div>
          </div>

          {/* Sub-Tabs */}
          <div role="tablist" className="flex flex-wrap gap-1.5 p-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
            {tabs.map((t) => (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={activeTab === t.id}
                onClick={() => setActiveTab(t.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === t.id
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          {activeTab === 'overview' && (
            <div className="space-y-4">
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {activeFeature.detection_rule}
              </p>

              <DistributionChart feature={activeFeature} height={220} />

              <div className="pt-3 border-t border-[var(--border-subtle)] space-y-1.5">
                <div className="text-xs font-semibold text-[var(--text-secondary)]">
                  Échantillon de valeurs observées
                </div>
                <div className="font-mono text-xs text-[var(--text-primary)] bg-[var(--bg-elevated)] p-3 rounded-lg overflow-x-auto">
                  {activeFeature.sample_values.length > 0
                    ? activeFeature.sample_values.map((v) => String(v)).join('  ·  ')
                    : 'Aucune valeur non nulle'}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'statistics' && (
            <div className="space-y-4 text-xs">
              {activeFeature.numeric_stats ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 tabular-nums font-mono">
                  {[
                    ['Moyenne', activeFeature.numeric_stats.mean],
                    ['Médiane (Q2)', activeFeature.numeric_stats.median],
                    ['Écart-type (Std)', activeFeature.numeric_stats.std],
                    ['Minimum', activeFeature.numeric_stats.min],
                    ['Maximum', activeFeature.numeric_stats.max],
                    ['Étendue (Range)', activeFeature.numeric_stats.range],
                    ['Q1 (25%)', activeFeature.numeric_stats.q1],
                    ['Q3 (75%)', activeFeature.numeric_stats.q3],
                    ['IQR (Q3 - Q1)', activeFeature.numeric_stats.iqr],
                    ['Skewness', activeFeature.numeric_stats.skewness],
                    ['Kurtosis', activeFeature.numeric_stats.kurtosis],
                    ['Coeff. Variation', `${activeFeature.numeric_stats.cv}%`]
                  ].map(([k, v]) => (
                    <div key={String(k)} className="p-3 rounded-lg bg-[var(--bg-elevated)]">
                      <span className="text-[11px] font-sans text-[var(--text-muted)] block">{k}</span>
                      <span className="text-sm font-bold text-[var(--text-primary)]">{v}</span>
                    </div>
                  ))}
                </div>
              ) : activeFeature.categorical_stats ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums font-mono">
                    <div className="p-3 rounded-lg bg-[var(--bg-elevated)]">
                      <span className="text-[11px] font-sans text-[var(--text-muted)] block">Cardinalité</span>
                      <span className="text-sm font-bold">{activeFeature.categorical_stats.cardinality}</span>
                    </div>
                    <div className="p-3 rounded-lg bg-[var(--bg-elevated)]">
                      <span className="text-[11px] font-sans text-[var(--text-muted)] block">Mode</span>
                      <span className="text-sm font-bold truncate block">{activeFeature.categorical_stats.mode}</span>
                    </div>
                    <div className="p-3 rounded-lg bg-[var(--bg-elevated)]">
                      <span className="text-[11px] font-sans text-[var(--text-muted)] block">Entropie</span>
                      <span className="text-sm font-bold">{activeFeature.categorical_stats.entropy}</span>
                    </div>
                    <div className="p-3 rounded-lg bg-[var(--bg-elevated)]">
                      <span className="text-[11px] font-sans text-[var(--text-muted)] block">Modalités rares</span>
                      <span className="text-sm font-bold">{activeFeature.categorical_stats.rare_categories.length}</span>
                    </div>
                  </div>

                  <table className="w-full text-xs tabular-nums border border-[var(--border-subtle)] rounded-lg overflow-hidden">
                    <thead>
                      <tr className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                        <th className="py-2 px-3 text-left">Modalité</th>
                        <th className="py-2 px-3 text-right">Effectif</th>
                        <th className="py-2 px-3 text-right">Part (%)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeFeature.categorical_stats.top_categories.map((cat) => (
                        <tr key={cat.label} className="border-b border-[var(--border-subtle)] last:border-b-0">
                          <td className="py-2 px-3 font-medium text-[var(--text-primary)]">{cat.label}</td>
                          <td className="py-2 px-3 text-right font-mono">{cat.count}</td>
                          <td className="py-2 px-3 text-right font-mono">{cat.percentage}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : activeFeature.datetime_stats ? (
                <div className="grid grid-cols-2 gap-3 font-mono tabular-nums">
                  <div className="p-3 rounded-lg bg-[var(--bg-elevated)]">
                    <span className="text-[11px] font-sans text-[var(--text-muted)] block">Date min</span>
                    <span>{activeFeature.datetime_stats.min_date}</span>
                  </div>
                  <div className="p-3 rounded-lg bg-[var(--bg-elevated)]">
                    <span className="text-[11px] font-sans text-[var(--text-muted)] block">Date max</span>
                    <span>{activeFeature.datetime_stats.max_date}</span>
                  </div>
                  <div className="p-3 rounded-lg bg-[var(--bg-elevated)]">
                    <span className="text-[11px] font-sans text-[var(--text-muted)] block">Étendue (jours)</span>
                    <span>{activeFeature.datetime_stats.span_days}</span>
                  </div>
                  <div className="p-3 rounded-lg bg-[var(--bg-elevated)]">
                    <span className="text-[11px] font-sans text-[var(--text-muted)] block">Fréquence estimée</span>
                    <span>{activeFeature.datetime_stats.detected_frequency}</span>
                  </div>
                </div>
              ) : (
                <div className="py-6 text-center text-[var(--text-muted)]">
                  Statistiques avancées non applicables pour ce type de colonne.
                </div>
              )}
            </div>
          )}

          {activeTab === 'distribution' && <DistributionChart feature={activeFeature} height={280} />}

          {activeTab === 'missing' && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-3 font-mono tabular-nums">
                <div className="p-3 rounded-lg bg-[var(--bg-elevated)]">
                  <span className="text-[11px] font-sans text-[var(--text-muted)] block">Présentes</span>
                  <span className="text-base font-bold text-[var(--status-success)]">
                    {activeFeature.common_stats.count}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-[var(--bg-elevated)]">
                  <span className="text-[11px] font-sans text-[var(--text-muted)] block">Manquantes</span>
                  <span className="text-base font-bold text-[var(--status-warning)]">
                    {activeFeature.common_stats.missing_count}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-[var(--bg-elevated)]">
                  <span className="text-[11px] font-sans text-[var(--text-muted)] block">Taux (%)</span>
                  <span className="text-base font-bold">{activeFeature.common_stats.missing_percentage}%</span>
                </div>
              </div>
              <div className="h-3 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                <div
                  className="h-full bg-[var(--status-success)]"
                  style={{ width: `${100 - activeFeature.common_stats.missing_percentage}%` }}
                />
              </div>
              <p className="text-[var(--text-secondary)]">
                Recommandation : {formatOperationLabel(activeFeature.recommendation.operation)} —{' '}
                {activeFeature.recommendation.reason}
              </p>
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
                  La détection d&apos;outliers IQR et Z-score s&apos;applique uniquement aux variables numériques.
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
                  Aucune transformation exécutée sur cette variable pour le moment.
                </div>
              ) : (
                featureHistory.map((rec, i) => (
                  <div key={i} className="p-3 rounded-lg bg-[var(--bg-elevated)] space-y-1 font-mono">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[var(--text-primary)]">{rec.applied_action}</span>
                      <span className="text-[var(--status-success)]">{rec.status}</span>
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      Paramètres TRAIN : {JSON.stringify(rec.train_learned_parameters)}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </section>

        {/* RIGHT PANE: Diagnosis & Action */}
        <section className="xl:col-span-3 dw-surface rounded-xl p-5 space-y-4 text-xs">
          <div>
            <div className="text-[11px] font-mono text-[var(--accent-cyan)]">
              {activeFeature.recommendation.rule_id}
            </div>
            <h3 className="text-sm font-bold text-[var(--text-primary)] mt-1">
              Diagnostic automatique
            </h3>
          </div>

          <div className="space-y-1.5">
            {activeFeature.issues.length === 0 ? (
              <div className="flex items-center gap-2 text-[var(--status-success)] font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Variable saine</span>
              </div>
            ) : (
              activeFeature.issues.map((iss) => (
                <div key={iss} className="flex items-center gap-2 text-[var(--status-warning)]">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span className="font-mono">{iss}</span>
                </div>
              ))
            )}
          </div>

          <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
            <div className="font-semibold text-[var(--text-secondary)]">Action recommandée</div>
            <div className="p-3 rounded-lg bg-[var(--bg-elevated)] space-y-1.5">
              <div className="font-bold text-[var(--text-primary)]">
                {formatOperationLabel(activeFeature.recommendation.operation)}
              </div>
              <p className="text-[var(--text-secondary)] leading-relaxed">
                {activeFeature.recommendation.detailed_justification}
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
            <div className="text-[11px] text-[var(--text-muted)]">
              Décision actuelle :{' '}
              <span className="font-semibold text-[var(--text-primary)]">
                {formatOperationLabel(activeFeature.user_decision.operation)}
              </span>
            </div>

            {!isTarget && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    updateFeatureDecision(
                      activeFeature.name,
                      activeFeature.recommendation.operation,
                      'accepted'
                    )
                  }
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg dw-accent-gradient text-white font-semibold cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Accepter</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerFeature(activeFeature)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] font-semibold cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Modifier</span>
                </button>
              </div>
            )}
          </div>
        </section>
      </div>

      <TransformationDrawer
        feature={drawerFeature}
        rawRows={datasetState.raw_data}
        onClose={() => setDrawerFeature(null)}
        onApplyDecision={(name, op, secondaryOp, constantVal) =>
          updateFeatureDecision(name, op, 'modified', {
            secondaryOperation: secondaryOp,
            parameters: constantVal ? { fill_value: constantVal } : undefined
          })
        }
      />
    </div>
  );
};
