/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ArrowRight, Compass } from 'lucide-react';
import { NavPageId, useWorkspaceStore } from '../../store/useWorkspaceStore';

interface WorkflowGuideBannerProps {
  stepLabel: string;
  whatToDo: string;
  nextLabel: string;
  nextPage: NavPageId;
}

export const WorkflowGuideBanner: React.FC<WorkflowGuideBannerProps> = ({
  stepLabel,
  whatToDo,
  nextLabel,
  nextPage
}) => {
  const { setActivePage } = useWorkspaceStore();

  return (
    <section
      aria-label="Guide de progression"
      className="dw-elevated rounded-2xl px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-start sm:items-center gap-3.5 min-w-0">
        <div className="w-9 h-9 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--accent-primary)] shrink-0 shadow-xs">
          <Compass className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="font-sans text-sm sm:text-base font-bold text-[var(--text-primary)] tracking-tight">
            {stepLabel}
          </div>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-snug">
            {whatToDo}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setActivePage(nextPage)}
        className="self-start sm:self-center inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:bg-[var(--bg-elevated)] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
      >
        <span>Prochaine étape : {nextLabel}</span>
        <ArrowRight className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
      </button>
    </section>
  );
};
