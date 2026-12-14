/**
 * useThermalSimulation Hook
 * 
 * Clean React hook exposing:
 * - Continuous WBGT score
 * - 5-tier risk classification
 * - TreeSHAP contributions (dynamically recalculated from baseline)
 * - Aleatoric/Epistemic/Predictive uncertainty bounds
 * - Anomaly score and intensity estimation
 * 
 * Supports two modes:
 * 1. Physics simulation mode (original sliders)
 * 2. City/event selection mode (real ML data from kaggle_artifact.json)
 * 
 * Zero external API dependencies—100% offline capable.
 */

import { useState, useMemo } from 'react';
import { type ThermalInputs, computeThermalPhysics, type PhysicsOutput } from '../engine/thermalPhysics';
import { propagateUncertainty, type UncertaintyOutput } from '../engine/uncertainty';
import kaggleArtifactRaw from '../data/kaggle_artifact.json';
import gridPredictorRaw from '../data/grid_predictor.json';
import { validateKaggleArtifact, validateGridPredictor } from '../engine/dataLoader';
import type { KaggleArtifact, CityEvent } from '../types/kaggle';
import type { GridPredictor } from '../types/gridPredictor';
import { predict } from '../engine/gridPredictor';

const _kaggleValidation = validateKaggleArtifact(kaggleArtifactRaw);
if (!_kaggleValidation.ok) {
  // eslint-disable-next-line no-console
  console.error('kaggle_artifact validation errors:', _kaggleValidation.errors);
}
const _initialKaggle = (_kaggleValidation.data ?? kaggleArtifactRaw) as unknown as KaggleArtifact;

const _gridValidation = validateGridPredictor(gridPredictorRaw);
if (!_gridValidation.ok) {
  // eslint-disable-next-line no-console
  console.error('grid_predictor validation errors:', _gridValidation.errors);
}
const _initialGrid = (_gridValidation.data ?? gridPredictorRaw) as unknown as GridPredictor;

// Physics-mode scenario presets (scenario inputs only; not model data)
const PHYSICS_PRESETS = [
  { name: 'Monsoon Stagnation Trap', description: 'High humidity + near-zero wind creates lethal heat trap despite moderate temperature', T: 34.5, RH: 82, v: 0.3 },
  { name: 'Dry Loo Convective Blast', description: 'Extreme temperature + high wind reversal causes convective heating', T: 44.2, RH: 18, v: 6.4 },
  { name: '2021 Córdoba Compound Heatwave', description: 'Compound extreme: high temp + moderate humidity + low wind', T: 38.7, RH: 55, v: 1.8 },
  { name: 'Safe Baseline', description: 'Comfortable conditions', T: 26, RH: 45, v: 3.0 },
];

export type SHAPContributions = Record<string, number>;

export interface AnomalyDetection {
  /** Anomaly score (0-1, higher = more anomalous) */
  score: number;
  /** Intensity (0-100+, magnitude of deviation) */
  intensity: number;
  /** Impact classification (low/medium/high/extreme) */
  impact: 'low' | 'medium' | 'high' | 'extreme';
}

export interface ThermalSimulationOutput {
  /** Current thermal inputs */
  inputs: ThermalInputs;
  /** All physics features + risk tier */
  physics: PhysicsOutput;
  /** TreeSHAP contributions from baseline */
  shap: SHAPContributions;
  /** Model risk score (from grid interpolation or kaggle event) */
  score: number;
  /** Alert probability (from grid) */
  prob: number;
  /** Uncertainty bounds (aleatoric/epistemic/predictive) */
  uncertainty: UncertaintyOutput;
  /** Anomaly detection */
  anomaly: AnomalyDetection;
  /** Baseline expectation E[f(X)] */
  baseline: number;
  /** Mode: 'physics' or 'kaggle' */
  mode: 'physics' | 'kaggle';
  /** Selected city event (if in kaggle mode) */
  selectedEvent?: CityEvent;
  /** Risk tier labels (from kaggle or default) */
  riskTierLabel?: string;
  /** Policy directive (from kaggle or computed) */
  policyDirective?: string;
  /** Secondary risk tier (AT-based, kaggle only) */
  riskTierAbsolute?: string;
}

