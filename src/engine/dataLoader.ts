/**
 * Data loader and validator for kaggle_artifact.json and grid_predictor.json
 *
 * Plain TS, no new deps. Returns typed data or a readable error list.
 */

import type { KaggleArtifact } from '../types/kaggle';
import type { GridPredictor, LoaderResult } from '../types/gridPredictor';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function isNum(x: unknown): x is number {
  return typeof x === 'number' && Number.isFinite(x);
}

function err(errors: string[], msg: string): void {
  errors.push(msg);
}

export function validateKaggleArtifact(raw: unknown): LoaderResult<KaggleArtifact> {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    errors.push('Root must be an object');
    return { ok: false, errors };
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const r = raw as any;

  // Required top-level keys
  const requiredKeys = [
    'dataset_name', 'cities_loaded', 'config', 'metrics', 'benchmark_event',
    'city_events', 'global_mean_abs_shap', 'monotonic_sweep', 'per_fold_metrics',
    'leakage_ablation', 'tier_thresholds_score_relative', 'tier_thresholds_AT_absolute_C',
  ];
  for (const k of requiredKeys) {
    if (!(k in r)) err(errors, `Missing top-level key: ${k}`);
  }

  // Cities
  const cities = Array.isArray(r.cities_loaded) ? r.cities_loaded : [];
  if (cities.length !== 8) err(errors, `Expected 8 cities, got ${cities.length}`);
  if (!r.city_events || typeof r.city_events !== 'object') {
    err(errors, 'city_events must be an object');
  } else {
    for (const city of cities) {
      const events = (r.city_events as any)[city];
      if (!Array.isArray(events) || events.length !== 2) {
        err(errors, `City "${city}" must have exactly 2 events`);
        continue;
      }
      const kinds = events.map((e: any) => e?.kind).sort();
      if (kinds[0] !== 'monsoon_humid_day' || kinds[1] !== 'peak_day') {
        err(errors, `City "${city}" events must be peak_day and monsoon_humid_day`);
      }
      // SHAP additivity check
      for (const ev of events) {
        if (!ev || typeof ev !== 'object') { err(errors, `Invalid event in ${city}`); continue; }
        const baseline = ev.shap_baseline;
        const prediction = ev.shap_prediction;
        const contribs = ev.shap_contributions;
        if (!isNum(baseline) || !isNum(prediction) || !contribs || typeof contribs !== 'object') {
          err(errors, `Missing SHAP fields in ${city} event`);
          continue;
        }
        const sum = Object.values(contribs).reduce((acc: number, v) => acc + (typeof v === 'number' ? v : 0), 0);
        if (Math.abs(baseline + sum - prediction) > 0.01) {
          err(errors, `SHAP additivity failed for ${city} ${ev.kind}: ${baseline} + ${sum} != ${prediction}`);
        }
      }
    }
  }

  // Benchmark event additivity
  const be = r.benchmark_event;
  if (be && typeof be === 'object') {
    const baseline = be.shap_baseline;
    const prediction = be.shap_prediction;
    const contribs = be.shap_contributions;
    if (isNum(baseline) && isNum(prediction) && contribs && typeof contribs === 'object') {
      const sum = Object.values(contribs).reduce((acc: number, v) => acc + (typeof v === 'number' ? v : 0), 0);
      if (Math.abs(baseline + sum - prediction) > 0.01) {
        err(errors, `SHAP additivity failed for benchmark_event: ${baseline} + ${sum} != ${prediction}`);
      }
    } else {
      err(errors, 'benchmark_event missing required SHAP fields');
    }
  } else {
    err(errors, 'benchmark_event must be an object');
  }

  // Config features
  const features = r.config?.features;
  if (!Array.isArray(features) || features.length !== 9) {
    err(errors, `config.features must have 9 entries, got ${Array.isArray(features) ? features.length : 'n/a'}`);
  }
  if (Array.isArray(features) && features.includes('Pressure_hPa')) {
    err(errors, 'config.features must NOT include Pressure_hPa');
  }

  // per_fold_metrics
  if (!Array.isArray(r.per_fold_metrics) || r.per_fold_metrics.length !== 5) {
    err(errors, `per_fold_metrics must have 5 entries, got ${Array.isArray(r.per_fold_metrics) ? r.per_fold_metrics.length : 'n/a'}`);
  }

  // monotonic_sweep
  const ms = r.monotonic_sweep;
  if (!ms || typeof ms !== 'object') {
    err(errors, 'monotonic_sweep must be an object');
  } else if (!Array.isArray(ms.combos) || ms.combos.length !== 12) {
    err(errors, `monotonic_sweep.combos must have 12 entries, got ${Array.isArray(ms.combos) ? ms.combos.length : 'n/a'}`);
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, data: r as KaggleArtifact, errors: [] };
}

