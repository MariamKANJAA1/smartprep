/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Server-side Search Engine for SmartPrep AI.
 * Indexes active dataset sessions (columns/features, recommendations, raw rows),
 * reference datasets (PRELOADED_DATASETS), and application modules, with
 * validation, relevance scoring, filtering, sorting, and pagination.
 */

import { PRELOADED_DATASETS } from '../src/engine/datasets';
import { profileFeature } from '../src/engine/profiling';
import {
  MAX_SEARCH_QUERY_LENGTH,
  normalizeSearchText,
  tokenizeSearchQuery
} from '../src/engine/searchUtils';
import { NavPageId } from '../src/types/data';

export type SearchCategory = 'all' | 'feature' | 'recommendation' | 'row' | 'project' | 'module';
export type FeatureTypeFilter = 'all' | 'numeric' | 'categorical' | 'datetime' | 'issues';
export type SearchSortBy = 'relevance' | 'name' | 'missing_pct' | 'unique_count' | 'row_index';
export type SearchSortDir = 'asc' | 'desc';

export interface IndexedFeatureInput {
  name: string;
  effectiveType: string;
  missingPct: number;
  missingCount: number;
  uniqueCount: number;
  issues: string[];
  operation: string;
  reason: string;
  ruleId: string;
  priority: string;
  status: string;
  isTarget: boolean;
  sampleValues?: (string | number | null)[];
}

export interface IndexSessionPayload {
  sessionId?: string;
  datasetName: string;
  targetColumn?: string;
  totalRows?: number;
  features: IndexedFeatureInput[];
  rows?: Record<string, unknown>[];
}

export interface SearchResultItem {
  id: string;
  category: Exclude<SearchCategory, 'all'>;
  title: string;
  subtitle: string;
  description: string;
  score: number;
  targetPage: NavPageId;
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

export interface SearchQueryInput {
  q?: string;
  sessionId?: string;
  category?: string;
  featureType?: string;
  sort?: string;
  dir?: string;
  page?: string | number;
  limit?: string | number;
  browse?: string | boolean;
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

export class SearchValidationError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = 'SearchValidationError';
    this.status = status;
  }
}

const VALID_CATEGORIES = new Set<SearchCategory>(['all', 'feature', 'recommendation', 'row', 'project', 'module']);
const VALID_FEATURE_TYPES = new Set<FeatureTypeFilter>(['all', 'numeric', 'categorical', 'datetime', 'issues']);
const VALID_SORTS = new Set<SearchSortBy>(['relevance', 'name', 'missing_pct', 'unique_count', 'row_index']);
const VALID_DIRS = new Set<SearchSortDir>(['asc', 'desc']);

const MAX_SESSIONS = 50;
const MAX_INDEXED_FEATURES = 300;
const MAX_INDEXED_ROWS = 10_000;

interface IndexedDatasetSession {
  sessionId: string;
  datasetName: string;
  targetColumn: string;
  totalRows: number;
  features: IndexedFeatureInput[];
  rows: Record<string, unknown>[];
  updatedAt: number;
}

interface ModuleCatalogEntry {
  page: NavPageId;
  title: string;
  subtitle: string;
  keywords: string;
}

