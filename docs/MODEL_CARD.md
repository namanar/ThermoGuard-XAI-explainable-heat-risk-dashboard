# Model Card — ThermoGuard-XAI

**Model version:** v2 (plus exported lookup grid)
**Artifacts:** `src/data/kaggle_artifact.json`, `src/data/grid_predictor.json`
**Training script:** [`ml/thermoguard_v2_plus_grid.py`](../ml/thermoguard_v2_plus_grid.py)
**Owner:** Team Four Ice Tea

---

## 1. Intended use

ThermoGuard-XAI produces a continuous **heat-risk score** and a five-tier **heat-risk tier** (Normal, Caution, Extreme Caution, Danger, Extreme Danger) for a given combination of temperature, humidity and wind speed, together with a TreeSHAP decomposition of that score.

Intended users are analysts, students and municipal staff exploring *why* a given heat condition is flagged and *what* the corresponding directive is. It is a **decision-support and demonstration tool**, and a research artifact from a hackathon/MUN context.

It is **not** intended for:

- issuing or replacing official heatwave warnings (IMD or any other authority),
- clinical triage, occupational-safety certification, insurance pricing, or any individual-level decision,
- forecasting. The model scores a *given* set of conditions; it does not predict future weather.

## 2. Data

| Item | Detail |
|---|---|
| Source | Kaggle — *Historical Weather Data for Indian Cities* (hiteshsoneji), 2009–2020 |
| Cities | Bengaluru, Bombay, Delhi, Hyderabad, Jaipur, Kanpur, Nagpur, Pune (8) |
| Raw inputs used | temperature, humidity, wind speed, cloud cover |
| Rows per test fold | 5,357 |
| Validation split | `TimeSeriesSplit`, 5 expanding folds — no future data in any training window |
| Label | the project's own thermal-stress formula, thresholded per fold (fold thresholds 62.738, 61.047, 60.570, 59.441, 59.429 score points) |
| Positive rate in test folds | 7.11%, 8.51%, 5.97%, 9.82%, 14.58% |

The dataset is **not** redistributed in this repository. Only the fitted artifacts are.

## 3. Features

Nine features, in the order used by both artifacts (`config.features`, `grid_predictor.features`):

`Temp_C`, `Humidity_pct`, `Wind_m_s`, `Vapor_Press_hPa`, `Stagnation_Idx`, `Loo_Reversal`, `Cloud_pct`, `Temp_Lag1`, `Temp_Roll3`

Three are raw measurements, four are derived, two are temperature lags:

| Feature | Definition |
|---|---|
| `Vapor_Press_hPa` | `(RH/100) · 6.105 · exp(17.27·T / (237.7 + T))` (Magnus–Tetens / Clausius–Clapeyron form) |
| `Steadman_AT` | `T + 0.33·e − 0.70·v − 4.00` (computed for display; not one of the nine model inputs) |
| `Stagnation_Idx` | `gate(T) · T·RH / (max(v, 0.5) + 0.1)` with `gate(T) = clamp((T−28)/(34−28), 0, 1)` |
| `Loo_Reversal` | `v · max(0, T − 35)` |

Note `Pressure_hPa` appears in neither artifact; it is deliberately excluded.

## 4. Models and hyperparameters

A two-model ensemble, averaged 0.5 / 0.5:

| Setting | Value |
|---|---|
| Regressor | XGBoost (`reg:squarederror`) — produces the continuous score and the TreeSHAP values |
| Classifier | XGBoost + LightGBM average — produces the alert probability |
| Trees per model | 250 |
| Max depth | 5 |
| Learning rate | 0.05 |
| Monotone constraints | `dRisk/dT ≥ 0` on the temperature-driven features |
| Class imbalance | `scale_pos_weight = 5` (5× false-negative penalty) |
| Validation | `TimeSeriesSplit`, 5 folds, zero temporal leakage |

Additional guardrails verified in the artifact: the monotonic temperature sweep passes on all 12 humidity/wind combinations (`monotonic_sweep.all_pass = true`), and a leakage ablation shows temperature alone already reaches AUC 0.9879 while the full feature set reaches 1.0 — consistent with a label that is itself a function of the inputs.

## 5. Evaluation

Per-fold metrics, exactly as stored in `kaggle_artifact.json → per_fold_metrics`:

