/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorStateProps {
  title?: string;
  message: string;
  actionLabel?: string;
  onRetry?: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Une erreur est survenue',
  message,
  actionLabel = 'Réessayer',
  onRetry
}) => {
  return (
    <div
      role="alert"
      className="dw-surface rounded-xl p-8 text-center max-w-lg mx-auto my-8 space-y-3"
    >
      <div className="w-11 h-11 rounded-xl bg-[var(--status-error)]/10 border border-[var(--status-error)]/30 flex items-center justify-center mx-auto text-[var(--status-error)]">
        <AlertTriangle className="w-5 h-5" />
      </div>
      <h3 className="text-base font-bold text-[var(--text-primary)]">{title}</h3>
      <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{message}</p>
      {onRetry && (
        <div className="pt-2">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-primary)] hover:opacity-90 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{actionLabel}</span>
          </button>
        </div>
      )}
    </div>
  );
};
