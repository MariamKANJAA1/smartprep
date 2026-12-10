/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Sun,
  Moon,
  Menu,
  X,
  Shield,
  Scale,
  FileSpreadsheet,
  Sparkles,
  Upload,
  Activity,
  Cpu,
  BarChart3,
  Bot,
  Landmark,
  FlaskConical,
  Users,
  Phone,
  Home,
  Bug,
  Database,
  ChevronRight,
  CheckCircle,
  ArrowRight,
  Layers,
  GitBranch,
  ClipboardList,
  Zap,
  PackageCheck,
} from 'lucide-react';
import { PRELOADED_DATASETS, PreloadedDatasetDef } from '../engine/datasets';

interface LandingPageProps {
  onEnterWorkspace: (datasetId?: string) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

// Map dataset domain to a lucide-react icon component
function getDomainIcon(domain: string): React.ReactElement {
  const d = domain.toLowerCase();
  if (d.includes('finance') || d.includes('banque') || d.includes('immobilier')) {
    return <Landmark size={20} />;
  }
  if (d.includes('iot') || d.includes('industrie') || d.includes('capteur')) {
    return <Cpu size={20} />;
  }
  if (d.includes('ressources') || d.includes('rh')) {
    return <Users size={20} />;
  }
  if (d.includes('marketing') || d.includes('crm') || d.includes('télécom')) {
    return <Phone size={20} />;
  }
  if (d.includes('sociologie') || d.includes('enquête')) {
    return <ClipboardList size={20} />;
  }
  if (d.includes('robustesse') || d.includes('test')) {
    return <Bug size={20} />;
  }
  return <Database size={20} />;
}

function getTaskTypeBadge(taskType: PreloadedDatasetDef['taskType']): string {
  switch (taskType) {
    case 'classification_binary':
      return 'Binary Classification';
    case 'classification_multiclass':
      return 'Multi-class Classification';
    case 'regression':
      return 'Regression';
    default:
      return taskType;
  }
}

function getRowCount(ds: PreloadedDatasetDef): number {
  // Map known dataset sizes
  const counts: Record<string, number> = {
    bank_fraud: 250,
    iot_time_series: 200,
    survey_categorical: 200,
    hr_attrition: 200,
    telecom_churn: 200,
    real_estate: 200,
    synthetic_edge: 100,
  };
  return counts[ds.id] ?? 200;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onEnterWorkspace,
  theme,
  onToggleTheme,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    setMobileOpen(false);
  };

  const isDark = theme === 'dark';

  // ─── Shared style tokens ──────────────────────────────────────────────────
  const navLinks = [
    { label: 'Overview', id: 'overview' },
    { label: 'Pipeline', id: 'pipeline' },
    { label: 'Features', id: 'features' },
    { label: 'Demo', id: 'demo' },
  ];

  const featureCards = [
    {
      Icon: Shield,
      title: 'Anti-Data Leakage',
      desc: 'Train/Test isolation enforced at every preprocessing step — no future data ever contaminates training.',
    },
    {
      Icon: Scale,
      title: 'SMOTE & Class Imbalance',
      desc: 'Automatic oversampling with Imbalanced-learn SMOTE; disabled automatically for regression tasks.',
    },
    {
      Icon: FileSpreadsheet,
      title: '7-Sheet Excel Report',
      desc: 'One-click export of profiling, pipeline config, model metrics, confusion matrix and more.',
    },
    {
      Icon: Sparkles,
      title: 'Explainable Recommendations',
      desc: 'Every AI suggestion carries a Rule ID, rationale, and curated alternatives you can accept or reject.',
    },
    {
      Icon: Upload,
      title: 'Multi-Format Import',
      desc: 'CSV, Excel, TSV, JSON with auto delimiter detection, encoding sniffing, and European decimal handling.',
    },
    {
      Icon: Activity,
      title: 'Real-Time Profiling',
      desc: 'Quality score 0–100, skewness diagnostics, duplicate detection, missing-value maps, and outlier flags.',
    },
    {
      Icon: Cpu,
      title: 'Multiple ML Models',
      desc: 'Logistic Regression, Random Forest, Gradient Boosting, XGBoost, SVM — with one-click comparison.',
    },
    {
      Icon: BarChart3,
      title: 'Interactive Visualizations',
      desc: 'Recharts-powered distributions, ROC curves, feature importance charts, and confusion matrices.',
    },
    {
      Icon: Bot,
      title: 'Gemini AI Mentor',
      desc: 'Contextual explanations and guided next steps powered by Google Gemini 2.5 Flash.',
    },
  ];