const MODULE_CATALOG: ModuleCatalogEntry[] = [
  { page: 'import_dataset', title: '01. Import & Setup', subtitle: 'Importer CSV, Excel, JSON et définir la cible', keywords: 'upload csv excel json target cible dataset apercu' },
  { page: 'recent_projects', title: 'Projets récents & Datasets', subtitle: 'Basculer entre les datasets multi-domaines', keywords: 'banque fraude iot rh churn immobilier enquete' },
  { page: 'dashboard', title: '02. Tableau de bord EDA', subtitle: 'Score qualité, types de variables et distributions', keywords: 'sante qualite manquants cible apercu' },
  { page: 'data_profiling', title: 'Profilage statistique (EDA)', subtitle: 'Statistiques, histogrammes, quartiles, outliers et corrélations', keywords: 'statistiques moyenne mediane skewness kurtosis boxplots heatmap scatter' },
  { page: 'feature_explorer', title: 'Explorateur de variables', subtitle: 'Inventaire complet des colonnes et correction des types', keywords: 'colonnes types variables table' },
  { page: 'data_quality', title: 'Qualité & Anomalies', subtitle: 'Matrice de complétude, doublons, outliers et data leakage', keywords: 'doublons manquants leakage anomalies' },
  { page: 'recommendations', title: '03. Recommandations', subtitle: 'Règles explicables par colonne et validation', keywords: 'imputation scaling encodage regles alternatives' },
  { page: 'missing_values', title: '04. Cleaning & Préparation', subtitle: 'Imputation, outliers, encodage, scaling et avant/après', keywords: 'imputation mediane moyenne mode knn winsorize log1p standard minmax robust' },
  { page: 'smote_module', title: '05. Déséquilibre & SMOTE', subtitle: 'Rééquilibrage SMOTE / SMOTENC strictement sur TRAIN', keywords: 'smote smotenc class_weight desequilibre minority' },
  { page: 'cross_validation', title: '06. Cross-Validation', subtitle: 'Validation croisée K-Fold et audit anti-leakage', keywords: 'kfold split train test audit fuite' },
  { page: 'model_lab', title: '07. Model Lab', subtitle: 'Entraînement et comparaison de 7 algorithmes ML', keywords: 'random forest logistic regression svm knn gradient boosting hyperparametres' },
  { page: 'final_evaluation', title: '08. Évaluation Finale', subtitle: 'Matrice de confusion, ROC-AUC, PR-AUC et F2-Score', keywords: 'confusion recall precision f1 f2 roc pr' },
  { page: 'explainability', title: '09. Interprétabilité', subtitle: 'Feature importance et validation humaine', keywords: 'importance shap explicabilite validation' },
  { page: 'deployment', title: '10. Déploiement & API', subtitle: 'Package Joblib, espace latent 3D et simulation API REST', keywords: 'api predict simulation joblib 3d' },
  { page: 'monitoring', title: '11. Monitoring Production', subtitle: 'Détection Data Drift et Concept Drift', keywords: 'drift surveillance alertes ks' },
  { page: 'reports', title: '12. Rapports & Exports', subtitle: 'Cahier Excel, datasets nettoyés et script Python', keywords: 'export csv xlsx python rapport' },
  { page: 'security', title: 'Sécurité & Garde-fous', subtitle: 'Neutralisation DDE CSV/Excel et validation de fichiers', keywords: 'dde injection securite extension' },
  { page: 'settings', title: 'Paramètres', subtitle: 'Thème clair/sombre et préférences du studio', keywords: 'theme dark light parametres' }
];

interface ProjectCatalogEntry {
  id: string;
  name: string;
  domain: string;
  description: string;
  recommendedTarget: string;
  taskType: string;
  rowCount: number;
  colCount: number;
}

function scoreMatch(
  tokens: string[],
  primaryField: string,
  secondaryFields: string[]
): { matched: boolean; score: number; matchedFields: string[] } {
  if (tokens.length === 0) {
    return { matched: true, score: 1, matchedFields: [] };
  }

  const primaryNorm = normalizeSearchText(primaryField);
  const secondaryNorms = secondaryFields.map((s) => ({ raw: s, norm: normalizeSearchText(s) }));
  const matchedSet = new Set<string>();
  let score = 0;

  for (const token of tokens) {
    let tokenMatched = false;

    if (primaryNorm === token) {
      score += 120;
      tokenMatched = true;
      matchedSet.add('name');
    } else if (primaryNorm.startsWith(token)) {
      score += 75;
      tokenMatched = true;
      matchedSet.add('name');
    } else if (primaryNorm.includes(token)) {
      score += 45;
      tokenMatched = true;
      matchedSet.add('name');
    }

    for (const sec of secondaryNorms) {
      if (sec.norm && sec.norm.includes(token)) {
        score += 18;
        tokenMatched = true;
        matchedSet.add(sec.raw.slice(0, 48));
      }
    }

    if (!tokenMatched) {
      return { matched: false, score: 0, matchedFields: [] };
    }
  }

  return { matched: true, score, matchedFields: Array.from(matchedSet) };
}

