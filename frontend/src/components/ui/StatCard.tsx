/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

export interface StatCardProps {
  label: string;
  value: string | number;
  detail?: string;
  status?: 'neutral' | 'success' | 'warning' | 'error' | 'info' | 'accent';
  icon?: React.ReactNode;
  onClick?: () => void;
}

const statusTextColors: Record<NonNullable<StatCardProps['status']>, string> = {
  neutral: 'text-[var(--text-muted)]',
  success: 'text-[var(--status-success)]',
  warning: 'text-[var(--status-warning)]',
  error: 'text-[var(--status-error)]',
  info: 'text-[var(--status-info)]',
  accent: 'text-[var(--accent-primary)]'
};

const statusBorderColors: Record<NonNullable<StatCardProps['status']>, string> = {
  neutral: '',
  success: 'border-l-[3px] border-l-[var(--status-success)]',
  warning: 'border-l-[3px] border-l-[var(--status-warning)]',
  error: 'border-l-[3px] border-l-[var(--status-error)]',
  info: 'border-l-[3px] border-l-[var(--status-info)]',
  accent: 'border-l-[3px] border-l-[var(--accent-primary)]'
};

const statusIconBg: Record<NonNullable<StatCardProps['status']>, string> = {
  neutral: 'bg-[var(--bg-elevated)] text-[var(--text-muted)]',
  success: 'bg-[var(--status-success)]/10 text-[var(--status-success)]',
  warning: 'bg-[var(--status-warning)]/10 text-[var(--status-warning)]',
  error: 'bg-[var(--status-error)]/10 text-[var(--status-error)]',
  info: 'bg-[var(--status-info)]/10 text-[var(--status-info)]',
  accent: 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
};

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  detail,
  status = 'neutral',
  icon,
  onClick
}) => {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`dw-surface rounded-xl p-5 text-left transition-all relative overflow-hidden group ${
        statusBorderColors[status]
      } ${
        onClick
          ? 'hover:bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] cursor-pointer w-full shadow-sm hover:shadow-md'
          : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold text-[var(--text-muted)] truncate tracking-wide leading-snug mt-0.5">
          {label}
        </span>
        {icon && (
          <span
            className={`p-1.5 rounded-lg shrink-0 border border-[var(--border-subtle)] group-hover:scale-105 transition-transform ${statusIconBg[status]}`}
          >
            {icon}
          </span>
        )}
      </div>
      <div className="mt-2.5 text-2xl sm:text-[26px] font-bold tracking-tight text-[var(--text-primary)] tabular-nums font-mono truncate">
        {value}
      </div>
      {detail && (
        <div className={`mt-2 text-xs font-medium truncate flex items-center gap-1.5 ${statusTextColors[status]}`}>
          {detail}
        </div>
      )}
    </Tag>
  );
};
