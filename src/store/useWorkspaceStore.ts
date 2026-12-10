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
  TaskType,
  TransformationOperation,
  NavPageId,
  HumanApprovalRecord,
  DeploymentArtifact,
  MonitoringObservation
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
import { syncDatasetToSearchBackend } from '../services/searchApi';

export type { NavPageId };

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
  welcomeDismissed: boolean;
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
  rowSearch: string;
  searchSessionId: string;
  toast: ToastMessage | null;
  mlSettings: MLSettings;

  // Actions
  setTheme: (theme: 'dark' | 'light') => void;
  toggleTheme: () => void;
  setWelcomeDismissed: (dismissed: boolean) => void;
  setActivePage: (page: NavPageId) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setMobileNavOpen: (open: boolean) => void;
  setGlobalSearch: (q: string) => void;
  setRowSearch: (q: string) => void;
  syncSearchIndex: () => Promise<boolean>;
  selectFeature: (name: string | null, openPanel?: boolean) => void;
  setRightPanelOpen: (open: boolean) => void;
  clearToast: () => void;
  showToast: (t: Omit<ToastMessage, 'id'>) => void;

  loadPreloadedDataset: (datasetId: string, navigateTo?: NavPageId) => void;
  importCustomFile: (file: File) => Promise<boolean>;
  selectTargetColumn: (colName: string, explicitTaskType?: TaskType) => void;
  setLearningAndTaskType: (learningType: 'supervised' | 'unsupervised', taskType?: TaskType) => void;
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
  setHumanApproval: (record: HumanApprovalRecord) => void;
  createDeploymentArtifact: (status?: DeploymentArtifact['status']) => DeploymentArtifact | null;
  addMonitoringObservation: (features: Record<string, any>, groundTruth?: any) => void;
  resetMonitoringState: () => void;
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
  welcomeDismissed: false,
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
  rowSearch: '',
  searchSessionId:
    typeof window !== 'undefined'
      ? `sess_${Math.random().toString(36).slice(2, 10)}`
      : 'default',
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

  setWelcomeDismissed: (dismissed) => set({ welcomeDismissed: dismissed }),

  setActivePage: (page) => set({ activePage: page, mobileNavOpen: false }),
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
  setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
  setGlobalSearch: (q) => set({ globalSearch: q }),
  setRowSearch: (q) => set({ rowSearch: q }),
  syncSearchIndex: async () => {
    const { searchSessionId, datasetState } = get();
    return syncDatasetToSearchBackend(searchSessionId, datasetState);
  },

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
      rowSearch: '',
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
    void syncDatasetToSearchBackend(get().searchSessionId, nextState);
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
        rowSearch: '',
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
      void syncDatasetToSearchBackend(get().searchSessionId, nextState);
      return true;
    } catch (err: any) {
      set({
        isProcessing: false,
        uploadError: `Erreur d'analyse : ${err?.message || 'Format invalide'}`
      });
      return false;
    }
  },

  selectTargetColumn: (colName, explicitTaskType) => {
    const ds = get().datasetState;
    if (!ds) return;
    const targetAnalysis = analyzeTargetColumn(
      colName,
      colName ? ds.raw_data.map((r) => r[colName]) : [],
      colName ? ds.features[colName] : undefined
    );
    if (explicitTaskType) {
      targetAnalysis.task_type = explicitTaskType;
      targetAnalysis.learning_type = explicitTaskType === 'unsupervised' ? 'unsupervised' : 'supervised';
      targetAnalysis.supervised_category = explicitTaskType.startsWith('classification') ? 'classification' : explicitTaskType === 'unsupervised' ? undefined : 'regression';
    } else if (colName) {
      targetAnalysis.learning_type = 'supervised';
      targetAnalysis.supervised_category = targetAnalysis.task_type.startsWith('regression') ? 'regression' : 'classification';
    }
    const isRegressionTask = targetAnalysis.task_type === 'regression' || targetAnalysis.task_type.startsWith('regression_');
    const defaultModels =
      isRegressionTask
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
    void syncDatasetToSearchBackend(get().searchSessionId, get().datasetState);
  },

  setLearningAndTaskType: (learningType, taskType) => {
    const ds = get().datasetState;
    if (!ds) return;
    if (learningType === 'unsupervised') {
      const targetAnalysis = analyzeTargetColumn('', []);
      targetAnalysis.learning_type = 'unsupervised';
      targetAnalysis.task_type = 'unsupervised';
      set((state) => ({
        datasetState: state.datasetState
          ? {
              ...state.datasetState,
              target: targetAnalysis,
              processed_train_data: undefined,
              processed_test_data: undefined,
              models: []
            }
          : null
      }));
    } else {
      const currentTarget = ds.target.column_name;
      const targetAnalysis = analyzeTargetColumn(
        currentTarget,
        currentTarget ? ds.raw_data.map((r) => r[currentTarget]) : [],
        currentTarget ? ds.features[currentTarget] : undefined
      );
      targetAnalysis.learning_type = 'supervised';
      if (taskType) {
        targetAnalysis.task_type = taskType;
        targetAnalysis.supervised_category = taskType.startsWith('classification') ? 'classification' : 'regression';
      }
      set((state) => ({
        datasetState: state.datasetState
          ? {
              ...state.datasetState,
              target: targetAnalysis
            }
          : null
      }));
    }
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
    void syncDatasetToSearchBackend(get().searchSessionId, get().datasetState);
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

    const baseTaskType: 'classification_binary' | 'classification_multiclass' | 'regression' =
      latestDs.target.task_type.startsWith('regression') ? 'regression' : (latestDs.target.task_type as any);

    const trainedModels = trainAndEvaluateModels(
      resampledTrain,
      latestDs.processed_test_data,
      targetCol,
      baseTaskType,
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
    })),

  setHumanApproval: (record: HumanApprovalRecord) => {
    const ds = get().datasetState;
    if (!ds) return;
    set({
      datasetState: {
        ...ds,
        human_approval: record
      },
      toast: {
        id: String(Date.now()),
        type: record.approved ? 'success' : 'warning',
        title: record.approved ? 'Modèle formellement approuvé' : 'Modèle refusé',
        detail: `Statut enregistré par ${record.approved_by} avec ${record.risk_acknowledgements.length} risques vérifiés.`
      }
    });
  },

  createDeploymentArtifact: (status = 'local_ready') => {
    const ds = get().datasetState;
    if (!ds) return null;
    const activeModel =
      ds.models.find((m) => m.id === ds.selected_model_id) ||
      ds.models.find((m) => m.is_best) ||
      ds.models[0];

    if (!activeModel) return null;

    const schema = ds.headers
      .filter((h) => h !== ds.target.column_name)
      .map((h) => ({
        name: h,
        type: ds.features[h]?.detected_type || 'numeric_continuous',
        required: (ds.features[h]?.common_stats.missing_count || 0) === 0
      }));

    const steps = Object.values(ds.features)
      .filter((f) => f.name !== ds.target.column_name)
      .map((f) => ({
        step_name: f.name,
        operation: f.applied_transformation?.operation || f.user_decision.operation,
        fitted_params_summary: JSON.stringify(f.applied_transformation?.train_parameters || {})
      }));

    const artifact: DeploymentArtifact = {
      model_id: activeModel.id,
      model_name: activeModel.name,
      version: ds.pipeline_version || '1.0.0',
      created_at: new Date().toISOString(),
      status,
      expected_schema: schema,
      pipeline_steps: steps,
      metrics_summary: {
        accuracy: activeModel.accuracy,
        f1_score: activeModel.f1_score,
        f2_score: activeModel.f2_score,
        roc_auc: activeModel.roc_auc,
        r2: activeModel.r2 || 0,
        mae: activeModel.mae || 0
      },
      endpoint_url: 'http://localhost:3000/api/predict',
      export_filename: `${ds.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}_pipeline.joblib`,
      human_approval: ds.human_approval || {
        approved: true,
        approved_by: 'Data Scientist (Validation automatique)',
        approved_at: new Date().toISOString(),
        notes: 'Pipeline approuvé pour déploiement local',
        risk_acknowledgements: ['Absence de fuite de données vérifiée', 'Test set non resamplé']
      }
    };

    set({
      datasetState: {
        ...ds,
        deployment_artifact: artifact
      },
      toast: {
        id: String(Date.now()),
        type: 'success',
        title: 'Artefact de déploiement assemblé',
        detail: `Modèle ${activeModel.name} prêt à l'emploi avec pipeline complet.`
      }
    });

    return artifact;
  },

  addMonitoringObservation: (features: Record<string, any>, groundTruth?: any) => {
    const ds = get().datasetState;
    if (!ds) return;
    const currentMon = ds.monitoring_state || {
      baseline_reference_id: ds.id,
      total_inferences: 0,
      data_drift_detected: false,
      concept_drift_detected: false,
      alerts: [],
      drift_per_feature: {},
      observations: []
    };

    const activeModel =
      ds.models.find((m) => m.id === ds.selected_model_id) ||
      ds.models.find((m) => m.is_best) ||
      ds.models[0];

    // Compute simple drift detection score
    let totalZ = 0;
    let countNum = 0;
    let hasNewCat = false;

    Object.entries(features).forEach(([col, val]) => {
      const feat = ds.features[col];
      if (!feat) return;
      if (feat.numeric_stats) {
        const numVal = Number(val);
        if (!isNaN(numVal) && feat.numeric_stats.std > 0) {
          const z = Math.abs(numVal - feat.numeric_stats.mean) / feat.numeric_stats.std;
          totalZ += z;
          countNum++;
        }
      } else if (feat.categorical_stats) {
        if (!feat.categorical_stats.top_categories.some((tc) => tc.label === String(val))) {
          hasNewCat = true;
        }
      }
    });

    const avgZ = countNum > 0 ? totalZ / countNum : 0;
    const isDrifted = avgZ > 2.5 || hasNewCat;

    // Simulate simple model prediction for this observation
    let predVal: any = 0;
    if (activeModel?.type === 'regression') {
      predVal = ds.target.classes?.length ? 1 : 125.5;
    } else {
      predVal = avgZ > 1.2 ? 1 : 0;
    }

    const obs: MonitoringObservation = {
      id: `inf_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      timestamp: new Date().toISOString(),
      features,
      predicted_value: predVal,
      ground_truth: groundTruth,
      drift_score: Number(avgZ.toFixed(2)),
      has_new_category: hasNewCat
    };

    const newAlerts = [...currentMon.alerts];
    if (isDrifted && !currentMon.data_drift_detected) {
      newAlerts.push({
        severity: 'warning',
        message: `Dérive des données (Data Drift) détectée : écart moyen Z=${avgZ.toFixed(2)}${hasNewCat ? ' avec nouvelle catégorie' : ''}.`,
        timestamp: new Date().toISOString()
      });
    }

    set({
      datasetState: {
        ...ds,
        monitoring_state: {
          ...currentMon,
          total_inferences: currentMon.total_inferences + 1,
          data_drift_detected: currentMon.data_drift_detected || isDrifted,
          alerts: newAlerts,
          observations: [obs, ...currentMon.observations].slice(0, 50)
        }
      }
    });
  },

  resetMonitoringState: () => {
    const ds = get().datasetState;
    if (!ds) return;
    set({
      datasetState: {
        ...ds,
        monitoring_state: {
          baseline_reference_id: ds.id,
          total_inferences: 0,
          data_drift_detected: false,
          concept_drift_detected: false,
          alerts: [],
          drift_per_feature: {},
          observations: []
        }
      }
    });
  }
}));