function matchesFeatureTypeFilter(feat: IndexedFeatureInput, filter: FeatureTypeFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'numeric') return feat.effectiveType.startsWith('numeric');
  if (filter === 'categorical') return feat.effectiveType.startsWith('categorical') || feat.effectiveType === 'binary';
  if (filter === 'datetime') return feat.effectiveType === 'datetime';
  if (filter === 'issues') return feat.issues.length > 0;
  return true;
}

export class SearchEngine {
  private sessions = new Map<string, IndexedDatasetSession>();
  private projects: ProjectCatalogEntry[] = [];

  constructor() {
    this.projects = PRELOADED_DATASETS.map((ds) => {
      const sample = ds.generate();
      return {
        id: ds.id,
        name: ds.name,
        domain: ds.domain,
        description: ds.description,
        recommendedTarget: ds.recommendedTarget,
        taskType: ds.taskType,
        rowCount: sample.length,
        colCount: sample[0] ? Object.keys(sample[0]).length : 0
      };
    });

    // Seed default session with real bank_fraud dataset so /api/search works immediately
    const def = PRELOADED_DATASETS[0];
    const rows = def.generate();
    const headers = Object.keys(rows[0] || {});
    const features: IndexedFeatureInput[] = headers.map((col) => {
      const prof = profileFeature(
        col,
        rows.map((r) => r[col]),
        rows.length
      );
      return {
        name: prof.name,
        effectiveType: prof.user_type || prof.detected_type,
        missingPct: prof.common_stats.missing_percentage,
        missingCount: prof.common_stats.missing_count,
        uniqueCount: prof.common_stats.unique_count,
        issues: prof.issues,
        operation: prof.user_decision.operation,
        reason: prof.recommendation.reason,
        ruleId: prof.recommendation.rule_id,
        priority: prof.recommendation.priority,
        status: prof.user_decision.status,
        isTarget: prof.name === def.recommendedTarget,
        sampleValues: prof.sample_values
      };
    });

    this.sessions.set('default', {
      sessionId: 'default',
      datasetName: def.name,
      targetColumn: def.recommendedTarget,
      totalRows: rows.length,
      features,
      rows,
      updatedAt: Date.now()
    });
  }

