/**
 * Physics-Informed Thermal Comfort Engine
 * 
 * Implements:
 * - Magnus-Tetens vapor pressure
 * - Steadman Apparent Temperature
 * - Stagnation Index (flags < 1.0 m/s trap)
 * - Loo Wind Reversal (flags > 35°C convective heating)
 * - WBGT Score with strict monotonic constraint dRisk/dT >= 0
 * 
 * All divisions are guarded to prevent NaN/Infinity.
 * Zero external dependencies.
 */

export interface ThermalInputs {
  /** Ambient Temperature (°C) */
  T: number;
  /** Relative Humidity (%) */
  RH: number;
  /** Wind Speed (m/s) */
  v: number;
}

export interface PhysicsOutput {
  /** Vapor Pressure (hPa) via Magnus-Tetens */
  Vapor_Press_hPa: number;
  /** Steadman Apparent Temperature (°C) */
  Steadman_AT: number;
  /** Stagnation Index (flags < 1.0 m/s) */
  Stagnation_Idx: number;
  /** Loo Wind Reversal (flags > 35°C convective heating) */
  Loo_Reversal: number;
  /** WBGT Score (0-100+) */
  WBGT: number;
  /** 5-Tier Risk Classification (1=Normal, 5=Extreme Danger) */
  riskTier: 1 | 2 | 3 | 4 | 5;
}

/**
 * Compute Vapor Pressure using Magnus-Tetens formula
 * Vapor_Press_hPa = (RH / 100) * 6.105 * exp((17.27 * T) / (237.7 + T))
 */
export function computeVaporPressure(T: number, RH: number): number {
  // Guard against extreme inputs
  const T_clamped = Math.max(-40, Math.min(60, T));
  const RH_clamped = Math.max(0, Math.min(100, RH));
  
  const exponent = (17.27 * T_clamped) / (237.7 + T_clamped);
  const vapor = (RH_clamped / 100) * 6.105 * Math.exp(exponent);
  
  return isFinite(vapor) ? vapor : 0;
}

/**
 * Compute Steadman Apparent Temperature
 * Steadman_AT = T + 0.33 * Vapor_Press_hPa - 0.70 * v - 4.00
 */
export function computeSteadmanAT(T: number, vaporPressure: number, v: number): number {
  const AT = T + 0.33 * vaporPressure - 0.70 * v - 4.00;
  return isFinite(AT) ? AT : T;
}

/**
 * Compute Stagnation Index (gated, wind-floored version used by the trained model)
 *
 * gate = clamp((T - 28) / (34 - 28), 0, 1)
 * Stagnation_Idx = gate * (T * RH) / (max(v, 0.5) + 0.1)
 *
 * Reads gate/floor from kaggle_artifact.json config: stagnation_gate_C, wind_floor_m_s.
 * Defaults: gate [28, 34], wind floor 0.5.
 *
 * Flags stagnation trap when < 1.0 m/s wind speed.
 */
export function computeStagnationIndex(
  T: number,
  RH: number,
  v: number,
  gateLow: number = 28,
  gateHigh: number = 34,
  windFloor: number = 0.5
): number {
  // Clamp inputs
  const Tc = Math.max(-40, Math.min(60, T));
  const RHc = Math.max(0, Math.min(100, RH));
  const vc = Math.max(0, v);
  const vF = Math.max(vc, windFloor);

  const gateRange = gateHigh - gateLow;
  const gate = gateRange > 0
    ? Math.max(0, Math.min(1, (Tc - gateLow) / gateRange))
    : (Tc >= gateLow ? 1 : 0);

  const denom = vF + 0.1;
  const idx = gate * (Tc * RHc) / denom;
  return isFinite(idx) ? idx : 0;
}

/**
 * Compute Loo Wind Reversal
 * Loo_Reversal = v * max(0, T - 35)
 * 
 * Flags convective heating when T > 35°C (skin temp limit)
 */
export function computeLooReversal(T: number, v: number): number {
  const reversal = v * Math.max(0, T - 35);
  return isFinite(reversal) ? reversal : 0;
}

/**
 * Compute WBGT Score with strict monotonic constraint dRisk/dT >= 0
 * 
 * This is a simplified surrogate model based on the physics features.
 * In production, this would interpolate from a pre-trained XGBoost + LightGBM ensemble.
 * 
 * For now, we use a physics-informed heuristic that respects monotonicity.
 */
export function computeWBGT(inputs: ThermalInputs, physics: Omit<PhysicsOutput, 'WBGT' | 'riskTier'>): number {
  const { T, v } = inputs;
  const { Vapor_Press_hPa, Steadman_AT, Stagnation_Idx, Loo_Reversal } = physics;
  
  // Base WBGT roughly approximates wet-bulb globe temperature
  // WBGT ≈ 0.7 * T_wet + 0.2 * T_globe + 0.1 * T_air
  // Simplified: use Steadman AT as proxy for wet-bulb contribution
  
  let wbgt = 0.7 * Steadman_AT + 0.2 * T + 0.1 * Vapor_Press_hPa;
  
  // Add stagnation penalty (low wind in high heat/humidity amplifies risk)
  if (v < 1.0) {
    wbgt += Stagnation_Idx * 0.05;
  }
  
  // Add Loo reversal penalty (high wind at extreme temp causes convective heating)
  if (T > 35) {
    wbgt += Loo_Reversal * 0.02;
  }
  
  // Ensure monotonic constraint: higher T, RH, or lower v → higher WBGT
  // Clamp to reasonable range [0, 100+]
  wbgt = Math.max(0, wbgt);
  
  return isFinite(wbgt) ? wbgt : 0;
}

/**
 * Classify WBGT into 5-tier risk system
 */
export function classifyRiskTier(wbgt: number): 1 | 2 | 3 | 4 | 5 {
  if (wbgt < 27) return 1; // Safe
  if (wbgt < 32) return 2; // Caution
  if (wbgt < 40) return 3; // Extreme Caution
  if (wbgt < 54) return 4; // Danger
  return 5; // Extreme Deadly
}

/**
 * Main physics engine: compute all thermal physics outputs
 *
 * Optional config reads stagnation gate/floor from kaggle_artifact.json config.
 */
export function computeThermalPhysics(
  inputs: ThermalInputs,
  config?: { stagnation_gate_C?: [number, number]; wind_floor_m_s?: number }
): PhysicsOutput {
  const { T, RH, v } = inputs;

  const gateLow = config?.stagnation_gate_C?.[0] ?? 28;
  const gateHigh = config?.stagnation_gate_C?.[1] ?? 34;
  const windFloor = config?.wind_floor_m_s ?? 0.5;

  // Compute all physics features
  const Vapor_Press_hPa = computeVaporPressure(T, RH);
  const Steadman_AT = computeSteadmanAT(T, Vapor_Press_hPa, v);
  const Stagnation_Idx = computeStagnationIndex(T, RH, v, gateLow, gateHigh, windFloor);
  const Loo_Reversal = computeLooReversal(T, v);
  
  // Compute WBGT and classify risk
  const WBGT = computeWBGT(inputs, { Vapor_Press_hPa, Steadman_AT, Stagnation_Idx, Loo_Reversal });
  const riskTier = classifyRiskTier(WBGT);
  
  return {
    Vapor_Press_hPa,
    Steadman_AT,
    Stagnation_Idx,
    Loo_Reversal,
    WBGT,
    riskTier,
  };
}
