/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Loader2 } from 'lucide-react';

interface LoadingStateProps {
  label?: string;
  detail?: string;
}

export const LoadingState: React.FC<LoadingStateProps> = ({
  label = 'Traitement en cours...',
  detail
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className="dw-surface rounded-xl p-10 text-center max-w-md mx-auto my-8 space-y-2.5"
    >
      <Loader2 className="w-6 h-6 text-[var(--accent-primary)] animate-spin mx-auto" />
      <div className="text-sm font-semibold text-[var(--text-primary)]">{label}</div>
      {detail && <p className="text-xs text-[var(--text-muted)]">{detail}</p>}
    </div>
  );
};
