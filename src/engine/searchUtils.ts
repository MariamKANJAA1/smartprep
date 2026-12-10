/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Shared text normalization and multi-token partial matching utilities
 * used by both the backend search engine and frontend filter views.
 */

export const MAX_SEARCH_QUERY_LENGTH = 200;

/**
 * Normalizes text for case-insensitive and accent-insensitive matching.
 */
export function normalizeSearchText(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Splits a search query into normalized non-empty tokens.
 */
export function tokenizeSearchQuery(query: string): string[] {
  const normalized = normalizeSearchText(query);
  if (!normalized) return [];
  return normalized.split(/\s+/).filter(Boolean);
}

/**
 * Returns true if EVERY token in `query` matches at least one of the provided `fields`
 * (partial substring match, case- and accent-insensitive).
 */
export function matchesSearchQuery(query: string, ...fields: unknown[]): boolean {
  const tokens = tokenizeSearchQuery(query);
  if (tokens.length === 0) return true;
  const normalizedFields = fields.map(normalizeSearchText).filter(Boolean);
  if (normalizedFields.length === 0) return false;
  return tokens.every((token) => normalizedFields.some((f) => f.includes(token)));
}
