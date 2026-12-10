/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Sun,
  Moon,
  FileCheck2,
  FileWarning,
  Wand2,
  SlidersHorizontal,
  Hand,
  Sigma,
  Waves,
  Droplets,
  Hash,
  Server,
  KeyRound
} from 'lucide-react';
import { NavPageId, useWorkspaceStore } from '../store/useWorkspaceStore';
import {
  ALLOWED_EXTENSIONS,
  sanitizeCellForSpreadsheetExport,
  validateUploadFile
} from '../engine/security';
import { THRESHOLDS } from '../engine/recommendations';
import { PageHeader } from '../components/ui/PageHeader';
import { ChartCard } from '../components/ui/ChartCard';
import { PreprocessingMode } from '../types/data';

interface SystemPageProps {
  focusPage: NavPageId;
}

/** Each scenario is evaluated live against the real security functions. */
const FILE_SCENARIOS: { label: string; input: string; size?: number; expectValid: boolean }[] = [
  { label: 'CSV légitime', input: 'transactions_2024.csv', expectValid: true },
  { label: 'Classeur Excel', input: 'rapport_q3.xlsx', expectValid: true },
  { label: 'Traversée de chemin', input: '../../../etc/passwd.exe', expectValid: false },
  { label: 'Double extension', input: 'data.csv.exe', expectValid: false },
  { label: 'Octet nul', input: 'data.csv\0.exe', expectValid: false },
  { label: 'Format non structuré', input: 'scan_contrat.pdf', expectValid: false },
  { label: 'Fichier > 50 Mo', input: 'gros_export.csv', size: 80 * 1024 * 1024, expectValid: false }
];

const CELL_SCENARIOS: { label: string; input: string; expectEscaped: boolean }[] = [
  { label: 'Commande DDE', input: '=cmd|"/C calc"!A0', expectEscaped: true },
  { label: 'Formule HYPERLINK', input: '=HYPERLINK("http://evil.example","clic")', expectEscaped: true },
  { label: 'Préfixe @', input: '@SUM(1+1)*cmd', expectEscaped: true },
  { label: 'Préfixe +', input: '+1+cmd|calc', expectEscaped: true },
  { label: 'Nombre négatif légitime', input: '-150.5', expectEscaped: false },
  { label: 'Texte normal', input: 'Casablanca', expectEscaped: false }
];

const MODE_OPTIONS: { id: PreprocessingMode; label: string; description: string; icon: React.ElementType }[] = [
  {
    id: 'automatic',
    label: 'Automatique',
    description: 'Toutes les recommandations du moteur sont appliquées sans revue.',
    icon: Wand2
  },
  {
    id: 'hybrid',
    label: 'Hybride guidé',
    description: 'Le moteur propose, vous validez ou ajustez chaque variable.',
    icon: SlidersHorizontal
  },
  {
    id: 'manual',
    label: 'Manuel',
    description: 'Aucune décision par défaut : vous configurez chaque colonne.',
    icon: Hand
  }
];

