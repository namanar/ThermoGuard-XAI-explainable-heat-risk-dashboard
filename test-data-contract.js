/**
 * Data Contract Tests for kaggle_artifact.json
 * 
 * Validates the JSON schema matches what the UI expects.
 * Run with: node test-data-contract.js
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const EPSILON = 0.01;
let passCount = 0;
let failCount = 0;

function assert(condition, testName, details = '') {
  if (condition) {
    console.log(`✓ ${testName}`);
    passCount++;
  } else {
    console.log(`✗ ${testName}`);
    if (details) console.log(`  Details: ${details}`);
    failCount++;
  }
}

function assertApproxEqual(a, b, epsilon, testName, details = '') {
  const diff = Math.abs(a - b);
  assert(diff < epsilon, testName, details || `Expected ~${a}, got ${b}, diff ${diff.toFixed(6)}`);
}

// Load JSON
const jsonPath = path.join(__dirname, 'src', 'data', 'kaggle_artifact.json');
const artifact = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

console.log('=== DATA CONTRACT TESTS ===\n');

// Test 1: Top-level keys exist
console.log('1. Top-level keys:');
const requiredKeys = [
  'dataset_name', 'cities_loaded', 'config', 'metrics', 'benchmark_event',
  'city_events', 'global_mean_abs_shap', 'raw_vs_physics_shap_total',
  'additivity_max_abs_error', 'monotonic_sweep', 'per_fold_metrics',
  'leakage_ablation', 'tier_thresholds_score_relative', 'tier_thresholds_AT_absolute_C'
];
requiredKeys.forEach(key => {
  assert(key in artifact, `  ${key} exists`, artifact[key] !== undefined ? '' : `Missing or undefined`);
});

// Test 2: city_events structure
console.log('\n2. city_events structure:');
const expectedCities = ['Bengaluru', 'Bombay', 'Delhi', 'Hyderabad', 'Jaipur', 'Kanpur', 'Nagpur', 'Pune'];
assert(
  Object.keys(artifact.city_events).length === 8,
  '  city_events has 8 cities',
  `Found ${Object.keys(artifact.city_events).length}`
);

expectedCities.forEach(city => {
  const events = artifact.city_events[city];
  assert(events && events.length === 2, `  ${city} has 2 events`, events ? `Found ${events.length}` : 'Missing');
  
  if (events && events.length === 2) {
    const kinds = events.map(e => e.kind).sort();
    assert(
      kinds[0] === 'monsoon_humid_day' && kinds[1] === 'peak_day',
      `  ${city} has peak_day and monsoon_humid_day`,
      `Found: ${kinds.join(', ')}`
    );
  }
});

// Test 3: SHAP additivity for all events
console.log('\n3. SHAP additivity (baseline + sum = prediction):');
const allEvents = [
  { name: 'benchmark_event', event: artifact.benchmark_event }
];

expectedCities.forEach(city => {
  if (artifact.city_events[city]) {
    artifact.city_events[city].forEach((event, i) => {
      allEvents.push({ name: `${city}_event${i+1}`, event });
    });
  }
});

allEvents.forEach(({ name, event }) => {
  if (!event) return;
  const baseline = event.shap_baseline;
  const prediction = event.shap_prediction;
  const contributions = event.shap_contributions || {};
  const sum = Object.values(contributions).reduce((acc, v) => acc + (v || 0), 0);
  const computed = baseline + sum;
  assertApproxEqual(
    computed,
    prediction,
    EPSILON,
    `  ${name}: ${baseline.toFixed(2)} + ${sum.toFixed(3)} ≈ ${prediction.toFixed(3)}`
  );
});

// Test 4: Feature consistency
console.log('\n4. Feature consistency:');
const configFeatures = artifact.config?.features || [];
assert(configFeatures.length === 9, '  config.features has 9 entries', `Found ${configFeatures.length}`);
assert(
  !configFeatures.includes('Pressure_hPa'),
  '  config.features does NOT include Pressure_hPa',
  configFeatures.includes('Pressure_hPa') ? 'Pressure_hPa found!' : ''
);

// Check all events have only config.features in shap_contributions
let allFeaturesValid = true;
allEvents.forEach(({ name, event }) => {
  if (!event) return;
  const contribKeys = Object.keys(event.shap_contributions || {});
  contribKeys.forEach(key => {
    if (!configFeatures.includes(key)) {
      console.log(`  ✗ ${name} has unexpected feature: ${key}`);
      allFeaturesValid = false;
      failCount++;
    }
  });
});
if (allFeaturesValid) {
  console.log('  ✓ All shap_contributions keys are in config.features');
  passCount++;
}

// Test 5: Metadata counts
console.log('\n5. Metadata structure:');
assert(
  artifact.per_fold_metrics && artifact.per_fold_metrics.length === 5,
  '  per_fold_metrics has 5 entries',
  `Found ${artifact.per_fold_metrics?.length || 0}`
);
assert(
  artifact.monotonic_sweep?.combos && artifact.monotonic_sweep.combos.length === 12,
  '  monotonic_sweep.combos has 12 entries',
  `Found ${artifact.monotonic_sweep?.combos?.length || 0}`
);

// Test 6: No null/NaN where UI renders
console.log('\n6. No null/NaN in critical paths:');
let hasInvalidValues = false;

// Check metrics
const metricsToCheck = [
  'balanced_accuracy', 'roc_auc', 'pr_auc', 'f1', 'recall', 'brier',
  'inference_latency_ms', 'rmse', 'mae', 'training_time_ms'
];
metricsToCheck.forEach(key => {
  const val = artifact.metrics?.[key];
  if (val === null || val === undefined || (typeof val === 'number' && !isFinite(val))) {
    console.log(`  ✗ metrics.${key} is ${val}`);
    hasInvalidValues = true;
    failCount++;
  }
});

// Check confusion matrix
['tp', 'tn', 'fp', 'fn'].forEach(key => {
  const val = artifact.metrics?.confusion_matrix?.[key];
  if (val === null || val === undefined) {
    console.log(`  ✗ metrics.confusion_matrix.${key} is ${val}`);
    hasInvalidValues = true;
    failCount++;
  }
});

// Check all events for required fields
allEvents.forEach(({ name, event }) => {
  if (!event) return;
  ['shap_baseline', 'shap_prediction'].forEach(key => {
    const val = event[key];
    if (val === null || val === undefined || !isFinite(val)) {
      console.log(`  ✗ ${name}.${key} is ${val}`);
      hasInvalidValues = true;
      failCount++;
    }
  });
});

if (!hasInvalidValues) {
  console.log('  ✓ No null/NaN in critical rendering paths');
  passCount++;
}

// Summary
console.log('\n=== SUMMARY ===');
console.log(`Passed: ${passCount}`);
console.log(`Failed: ${failCount}`);
process.exit(failCount > 0 ? 1 : 0);
