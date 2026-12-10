/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { create } from 'zustand';
import {
  DatasetState,
  FeatureDataType,
  FeatureProfile,
  PreprocessingMode,
  TransformationOperation
} from '../types/data';
import { PRELOADED_DATASETS } from '../engine/datasets';
import { parseCSV, parseExcel, parseJSONRecords } from '../engine/dataParser';
import { analyzeTargetColumn, calculateQualityScore, profileFeature } from '../engine/profiling';
import {
  applyTransform,
  fitFeatureTransformer,
  TransformationAuditRecord,
  validateFinalDataset
} from '../engine/preprocessing';
import { applySmoteOnTrain, stratifiedTrainTestSplit } from '../engine/smote';
import { trainAndEvaluateModels } from '../engine/mlModels';
import { validateUploadFile } from '../engine/security';
import { formatOperationLabel, reprofileFeatureWithUserType } from '../engine/analytics';

export type NavPageId =
  | 'home'
  | 'dashboard'
  | 'eda'
  | 'preprocessing'
  | 'execution'
  | 'recent_projects'
  | 'import_dataset'
  | 'data_profiling'
  | 'feature_explorer'
  | 'data_quality'
  | 'recommendations'
  | 'missing_values'
  | 'outliers_analysis'
  | 'encoding_studio'
  | 'scaling_studio'
  | 'feature_engineering'
  | 'feature_selection'
  | 'before_after'
  | 'leakage_audit'
  | 'class_imbalance'
  | 'dataset_splitting'
  | 'model_training'
  | 'hyperparameter_tuning'
  | 'evaluation'
  | 'latent_space_3d'
  | 'api_simulation'
  | 'ml_pipeline'
  | 'reports'
  | 'export_center'
  | 'model_registry'
  | 'security'
  | 'settings';

export interface ProjectSummary {
  id: string;
  name: string;
  domain: string;
  rows: number;
  columns: number;
  qualityScore: number;
  taskType: string;
  updatedAt: string;
  preloadedId?: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  detail?: string;
}

export interface MLSettings {
  smoteMethod: 'smote' | 'smotenc' | 'class_weight' | 'none';
  samplingStrategy: number;
  kNeighborsSmote: number;
  modelsToRun: string[];
  cvFolds: number;
  optimizeThreshold: boolean;
  metricForBest: 'f2_score' | 'recall' | 'f1_score' | 'roc_auc' | 'accuracy';
  hyperparams: {
    n_estimators: number;
    max_depth: number;
    k_neighbors: number;
    c_regularization: number;
  };
}

interface WorkspaceStore {
  theme: 'dark' | 'light';
  activePage: NavPageId;
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  datasetState: DatasetState | null;
  auditTrail: TransformationAuditRecord[];
  recentProjects: ProjectSummary[];
  selectedFeatureName: string | null;
  rightPanelOpen: boolean;
  isProcessing: boolean;
  uploadError: string | null;
  globalSearch: string;
  toast: ToastMessage | null;
  mlSettings: MLSettings;

  // Actions
  setTheme: (theme: 'dark' | 'light') => void;
  toggleTheme: () => void;
  setActivePage: (page: NavPageId) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setMobileNavOpen: (open: boolean) => void;
  setGlobalSearch: (q: string) => void;
  selectFeature: (name: string | null, openPanel?: boolean) => void;
  setRightPanelOpen: (open: boolean) => void;
  clearToast: () => void;
  showToast: (t: Omit<ToastMessage, 'id'>) => void;

  loadPreloadedDataset: (datasetId: string, navigateTo?: NavPageId) => void;
  importCustomFile: (file: File) => Promise<boolean>;
  selectTargetColumn: (colName: string) => void;
  setPreprocessingMode: (mode: PreprocessingMode) => void;
  setSplitConfig: (config: {
    train_split?: number;
    split_strategy?: DatasetState['split_strategy'];
    group_column?: string;
    random_state?: number;
  }) => void;
  updateFeatureType: (featureName: string, userType: FeatureDataType) => void;
  updateFeatureDecision: (
    featureName: string,
    operation: TransformationOperation,
    status: FeatureProfile['user_decision']['status'],
    options?: { secondaryOperation?: TransformationOperation; parameters?: Record<string, any> }
  ) => void;
  acceptAllRecommendations: () => void;
  executePreprocessing: () => boolean;
  updateMLSettings: (patch: Partial<MLSettings>) => void;
  runMLTraining: (overrideMethod?: MLSettings['smoteMethod']) => void;
  selectModel: (modelId: string) => void;
}

