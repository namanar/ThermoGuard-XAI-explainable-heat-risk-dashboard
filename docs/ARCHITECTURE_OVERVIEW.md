# Architecture Overview — how the artifacts reach the screen

One page, end to end. For the original long-form design notes (layout, visual system, module-by-module rationale) see [`ARCHITECTURE.md`](../ARCHITECTURE.md) — note that it predates the grid-predictor refactor, so `src/engine` is described here.

```mermaid
flowchart TD
  K[kaggle_artifact.json] --> V1[dataLoader.validateKaggleArtifact]
  G[grid_predictor.json] --> V2[dataLoader.validateGridPredictor]
  V1 --> H[useThermalSimulation]
  V2 --> H
  V2 --> P[gridPredictor.predict / heatmap / counterfactual]
  P --> H
  PW[thermalPhysics.computeThermalPhysics] --> H
  H --> UI[layout/ and viz/ components]
  U[user input or city event] --> H
```

## 1. The two artifacts

| File | What it holds | Who reads it |
|---|---|---|
| `src/data/grid_predictor.json` | axes (31 temperatures × 20 humidities × 21 wind speeds), `baseline` 43.77, three flat 13,020-length arrays (`score`, `prob`, per-feature `shap`), tier thresholds for score and apparent temperature, tier names, policy strings, interpolation error | `gridPredictor.ts`, `dataLoader.ts` |
| `src/data/kaggle_artifact.json` | `config` (including the canonical 9-feature list and the stagnation gate/wind floor), fold metrics, monotonic sweep, leakage ablation, `benchmark_event`, 8 cities × 2 stored events with their TreeSHAP values, global mean \|SHAP\| | `dataLoader.ts`, UI panels |

Both are static ES-module imports. There is no `fetch`, no API client and no runtime data feed.

## 2. Validation boundary — `src/engine/dataLoader.ts`

`validateKaggleArtifact` and `validateGridPredictor` are the only door into the app. Each returns `{ ok, data, errors }` and checks the shape the UI depends on: required keys, axis lengths against array lengths, and the 9-feature contract (which is why `Pressure_hPa` cannot silently reappear). The loader modal uses the same functions, so a dragged-in artifact is validated by exactly the code path that validates the bundled ones; a failure lists the specific missing field instead of half-rendering the dashboard.

## 3. Inference — `src/engine/gridPredictor.ts`

The trees are never re-implemented in TypeScript. The notebook evaluates the trained models on a fixed grid, and the browser interpolates it:

- `predict(grid, T, RH, v)` — clamps to the grid, finds the bracket on each axis, and performs trilinear interpolation over the eight surrounding cells for `score`, `prob` and every SHAP array. Returns `{ score, prob, shap, tier, policy, atTier, atTierLabel, clamped, physics, interpolationError }`. Tier comes from comparing the score against `tier_thresholds_score_relative`; `atTier` is the secondary apparent-temperature tier and is labelled approximate in the UI.
- `heatmap(grid, RH)` — slices the grid at one humidity, returning a temperature × wind matrix for the coupling map.
- `counterfactual(grid, …)` — runs `predict` twice and reports `deltaScore`, the tier change and the policy change.
- `monotonicCheck(grid, RH, wind)` — walks the temperature axis and reports the minimum step, used by the "monotonic" guardrail pill.

`src/engine/thermalPhysics.ts` remains the source of the derived quantities shown next to the model output (vapor pressure, Steadman apparent temperature, gated stagnation index, loo reversal). It no longer assigns a tier: the tier belongs to the model, not to a formula.

## 4. Single source of truth — `src/hooks/useThermalSimulation.ts`

The hook owns `inputs` (T, RH, v), the selected city/event, the loaded artifact pair and a `mode` of `event` or `live`. Moving any slider sets `mode = 'live'`; selecting a city event sets `mode = 'event'`.

- In **live** mode, every displayed value — score, probability, tier, policy, apparent-temperature tier, and the SHAP waterfall — comes from one `predict()` call.
- In **event** mode, the stored event's TreeSHAP values and tier are shown, with the provenance labelled in the waterfall ("actual day event" vs "live lookup (approx.)").

Because one memoized object feeds all panels, the KPI badge, policy room, waterfall and risk curve cannot disagree about the tier for the same inputs.

## 5. Rendering — `src/components/`

- `layout/` — `Header`, `CityEventSelector`, `ControlPanel`, `LivePredictor` (sliders and number fields), `KPIPanel` (score + tier badge + directive), `ArtifactLoaderModal`, `HowToReadNote`.
- `viz/` — `TreeSHAPWaterfall`, `CouplingHeatmap`, `RiskCurveCounterfactual`, `PolicySituationRoom`, `ModelCredibility`, `ModelFlowAnimation`, `TemporalAnomalyTimeline` (disabled placeholder — no time-series export exists).

Components receive the hook's output as props and hold only view state (which humidity the heatmap is sliced at, local input strings while typing). Charts are plain SVG/Recharts; the tier → colour mapping lives in one place (`getRiskColor`).

## 6. Failure behaviour

Out-of-range inputs are clamped with a visible `clamped` flag rather than rejected. A malformed artifact is refused at the validation boundary, and "Reset to bundled data" restores the shipped pair. Nothing in the render path throws on missing optional fields; absent values render as "—".