/**
 * Compute TreeSHAP contributions (simplified)
 * 
 * In production, this would use actual TreeSHAP values from the trained model.
 * For now, we estimate contributions based on feature deviations from baseline.
 */
function computeSHAPContributions(
  inputs: ThermalInputs,
  physics: PhysicsOutput,
  _baseline: number
): SHAPContributions {
  const { T, RH, v } = inputs;
  const { Vapor_Press_hPa, Stagnation_Idx, Loo_Reversal } = physics;
  
  // Reference scenario (baseline conditions)
  const baselineInputs = { T: 26, RH: 50, v: 3.0 };
  const baselinePhysics = computeThermalPhysics(baselineInputs);
  
  // Estimate SHAP contributions as scaled feature deviations
  // These weights are calibrated to match the default scenario in model_artifacts.json
  
  // Vapor pressure contribution (strongest predictor)
  const vaporDelta = (Vapor_Press_hPa - baselinePhysics.Vapor_Press_hPa) * 0.50;
  
  // Stagnation index contribution (second strongest)
  const stagnationDelta = (Stagnation_Idx - baselinePhysics.Stagnation_Idx) * 0.008;
  
  // Wind speed contribution (inverse relationship)
  const windDelta = -(v - baselineInputs.v) * 0.3;
  
  // Humidity contribution
  const humidityDelta = (RH - baselineInputs.RH) * 0.04;
  
  // Temperature contribution (direct, but modulated by other factors)
  const tempDelta = (T - baselineInputs.T) * 0.15;
  
  // Loo reversal contribution (only when T > 35°C)
  const looDelta = -(Loo_Reversal - baselinePhysics.Loo_Reversal) * 0.02;
  
  return {
    Vapor_Press_hPa: vaporDelta,
    Stagnation_Idx: stagnationDelta,
    Wind_m_s: windDelta,
    Humidity_pct: humidityDelta,
    Temp_C: tempDelta,
    Loo_Reversal: looDelta,
  };
}

/**
 * Detect anomalies based on deviation from baseline distribution
 */
function detectAnomaly(
  inputs: ThermalInputs,
  physics: PhysicsOutput,
  baseline: number
): AnomalyDetection {
  const { T, RH, v } = inputs;
  const { WBGT } = physics;
  
  // Compute Mahalanobis-like distance (simplified)
  const tAnomaly = Math.abs(T - 30) / 15; // Deviation from normal 30°C
  const rhAnomaly = Math.abs(RH - 50) / 40; // Deviation from normal 50%
  const vAnomaly = Math.abs(v - 2.0) / 3.0; // Deviation from normal 2.0 m/s
  
  // Combined anomaly score
  const score = Math.min(1.0, (tAnomaly + rhAnomaly + vAnomaly) / 3);
  
  // Intensity is the magnitude of WBGT deviation from baseline
  const intensity = Math.max(0, WBGT - baseline);
  
  // Impact classification
  let impact: 'low' | 'medium' | 'high' | 'extreme';
  if (intensity < 10) impact = 'low';
  else if (intensity < 20) impact = 'medium';
  else if (intensity < 30) impact = 'high';
  else impact = 'extreme';
  
  return { score, intensity, impact };
}

/**
 * Main hook: useThermalSimulation
 */
