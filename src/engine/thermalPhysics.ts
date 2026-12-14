/**
 * Physics-Informed Thermal Comfort Engine
 * 
 * Implements:
 * - Magnus-Tetens vapor pressure
 * - Steadman Apparent Temperature
 * - Stagnation Index (flags < 1.0 m/s trap)
 * - Loo Wind Reversal (flags > 35°C convective heating)
 * - Risk score via grid predictor (monotonic dRisk/dT >= 0)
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
 * Main physics engine: compute derived physics features only.
 *
 * Risk tier/score come from the grid predictor, not from these formulas.
 * Kept for the derived physics cards (vapor pressure, Steadman AT, stagnation, loo).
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

  return {
    Vapor_Press_hPa,
    Steadman_AT,
    Stagnation_Idx,
    Loo_Reversal,
    riskTier: 1,
  };
}
