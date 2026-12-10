/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, Columns3, Droplets, Fingerprint, Table2, Waves } from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { PageHeader } from '../components/ui/PageHeader';
import { ChartCard } from '../components/ui/ChartCard';
import { StatCard } from '../components/ui/StatCard';
import { ProgressMeter } from '../components/ui/ProgressMeter';
import { FeatureTable } from '../components/workspace/FeatureTable';
import { TransformationDrawer } from '../components/workspace/TransformationDrawer';
import { EmptyState } from '../components/ui/EmptyState';
import { FeatureProfile } from '../types/data';

const TYPE_GROUPS: { key: string; label: string; color: string; match: (t: string) => boolean }[] = [
  { key: 'numeric', label: 'Numériques', color: 'var(--accent-primary)', match: (t) => t.startsWith('numeric') },
  { key: 'categorical', label: 'Catégorielles', color: 'var(--accent-violet)', match: (t) => t.startsWith('categorical') || t === 'binary' },
  { key: 'datetime', label: 'Temporelles', color: 'var(--accent-coral)', match: (t) => t === 'datetime' },
  { key: 'other', label: 'ID / Texte / Autres', color: 'var(--text-muted)', match: () => true }
];

export const FeatureExplorerPage: React.FC = () => {
  const {
    datasetState,
    globalSearch,
    selectFeature,
    updateFeatureType,
    updateFeatureDecision,
    setActivePage
  } = useWorkspaceStore();

  const [drawerFeature, setDrawerFeature] = useState<FeatureProfile | null>(null);

  const summary = useMemo(() => {
    if (!datasetState) return null;
    const features = Object.values(datasetState.features);
    const typeCounts: Record<string, number> = { numeric: 0, categorical: 0, datetime: 0, other: 0 };
    let withMissing = 0;
    let withOutliers = 0;
    let identifiers = 0;
    let manualOverrides = 0;
    let withIssues = 0;
    for (const f of features) {
      const t = f.user_type || f.detected_type;
      const group = TYPE_GROUPS.find((g) => g.match(t))!;
      typeCounts[group.key]++;
      if (f.common_stats.missing_count > 0) withMissing++;
      if ((f.numeric_stats?.outlier_percentage ?? 0) > 0) withOutliers++;
      if (t === 'identifier' || t === 'constant' || t === 'empty') identifiers++;
      if (f.user_type && f.user_type !== f.detected_type) manualOverrides++;
      if (f.issues.length > 0) withIssues++;
    }
    return { total: features.length, typeCounts, withMissing, withOutliers, identifiers, manualOverrides, withIssues };
  }, [datasetState]);

  if (!datasetState || !summary) {
    return (
      <EmptyState
        icon={<Table2 className="w-5 h-5" />}
        title="Aucune variable à explorer"
        description="Importez un dataset pour inspecter et corriger les types statistiques."
        actionLabel="Importer un dataset"
        onAction={() => setActivePage('import_dataset')}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        meta={`${datasetState.name} · ${datasetState.total_columns} colonnes`}
        title="Explorateur de variables"
        subtitle="Inspectez toutes les variables, corrigez manuellement leur type statistique si nécessaire, et ouvrez l'inspecteur détaillé en cliquant sur un nom de colonne."
        primaryAction={{
          label: 'Voir Recommandations',
          icon: <ArrowRight className="w-3.5 h-3.5" />,
          onClick: () => setActivePage('recommendations')
        }}
      />

      <section aria-label="Synthèse des variables" className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="dw-surface rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
              <Columns3 className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              Typologie des {summary.total} variables
            </div>
            {summary.manualOverrides > 0 && (
              <span className="text-[11px] font-medium text-[var(--accent-violet)]">
                {summary.manualOverrides} type(s) corrigé(s) manuellement
              </span>
            )}
          </div>
          <ProgressMeter
            ariaLabel="Répartition des types de variables"
            total={summary.total}
            segments={TYPE_GROUPS.map((g) => ({
              key: g.key,
              label: g.label,
              value: summary.typeCounts[g.key],
              color: g.color
            }))}
            legend={false}
          />
          <ul className="grid grid-cols-2 gap-2 pt-1">
            {TYPE_GROUPS.map((g) => {
              const n = summary.typeCounts[g.key];
              return (
                <li key={g.key} className="rounded-lg bg-[var(--bg-elevated)] px-3 py-2.5 flex items-center gap-2.5">
                  <span className="w-2 h-8 rounded-full shrink-0" style={{ background: g.color }} aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block font-mono text-lg font-bold tabular-nums text-[var(--text-primary)] leading-none">{n}</span>
                    <span className="block text-[11px] text-[var(--text-muted)] truncate mt-1">
                      {g.label} · {summary.total ? Math.round((n / summary.total) * 100) : 0}%
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <StatCard
            label="Avec manquants"
            value={summary.withMissing}
            detail={`${datasetState.missing_percentage.toFixed(2)}% des cellules`}
            status={summary.withMissing > 0 ? 'warning' : 'success'}
            icon={<Droplets className="w-4 h-4" />}
            onClick={() => setActivePage('missing_values')}
          />
          <StatCard
            label="Avec outliers"
            value={summary.withOutliers}
            detail="Méthode IQR 1.5×"
            status={summary.withOutliers > 0 ? 'warning' : 'success'}
            icon={<Waves className="w-4 h-4" />}
            onClick={() => setActivePage('outliers_analysis')}
          />
          <StatCard
            label="ID / constantes"
            value={summary.identifiers}
            detail="À exclure du modèle"
            status={summary.identifiers > 0 ? 'info' : 'neutral'}
            icon={<Fingerprint className="w-4 h-4" />}
          />
          <StatCard
            label="Avec anomalies"
            value={summary.withIssues}
            detail="Voir la qualité"
            status={summary.withIssues > 0 ? 'error' : 'success'}
            icon={<AlertTriangle className="w-4 h-4" />}
            onClick={() => setActivePage('data_quality')}
          />
        </div>
      </section>

      <ChartCard
        title="Inventaire complet des variables"
        subtitle="Cliquez sur un nom de variable pour ouvrir le panneau contextuel d'inspection"
      >
        <FeatureTable
          features={Object.values(datasetState.features)}
          targetColumn={datasetState.target.column_name}
          searchFilter={globalSearch}
          onSelectFeature={(name) => selectFeature(name, true)}
          onConfigureFeature={(feat) => setDrawerFeature(feat)}
          onChangeType={(name, type) => updateFeatureType(name, type)}
        />
      </ChartCard>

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