export function validateGridPredictor(raw: unknown): LoaderResult<GridPredictor> {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    errors.push('Root must be an object');
    return { ok: false, errors };
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const r = raw as any;

  const requiredKeys = [
    'axes', 'assumptions', 'features', 'baseline', 'score', 'prob', 'shap',
    'tier_thresholds_score_relative', 'tier_thresholds_AT_absolute_C', 'tier_names',
    'policy', 'interpolation_error',
  ];
  for (const k of requiredKeys) {
    if (!(k in r)) err(errors, `Missing top-level key: ${k}`);
  }

  const axes = r.axes;
  if (!axes || typeof axes !== 'object') {
    err(errors, 'axes must be an object');
  } else {
    const T = axes.Temp_C, RH = axes.Humidity_pct, W = axes.Wind_m_s;
    if (!Array.isArray(T) || !Array.isArray(RH) || !Array.isArray(W)) {
      err(errors, 'axes must contain Temp_C, Humidity_pct, Wind_m_s arrays');
    } else {
      const nT = T.length, nRH = RH.length, nW = W.length;
      const expected = nT * nRH * nW;
      if (!Array.isArray(r.score) || r.score.length !== expected) {
        err(errors, `score length ${Array.isArray(r.score) ? r.score.length : 'n/a'} != ${expected}`);
      }
      if (!Array.isArray(r.prob) || r.prob.length !== expected) {
        err(errors, `prob length ${Array.isArray(r.prob) ? r.prob.length : 'n/a'} != ${expected}`);
      }
      if (!r.shap || typeof r.shap !== 'object') {
        err(errors, 'shap must be an object');
      } else {
        for (const feat of (r.features || [])) {
          const arr = (r.shap as any)[feat];
          if (!Array.isArray(arr) || arr.length !== expected) {
            err(errors, `shap.${feat} length ${Array.isArray(arr) ? arr.length : 'n/a'} != ${expected}`);
          }
        }
      }
    }
  }

  if (!Array.isArray(r.features) || r.features.length !== 9) {
    err(errors, `features must have 9 entries, got ${Array.isArray(r.features) ? r.features.length : 'n/a'}`);
  }

  if (!Array.isArray(r.tier_names) || r.tier_names.length !== 5) {
    err(errors, `tier_names must have 5 entries`);
  }

  if (!r.policy || typeof r.policy !== 'object') {
    err(errors, 'policy must be an object');
  } else {
    const keys = Object.keys(r.policy);
    if (keys.length !== 5) err(errors, `policy must have 5 entries, got ${keys.length}`);
  }

  const thr = r.tier_thresholds_score_relative;
  if (!Array.isArray(thr) || thr.length !== 4) {
    err(errors, `tier_thresholds_score_relative must have 4 entries`);
  }

  const thrAT = r.tier_thresholds_AT_absolute_C;
  if (!Array.isArray(thrAT) || thrAT.length !== 4) {
    err(errors, `tier_thresholds_AT_absolute_C must have 4 entries`);
  }

  const ie = r.interpolation_error;
  if (!ie || typeof ie !== 'object' || !isNum(ie.mean) || !isNum(ie.p95) || !isNum(ie.max)) {
    err(errors, 'interpolation_error must have numeric mean, p95, max');
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, data: r as GridPredictor, errors: [] };
}
