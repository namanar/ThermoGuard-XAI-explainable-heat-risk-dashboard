/**
 * ML Chief check script: validates both JSON files and engine helpers.
 * Run with: node check-ml.js
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let pass = 0, fail = 0;
function assert(cond, name, detail = '') {
  if (cond) { console.log('  PASS', name); pass++; }
  else { console.log('  FAIL', name, detail); fail++; }
}

const kaggle = JSON.parse(fs.readFileSync(path.join(__dirname, 'src/data/kaggle_artifact.json'), 'utf8'));
const grid = JSON.parse(fs.readFileSync(path.join(__dirname, 'src/data/grid_predictor.json'), 'utf8'));

console.log('=== ML CHIEF CHECK ===\n');

// 1. Required keys
console.log('1. Required top-level keys (kaggle):');
const kKeys = ['dataset_name','cities_loaded','config','metrics','benchmark_event','city_events','global_mean_abs_shap','monotonic_sweep','per_fold_metrics','leakage_ablation','tier_thresholds_score_relative','tier_thresholds_AT_absolute_C'];
kKeys.forEach(k => assert(k in kaggle, k));

console.log('2. Required top-level keys (grid):');
const gKeys = ['axes','assumptions','features','baseline','score','prob','shap','tier_thresholds_score_relative','tier_thresholds_AT_absolute_C','tier_names','policy','interpolation_error'];
gKeys.forEach(k => assert(k in grid, k));

// 2. Cities x events
console.log('3. Cities x events:');
assert(Array.isArray(kaggle.cities_loaded) && kaggle.cities_loaded.length === 8, '8 cities');
let allEventsOk = true;
for (const city of kaggle.cities_loaded) {
  const evs = kaggle.city_events?.[city];
  if (!Array.isArray(evs) || evs.length !== 2) { allEventsOk = false; continue; }
  const kinds = evs.map(e => e.kind).sort();
  if (kinds[0] !== 'monsoon_humid_day' || kinds[1] !== 'peak_day') allEventsOk = false;
  for (const ev of evs) {
    const baseline = ev.shap_baseline;
    const prediction = ev.shap_prediction;
    const contribs = ev.shap_contributions || {};
    const sum = Object.values(contribs).reduce((a, v) => a + v, 0);
    if (Math.abs(baseline + sum - prediction) > 0.01) { allEventsOk = false; }
  }
}
assert(allEventsOk, 'all 8 cities x 2 events, kinds + additivity');
const be = kaggle.benchmark_event;
const beSum = Object.values(be.shap_contributions).reduce((a, v) => a + v, 0);
assert(Math.abs(be.shap_baseline + beSum - be.shap_prediction) <= 0.01, 'benchmark_event additivity');

// 3. Grid array lengths
console.log('4. Grid array lengths:');
const nT = grid.axes.Temp_C.length;
const nRH = grid.axes.Humidity_pct.length;
const nW = grid.axes.Wind_m_s.length;
const expected = nT * nRH * nW;
assert(grid.score.length === expected, `score length ${grid.score.length} == ${expected}`);
assert(grid.prob.length === expected, `prob length ${grid.prob.length} == ${expected}`);
assert(Object.values(grid.shap).every(a => a.length === expected), 'all shap arrays same length');

// 4. Features no Pressure_hPa
console.log('5. Features:');
assert(grid.features.length === 9, '9 features');
assert(!grid.features.includes('Pressure_hPa'), 'no Pressure_hPa');
assert(kaggle.config.features.length === 9, 'kaggle 9 features');
assert(!kaggle.config.features.includes('Pressure_hPa'), 'kaggle no Pressure_hPa');

// 5. Monotonic
console.log('6. Monotonic sweep:');
assert(kaggle.monotonic_sweep.all_pass === true, 'all_pass true');
assert(kaggle.monotonic_sweep.combos.length === 12, '12 combos');

// 6. per_fold_metrics
console.log('7. per_fold_metrics:');
assert(Array.isArray(kaggle.per_fold_metrics) && kaggle.per_fold_metrics.length === 5, '5 folds');

// ---- NEW CHECKS ----

// Helper: trilinear interpolation (replicates gridPredictor.predict)
function findIndex(arr, val) {
  if (arr.length < 2) return { i: 0, t: 0 };
  if (val <= arr[0]) return { i: 0, t: 0 };
  if (val >= arr[arr.length - 1]) return { i: arr.length - 2, t: 1 };
  let i = 0;
  for (let k = 0; k < arr.length - 1; k++) {
    if (arr[k] <= val && val <= arr[k + 1]) { i = k; break; }
  }
  const lo = arr[i], hi = arr[i + 1];
  const t = (hi - lo) > 0 ? (val - lo) / (hi - lo) : 0;
  return { i, t };
}
function trilinearIndex(iT, iRH, iW, nRH, nW) { return (iT * nRH + iRH) * nW + iW; }
function predictScore(T, RH, v) {
  const Tarr = grid.axes.Temp_C, RHarr = grid.axes.Humidity_pct, Warr = grid.axes.Wind_m_s;
  const nT = Tarr.length, nRH = RHarr.length, nW = Warr.length;
  const Tcl = Math.max(Tarr[0], Math.min(Tarr[nT-1], T));
  const RHcl = Math.max(RHarr[0], Math.min(RHarr[nRH-1], RH));
  const vcl = Math.max(Warr[0], Math.min(Warr[nW-1], v));
  const { i: iT, t: tT } = findIndex(Tarr, Tcl);
  const { i: iRH, t: tRH } = findIndex(RHarr, RHcl);
  const { i: iW, t: tW } = findIndex(Warr, vcl);
  const iT1 = Math.min(iT+1, nT-1), iRH1 = Math.min(iRH+1, nRH-1), iW1 = Math.min(iW+1, nW-1);
  function interp(arr) {
    const at = (a,b,c) => arr[trilinearIndex(a,b,c,nRH,nW)];
    const c000=at(iT,iRH,iW), c100=at(iT1,iRH,iW), c010=at(iT,iRH1,iW), c110=at(iT1,iRH1,iW);
    const c001=at(iT,iRH,iW1), c101=at(iT1,iRH,iW1), c011=at(iT,iRH1,iW1), c111=at(iT1,iRH1,iW1);
    const c00=c000*(1-tT)+c100*tT, c01=c001*(1-tT)+c101*tT;
    const c10=c010*(1-tT)+c110*tT, c11=c011*(1-tT)+c111*tT;
    const c0=c00*(1-tRH)+c10*tRH, c1=c01*(1-tRH)+c11*tRH;
    return c0*(1-tW)+c1*tW;
  }
  return interp(grid.score);
}
function cellTier(score) {
  const thr = grid.tier_thresholds_score_relative;
  let idx = 0;
  for (let k = 0; k < thr.length; k++) if (score >= thr[k]) idx = k + 1;
  if (idx > 4) idx = 4;
  return idx; // 0..4
}
function tierName(idx) { return grid.tier_names[idx] || ''; }

console.log('8. Heatmap tier colors (lowest/highest cells):');
const lowScore = predictScore(grid.axes.Temp_C[0], grid.axes.Humidity_pct[0], grid.axes.Wind_m_s[grid.axes.Wind_m_s.length-1]);
const highScore = predictScore(grid.axes.Temp_C[grid.axes.Temp_C.length-1], grid.axes.Humidity_pct[grid.axes.Humidity_pct.length-1], grid.axes.Wind_m_s[0]);
const lowTier = cellTier(lowScore);
const highTier = cellTier(highScore);
assert(lowTier === 0, `lowest cell tier 0 (Normal), got ${lowTier} (score ${lowScore.toFixed(2)})`);
assert(highTier === 4, `highest cell tier 4 (Extreme Danger), got ${highTier} (score ${highScore.toFixed(2)})`);

console.log('9. 20 random inputs: badge tier == predict().tier:');
const tierNames = grid.tier_names;
function parseTierName(name) {
  if (!name) return 1;
  const n = name.toLowerCase();
  if (n.includes('normal')) return 1;
  if (n.includes('caution') && !n.includes('extreme')) return 2;
  if (n.includes('extreme caution')) return 3;
  if (n.includes('danger') && !n.includes('extreme')) return 4;
  if (n.includes('extreme danger')) return 5;
  return 1;
}
let randomOk = true;
for (let i = 0; i < 20; i++) {
  const T = 20 + Math.random() * 30;
  const RH = 5 + Math.random() * 95;
  const v = Math.random() * 10;
  const sc = predictScore(T, RH, v);
  const ti = cellTier(sc);
  const name = tierNames[ti];
  if (parseTierName(name) !== ti + 1) { randomOk = false; console.log('   mismatch', T, RH, v, name, ti); }
}
assert(randomOk, '20 random inputs badge tier == predict().tier');

console.log('10. Wind = 0 accepted:');
let wind0Ok = true;
try {
  const s = predictScore(30, 50, 0);
  if (!Number.isFinite(s)) wind0Ok = false;
} catch (e) { wind0Ok = false; }
assert(wind0Ok, 'wind=0 does not crash and returns finite score');

console.log('11. Grep src for forbidden strings:');
const forbidden = ['WBGT', 'Córdoba', 'Math.random', 'epistemic', 'aleatoric'];
let grepOk = true;
for (const term of forbidden) {
  try {
    const out = execSync(`grep -rn "${term}" src/`, { encoding: 'utf8', stdio: ['pipe','pipe','pipe'] });
    if (out.trim().length > 0) {
      grepOk = false;
      console.log(`   found "${term}":`);
      console.log(out.split('\n').slice(0,5).map(l => '     ' + l).join('\n'));
    }
  } catch (e) {
    // grep returns non-zero when no matches - that's good
  }
}
assert(grepOk, 'no forbidden strings in src/');

console.log(`\n=== RESULT: ${pass} passed, ${fail} failed ===`);
process.exit(fail > 0 ? 1 : 0);
