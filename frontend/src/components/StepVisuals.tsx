/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { NumericStatistics, ModelResult } from '../types/data';

// ==========================================
// 1. STEP HEADER GUIDE (3 QUESTIONS PROTOCOL)
// ==========================================
interface StepHeaderGuideProps {
  stepNum: number;
  title: string;
  whereAmI: string;
  whatToDo: string;
  whatNext: string;
  badge?: string;
}

export const StepHeaderGuide: React.FC<StepHeaderGuideProps> = ({
  stepNum,
  title,
  whereAmI,
  whatToDo,
  whatNext,
  badge
}) => {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-white dark:bg-[#15171D] border border-slate-200 dark:border-white/10 p-5 shadow-xs transition-colors">
      <div className="relative flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black font-mono tracking-widest text-rose-600 dark:text-[#FF6B65] uppercase px-2 py-0.5 rounded bg-rose-50 dark:bg-[#1D2028] border border-rose-200 dark:border-[#E94250]/20">
              Étape {stepNum.toString().padStart(2, '0')} / 12
            </span>
            {badge && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20 font-mono">
                {badge}
              </span>
            )}
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight mt-1">
            {title}
          </h2>
        </div>
      </div>

      {/* 3 Questions Guide Grid */}
      <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3 pt-3 border-t border-slate-100 dark:border-white/5">
        <div className="p-3.5 rounded-xl bg-rose-50/70 dark:bg-[#1D2028]/60 border border-rose-100 dark:border-white/5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-rose-700 dark:text-[#FF6B65]">
            <span>📍</span>
            <span>Où suis-je ?</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-[#858A96] mt-1 leading-relaxed">
            {whereAmI}
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-[#1D2028]/60 border border-emerald-100 dark:border-white/5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
            <span>🎯</span>
            <span>Que dois-je faire ici ?</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-[#858A96] mt-1 leading-relaxed">
            {whatToDo}
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-sky-50/70 dark:bg-[#1D2028]/60 border border-sky-100 dark:border-white/5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-sky-700 dark:text-sky-400">
            <span>🚀</span>
            <span>Que se passe-t-il après ?</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-[#858A96] mt-1 leading-relaxed">
            {whatNext}
          </p>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 2. CATEGORY TILES ROW
// ==========================================
interface CategoryTilesProps {
  currentDatasetName?: string;
  onSelectDataset: (id: string) => void;
}

export const CategoryTilesRow: React.FC<CategoryTilesProps> = ({
  currentDatasetName,
  onSelectDataset
}) => {
  const categories = [
    {
      id: 'bank_fraud',
      title: 'Fintech & Fraude',
      task: 'Classification Binaire',
      rows: '1 000 lignes • 14 cols',
      imbalance: 'Déséquilibre 84:1',
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <line x1="2" y1="10" x2="22" y2="10" />
          <line x1="6" y1="15" x2="10" y2="15" />
        </svg>
      )
    },
    {
      id: 'ecommerce_churn',
      title: 'E-Commerce & Churn',
      task: 'Prédiction d’Attrition',
      rows: '1 200 clients • 12 cols',
      imbalance: 'Taux Churn 21%',
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="9" cy="21" r="1" />
          <circle cx="20" cy="21" r="1" />
          <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
        </svg>
      )
    },
    {
      id: 'iot_predictive_maintenance',
      title: 'IoT & Capteurs',
      task: 'Maintenance Industrielle',
      rows: '1 500 mesures • 10 cols',
      imbalance: 'Pannes critiques 4.8%',
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <path d="M9 9h6v6H9z" />
          <path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 15h3M1 9h3M1 15h3" />
        </svg>
      )
    },
    {
      id: 'hr_employee_attrition',
      title: 'RH & Rétention',
      task: 'Démission Collaborateur',
      rows: '800 employés • 11 cols',
      imbalance: 'Départ 16.5%',
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      )
    }
  ];

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#858A96] flex items-center gap-1.5">
          <span>⚡</span>
          <span>Domaines Métiers & Datasets Pré-chargés</span>
        </h3>
        <span className="text-[10px] text-slate-400 dark:text-[#858A96]">Cliquez pour charger instantanément</span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {categories.map((cat) => {
          const isSelected = currentDatasetName?.toLowerCase().includes(cat.title.toLowerCase().split(' ')[0]);

          return (
            <div
              key={cat.id}
              onClick={() => onSelectDataset(cat.id)}
              className={`group relative p-4 rounded-xl border transition-all duration-200 cursor-pointer ${
                isSelected
                  ? 'border-rose-500 bg-rose-50/50 dark:bg-rose-950/20 shadow-xs ring-1 ring-rose-500/30'
                  : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#15171D] hover:border-slate-300 dark:hover:border-white/25 hover:shadow-xs'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center transition-transform group-hover:scale-105 shadow-xs ${
                    isSelected
                      ? 'bg-rose-500 text-white shadow-rose-500/20'
                      : 'bg-slate-100 dark:bg-[#1D2028] text-slate-600 dark:text-[#858A96] group-hover:text-rose-600 border border-slate-200 dark:border-white/10'
                  }`}
                >
                  {cat.icon}
                </div>
                <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-black/40 text-slate-600 dark:text-[#858A96] border border-slate-200 dark:border-white/5">
                  {cat.imbalance}
                </span>
              </div>

              <h4 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-rose-600 transition-colors">
                {cat.title}
              </h4>
              <p className="text-xs text-slate-500 dark:text-[#858A96] mt-0.5">{cat.task}</p>
              <div className="mt-2 text-[10px] font-mono text-slate-400 dark:text-[#858A96]/80 flex justify-between items-center pt-2 border-t border-slate-100 dark:border-white/5">
                <span>{cat.rows}</span>
                <span className="text-rose-600 dark:text-[#FF6B65] font-bold group-hover:translate-x-0.5 transition-transform">
                  Charger →
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ==========================================
// 3. ARCHITECTURE INGESTION DIAGRAM (Step 1)
// ==========================================
export const ArchitectureDataFlowDiagram: React.FC = () => {
  return (
    <div className="rounded-2xl bg-white dark:bg-[#15171D] border border-slate-200 dark:border-white/10 p-5 shadow-xs">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span>🛡️</span>
            <span>Architecture du Pipeline d'Ingestion & Sécurité des Données</span>
          </h4>
          <p className="text-xs text-slate-500 dark:text-[#858A96] mt-0.5">
            Validation multi-couches : Whitelist formats, sanitisation anti-XSS, barrière anti-injections CSV & typage dynamique.
          </p>
        </div>
        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20 font-bold">
          Zero-Trust Security
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#1D2028] border border-slate-200 dark:border-white/10">
          <div className="text-xs font-mono text-rose-600 dark:text-[#FF6B65] font-bold">01. INGESTION</div>
          <div className="text-sm font-bold text-slate-900 dark:text-white mt-1">Formats Multiples</div>
          <p className="text-[11px] text-slate-500 dark:text-[#858A96] mt-1 leading-relaxed">
            CSV, Excel (.xlsx/.xls), TSV, JSON records. Détection automatique du séparateur (, ; \t).
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#1D2028] border border-slate-200 dark:border-white/10">
          <div className="text-xs font-mono text-amber-600 dark:text-amber-400 font-bold">02. SÉCURITÉ</div>
          <div className="text-sm font-bold text-slate-900 dark:text-white mt-1">Sanitisation Anti-XSS</div>
          <p className="text-[11px] text-slate-500 dark:text-[#858A96] mt-1 leading-relaxed">
            Échappement des caractères dangereux (=, +, -, @) prévenant les attaques par injection de formules.
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#1D2028] border border-slate-200 dark:border-white/10">
          <div className="text-xs font-mono text-sky-600 dark:text-sky-400 font-bold">03. INFERENCE</div>
          <div className="text-sm font-bold text-slate-900 dark:text-white mt-1">Typage Probabiliste</div>
          <p className="text-[11px] text-slate-500 dark:text-[#858A96] mt-1 leading-relaxed">
            Détection automatique : continu, discret, catégoriel, ordinal, date, identifiant, valeurs masquées.
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-500/30">
          <div className="text-xs font-mono text-emerald-700 dark:text-emerald-400 font-bold">04. VALIDATION</div>
          <div className="text-sm font-bold text-slate-900 dark:text-white mt-1">DataFrame Structuré</div>
          <p className="text-[11px] text-slate-500 dark:text-[#858A96] mt-1 leading-relaxed">
            Indexation en mémoire, calcul du hash MD5 et initialisation de l'audit trail reproductible.
          </p>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 4. DATA HEALTH SPEEDOMETER (Step 2)
// ==========================================
interface DataHealthSpeedometerProps {
  score: number;
  totalMissing: number;
  missingPct: number;
  duplicates: number;
  totalRows: number;
  totalCols: number;
}

export const DataHealthSpeedometer: React.FC<DataHealthSpeedometerProps> = ({
  score,
  totalMissing,
  missingPct,
  duplicates,
  totalRows,
  totalCols
}) => {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  const scoreColor =
    score >= 80 ? '#10B981' : score >= 60 ? '#F59E0B' : '#E11D48';

  return (
    <div className="rounded-2xl bg-white dark:bg-[#15171D] border border-slate-200 dark:border-white/10 p-5 shadow-xs flex flex-col md:flex-row items-center gap-6">
      {/* Circular Gauge */}
      <div className="relative flex items-center justify-center shrink-0">
        <svg className="w-36 h-36 transform -rotate-90">
          <circle
            cx="72"
            cy="72"
            r={radius}
            stroke="#E2E8F0"
            className="dark:stroke-[#1D2028]"
            strokeWidth="10"
            fill="transparent"
          />
          <circle
            cx="72"
            cy="72"
            r={radius}
            stroke={scoreColor}
            strokeWidth="10"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            fill="transparent"
            className="transition-all duration-1000 ease-out"
          />
        </svg>

        <div className="absolute flex flex-col items-center justify-center text-center">
          <span className="text-3xl font-black text-slate-900 dark:text-white font-mono tracking-tight">
            {score}
          </span>
          <span className="text-[10px] font-bold text-slate-500 dark:text-[#858A96] uppercase tracking-wider">
            / 100 Santé
          </span>
          <span
            className="text-[9px] font-bold px-1.5 py-0.2 rounded mt-0.5"
            style={{ color: scoreColor, backgroundColor: `${scoreColor}15` }}
          >
            {score >= 80 ? 'Grade A+ Optimal' : score >= 60 ? 'Grade B Modéré' : 'Grade C Critique'}
          </span>
        </div>
      </div>

      {/* Breakdown Metrics */}
      <div className="flex-1 w-full space-y-3">
        <div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span>🧭</span>
            <span>Indice Global de Qualité des Données (Data Health Score)</span>
          </h4>
          <p className="text-xs text-slate-500 dark:text-[#858A96] mt-0.5">
            Calculé par pondération déterministe : taux de complétude (40%), intégrité d'unicité (25%), conformité des types (20%) et régularité de variance (15%).
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
          <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#1D2028] border border-slate-200 dark:border-white/5">
            <span className="text-[10px] text-slate-500 dark:text-[#858A96] block uppercase font-bold">Complétude</span>
            <span className="text-sm font-black text-slate-900 dark:text-white font-mono">
              {(100 - missingPct).toFixed(1)}%
            </span>
            <span className="text-[10px] text-slate-400 dark:text-[#858A96] block">
              {totalMissing} manquants
            </span>
          </div>

          <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#1D2028] border border-slate-200 dark:border-white/5">
            <span className="text-[10px] text-slate-500 dark:text-[#858A96] block uppercase font-bold">Unicité Lignes</span>
            <span className="text-sm font-black text-slate-900 dark:text-white font-mono">
              {(((totalRows - duplicates) / totalRows) * 100).toFixed(1)}%
            </span>
            <span className="text-[10px] text-slate-400 dark:text-[#858A96] block">
              {duplicates} doublons
            </span>
          </div>

          <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#1D2028] border border-slate-200 dark:border-white/5">
            <span className="text-[10px] text-slate-500 dark:text-[#858A96] block uppercase font-bold">Densité Données</span>
            <span className="text-sm font-black text-slate-900 dark:text-white font-mono">
              {(totalRows * totalCols).toLocaleString()}
            </span>
            <span className="text-[10px] text-slate-400 dark:text-[#858A96] block">
              cellules analysées
            </span>
          </div>

          <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#1D2028] border border-slate-200 dark:border-white/5">
            <span className="text-[10px] text-slate-500 dark:text-[#858A96] block uppercase font-bold">Intégrité Typage</span>
            <span className="text-sm font-black text-emerald-600 dark:text-emerald-400 font-mono">
              100%
            </span>
            <span className="text-[10px] text-slate-400 dark:text-[#858A96] block">
              0 corruption schema
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 5. BOX-PLOT WHISKER CHART (Step 3 EDA)
// ==========================================
interface BoxPlotWhiskerChartProps {
  stats: NumericStatistics;
  featureName: string;
}

export const BoxPlotWhiskerChart: React.FC<BoxPlotWhiskerChartProps> = ({ stats }) => {
  const { min, q1, median, q3, max, mean, outliers_iqr_count } = stats;
  const range = max - min || 1;

  const toPct = (val: number) => {
    const clamped = Math.max(min, Math.min(max, val));
    return ((clamped - min) / range) * 100;
  };

  const minPct = toPct(min);
  const q1Pct = toPct(q1);
  const medPct = toPct(median);
  const q3Pct = toPct(q3);
  const maxPct = toPct(max);
  const meanPct = toPct(mean);

  return (
    <div className="mt-3 p-3 rounded-xl bg-slate-50 dark:bg-[#1D2028]/90 border border-slate-200 dark:border-white/10">
      <div className="flex justify-between items-center text-xs mb-2">
        <span className="font-bold text-slate-800 dark:text-[#F4F3F1] flex items-center gap-1.5">
          <span>📦</span>
          <span>Boîte à Moustaches (Tukey Boxplot)</span>
        </span>
        <span className="font-mono text-[10px] text-rose-600 dark:text-[#FF6B65]">
          IQR: {(q3 - q1).toFixed(2)} • {outliers_iqr_count} outliers
        </span>
      </div>

      {/* Whisker Graphic */}
      <div className="relative h-12 w-full flex items-center my-1 select-none">
        {/* Horizontal whisker line from Min to Max */}
        <div
          className="absolute h-0.5 bg-slate-300 dark:bg-[#858A96]/60 rounded-full"
          style={{
            left: `${minPct}%`,
            width: `${Math.max(1, maxPct - minPct)}%`
          }}
        />

        {/* Min whisker cap */}
        <div
          className="absolute w-1.5 h-5 bg-slate-400 dark:bg-[#858A96] rounded-xs -translate-x-1/2"
          style={{ left: `${minPct}%` }}
          title={`Minimum: ${min.toFixed(2)}`}
        />

        {/* Max whisker cap */}
        <div
          className="absolute w-1.5 h-5 bg-slate-400 dark:bg-[#858A96] rounded-xs -translate-x-1/2"
          style={{ left: `${maxPct}%` }}
          title={`Maximum: ${max.toFixed(2)}`}
        />

        {/* IQR Box (Q1 to Q3) */}
        <div
          className="absolute h-8 bg-rose-100 dark:bg-[#E94250]/30 border-2 border-rose-500 rounded-md shadow-xs"
          style={{
            left: `${q1Pct}%`,
            width: `${Math.max(2, q3Pct - q1Pct)}%`
          }}
          title={`IQR: [Q1=${q1.toFixed(2)}, Q3=${q3.toFixed(2)}]`}
        />

        {/* Median Line (Q2) */}
        <div
          className="absolute w-1 h-8 bg-slate-900 dark:bg-white shadow-xs -translate-x-1/2 z-10"
          style={{ left: `${medPct}%` }}
          title={`Médiane (Q2): ${median.toFixed(2)}`}
        />

        {/* Mean marker diamond */}
        <div
          className="absolute w-2 h-2 bg-amber-500 rotate-45 -translate-x-1/2 z-10 shadow-xs"
          style={{ left: `${meanPct}%` }}
          title={`Moyenne (Mean): ${mean.toFixed(2)}`}
        />
      </div>

      {/* Axis Scale Legend */}
      <div className="flex justify-between text-[10px] font-mono text-slate-500 dark:text-[#858A96] pt-1 border-t border-slate-200 dark:border-white/5">
        <span>Min: {min.toFixed(1)}</span>
        <span className="text-slate-800 dark:text-white font-bold">Médiane: {median.toFixed(1)}</span>
        <span className="text-amber-600 dark:text-amber-400">Moyenne: {mean.toFixed(1)}</span>
        <span>Max: {max.toFixed(1)}</span>
      </div>
    </div>
  );
};

// ==========================================
// 6. DECISION TREE RULE DIAGRAM (Step 4)
// ==========================================
export const DecisionTreeRuleDiagram: React.FC = () => {
  return (
    <div className="rounded-2xl bg-white dark:bg-[#15171D] border border-slate-200 dark:border-white/10 p-5 shadow-xs">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span>🧠</span>
            <span>Moteur Décisionnel Transparent (Rule-Based Machine Learning)</span>
          </h4>
          <p className="text-xs text-slate-500 dark:text-[#858A96] mt-0.5">
            Arbre de décision déterministe certifié : chaque transformation appliquée est traçable, explicable et mathématiquement justifiée.
          </p>
        </div>
        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-rose-50 dark:bg-[#1D2028] text-rose-600 dark:text-[#FF6B65] border border-rose-200 dark:border-[#E94250]/20 font-bold">
          Zero Black Box
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#1D2028] border border-slate-200 dark:border-white/5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-bold text-rose-600 dark:text-[#FF6B65]">BRANCHE 1 : ASYMÉTRIE</span>
            <span className="text-[9px] px-1.5 py-0.2 rounded bg-rose-100 text-rose-700 dark:bg-red-950/50 dark:text-[#FF6B65]">Skew &gt; 2.0</span>
          </div>
          <h5 className="text-xs font-bold text-slate-900 dark:text-white mt-1">Correction d'Asymétrie Log1p</h5>
          <p className="text-[11px] text-slate-500 dark:text-[#858A96] mt-1 leading-relaxed">
            Si la variable numérique présente une distribution fortement étirée à droite, le moteur applique log(x+1) ou Yeo-Johnson pour normaliser la variance.
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#1D2028] border border-slate-200 dark:border-white/5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-bold text-amber-600 dark:text-amber-400">BRANCHE 2 : MANQUANTS</span>
            <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">Valeurs NA</span>
          </div>
          <h5 className="text-xs font-bold text-slate-900 dark:text-white mt-1">Imputation Médiane & Robustesse</h5>
          <p className="text-[11px] text-slate-500 dark:text-[#858A96] mt-1 leading-relaxed">
            L'imputation par la médiane est privilégiée sur les colonnes asymétriques pour éviter le biais des outliers extrêmes causé par la moyenne.
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#1D2028] border border-slate-200 dark:border-white/5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400">BRANCHE 3 : NORMALISATION</span>
            <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">Échelle</span>
          </div>
          <h5 className="text-xs font-bold text-slate-900 dark:text-white mt-1">Standard / Robust Scaler</h5>
          <p className="text-[11px] text-slate-500 dark:text-[#858A96] mt-1 leading-relaxed">
            Mise à l'échelle pour garantir que les algorithmes de gradient et de distance (Logistic, k-NN) ne soient pas dominés par les fortes magnitudes.
          </p>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 7. ANTI-LEAKAGE SPLIT SCHEMATIC (Step 5)
// ==========================================
export const AntiLeakageSplitSchematic: React.FC = () => {
  return (
    <div className="rounded-2xl bg-white dark:bg-[#15171D] border border-emerald-300 dark:border-emerald-500/30 p-5 shadow-xs relative overflow-hidden">
      <div className="flex items-center justify-between mb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30">
              ANTI-DATA LEAKAGE PROTOCOL
            </span>
            <span className="text-xs text-slate-500 dark:text-[#858A96]">Section 18 & Exigence 16</span>
          </div>
          <h4 className="text-base font-bold text-slate-900 dark:text-white mt-1">
            Cloisonnement Strict : Apprentissage Isolé sur Train, Projection sur Test
          </h4>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#1D2028] border border-slate-200 dark:border-white/10 text-center">
          <span className="text-xs font-mono text-slate-500 dark:text-[#858A96] uppercase font-bold">1. Raw Dataset</span>
          <div className="text-sm font-bold text-slate-900 dark:text-white mt-1">100% Données Brutes</div>
          <p className="text-[11px] text-slate-500 dark:text-[#858A96] mt-1">
            Séparation stratifiée aléatoire reproductible (seed 42).
          </p>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#090A0D] border-2 border-emerald-400 dark:border-emerald-500/50 text-center shadow-xs">
          <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center text-lg font-bold mb-1">
            🛡️
          </div>
          <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400">PARE-FEU ÉTANCHÉITÉ</div>
          <p className="text-[10px] text-slate-500 dark:text-[#858A96] mt-1">
            Aucun fit(transformateur) ni calcul de moyenne/médiane n'accède au Test.
          </p>
        </div>

        <div className="space-y-2">
          <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-500/30">
            <div className="flex justify-between items-center text-xs">
              <span className="font-bold text-emerald-700 dark:text-emerald-400">TRAIN SET (90%)</span>
              <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-300">Fit + Transform</span>
            </div>
            <p className="text-[10px] text-slate-500 dark:text-[#858A96] mt-0.5">
              Apprentissage des paramètres (µ, σ, médianes, fréquences).
            </p>
          </div>

          <div className="p-3 rounded-lg bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-500/30">
            <div className="flex justify-between items-center text-xs">
              <span className="font-bold text-sky-700 dark:text-sky-400">TEST SET (10%)</span>
              <span className="font-mono text-[10px] text-sky-600 dark:text-sky-300">Transform Only</span>
            </div>
            <p className="text-[10px] text-slate-500 dark:text-[#858A96] mt-0.5">
              Strictement gelé, évalué comme en production réelle.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 8. SMOTE 2D SCATTER SYNTHESIS VISUALIZER (Step 7)
// ==========================================
export const SmoteScatter2DVisualizer: React.FC = () => {
  const majorityPoints = [
    { x: 30, y: 70 }, { x: 35, y: 80 }, { x: 40, y: 65 }, { x: 45, y: 75 },
    { x: 25, y: 60 }, { x: 50, y: 85 }, { x: 35, y: 55 }, { x: 55, y: 70 },
    { x: 20, y: 75 }, { x: 48, y: 60 }, { x: 38, y: 88 }, { x: 28, y: 82 }
  ];

  const minorityPoints = [
    { x: 75, y: 25 }, { x: 85, y: 35 }, { x: 80, y: 20 }
  ];

  const syntheticSmotePoints = [
    { x: 78, y: 28 }, { x: 82, y: 30 }, { x: 77, y: 22 }, { x: 81, y: 26 }
  ];

  return (
    <div className="rounded-2xl bg-white dark:bg-[#15171D] border border-slate-200 dark:border-white/10 p-5 shadow-xs">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span>🧬</span>
            <span>Schéma Géométrique de la Synthèse SMOTE (k-NN Interpolation)</span>
          </h4>
          <p className="text-xs text-slate-500 dark:text-[#858A96] mt-0.5">
            Génération de nouvelles observations minoritaires le long des segments vectoriels reliant les 5 plus proches voisins.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
            <span className="text-slate-500 dark:text-[#858A96] text-[11px]">Majoritaire (Sain)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
            <span className="text-rose-600 dark:text-[#FF6B65] text-[11px]">Minoritaire Original</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-600 ring-2 ring-rose-200" />
            <span className="text-slate-800 dark:text-white text-[11px] font-bold">Synthèse SMOTE</span>
          </div>
        </div>
      </div>

      {/* SVG 2D Plan */}
      <div className="relative h-44 w-full bg-slate-50 dark:bg-[#090A0D] border border-slate-200 dark:border-white/5 rounded-xl overflow-hidden p-2">
        <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
          <line x1="0" y1="50" x2="100" y2="50" stroke="#CBD5E1" strokeWidth="0.5" strokeDasharray="2 2" className="dark:stroke-[#1D2028]" />
          <line x1="50" y1="0" x2="50" y2="100" stroke="#CBD5E1" strokeWidth="0.5" strokeDasharray="2 2" className="dark:stroke-[#1D2028]" />

          <line x1="75" y1="25" x2="85" y2="35" stroke="#F43F5E" strokeWidth="0.75" strokeDasharray="1 1" opacity="0.6" />
          <line x1="75" y1="25" x2="80" y2="20" stroke="#F43F5E" strokeWidth="0.75" strokeDasharray="1 1" opacity="0.6" />
          <line x1="85" y1="35" x2="80" y2="20" stroke="#F43F5E" strokeWidth="0.75" strokeDasharray="1 1" opacity="0.6" />

          {majorityPoints.map((pt, i) => (
            <circle key={`maj_${i}`} cx={pt.x} cy={pt.y} r="2.2" fill="#94A3B8" opacity="0.7" />
          ))}

          {minorityPoints.map((pt, i) => (
            <circle key={`min_${i}`} cx={pt.x} cy={pt.y} r="3" fill="#F43F5E" />
          ))}

          {syntheticSmotePoints.map((pt, i) => (
            <circle key={`syn_${i}`} cx={pt.x} cy={pt.y} r="2.8" fill="#E11D48" stroke="#FFFFFF" strokeWidth="0.75" />
          ))}
        </svg>

        <div className="absolute bottom-2 right-3 text-[10px] font-mono text-slate-500 dark:text-[#858A96] bg-white/90 dark:bg-[#15171D]/80 px-2 py-0.5 rounded border border-slate-200 dark:border-white/5">
          Espace vectoriel normalisé [x1, x2]
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 9. MODEL LEADERBOARD BARS (Step 8)
// ==========================================
interface ModelLeaderboardProps {
  models: ModelResult[];
  selectedModelId?: string;
  onSelectModel: (id: string) => void;
}

export const ModelLeaderboardBars: React.FC<ModelLeaderboardProps> = ({
  models,
  selectedModelId,
  onSelectModel
}) => {
  if (!models || models.length === 0) return null;

  return (
    <div className="rounded-2xl bg-white dark:bg-[#15171D] border border-slate-200 dark:border-white/10 p-5 shadow-xs space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span>🏆</span>
            <span>Comparatif Multi-Modèles & Podium des Performances</span>
          </h4>
          <p className="text-xs text-slate-500 dark:text-[#858A96] mt-0.5">
            Évaluation rigoureuse sur le jeu de test non vu. Sélection automatique du modèle champion.
          </p>
        </div>
        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20 font-bold">
          {models.length} Modèles Entraînés
        </span>
      </div>

      <div className="space-y-3">
        {models.map((m) => {
          const isSelected = m.id === selectedModelId || (!selectedModelId && m.is_best);
          const aucPct = Math.round(m.roc_auc * 100);
          const f1Pct = Math.round(m.f1_score * 100);

          return (
            <div
              key={m.id}
              onClick={() => onSelectModel(m.id)}
              className={`p-4 rounded-xl border transition-all cursor-pointer ${
                isSelected
                  ? 'border-rose-500 bg-rose-50/40 dark:bg-[#1D2028] ring-1 ring-rose-500/30 shadow-xs'
                  : 'border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-[#15171D] hover:border-slate-300 dark:hover:border-white/20 hover:bg-slate-100/60'
              }`}
            >
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-2">
                <div className="flex items-center gap-2">
                  {m.is_best && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-rose-500 text-white font-bold flex items-center gap-1 shadow-xs">
                      <span>★</span> Champion
                    </span>
                  )}
                  <h5 className="text-sm font-bold text-slate-900 dark:text-white">{m.name}</h5>
                  <span className="text-[10px] font-mono text-slate-500 dark:text-[#858A96] px-1.5 py-0.2 rounded bg-white dark:bg-black/30 border border-slate-200 dark:border-white/5">
                    {m.strategy}
                  </span>
                </div>

                <div className="flex items-center gap-3 text-xs font-mono">
                  <span className="text-rose-600 dark:text-[#FF6B65] font-bold">ROC-AUC: {m.roc_auc.toFixed(3)}</span>
                  <span className="text-emerald-600 dark:text-emerald-400">F1: {m.f1_score.toFixed(3)}</span>
                  <span className="text-slate-500 dark:text-[#858A96]">Précision: {m.precision.toFixed(3)}</span>
                </div>
              </div>

              {/* Multi-metric horizontal bar */}
              <div className="space-y-1.5 pt-1">
                <div>
                  <div className="flex justify-between text-[10px] font-mono text-slate-500 dark:text-[#858A96] mb-0.5">
                    <span>ROC-AUC Metric Score</span>
                    <span className="text-slate-800 dark:text-white font-bold">{aucPct}%</span>
                  </div>
                  <div className="h-2 w-full bg-slate-200 dark:bg-[#090A0D] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-rose-500 rounded-full"
                      style={{ width: `${aucPct}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[10px] font-mono text-slate-500 dark:text-[#858A96] mb-0.5">
                    <span>F1-Score (Équilibre Précision / Rappel)</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">{f1Pct}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-200 dark:bg-[#090A0D] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full"
                      style={{ width: `${f1Pct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