function buildStateFromRows(
  name: string,
  rawRows: Record<string, any>[],
  targetColName?: string,
  fileFormat: string = 'CSV'
): DatasetState {
  const totalRows = rawRows.length;
  const headers = Object.keys(rawRows[0] || {});
  const totalCols = headers.length;
  const totalCells = totalRows * totalCols;

  let totalMissing = 0;
  const features: Record<string, FeatureProfile> = {};

  headers.forEach((h) => {
    const colValues = rawRows.map((r) => r[h]);
    const prof = profileFeature(h, colValues, totalRows);
    totalMissing += prof.common_stats.missing_count;
    features[h] = prof;
  });

  const dupCount = totalRows - new Set(rawRows.map((r) => JSON.stringify(r))).size;
  const qualityScore = calculateQualityScore(totalCells, totalMissing, dupCount, totalRows, features);

  const chosenTarget =
    targetColName !== undefined
      ? targetColName && headers.includes(targetColName)
        ? targetColName
        : ''
      : headers[headers.length - 1] || '';

  const targetAnalysis = analyzeTargetColumn(
    chosenTarget,
    chosenTarget ? rawRows.map((r) => r[chosenTarget]) : [],
    chosenTarget ? features[chosenTarget] : undefined
  );

  // If a categorical/binary feature has missing values AND would need encoding afterwards,
  // pre-populate a sensible secondary_operation so automated/accepted workflows stay ML-ready
  Object.values(features).forEach((feat) => {
    if (feat.name === chosenTarget) return;
    if (
      (feat.recommendation.operation === 'mode_imputation' ||
        feat.recommendation.operation === 'constant_imputation') &&
      (feat.detected_type === 'categorical_nominal' ||
        feat.detected_type === 'categorical_ordinal' ||
        feat.detected_type === 'binary')
    ) {
      feat.user_decision.secondary_operation =
        feat.detected_type === 'binary' ? 'binary_encode' : 'one_hot_encode';
    }
  });

  return {
    id: `proj_${Date.now()}`,
    name,
    file_format: fileFormat,
    total_rows: totalRows,
    total_columns: totalCols,
    total_cells: totalCells,
    total_missing: totalMissing,
    missing_percentage: totalCells > 0 ? Number(((totalMissing / totalCells) * 100).toFixed(2)) : 0,
    duplicate_rows: dupCount,
    memory_kb: Math.max(1, Math.round(totalCells * 0.08)),
    quality_score: qualityScore,
    raw_data: rawRows,
    headers,
    features,
    target: targetAnalysis,
    preprocessing_mode: 'hybrid',
    train_split: 0.9,
    test_split: 0.1,
    split_strategy: 'random_stratified',
    random_state: 42,
    models: [],
    pipeline_version: '1.0.0',
    created_at: new Date().toISOString()
  };
}

