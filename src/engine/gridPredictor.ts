/**
 * Grid Predictor: trilinear interpolation over the trained model's lookup grid.
 *
 * Predictions come from interpolating grid_predictor.json, NOT from re-implementing trees.
 */

import type { GridPredictor } from '../types/gridPredictor';
import { computeThermalPhysics } from './thermalPhysics';
import type { PhysicsOutput } from './thermalPhysics';

export interface GridPrediction {
  score: number;
  prob: number;
  shap: Record<string, number>;
  tier: string;
  policy: string;
  atTier: string;
  atTierLabel: string;
  clamped: boolean;
  physics: PhysicsOutput;
  interpolationError: { mean: number; p95: number; max: number };
}

export interface MonotonicCheckResult {
  minStep: number;
  pass: boolean;
}

export interface CounterfactualResult {
  base: GridPrediction;
  adjusted: GridPrediction;
  deltaScore: number;
  tierChange: string;
  policyChange: string;
}

const TIER_NAMES = ['Normal', 'Caution', 'Extreme Caution', 'Danger', 'Extreme Danger'];

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function findIndex(arr: number[], val: number): { i: number; t: number } {
  // Returns lower index i and fraction t in [0,1] such that val = arr[i]*(1-t) + arr[i+1]*t
  if (arr.length < 2) return { i: 0, t: 0 };
  const first = arr[0] as number;
  const last = arr[arr.length - 1] as number;
  if (val <= first) return { i: 0, t: 0 };
  if (val >= last) return { i: arr.length - 2, t: 1 };
  let i = 0;
  for (let k = 0; k < arr.length - 1; k++) {
    const a = arr[k] as number;
    const b = arr[k + 1] as number;
    if (a <= val && val <= b) { i = k; break; }
  }
  const lo = arr[i] as number;
  const hi = arr[i + 1] as number;
  const t = (hi - lo) > 0 ? (val - lo) / (hi - lo) : 0;
  return { i, t };
}

function trilinearIndex(iT: number, iRH: number, iW: number, nRH: number, nW: number): number {
  return (iT * nRH + iRH) * nW + iW;
}

