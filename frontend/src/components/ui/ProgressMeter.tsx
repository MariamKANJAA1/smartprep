/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

export interface MeterSegment {
  key: string;
  label: string;
  value: number;
  color: string;
}

interface ProgressMeterProps {
  segments: MeterSegment[];
  total: number;
  /** Show the legend under the bar. */
  legend?: boolean;
  height?: 'sm' | 'md';
  ariaLabel: string;
}

/** Stacked horizontal bar — used for decision progress, priority mix, quality splits. */
export const ProgressMeter: React.FC<ProgressMeterProps> = ({
  segments,
  total,
  legend = true,
  height = 'md',
  ariaLabel
}) => {
  const safeTotal = Math.max(total, 1);
  const summary = segments.map((s) => `${s.label} ${s.value}`).join(', ');
  return (
    <div className="space-y-2">
      <div
        role="img"
        aria-label={`${ariaLabel} : ${summary} sur ${total}`}
        className={`w-full flex overflow-hidden rounded-full bg-[var(--bg-muted)] gap-[2px] ${height === 'sm' ? 'h-1.5' : 'h-2.5'}`}
      >
        {segments
          .filter((s) => s.value > 0)
          .map((s) => (
            <div
              key={s.key}
              title={`${s.label} : ${s.value}`}
              className="h-full transition-[width] duration-500 ease-out first:rounded-l-full last:rounded-r-full"
              style={{ width: `${(s.value / safeTotal) * 100}%`, background: s.color }}
            />
          ))}
      </div>
      {legend && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
          {segments.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
              <span className="w-2 h-2 rounded-sm" style={{ background: s.color }} aria-hidden="true" />
              {s.label}
              <span className="font-mono tabular-nums text-[var(--text-primary)] font-semibold">{s.value}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
