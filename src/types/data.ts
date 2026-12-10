/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type FeatureDataType =
  | 'numeric_continuous'
  | 'numeric_discrete'
  | 'categorical_nominal'
  | 'categorical_ordinal'
  | 'binary'
  | 'datetime'
  | 'text'
  | 'identifier'
  | 'constant'
  | 'empty'
  | 'mixed'
  | 'numeric_stored_as_text';

export type NavPageId =
  | 'home'
  | 'dashboard'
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
  | 'smote_module'
  | 'cross_validation'
  | 'model_lab'
  | 'final_evaluation'
  | 'explainability'
  | 'deployment'
  | 'monitoring'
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

export interface HumanApprovalRecord {
  approved: boolean;
  approved_by: string;
  approved_at: string;
  notes: string;
  risk_acknowledgements: string[];
}

export interface DeploymentArtifact {
  model_id: string;
  model_name: string;
  version: string;
  created_at: string;
  status: 'exported' | 'local_ready' | 'service_running' | 'external_deployed';
  expected_schema: { name: string; type: string; required: boolean }[];
  pipeline_steps: { step_name: string; operation: string; fitted_params_summary: string }[];
  metrics_summary: Record<string, number>;
  endpoint_url?: string;
  export_filename?: string;
  human_approval: HumanApprovalRecord;
}

export interface MonitoringObservation {
  id: string;
  timestamp: string;
  features: Record<string, any>;
  predicted_value: any;
  ground_truth?: any;
  drift_score?: number;
  has_new_category?: boolean;
  has_unexpected_type?: boolean;
}

export interface MonitoringState {
  baseline_reference_id: string;
  total_inferences: number;
  data_drift_detected: boolean;
  concept_drift_detected: boolean;
  alerts: { severity: 'info' | 'warning' | 'critical'; message: string; timestamp: string }[];
  drift_per_feature: Record<string, { ks_pvalue: number; drift_detected: boolean; missing_rate_new: number }>;
  observations: MonitoringObservation[];
}

export type TaskType =
  | 'classification_binary'
  | 'classification_multiclass'
  | 'regression'
  | 'regression_linear'
  | 'regression_nonlinear'
  | 'regression_multiple'
  | 'unsupervised';

export type PreprocessingMode = 'automatic' | 'manual' | 'hybrid';

export type DecisionStatus =
  | 'proposed'
  | 'accepted'
  | 'modified'
  | 'ignored'
  | 'applied'
  | 'failed';

export type TransformationOperation =
  | 'median_imputation'
  | 'mean_imputation'
  | 'mode_imputation'
  | 'constant_imputation'
  | 'knn_imputation'
  | 'drop_column'
  | 'log1p_transform'
  | 'yeo_johnson_transform'
  | 'box_cox_transform'
  | 'standard_scaler'
  | 'minmax_scaler'
  | 'robust_scaler'
  | 'one_hot_encode'
  | 'ordinal_encode'
  | 'frequency_encode'
  | 'binary_encode'
  | 'group_rare_categories'
  | 'extract_temporal_components'
  | 'cyclic_temporal_encode'
  | 'winsorize_iqr'
  | 'winsorize_percentile'
  | 'keep_as_is';

export type DataIssue =
  | 'missing_values'
  | 'high_missingness'
  | 'critical_missingness'
  | 'outliers'
  | 'right_skewed'
  | 'left_skewed'
  | 'high_cardinality'
  | 'rare_categories'
  | 'constant_value'
  | 'all_empty'
  | 'identifier_column'
  | 'mixed_types'
  | 'negative_values'
  | 'zero_variance'
  | 'currency_symbols'
  | 'string_integers';

export interface NumericStatistics {
  count: number;
  missing_count: number;
  missing_percentage: number;
  unique_count: number;
  unique_percentage: number;
  mean: number;
  median: number;
  std: number;
  variance: number;
  min: number;
  max: number;
  q1: number;
  q2: number;
  q3: number;
  iqr: number;
  range: number;
  skewness: number;
  kurtosis: number;
  cv: number; // coefficient of variation
  zeros_count: number;
  negative_count: number;
  outliers_iqr_count: number;
  outliers_zscore_count: number;
  outlier_percentage: number;
  is_normal: boolean;
  histogram: { binStart: number; binEnd: number; count: number }[];
}

export interface CategoricalStatistics {
  count: number;
  missing_count: number;
  missing_percentage: number;
  unique_count: number;
  unique_percentage: number;
  cardinality: number;
  mode: string;
  frequencies: Record<string, number>;
  percentages: Record<string, number>;
  dominant_category: string;
  dominant_percentage: number;
  rare_categories: string[];
  entropy: number;
  imbalance_ratio: number;
  top_categories: { label: string; count: number; percentage: number }[];
}

export interface DatetimeStatistics {
  count: number;
  missing_count: number;
  missing_percentage: number;
  unique_count: number;
  unique_percentage: number;
  min_date: string;
  max_date: string;
  span_days: number;
  invalid_dates: number;
  detected_frequency: string;
  has_time: boolean;
}

export interface CommonStatistics {
  count: number;
  missing_count: number;
  missing_percentage: number;
  unique_count: number;
  unique_percentage: number;
  mode?: string | number;
  memory_bytes: number;
}

export interface AlternativeOption {
  operation: TransformationOperation;
  label: string;
  description: string;
  pros: string;
  cons: string;
  complexity: 'faible' | 'moyenne' | 'élevée';
  ml_impact: string;
  parameters?: Record<string, any>;
}

