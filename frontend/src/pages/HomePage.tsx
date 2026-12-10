/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  ArrowRight, Upload, Sparkles, CheckCircle2, Database, Search,
  SlidersHorizontal, LayoutDashboard, ShieldCheck, Lock, MessageCircle
} from 'lucide-react';
import { NavPageId, useWorkspaceStore } from '../store/useWorkspaceStore';

let hasPlayedWelcomeIntro = false;

// Les cinq grandes étapes du parcours utilisateur.
const WORKFLOW_STEPS: {
  label: string;
  caption: string;
  page: NavPageId;
  icon: React.ReactNode;
}[] = [
  { label: 'Dataset brut', caption: 'Ingestion CSV, Excel ou JSON', page: 'import_dataset', icon: <Database className="w-4 h-4" /> },
  { label: 'Analyse', caption: 'Profilage statistique & qualité', page: 'data_profiling', icon: <Search className="w-4 h-4" /> },
  { label: 'Recommandations', caption: 'Règles explicables par colonne', page: 'recommendations', icon: <Sparkles className="w-4 h-4" /> },
  { label: 'Préparation', caption: 'Pipeline isolé sans fuite', page: 'missing_values', icon: <SlidersHorizontal className="w-4 h-4" /> },
  { label: 'Dataset prêt ML', caption: 'Entraînement, matrice & export', page: 'evaluation', icon: <CheckCircle2 className="w-4 h-4" /> }
];

const ARCHITECTURE_PILLARS: {
  title: string;
  borderCls: string;
  titleCls: string;
  bgCls: string;
  modules: { code: string; label: string; page: NavPageId }[];
}[] = [
  {
    title: 'Données',
    borderCls: 'border-[var(--accent-primary)]/45',
    titleCls: 'text-[var(--accent-primary)]',
    bgCls: 'bg-[var(--accent-primary)]/8',
    modules: [
      { code: '01 · import', label: 'Ingestion', page: 'import_dataset' },
      { code: '02 · qualité', label: 'Profiling', page: 'data_profiling' },
      { code: '03 · EDA', label: 'Exploration', page: 'data_quality' }
    ]
  },
  {
    title: 'Préparation',
    borderCls: 'border-[var(--accent-violet)]/45',
    titleCls: 'text-[var(--accent-violet)]',
    bgCls: 'bg-[var(--accent-violet)]/8',
    modules: [
      { code: '04 · explicable', label: 'Recommandations', page: 'recommendations' },
      { code: '05 · pipeline', label: 'Preprocessing', page: 'missing_values' },
      { code: '06 · comparaison', label: 'Avant / après', page: 'before_after' },
      { code: '07 · sans fuite', label: 'SMOTE et split', page: 'class_imbalance' }
    ]
  },
  {
    title: 'Modélisation',
    borderCls: 'border-[var(--status-error)]/40',
    titleCls: 'text-[var(--status-error)]',
    bgCls: 'bg-[var(--status-error)]/8',
    modules: [
      { code: '08 · modèles ML', label: 'Entraînement', page: 'model_training' },
      { code: '09 · confusion, F2', label: 'Évaluation', page: 'evaluation' },
      { code: '10 · latent', label: 'Espace 3D', page: 'latent_space_3d' }
    ]
  },
  {
    title: 'Livraison',
    borderCls: 'border-[var(--accent-coral)]/45',
    titleCls: 'text-[var(--accent-coral)]',
    bgCls: 'bg-[var(--accent-coral)]/8',
    modules: [
      { code: '11 · prédiction', label: 'Simulation API', page: 'api_simulation' },
      { code: '12 · xlsx, html, py', label: 'Export', page: 'export_center' }
    ]
  }
];

