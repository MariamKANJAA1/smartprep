/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface ChartCardProps {
  title: string;
  subtitle?: string;
  rightSlot?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export const ChartCard: React.FC<ChartCardProps> = ({
  title,
  subtitle,
  rightSlot,
  children,
  className = ''
}) => {
  return (
    <section className={`dw-surface rounded-2xl p-5 sm:p-6 flex flex-col ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-[var(--border-subtle)]">
        <div className="min-w-0">
          <h3 className="font-sans text-base font-bold text-[var(--text-primary)] truncate leading-snug">
            {title}
          </h3>
          {subtitle && (
            <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-snug">
              {subtitle}
            </p>
          )}
        </div>
        {rightSlot && <div className="shrink-0">{rightSlot}</div>}
      </div>
      <div className="pt-4 flex-1 min-h-0">{children}</div>
    </section>
  );
};
