/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  ArrowRight
} from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  LabelList
} from 'recharts';
import {
  computeCorrelationMatrix,
  computeMissingnessOverview,
  extractNumericOutliers
} from '../engine/analytics';
import { PageHeader } from '../components/ui/PageHeader';
import { StatCard } from '../components/ui/StatCard';
import { ChartCard } from '../components/ui/ChartCard';
import { EmptyState } from '../components/ui/EmptyState';
import { WorkflowGuideBanner } from '../components/ui/WorkflowGuideBanner';
import { DistributionChart } from '../components/charts/DistributionChart';
import { CorrelationHeatmap } from '../components/charts/CorrelationHeatmap';
import { BoxPlot } from '../components/charts/BoxPlot';
import { ScatterPlotChart } from '../components/charts/ScatterPlotChart';
import { getChartAnimationProps } from '../components/charts/chartTheme';

type AnalysisTab =
  | 'general'
  | 'types'
  | 'missing'
  | 'duplicates'
  | 'outliers'
  | 'distributions'
  | 'correlations'
  | 'imbalance'
  | 'leakage';

export const DataQualityPage: React.FC = () => {
  const { datasetState, setActivePage, selectFeature } = useWorkspaceStore();
  const [activeTab, setActiveTab] = useState<AnalysisTab>('general');
  const [selectedDistCol, setSelectedDistCol] = useState<string>('');

  const matrix = useMemo(() => {
    if (!datasetState) return [];
    return computeMissingnessOverview(datasetState.raw_data, datasetState.headers, 18);
  }, [datasetState]);

  const correlationMatrix = useMemo(() => {
    if (!datasetState) return { columns: [], matrix: [], pairs: [] };
    const numericCols = Object.values(datasetState.features)
      .filter((f) => (f.user_type || f.detected_type).startsWith('numeric') || f.detected_type === 'binary')
      .map((f) => f.name);
    return computeCorrelationMatrix(datasetState.raw_data, numericCols);
  }, [datasetState]);

  if (!datasetState) {
    return (
      <EmptyState
        title="Analyse du dataset indisponible"
        description="Importez un dataset pour diagnostiquer les types, valeurs manquantes, doublons, outliers et risques de fuite de données."
        actionLabel="Importer un dataset"
        onAction={() => setActivePage('import_dataset')}
      />
    );
  }

  const feats = Object.values(datasetState.features);
  const constantOrEmpty = feats.filter(
    (f) => f.detected_type === 'constant' || f.detected_type === 'empty'
  );
  const idCols = feats.filter((f) => f.detected_type === 'identifier');
  const missingCols = feats.filter((f) => f.common_stats.missing_count > 0);
  const outlierCols = feats.filter((f) => (f.numeric_stats?.outliers_iqr_count || 0) > 0);
  const totalOutliers = outlierCols.reduce((acc, f) => acc + (f.numeric_stats?.outliers_iqr_count || 0), 0);

  const distFeature =
    (selectedDistCol && datasetState.features[selectedDistCol]) ||
    feats.find((f) => (f.user_type || f.detected_type).startsWith('numeric')) ||
    feats[0];

  const tabs: { id: AnalysisTab; label: string }[] = [
    { id: 'general', label: 'Vue générale' },
    { id: 'types', label: 'Types de variables' },
    { id: 'missing', label: 'Valeurs manquantes' },
    { id: 'duplicates', label: 'Doublons' },
    { id: 'outliers', label: 'Outliers' },
    { id: 'distributions', label: 'Distributions' },
    { id: 'correlations', label: 'Corrélations' },
    { id: 'imbalance', label: 'Déséquilibre de classes' },
    { id: 'leakage', label: 'Data Leakage' }
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        meta={`Étape 2 · ${datasetState.name}`}
        title="Analyse & Qualité du Dataset"
        subtitle="Explorez votre jeu de données thème par thème grâce à des explications simples, sans surcharge d’informations."
        primaryAction={{
          label: 'Voir les Recommandations',
          icon: <ArrowRight className="w-3.5 h-3.5" />,
          onClick: () => setActivePage('recommendations')
        }}
      />

      <WorkflowGuideBanner
        stepLabel="Où suis-je ? Étape 2 / 5 · Diagnostic du dataset"
        whatToDo="Parcourez les onglets ci-dessous pour comprendre les problèmes détectés (valeurs manquantes, outliers, déséquilibre), puis passez aux recommandations."
        nextLabel="Recommandations automatiques"
        nextPage="recommendations"
      />

      {/* Tab Bar */}
      <div
        role="tablist"
        aria-label="Sections d'analyse du dataset"
        className="flex flex-wrap gap-1.5 p-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
      >
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={activeTab === t.id}
            onClick={() => setActiveTab(t.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === t.id
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. Vue générale */}
      {activeTab === 'general' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="Score de santé global"
              value={`${datasetState.quality_score}/100`}
              detail="Plus le score est proche de 100, plus les données sont saines."
              status={datasetState.quality_score >= 85 ? 'success' : 'warning'}
              icon={<ShieldCheck className="w-4 h-4" />}
            />
            <StatCard
              label="Valeurs manquantes"
              value={`${datasetState.missing_percentage}%`}
              detail="Cellules vides à remplacer ou supprimer avant l'entraînement."
              status={datasetState.missing_percentage > 0 ? 'warning' : 'success'}
            />
            <StatCard
              label="Lignes dupliquées"
              value={datasetState.duplicate_rows}
              detail="Lignes identiques susceptibles de biaiser le modèle."
              status={datasetState.duplicate_rows > 0 ? 'warning' : 'success'}
            />
            <StatCard
              label="Valeurs extrêmes (Outliers)"
              value={totalOutliers}
              detail={`Réparties sur ${outlierCols.length} colonne(s) numérique(s).`}
              status={totalOutliers > 0 ? 'warning' : 'success'}
            />
          </div>

          <ChartCard
            title="Synthèse compréhensible par variable"
            subtitle="Cliquez sur « Inspecter » pour ouvrir le détail graphique d’une colonne"
          >
            <div className="divide-y divide-[var(--border-subtle)] text-xs">
              {feats.map((f) => (
                <div key={f.name} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {f.issues.length === 0 ? (
                      <CheckCircle2 className="w-4 h-4 text-[var(--status-success)] shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-[var(--status-warning)] shrink-0" />
                    )}
                    <span className="font-semibold text-[var(--text-primary)]">{f.name}</span>
                    <span className="text-[var(--text-secondary)]">
                      {f.issues.length > 0 ? f.recommendation.reason : 'Aucune anomalie majeure détectée.'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      selectFeature(f.name);
                      setActivePage('data_profiling');
                    }}
                    className="text-xs font-semibold text-[var(--accent-cyan)] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Inspecter →
                  </button>
                </div>
              ))}
            </div>
          </ChartCard>
        </div>
      )}

      {/* 2. Types de variables */}
      {activeTab === 'types' && (
        <ChartCard
          title="Types de variables détectés automatiquement"
          subtitle="Un modèle de Machine Learning ne lit que des nombres : les textes, dates et catégories devront être convertis."
        >
          <div className="divide-y divide-[var(--border-subtle)] text-xs">
            {feats.map((f) => (
              <div key={f.name} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <div className="font-semibold text-[var(--text-primary)]">{f.name}</div>
                  <div className="text-[11px] text-[var(--text-muted)]" title={f.detection_rule}>
                    {f.detection_rule}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0 font-mono">
                  <span className="text-[var(--accent-violet)]">{f.user_type || f.detected_type}</span>
                  <span className="text-[var(--text-muted)]">{f.common_stats.unique_count} uniques</span>
                </div>
              </div>
            ))}
          </div>
        </ChartCard>
      )}

      {/* 3. Valeurs manquantes */}
      {activeTab === 'missing' && (
        <div className="space-y-4">
          <div className="dw-elevated rounded-xl p-4 flex items-start gap-3 text-xs">
            <HelpCircle className="w-4 h-4 text-[var(--status-info)] shrink-0 mt-0.5" />
            <p className="text-[var(--text-secondary)] leading-relaxed">
              <strong className="text-[var(--text-primary)]">
                Valeurs manquantes : {datasetState.missing_percentage}% ({datasetState.total_missing} cellules)
              </strong>{' '}
              — Certaines cellules ne contiennent aucune information. Il faut décider comment les
              remplir (médiane, moyenne, mode) ou les exclure avant l&apos;entraînement du modèle.
            </p>
          </div>

          <ChartCard
            title="Matrice de complétude par tranches d'observations"
            subtitle="Vert = 100% complet · Ambre/Rouge = valeurs manquantes détectées"
          >
            <div className="space-y-2.5 overflow-x-auto">
              <div className="flex items-center gap-3 min-w-[540px] text-[10px] font-mono text-[var(--text-muted)] pb-1 border-b border-[var(--border-subtle)]">
                <span className="w-40 shrink-0">Variable</span>
                <div className="flex-1 flex items-center justify-between">
                  <span>0% des lignes</span>
                  <span>50%</span>
                  <span>100% des lignes</span>
                </div>
                <span className="w-16 text-right shrink-0">Manq.</span>
              </div>
              {matrix.map((row) => (
                <div key={row.column} className="flex items-center gap-3 min-w-[540px] text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      selectFeature(row.column);
                      setActivePage('data_profiling');
                    }}
                    className="w-40 text-left font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] truncate cursor-pointer shrink-0"
                  >
                    {row.column}
                  </button>
                  <div className="flex-1 grid grid-flow-col auto-cols-fr gap-1">
                    {row.buckets.map((missRatio, idx) => (
                      <div
                        key={idx}
                        title={`Tranche ${idx + 1}: ${(missRatio * 100).toFixed(0)}% manquant`}
                        className="h-4 rounded-xs"
                        style={{
                          backgroundColor:
                            missRatio === 0
                              ? 'rgba(33, 181, 138, 0.35)'
                              : missRatio < 0.3
                              ? 'rgba(242, 174, 69, 0.65)'
                              : 'rgba(230, 90, 104, 0.85)'
                        }}
                      />
                    ))}
                  </div>
                  <span className="w-16 text-right font-mono tabular-nums text-[var(--text-secondary)] shrink-0">
                    {row.missingPct}%
                  </span>
                </div>
              ))}
            </div>
            {missingCols.length === 0 && (
              <p className="text-xs text-[var(--status-success)] mt-4">
                Aucune valeur manquante dans ce dataset.
              </p>
            )}
          </ChartCard>
        </div>
      )}

      {/* 4. Doublons */}
      {activeTab === 'duplicates' && (
        <ChartCard
          title={`Lignes dupliquées : ${datasetState.duplicate_rows}`}
          subtitle="Des lignes strictement identiques donnent un poids artificiel à certaines observations lors de l'apprentissage."
        >
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            {datasetState.duplicate_rows === 0
              ? 'Aucune ligne strictement dupliquée détectée sur l’ensemble des colonnes.'
              : `${datasetState.duplicate_rows} ligne(s) identique(s) détectée(s). Elles peuvent être nettoyées sans risque de perte d'information.`}
          </p>
        </ChartCard>
      )}

      {/* 5. Outliers */}
      {activeTab === 'outliers' && (
        <div className="space-y-4">
          <div className="dw-elevated rounded-xl p-4 text-xs text-[var(--text-secondary)] leading-relaxed">
            <strong className="text-[var(--text-primary)]">
              {totalOutliers} valeur(s) extrême(s) détectée(s)
            </strong>{' '}
            par la méthode statistique IQR (au-delà de 1,5 × l&apos;écart interquartile). Les valeurs
            extrêmes peuvent fausser la moyenne et certains modèles linéaires.
          </div>

          {outlierCols.length === 0 ? (
            <ChartCard title="Aucun outlier détecté">
              <p className="text-xs text-[var(--status-success)]">
                Toutes les variables numériques restent dans les bornes statistiques habituelles.
              </p>
            </ChartCard>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {outlierCols.map((f) =>
                f.numeric_stats ? (
                  <ChartCard
                    key={f.name}
                    title={f.name}
                    subtitle={`${f.numeric_stats.outliers_iqr_count} outliers (${f.numeric_stats.outlier_percentage}%)`}
                  >
                    <BoxPlot
                      stats={f.numeric_stats}
                      featureName={f.name}
                      outlierValues={extractNumericOutliers(
                        datasetState.raw_data,
                        f.name,
                        f.numeric_stats.q1,
                        f.numeric_stats.q3
                      )}
                    />
                  </ChartCard>
                ) : null
              )}
            </div>
          )}
        </div>
      )}

      {/* 6. Distributions */}
      {activeTab === 'distributions' && distFeature && (
        <ChartCard
          title={`Distribution de ${distFeature.name}`}
          subtitle="Visualisez la répartition des valeurs pour repérer les asymétries ou modalités dominantes"
          rightSlot={
            <select
              aria-label="Choisir la variable à afficher"
              value={distFeature.name}
              onChange={(e) => setSelectedDistCol(e.target.value)}
              className="bg-[var(--bg-elevated)] border border-[var(--border-strong)] rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
            >
              {feats.map((f) => (
                <option key={f.name} value={f.name}>
                  {f.name}
                </option>
              ))}
            </select>
          }
        >
          <DistributionChart feature={distFeature} height={280} />
        </ChartCard>
      )}

      {/* 7. Corrélations */}
      {activeTab === 'correlations' && (
        <div className="space-y-5">
          <ChartCard
            title="Corrélations entre variables numériques"
            subtitle="Des valeurs proches de +1 ou -1 indiquent que deux variables évoluent ensemble."
          >
            <CorrelationHeatmap correlation={correlationMatrix} />
          </ChartCard>

          <ChartCard
            title="Nuage de points bivarié & droite OLS"
            subtitle="Explorez les relations paire par paire et visualisez la séparation selon la variable cible."
          >
            <ScatterPlotChart
              rows={datasetState.raw_data}
              features={feats}
              targetColumn={datasetState.target.column_name}
            />
          </ChartCard>
        </div>
      )}

      {/* 8. Déséquilibre de classes */}
      {activeTab === 'imbalance' && (
        <ChartCard
          title="Équilibre de la variable cible"
          subtitle="Lorsque l'une des classes est beaucoup plus rare que l'autre, un modèle naïf risque de toujours prédire la majorité."
        >
          {!datasetState.target.is_selected ? (
            <p className="text-xs text-[var(--text-muted)]">
              Aucune variable cible sélectionnée (mode exploration libre).
            </p>
          ) : datasetState.target.task_type === 'regression' ? (
            <p className="text-xs text-[var(--text-secondary)]">
              La cible <strong>{datasetState.target.column_name}</strong> est continue (tâche de régression) — le déséquilibre de classes ne s&apos;applique pas.
            </p>
          ) : (
            <div className="space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="font-mono">
                  Ratio Majoritaire / Minoritaire :{' '}
                  <strong className="text-[var(--accent-primary)]">
                    {datasetState.target.imbalance_ratio}:1
                  </strong>{' '}
                  (Sévérité : {datasetState.target.imbalance_severity})
                </div>
                <span className="text-[11px] font-mono text-[var(--text-muted)]">
                  Total : {datasetState.total_rows.toLocaleString('fr-FR')} observations
                </span>
              </div>

              <p className="text-[var(--text-secondary)] leading-relaxed">
                {datasetState.target.recommendation}
              </p>

              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={Object.entries(datasetState.target.class_counts).map(([cls, cnt], idx) => ({
                      classe: `Classe ${cls}`,
                      count: cnt,
                      pct: datasetState.target.class_percentages[cls] || 0,
                      color: idx === 0 ? 'var(--accent-cyan)' : idx === 1 ? 'var(--accent-coral)' : 'var(--accent-violet)'
                    }))}
                    margin={{ top: 20, right: 20, left: -8, bottom: 6 }}
                  >
                    <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="classe"
                      tick={{ fill: 'var(--chart-axis)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                      axisLine={{ stroke: 'var(--border-subtle)' }}
                      tickLine={false}
                    />
                    <YAxis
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
                          <div className="dw-surface rounded-lg px-3 py-2 text-xs shadow-lg border border-[var(--border-strong)] tabular-nums">
                            <div className="font-semibold text-[var(--text-primary)]">{p.classe}</div>
                            <div className="font-mono text-[var(--accent-primary)] font-bold">
                              {p.count.toLocaleString('fr-FR')} obs. ({p.pct}%)
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="count" barSize={56} radius={[6, 6, 0, 0]} {...getChartAnimationProps(600)}>
                      {Object.keys(datasetState.target.class_counts).map((cls, idx) => (
                        <Cell
                          key={cls}
                          fill={idx === 0 ? 'var(--accent-cyan)' : idx === 1 ? 'var(--accent-coral)' : 'var(--accent-violet)'}
                        />
                      ))}
                      <LabelList
                        dataKey="pct"
                        position="top"
                        formatter={(v: any) => `${v}%`}
                        style={{ fill: 'var(--text-secondary)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </ChartCard>
      )}

      {/* 9. Data Leakage */}
      {activeTab === 'leakage' && (
        <ChartCard
          title="Prévention du Data Leakage (Fuite de Données)"
          subtitle="Vérification des colonnes susceptibles de tricher pendant l'entraînement et de l'isolation Train/Test"
        >
          <div className="space-y-3 text-xs text-[var(--text-secondary)] leading-relaxed">
            <p>
              <strong className="text-[var(--text-primary)]">Colonnes techniques à exclure :</strong>{' '}
              {idCols.length + constantOrEmpty.length} détectée(s) (
              {[...idCols, ...constantOrEmpty].map((c) => c.name).join(', ') || 'aucune'}). Les
              identifiants uniques font mémoriser les lignes au modèle au lieu de généraliser.
            </p>
            <p>
              <strong className="text-[var(--text-primary)]">Garantie SmartPrep AI :</strong> La
              séparation Train / Test ({Math.round(datasetState.train_split * 100)}% /{' '}
              {Math.round(datasetState.test_split * 100)}%) est toujours réalisée{' '}
              <em>avant</em> toute imputation, encodage, mise à l&apos;échelle ou rééquilibrage
              SMOTE.
            </p>
          </div>
        </ChartCard>
      )}
    </div>
  );
};
