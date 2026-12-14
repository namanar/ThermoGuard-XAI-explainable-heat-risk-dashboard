/**
 * useThermalSimulation Hook
 * 
 * Clean React hook exposing:
 * - Continuous risk score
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
  /** Model risk score (from grid interpolation or stored event) */
  score: number;
  /** Alert probability (from grid) */
  prob: number;
  /** AT-based tier (label "approx.") */
  atTier?: string;
  /** Policy directive */
  policyDirective?: string;
  /** Risk tier label (from event, in event mode) */
  riskTierLabel?: string;
  /** Secondary risk tier (AT-based, event mode) */
  riskTierAbsolute?: string;
  /** Baseline expectation E[f(X)] */
  baseline: number;
  /** Mode: 'event' (stored) or 'live' (grid lookup) */
  mode: 'event' | 'live';
  /** Selected city event (if in event mode) */
  selectedEvent?: CityEvent;
}



/**
 * Main hook: useThermalSimulation
 */
export function useThermalSimulation(initialInputs?: Partial<ThermalInputs>) {
  const [mode, setMode] = useState<'event' | 'live'>('event');
  const [selectedCity, setSelectedCity] = useState<string>('Kanpur');
  const [selectedEventIndex, setSelectedEventIndex] = useState<number>(0);
  const [kaggleArtifact, setKaggleArtifact] = useState<KaggleArtifact>(_initialKaggle);
  const [gridPredictor, setGridPredictor] = useState<GridPredictor>(_initialGrid);
  
  const [inputs, setInputs] = useState<ThermalInputs>({
    T: initialInputs?.T ?? 34.5,
    RH: initialInputs?.RH ?? 82,
    v: initialInputs?.v ?? 0.3,
  });
  
  // Compute all outputs (memoized)
  const output = useMemo<ThermalSimulationOutput>(() => {
    if (mode === 'event') {
      // Show stored event data
      const cityEvents = kaggleArtifact.city_events?.[selectedCity];
      const event = (cityEvents && selectedEventIndex < cityEvents.length && cityEvents[selectedEventIndex])
        ? cityEvents[selectedEventIndex] as CityEvent
        : kaggleArtifact.benchmark_event;
      const eventInputs = (event.inputs || event.raw_inputs || {}) as Record<string, number>;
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
        atTier: event.risk_tier_absolute_AT,
        baseline: event.shap_baseline,
        mode: 'event',
        selectedEvent: event,
        riskTierLabel: event.risk_tier_relative || event.risk_tier,
        policyDirective: event.policy_directive,
        riskTierAbsolute: event.risk_tier_absolute_AT,
      };
    }
    // Live mode: all outputs from predict()
    const T = inputs.T;
    const RH = inputs.RH;
    const v = inputs.v;
    const gridPred = predict(gridPredictor, T, RH, v);
    return {
      inputs: { T, RH, v },
      physics: computeThermalPhysics({ T, RH, v }),
      shap: gridPred.shap,
      score: gridPred.score,
      prob: gridPred.prob,
      atTier: gridPred.atTier,
      baseline: gridPredictor.baseline,
      mode: 'live',
      policyDirective: gridPred.policy,
      riskTierLabel: gridPred.tier,
    };
  }, [mode, selectedCity, selectedEventIndex, inputs, kaggleArtifact, gridPredictor]);
  
  // Update individual input values
  const updateInputs = (updates: Partial<ThermalInputs>) => {
    setMode('live');
    setInputs(prev => ({
      ...prev,
      ...updates,
    }));
  };
  
  // Select city and event (switches to event mode)
  const selectCityEvent = (city: string, eventIndex: number) => {
    setMode('event');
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
    selectCityEvent,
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
