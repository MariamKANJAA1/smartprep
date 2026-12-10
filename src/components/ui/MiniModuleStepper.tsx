/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * MiniModuleStepper - Compact horizontal stepper navigation with previous/next arrows
 */

import React from 'react';
import { ChevronLeft, ChevronRight, Check } from 'lucide-react';

export interface ModuleStepOption {
  id: string;
  label: string;
  sublabel?: string;
  isCompleted?: boolean;
}

interface MiniModuleStepperProps {
  steps: ModuleStepOption[];
  currentStepId: string;
  onStepChange: (stepId: string) => void;
  className?: string;
}

export const MiniModuleStepper: React.FC<MiniModuleStepperProps> = ({
  steps,
  currentStepId,
  onStepChange,
  className = ''
}) => {
  const currentIndex = steps.findIndex((s) => s.id === currentStepId);
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex >= 0 && currentIndex < steps.length - 1;

  const handlePrev = () => {
    if (hasPrev) {
      onStepChange(steps[currentIndex - 1].id);
    }
  };

  const handleNext = () => {
    if (hasNext) {
      onStepChange(steps[currentIndex + 1].id);
    }
  };

  return (
    <div
      className={`flex items-center justify-between gap-2 p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-xs ${className}`}
      aria-label="Navigation interne des étapes"
    >
      {/* Previous button */}
      <button
        type="button"
        onClick={handlePrev}
        disabled={!hasPrev}
        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
          hasPrev
            ? 'text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)]'
            : 'text-[var(--text-muted)] opacity-40 cursor-not-allowed border border-transparent'
        }`}
        title={hasPrev ? `Précédent : ${steps[currentIndex - 1].label}` : 'Première étape'}
      >
        <ChevronLeft className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Précédent</span>
      </button>

      {/* Stepper items */}
      <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto py-1 px-1 max-w-full">
        {steps.map((step, idx) => {
          const isActive = step.id === currentStepId;
          const isDone = step.isCompleted && !isActive;

          return (
            <button
              key={step.id}
              type="button"
              onClick={() => onStepChange(step.id)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                isActive
                  ? 'bg-blue-600 text-white font-semibold shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-mono shrink-0 ${
                  isActive
                    ? 'bg-white/20 text-white font-bold'
                    : isDone
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-muted)] border border-[var(--border-subtle)]'
                }`}
              >
                {isDone ? <Check className="w-3 h-3 stroke-[3]" /> : idx + 1}
              </span>
              <span className="truncate">{step.label}</span>
              {step.sublabel && (
                <span
                  className={`hidden md:inline text-[10px] ${
                    isActive ? 'text-blue-100' : 'text-[var(--text-muted)]'
                  }`}
                >
                  ({step.sublabel})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Next button */}
      <button
        type="button"
        onClick={handleNext}
        disabled={!hasNext}
        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
          hasNext
            ? 'text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)]'
            : 'text-[var(--text-muted)] opacity-40 cursor-not-allowed border border-transparent'
        }`}
        title={hasNext ? `Suivant : ${steps[currentIndex + 1].label}` : 'Dernière étape'}
      >
        <span className="hidden sm:inline">Suivant</span>
        <ChevronRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