| Fold | Train until | Test window | Balanced acc. | ROC-AUC | PR-AUC | F1 | Recall | RMSE | TP / TN / FP / FN |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 2010-11-01 | 2010-11-01 → 2012-09-01 | 0.9934 | 0.9997 | 0.9956 | 0.9475 | 0.9948 | 0.4880 | 379 / 4936 / 40 / 2 |
| 2 | 2012-09-01 | 2012-09-01 → 2014-07-03 | 0.9957 | 0.9997 | 0.9971 | 0.9660 | 0.9978 | 0.5133 | 455 / 4870 / 31 / 1 |
| 3 | 2014-07-03 | 2014-07-03 → 2016-05-02 | 0.9972 | 0.9999 | 0.9982 | 0.9581 | 1.0000 | 0.6096 | 320 / 5009 / 28 / 0 |
| 4 | 2016-05-02 | 2016-05-02 → 2018-03-03 | 0.9939 | 0.9999 | 0.9989 | 0.9685 | 0.9943 | 0.3717 | 523 / 4800 / 31 / 3 |
| 5 | 2018-03-03 | 2018-03-03 → 2020-01-01 | 0.9977 | 1.0000 | 0.9999 | 0.9867 | 1.0000 | 0.9075 | 781 / 4555 / 21 / 0 |

Fold-5 regression error: RMSE 0.9075, MAE 0.3487, Brier 0.0038. Fold-5 inference latency 0.0272 ms — **per row, batch-averaged**.

Independent IMD-style proxy check (heatwave criteria applied to the 14:00 temperature in the same dataset — a proxy, **not** official IMD data):

| Fold | IMD-proxy positives | AUC (probability) | AUC (score) | Recall at alert threshold |
|---|---|---|---|---|
| 1 | 47 | 0.9882 | 0.9916 | 1.0000 |
| 2 | 70 | 0.9826 | 0.9884 | 1.0000 |
| 3 | 38 | 0.9876 | 0.9901 | 1.0000 |
| 4 | 54 | 0.9675 | 0.9734 | 0.9259 |
| 5 | 188 | 0.9728 | 0.9788 | 0.9840 |

### Exported lookup grid

The browser cannot run the trees, so the trained models are exported to a grid and trilinearly interpolated:

| Item | Value |
|---|---|
| Axes | temperature 20–50 °C step 1 (31) · humidity 5–100 % step 5 (20) · wind 0–10 m/s step 0.5 (21) |
| Grid points | 13,020 |
| Baseline `E[f(X)]` | 43.77 |
| Server-side score thresholds | 42.9 / 50.52 / 59.43 / 68.11 |
| Apparent-temperature thresholds | 26.7 / 32.2 / 39.4 / 51.7 °C (secondary, labelled approximate) |
| Interpolation error vs. the trees | mean 0.775, p95 1.932, max 3.581 score points |

Interpolated SHAP values are approximations: the waterfall's additivity residual is displayed in the UI rather than hidden.

## 6. Limitations

- **Circular label.** The training label is the project's own thermal-stress formula. High metrics show the model reproduced that formula across time splits; they are not evidence of predictive skill against real health outcomes.
- **Proxy external check.** The IMD-style check uses 14:00 temperature thresholds from the same dataset. It is not a station-observed or bulletin-verified validation.
- **Tier naming.** Tiers are percentiles of the training score distribution, labelled with US heat-index-style names. They are not IMD categories and not IPCC risk levels.
- **Lookup assumptions.** `Temp_Lag1` and `Temp_Roll3` are set equal to `Temp_C` (steady conditions), `Cloud_pct` is fixed at 10, `Pressure_hPa` at 1007 — the latter is not a model input at all.
- **Not monotone in wind or humidity.** Only the temperature axis carries a monotone constraint; the model may show non-physical direction changes on other axes.
- **No time dimension in the UI.** No radiation, health, or series data was exported, so the temporal panel is a disabled placeholder.
- **Out-of-range inputs** are clamped to the grid edges, where interpolation error is highest.

## 7. Ethical notes

- **Decision-support only.** Every directive in the policy panel is framework guidance attached to a tier — not a legal order, and not a substitute for official IMD warnings or municipal heat-action plans.
- **Do not present this as an official warning system.** The tiers are named like familiar heat-index categories, which makes them easy to over-trust; the limitation above should travel with any screenshot or slide.
- **Aggregate conditions, not people.** The model scores a weather state. It has no information about individuals, housing, age, occupation or access to cooling, and must not be used to rank or target people.
- **Show the uncertainty.** The dashboard surfaces the interpolation residual, the interval-style approximation error and the proxy nature of the external check. Keep those on screen when demonstrating.
- **Data licensing.** The underlying Kaggle dataset is external and not redistributed here; respect its licence when re-running the notebook.