function splitDatasetRows(state: DatasetState): {
  trainRows: Record<string, any>[];
  testRows: Record<string, any>[];
} {
  const { raw_data, target, train_split, split_strategy, group_column, random_state, features } = state;
  const targetCol = target.column_name;

  if (split_strategy === 'chronological') {
    const dtCol = Object.values(features).find((f) => f.detected_type === 'datetime')?.name;
    const sorted = dtCol
      ? [...raw_data].sort((a, b) => Date.parse(String(a[dtCol] || '')) - Date.parse(String(b[dtCol] || '')))
      : [...raw_data];
    const cut = Math.max(1, Math.min(sorted.length - 1, Math.floor(sorted.length * train_split)));
    return {
      trainRows: sorted.slice(0, cut).map((r) => ({ ...r })),
      testRows: sorted.slice(cut).map((r) => ({ ...r }))
    };
  }

  if (split_strategy === 'group' && group_column) {
    const groups: Record<string, Record<string, any>[]> = {};
    raw_data.forEach((r) => {
      const g = String(r[group_column] ?? 'ungrouped');
      if (!groups[g]) groups[g] = [];
      groups[g].push({ ...r });
    });
    const groupKeys = Object.keys(groups);
    const cut = Math.max(1, Math.min(groupKeys.length - 1, Math.floor(groupKeys.length * train_split)));
    const trainRows: Record<string, any>[] = [];
    const testRows: Record<string, any>[] = [];
    groupKeys.forEach((g, idx) => {
      if (idx < cut) trainRows.push(...groups[g]);
      else testRows.push(...groups[g]);
    });
    return { trainRows, testRows };
  }

  return stratifiedTrainTestSplit(raw_data, targetCol, train_split, random_state);
}

const initialDatasetDef = PRELOADED_DATASETS[0];
const initialState = buildStateFromRows(
  initialDatasetDef.name,
  initialDatasetDef.generate(),
  initialDatasetDef.recommendedTarget,
  'CSV'
);

const initialRecentProjects: ProjectSummary[] = PRELOADED_DATASETS.map((ds) => ({
  id: ds.id,
  name: ds.name,
  domain: ds.domain,
  rows: ds.id === 'bank_fraud' ? 250 : ds.id === 'synthetic_edge' ? 100 : 200,
  columns: ds.id === 'bank_fraud' ? 14 : 8,
  qualityScore: ds.id === 'bank_fraud' ? initialState.quality_score : ds.id === 'synthetic_edge' ? 68 : 94,
  taskType: ds.taskType,
  updatedAt: new Date().toISOString(),
  preloadedId: ds.id
}));

