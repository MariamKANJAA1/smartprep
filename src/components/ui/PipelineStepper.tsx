/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Check, Circle } from 'lucide-react';

export interface PipelineStepItem {
  id: string;
  label: string;
  status: 'completed' | 'active' | 'pending';
  count?: number;
}

interface PipelineStepperProps {
  steps: PipelineStepItem[];
  onSelectStep?: (stepId: string) => void;
}

export const PipelineStepper: React.FC<PipelineStepperProps> = ({ steps, onSelectStep }) => {
  return (
    <div className="dw-surface rounded-xl p-3 overflow-x-auto">
      <div className="flex items-center gap-2 min-w-max">
        {steps.map((step, idx) => {
          const isDone = step.status === 'completed';
          const isActive = step.status === 'active';
          return (
            <React.Fragment key={step.id}>
              <button
                type="button"
                onClick={() => onSelectStep?.(step.id)}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'dw-accent-gradient text-white'
                    : isDone
                    ? 'bg-[var(--bg-elevated)] text-[var(--status-success)] border border-[var(--border-subtle)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                {isDone ? (
                  <Check className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Circle className="w-3 h-3 shrink-0" />
                )}
                <span>{step.label}</span>
                {typeof step.count === 'number' && (
                  <span className="tabular-nums font-mono opacity-85">({step.count})</span>
                )}
              </button>
              {idx < steps.length - 1 && (
                <span className="text-[var(--text-muted)] text-xs select-none" aria-hidden="true">
                  →
                </span>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};
