<p align="center">
  <img src="docs/screenshots/dashboardm.png" alt="ThermoGuard-XAI situation room: live predictor sliders, risk score and tier badge, TreeSHAP waterfall, temperature-wind coupling heatmap" width="100%" />
</p>

<h1 align="center">ThermoGuard-XAI</h1>

<p align="center"><em>Explainable, physics-informed heat-risk engine for Indian cities.</em></p>

<p align="center">
  <img src="https://img.shields.io/badge/React-18-84B3CE?style=flat-square" alt="React 18" />
  <img src="https://img.shields.io/badge/TypeScript-5.6-16587B?style=flat-square" alt="TypeScript 5.6" />
  <img src="https://img.shields.io/badge/Vite-6-84B3CE?style=flat-square" alt="Vite 6" />
  <img src="https://img.shields.io/badge/Tailwind%20CSS-3.4-16587B?style=flat-square" alt="Tailwind CSS 3.4" />
  <img src="https://img.shields.io/badge/XGBoost-booster-E6C873?style=flat-square" alt="XGBoost" />
  <img src="https://img.shields.io/badge/LightGBM-booster-E6C873?style=flat-square" alt="LightGBM" />
  <img src="https://img.shields.io/badge/SHAP-TreeSHAP-EE9B47?style=flat-square" alt="TreeSHAP" />
  <img src="https://img.shields.io/badge/license-MIT-F5EEDD?style=flat-square" alt="MIT license" />
</p>

---

## What it does

Type in a temperature, a humidity and a wind speed — or pick one of eight Indian cities and a real recorded event day — and the dashboard answers four questions at once: **what is the risk score**, **which heat-risk tier does it fall into** (Normal → Extreme Danger), **what should be done about it**, and **why does the model say so**.

The "why" is a TreeSHAP waterfall: every feature's push on the score, in score points, from the baseline expectation to the final prediction.

Everything runs offline in the browser from two JSON artifacts exported by the training notebook. No API calls, no live data feed, no hidden server.

## Why it matters

Heatwaves kill quietly: the deaths are recorded as cardiac or respiratory events, days later, far from the forecast that could have prevented them. A number without a reason gets ignored; a tier without an action gets filed. ThermoGuard-XAI is built for the last mile — an explainable alert a municipal officer can read, justify and act on.

Built for **AI Sansad**, topic: *extreme weather and disaster prediction*.

## Features

- **Live Predictor** — temperature / humidity / wind inputs, lookup-based scoring against the exported model grid.
- **City and event explorer** — 8 cities × 2 real event days (peak heat day and monsoon humid day), with the stored TreeSHAP values for each.
- **TreeSHAP waterfall** — per-feature contributions from `E[f(X)]` to the final score, labelled as either the stored event or a live lookup.
- **2D coupling heatmap** — temperature × wind at a selectable humidity, with the stagnation-trap and skin-temperature reference lines and the current input marked.
- **Risk-vs-temperature curve** — how the score moves as temperature rises at fixed humidity and wind.
- **Counterfactual what-if** — change one input, see the score and tier it would produce.
- **Model-flow animation** — the pipeline from raw weather rows to exported artifacts, step by step.
- **Policy situation room** — the directive attached to the current tier, plus the apparent-temperature tier as a secondary check.
- **Model credibility panel** — fold metrics, confusion matrix, monotonicity sweep and global mean |SHAP|.
- **Artifact loader** — drag and drop a new `kaggle_artifact.json` / `grid_predictor.json` pair; both are validated before use, and the bundled data can be restored with one click.
- **Fully offline** — fonts bundled locally, no CDN, no network request at runtime.

## How it works

```mermaid
flowchart LR
  A["Kaggle weather data<br/>8 Indian cities, 2009–2020"] --> B["Physics-informed features<br/>vapor pressure · stagnation · loo"]
  B --> C["XGBoost + LightGBM<br/>monotonic in temperature<br/>5× false-negative penalty<br/>TimeSeriesSplit"]
  C --> D["Export artifacts<br/>kaggle_artifact.json<br/>grid_predictor.json"]
  D --> E["React dashboard<br/>offline · zero network calls"]
```

### Physics features

| Feature | Formula | What it captures |
|---|---|---|
| `Vapor_Press_hPa` | `e = (RH/100) · 6.105 · exp(17.27·T / (237.7 + T))` | Moisture load (Clausius–Clapeyron form, Magnus–Tetens constants) |
| `Steadman_AT` | `AT = T + 0.33·e − 0.70·v − 4.00` | Perceived temperature including humidity and wind |
| `Stagnation_Idx` | `gate(T) · T·RH / (max(v, 0.5) + 0.1)`, `gate(T) = clamp((T − 28)/(34 − 28), 0, 1)` | Heat trapped by still, humid air; gated to zero below 28 °C, wind-floored at 0.5 m/s |
| `Loo_Reversal` | `v · max(0, T − 35)` | Convective heating: above the 35 °C skin limit, wind adds heat instead of removing it |

The remaining model inputs are the three raw measurements (`Temp_C`, `Humidity_pct`, `Wind_m_s`), `Cloud_pct`, and two temperature lags (`Temp_Lag1`, `Temp_Roll3`) which the live lookup holds equal to today's temperature — see the limitations below.

## Results

