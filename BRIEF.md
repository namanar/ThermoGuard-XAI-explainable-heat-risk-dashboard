# BRIEF.md - ThermoGuard-XAI frontend update

Workspace: `D:\weather frontend` (Vite + React + TypeScript + Tailwind). Use PowerShell-compatible commands.

## HOW TO USE THIS FILE (token economy)
- Read this file plus AGENTS.md, DESIGN.md, ARCHITECTURE.md once per session. Do not re-read unrelated files.
- Run ONLY the step the user names ("Execute ONLY Step N"). Never start the next step on your own.
- If something already exists, VERIFY and extend it. Do not rebuild it. Skip anything marked done in the checklist at the bottom.
- Short answers. No long explanations. After each step: `npx tsc --noEmit`, then `git add -A` and `git commit -m "step N: <agent>"`, tick the checklist below, and stop.
- Load usual setup first: Karpathy guidelines, ponytail, opencode-mem, Context7, skills frontend-design and frontend-anchors. Follow the conventions the agents have used so far.

## 0. DATA (two real model exports; static imports, no network)
Put both in `src/data/` if not already there.
- `kaggle_artifact.json`: config, metrics, benchmark_event, city_events (8 cities x 2 events: "peak_day", "monsoon_humid_day"), global_mean_abs_shap, raw_vs_physics_shap_total, additivity_max_abs_error, monotonic_sweep{all_pass, worst_step, combos[12]}, per_fold_metrics[5], leakage_ablation, tier_thresholds_score_relative[4], tier_thresholds_AT_absolute_C[4].
- `grid_predictor.json`: axes Temp_C [20..50 step 1], Humidity_pct [5..100 step 5], Wind_m_s [0..10 step 0.5]; flat arrays `score[]`, `prob[]`, `shap{feature: []}`; index = (iT*nRH + iRH)*nW + iW; `features[]`, `baseline`, `tier_names[5]`, `policy{tier: text}`, `tier_thresholds_score_relative[4]`, `tier_thresholds_AT_absolute_C[4]`, `assumptions`, `interpolation_error{mean,p95,max}`.
- Features come from `config.features` (9 features, NO Pressure_hPa). Never hardcode a feature list.
- Event shape: `kind, city, date, inputs{}, steadman_AT, imd_proxy_heatwave, shap_baseline, shap_prediction, model_prediction, shap_contributions{}, top3_positive[], risk_tier_relative, risk_tier_absolute_AT, policy_directive`.
- benchmark_event shape: `city, date, raw_inputs{6}, shap_baseline, shap_prediction, shap_contributions, risk_tier, policy_directive` (default view = Kanpur 2019-06-15).

## 1. CORRECTIONS TO THE OLD BRIEF (must follow, do not fake data)
a) Ensemble = 2 models, XGBoost + LightGBM at 0.5/0.5. NOT 20 members. Header pill: "XGBoost + LightGBM 0.5/0.5". Remove "20-Member Ensemble".
b) The numbers 55.04 -> 81.976 were mock values. Delete them. Every number on screen comes from the JSON files.
c) Stagnation formula used by the trained model (not T*RH/(v+0.1)):
   `gate = clamp((T - 28) / (34 - 28), 0, 1)`; `Stagnation_Idx = gate * (T*RH) / (max(v, 0.5) + 0.1)`. Read gate and floor from `config.stagnation_gate_C` and `config.wind_floor_m_s`.
   Other formulas: `Vapor_Press = RH/100 * 6.105 * exp(17.27*T/(237.7+T))`; `Steadman_AT = T + 0.33*e - 0.7*v - 4`; `Loo_Reversal = v * max(0, T - 35)`.
   These are for DISPLAYING derived values only. Predictions come from interpolating `grid_predictor.json`, not from re-implementing trees.
d) The exports have NO uncertainty ensemble, NO 20-seed fan, NO 14-day time series. Never generate random or synthetic numbers shown as model output. For "Uncertainty" show only real values: `interpolation_error` (label "Lookup approximation error") and the spread across `per_fold_metrics`. For the "14-day Temporal Anomaly Horizon" and "Aleatoric/Epistemic" panels: render a clearly labelled disabled card "Needs time-series export (not in this model run)", or remove the panel.
e) Tiers are "heat-risk tiers" (Normal, Caution, Extreme Caution, Danger, Extreme Danger) from percentiles of the model's thermal-stress score. They are NOT WBGT and NOT official IPCC/IMD tiers. Use "IMD-style proxy" for the independent check. Tier -> action text comes from `grid_predictor.json` policy{}. Any extra text is labelled "framework guidance", not model output.
f) Latency is "per row, batch-averaged".
g) Metrics shown must match the JSON (e.g. balanced accuracy 0.9977, ROC-AUC 1.0, TP 781 / TN 4555 / FP 21 / FN 0).