  public upsertSession(payload: IndexSessionPayload): { sessionId: string; indexedFeatures: number; indexedRows: number } {
    if (!payload || typeof payload !== 'object') {
      throw new SearchValidationError('Corps de requête invalide pour l’indexation.');
    }
    const rawId = typeof payload.sessionId === 'string' && payload.sessionId.trim()
      ? payload.sessionId.trim().slice(0, 64)
      : 'default';

    if (!/^[a-zA-Z0-9_-]+$/.test(rawId)) {
      throw new SearchValidationError('Identifiant de session invalide.');
    }

    if (typeof payload.datasetName !== 'string' || !payload.datasetName.trim()) {
      throw new SearchValidationError('Le nom du dataset (datasetName) est requis.');
    }

    if (!Array.isArray(payload.features)) {
      throw new SearchValidationError('La liste des variables (features) est requise.');
    }

    const sanitizedFeatures: IndexedFeatureInput[] = payload.features
      .slice(0, MAX_INDEXED_FEATURES)
      .filter((f) => f && typeof f.name === 'string' && f.name.trim().length > 0)
      .map((f) => ({
        name: String(f.name).slice(0, 160),
        effectiveType: String(f.effectiveType || 'unknown').slice(0, 64),
        missingPct: Number.isFinite(Number(f.missingPct)) ? Number(f.missingPct) : 0,
        missingCount: Number.isFinite(Number(f.missingCount)) ? Number(f.missingCount) : 0,
        uniqueCount: Number.isFinite(Number(f.uniqueCount)) ? Number(f.uniqueCount) : 0,
        issues: Array.isArray(f.issues) ? f.issues.map(String).slice(0, 20) : [],
        operation: String(f.operation || 'keep_as_is').slice(0, 64),
        reason: String(f.reason || '').slice(0, 400),
        ruleId: String(f.ruleId || '').slice(0, 64),
        priority: String(f.priority || 'medium').slice(0, 32),
        status: String(f.status || 'proposed').slice(0, 32),
        isTarget: Boolean(f.isTarget),
        sampleValues: Array.isArray(f.sampleValues) ? f.sampleValues.slice(0, 10) : []
      }));

    const rawRows = Array.isArray(payload.rows) ? payload.rows.slice(0, MAX_INDEXED_ROWS) : [];
    const sanitizedRows = rawRows.filter((r) => r && typeof r === 'object' && !Array.isArray(r));

    // Evict oldest non-default session if capacity reached
    if (!this.sessions.has(rawId) && this.sessions.size >= MAX_SESSIONS) {
      let oldestKey: string | null = null;
      let oldestTime = Infinity;
      for (const [k, v] of this.sessions.entries()) {
        if (k !== 'default' && v.updatedAt < oldestTime) {
          oldestTime = v.updatedAt;
          oldestKey = k;
        }
      }
      if (oldestKey) this.sessions.delete(oldestKey);
    }

    this.sessions.set(rawId, {
      sessionId: rawId,
      datasetName: payload.datasetName.trim().slice(0, 160),
      targetColumn: typeof payload.targetColumn === 'string' ? payload.targetColumn.slice(0, 160) : '',
      totalRows: Number.isFinite(Number(payload.totalRows)) ? Number(payload.totalRows) : sanitizedRows.length,
      features: sanitizedFeatures,
      rows: sanitizedRows,
      updatedAt: Date.now()
    });

    return {
      sessionId: rawId,
      indexedFeatures: sanitizedFeatures.length,
      indexedRows: sanitizedRows.length
    };
  }

  public executeSearch(input: SearchQueryInput): SearchResponsePayload {
    const start = performance.now();

    const rawQuery = input.q === undefined ? '' : String(input.q);
    if (rawQuery.length > MAX_SEARCH_QUERY_LENGTH) {
      throw new SearchValidationError(`Requête trop longue (${MAX_SEARCH_QUERY_LENGTH} caractères maximum).`);
    }
    const query = rawQuery.trim();
    const tokens = tokenizeSearchQuery(query);

    const category = (input.category ? String(input.category) : 'all') as SearchCategory;
    if (!VALID_CATEGORIES.has(category)) {
      throw new SearchValidationError(`Catégorie de recherche invalide : "${category}".`);
    }

    const featureType = (input.featureType ? String(input.featureType) : 'all') as FeatureTypeFilter;
    if (!VALID_FEATURE_TYPES.has(featureType)) {
      throw new SearchValidationError(`Filtre de type invalide : "${featureType}".`);
    }

    const sort = (input.sort ? String(input.sort) : 'relevance') as SearchSortBy;
    if (!VALID_SORTS.has(sort)) {
      throw new SearchValidationError(`Critère de tri invalide : "${sort}".`);
    }

    const defaultDir: SearchSortDir = sort === 'name' || sort === 'row_index' ? 'asc' : 'desc';
    const dir = (input.dir ? String(input.dir) : defaultDir) as SearchSortDir;
    if (!VALID_DIRS.has(dir)) {
      throw new SearchValidationError(`Direction de tri invalide : "${dir}".`);
    }

    const page = input.page !== undefined ? Number(input.page) : 1;
    if (!Number.isInteger(page) || page < 1) {
      throw new SearchValidationError('Le numéro de page doit être un entier >= 1.');
    }

    const limit = input.limit !== undefined ? Number(input.limit) : 20;
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new SearchValidationError('Le paramètre limit doit être un entier entre 1 et 100.');
    }

    const requestedSessionId =
      typeof input.sessionId === 'string' && input.sessionId.trim() ? input.sessionId.trim() : 'default';
    const session = this.sessions.get(requestedSessionId) || this.sessions.get('default')!;
    const browse = input.browse === true || input.browse === 'true' || input.browse === '1';

