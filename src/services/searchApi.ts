/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Frontend client for the backend Search & Indexing API (/api/search, /api/search/index).
 */

import { DatasetState } from '../types/data';

export type SearchCategory = 'all' | 'feature' | 'recommendation' | 'row' | 'project' | 'module';
export type FeatureTypeFilter = 'all' | 'numeric' | 'categorical' | 'datetime' | 'issues';
export type SearchSortBy = 'relevance' | 'name' | 'missing_pct' | 'unique_count' | 'row_index';
export type SearchSortDir = 'asc' | 'desc';

export interface SearchResultItem {
  id: string;
  category: Exclude<SearchCategory, 'all'>;
  title: string;
  subtitle: string;
  description: string;
  score: number;
  targetPage: string;
  featureName?: string;
  projectId?: string;
  rowIndex?: number;
  rowData?: Record<string, unknown>;
  matchedFields: string[];
  meta: {
    type?: string;
    missingPct?: number;
    uniqueCount?: number;
    issuesCount?: number;
    priority?: string;
    status?: string;
    operation?: string;
    isTarget?: boolean;
    domain?: string;
    taskType?: string;
    rowCount?: number;
    colCount?: number;
  };
}

export interface SearchResponsePayload {
  query: string;
  sessionId: string;
  datasetName: string;
  category: SearchCategory;
  featureType: FeatureTypeFilter;
  sort: SearchSortBy;
  dir: SearchSortDir;
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasMore: boolean;
  took_ms: number;
  facets: Record<SearchCategory, number>;
  results: SearchResultItem[];
}

export interface SearchRequestParams {
  q: string;
  sessionId: string;
  category?: SearchCategory;
  featureType?: FeatureTypeFilter;
  sort?: SearchSortBy;
  dir?: SearchSortDir;
  page?: number;
  limit?: number;
  browse?: boolean;
}

export function buildIndexPayload(sessionId: string, datasetState: DatasetState) {
  const targetCol = datasetState.target.column_name;
  const features = Object.values(datasetState.features).map((f) => ({
    name: f.name,
    effectiveType: f.user_type || f.detected_type,
    missingPct: f.common_stats.missing_percentage,
    missingCount: f.common_stats.missing_count,
    uniqueCount: f.common_stats.unique_count,
    issues: f.issues,
    operation: f.user_decision.operation,
    reason: f.recommendation.reason,
    ruleId: f.recommendation.rule_id,
    priority: f.recommendation.priority,
    status: f.user_decision.status,
    isTarget: f.name === targetCol,
    sampleValues: f.sample_values
  }));

  return {
    sessionId,
    datasetName: datasetState.name,
    targetColumn: targetCol,
    totalRows: datasetState.total_rows,
    features,
    rows: datasetState.raw_data.slice(0, 10000)
  };
}

export async function syncDatasetToSearchBackend(
  sessionId: string,
  datasetState: DatasetState | null
): Promise<boolean> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined' || !datasetState) {
    return false;
  }

  try {
    const res = await fetch('/api/search/index', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildIndexPayload(sessionId, datasetState))
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchSearchResults(
  params: SearchRequestParams,
  signal?: AbortSignal
): Promise<SearchResponsePayload> {
  const qs = new URLSearchParams();
  qs.set('q', params.q);
  qs.set('sessionId', params.sessionId);
  if (params.category) qs.set('category', params.category);
  if (params.featureType) qs.set('featureType', params.featureType);
  if (params.sort) qs.set('sort', params.sort);
  if (params.dir) qs.set('dir', params.dir);
  if (params.page !== undefined) qs.set('page', String(params.page));
  if (params.limit !== undefined) qs.set('limit', String(params.limit));
  if (params.browse) qs.set('browse', 'true');

  const res = await fetch(`/api/search?${qs.toString()}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Erreur serveur (${res.status}) lors de la recherche.`);
  }
  return data as SearchResponsePayload;
}
