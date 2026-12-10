/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface PageHeaderProps {
  title: string;
  subtitle: string;
  meta?: string;
  primaryAction?: {
    label: string;
    onClick: () => void;
    disabled?: boolean;
    icon?: React.ReactNode;
  };
  secondaryAction?: {
    label: string;
    onClick: () => void;
    disabled?: boolean;
    icon?: React.ReactNode;
  };
  children?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  meta,
  primaryAction,
  secondaryAction,
  children
}) => {
  return (
    <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
      <div className="min-w-0 space-y-1.5">
        {meta && (
          <div className="text-[11px] font-medium text-[var(--accent-primary)] tracking-[0.14em] uppercase">
            {meta}
          </div>
        )}
        <h1 className="font-serif-display text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--text-primary)] leading-[1.1] text-balance">
          {title}
        </h1>
        <p className="text-sm text-[var(--text-secondary)] max-w-3xl leading-relaxed">
          {subtitle}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 shrink-0">
        {children}
        {secondaryAction && (
          <button
            type="button"
            onClick={secondaryAction.onClick}
            disabled={secondaryAction.disabled}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {secondaryAction.icon}
            <span>{secondaryAction.label}</span>
          </button>
        )}
        {primaryAction && (
          <button
            type="button"
            onClick={primaryAction.onClick}
            disabled={primaryAction.disabled}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold dw-accent-gradient text-white hover:opacity-95 disabled:opacity-45 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
          >
            {primaryAction.icon}
            <span>{primaryAction.label}</span>
          </button>
        )}
      </div>
    </div>
  );
};