export function useThermalSimulation(initialInputs?: Partial<ThermalInputs>) {
  const [mode, setMode] = useState<'physics' | 'kaggle'>('kaggle');
  const [selectedCity, setSelectedCity] = useState<string>('Kanpur');
  const [selectedEventIndex, setSelectedEventIndex] = useState<number>(0);
  const [kaggleArtifact, setKaggleArtifact] = useState<KaggleArtifact>(_initialKaggle);
  const [gridPredictor, setGridPredictor] = useState<GridPredictor>(_initialGrid);
  
  const [inputs, setInputs] = useState<ThermalInputs>({
    T: initialInputs?.T ?? 34.5,
    RH: initialInputs?.RH ?? 82,
    v: initialInputs?.v ?? 0.3,
  });
  
  // Get Kaggle artifact safely
  const artifact = kaggleArtifact;
  
  // Compute all outputs (memoized)
  const output = useMemo<ThermalSimulationOutput>(() => {
    if (mode === 'kaggle') {
      // Use real ML data from kaggle_artifact.json
      const cityEvents = artifact.city_events?.[selectedCity];
      if (!cityEvents || selectedEventIndex >= cityEvents.length) {
        // Fallback to benchmark_event if city not found
        const event = artifact.benchmark_event;
        const eventInputs = (event.raw_inputs || event.inputs || {}) as Record<string, number>;
        const T = eventInputs.Temp_C || 0;
        const RH = eventInputs.Humidity_pct || 0;
        const v = eventInputs.Wind_m_s || 0;
        const gridPred = predict(gridPredictor, T, RH, v);
        return {
          inputs: { T, RH, v },
          physics: computeThermalPhysics({ T, RH, v }),
          shap: event.shap_contributions,
          score: event.shap_prediction ?? gridPred.score,
          prob: gridPred.prob,
          uncertainty: propagateUncertainty({ T, RH, v }),
          anomaly: { score: 0, intensity: 0, impact: 'low' as const },
          baseline: event.shap_baseline,
          mode: 'kaggle',
          selectedEvent: event,
          riskTierLabel: event.risk_tier,
          policyDirective: event.policy_directive,
        };
      }
      
      const event = cityEvents[selectedEventIndex];
      if (!event) {
        // Fallback if event not found
        const fallbackEvent = artifact.benchmark_event;
        const fallbackInputs = (fallbackEvent.raw_inputs || fallbackEvent.inputs || {}) as Record<string, number>;
        const T = fallbackInputs.Temp_C || 0;
        const RH = fallbackInputs.Humidity_pct || 0;
        const v = fallbackInputs.Wind_m_s || 0;
        const gridPred = predict(gridPredictor, T, RH, v);
        return {
          inputs: { T, RH, v },
          physics: computeThermalPhysics({ T, RH, v }),
          shap: fallbackEvent.shap_contributions,
          score: fallbackEvent.shap_prediction ?? gridPred.score,
          prob: gridPred.prob,
          uncertainty: propagateUncertainty({ T, RH, v }),
          anomaly: { score: 0, intensity: 0, impact: 'low' as const },
          baseline: fallbackEvent.shap_baseline,
          mode: 'kaggle',
          selectedEvent: fallbackEvent,
          riskTierLabel: fallbackEvent.risk_tier,
          policyDirective: fallbackEvent.policy_directive,
        };
      }
      
      const eventInputs = event.inputs || event.raw_inputs || {};
      const T = eventInputs.Temp_C || 0;
      const RH = eventInputs.Humidity_pct || 0;
      const v = eventInputs.Wind_m_s || 0;
      const gridPred = predict(gridPredictor, T, RH, v);
      
      return {
        inputs: { T, RH, v },
        physics: computeThermalPhysics({ T, RH, v }),
        shap: event.shap_contributions,
        score: event.shap_prediction ?? gridPred.score,
        prob: gridPred.prob,
        uncertainty: propagateUncertainty({ T, RH, v }),
        anomaly: { score: 0, intensity: 0, impact: 'low' as const },
        baseline: event.shap_baseline,
        mode: 'kaggle',
        selectedEvent: event,
        riskTierLabel: event.risk_tier_relative || event.risk_tier,
        policyDirective: event.policy_directive,
        riskTierAbsolute: event.risk_tier_absolute_AT,
      };
    } else {
      // Physics simulation mode: use grid predictor for score/prob
      const physics = computeThermalPhysics(inputs);
      const baseline = kaggleArtifact.benchmark_event?.shap_baseline ?? 43.77;
      const shap = computeSHAPContributions(inputs, physics, baseline);
      const uncertainty = propagateUncertainty(inputs);
      const anomaly = detectAnomaly(inputs, physics, baseline);
      const gridPred = predict(gridPredictor, inputs.T, inputs.RH, inputs.v);
      
      return {
        inputs,
        physics,
        shap,
        score: gridPred.score,
        prob: gridPred.prob,
        uncertainty,
        anomaly,
        baseline,
        mode: 'physics',
      };
    }
  }, [mode, selectedCity, selectedEventIndex, inputs, kaggleArtifact, gridPredictor]);
  
  // Update individual input values
  const updateInputs = (updates: Partial<ThermalInputs>) => {
    setMode('physics');
    setInputs(prev => ({
      ...prev,
      ...updates,
    }));
  };
  
  // Load preset scenario (switches to physics mode)
  const loadPreset = (presetName: string) => {
    const preset = PHYSICS_PRESETS.find(p => p.name === presetName);
    if (preset) {
      setMode('physics');
      setInputs({ T: preset.T, RH: preset.RH, v: preset.v });
    }
  };
  
  // Select city and event (switches to kaggle mode)
  const selectCityEvent = (city: string, eventIndex: number) => {
    setMode('kaggle');
    setSelectedCity(city);
    setSelectedEventIndex(eventIndex);
  };
  
  // Get available cities
  const cities = kaggleArtifact.cities_loaded || [];
  
  // Load/swap artifacts (validates; returns error list, empty on success)
  const loadArtifacts = (kaggleRaw: unknown, gridRaw: unknown): string[] => {
    const kv = validateKaggleArtifact(kaggleRaw);
    const gv = validateGridPredictor(gridRaw);
    const errors = [...kv.errors, ...gv.errors];
    if (errors.length > 0) return errors;
    if (kv.data) setKaggleArtifact(kv.data as unknown as KaggleArtifact);
    if (gv.data) setGridPredictor(gv.data as unknown as GridPredictor);
    return [];
  };

  const resetToBundled = (): string[] => {
    const kv = validateKaggleArtifact(kaggleArtifactRaw);
    const gv = validateGridPredictor(gridPredictorRaw);
    const errors = [...kv.errors, ...gv.errors];
    if (errors.length > 0) return errors;
    if (kv.data) setKaggleArtifact(kv.data as unknown as KaggleArtifact);
    if (gv.data) setGridPredictor(gv.data as unknown as GridPredictor);
    return [];
  };

  // Get events for selected city
  const cityEvents = kaggleArtifact.city_events?.[selectedCity] || [];
  
  return {
    ...output,
    updateInputs,
    loadPreset,
    selectCityEvent,
    presets: PHYSICS_PRESETS,
    cities,
    cityEvents,
    selectedCity,
    selectedEventIndex,
    artifact: kaggleArtifact,
    gridPredictor,
    loadArtifacts,
    resetToBundled,
    selectedEvent: output.selectedEvent,
  };
}