export function predict(grid: GridPredictor, T: number, RH: number, v: number): GridPrediction {
  const axes = grid.axes;
  const Tarr = axes.Temp_C;
  const RHarr = axes.Humidity_pct;
  const Warr = axes.Wind_m_s;
  const nT = Tarr.length, nRH = RHarr.length, nW = Warr.length;

  // Clamp inputs
  const Tclamped = clamp(T, Tarr[0] as number, Tarr[nT - 1] as number);
  const RHclamped = clamp(RH, RHarr[0] as number, RHarr[nRH - 1] as number);
  const vclamped = clamp(v, Warr[0] as number, Warr[nW - 1] as number);
  const clamped = Tclamped !== T || RHclamped !== RH || vclamped !== v;

  const { i: iT, t: tT } = findIndex(Tarr, Tclamped);
  const { i: iRH, t: tRH } = findIndex(RHarr, RHclamped);
  const { i: iW, t: tW } = findIndex(Warr, vclamped);

  const iT1 = Math.min(iT + 1, nT - 1);
  const iRH1 = Math.min(iRH + 1, nRH - 1);
  const iW1 = Math.min(iW + 1, nW - 1);

  // Trilinear interpolation for score
  function interpScalar(arr: number[]): number {
    const at = (iT: number, iRH: number, iW: number) => arr[trilinearIndex(iT, iRH, iW, nRH, nW)] as number;
    const c000 = at(iT, iRH, iW);
    const c100 = at(iT1, iRH, iW);
    const c010 = at(iT, iRH1, iW);
    const c110 = at(iT1, iRH1, iW);
    const c001 = at(iT, iRH, iW1);
    const c101 = at(iT1, iRH, iW1);
    const c011 = at(iT, iRH1, iW1);
    const c111 = at(iT1, iRH1, iW1);

    const c00 = c000 * (1 - tT) + c100 * tT;
    const c01 = c001 * (1 - tT) + c101 * tT;
    const c10 = c010 * (1 - tT) + c110 * tT;
    const c11 = c011 * (1 - tT) + c111 * tT;

    const c0 = c00 * (1 - tRH) + c10 * tRH;
    const c1 = c01 * (1 - tRH) + c11 * tRH;

    return c0 * (1 - tW) + c1 * tW;
  }

  const score = interpScalar(grid.score);
  const prob = interpScalar(grid.prob);

  // SHAP arrays
  const shap: Record<string, number> = {};
  for (const feat of grid.features) {
    const arr = grid.shap[feat];
    if (Array.isArray(arr)) {
      shap[feat] = interpScalar(arr);
    } else {
      shap[feat] = 0;
    }
  }

  // Tier from thresholds
  const thr = grid.tier_thresholds_score_relative;
  let tierIdx = 0;
  for (let k = 0; k < thr.length; k++) {
    if (score >= (thr[k] as number)) tierIdx = k + 1;
  }
  if (tierIdx > 4) tierIdx = 4;
  const tier = grid.tier_names[tierIdx] ?? TIER_NAMES[tierIdx] ?? 'Normal';

  // Policy text
  const policy = grid.policy[tier] ?? '';

  // AT-based tier
  const vapor = computeThermalPhysics({ T: Tclamped, RH: RHclamped, v: vclamped }).Vapor_Press_hPa;
  const at = Tclamped + 0.33 * vapor - 0.7 * vclamped - 4;
  const thrAT = grid.tier_thresholds_AT_absolute_C;
  let atIdx = 0;
  for (let k = 0; k < thrAT.length; k++) {
    if (at >= (thrAT[k] as number)) atIdx = k + 1;
  }
  if (atIdx > 4) atIdx = 4;
  const atTier = grid.tier_names[atIdx] ?? TIER_NAMES[atIdx] ?? 'Normal';

  const physics = computeThermalPhysics(
    { T: Tclamped, RH: RHclamped, v: vclamped },
    { stagnation_gate_C: [28, 34], wind_floor_m_s: 0.5 }
  );

  return {
    score,
    prob,
    shap,
    tier,
    policy,
    atTier,
    atTierLabel: 'approx.',
    clamped,
    physics,
    interpolationError: grid.interpolation_error,
  };
}

export function monotonicCheck(grid: GridPredictor, RH: number, wind: number): MonotonicCheckResult {
  const Tarr = grid.axes.Temp_C;
  const scores: number[] = [];
  for (const T of Tarr) {
    scores.push(predict(grid, T as number, RH, wind).score);
  }
  let minStep = Infinity;
  for (let i = 1; i < scores.length; i++) {
    const step = (scores[i] as number) - (scores[i - 1] as number);
    if (step < minStep) minStep = step;
  }
  if (!isFinite(minStep)) minStep = 0;
  return { minStep, pass: minStep >= -1e-6 };
}

export function counterfactual(
  grid: GridPredictor,
  base: { T: number; RH: number; v: number },
  adjusted: { T: number; RH: number; v: number }
): CounterfactualResult {
  const basePred = predict(grid, base.T, base.RH, base.v);
  const adjPred = predict(grid, adjusted.T, adjusted.RH, adjusted.v);
  const deltaScore = adjPred.score - basePred.score;
  const tierChange = basePred.tier === adjPred.tier
    ? 'no change'
    : `${basePred.tier} → ${adjPred.tier}`;
  const policyChange = basePred.policy === adjPred.policy
    ? 'no change'
    : `${basePred.policy} → ${adjPred.policy}`;
  return {
    base: basePred,
    adjusted: adjPred,
    deltaScore,
    tierChange,
    policyChange,
  };
}

export function heatmap(grid: GridPredictor, RH: number): number[][] {
  const Tarr = grid.axes.Temp_C;
  const Warr = grid.axes.Wind_m_s;
  const matrix: number[][] = [];
  for (const T of Tarr) {
    const row: number[] = [];
    for (const v of Warr) {
      row.push(predict(grid, T, RH, v).score);
    }
    matrix.push(row);
  }
  return matrix;
}
