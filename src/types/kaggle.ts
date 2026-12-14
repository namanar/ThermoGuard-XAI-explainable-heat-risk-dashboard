/**
 * TypeScript types for kaggle_artifact.json
 * 
 * ThermoGuard-XAI v2 schema
 */

export interface KaggleArtifact {
  dataset_name: string;
  cities_loaded: string[];
  config: ModelConfig;
  metrics: ModelMetrics;
  benchmark_event: CityEvent;
  city_events: Record<string, CityEvent[]>;
  global_mean_abs_shap: Record<string, number>;
  raw_vs_physics_shap_total?: Record<string, number>;
  additivity_max_abs_error?: number;
  monotonic_sweep: MonotonicSweep;
  per_fold_metrics: FoldMetrics[];
  leakage_ablation: LeakageAblation;
  tier_thresholds_score_relative: number[];
  tier_thresholds_AT_absolute_C: number[];
}

export interface ModelConfig {
  use_pressure: boolean;
  features: string[];
  stagnation_gate_C: [number, number];
  wind_floor_m_s: number;
  label_threshold: string;
  n_splits: number;
}

export interface ModelMetrics {
  balanced_accuracy: number;
  roc_auc: number;
  rmse: number;
  mae: number;
  training_time_ms: number;
  inference_latency_ms: number;
  confusion_matrix: {
    tp: number;
    tn: number;
    fp: number;
    fn: number;
  };
  pr_auc: number;
  brier: number;
  f1: number;
  recall: number;
}

export interface CityEvent {
  kind?: string;
  city: string;
  date: string;
  inputs?: Record<string, number>;
  raw_inputs?: Record<string, number>;
  steadman_AT?: number;
  imd_proxy_heatwave?: boolean;
  shap_baseline: number;
  shap_prediction: number;
  model_prediction?: number;
  shap_contributions: Record<string, number>;
  top3_positive?: string[];
  risk_tier?: string;
  risk_tier_relative?: string;
  risk_tier_absolute_AT?: string;
  policy_directive: string;
}

export interface MonotonicSweep {
  all_pass: boolean;
  worst_step?: number;
  combos: MonotonicCombo[];
}

export interface MonotonicCombo {
  RH: number;
  wind_m_s: number;
  score_monotonic: boolean;
  worst_score_step: number;
  prob_monotonic: boolean;
  worst_prob_step: number;
}

export interface FoldMetrics {
  fold: number;
  train_until: string;
  test_from: string;
  test_to: string;
  label_threshold_score?: number;
  balanced_accuracy: number;
  roc_auc: number;
  pr_auc: number;
  brier: number;
  f1: number;
  recall: number;
  rmse: number;
  mae: number;
  tp: number;
  tn: number;
  fp: number;
  fn: number;
  training_time_ms: number;
  inference_latency_ms: number;
  n_test: number;
  positive_rate_test: number;
  imd_proxy_positives: number;
  imd_auc_of_prob: number;
  imd_auc_of_score: number;
  imd_recall_at_alert: number;
}

export interface LeakageAblation {
  Temp_C_only_auc: number;
  raw_T_RH_wind_only_auc: number;
  full_features_auc: number;
}