/**
 * Utility: Get risk tier color
 */
export function getRiskColor(tier: 1 | 2 | 3 | 4 | 5): string {
  const colors: Record<1 | 2 | 3 | 4 | 5, string> = {
    1: '#84B3CE', // Normal
    2: '#E6C873', // Caution
    3: '#EE9B47', // Extreme Caution
    4: '#EE7050', // Danger
    5: '#F2566A', // Extreme Danger
  };
  return colors[tier];
}

/**
 * Utility: Get risk tier label
 */
export function getRiskLabel(tier: 1 | 2 | 3 | 4 | 5): string {
  const labels: Record<1 | 2 | 3 | 4 | 5, string> = {
    1: 'Normal',
    2: 'Caution',
    3: 'Extreme Caution',
    4: 'Danger',
    5: 'Extreme Danger',
  };
  return labels[tier];
}

/**
 * Utility: Map string tier name to numeric tier (for kaggle data)
 */
export function parseTierName(tierName?: string): 1 | 2 | 3 | 4 | 5 {
  if (!tierName) return 1;
  const normalized = tierName.toLowerCase();
  if (normalized.includes('normal') || normalized.includes('safe')) return 1;
  if (normalized.includes('caution') && !normalized.includes('extreme')) return 2;
  if (normalized.includes('extreme caution')) return 3;
  if (normalized.includes('danger') && !normalized.includes('extreme')) return 4;
  if (normalized.includes('extreme danger')) return 5;
  return 1;
}
