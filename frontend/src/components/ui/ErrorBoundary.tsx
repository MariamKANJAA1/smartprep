/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  /** When this value changes (e.g. the active page), a previous error is cleared. */
  resetKey?: unknown;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/** Contains a crash to the current page instead of blanking the whole workspace. */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[SmartPrep AI] Erreur de rendu :', error, info.componentStack);
  }

  componentDidUpdate(prev: ErrorBoundaryProps) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="dw-surface rounded-xl p-8 max-w-xl mx-auto my-8 text-center space-y-3">
        <div className="w-11 h-11 mx-auto rounded-xl bg-[var(--bg-elevated)] flex items-center justify-center text-[var(--status-error)]">
          <AlertTriangle className="w-5 h-5" />
        </div>
        <h2 className="text-xl font-semibold text-[var(--text-primary)]">Cet atelier a rencontré une erreur</h2>
        <p className="text-sm text-[var(--text-secondary)]">
          Vos données sont intactes. Réessayez ou changez de page depuis la barre latérale.
        </p>
        <pre className="text-[11px] font-mono text-[var(--text-muted)] bg-[var(--bg-elevated)] rounded-lg p-3 overflow-x-auto text-left">
          {this.state.error.message}
        </pre>
        <button
          type="button"
          onClick={() => this.setState({ error: null })}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold dw-accent-gradient text-white cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Réessayer
        </button>
      </div>
    );
  }
}