## 2. COLOR THEME (from colors.jpeg: Merino #F5EEDD, Rock Blue #84B3CE, Venice Blue #16587B)
Keep the dark industrial layout rules from DESIGN.md (1px hairline borders, Inter/Geist UI font, JetBrains Mono with tabular-nums for all numbers). Replace its colors with these tokens (contrast already checked):

| Token | Hex | Use |
|---|---|---|
| --canvas | #0B1C26 | page background |
| --surface | #102B3A | panels / cards |
| --surface-2 | #14394D | elevated / hover |
| --border | #24506A | 1px hairline |
| --text | #F5EEDD | Merino, main text (15.0:1 on canvas) |
| --text-muted | #A9BDC8 | secondary text (8.9:1) |
| --accent | #84B3CE | Rock Blue: links, focus rings, highlights (7.7:1) |
| --accent-deep | #16587B | Venice Blue: primary button fill, selected state (Merino text 6.7:1) |

Tier colors (palette extended with 4 harmonized warm hues, because the image has none):

| Tier | Hex |
|---|---|
| Normal | #84B3CE |
| Caution | #E6C873 |
| Extreme Caution | #EE9B47 |
| Danger | #EE7050 |
| Extreme Danger | #F2566A |

Rules:
- Tier badges: filled with the tier color and `--canvas` text (all at least 5.2:1). Do not use bare tier-colored text for Extreme Danger on `--surface` (4.4:1, just under AA).
- Tier is always shown as text plus an icon or shape, never color alone.
- Charts: positive SHAP = #EE7050, negative SHAP = #84B3CE, baseline/reference lines = `--text-muted` dashed. Heatmap ramp = Rock Blue -> Caution -> Extreme Caution -> Danger -> Extreme Danger, bands aligned to the model's tier thresholds.
- Primary button: `--accent-deep` fill + `--text`. Secondary: `--accent` outline.
- Define tokens as CSS variables and Tailwind theme tokens. Replace every hardcoded hex (no leftover #090A0F, #11131A, #222634). Update DESIGN.md and AGENTS.md with this table. Bundle fonts locally (app must work offline).

## 3. AGENT STEPS

### Step 1 - @ml-chief (scope: src/engine/, src/data/; no UI code)
- Types for both JSON files + loader/validator (plain TS, no new deps) returning typed data or a readable error list. Validate: required keys; 8 cities x 2 events; `baseline + sum(shap_contributions)` within 0.01 of `shap_prediction` for every event and benchmark_event; grid array lengths = nT*nRH*nW; every shap array the same length.
- `thermalPhysics.ts`: formulas from 1c, no NaN/Infinity at v=0, T=50, RH=100 or out-of-range inputs.
- `gridPredictor.ts`: trilinear interpolation of score, prob and each shap array at (T, RH, v). Clamp inputs to the axes and return a `clamped` flag. Return tier (below cut0 = Normal ... at or above cut3 = Extreme Danger), policy text, AT-based tier (label "approx."), derived physics values.
- Monotonic checker: for given RH and wind, sweep T over the grid, report the min step of the interpolated score (must be >= -1e-6).
- Counterfactual helper: base vs adjusted scenario (changes to T, RH, wind) -> both predictions, delta score, tier change, policy change.
- Heatmap helper: for a chosen RH, the score matrix over Temp_C x Wind_m_s from the grid.
- Replace old mock fixture usage with the real files. Delete dead mock data only after nothing imports it.
- Tests only if a runner already exists; otherwise one plain node/tsx check script.

### Step 2 - @ux-director (scope: src/App.tsx, src/components/layout/, src/components/ui/)
- Apply the color tokens to shell, header, panels, buttons, modals.
- Header guardrail pills (data-driven): "TimeSeriesSplit x{config.n_splits}", "5x False-Negative Penalty", "Monotonic dRisk/dT >= 0: PASS/FAIL (n combos)" from `monotonic_sweep.all_pass`, "XGBoost + LightGBM 0.5/0.5".
- Scenario selector: city (8) + event (2) from `city_events`; default = benchmark_event.
- Live Predictor panel: sliders + numeric fields for Temperature (20-50), Humidity (5-100), Wind (0-10) using gridPredictor. Show risk score, alert probability, relative tier + policy directive, secondary AT tier, derived physics values, "clamped" notice, and the note "lookup-based prediction from the trained model; assumes yesterday and 3-day mean temperature equal today's". Use NumberFlow for animated numbers with no layout shift.
- Drag-and-drop artifact loader modal: accepts kaggle_artifact.json and grid_predictor.json, validates with the loader, shows human-readable errors, swaps data without page reload. Keep any existing CSV path; do not invent CSV behavior.
- Keep the existing bento grid, responsive layout and all working features.

### Step 3 - @xai-viz (scope: src/components/viz/)
- SHAP Force Waterfall: baseline + contributions = prediction, for the selected scenario (city event, or live interpolated shap). Sort by absolute value. Additivity indicator: "OK" within 0.01 for events; for live interpolated SHAP show the small residual and the note "interpolated SHAP is approximate".
- 2D Coupling Contour Heatmap: Temperature vs Wind at a selectable RH from grid scores. Dashed reference lines at v = 1.0 m/s ("stagnation trap") and T = 35 C ("skin temperature limit"). Bands aligned with tier thresholds.
- Risk-vs-temperature curve at the current humidity and wind.
- Model credibility panel: metrics (balanced accuracy, ROC-AUC, PR-AUC, F1, recall, confusion matrix), per-fold table incl. `imd_auc_of_prob` and `imd_recall_at_alert`, `global_mean_abs_shap` bar chart, `leakage_ablation` shown as-is, and the visible note: "The training label is our own thermal-stress formula; the independent IMD-style proxy check (AUC 0.97-0.99) is shown for validation; the model enforces a monotonic temperature constraint."
- Counterfactual / Intervention Simulator ("what-if on inputs"): base vs adjusted scenario sliders, showing delta score, tier change, policy change.
- Policy Situation Room: tier -> policy directive from the data, 5-tier ladder with the current tier highlighted.
- Temporal and uncertainty panels: follow 1d (real data only, else a labelled disabled placeholder).

### Step 4 - @qa-sentinel (scope: project-wide)
- Run `npx tsc --noEmit` and `npm run build`. Preview the production build once.
- Data contract checks from Step 1 against the real files.
- Verify in the UI:
  - Default Kanpur 2019-06-15: Temp_C 46, prediction about 89.3, tier Extreme Danger, Temp_C top contributor (about +32), Loo_Reversal second (about +12).
  - Bombay 2018-06-03 monsoon day: prediction about 54.2, Vapor_Press_hPa top (about +5.5), Stagnation_Idx about +4.0, tier Extreme Caution.
  - Bengaluru 2019-09-23: prediction about 44.0, tier Caution.
  - Metrics: balanced accuracy 0.9977, ROC-AUC 1.0, TP 781, TN 4555, FP 21, FN 0.
  - Monotonic badge PASS with 12 combos. Global SHAP: Temp_C largest (about 5.70). Pressure_hPa appears nowhere.
  - Live predictor: (46 C, 12%, 7 m/s) -> about 85-90, Extreme Danger; (32 C, 71%, 3.5 m/s) -> about 54, Extreme Caution; (28 C, 66%, 1 m/s) -> about 44, Caution. Interpolation at a grid point equals the stored value exactly.
- Boundary cases: v=0, T=50, RH=100, T=20, RH=5, inputs outside the grid (clamped, no crash), empty or malformed JSON (readable error, no white screen).
- No "undefined", "NaN", "null", "[object Object]" in any view (all 16 city/event views + live predictor). The strings "IPCC tiers", "WBGT tiers", "official IMD", "20-Member" appear nowhere.
- Switch city/event 20 times: no stale values. Check responsive container heights at phone width. Confirm the app works fully offline (no network requests for data, no CDN fonts or scripts).
- WCAG AA contrast check on the final tokens.
- Report as a table: check, pass/fail, details. List each bug with file and line, what was fixed, what is left for the user.

## 4. RULES FOR EVERYONE
- Minimal, surgical changes. No unrelated refactors. No new dependencies unless truly required (ask first).
- Never modify `kaggle_artifact.json`, `grid_predictor.json` or any Python file.
- No random or synthetic numbers shown as model output, anywhere.
- End of each step: 3-line summary (files changed, anything uncertain, how to preview), tick the checklist, save a short note to opencode-mem.

## 5. PROGRESS CHECKLIST (agents tick items here)
- [x] Step 1 @ml-chief
- [ ] Step 2 @ux-director (part A done; part B pending)
- [ ] Step 3 @xai-viz
- [ ] Step 4 @qa-sentinel
