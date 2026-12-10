/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface StatCardProps {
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
      className={`dw-surface rounded-2xl p-5 text-left transition-all ${
        onClick ? 'hover:bg-[var(--bg-elevated)]/70 hover:border-[var(--accent-primary)]/50 cursor-pointer w-full' : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[var(--text-muted)] truncate">
          {label}
        </span>
        {icon && (
          <span className="w-7 h-7 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-primary)] flex items-center justify-center shrink-0">
            {icon}
          </span>
        )}
      </div>
      <div className="mt-2.5 text-2xl sm:text-[26px] font-bold tracking-tight text-[var(--text-primary)] tabular-nums font-mono truncate">
        {value}
      </div>
      {detail && (
        <div className={`mt-1.5 text-xs font-medium truncate ${statusTextColors[status]}`}>
          {detail}
        </div>
      )}
    </Tag>
  );
};