    // Empty query in global "all" mode returns a clean empty result set unless browse=true
    if (tokens.length === 0 && category === 'all' && !browse && featureType === 'all') {
      return {
        query,
        sessionId: session.sessionId,
        datasetName: session.datasetName,
        category,
        featureType,
        sort,
        dir,
        page,
        limit,
        total: 0,
        totalPages: 0,
        hasMore: false,
        took_ms: Number((performance.now() - start).toFixed(2)),
        facets: { all: 0, feature: 0, recommendation: 0, row: 0, project: 0, module: 0 },
        results: []
      };
    }

    const allMatches: SearchResultItem[] = [];

    // 1. Active dataset features / columns
    for (const feat of session.features) {
      if (!matchesFeatureTypeFilter(feat, featureType)) continue;
      const sampleText = (feat.sampleValues || []).map((v) => String(v ?? '')).join(' ');
      const m = scoreMatch(tokens, feat.name, [
        feat.effectiveType,
        feat.issues.join(' '),
        feat.operation,
        feat.isTarget ? 'cible target' : '',
        sampleText
      ]);
      if (!m.matched) continue;

      allMatches.push({
        id: `feature:${feat.name}`,
        category: 'feature',
        title: feat.name,
        subtitle: `${feat.effectiveType}${feat.isTarget ? ' · Cible' : ''}`,
        description: `${feat.missingPct}% manquants · ${feat.uniqueCount} uniques${
          feat.issues.length ? ` · ${feat.issues.length} anomalie(s)` : ''
        }`,
        score: m.score + (feat.isTarget ? 5 : 0),
        targetPage: 'data_profiling',
        featureName: feat.name,
        matchedFields: m.matchedFields,
        meta: {
          type: feat.effectiveType,
          missingPct: feat.missingPct,
          uniqueCount: feat.uniqueCount,
          issuesCount: feat.issues.length,
          operation: feat.operation,
          status: feat.status,
          isTarget: feat.isTarget
        }
      });
    }

    // 2. Recommendations (only non-target features)
    for (const feat of session.features) {
      if (feat.isTarget) continue;
      if (!matchesFeatureTypeFilter(feat, featureType)) continue;
      const m = scoreMatch(tokens, `${feat.name} ${feat.operation}`, [
        feat.reason,
        feat.ruleId,
        feat.priority,
        feat.status,
        feat.issues.join(' ')
      ]);
      if (!m.matched) continue;

      allMatches.push({
        id: `rec:${feat.name}`,
        category: 'recommendation',
        title: `${feat.name} → ${feat.operation}`,
        subtitle: `Règle ${feat.ruleId || 'AUTO'} · Priorité ${feat.priority}`,
        description: feat.reason || 'Recommandation statistique automatique',
        score: m.score - 2,
        targetPage: 'recommendations',
        featureName: feat.name,
        matchedFields: m.matchedFields,
        meta: {
          type: feat.effectiveType,
          missingPct: feat.missingPct,
          uniqueCount: feat.uniqueCount,
          issuesCount: feat.issues.length,
          priority: feat.priority,
          status: feat.status,
          operation: feat.operation
        }
      });
    }

    // 3. Raw dataset rows (only when searching with tokens or explicitly browsing category='row')
    if (featureType === 'all' && (tokens.length > 0 || category === 'row')) {
      const maxRowMatches = category === 'row' ? 500 : 60;
      let matchedRowCount = 0;

      for (let i = 0; i < session.rows.length; i++) {
        const row = session.rows[i];
        const rowNumber = i + 1;
        const entries = Object.entries(row);
        const flatValues = entries.map(([k, v]) => `${k} ${v === null || v === undefined ? 'NaN' : String(v)}`);
        const m = scoreMatch(tokens, `#${rowNumber}`, flatValues);
        if (!m.matched) continue;

        const previewPairs = entries
          .slice(0, 4)
          .map(([k, v]) => `${k}=${v === null || v === undefined || v === '' ? 'NaN' : String(v)}`)
          .join(' · ');

        allMatches.push({
          id: `row:${rowNumber}`,
          category: 'row',
          title: `Ligne #${rowNumber} (${session.datasetName})`,
          subtitle: `${entries.length} colonnes`,
          description: previewPairs,
          score: m.score - 10,
          targetPage: 'import_dataset',
          rowIndex: i,
          rowData: row,
          matchedFields: m.matchedFields,
          meta: {
            colCount: entries.length
          }
        });

        matchedRowCount++;
        if (matchedRowCount >= maxRowMatches) break;
      }
    }

