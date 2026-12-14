# AGENTS.md — Physics-Informed Heatwave XAI & Policy Situation Room

## 1. Aesthetic & Design System Rules (Read @DESIGN.md first)
- Visual Anchor: Industrial Scientific Telemetry (Linear dark mode meets NOAA/ECMWF Situation Room).
- Surface Hierarchy: Void-black canvas (#090A0F), elevated slate panels (#11131A), crisp 1px hairline borders (#222634). No generic purple/blue AI gradients.
- Typography: Inter or Geist for UI; JetBrains Mono with tabular-nums for all equations, telemetry, and SHAP values.
- 5-Tier WBGT Risk Palette: Tier 1 Safe (#10B981), Tier 2 Caution (#F59E0B), Tier 3 Extreme Caution (#F97316), Tier 4 Danger (#EF4444), Tier 5 Extreme Deadly Stagnation/Loo (#F43F5E).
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
