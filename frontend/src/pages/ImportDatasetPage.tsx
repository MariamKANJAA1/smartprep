/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import { Upload, FileSpreadsheet, ArrowRight } from 'lucide-react';
import { PRELOADED_DATASETS } from '../engine/datasets';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { PageHeader } from '../components/ui/PageHeader';
import { ChartCard } from '../components/ui/ChartCard';
import { WorkflowGuideBanner } from '../components/ui/WorkflowGuideBanner';
import { ErrorState } from '../components/ui/ErrorState';
import { LoadingState } from '../components/ui/LoadingState';

export const ImportDatasetPage: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const {
    datasetState,
    importCustomFile,
    loadPreloadedDataset,
    selectTargetColumn,
    uploadError,
    isProcessing,
    setActivePage
  } = useWorkspaceStore();

  const handleFiles = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    await importCustomFile(file);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Étape 1 · Formats : CSV, TSV, TXT, XLSX, XLS, JSON · Limite : 50 Mo"
        title="Importer votre dataset"
        subtitle="Déposez un fichier tabulaire depuis votre ordinateur ou chargez un jeu de données d’exemple. SmartPrep AI détecte automatiquement les colonnes, le séparateur et les anomalies."
        primaryAction={
          datasetState
            ? {
                label: "Continuer vers l'analyse",
                icon: <ArrowRight className="w-3.5 h-3.5" />,
                onClick: () => setActivePage('data_quality')
              }
            : undefined
        }
      />

      <WorkflowGuideBanner
        stepLabel="Où suis-je ? Étape 1 / 5 · Importation du dataset"
        whatToDo="Déposez votre fichier CSV/Excel/JSON ou testez un jeu de démonstration, puis sélectionnez éventuellement la colonne à prédire (cible)."
        nextLabel="Analyse du dataset"
        nextPage="data_quality"
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Dropzone */}
        <div className="lg:col-span-7 space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFiles(e.dataTransfer.files);
            }}
            className={`dw-surface rounded-xl p-8 sm:p-10 text-center border-dashed transition-colors ${
              isDragging ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)]' : ''
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.tsv,.txt,.xlsx,.xls,.json"
              onChange={(e) => handleFiles(e.target.files)}
              className="sr-only"
              id="dataset-file-input"
            />
            <div className="w-12 h-12 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center mx-auto text-[var(--accent-primary)] mb-4">
              <Upload className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[var(--text-primary)]">
              Glissez-déposez votre fichier ici
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-1.5 max-w-md mx-auto leading-relaxed">
              Formats acceptés : <strong className="text-[var(--text-primary)]">CSV, TSV, TXT, Excel (.xlsx, .xls), JSON</strong>. Taille maximale supportée : <strong className="text-[var(--text-primary)]">50 Mo</strong>.
            </p>
            <div className="mt-5">
              <label
                htmlFor="dataset-file-input"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold dw-accent-gradient text-white hover:opacity-95 cursor-pointer whitespace-nowrap"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>{isProcessing ? 'Analyse du fichier...' : 'Parcourir mes fichiers'}</span>
              </label>
            </div>
          </div>

          {isProcessing && (
            <LoadingState
              label="Lecture et profilage initial en cours..."
              detail="Détection des types de colonnes, valeurs manquantes et cohérence structurelle."
            />
          )}

          {uploadError && (
            <ErrorState
              title="Impossible de charger ce fichier"
              message={uploadError}
            />
          )}
        </div>

        {/* Demo Quick Load */}
        <ChartCard
          title="Datasets de démonstration"
          subtitle="Aucun fichier sous la main ? Explorez un cas réel en un clic"
          className="lg:col-span-5"
        >
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {PRELOADED_DATASETS.map((ds) => {
              const active = datasetState?.name === ds.name;
              return (
                <button
                  key={ds.id}
                  type="button"
                  onClick={() => loadPreloadedDataset(ds.id)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--bg-elevated)] border-[var(--accent-primary)]'
                      : 'border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--text-primary)] truncate">
                      {ds.name}
                    </span>
                    <span className="text-[11px] font-mono text-[var(--accent-cyan)] shrink-0">
                      {ds.taskType}
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                    {ds.domain} · Cible : {ds.recommendedTarget}
                  </div>
                </button>
              );
            })}
          </div>
        </ChartCard>
      </div>

      {/* Post-import visual summary & preview */}
      {datasetState && (
        <div className="space-y-5">
          <section
            aria-label="Résumé du dataset importé"
            className="dw-surface rounded-xl p-5 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs"
          >
            <div className="min-w-0">
              <span className="text-[var(--text-muted)] block">Fichier actif</span>
              <span className="text-sm font-bold text-[var(--text-primary)] truncate block mt-0.5" title={datasetState.name}>
                {datasetState.name}
              </span>
            </div>
            <div>
              <span className="text-[var(--text-muted)] block">Nombre de lignes</span>
              <span className="text-sm font-bold font-mono tabular-nums text-[var(--text-primary)] block mt-0.5">
                {datasetState.total_rows.toLocaleString('fr-FR')}
              </span>
            </div>
            <div>
              <span className="text-[var(--text-muted)] block">Nombre de colonnes</span>
              <span className="text-sm font-bold font-mono tabular-nums text-[var(--text-primary)] block mt-0.5">
                {datasetState.total_columns}
              </span>
            </div>
            <div>
              <span className="text-[var(--text-muted)] block">Valeurs manquantes</span>
              <span className="text-sm font-bold font-mono tabular-nums text-[var(--status-warning)] block mt-0.5">
                {datasetState.missing_percentage}% ({datasetState.total_missing} cellules)
              </span>
            </div>
          </section>

          <ChartCard
            title={`Aperçu du dataset : ${datasetState.name}`}
            subtitle="Vérifiez vos premières lignes et confirmez la variable cible (ce que vous souhaitez prédire)"
            rightSlot={
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="target-col-select" className="text-xs font-medium text-[var(--text-muted)]">
                  Variable cible :
                </label>
                <select
                  id="target-col-select"
                  value={datasetState.target.column_name}
                  onChange={(e) => selectTargetColumn(e.target.value)}
                  className="bg-[var(--bg-elevated)] border border-[var(--border-strong)] rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
                >
                  <option value="">Aucune (Exploration libre)</option>
                  {datasetState.headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            }
          >
            <div className="overflow-x-auto border border-[var(--border-subtle)] rounded-lg">
              <table className="w-full text-xs tabular-nums">
                <thead>
                  <tr className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                    {datasetState.headers.map((h) => (
                      <th
                        key={h}
                        className={`py-2 px-3 text-left font-semibold whitespace-nowrap ${
                          h === datasetState.target.column_name
                            ? 'text-[var(--accent-primary)]'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {h}
                        {h === datasetState.target.column_name ? ' (Cible)' : ''}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {datasetState.raw_data.slice(0, 8).map((row, rIdx) => (
                    <tr key={rIdx} className="border-b border-[var(--border-subtle)] last:border-b-0">
                      {datasetState.headers.map((h) => {
                        const val = row[h];
                        return (
                          <td
                            key={h}
                            className={`py-2 px-3 whitespace-nowrap font-mono ${
                              val === null || val === undefined || val === ''
                                ? 'text-[var(--status-error)] italic'
                                : 'text-[var(--text-primary)]'
                            }`}
                          >
                            {val === null || val === undefined || val === '' ? 'NaN' : String(val)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setActivePage('data_quality')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg dw-accent-gradient text-white text-xs font-semibold hover:opacity-95 cursor-pointer whitespace-nowrap"
              >
                <span>Continuer vers l&apos;analyse</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </ChartCard>
        </div>
      )}
    </div>
  );
};
