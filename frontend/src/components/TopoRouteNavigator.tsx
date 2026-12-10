/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { DatasetState } from '../types/data';

interface TopoRouteNavigatorProps {
  currentStep: number;
  onSelectStep: (step: number) => void;
  datasetState: DatasetState | null;
}

export interface StepMilestone {
  num: number;
  id: string;
  shortLabel: string;
  fullTitle: string;
  tagline: string;
  metricBadge: (state: DatasetState | null) => string;
  icon: string;
  statusColor: string;
}

export const MILESTONES: StepMilestone[] = [
  {
    num: 1,
    id: 'ingestion',
    shortLabel: 'Ingestion',
    fullTitle: '01. Ingestion Universelle',
    tagline: 'Formats CSV, XLSX, TSV, JSON & Validation XSS',
    metricBadge: (s) => (s ? `${s.file_format} • ${s.total_rows} rows` : 'Prêt'),
    icon: '📂',
    statusColor: '#E11D48'
  },
  {
    num: 2,
    id: 'profiling',
    shortLabel: 'Profiling',
    fullTitle: '02. Data Profiling & Health',
    tagline: 'Audit de complétude, doublons et score global',
    metricBadge: (s) => (s ? `${s.quality_score}/100 Qualité` : '0/100'),
    icon: '🧭',
    statusColor: '#10B981'
  },
  {
    num: 3,
    id: 'eda',
    shortLabel: 'EDA Whisker',
    fullTitle: '03. Exploration EDA & Boîtes',
    tagline: 'Distributions, quantiles et boîtes à moustaches',
    metricBadge: (s) => (s ? `${s.headers.length} Features` : '0 col'),
    icon: '📊',
    statusColor: '#0284C7'
  },
  {
    num: 4,
    id: 'recommendations',
    shortLabel: 'Règles AI',
    fullTitle: '04. Recommandations Intelligentes',
    tagline: 'Arbre de décision rule-based transparent',
    metricBadge: (s) => {
      if (!s) return 'En attente';
      const applied = Object.values(s.features).filter((f) => f.user_decision.status === 'accepted' || f.user_decision.status === 'applied').length;
      return `${applied}/${s.headers.length} Règles Validées`;
    },
    icon: '🧠',
    statusColor: '#8B5CF6'
  },
  {
    num: 5,
    id: 'preprocessing',
    shortLabel: 'Anti-Leak Split',
    fullTitle: '05. Pipeline & Split Protégé',
    tagline: 'Train/Test split strict avant tout fit de transformateur',
    metricBadge: (s) => (s ? `${Math.round(s.train_split * 100)}% Train / ${Math.round(s.test_split * 100)}% Test` : '90/10'),
    icon: '🛡️',
    statusColor: '#F59E0B'
  },
  {
    num: 6,
    id: 'morph',
    shortLabel: 'Avant / Après',
    fullTitle: '06. Morphing Avant / Après',
    tagline: 'Comparaison différentielle des distributions transformées',
    metricBadge: (s) => (s?.processed_train_data ? '✓ 0 Valeurs Manquantes' : 'Non exécuté'),
    icon: '⚡',
    statusColor: '#EC4899'
  },
  {
    num: 7,
    id: 'smote',
    shortLabel: 'SMOTE Resample',
    fullTitle: '07. Synthèse SMOTE / SMOTE-NC',
    tagline: 'Rééquilibrage k-NN sur Train uniquement (Anti-Leakage)',
    metricBadge: (s) => (s?.smote_result ? `+${s.smote_result.synthetic_samples_created} Synthétiques` : 'Ratio 1:1'),
    icon: '🧬',
    statusColor: '#E11D48'
  },
  {
    num: 8,
    id: 'models',
    shortLabel: 'Tournoi ML',
    fullTitle: '08. Tournoi des Modèles ML',
    tagline: 'Random Forest, Gradient Boosting, Régression Logistique',
    metricBadge: (s) => {
      const best = s?.models?.find((m) => m.is_best);
      return best ? `Meilleur: ${best.name} (AUC: ${best.roc_auc.toFixed(3)})` : '5 Modèles';
    },
    icon: '🏆',
    statusColor: '#E11D48'
  },
  {
    num: 9,
    id: 'confusion',
    shortLabel: 'Matrice',
    fullTitle: '09. Matrice de Confusion Test',
    tagline: 'Mesure des Faux Positifs, Faux Négatifs & seuil optimal',
    metricBadge: (s) => {
      const best = s?.models?.find((m) => m.is_best);
      return best?.confusion_matrix ? `Test N=${best.confusion_matrix.total_samples}` : 'Évaluation';
    },
    icon: '🎯',
    statusColor: '#10B981'
  },
  {
    num: 10,
    id: 'manifold',
    shortLabel: 'Espace 3D',
    fullTitle: '10. Espace Latent 3D Manifold',
    tagline: 'Projection Three.js PCA & clusters de décision',
    metricBadge: () => 'WebGL 3D Live',
    icon: '🌐',
    statusColor: '#6366F1'
  },
  {
    num: 11,
    id: 'api',
    shortLabel: 'API Simulator',
    fullTitle: '11. Simulateur API Inférence',
    tagline: 'Pipeline unitaire temps réel & payload JSON REST',
    metricBadge: () => 'Latence < 5ms',
    icon: '⚡',
    statusColor: '#0D9488'
  },
  {
    num: 12,
    id: 'export',
    shortLabel: 'Exports & Audit',
    fullTitle: '12. Export & Rapports Certifiés',
    tagline: 'CSV, Excel multi-feuilles, script Python & Audit HTML',
    metricBadge: () => '4 Formats Prêts',
    icon: '📦',
    statusColor: '#F59E0B'
  }
];