const THRESHOLD_GROUPS: {
  title: string;
  icon: React.ElementType;
  items: { key: keyof typeof THRESHOLDS; label: string; unit?: string; hint: string }[];
}[] = [
  {
    title: 'Asymétrie',
    icon: Sigma,
    items: [
      { key: 'SKEWNESS_SYMMETRIC', label: 'Symétrique si |skew| <', hint: 'Imputation par la moyenne acceptable' },
      { key: 'SKEWNESS_SEVERE', label: 'Sévère si |skew| >', hint: 'Médiane + transformation log / Yeo-Johnson' }
    ]
  },
  {
    title: 'Outliers (IQR)',
    icon: Waves,
    items: [
      { key: 'OUTLIER_MODERATE_PCT', label: 'Modérés au-delà de', unit: '%', hint: 'Scaler robuste recommandé' },
      { key: 'OUTLIER_SEVERE_PCT', label: 'Sévères au-delà de', unit: '%', hint: 'Winsorisation / capping proposé' }
    ]
  },
  {
    title: 'Valeurs manquantes',
    icon: Droplets,
    items: [
      { key: 'MISSING_MODERATE_PCT', label: 'Modérées au-delà de', unit: '%', hint: 'Imputation simple' },
      { key: 'MISSING_HIGH_PCT', label: 'Élevées au-delà de', unit: '%', hint: 'Imputation + indicateur de manque' },
      { key: 'MISSING_CRITICAL_PCT', label: 'Critiques au-delà de', unit: '%', hint: 'Suppression de colonne suggérée' }
    ]
  },
  {
    title: 'Cardinalité',
    icon: Hash,
    items: [
      { key: 'CARDINALITY_LOW', label: 'Faible si modalités ≤', hint: 'One-Hot Encoding' },
      { key: 'CARDINALITY_HIGH', label: 'Forte si modalités >', hint: 'Frequency / Target Encoding' },
      { key: 'IDENTIFIER_UNIQUENESS_PCT', label: 'Identifiant si unicité ≥', unit: '%', hint: 'Exclusion du modèle' }
    ]
  }
];

const visibleControlChars = (s: string) => s.replace(/\0/g, '\\0').replace(/\t/g, '\\t').replace(/\r/g, '\\r');

const inputClass =
  'w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 font-mono text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)] focus:ring-2 focus:ring-[var(--accent-primary)]/20';