Last time-series fold (trained through 2018-03-03, tested 2018-03-03 → 2020-01-01, 5,357 rows):

| Metric | Value |
|---|---|
| Balanced accuracy | 0.9977 |
| ROC-AUC | 1.0 |
| PR-AUC | 0.9999 |
| F1 | 0.9867 |
| Recall | 1.0 |
| Confusion matrix | TP 781 / TN 4555 / FP 21 / FN 0 |
| Monotonic temperature sweep | PASS on 12 humidity/wind combinations |
| Independent IMD-style heatwave check | AUC 0.97–0.99, recall 92.6%–100% across folds |
| Live-lookup approximation error | mean 0.78 score points (p95 1.93) |

Inference latency is **per row, batch-averaged** — the browser does not batch, so treat the number as a model-side indicator, not a UI frame budget.

## Honest limitations

Read this before quoting any number above.

- **The training label is our own thermal-stress formula, not observed health outcomes.** The near-perfect scores mostly show that the model learned that formula well. This is a consistency result, not evidence that the model predicts hospital admissions or deaths.
- **The IMD-style check is a proxy.** It applies heatwave criteria to the 14:00 temperature in the same dataset; it is not official IMD data, station records or bulletins.
- **Tiers are percentiles of the training score**, named after the familiar US heat-index categories. They are not official IMD tiers and not IPCC risk levels.
- **The live predictor is a lookup table exported from the trained model**, interpolated trilinearly over a 31 × 20 × 21 grid (13,020 points). It assumes yesterday's temperature and the 3-day mean equal today's, cloud cover is 10%, and pressure is 1007 hPa.
- **No radiation, health-outcome or time-series data yet.** The temporal horizon panel is a disabled placeholder because no time-series export exists in this model run.
- **Latency is per row, batch-averaged.** It says nothing about end-to-end rendering.

## Quick start

```bash
git clone https://github.com/namanar/ThermoGuard-XAI-explainable-heat-risk-dashboard.git
cd thermoguard-xai
npm install
npm run dev          # http://localhost:5173
npm run build        # production bundle into dist/
npx vitest run       # UI tests
```

`package.json` pins no Node version.

## Project structure

```
D:\weather frontend
├── src/
│   ├── engine/           # dataLoader, gridPredictor (trilinear lookup), thermalPhysics
│   ├── hooks/            # useThermalSimulation — single source of truth for UI state
│   ├── components/
│   │   ├── layout/       # header, controls, KPI panel, live predictor, artifact loader
│   │   └── viz/          # waterfall, heatmap, risk curve, policy room, credibility, model flow
│   ├── data/             # kaggle_artifact.json, grid_predictor.json (the real exports)
│   └── types/            # typed contracts for both artifacts
├── ml/                   # thermoguard_v2_plus_grid.py — training + export notebook script
├── docs/                 # model card, architecture overview, screenshots
├── ui-tests/             # vitest + jsdom UI tests
├── .opencode/agents/     # the four sub-agent definitions used to build this
├── AGENTS.md             # project rules for humans and agents
└── BRIEF.md              # step-by-step build brief and progress log
```

## Reproduce the model

1. Open a Kaggle notebook with the dataset [Historical Weather Data for Indian Cities](https://www.kaggle.com/datasets/hiteshsoneji/historical-weather-data-for-indian-cities) attached.
2. Run [`ml/thermoguard_v2_plus_grid.py`](ml/thermoguard_v2_plus_grid.py).

It writes `kaggle_artifact.json` and `grid_predictor.json`. Copy both into `src/data/` and the dashboard picks them up on the next build; the same two files can also be dropped onto the running app through the artifact loader.

The dataset itself is **not** included in this repository.

## Built with agentic coding

The frontend was built with [opencode](https://opencode.ai) driving four sub-agents — `@ml-chief`, `@ux-director`, `@xai-viz`, `@qa-sentinel` — each with one job and its own checklist. Every step was independently verified against TypeScript, a production build, JSON data contracts and the real model outputs, which caught real bugs: an off-by-one tier mapping in the heatmap, a tier badge that ignored live slider input, and dead physics code that contradicted the exported model.

The rules the agents worked under are in [AGENTS.md](AGENTS.md); the step log is in [BRIEF.md](BRIEF.md).

## Team Four Ice Tea

| Member | GitHub |
|---|---|
| Naman | [@namanar](https://github.com/namanar) |
| Sameer | [@siko-67](https://github.com/siko-67) |
| Trisha | [@trishalala3507](https://github.com/trishalala3507) |
| Pavitra | [@Pavitrashrivastava](https://github.com/Pavitrashrivastava) |

**AI Sansad:** passed the technical round and finished in the top 5 of the MUN final round.

## License

MIT — see [LICENSE](LICENSE). Copyright (c) 2026 Team Four Ice Tea.

## Acknowledgements

- Dataset: [hiteshsoneji](https://www.kaggle.com/hiteshsoneji) on Kaggle, *Historical Weather Data for Indian Cities*.
- [SHAP](https://github.com/shap/shap) for TreeSHAP attributions.
- [XGBoost](https://github.com/dmlc/xgboost) and [LightGBM](https://github.com/microsoft/LightGBM) for the constrained GBDT ensemble.
- [Recharts](https://recharts.org) for the charts, [Lucide](https://lucide.dev) for icons.