    // 4. Preloaded / Reference Datasets (Projects)
    if (featureType === 'all') {
      for (const proj of this.projects) {
        const m = scoreMatch(tokens, proj.name, [
          proj.domain,
          proj.description,
          proj.recommendedTarget,
          proj.taskType
        ]);
        if (!m.matched) continue;

        allMatches.push({
          id: `project:${proj.id}`,
          category: 'project',
          title: proj.name,
          subtitle: `${proj.domain} · ${proj.taskType}`,
          description: `${proj.rowCount} lignes × ${proj.colCount} col. · Cible : ${proj.recommendedTarget}`,
          score: m.score,
          targetPage: 'recent_projects',
          projectId: proj.id,
          matchedFields: m.matchedFields,
          meta: {
            domain: proj.domain,
            taskType: proj.taskType,
            rowCount: proj.rowCount,
            colCount: proj.colCount
          }
        });
      }

      // 5. Studio Modules / Navigation Pages
      for (const mod of MODULE_CATALOG) {
        const m = scoreMatch(tokens, mod.title, [mod.subtitle, mod.keywords, mod.page]);
        if (!m.matched) continue;

        allMatches.push({
          id: `module:${mod.page}`,
          category: 'module',
          title: mod.title,
          subtitle: 'Module du Studio SmartPrep',
          description: mod.subtitle,
          score: m.score - 5,
          targetPage: mod.page,
          matchedFields: m.matchedFields,
          meta: {}
        });
      }
    }

    // Compute accurate facets BEFORE applying category slice
    const facets: Record<SearchCategory, number> = {
      all: allMatches.length,
      feature: 0,
      recommendation: 0,
      row: 0,
      project: 0,
      module: 0
    };
    for (const item of allMatches) {
      facets[item.category]++;
    }

    const categoryFiltered = category === 'all' ? allMatches : allMatches.filter((r) => r.category === category);

    // Deterministic sorting
    const CATEGORY_RANK: Record<Exclude<SearchCategory, 'all'>, number> = {
      feature: 0,
      recommendation: 1,
      module: 2,
      project: 3,
      row: 4
    };

    const sorted = [...categoryFiltered].sort((a, b) => {
      let cmp = 0;
      switch (sort) {
        case 'name':
          cmp = a.title.localeCompare(b.title, 'fr');
          break;
        case 'missing_pct':
          cmp = (a.meta.missingPct ?? -1) - (b.meta.missingPct ?? -1);
          break;
        case 'unique_count':
          cmp = (a.meta.uniqueCount ?? -1) - (b.meta.uniqueCount ?? -1);
          break;
        case 'row_index':
          cmp = (a.rowIndex ?? Number.MAX_SAFE_INTEGER) - (b.rowIndex ?? Number.MAX_SAFE_INTEGER);
          break;
        case 'relevance':
        default:
          cmp = a.score - b.score;
          if (cmp === 0) {
            return CATEGORY_RANK[a.category] - CATEGORY_RANK[b.category] || a.title.localeCompare(b.title, 'fr');
          }
          break;
      }
      if (cmp === 0) {
        return a.title.localeCompare(b.title, 'fr');
      }
      return dir === 'asc' ? cmp : -cmp;
    });

    const total = sorted.length;
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
    const offset = (page - 1) * limit;
    const paginated = sorted.slice(offset, offset + limit);

    return {
      query,
      sessionId: session.sessionId,
      datasetName: session.datasetName,
      category,
      featureType,
      sort,
      dir,
      page,
      limit,
      total,
      totalPages,
      hasMore: page < totalPages,
      took_ms: Number((performance.now() - start).toFixed(2)),
      facets,
      results: paginated
    };
  }
}