const SecurityView: React.FC = () => {
  const [testFilename, setTestFilename] = useState('../../../etc/passwd.exe');
  const [testSizeMb, setTestSizeMb] = useState(1);
  const [testCell, setTestCell] = useState('=cmd|"/C calc"!A0');

  const fileCheck = validateUploadFile(testFilename, testSizeMb * 1024 * 1024);
  const sanitizedCell = sanitizeCellForSpreadsheetExport(testCell);
  const cellEscaped = sanitizedCell !== testCell;

  const fileResults = useMemo(
    () =>
      FILE_SCENARIOS.map((s) => {
        const r = validateUploadFile(s.input, s.size ?? 1024);
        return { ...s, result: r, pass: r.valid === s.expectValid };
      }),
    []
  );
  const cellResults = useMemo(
    () =>
      CELL_SCENARIOS.map((s) => {
        const out = sanitizeCellForSpreadsheetExport(s.input);
        return { ...s, output: out, pass: (out !== s.input) === s.expectEscaped };
      }),
    []
  );
  const passed = fileResults.filter((r) => r.pass).length + cellResults.filter((r) => r.pass).length;
  const totalScenarios = fileResults.length + cellResults.length;

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Exigence 18 · Défense en profondeur"
        title="Sécurité & Validation des Fichiers"
        subtitle="Vérifiez en direct les garde-fous contre les injections de formules DDE/CSV, la traversée de chemin et les fichiers non structurés."
      />

      {/* Posture banner */}
      <section className="dw-teal-band rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-[0.14em] text-white/75 font-semibold">Suite d’attaques simulées</div>
            <div className="font-serif-display text-2xl font-semibold leading-tight">
              {passed} / {totalScenarios} scénarios neutralisés
            </div>
            <div className="text-xs text-white/80 mt-0.5">Évalués en direct contre les fonctions de sécurité réellement utilisées à l’import et à l’export.</div>
          </div>
        </div>
        <dl className="grid grid-cols-3 gap-3 text-center shrink-0">
          {[
            ['Extensions', String(ALLOWED_EXTENSIONS.length)],
            ['Taille max', '50 Mo'],
            ['Préfixes DDE', '6']
          ].map(([k, v]) => (
            <div key={k} className="rounded-lg bg-white/10 px-3 py-2">
              <dt className="text-[10px] uppercase tracking-wider text-white/70">{k}</dt>
              <dd className="font-mono text-sm font-bold">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard
          title="Testeur de validation d'upload"
          subtitle={`Liste blanche stricte : ${ALLOWED_EXTENSIONS.join(', ')} (max 50 Mo)`}
        >
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-[1fr_110px] gap-2">
              <div>
                <label htmlFor="sec-filename" className="block font-semibold text-[var(--text-secondary)] mb-1">
                  Nom de fichier simulé
                </label>
                <input
                  id="sec-filename"
                  type="text"
                  value={testFilename}
                  onChange={(e) => setTestFilename(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="sec-size" className="block font-semibold text-[var(--text-secondary)] mb-1">
                  Taille (Mo)
                </label>
                <input
                  id="sec-size"
                  type="number"
                  min={0}
                  value={testSizeMb}
                  onChange={(e) => setTestSizeMb(Math.max(0, Number(e.target.value) || 0))}
                  className={inputClass}
                />
              </div>
            </div>
            <div
              role="status"
              className={`p-3 rounded-lg border flex items-start gap-2.5 ${
                fileCheck.valid
                  ? 'border-[var(--status-success)] bg-[var(--bg-elevated)]'
                  : 'border-[var(--status-error)] bg-[var(--bg-elevated)]'
              }`}
            >
              {fileCheck.valid ? (
                <FileCheck2 className="w-4 h-4 text-[var(--status-success)] shrink-0 mt-0.5" />
              ) : (
                <FileWarning className="w-4 h-4 text-[var(--status-error)] shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <div className={`font-bold ${fileCheck.valid ? 'text-[var(--status-success)]' : 'text-[var(--status-error)]'}`}>
                  {fileCheck.valid ? `Autorisé · format ${fileCheck.detected_format}` : 'Bloqué'}
                </div>
                <div className="text-[var(--text-secondary)] mt-0.5 break-words">
                  {fileCheck.valid ? `Nom assaini : ${fileCheck.file_name}` : fileCheck.error}
                </div>
              </div>
            </div>
          </div>
        </ChartCard>

        <ChartCard
          title="Testeur anti-injection CSV / Excel (DDE)"
          subtitle="Neutralise les cellules débutant par =, +, -, @, Tab ou CR"
        >
          <div className="space-y-3 text-xs">
            <div>
              <label htmlFor="sec-cell" className="block font-semibold text-[var(--text-secondary)] mb-1">
                Contenu de cellule brut
              </label>
              <input
                id="sec-cell"
                type="text"
                value={testCell}
                onChange={(e) => setTestCell(e.target.value)}
                className={inputClass}
              />
            </div>
            <div
              role="status"
              className={`p-3 rounded-lg border bg-[var(--bg-elevated)] flex items-start gap-2.5 ${
                cellEscaped ? 'border-[var(--status-warning)]' : 'border-[var(--border-subtle)]'
              }`}
            >
              {cellEscaped ? (
                <ShieldAlert className="w-4 h-4 text-[var(--status-warning)] shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-[var(--status-success)] shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <div className="font-bold text-[var(--text-primary)]">
                  {cellEscaped ? 'Formule neutralisée' : 'Aucune neutralisation nécessaire'}
                </div>
                <div className="font-mono text-[var(--status-success)] mt-0.5 break-all">{sanitizedCell || '∅'}</div>
              </div>
            </div>
          </div>
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <ScenarioTable
          title="Scénarios d'upload"
          subtitle="Cliquez sur une ligne pour la charger dans le testeur"
          rows={fileResults.map((r) => ({
            label: r.label,
            input: visibleControlChars(r.input) + (r.size ? ` · ${r.size / 1024 / 1024} Mo` : ''),
            verdict: r.result.valid ? 'Autorisé' : 'Bloqué',
            verdictTone: r.result.valid ? 'success' : 'error',
            pass: r.pass,
            onSelect: () => {
              setTestFilename(r.input);
              setTestSizeMb(r.size ? r.size / 1024 / 1024 : 1);
            }
          }))}
        />
        <ScenarioTable
          title="Scénarios d'injection de formules"
          subtitle="Les nombres négatifs légitimes ne doivent pas être altérés"
          rows={cellResults.map((r) => ({
            label: r.label,
            input: r.input,
            verdict: r.output !== r.input ? 'Neutralisé' : 'Inchangé',
            verdictTone: r.output !== r.input ? 'warning' : 'success',
            pass: r.pass,
            onSelect: () => setTestCell(r.input)
          }))}
        />
      </div>

      <ChartCard title="Contrôles actifs sur le serveur et les exports">
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {[
            { icon: FileCheck2, text: 'Validation extension, taille & caractère nul sur tous les imports' },
            { icon: ShieldCheck, text: 'Neutralisation DDE / CSV Formula Injection sur les exports CSV et XLSX' },
            { icon: Server, text: 'En-têtes HTTP nosniff, X-Frame-Options, Referrer-Policy · lots /api/predict plafonnés à 1000' },
            { icon: KeyRound, text: 'Clé API Gemini isolée côté serveur (/api/gemini/chat), jamais exposée au navigateur' }
          ].map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-start gap-2.5 p-3 rounded-lg bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
              <Icon className="w-4 h-4 text-[var(--status-success)] shrink-0 mt-0.5" />
              <span>{text}</span>
            </li>
          ))}
        </ul>
      </ChartCard>
    </div>
  );
};

const TONE: Record<string, string> = {
  success: 'text-[var(--status-success)]',
  error: 'text-[var(--status-error)]',
  warning: 'text-[var(--status-warning)]'
};

const ScenarioTable: React.FC<{
  title: string;
  subtitle: string;
  rows: { label: string; input: string; verdict: string; verdictTone: string; pass: boolean; onSelect: () => void }[];
}> = ({ title, subtitle, rows }) => (
  <ChartCard title={title} subtitle={subtitle}>
    <div className="overflow-x-auto -mx-1">
      <table className="w-full text-xs">
        <thead>
          <tr className="text-left text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
            <th className="py-2 px-2 font-medium">Scénario</th>
            <th className="py-2 px-2 font-medium">Entrée</th>
            <th className="py-2 px-2 font-medium">Verdict</th>
            <th className="py-2 px-2 font-medium text-right">Attendu</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.label}
              onClick={r.onSelect}
              className="border-b border-[var(--border-subtle)] last:border-b-0 hover:bg-[var(--bg-elevated)] cursor-pointer transition-colors"
            >
              <td className="py-2 px-2 font-medium text-[var(--text-primary)] whitespace-nowrap">
                <button type="button" onClick={r.onSelect} className="text-left cursor-pointer hover:underline">
                  {r.label}
                </button>
              </td>
              <td className="py-2 px-2 font-mono text-[var(--text-secondary)] max-w-[220px] truncate" title={r.input}>
                {r.input}
              </td>
              <td className={`py-2 px-2 font-semibold whitespace-nowrap ${TONE[r.verdictTone]}`}>{r.verdict}</td>
              <td className="py-2 px-2 text-right">
                {r.pass ? (
                  <CheckCircle2 className="w-4 h-4 inline text-[var(--status-success)]" aria-label="Conforme" />
                ) : (
                  <XCircle className="w-4 h-4 inline text-[var(--status-error)]" aria-label="Non conforme" />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </ChartCard>
);

const ThemePreview: React.FC<{ dark: boolean }> = ({ dark }) => (
  <div
    aria-hidden="true"
    className="w-full h-20 rounded-lg overflow-hidden flex border"
    style={{
      background: dark ? '#0D1717' : '#F4F8F7',
      borderColor: dark ? 'rgba(239,246,245,0.12)' : 'rgba(23,48,47,0.12)'
    }}
  >
    <div className="w-1/4 h-full" style={{ background: dark ? '#101D1D' : '#FFFFFF' }} />
    <div className="flex-1 p-2 space-y-1.5">
      <div className="h-2 w-1/2 rounded" style={{ background: dark ? '#EFF6F5' : '#17302F', opacity: 0.8 }} />
      <div className="flex gap-1.5">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex-1 h-8 rounded" style={{ background: dark ? '#132121' : '#FFFFFF' }}>
            <div className="h-1.5 w-2/3 m-1.5 rounded" style={{ background: dark ? '#57B2AD' : '#3A8581' }} />
          </div>
        ))}
      </div>
    </div>
  </div>
);

const SettingsView: React.FC = () => {
  const { theme, setTheme, datasetState, setPreprocessingMode, setActivePage } = useWorkspaceStore();

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Configuration SmartPrep AI"
        title="Paramètres de l'Espace de Travail"
        subtitle="Personnalisez l'apparence (Sombre Ardoise / Clair Albâtre), le mode de prétraitement et consultez les seuils statistiques du moteur."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="Apparence & Thème" subtitle="Clair Albâtre (éditorial par défaut) ou Sombre Ardoise">
          <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Thème de l'interface">
            {([
              { id: 'light', label: 'Clair Albâtre', icon: Sun },
              { id: 'dark', label: 'Sombre Ardoise', icon: Moon }
            ] as const).map(({ id, label, icon: Icon }) => {
              const active = theme === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setTheme(id)}
                  className={`p-3 rounded-xl border-2 text-left space-y-2.5 transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)]'
                      : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <ThemePreview dark={id === 'dark'} />
                  <span className="flex items-center justify-between gap-2 text-xs font-semibold text-[var(--text-primary)]">
                    <span className="inline-flex items-center gap-1.5">
                      <Icon className="w-3.5 h-3.5" />
                      {label}
                    </span>
                    {active && <CheckCircle2 className="w-4 h-4 text-[var(--accent-primary)]" />}
                  </span>
                </button>
              );
            })}
          </div>
        </ChartCard>

        <ChartCard title="Mode de décision du pipeline" subtitle="Définit qui tranche entre le moteur de règles et vous">
          {datasetState ? (
            <div className="space-y-2" role="radiogroup" aria-label="Mode de décision du pipeline">
              {MODE_OPTIONS.map(({ id, label, description, icon: Icon }) => {
                const active = datasetState.preprocessing_mode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setPreprocessingMode(id)}
                    className={`w-full flex items-center gap-3 p-3 rounded-xl border-2 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)]'
                        : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <span
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        active ? 'dw-accent-gradient text-white' : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-semibold text-[var(--text-primary)]">{label}</span>
                      <span className="block text-[11px] text-[var(--text-muted)] leading-snug">{description}</span>
                    </span>
                    {active && <CheckCircle2 className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="text-xs text-[var(--text-secondary)] space-y-3">
              <p>Chargez un dataset pour choisir le mode de décision appliqué à ses variables.</p>
              <button
                type="button"
                onClick={() => setActivePage('import_dataset')}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold dw-accent-gradient text-white cursor-pointer"
              >
                Importer un dataset
              </button>
            </div>
          )}
        </ChartCard>
      </div>

      <ChartCard
        title="Seuils statistiques du moteur de règles"
        subtitle="Paramètres transparents utilisés pour déclencher les recommandations explicables"
        rightSlot={
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--status-success)]">
            <ShieldCheck className="w-3.5 h-3.5" />
            Règles déterministes, exécutées localement
          </span>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {THRESHOLD_GROUPS.map(({ title, icon: Icon, items }) => (
            <section key={title} className="rounded-xl bg-[var(--bg-elevated)] p-4 space-y-3">
              <h4 className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                <Icon className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                {title}
              </h4>
              <dl className="space-y-2.5">
                {items.map((it) => (
                  <div key={it.key} className="text-[11px]">
                    <div className="flex items-baseline justify-between gap-2">
                      <dt className="text-[var(--text-secondary)]">{it.label}</dt>
                      <dd className="font-mono font-bold tabular-nums text-[var(--text-primary)] text-sm">
                        {THRESHOLDS[it.key]}
                        {it.unit ?? ''}
                      </dd>
                    </div>
                    <div className="text-[var(--text-muted)] leading-snug">→ {it.hint}</div>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </ChartCard>
    </div>
  );
};

export const SystemPage: React.FC<SystemPageProps> = ({ focusPage }) =>
  focusPage === 'security' ? <SecurityView /> : <SettingsView />;