  const pipelineSteps = [
    {
      num: '01',
      Icon: Upload,
      title: 'Upload Dataset',
      desc: 'CSV, Excel, TSV, JSON with auto delimiter detection',
    },
    {
      num: '02',
      Icon: Activity,
      title: 'Explore & Profile',
      desc: 'Quality score, distributions, missing values, outliers',
    },
    {
      num: '03',
      Icon: Sparkles,
      title: 'AI Recommendations',
      desc: 'Per-column rules with alternatives and justifications',
    },
    {
      num: '04',
      Icon: GitBranch,
      title: 'Build ML Pipeline',
      desc: 'Stratified Train/Test split, SMOTE, transformations',
    },
    {
      num: '05',
      Icon: PackageCheck,
      title: 'Train & Export',
      desc: 'Multiple ML models, metrics, confusion matrix, Excel report',
    },
  ];

  const techBadges = [
    'React',
    'TypeScript',
    'Python',
    'FastAPI',
    'Pandas',
    'Scikit-learn',
    'Imbalanced-learn',
    'Recharts',
    'Three.js',
  ];

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <div
      style={{
        background: 'var(--bg-canvas)',
        color: 'var(--text-primary)',
        minHeight: '100vh',
        fontFamily: "'Plus Jakarta Sans', sans-serif",
        overflowX: 'hidden',
      }}
    >
      {/* ── DOT GRID background ── */}
      <div
        aria-hidden
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 0,
          backgroundImage:
            'radial-gradient(circle, var(--border-subtle) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
          pointerEvents: 'none',
        }}
      />

      {/* ════════════════════════════════════════════════════════════════════
          1. STICKY NAVBAR
      ════════════════════════════════════════════════════════════════════ */}
      <nav
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 100,
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          background: isDark
            ? 'rgba(37,59,44,0.80)'
            : 'rgba(248,245,242,0.80)',
          borderBottom: '1px solid var(--border-subtle)',
        }}
      >
        <div
          style={{
            maxWidth: 1200,
            margin: '0 auto',
            padding: '0 1.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            height: 60,
          }}
        >
          {/* Logo */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden>
              <rect x="1" y="1" width="9" height="9" rx="2" fill="var(--accent-primary)" opacity="0.9" />
              <rect x="12" y="1" width="9" height="9" rx="2" fill="var(--accent-primary)" opacity="0.5" />
              <rect x="1" y="12" width="9" height="9" rx="2" fill="var(--accent-primary)" opacity="0.5" />
              <rect x="12" y="12" width="9" height="9" rx="2" fill="var(--accent-primary)" opacity="0.25" />
            </svg>
            <span style={{ fontWeight: 800, fontSize: '1.05rem', letterSpacing: '-0.02em' }}>
              SmartPrep{' '}
              <span style={{ color: 'var(--accent-primary)' }}>AI</span>
            </span>
          </div>

          {/* Desktop nav links */}
          <div
            style={{ display: 'flex', gap: '0.25rem', alignItems: 'center' }}
            className="hidden md:flex"
          >
            {navLinks.map((l) => (
              <button
                key={l.id}
                onClick={() => scrollTo(l.id)}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: 'var(--text-secondary)',
                  fontSize: '0.875rem',
                  fontWeight: 500,
                  padding: '0.4rem 0.75rem',
                  borderRadius: 6,
                  transition: 'color 0.15s, background 0.15s',
                }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.color =
                    'var(--accent-primary)';
                  (e.currentTarget as HTMLButtonElement).style.background =
                    'var(--accent-soft)';
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.color =
                    'var(--text-secondary)';
                  (e.currentTarget as HTMLButtonElement).style.background =
                    'transparent';
                }}
              >
                {l.label}
              </button>
            ))}
          </div>

          {/* Right controls */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {/* Theme toggle */}
            <button
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              style={{
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 8,
                padding: '0.4rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                color: 'var(--text-secondary)',
              }}
            >
              {isDark ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            {/* Open Workspace button */}
            <button
              onClick={() => onEnterWorkspace()}
              className="btn-primary"
              style={{
                background:
                  'linear-gradient(135deg, var(--accent-primary), var(--accent-secondary))',
                color: '#fff',
                border: 'none',
                borderRadius: 8,
                padding: '0.45rem 1rem',
                fontSize: '0.8125rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              Open Workspace <ArrowRight size={14} />
            </button>

            {/* Hamburger */}
            <button
              onClick={() => setMobileOpen((p) => !p)}
              aria-label="Toggle menu"
              className="md:hidden"
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: 'var(--text-primary)',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {mobileOpen && (
          <div
            style={{
              borderTop: '1px solid var(--border-subtle)',
              padding: '0.75rem 1.5rem 1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            {navLinks.map((l) => (
              <button
                key={l.id}
                onClick={() => scrollTo(l.id)}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: 'var(--text-secondary)',
                  fontSize: '0.9375rem',
                  fontWeight: 600,
                  padding: '0.6rem 0',
                  textAlign: 'left',
                  borderBottom: '1px solid var(--border-subtle)',
                }}
              >
                {l.label}
              </button>
            ))}
          </div>
        )}
      </nav>

      {/* ════════════════════════════════════════════════════════════════════
          2. HERO
      ════════════════════════════════════════════════════════════════════ */}
      <section
        style={{
          position: 'relative',
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          padding: '6rem 1.5rem 4rem',
          zIndex: 1,
        }}
      >
        {/* Decorative blob */}
        <div
          aria-hidden
          style={{
            position: 'absolute',
            top: '10%',
            right: '-5%',
            width: 480,
            height: 480,
            borderRadius: '62% 38% 46% 54% / 60% 44% 56% 40%',
            background: isDark
              ? 'radial-gradient(ellipse, rgba(244,169,122,0.12) 0%, transparent 70%)'
              : 'radial-gradient(ellipse, rgba(217,108,69,0.10) 0%, transparent 70%)',
            filter: 'blur(60px)',
            zIndex: 0,
            pointerEvents: 'none',
          }}
        />
        <div
          aria-hidden
          style={{
            position: 'absolute',
            bottom: '15%',
            left: '-8%',
            width: 360,
            height: 360,
            borderRadius: '50% 60% 40% 70% / 55% 45% 65% 35%',
            background: isDark
              ? 'radial-gradient(ellipse, rgba(110,200,212,0.09) 0%, transparent 70%)'
              : 'radial-gradient(ellipse, rgba(46,139,154,0.08) 0%, transparent 70%)',
            filter: 'blur(50px)',
            zIndex: 0,
            pointerEvents: 'none',
          }}
        />

        {/* Top badge */}
        <div
          className="badge"
          style={{
            marginBottom: '1.5rem',
            fontSize: '0.75rem',
            fontWeight: 700,
            letterSpacing: '0.04em',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              background: 'var(--accent-primary)',
              display: 'inline-block',
            }}
          />
          ✦ SmartPrep AI · Data Science Studio
        </div>

        {/* H1 */}
        <h1
          className="font-serif-display"
          style={{
            fontSize: 'clamp(2.4rem, 6vw, 4.5rem)',
            fontWeight: 700,
            lineHeight: 1.08,
            letterSpacing: '-0.03em',
            maxWidth: 820,
            marginBottom: '1.5rem',
            color: 'var(--text-primary)',
          }}
        >
          From Raw Data to{' '}
          <span style={{ color: 'var(--accent-primary)' }}>ML-Ready Pipelines</span>
        </h1>

        {/* Subheading */}
        <p
          style={{
            maxWidth: 620,
            fontSize: 'clamp(1rem, 2.2vw, 1.2rem)',
            lineHeight: 1.65,
            color: 'var(--text-secondary)',
            marginBottom: '2.5rem',
          }}
        >
          SmartPrep AI automates data preparation with anti-leakage guarantees,
          explainable AI recommendations, and production-ready exports.
        </p>

        {/* CTA row */}
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center', marginBottom: '2.5rem' }}>
          <button
            onClick={() => onEnterWorkspace()}
            style={{
              background:
                'linear-gradient(135deg, var(--accent-primary), var(--accent-secondary))',
              color: '#fff',
              border: 'none',
              borderRadius: 10,
              padding: '0.75rem 1.75rem',
              fontSize: '0.9375rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              boxShadow: '0 4px 16px rgba(217,108,69,0.35)',
              transition: 'opacity 0.15s, transform 0.15s',
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLButtonElement).style.opacity = '0.9';
              (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(-2px)';
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLButtonElement).style.opacity = '1';
              (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(0)';
            }}
          >
            Start Preparing Data <ArrowRight size={16} />
          </button>
          <button
            onClick={() => onEnterWorkspace('bank_fraud')}
            style={{
              background: 'var(--accent-soft)',
              color: 'var(--accent-primary)',
              border: '1.5px solid var(--accent-primary)',
              borderRadius: 10,
              padding: '0.75rem 1.75rem',
              fontSize: '0.9375rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              transition: 'background 0.15s, transform 0.15s',
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLButtonElement).style.background = 'var(--accent-primary)';
              (e.currentTarget as HTMLButtonElement).style.color = '#fff';
              (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(-2px)';
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLButtonElement).style.background = 'var(--accent-soft)';
              (e.currentTarget as HTMLButtonElement).style.color = 'var(--accent-primary)';
              (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(0)';
            }}
          >
            Try Demo: Fraud Detection <Zap size={15} />
          </button>
        </div>

        {/* Quality score pill */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            background: isDark ? 'rgba(37,59,44,0.9)' : 'rgba(255,255,255,0.9)',
            border: '1.5px solid var(--border-strong)',
            borderRadius: 999,
            padding: '0.45rem 1.1rem',
            fontSize: '0.8125rem',
            fontWeight: 600,
            color: 'var(--text-primary)',
            boxShadow: 'var(--shadow-card)',
            backdropFilter: 'blur(8px)',
          }}
        >
          <CheckCircle size={15} style={{ color: 'var(--status-success)' }} />
          Quality Score{' '}
          <span style={{ color: 'var(--accent-primary)', fontWeight: 800 }}>94</span>
          {' '}/ 100 ✓
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════════════
          3. WHAT IS SMARTPREP (overview)
      ════════════════════════════════════════════════════════════════════ */}
      <section
        id="overview"
        style={{
          position: 'relative',
          zIndex: 1,
          maxWidth: 1200,
          margin: '0 auto',
          padding: '5rem 1.5rem',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '3rem',
            alignItems: 'center',
          }}
        >
          {/* Left col */}
          <div>
            <div className="section-header" style={{ marginBottom: '1.5rem' }}>
              <span
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: 'var(--accent-primary)',
                }}
              >
                The Problem
              </span>
            </div>
            <h2
              className="font-serif-display"
              style={{
                fontSize: 'clamp(1.8rem, 3.5vw, 2.6rem)',
                fontWeight: 700,
                lineHeight: 1.15,
                marginBottom: '1.25rem',
                color: 'var(--text-primary)',
              }}
            >
              Data preparation consumes{' '}
              <span style={{ color: 'var(--accent-primary)' }}>80%</span> of a
              Data Scientist's time.
            </h2>
            <p style={{ lineHeight: 1.75, color: 'var(--text-secondary)', fontSize: '1rem' }}>
              Cleaning, encoding, normalizing, splitting, and validating data is
              tedious, error-prone, and often leads to subtle data leakage. SmartPrep
              AI takes that burden away — giving you an audited, explainable, and
              reproducible pipeline in minutes instead of days.
            </p>
          </div>

          {/* Right col — 3 highlights */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {[
              {
                Icon: Shield,
                title: 'Anti-Data Leakage',
                desc: 'Train/Test isolation enforced at every step — no information from test ever contaminates training.',
              },
              {
                Icon: Layers,
                title: 'Explainable AI',
                desc: 'Every recommendation has a rule ID and human-readable justification you can inspect and override.',
              },
              {
                Icon: PackageCheck,
                title: 'Production-Ready',
                desc: 'Export the pipeline, trained model, and a 7-sheet Excel report with one click.',
              },
            ].map(({ Icon, title, desc }) => (
              <div
                key={title}
                className="sub-section"
                style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start' }}
              >
                <div
                  style={{
                    flexShrink: 0,
                    width: 40,
                    height: 40,
                    borderRadius: 10,
                    background: 'var(--accent-soft)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--accent-primary)',
                  }}
                >
                  <Icon size={18} />
                </div>
                <div>
                  <div style={{ fontWeight: 700, marginBottom: 4, color: 'var(--text-primary)' }}>
                    {title}
                  </div>
                  <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
                    {desc}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════════════
          4. HOW IT WORKS (pipeline)
      ════════════════════════════════════════════════════════════════════ */}
      <section
        id="pipeline"
        style={{
          position: 'relative',
          zIndex: 1,
          background: isDark
            ? 'linear-gradient(135deg, var(--bg-surface) 0%, var(--bg-elevated) 100%)'
            : 'linear-gradient(135deg, #fff 0%, var(--bg-elevated) 100%)',
          borderTop: '1px solid var(--border-subtle)',
          borderBottom: '1px solid var(--border-subtle)',
          padding: '5rem 1.5rem',
        }}
      >
        <div style={{ maxWidth: 1200, margin: '0 auto' }}>
          {/* Header */}
          <div style={{ textAlign: 'center', marginBottom: '3.5rem' }}>
            <div className="badge" style={{ marginBottom: '0.75rem' }}>5-Step Process</div>
            <h2
              className="font-serif-display"
              style={{
                fontSize: 'clamp(1.8rem, 3.5vw, 2.5rem)',
                fontWeight: 700,
                color: 'var(--text-primary)',
                marginBottom: '0.75rem',
              }}
            >
              How SmartPrep AI Works
            </h2>
            <p style={{ color: 'var(--text-secondary)', maxWidth: 520, margin: '0 auto' }}>
              A structured, anti-leakage workflow from raw upload to production export.
            </p>
          </div>

          {/* Steps */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: '1.5rem',
              position: 'relative',
            }}
          >
            {pipelineSteps.map(({ num, Icon, title, desc }, idx) => (
              <div key={num} style={{ position: 'relative' }}>
                {/* Connector line (desktop only) */}
                {idx < pipelineSteps.length - 1 && (
                  <div
                    aria-hidden
                    style={{
                      position: 'absolute',
                      top: 28,
                      right: '-0.75rem',
                      width: '1.5rem',
                      height: 2,
                      background:
                        'linear-gradient(90deg, var(--accent-primary), transparent)',
                      zIndex: 2,
                      display: 'none', // hidden on mobile, shown on desktop via inline style trick
                    }}
                    className="hidden md:block"
                  />
                )}
                <div
                  className="dw-surface"
                  style={{
                    borderRadius: 14,
                    padding: '1.5rem 1.25rem',
                    border: '1px solid var(--border-subtle)',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.75rem',
                    boxShadow: 'var(--shadow-card)',
                    transition: 'transform 0.2s, box-shadow 0.2s',
                  }}
                  onMouseEnter={(e) => {
                    (e.currentTarget as HTMLDivElement).style.transform = 'translateY(-3px)';
                    (e.currentTarget as HTMLDivElement).style.boxShadow =
                      'var(--shadow-elevated)';
                  }}
                  onMouseLeave={(e) => {
                    (e.currentTarget as HTMLDivElement).style.transform = 'translateY(0)';
                    (e.currentTarget as HTMLDivElement).style.boxShadow = 'var(--shadow-card)';
                  }}
                >
                  {/* Number + icon row */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 10,
                        background:
                          'linear-gradient(135deg, var(--accent-primary), var(--accent-secondary))',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#fff',
                        flexShrink: 0,
                      }}
                    >
                      <Icon size={16} />
                    </div>
                    <span
                      style={{
                        fontSize: '1.75rem',
                        fontWeight: 800,
                        color: 'var(--border-strong)',
                        lineHeight: 1,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {num}
                    </span>
                  </div>
                  <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.9375rem' }}>
                    {title}
                  </div>
                  <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
                    {desc}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════════════
          5. FEATURES (3-col grid)
      ════════════════════════════════════════════════════════════════════ */}
      <section
        id="features"
        style={{
          position: 'relative',
          zIndex: 1,
          maxWidth: 1200,
          margin: '0 auto',
          padding: '5rem 1.5rem',
        }}
      >
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
          <div className="badge" style={{ marginBottom: '0.75rem' }}>Capabilities</div>
          <h2
            className="font-serif-display"
            style={{
              fontSize: 'clamp(1.8rem, 3.5vw, 2.5rem)',
              fontWeight: 700,
              color: 'var(--text-primary)',
            }}
          >
            Everything you need to ship ML, fast
          </h2>
        </div>

        {/* Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
            gap: '1.25rem',
          }}
        >
          {featureCards.map(({ Icon, title, desc }) => (
            <div
              key={title}
              className="dw-surface"
              style={{
                borderRadius: 14,
                padding: '1.5rem',
                border: '1px solid var(--border-subtle)',
                boxShadow: 'var(--shadow-card)',
                transition: 'transform 0.2s, box-shadow 0.2s',
                display: 'flex',
                gap: '1rem',
                alignItems: 'flex-start',
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLDivElement).style.transform = 'translateY(-3px)';
                (e.currentTarget as HTMLDivElement).style.boxShadow = 'var(--shadow-elevated)';
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLDivElement).style.transform = 'translateY(0)';
                (e.currentTarget as HTMLDivElement).style.boxShadow = 'var(--shadow-card)';
              }}
            >
              <div
                style={{
                  flexShrink: 0,
                  width: 42,
                  height: 42,
                  borderRadius: 10,
                  background: 'var(--accent-soft)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--accent-primary)',
                }}
              >
                <Icon size={20} />
              </div>
              <div>
                <div style={{ fontWeight: 700, marginBottom: 6, color: 'var(--text-primary)', fontSize: '0.9375rem' }}>
                  {title}
                </div>
                <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', lineHeight: 1.65 }}>
                  {desc}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════════════
          6. DEMO DATASETS
      ════════════════════════════════════════════════════════════════════ */}
      <section
        id="demo"
        style={{
          position: 'relative',
          zIndex: 1,
          background: isDark
            ? 'linear-gradient(135deg, var(--bg-surface) 0%, var(--bg-elevated) 100%)'
            : 'linear-gradient(135deg, #fff 0%, var(--bg-elevated) 100%)',
          borderTop: '1px solid var(--border-subtle)',
          borderBottom: '1px solid var(--border-subtle)',
          padding: '5rem 1.5rem',
        }}
      >
        <div style={{ maxWidth: 1200, margin: '0 auto' }}>
          {/* Header */}
          <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
            <div className="badge" style={{ marginBottom: '0.75rem' }}>Live Demos</div>
            <h2
              className="font-serif-display"
              style={{
                fontSize: 'clamp(1.8rem, 3.5vw, 2.5rem)',
                fontWeight: 700,
                color: 'var(--text-primary)',
                marginBottom: '0.75rem',
              }}
            >
              Try it now — real-world datasets
            </h2>
            <p style={{ color: 'var(--text-secondary)', maxWidth: 480, margin: '0 auto' }}>
              Click any dataset to open it directly in the SmartPrep AI workspace.
            </p>
          </div>

          {/* Dataset cards */}
          {PRELOADED_DATASETS.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '3rem',
                color: 'var(--text-muted)',
                background: 'var(--bg-elevated)',
                borderRadius: 14,
                border: '1px solid var(--border-subtle)',
              }}
            >
              <Database size={32} style={{ marginBottom: 12, opacity: 0.5 }} />
              <p>No preloaded datasets available.</p>
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
                gap: '1.25rem',
              }}
            >
              {PRELOADED_DATASETS.map((ds) => (
                <div
                  key={ds.id}
                  className="dw-surface"
                  style={{
                    borderRadius: 14,
                    padding: '1.5rem',
                    border: '1px solid var(--border-subtle)',
                    boxShadow: 'var(--shadow-card)',
                    transition: 'transform 0.2s, box-shadow 0.2s, border-color 0.2s',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.875rem',
                    cursor: 'pointer',
                  }}
                  onMouseEnter={(e) => {
                    (e.currentTarget as HTMLDivElement).style.transform = 'translateY(-3px)';
                    (e.currentTarget as HTMLDivElement).style.boxShadow = 'var(--shadow-elevated)';
                    (e.currentTarget as HTMLDivElement).style.borderColor =
                      'var(--accent-primary)';
                  }}
                  onMouseLeave={(e) => {
                    (e.currentTarget as HTMLDivElement).style.transform = 'translateY(0)';
                    (e.currentTarget as HTMLDivElement).style.boxShadow = 'var(--shadow-card)';
                    (e.currentTarget as HTMLDivElement).style.borderColor =
                      'var(--border-subtle)';
                  }}
                  onClick={() => onEnterWorkspace(ds.id)}
                >
                  {/* Domain icon + badges row */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 10,
                        background: 'var(--accent-soft)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'var(--accent-primary)',
                      }}
                    >
                      {getDomainIcon(ds.domain)}
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      <span className="badge" style={{ fontSize: '0.625rem' }}>
                        {getRowCount(ds).toLocaleString()} rows
                      </span>
                      <span
                        className="badge"
                        style={{
                          fontSize: '0.625rem',
                          background: isDark
                            ? 'rgba(110,200,212,0.12)'
                            : 'rgba(46,139,154,0.08)',
                          color: 'var(--accent-cyan)',
                          borderColor: 'rgba(46,139,154,0.2)',
                        }}
                      >
                        {getTaskTypeBadge(ds.taskType)}
                      </span>
                    </div>
                  </div>

                  {/* Name */}
                  <div>
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: '0.9375rem',
                        color: 'var(--text-primary)',
                        marginBottom: 4,
                        lineHeight: 1.3,
                      }}
                    >
                      {ds.name}
                    </div>
                    <div
                      style={{
                        fontSize: '0.78rem',
                        color: 'var(--accent-primary)',
                        fontWeight: 600,
                        marginBottom: 6,
                      }}
                    >
                      {ds.domain}
                    </div>
                    <p
                      style={{
                        fontSize: '0.8125rem',
                        color: 'var(--text-muted)',
                        lineHeight: 1.6,
                        margin: 0,
                      }}
                    >
                      {ds.description}
                    </p>
                  </div>

                  {/* CTA */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onEnterWorkspace(ds.id);
                    }}
                    style={{
                      marginTop: 'auto',
                      background: 'var(--accent-soft)',
                      color: 'var(--accent-primary)',
                      border: '1px solid var(--accent-primary)',
                      borderRadius: 8,
                      padding: '0.45rem 0.9rem',
                      fontSize: '0.8125rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      alignSelf: 'flex-start',
                      transition: 'background 0.15s, color 0.15s',
                    }}
                    onMouseEnter={(e) => {
                      (e.currentTarget as HTMLButtonElement).style.background =
                        'var(--accent-primary)';
                      (e.currentTarget as HTMLButtonElement).style.color = '#fff';
                    }}
                    onMouseLeave={(e) => {
                      (e.currentTarget as HTMLButtonElement).style.background =
                        'var(--accent-soft)';
                      (e.currentTarget as HTMLButtonElement).style.color =
                        'var(--accent-primary)';
                    }}
                  >
                    Open <ChevronRight size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════════════
          7. TECHNOLOGY STRIP
      ════════════════════════════════════════════════════════════════════ */}
      <section
        style={{
          position: 'relative',
          zIndex: 1,
          padding: '3rem 1.5rem',
          textAlign: 'center',
        }}
      >
        <p
          style={{
            fontSize: '0.75rem',
            fontWeight: 700,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: 'var(--text-muted)',
            marginBottom: '1rem',
          }}
        >
          Built with
        </p>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.6rem',
            justifyContent: 'center',
          }}
        >
          {techBadges.map((t) => (
            <span
              key={t}
              style={{
                display: 'inline-block',
                padding: '0.3rem 0.85rem',
                borderRadius: 999,
                fontSize: '0.8125rem',
                fontWeight: 600,
                background: 'var(--bg-elevated)',
                color: 'var(--text-secondary)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              {t}
            </span>
          ))}
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════════════
          8. FOOTER
      ════════════════════════════════════════════════════════════════════ */}
      <footer
        style={{
          position: 'relative',
          zIndex: 1,
          borderTop: '1px solid var(--border-subtle)',
          padding: '2.5rem 1.5rem',
          background: isDark ? 'var(--bg-sidebar)' : 'var(--bg-surface)',
        }}
      >
        <div
          style={{
            maxWidth: 1200,
            margin: '0 auto',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
          }}
        >
          {/* Logo + tagline */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <svg width="18" height="18" viewBox="0 0 22 22" fill="none" aria-hidden>
                <rect x="1" y="1" width="9" height="9" rx="2" fill="var(--accent-primary)" opacity="0.9" />
                <rect x="12" y="1" width="9" height="9" rx="2" fill="var(--accent-primary)" opacity="0.5" />
                <rect x="1" y="12" width="9" height="9" rx="2" fill="var(--accent-primary)" opacity="0.5" />
                <rect x="12" y="12" width="9" height="9" rx="2" fill="var(--accent-primary)" opacity="0.25" />
              </svg>
              <span style={{ fontWeight: 800, fontSize: '0.9375rem' }}>
                SmartPrep <span style={{ color: 'var(--accent-primary)' }}>AI</span>
              </span>
            </div>
            <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', margin: 0 }}>
              Professional Data Preparation for Machine Learning
            </p>
          </div>

          {/* Right: theme + copyright */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' }}>
            <button
              onClick={onToggleTheme}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                color: 'var(--text-muted)',
                fontSize: '0.8125rem',
                fontWeight: 500,
              }}
            >
              {isDark ? <Sun size={14} /> : <Moon size={14} />}
              {isDark ? 'Light Mode' : 'Dark Mode'}
            </button>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              © {new Date().getFullYear()} SmartPrep AI. All rights reserved.
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
