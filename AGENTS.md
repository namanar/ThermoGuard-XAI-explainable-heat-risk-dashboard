# AGENTS.md — Physics-Informed Heatwave XAI & Policy Situation Room

## 1. Aesthetic & Design System Rules (Read @DESIGN.md first)
- Visual Anchor: Industrial Scientific Telemetry (Linear dark mode meets NOAA/ECMWF Situation Room).
- Surface Hierarchy: Dark navy canvas (#0B1C26), elevated panels (#102B3A), crisp 1px hairline borders (#24506A). No generic purple/blue AI gradients.
- Color tokens (from colors.jpeg: Merino #F5EEDD, Rock Blue #84B3CE, Venice Blue #16587B):
  - --canvas #0B1C26, --surface #102B3A, --surface-2 #14394D, --border #24506A
  - --text #F5EEDD, --text-muted #A9BDC8, --accent #84B3CE, --accent-deep #16587B
  - Tier colors: Normal #84B3CE, Caution #E6C873, Extreme Caution #EE9B47, Danger #EE7050, Extreme Danger #F2566A
- Typography: Inter or Geist for UI; JetBrains Mono with tabular-nums for all equations, telemetry, and SHAP values.
- Stack: Vite + React + TypeScript + Tailwind CSS + Lucide Icons + Recharts + @number-flow/react.

## 2. Core Interactive Modules to Build
1. Live Physics-Informed Counterfactual Simulator:
   - Sliders for Ambient Temp T (25°C to 50°C, highlight 35°C skin temp limit), Relative Humidity RH (10% to 100%), Wind Speed v (0.0 to 10.0 m/s, highlight < 1.0 m/s Stagnation Trap).
   - Live auto-computed badges:
     * Stagnation Index = (T * RH) / (v + 0.1)
     * Loo Wind Reversal = v * max(0, T - 35)
     * Steadman Apparent Temperature (AT) & Vapor Pressure (hPa)
2. Constrained GBDT Ensemble Output & Guardrail Pills:
   - Continuous WBGT Score + 5-Tier Risk Classification badge.
   - Status pills: TimeSeriesSplit (Zero Temporal Leakage), 5x False-Negative Penalty (scale_pos_weight=5), Monotonic Constraint (dRisk/dT >= 0), 0.5 XGBoost + 0.5 LightGBM Ensemble.
3. Explainable AI (XAI) Visuals:
   - Interactive TreeSHAP Waterfall Chart showing baseline E[f(X)] = 55.04 to final f(x) = 81.976 (e.g., Vapor_Press_hPa +14.13, Stagnation_Idx +12.61, Wind_m_s +1.32, Humidity_pct +1.2, Temp_C -1.2, Loo_Reversal -1.12).
   - 2D Non-Linear Coupling Contour Heatmap (Ambient Temp T 26-45°C vs Wind Speed v 0-8 m/s at 65% RH) with dashed lines at v = 1.0 m/s (Stagnation Trap) and T = 35°C (Skin Temp Limit: High Wind = Convective Heating).
4. Last-Mile MUN Policy Situation Room:
   - Actionable early warning directives and counterfactual intervention recommendations mapped to the 5-Tier Risk Class.
