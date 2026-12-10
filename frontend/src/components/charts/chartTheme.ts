/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function getChartAnimationProps(duration = 620) {
  return {
    isAnimationActive: !prefersReducedMotion(),
    animationDuration: duration,
    animationEasing: 'ease-out' as const
  };
}

export function formatAxisTick(val: number): string {
  const abs = Math.abs(val);
  if (abs === 0) return '0';
  if (abs >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
  if (abs >= 10_000) return `${(val / 1_000).toFixed(0)}k`;
  if (abs >= 1_000) return `${(val / 1_000).toFixed(1)}k`;
  if (Number.isInteger(val)) return String(val);
  if (abs >= 10) return val.toFixed(1);
  return val.toFixed(2);
}