export const useWorkspaceStore = create<WorkspaceStore>((set, get) => ({
  theme: 'light',
  activePage: 'home',
  sidebarCollapsed: false,
  mobileNavOpen: false,
  datasetState: initialState,
  auditTrail: [],
  recentProjects: initialRecentProjects,
  selectedFeatureName: initialState.headers[4] || initialState.headers[0] || null,
  rightPanelOpen: false,
  isProcessing: false,
  uploadError: null,
  globalSearch: '',
  toast: null,
  mlSettings: {
    smoteMethod: 'smotenc',
    samplingStrategy: 1.0,
    kNeighborsSmote: 5,
    modelsToRun: [
      'dummy_classifier',
      'logistic_regression',
      'decision_tree',
      'random_forest',
      'knn_classifier',
      'svm_classifier',
      'gradient_boosting'
    ],
    cvFolds: 5,
    optimizeThreshold: true,
    metricForBest: 'f2_score',
    hyperparams: {
      n_estimators: 100,
      max_depth: 8,
      k_neighbors: 5,
      c_regularization: 1.0
    }
  },

  setTheme: (theme) => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    set({ theme });
  },

  toggleTheme: () => {
    const next = get().theme === 'dark' ? 'light' : 'dark';
    document.documentElement.classList.toggle('dark', next === 'dark');
    set({ theme: next });
  },

  setActivePage: (page) => set({ activePage: page, mobileNavOpen: false }),
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
  setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
  setGlobalSearch: (q) => set({ globalSearch: q }),

  selectFeature: (name, openPanel = false) =>
    set((state) => ({
      selectedFeatureName: name,
      rightPanelOpen: openPanel ? Boolean(name) : state.rightPanelOpen
    })),

  setRightPanelOpen: (open) => set({ rightPanelOpen: open }),
  clearToast: () => set({ toast: null }),
  showToast: (t) => set({ toast: { ...t, id: String(Date.now()) } }),

  loadPreloadedDataset: (datasetId, navigateTo) => {
    const def = PRELOADED_DATASETS.find((d) => d.id === datasetId) || PRELOADED_DATASETS[0];
    const rows = def.generate();
    const nextState = buildStateFromRows(def.name, rows, def.recommendedTarget, 'CSV');

    const defaultModels =
      nextState.target.task_type === 'regression'
        ? ['dummy_regressor', 'linear_regression', 'ridge_regression', 'decision_tree_reg', 'random_forest_reg']
        : [
            'dummy_classifier',
            'logistic_regression',
            'decision_tree',
            'random_forest',
            'knn_classifier',
            'svm_classifier',
            'gradient_boosting'
          ];

    set((state) => ({
      datasetState: nextState,
      auditTrail: [],
      selectedFeatureName: nextState.headers.find((h) => h !== nextState.target.column_name) || nextState.headers[0] || null,
      uploadError: null,
      activePage: navigateTo || state.activePage,
      mlSettings: {
        ...state.mlSettings,
        modelsToRun: defaultModels,
        metricForBest: nextState.target.task_type === 'classification_binary' ? 'f2_score' : 'f1_score'
      },
      toast: {
        id: String(Date.now()),
        type: 'success',
        title: 'Dataset chargé',
        detail: `${def.name} (${nextState.total_rows} lignes · ${nextState.total_columns} colonnes)`
      }
    }));
  },

  importCustomFile: async (file) => {
    set({ uploadError: null, isProcessing: true });
    const validation = validateUploadFile(file.name, file.size);
    if (!validation.valid) {
      set({
        isProcessing: false,
        uploadError: validation.error || 'Fichier rejeté par la validation de sécurité.'
      });
      return false;
    }

    try {
      const ext = file.name.split('.').pop()?.toLowerCase();
      let rows: Record<string, any>[] = [];
      let formatLabel = 'CSV';

      if (ext === 'xlsx' || ext === 'xls') {
        const buffer = await file.arrayBuffer();
        const parsed = parseExcel(buffer);
        rows = parsed.rows;
        formatLabel = 'Excel XLSX';
      } else if (ext === 'json') {
        const text = await file.text();
        const parsed = parseJSONRecords(text);
        rows = parsed.rows;
        formatLabel = 'JSON';
      } else {
        const text = await file.text();
        const parsed = parseCSV(text);
        rows = parsed.rows;
        formatLabel = ext === 'tsv' ? 'TSV' : 'CSV';
      }

      if (rows.length === 0) {
        set({
          isProcessing: false,
          uploadError: 'Le fichier ne contient aucune ligne exploitable.'
        });
        return false;
      }

      const nextState = buildStateFromRows(file.name, rows, undefined, formatLabel);
      const newProject: ProjectSummary = {
        id: nextState.id,
        name: nextState.name,
        domain: 'Import Utilisateur',
        rows: nextState.total_rows,
        columns: nextState.total_columns,
        qualityScore: nextState.quality_score,
        taskType: nextState.target.task_type,
        updatedAt: nextState.created_at
      };

      set((state) => ({
        datasetState: nextState,
        auditTrail: [],
        recentProjects: [newProject, ...state.recentProjects.slice(0, 9)],
        selectedFeatureName: nextState.headers[0] || null,
        isProcessing: false,
        toast: {
          id: String(Date.now()),
          type: 'success',
          title: 'Importation réussie',
          detail: `${nextState.name} analysé (${nextState.total_rows} observations, ${nextState.total_columns} variables).`
        }
      }));
      return true;
    } catch (err: any) {
      set({
        isProcessing: false,
        uploadError: `Erreur d'analyse : ${err?.message || 'Format invalide'}`
      });
      return false;
    }
  },

  selectTargetColumn: (colName) => {
    const ds = get().datasetState;
    if (!ds) return;
    const targetAnalysis = analyzeTargetColumn(
      colName,
      colName ? ds.raw_data.map((r) => r[colName]) : [],
      colName ? ds.features[colName] : undefined
    );
    const defaultModels =
      targetAnalysis.task_type === 'regression'
        ? ['dummy_regressor', 'linear_regression', 'ridge_regression', 'decision_tree_reg', 'random_forest_reg']
        : [
            'dummy_classifier',
            'logistic_regression',
            'decision_tree',
            'random_forest',
            'knn_classifier',
            'svm_classifier',
            'gradient_boosting'
          ];

    set((state) => ({
      datasetState: state.datasetState
        ? {
            ...state.datasetState,
            target: targetAnalysis,
            processed_train_data: undefined,
            processed_test_data: undefined,
            models: []
          }
        : null,
      mlSettings: {
        ...state.mlSettings,
        modelsToRun: defaultModels
      }
    }));
  },

  setPreprocessingMode: (mode) =>
    set((state) => ({
      datasetState: state.datasetState ? { ...state.datasetState, preprocessing_mode: mode } : null
    })),

  setSplitConfig: (config) =>
    set((state) => {
      if (!state.datasetState) return state;
      const trainSplit = config.train_split ?? state.datasetState.train_split;
      return {
        datasetState: {
          ...state.datasetState,
          train_split: trainSplit,
          test_split: Number((1 - trainSplit).toFixed(2)),
          split_strategy: config.split_strategy ?? state.datasetState.split_strategy,
          group_column: config.group_column ?? state.datasetState.group_column,
          random_state: config.random_state ?? state.datasetState.random_state
        }
      };
    }),

  updateFeatureType: (featureName, userType) => {
    const ds = get().datasetState;
    if (!ds || !ds.features[featureName]) return;
    const rawValues = ds.raw_data.map((r) => r[featureName]);
    const updatedFeat = reprofileFeatureWithUserType(ds.features[featureName], rawValues, userType);
    set({
      datasetState: {
        ...ds,
        features: {
          ...ds.features,
          [featureName]: updatedFeat
        }
      },
      toast: {
        id: String(Date.now()),
        type: 'info',
        title: 'Type statistique mis à jour',
        detail: `${featureName} redéfini en ${userType}. Règle recalculée (${updatedFeat.recommendation.rule_id}).`
      }
    });
  },

  updateFeatureDecision: (featureName, operation, status, options) => {
    const ds = get().datasetState;
    if (!ds || !ds.features[featureName]) return;
    const feat = ds.features[featureName];

    const updated: FeatureProfile = {
      ...feat,
      user_decision: {
        ...feat.user_decision,
        operation,
        secondary_operation:
          options?.secondaryOperation !== undefined
            ? options.secondaryOperation
            : feat.user_decision.secondary_operation,
        parameters: options?.parameters ? { ...options.parameters } : { ...feat.user_decision.parameters },
        status,
        decided_at: new Date().toISOString()
      }
    };

    set({
      datasetState: {
        ...ds,
        features: {
          ...ds.features,
          [featureName]: updated
        }
      }
    });
  },

  acceptAllRecommendations: () => {
    const ds = get().datasetState;
    if (!ds) return;
    const nextFeatures: Record<string, FeatureProfile> = {};
    Object.entries(ds.features).forEach(([k, feat]) => {
      nextFeatures[k] = {
        ...feat,
        user_decision: {
          ...feat.user_decision,
          operation: feat.recommendation.operation,
          parameters: { ...feat.recommendation.parameters },
          status: 'accepted',
          decided_at: new Date().toISOString()
        }
      };
    });
    set({
      datasetState: { ...ds, features: nextFeatures },
      toast: {
        id: String(Date.now()),
        type: 'success',
        title: 'Recommandations validées',
        detail: `Toutes les décisions (${Object.keys(nextFeatures).length} variables) sont acceptées et prêtes pour exécution.`
      }
    });
  },

  executePreprocessing: () => {
    const ds = get().datasetState;
    if (!ds) return false;

    const targetCol = ds.target.column_name;
    const { trainRows, testRows } = splitDatasetRows(ds);

    let currentTrain = trainRows.map((r) => ({ ...r }));
    let currentTest = testRows.map((r) => ({ ...r }));
    const auditRecords: TransformationAuditRecord[] = [];
    const updatedFeatures: Record<string, FeatureProfile> = { ...ds.features };

    Object.values(ds.features).forEach((feat) => {
      if (feat.name === targetCol) return;

      const ops: TransformationOperation[] = [feat.user_decision.operation];
      if (
        feat.user_decision.secondary_operation &&
        feat.user_decision.secondary_operation !== 'keep_as_is' &&
        feat.user_decision.operation !== 'drop_column' &&
        feat.user_decision.operation !== feat.user_decision.secondary_operation
      ) {
        ops.push(feat.user_decision.secondary_operation);
      }

      let lastCreatedCols: string[] = [];
      let lastTrainParams: Record<string, any> = {};
      let appliedOp = feat.user_decision.operation;

      for (const op of ops) {
        const trainVals = currentTrain.map((r) => r[feat.name]);
        const beforeMissing = trainVals.filter((v) => v === null || v === undefined || v === '').length;

        if (op === 'keep_as_is') {
          auditRecords.push({
            feature_name: feat.name,
            operation: op,
            rule_id: feat.recommendation.rule_id,
            recommended_action: formatOperationLabel(feat.recommendation.operation),
            user_action: formatOperationLabel(op),
            applied_action: formatOperationLabel(op),
            parameters: {},
            train_learned_parameters: {},
            created_features: [],
            removed_features: [],
            before_stats: { missing_count: beforeMissing, mean: feat.numeric_stats?.mean },
            after_stats: { missing_count: beforeMissing, mean: feat.numeric_stats?.mean },
            status: 'ignored',
            timestamp: new Date().toISOString()
          });
          continue;
        }

        const params = fitFeatureTransformer(feat.name, op, trainVals, feat);
        const resTrain = applyTransform(currentTrain, feat.name, op, params, feat.user_decision.parameters);
        const resTest = applyTransform(currentTest, feat.name, op, params, feat.user_decision.parameters);

        currentTrain = resTrain.updatedRows;
        currentTest = resTest.updatedRows;
        lastCreatedCols = [...lastCreatedCols, ...resTrain.createdColumns];
        lastTrainParams = { ...lastTrainParams, ...params };
        appliedOp = op;

        const afterVals = resTrain.createdColumns.length > 0 ? [] : currentTrain.map((r) => r[feat.name]);
        const afterMissing = afterVals.filter((v) => v === null || v === undefined || v === '').length;
        const afterNums = afterVals.filter((v) => typeof v === 'number' && !isNaN(v)) as number[];
        const afterMean =
          afterNums.length > 0 ? Number((afterNums.reduce((a, b) => a + b, 0) / afterNums.length).toFixed(3)) : undefined;

        auditRecords.push({
          feature_name: feat.name,
          operation: op,
          rule_id: feat.recommendation.rule_id,
          recommended_action: formatOperationLabel(feat.recommendation.operation),
          user_action: formatOperationLabel(feat.user_decision.operation),
          applied_action: formatOperationLabel(op),
          parameters: feat.user_decision.parameters,
          train_learned_parameters: params,
          created_features: resTrain.createdColumns,
          removed_features: resTrain.removedColumns,
          before_stats: {
            missing_count: beforeMissing,
            mean: feat.numeric_stats?.mean,
            min: feat.numeric_stats?.min,
            max: feat.numeric_stats?.max
          },
          after_stats: {
            missing_count: afterMissing,
            mean: afterMean
          },
          status: 'applied',
          timestamp: new Date().toISOString()
        });
      }

      updatedFeatures[feat.name] = {
        ...feat,
        user_decision: {
          ...feat.user_decision,
          status: feat.user_decision.operation === 'keep_as_is' ? feat.user_decision.status : 'applied'
        },
        applied_transformation: {
          operation: appliedOp,
          parameters: feat.user_decision.parameters,
          train_parameters: lastTrainParams,
          status: 'success',
          new_columns: lastCreatedCols.length > 0 ? lastCreatedCols : undefined
        }
      };
    });

    const validation = validateFinalDataset(currentTrain, targetCol);

    set({
      datasetState: {
        ...ds,
        features: updatedFeatures,
        raw_train_split: trainRows,
        raw_test_split: testRows,
        processed_train_data: currentTrain,
        processed_test_data: currentTest,
        preprocessing_validation: validation,
        models: [],
        smote_result: undefined
      },
      auditTrail: auditRecords,
      toast: {
        id: String(Date.now()),
        type: validation.is_valid ? 'success' : 'warning',
        title: validation.is_valid
          ? 'Pipeline exécuté sans fuite de données'
          : `Pipeline exécuté avec ${validation.errors.length} alerte(s)`,
        detail: validation.is_valid
          ? `${currentTrain.length} lignes TRAIN et ${currentTest.length} lignes TEST prêtes pour l'entraînement ML.`
          : 'Certaines colonnes contiennent encore des valeurs non numériques ou manquantes. Vérifiez l\'audit.'
      }
    });

    return validation.is_valid;
  },

  updateMLSettings: (patch) =>
    set((state) => ({
      mlSettings: { ...state.mlSettings, ...patch }
    })),

  runMLTraining: (overrideMethod) => {
    const ds = get().datasetState;
    if (!ds) return;

    // Auto-run preprocessing first if not yet executed
    if (!ds.processed_train_data || !ds.processed_test_data) {
      get().executePreprocessing();
    }

    const latestDs = get().datasetState;
    if (!latestDs || !latestDs.processed_train_data || !latestDs.processed_test_data) return;

    if (!latestDs.target.is_selected || latestDs.target.task_type === 'unsupervised') {
      set({
        toast: {
          id: String(Date.now()),
          type: 'warning',
          title: 'Aucune variable cible sélectionnée',
          detail: 'Sélectionnez une variable cible pour exécuter un entraînement supervisé.'
        }
      });
      return;
    }

    const { mlSettings } = get();
    const smoteMethod = overrideMethod ?? mlSettings.smoteMethod;
    const targetCol = latestDs.target.column_name;
    const isRegression = latestDs.target.task_type === 'regression';

    const { resampledTrain, result: smoteResult } = isRegression
      ? {
          resampledTrain: [...latestDs.processed_train_data],
          result: {
            applied: false,
            method: 'none',
            train_before: {},
            train_after: {},
            synthetic_samples_created: 0,
            test_distribution_unchanged: {},
            k_neighbors_used: 0,
            notes: 'SMOTE désactivé automatiquement pour les tâches de régression.'
          }
        }
      : applySmoteOnTrain(latestDs.processed_train_data, latestDs.processed_test_data, targetCol, {
          enabled: smoteMethod === 'smote' || smoteMethod === 'smotenc',
          method: smoteMethod,
          sampling_strategy: mlSettings.samplingStrategy,
          k_neighbors: mlSettings.kNeighborsSmote,
          random_state: latestDs.random_state
        });

    const trainedModels = trainAndEvaluateModels(
      resampledTrain,
      latestDs.processed_test_data,
      targetCol,
      latestDs.target.task_type,
      smoteMethod === 'smote' || smoteMethod === 'smotenc'
        ? 'smote'
        : smoteMethod === 'class_weight'
        ? 'class_weight'
        : 'no_resampling',
      {
        modelsToRun: mlSettings.modelsToRun,
        cvFolds: mlSettings.cvFolds,
        optimizeThreshold: mlSettings.optimizeThreshold,
        metricForBest: mlSettings.metricForBest,
        hyperparams: mlSettings.hyperparams
      }
    );

    const best = trainedModels.find((m) => m.is_best) || trainedModels[0];

    set({
      datasetState: {
        ...latestDs,
        smote_result: smoteResult,
        models: trainedModels,
        selected_model_id: best?.id
      },
      mlSettings: {
        ...mlSettings,
        smoteMethod
      },
      toast: {
        id: String(Date.now()),
        type: 'success',
        title: `${trainedModels.length} modèles entraînés et évalués`,
        detail: best ? `Meilleur modèle retenu : ${best.name}` : undefined
      }
    });
  },

  selectModel: (modelId) =>
    set((state) => ({
      datasetState: state.datasetState ? { ...state.datasetState, selected_model_id: modelId } : null
    }))
}));
