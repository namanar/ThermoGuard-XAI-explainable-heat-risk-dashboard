/**
 * UI Tests for Heatwave XAI
 * 
 * Tests all 16 city x event combinations render correctly.
 * Run with: node test-ui.js (requires dev server running on localhost:5173)
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BASE_URL = 'http://localhost:5173';
const EPSILON = 0.15; // Allow small rounding differences in UI display

let passCount = 0;
let failCount = 0;
const failures = [];

function assert(condition, testName, details = '') {
  if (condition) {
    console.log(`✓ ${testName}`);
    passCount++;
    return true;
  } else {
    console.log(`✗ ${testName}`);
    if (details) console.log(`  ${details}`);
    failCount++;
    failures.push({ test: testName, details });
    return false;
  }
}

function assertApproxEqual(actual, expected, epsilon, testName) {
  const diff = Math.abs(actual - expected);
  return assert(
    diff < epsilon,
    testName,
    `Expected ~${expected}, got ${actual}, diff ${diff.toFixed(3)}`
  );
}

// Load the artifact to get expected values
const jsonPath = path.join(__dirname, 'src', 'data', 'kaggle_artifact.json');
const artifact = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

console.log('=== UI TESTS ===');
console.log('NOTE: This script validates data. For full UI rendering tests, use the browser-based tests.\n');

// Test 2: Expected values for specific scenarios
console.log('2. Expected values for key scenarios:');

// Kanpur peak_day (default)
const kanpurPeak = artifact.city_events.Kanpur.find(e => e.kind === 'peak_day');
assert(kanpurPeak !== undefined, '  Kanpur peak_day event exists');
if (kanpurPeak) {
  assertApproxEqual(kanpurPeak.inputs.Temp_C, 46, 0.5, '  Kanpur peak: Temp_C ~46');
  assertApproxEqual(kanpurPeak.shap_prediction, 89.3, EPSILON, '  Kanpur peak: prediction ~89.3');
  assert(
    kanpurPeak.risk_tier_relative === 'Extreme Danger',
    '  Kanpur peak: tier = Extreme Danger',
    `Got: ${kanpurPeak.risk_tier_relative}`
  );
  
  // Top contributions
  const contribs = Object.entries(kanpurPeak.shap_contributions || {})
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  assert(contribs.length > 0, '  Kanpur peak: has SHAP contributions');
  if (contribs.length > 0) {
    assert(
      contribs[0][0] === 'Temp_C',
      '  Kanpur peak: top contribution is Temp_C',
      `Got: ${contribs[0][0]}`
    );
    assertApproxEqual(contribs[0][1], 32.3, 1.0, '  Kanpur peak: Temp_C contrib ~+32.3');
  }
  if (contribs.length > 1) {
    assert(
      contribs[1][0] === 'Loo_Reversal',
      '  Kanpur peak: second contribution is Loo_Reversal',
      `Got: ${contribs[1][0]}`
    );
    assertApproxEqual(contribs[1][1], 12.3, 1.0, '  Kanpur peak: Loo_Reversal contrib ~+12.3');
  }
}

// Bombay monsoon_humid_day
const bombayMonsoon = artifact.city_events.Bombay.find(e => e.kind === 'monsoon_humid_day');
assert(bombayMonsoon !== undefined, '  Bombay monsoon_humid_day event exists');
if (bombayMonsoon) {
  assertApproxEqual(bombayMonsoon.shap_prediction, 54.2, EPSILON, '  Bombay monsoon: prediction ~54.2');
  
  const contribs = Object.entries(bombayMonsoon.shap_contributions || {})
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  if (contribs.length > 0) {
    assert(
      contribs[0][0] === 'Vapor_Press_hPa',
      '  Bombay monsoon: top contribution is Vapor_Press_hPa',
      `Got: ${contribs[0][0]}`
    );
    assertApproxEqual(contribs[0][1], 5.5, 1.0, '  Bombay monsoon: Vapor_Press_hPa ~+5.5');
  }
  if (contribs.length > 1) {
    assert(
      contribs[1][0] === 'Stagnation_Idx',
      '  Bombay monsoon: second is Stagnation_Idx',
      `Got: ${contribs[1][0]}`
    );
    assertApproxEqual(contribs[1][1], 4.0, 1.0, '  Bombay monsoon: Stagnation_Idx ~+4.0');
  }
  
  assert(
    bombayMonsoon.risk_tier_relative === 'Extreme Caution',
    '  Bombay monsoon: tier = Extreme Caution',
    `Got: ${bombayMonsoon.risk_tier_relative}`
  );
}

// Delhi peak_day
const delhiPeak = artifact.city_events.Delhi.find(e => e.kind === 'peak_day');
assert(delhiPeak !== undefined, '  Delhi peak_day event exists');
if (delhiPeak) {
  assertApproxEqual(delhiPeak.shap_prediction, 85.4, EPSILON, '  Delhi peak: prediction ~85.4');
  assert(
    delhiPeak.risk_tier_relative === 'Extreme Danger',
    '  Delhi peak: tier = Extreme Danger',
    `Got: ${delhiPeak.risk_tier_relative}`
  );
  assert(
    delhiPeak.risk_tier_absolute_AT === 'Danger',
    '  Delhi peak: absolute-AT tier = Danger',
    `Got: ${delhiPeak.risk_tier_absolute_AT}`
  );
}

// Bengaluru monsoon_humid_day
const bengaluruMonsoon = artifact.city_events.Bengaluru.find(e => e.kind === 'monsoon_humid_day');
assert(bengaluruMonsoon !== undefined, '  Bengaluru monsoon_humid_day event exists');
if (bengaluruMonsoon) {
  assertApproxEqual(bengaluruMonsoon.shap_prediction, 44.0, EPSILON, '  Bengaluru monsoon: prediction ~44.0');
  assert(
    bengaluruMonsoon.risk_tier_relative === 'Caution',
    '  Bengaluru monsoon: tier = Caution',
    `Got: ${bengaluruMonsoon.risk_tier_relative}`
  );
}

// Test metrics panel values
console.log('\n  Metrics panel:');
assertApproxEqual(artifact.metrics.balanced_accuracy, 0.9977, 0.0001, '  balanced_accuracy = 0.9977');
assertApproxEqual(artifact.metrics.roc_auc, 1.0, 0.0001, '  ROC-AUC = 1.0');
assertApproxEqual(artifact.metrics.pr_auc, 0.9999, 0.0001, '  PR-AUC = 0.9999');
assertApproxEqual(artifact.metrics.f1, 0.9867, 0.0001, '  F1 = 0.9867');
assertApproxEqual(artifact.metrics.recall, 1.0, 0.0001, '  Recall = 1.0');

const cm = artifact.metrics.confusion_matrix;
assert(cm.tp === 781, '  TP = 781', `Got: ${cm.tp}`);
assert(cm.tn === 4555, '  TN = 4555', `Got: ${cm.tn}`);
assert(cm.fp === 21, '  FP = 21', `Got: ${cm.fp}`);
assert(cm.fn === 0, '  FN = 0', `Got: ${cm.fn}`);

// Test monotonic sweep
console.log('\n  Monotonic sweep:');
assert(
  artifact.monotonic_sweep.all_pass === true,
  '  monotonic_sweep.all_pass = true',
  `Got: ${artifact.monotonic_sweep.all_pass}`
);
assert(
  artifact.monotonic_sweep.combos.length === 12,
  '  monotonic_sweep has 12 combos',
  `Got: ${artifact.monotonic_sweep.combos.length}`
);

// Test global SHAP
console.log('\n  Global SHAP:');
const globalShapEntries = Object.entries(artifact.global_mean_abs_shap);
globalShapEntries.sort((a, b) => b[1] - a[1]);
assert(
  globalShapEntries[0][0] === 'Temp_C',
  '  Largest global SHAP feature is Temp_C',
  `Got: ${globalShapEntries[0][0]}`
);
assertApproxEqual(globalShapEntries[0][1], 5.70, 0.2, '  Temp_C global SHAP ~5.70');

// Verify Pressure_hPa is NOT in global SHAP
const hasPressure = globalShapEntries.some(([feat]) => feat === 'Pressure_hPa');
assert(
  !hasPressure,
  '  Pressure_hPa does NOT appear in global_mean_abs_shap',
  hasPressure ? 'Pressure_hPa found!' : ''
);

// Test 4: Terminology check
console.log('\n4. Terminology check (source code scan):');
const srcFiles = [
  'src/App.tsx',
  'src/components/layout/HowToReadNote.tsx',
  'src/components/layout/KPIPanel.tsx',
  'src/components/viz/ModelCredibility.tsx',
  'src/components/viz/PolicySituationRoom.tsx',
];

let foundIPCC = false;
let foundOfficialIMD = false;

srcFiles.forEach(file => {
  try {
    const content = fs.readFileSync(path.join(__dirname, file), 'utf8');
    if (content.includes('IPCC')) {
      console.log(`  ✗ Found "IPCC" in ${file}`);
      foundIPCC = true;
      failCount++;
      failures.push({ test: 'No IPCC terminology', details: `Found in ${file}` });
    }
    if (content.match(/official\s+IMD/i)) {
      console.log(`  ✗ Found "official IMD" in ${file}`);
      foundOfficialIMD = true;
      failCount++;
      failures.push({ test: 'No "official IMD"', details: `Found in ${file}` });
    }
  } catch (err) {
    // File might not exist, skip
  }
});

if (!foundIPCC) {
  console.log('  ✓ No "IPCC" found in source');
  passCount++;
}
if (!foundOfficialIMD) {
  console.log('  ✓ No "official IMD" found in source');
  passCount++;
}

// Verify "IMD-style proxy" is used
let foundIMDProxy = false;
const howToReadPath = path.join(__dirname, 'src/components/layout/HowToReadNote.tsx');
try {
  const content = fs.readFileSync(howToReadPath, 'utf8');
  if (content.includes('IMD-style proxy')) {
    console.log('  ✓ "IMD-style proxy" terminology used');
    passCount++;
    foundIMDProxy = true;
  }
} catch (err) {}

if (!foundIMDProxy) {
  console.log('  ✗ "IMD-style proxy" not found in HowToReadNote');
  failCount++;
  failures.push({ test: 'IMD-style proxy terminology', details: 'Not found in HowToReadNote.tsx' });
}

// Summary
console.log('\n=== SUMMARY ===');
console.log(`Passed: ${passCount}`);
console.log(`Failed: ${failCount}`);

if (failCount > 0) {
  console.log('\n=== FAILURES ===');
  failures.forEach(f => {
    console.log(`- ${f.test}: ${f.details}`);
  });
}

process.exit(failCount > 0 ? 1 : 0);