export interface RecommendationInfo {
  rule_id: string;
  operation: TransformationOperation;
  reason: string;
  detailed_justification: string;
  priority: 'critical' | 'high' | 'medium' | 'low';
  confidence: number;
  alternatives: AlternativeOption[];
  parameters: Record<string, any>;
  expected_impact: string;
}

export interface UserDecision {
  operation: TransformationOperation;
  secondary_operation?: TransformationOperation;
  parameters: Record<string, any>;
  status: DecisionStatus;
  user_note?: string;
  decided_at?: string;
}

export interface FeatureProfile {
  name: string;
  original_type: string;
  detected_type: FeatureDataType;
  user_type?: FeatureDataType;
  detection_rule: string;
  sample_values: (string | number | null)[];
  common_stats: CommonStatistics;
  numeric_stats?: NumericStatistics;
  categorical_stats?: CategoricalStatistics;
  datetime_stats?: DatetimeStatistics;
  issues: DataIssue[];
  recommendation: RecommendationInfo;
  user_decision: UserDecision;
  applied_transformation?: {
    operation: TransformationOperation;
    parameters: Record<string, any>;
    train_parameters?: Record<string, any>;
    status: 'success' | 'failed';
    error?: string;
    new_columns?: string[];
  };
}

export interface TargetAnalysis {
  is_selected: boolean;
  column_name: string;
  learning_type?: 'supervised' | 'unsupervised';
  supervised_category?: 'classification' | 'regression';
  task_type: TaskType;
  classes: string[];
  class_counts: Record<string, number>;
  class_percentages: Record<string, number>;
  majority_class: string;
  minority_class: string;
  imbalance_ratio: number;
  is_imbalanced: boolean;
  imbalance_severity: 'faible' | 'modéré' | 'critique' | 'aucun';
  recommendation: string;
  compatibility_warning?: string;
}

export interface SmoteConfig {
  enabled: boolean;
  method: 'smote' | 'smotenc' | 'class_weight' | 'none';
  sampling_strategy: number; // ratio of minority / majority target
  k_neighbors: number;
  random_state: number;
}

export interface SmoteResult {
  applied: boolean;
  method: string;
  train_before: Record<string, number>;
  train_after: Record<string, number>;
  synthetic_samples_created: number;
  test_distribution_unchanged: Record<string, number>;
  k_neighbors_used: number;
  notes: string;
}

export interface ConfusionMatrixData {
  is_binary: boolean;
  classes: string[];
  matrix: number[][]; // [actual_i][predicted_j]
  normalized_matrix: number[][]; // in percentage 0-100%
  total_samples: number;
  tp?: number;
  fp?: number;
  tn?: number;
  fn?: number;
  precision?: number;
  recall?: number;
  f1?: number;
  f2?: number;
  class_metrics?: Record<string, { precision: number; recall: number; f1: number; support: number }>;
}

export interface CurvePoint {
  x: number;
  y: number;
  threshold?: number;
}

export interface ModelResult {
  id: string;
  name: string;
  type: 'classification' | 'regression';
  strategy: 'no_resampling' | 'smote' | 'class_weight';
  accuracy: number;
  precision: number;
  recall: number;
  f1_score: number;
  f2_score: number;
  roc_auc: number;
  pr_auc: number;
  mae?: number;
  rmse?: number;
  r2?: number;
  cv_score_mean: number;
  cv_score_std: number;
  best_params?: Record<string, any>;
  train_time_ms: number;
  confusion_matrix: ConfusionMatrixData;
  feature_importances: { feature: string; importance: number }[];
  roc_curve?: CurvePoint[];
  pr_curve?: CurvePoint[];
  learning_curve?: { train_pct: number; train_score: number; val_score: number }[];
  regression_points?: { actual: number; predicted: number; residual: number }[];
  is_best?: boolean;
}

export interface DatasetState {
  id: string;
  name: string;
  file_format: string;
  delimiter?: string;
  total_rows: number;
  total_columns: number;
  total_cells: number;
  total_missing: number;
  missing_percentage: number;
  duplicate_rows: number;
  memory_kb: number;
  quality_score: number;
  raw_data: Record<string, any>[];
  headers: string[];
  features: Record<string, FeatureProfile>;
  target: TargetAnalysis;
  preprocessing_mode: PreprocessingMode;
  train_split: number; // e.g. 0.9 for 90%
  test_split: number; // e.g. 0.1 for 10%
  split_strategy: 'random_stratified' | 'chronological' | 'group';
  group_column?: string;
  random_state: number;
  processed_train_data?: Record<string, any>[];
  processed_test_data?: Record<string, any>[];
  raw_train_split?: Record<string, any>[];
  raw_test_split?: Record<string, any>[];
  preprocessing_validation?: {
    is_valid: boolean;
    errors: { column: string; issue: string; count: number; cause: string; fix: string }[];
  };
  smote_result?: SmoteResult;
  models: ModelResult[];
  selected_model_id?: string;
  pipeline_version: string;
  created_at: string;
  human_approval?: HumanApprovalRecord;
  deployment_artifact?: DeploymentArtifact;
  monitoring_state?: MonitoringState;
}

export interface PredictRequest {
  records: Record<string, any>[];
}

export interface SinglePrediction {
  index: number;
  prediction: string | number;
  probability: number;
  class_probabilities?: Record<string, number>;
  inference_time_ms: number;
}

export interface PredictResponse {
  model_id: string;
  model_name: string;
  model_version: string;
  predictions: SinglePrediction[];
  total_records: number;
  overall_latency_ms: number;
}
