/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Lock, ShieldCheck, ArrowRight } from 'lucide-react';

interface AntiLeakageDiagramProps {
  trainPct: number;
  testPct: number;
  trainRowsCount?: number;
  testRowsCount?: number;
  syntheticCreated?: number;
  splitStrategy: string;
}

export const AntiLeakageDiagram: React.FC<AntiLeakageDiagramProps> = ({
  trainPct,
  testPct,
  trainRowsCount,
  testRowsCount,
  syntheticCreated = 0,
  splitStrategy
}) => {
  return (
    <div className="dw-surface rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[var(--status-success)]" />
          <h3 className="text-sm font-bold text-[var(--text-primary)]">
            Protocole strict Anti-Data Leakage
          </h3>
        </div>
        <span className="text-xs font-mono text-[var(--text-muted)]">
          Stratégie : {splitStrategy} · Split {Math.round(trainPct * 100)}% / {Math.round(testPct * 100)}%
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-11 gap-3 items-stretch text-xs">
        {/* TRAIN ZONE */}
        <div className="lg:col-span-5 p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--accent-cyan)]/40 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono font-bold text-[var(--accent-cyan)]">
              TRAIN — FIT / RESAMPLE
            </span>
            <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
              {trainRowsCount ?? `${Math.round(trainPct * 100)}%`} obs.
            </span>
          </div>
          <p className="text-[var(--text-secondary)] leading-relaxed">
            Apprentissage exclusif des paramètres (médiane, moyenne, bornes IQR, catégories One-Hot,
            scaling) et génération synthétique SMOTE ({syntheticCreated} ajoutés).
          </p>
        </div>

        {/* TRANSFER BARRIER */}
        <div className="lg:col-span-1 flex flex-col items-center justify-center gap-1 py-2 text-[var(--text-muted)]">
          <ArrowRight className="w-4 h-4 text-[var(--accent-primary)] rotate-90 lg:rotate-0" />
          <span className="text-[10px] font-mono text-center">Paramètres gelés</span>
        </div>

        {/* TEST ZONE */}
        <div className="lg:col-span-5 p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--status-success)]/40 space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[var(--status-success)]">
              <Lock className="w-3.5 h-3.5" />
              <span>TEST — TRANSFORM ONLY / EVALUATE</span>
            </span>
            <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
              {testRowsCount ?? `${Math.round(testPct * 100)}%`} obs.
            </span>
          </div>
          <p className="text-[var(--text-secondary)] leading-relaxed">
            Aucune estimation statistique ni suréchantillonnage. Le jeu TEST applique uniquement les
            transformateurs gelés du TRAIN et conserve sa distribution réelle.
          </p>
        </div>
      </div>
    </div>
  );
};
