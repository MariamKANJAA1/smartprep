/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface ChartCardProps {
  title: string;
  subtitle?: string;
  badge?: string;
  rightSlot?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  accent?: boolean;
}

export const ChartCard: React.FC<ChartCardProps> = ({
  title,
  subtitle,
  badge,
  rightSlot,
  children,
  className = '',
  accent = false
}) => {
  return (
    <section className={`dw-surface rounded-xl overflow-hidden flex flex-col ${className}`}>
      <div
        className={`px-5 sm:px-6 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-start justify-between gap-3${
          accent ? ' border-l-[3px] border-l-[var(--accent-primary)]' : ''
        }`}
      >
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-[var(--text-primary)] leading-snug">{title}</h3>
          {subtitle && (
            <p className="text-xs text-[var(--text-muted)] mt-0.5">{subtitle}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {badge && <span className="badge">{badge}</span>}
          {rightSlot}
        </div>
      </div>
      <div className="p-5 sm:p-6 flex-1 min-h-0">{children}</div>
    </section>
  );
};
