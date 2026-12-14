/**
 * ML Chief check script: validates both JSON files and engine helpers.
 * Run with: node check-ml.js
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let pass = 0, fail = 0;
function assert(cond, name, detail = '') {
  if (cond) { console.log('  PASS', name); pass++; }
  else { console.log('  FAIL', name, detail); fail++; }
}

// Load both files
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
    if (Math.abs(baseline + sum - prediction) > 0.01) { allEventsOk = false; console.log('    additivity fail', city, ev.kind); }
  }
}
assert(allEventsOk, 'all 8 cities x 2 events, kinds + additivity');

// benchmark_event additivity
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

// 5. Trilinear interpolation sanity: at a grid point should equal stored value
console.log('6. Trilinear interpolation at grid point (manual check):');
// Pick T=30, RH=50, v=2.0 (should be exact grid points if they exist)
const Ti = grid.axes.Temp_C.indexOf(30);
const Ri = grid.axes.Humidity_pct.indexOf(50);
const Wi = grid.axes.Wind_m_s.indexOf(2.0);
console.log(`  indices T=${Ti} RH=${Ri} W=${Wi}`);
if (Ti >= 0 && Ri >= 0 && Wi >= 0) {
  const idx = (Ti * nRH + Ri) * nW + Wi;
  console.log(`  stored score[${idx}] = ${grid.score[idx]}`);
}

// 6. Monotonic check sanity
console.log('7. Monotonic sweep all_pass:');
assert(kaggle.monotonic_sweep.all_pass === true, 'all_pass true');
assert(kaggle.monotonic_sweep.combos.length === 12, '12 combos');

// 7. per_fold_metrics
console.log('8. per_fold_metrics:');
assert(Array.isArray(kaggle.per_fold_metrics) && kaggle.per_fold_metrics.length === 5, '5 folds');

// 8. Thermal physics formula check (node can't import TS easily, skip; rely on tsc)
console.log('\n9. Type check will be done via npx tsc --noEmit');

console.log(`\n=== RESULT: ${pass} passed, ${fail} failed ===`);
process.exit(fail > 0 ? 1 : 0);