export const TopoRouteNavigator: React.FC<TopoRouteNavigatorProps> = ({
  currentStep,
  onSelectStep,
  datasetState
}) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(false);

  const activeMilestone = MILESTONES.find((m) => m.num === currentStep) || MILESTONES[0];
  const progressPercent = Math.round((currentStep / MILESTONES.length) * 100);

  return (
    <div className="relative w-full border-b border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#090A0D] text-slate-800 dark:text-[#F4F3F1] select-none transition-colors duration-200">
      {/* Topographic Route Banner - Compact View */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4">
        {/* Left: Journey Milestone indicator */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative flex items-center justify-center">
            {/* Glowing Map Pin with ripple */}
            <div className="w-9 h-9 rounded-xl bg-rose-500 text-white flex items-center justify-center shadow-md shadow-rose-500/25 ring-2 ring-rose-200 dark:ring-white/20">
              <span className="text-sm font-black">{activeMilestone.icon}</span>
            </div>
            <span className="absolute -top-1 -right-1 flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-500"></span>
            </span>
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black tracking-tight text-slate-900 dark:text-white uppercase font-mono">
                Étape {currentStep.toString().padStart(2, '0')} / 12
              </span>
              <span className="hidden sm:inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 dark:bg-[#1D2028] text-rose-600 dark:text-[#FF6B65] border border-rose-200 dark:border-[#E94250]/20 font-mono">
                {activeMilestone.metricBadge(datasetState)}
              </span>
            </div>
            <div className="text-xs text-slate-500 dark:text-[#858A96] truncate max-w-xs sm:max-w-md">
              <strong className="text-slate-800 dark:text-[#F4F3F1] font-semibold">{activeMilestone.shortLabel}</strong> : {activeMilestone.tagline}
            </div>
          </div>
        </div>

        {/* Center: Mini Progress Trail (Desktop) */}
        <div className="hidden lg:flex items-center gap-2 flex-1 max-w-md mx-4">
          <div className="w-full bg-slate-100 dark:bg-[#1D2028] h-2 rounded-full overflow-hidden p-0.5 border border-slate-200 dark:border-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-emerald-500 transition-all duration-500 shadow-xs"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <span className="text-[10px] font-mono font-bold text-slate-500 dark:text-[#858A96] shrink-0">
            {progressPercent}%
          </span>
        </div>

        {/* Right: Route Controls & Quick Stepper */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => onSelectStep(Math.max(1, currentStep - 1))}
            disabled={currentStep === 1}
            className="p-1.5 px-2.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#15171D] text-slate-600 dark:text-[#858A96] hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-white/5 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer text-xs font-semibold"
            title="Étape Précédente"
          >
            ← Précédent
          </button>
          <button
            onClick={() => onSelectStep(Math.min(12, currentStep + 1))}
            disabled={currentStep === 12}
            className="px-3.5 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-600 text-white font-bold shadow-sm shadow-rose-500/20 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer text-xs flex items-center gap-1"
            title="Étape Suivante"
          >
            <span>Suivant</span>
            <span>→</span>
          </button>
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              isExpanded
                ? 'bg-rose-50 dark:bg-[#E94250]/20 border-rose-300 dark:border-[#E94250] text-rose-600 dark:text-[#FF6B65]'
                : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#15171D] text-slate-600 dark:text-[#858A96] hover:text-slate-900 dark:hover:text-white hover:bg-slate-50'
            }`}
            title="Afficher la carte topographique du pipeline"
          >
            <span>🗺️</span>
            <span className="hidden sm:inline">Carte Itinéraire</span>
            <span className="text-[10px]">{isExpanded ? '▲' : '▼'}</span>
          </button>
        </div>
      </div>

      {/* Expanded Clean Topographic Trail Map */}
      {isExpanded && (
        <div className="relative border-t border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#090A0D] p-6 overflow-hidden">
          {/* Topographic Contour SVG Background Pattern */}
          <div className="absolute inset-0 opacity-20 pointer-events-none">
            <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <pattern id="topoPattern" width="400" height="200" patternUnits="userSpaceOnUse">
                  <path
                    d="M0,50 Q100,20 200,60 T400,40 M0,90 Q120,60 220,110 T400,80 M0,130 Q80,160 200,120 T400,140 M0,170 Q140,140 240,180 T400,160"
                    fill="none"
                    stroke="#E11D48"
                    strokeWidth="1"
                    strokeDasharray="2 3"
                  />
                  <path
                    d="M20,20 Q80,70 180,40 T380,30 M40,180 Q160,110 260,160 T360,190"
                    fill="none"
                    stroke="#94A3B8"
                    strokeWidth="0.75"
                  />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#topoPattern)" />
            </svg>
          </div>

          <div className="relative max-w-7xl mx-auto">
            {/* Topographic Header with Clean Stat Block */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 mb-6">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold font-mono tracking-widest text-rose-600 dark:text-[#FF6B65] uppercase px-2 py-0.5 rounded bg-rose-50 dark:bg-[#1D2028] border border-rose-200 dark:border-[#E94250]/20">
                    Itinéraire Topologique SmartPrep AI
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-[#858A96] font-mono">
                    GPS Pipeline Data Science
                  </span>
                </div>
                <h3 className="text-xl font-black text-slate-900 dark:text-white tracking-tight mt-1">
                  Parcours de Préparation & Validation sans Fuite de Données
                </h3>
                <p className="text-xs text-slate-600 dark:text-[#858A96] mt-0.5 max-w-2xl">
                  Chaque checkpoint valide un jalon critique du TP : Ingestion universelle, split anti-leakage, SMOTE sur train, tournoi multi-modèles et génération de rapports certifiés.
                </p>
              </div>

              {/* Stat block */}
              <div className="flex items-center gap-4 bg-white dark:bg-[#15171D] border border-slate-200 dark:border-white/10 p-3 rounded-2xl shadow-sm shrink-0">
                <div>
                  <div className="flex items-center gap-1.5 text-2xl font-black text-slate-900 dark:text-white font-mono">
                    <span className="text-rose-600 dark:text-[#FF6B65]">12</span>
                    <span className="text-xs text-slate-500 dark:text-[#858A96] font-sans font-medium">Jalons</span>
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-[#858A96] uppercase font-bold tracking-wider">
                    Pipeline Complet
                  </div>
                </div>

                <div className="h-8 w-px bg-slate-200 dark:bg-white/10" />

                {/* Avatar / Feature Stack */}
                <div className="flex items-center">
                  <div className="flex -space-x-2">
                    <div className="w-7 h-7 rounded-full bg-rose-500 text-[10px] font-bold flex items-center justify-center text-white ring-2 ring-white dark:ring-[#15171D]">
                      DS
                    </div>
                    <div className="w-7 h-7 rounded-full bg-amber-500 text-[10px] font-bold flex items-center justify-center text-white ring-2 ring-white dark:ring-[#15171D]">
                      ML
                    </div>
                    <div className="w-7 h-7 rounded-full bg-emerald-500 text-[10px] font-bold flex items-center justify-center text-white ring-2 ring-white dark:ring-[#15171D]">
                      ✓
                    </div>
                  </div>
                  <span className="ml-2 text-[10px] font-semibold text-slate-600 dark:text-[#858A96]">
                    +{datasetState?.headers.length || 14} Features
                  </span>
                </div>
              </div>
            </div>

            {/* Winding Neon Trail SVG Map */}
            <div className="relative w-full py-4 overflow-x-auto">
              <div className="min-w-[900px] relative">
                {/* Visual SVG Spline connecting all 12 checkpoints */}
                <svg className="w-full h-24 overflow-visible" viewBox="0 0 900 80">
                  <defs>
                    <linearGradient id="routeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#E11D48" />
                      <stop offset="50%" stopColor="#F43F5E" />
                      <stop offset="100%" stopColor="#10B981" />
                    </linearGradient>
                  </defs>

                  {/* Curving Trail Spline */}
                  <path
                    d="M 35 40 Q 115 10, 195 40 T 355 40 T 515 40 T 675 40 T 835 40"
                    fill="none"
                    stroke="#E2E8F0"
                    strokeWidth="6"
                    strokeLinecap="round"
                    className="dark:stroke-[#1D2028]"
                  />
                  <path
                    d={`M 35 40 Q 115 10, 195 40 T 355 40 T 515 40 T 675 40 T 835 40`}
                    fill="none"
                    stroke="url(#routeGradient)"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeDasharray="900"
                    strokeDashoffset={900 - (progressPercent / 100) * 850}
                    className="transition-all duration-700 ease-out"
                  />
                </svg>

                {/* Milestones Checkpoint Nodes */}
                <div className="absolute inset-0 flex items-center justify-between px-3">
                  {MILESTONES.map((m) => {
                    const isActive = m.num === currentStep;
                    const isCompleted = m.num < currentStep;

                    return (
                      <div
                        key={m.num}
                        onClick={() => onSelectStep(m.num)}
                        className="group relative flex flex-col items-center cursor-pointer -mt-6"
                        style={{ width: `${100 / 12}%` }}
                      >
                        {/* Interactive Callout Pin when active */}
                        {isActive && (
                          <div className="absolute -top-12 z-20 animate-bounce">
                            <div className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-bold shadow-md shadow-rose-600/30 whitespace-nowrap flex items-center gap-1">
                              <span>📍</span>
                              <span>{m.shortLabel}</span>
                              <span className="bg-black/20 px-1 py-0.2 rounded text-[9px] font-mono">
                                ★ {m.num}/12
                              </span>
                            </div>
                            <div className="w-2 h-2 bg-rose-600 rotate-45 mx-auto -mt-1 shadow-sm"></div>
                          </div>
                        )}

                        {/* Waypoint Glowing Circle */}
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-200 border ${
                            isActive
                              ? 'bg-rose-500 text-white border-white scale-125 shadow-md shadow-rose-500/40 ring-4 ring-rose-200 dark:ring-rose-950'
                              : isCompleted
                              ? 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/50 hover:scale-110'
                              : 'bg-white dark:bg-[#15171D] text-slate-400 dark:text-[#858A96] border-slate-200 dark:border-white/10 hover:border-slate-400 hover:text-slate-700'
                          }`}
                        >
                          {isCompleted ? '✓' : m.num}
                        </div>

                        {/* Step Label Under Waypoint */}
                        <div className="mt-2 text-center">
                          <span
                            className={`text-[10px] font-bold block truncate max-w-[65px] transition-colors ${
                              isActive
                                ? 'text-rose-600 dark:text-[#FF6B65]'
                                : isCompleted
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-slate-500 dark:text-[#858A96] group-hover:text-slate-800'
                            }`}
                          >
                            {m.shortLabel}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Quick Milestone Detail Drawer */}
            <div className="mt-4 p-4 rounded-xl bg-white dark:bg-[#15171D] border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-50 dark:bg-[#1D2028] border border-slate-200 dark:border-white/10 flex items-center justify-center text-xl">
                  {activeMilestone.icon}
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {activeMilestone.fullTitle}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-[#858A96]">
                    {activeMilestone.tagline}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 dark:text-[#858A96]">Statut du Jalon :</span>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-[#1D2028] text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20 text-xs font-mono font-bold">
                  {activeMilestone.metricBadge(datasetState)}
                </span>
                <button
                  onClick={() => setIsExpanded(false)}
                  className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-xs text-slate-600 dark:text-[#858A96] transition-colors cursor-pointer"
                >
                  Replier la Carte ▲
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