export const HomePage: React.FC = () => {
  const { setActivePage, loadPreloadedDataset } = useWorkspaceStore();
  const [introStage, setIntroStage] = useState<'intro' | 'idle'>(
    hasPlayedWelcomeIntro ? 'idle' : 'intro'
  );

  // L'animation d'accueil ne se joue qu'une seule fois.
  useEffect(() => {
    if (introStage !== 'intro') return;

    const timer = window.setTimeout(() => {
      hasPlayedWelcomeIntro = true;
      setIntroStage('idle');
    }, 1700);

    return () => window.clearTimeout(timer);
  }, [introStage]);

  const openMentor = () => window.dispatchEvent(new CustomEvent('smartprep:open-mentor'));

  return (
    <div className="max-w-5xl mx-auto py-2 sm:py-4 space-y-7">
      {/* Présentation de SmartPrep AI */}
      <section className="dw-surface rounded-2xl px-6 py-8 sm:px-10 sm:py-10 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute left-1/2 -top-28 -translate-x-1/2 w-[28rem] h-[28rem] rounded-full pointer-events-none opacity-45"
          style={{ background: 'radial-gradient(circle, rgba(58, 133, 129, 0.16) 0%, transparent 70%)' }}
        />

        <div className="relative flex flex-col items-center text-center max-w-3xl mx-auto space-y-5">
          <div className="text-[11px] font-medium tracking-[0.18em] uppercase text-[var(--accent-primary)]">
            Plateforme Data Science &amp; AutoML · Studio IT
          </div>

          {/* Logo et mascotte */}
          <div className="relative w-52 h-52 sm:w-60 sm:h-60 flex items-center justify-center">
            <svg viewBox="0 0 280 280" aria-hidden="true" className="w-full h-full text-[var(--accent-primary)]">
              <defs>
                <radialGradient id="smartprep-halo" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.18" />
                  <stop offset="68%" stopColor="var(--accent-primary)" stopOpacity="0.06" />
                  <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity="0" />
                </radialGradient>
              </defs>
              <circle cx="140" cy="140" r="126" fill="url(#smartprep-halo)" />
              <circle cx="140" cy="140" r="128" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="5 7" opacity="0.34" />
              <circle cx="140" cy="140" r="104" fill="none" stroke="currentColor" opacity="0.22" />
              <line x1="140" y1="4" x2="140" y2="24" stroke="currentColor" opacity="0.4" />
              <line x1="140" y1="256" x2="140" y2="276" stroke="currentColor" opacity="0.4" />
              <line x1="4" y1="140" x2="24" y2="140" stroke="currentColor" opacity="0.4" />
              <line x1="256" y1="140" x2="276" y2="140" stroke="currentColor" opacity="0.4" />
              <circle cx="222" cy="64" r="5" fill="var(--accent-coral)" />
              <circle cx="58" cy="212" r="5" fill="var(--accent-primary)" />
              <circle cx="234" cy="196" r="3.5" fill="var(--accent-violet)" />
            </svg>

            <div className="absolute inset-0 flex items-center justify-center">
              <img
                src="/assets/smartprep-mascot.png"
                alt="Mascotte officielle SmartPrep AI"
                referrerPolicy="no-referrer"
                onAnimationEnd={() => {
                  if (introStage === 'intro') {
                    hasPlayedWelcomeIntro = true;
                    setIntroStage('idle');
                  }
                }}
                className={`w-40 h-40 sm:w-48 sm:h-48 object-contain drop-shadow-md ${
                  introStage === 'intro' ? 'smartprep-welcome-intro' : 'smartprep-float'
                }`}
              />
            </div>
          </div>

          <div className="-mt-2 w-full max-w-md rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-4 py-2.5 shadow-sm">
            <p className="text-xs text-[var(--text-primary)] leading-relaxed">
              « Bonjour ! Je suis <strong className="text-[var(--accent-primary)]">SmartPrep</strong>, votre copilote Data Science. Prêt à préparer vos données ? »
            </p>
            <button type="button" onClick={openMentor} className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)] hover:underline">
              <MessageCircle className="w-3 h-3" />
              Poser une question à SmartPrep
            </button>
          </div>

          <div className="space-y-3 pt-1">
            <h1 className="font-serif-display text-4xl sm:text-5xl font-semibold tracking-tight text-[var(--text-primary)] leading-tight">
              Bienvenue dans <span className="font-serif-italic font-normal text-[var(--accent-primary)]">SmartPrep AI</span>
            </h1>
            <p className="font-serif-italic text-base sm:text-xl text-[var(--text-secondary)]">
              Transformez vos données brutes en datasets prêts pour le Machine Learning.
            </p>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-2xl mx-auto">
              Importez vos données, analysez leur qualité, appliquez des transformations expliquées sans fuite de données (Anti-Leakage) et évaluez vos modèles en quelques clics.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full max-w-xl text-xs">
            {[
              ['Anti-Leakage', 'Fit sur TRAIN seul'],
              ['12 Ateliers', 'Parcours guidé'],
              ['Export Prêt ML', 'CSV, XLSX, Python']
            ].map(([title, caption]) => (
              <div key={title} className="rounded-xl bg-[var(--bg-elevated)] px-3.5 py-2.5 border border-[var(--border-subtle)]">
                <div className="font-semibold text-[var(--text-primary)]">{title}</div>
                <div className="text-[11px] text-[var(--text-muted)]">{caption}</div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap justify-center gap-2.5 pt-1">
            <button onClick={() => setActivePage('import_dataset')} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold dw-accent-gradient text-white hover:opacity-95">
              <Upload className="w-3.5 h-3.5" /> Commencer
            </button>
            <button onClick={() => loadPreloadedDataset('bank_fraud', 'dashboard')} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]">
              Dataset démo <ArrowRight className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            </button>
            <button onClick={() => setActivePage('dashboard')} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold text-[var(--accent-primary)] hover:bg-[var(--bg-elevated)]">
              <LayoutDashboard className="w-3.5 h-3.5" /> Tableau de bord
            </button>
          </div>
        </div>
      </section>

      {/* Parcours guidé en cinq étapes */}
      <section aria-label="Étapes du workflow" className="dw-teal-band rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="text-center max-w-xl mx-auto space-y-1.5">
          <div className="text-[11px] font-medium tracking-[0.2em] uppercase text-white/80">Architecture du parcours</div>
          <h2 className="font-serif-display text-2xl sm:text-3xl font-semibold text-white">Votre chemin guidé en cinq étapes</h2>
          <p className="font-serif-italic text-base text-white/90">De l’importation initiale jusqu’à l’exportation du modèle et du rapport d’audit.</p>
        </div>

        <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {WORKFLOW_STEPS.map((step, index) => (
            <li key={step.label}>
              <button onClick={() => setActivePage(step.page)} className="w-full h-full flex flex-col items-center text-center gap-2.5 p-4 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20">
                <div className="w-11 h-11 rounded-full bg-white text-[var(--bg-band-teal-deep)] flex items-center justify-center">{step.icon}</div>
                <span className="font-mono text-[10px] tracking-widest text-white/80">0{index + 1}</span>
                <span className="font-serif-display text-lg font-semibold text-white">{step.label}</span>
                <span className="text-[11px] text-white/85">{step.caption}</span>
              </button>
            </li>
          ))}
        </ol>
      </section>

      {/* Présentation des modules de l'application */}
      <section aria-label="SmartPrep AI vue d'ensemble" className="dw-surface rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium tracking-[0.18em] uppercase text-[var(--accent-primary)]">Cartographie fonctionnelle</div>
            <h2 className="font-serif-display text-2xl sm:text-3xl font-semibold text-[var(--text-primary)]">SmartPrep AI · vue d'ensemble</h2>
          </div>
          <p className="text-xs text-[var(--text-muted)]">Cliquez sur un module pour ouvrir son atelier.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {ARCHITECTURE_PILLARS.map((pillar) => (
            <div key={pillar.title} className="space-y-2.5">
              <div className={`py-2.5 px-3 rounded-xl border text-center font-semibold text-sm ${pillar.borderCls} ${pillar.titleCls} ${pillar.bgCls}`}>
                {pillar.title}
              </div>
              {pillar.modules.map((module) => (
                <button key={module.code} onClick={() => setActivePage(module.page)} className="w-full py-3 px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)] hover:bg-[var(--bg-elevated)] text-center">
                  <div className="text-sm font-semibold text-[var(--text-primary)]">{module.label}</div>
                  <div className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5">{module.code}</div>
                </button>
              ))}
            </div>
          ))}
        </div>

        {/* Fonctions accessibles depuis toutes les étapes */}
        <div className="p-4 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)]/60 space-y-3">
          <div className="text-xs font-medium text-[var(--text-muted)]">Fonctions transverses, présentes à chaque étape</div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <button onClick={openMentor} className="py-2.5 px-4 rounded-xl border border-[var(--accent-coral)]/45 bg-[var(--accent-coral)]/10 text-[var(--accent-coral)] text-xs font-semibold inline-flex items-center justify-center gap-2">
              <Sparkles className="w-4 h-4" /> Mentor IA Gemini
            </button>
            <button onClick={() => setActivePage('security')} className="py-2.5 px-4 rounded-xl border border-[var(--status-success)]/45 bg-[var(--status-success)]/10 text-[var(--status-success)] text-xs font-semibold inline-flex items-center justify-center gap-2">
              <ShieldCheck className="w-4 h-4" /> Cybersécurité
            </button>
            <button onClick={() => setActivePage('leakage_audit')} className="py-2.5 px-4 rounded-xl border border-[var(--status-info)]/45 bg-[var(--status-info)]/10 text-[var(--status-info)] text-xs font-semibold inline-flex items-center justify-center gap-2">
              <Lock className="w-4 h-4" /> Anti-fuite de données
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
