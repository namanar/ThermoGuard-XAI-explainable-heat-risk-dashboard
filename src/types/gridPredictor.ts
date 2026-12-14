/**
 * TypeScript types for grid_predictor.json
 *
 * Trained model lookup grid (ThermoGuard-XAI v2)
 */

export interface GridAxes {
  Temp_C: number[];
  Humidity_pct: number[];
  Wind_m_s: number[];
}

export interface GridPredictor {
  description: string;
  axes: GridAxes;
  assumptions: {
    Temp_Lag1_and_Roll3: string;
    Cloud_pct: number;
    Pressure_hPa: number;
    note: string;
  };
  features: string[];
  baseline: number;
  score: number[];
  prob: number[];
  shap: Record<string, number[]>;
  tier_thresholds_score_relative: number[];
  tier_thresholds_AT_absolute_C: number[];
  tier_names: string[];
  policy: Record<string, string>;
  interpolation_error: {
    mean: number;
    p95: number;
    max: number;
  };
}

export interface LoaderResult<T> {
  ok: boolean;
  data?: T;
  errors: string[];
}
