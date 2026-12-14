# ======================================================================
# ThermoGuard-XAI  v2  -  ONE self-contained script (paste into ONE Kaggle cell, Run All)
# Changes vs v1:
#   1. Stagnation_Idx is temperature-gated + wind floor (calm cool days no longer score as "danger")
#   2. Pressure_hPa is OFF by default (USE_PRESSURE flag) - it acted as a season proxy
#   3. 90th-percentile label threshold is computed from TRAINING rows of each fold only
#   4. Bombay (and every city) gets a real Jun-Sep monsoon humid example, never the same day twice
#   5. Independent IMD-style heatwave check (not built from the model's own formula)
#   6. Monotonic temperature sweep (proves risk never decreases as T rises) + plot
#   7. Absolute tier (from apparent temperature) next to the relative percentile tier
#   8. bfill leak removed from Temp_Lag1
# ======================================================================
import os, glob, time, json, warnings
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import shap
from xgboost import XGBClassifier, XGBRegressor
from lightgbm import LGBMClassifier, LGBMRegressor
from sklearn.model_selection import TimeSeriesSplit
from sklearn.metrics import (
    balanced_accuracy_score, roc_auc_score, confusion_matrix,
    mean_squared_error, mean_absolute_error,
    average_precision_score, brier_score_loss, f1_score, recall_score,
)
warnings.filterwarnings("ignore")

# ---------------------------- CONFIG ---------------------------------
DATA_DIR = os.environ.get("DATA_DIR", "/kaggle/input/historical-weather-data-for-indian-cities")
OUT_DIR = os.environ.get("OUT_DIR", "/kaggle/working")
USE_PRESSURE = False            # True = old behaviour (Pressure_hPa as a feature)
STAG_GATE_LOW, STAG_GATE_HIGH = 28.0, 34.0   # stagnation counts 0% at 28C, 100% at 34C and above
WIND_FLOOR = 0.5                # m/s; stops Stagnation_Idx exploding when wind ~ 0
N_SPLITS = 5
COASTAL = {"Bombay"}            # IMD uses a lower absolute threshold (37C) for coastal stations
os.makedirs(OUT_DIR, exist_ok=True)

# ==========================================
# 1. LOAD & CLEAN
# ==========================================
csv_files = glob.glob(os.path.join(DATA_DIR, "*.csv"))
if not csv_files:
    csv_files = glob.glob("/kaggle/input/**/*.csv", recursive=True)
print(f"Found {len(csv_files)} city files:", [os.path.basename(f) for f in csv_files])

frames = []
for f in csv_files:
    d_city = pd.read_csv(f)
    d_city["city"] = os.path.basename(f).replace(".csv", "").capitalize()
    frames.append(d_city)

raw_df = pd.concat(frames, ignore_index=True)
raw_df["date_time"] = pd.to_datetime(raw_df["date_time"])
raw_df = raw_df.sort_values(["date_time", "city"]).reset_index(drop=True)

df = raw_df[raw_df["date_time"].dt.hour == 14].copy()      # 14:00 = peak daytime heat stress
if len(df) < 1000:
    df = raw_df.copy()

df["Temp_C"] = pd.to_numeric(df["tempC"], errors="coerce")
df["Humidity_pct"] = pd.to_numeric(df["humidity"], errors="coerce")
df["Wind_m_s"] = pd.to_numeric(df["windspeedKmph"], errors="coerce") / 3.6
df["Pressure_hPa"] = pd.to_numeric(df["pressure"], errors="coerce")
df["Cloud_pct"] = pd.to_numeric(df["cloudcover"], errors="coerce")
df = df.dropna(subset=["Temp_C", "Humidity_pct", "Wind_m_s"]).reset_index(drop=True)

# ==========================================
# 2. PHYSICS-INFORMED FEATURES (same functions reused by the monotonic sweep)
# ==========================================
def vapor_pressure(T, RH):                                   # Clausius-Clapeyron (hPa)
    return (RH / 100.0) * 6.105 * np.exp((17.27 * T) / (237.7 + T))

def steadman_at(T, e, v):                                    # Steadman apparent temperature (C)
    return T + 0.33 * e - 0.70 * v - 4.00

def stagnation_idx(T, RH, v):                                # gated + wind-floored stagnation
    gate = np.clip((T - STAG_GATE_LOW) / (STAG_GATE_HIGH - STAG_GATE_LOW), 0.0, 1.0)
    return gate * (T * RH) / (np.maximum(v, WIND_FLOOR) + 0.1)

def loo_reversal(T, v):                                      # convective heat gain when T > 35C
    return v * np.maximum(0.0, T - 35.0)

df["Vapor_Press_hPa"] = vapor_pressure(df["Temp_C"], df["Humidity_pct"])
df["Steadman_AT"] = steadman_at(df["Temp_C"], df["Vapor_Press_hPa"], df["Wind_m_s"])
df["Stagnation_Idx"] = stagnation_idx(df["Temp_C"], df["Humidity_pct"], df["Wind_m_s"])
df["Loo_Reversal"] = loo_reversal(df["Temp_C"], df["Wind_m_s"])

df["Temp_Lag1"] = df.groupby("city")["Temp_C"].shift(1)
df["Temp_Lag1"] = df["Temp_Lag1"].fillna(df["Temp_C"])       # no cross-city bfill leak
df["Temp_Roll3"] = df.groupby("city")["Temp_C"].transform(lambda s: s.rolling(3, min_periods=1).mean())

# continuous target (kept from v1). Binary label is built per fold from TRAIN rows only (see fit_fold)
df["Thermal_Stress_Score"] = (
    1.45 * df["Steadman_AT"] + 0.0035 * df["Stagnation_Idx"] + 0.4 * df["Loo_Reversal"]
)

FEATURES = ["Temp_C", "Humidity_pct", "Wind_m_s", "Vapor_Press_hPa", "Stagnation_Idx",
            "Loo_Reversal", "Pressure_hPa", "Cloud_pct", "Temp_Lag1", "Temp_Roll3"]
if not USE_PRESSURE:
    FEATURES.remove("Pressure_hPa")

# monotone +1 on EVERY temperature-driven feature (humidity / wind / cloud left free)
MONO = {"Temp_C": 1, "Vapor_Press_hPa": 1, "Stagnation_Idx": 1, "Loo_Reversal": 1,
        "Temp_Lag1": 1, "Temp_Roll3": 1}
mono_tuple = tuple(MONO.get(f, 0) for f in FEATURES)

df = df.sort_values("date_time", kind="stable").reset_index(drop=True)
df["month"] = df["date_time"].dt.month
X = df[FEATURES]
y_reg = df["Thermal_Stress_Score"]
print("Data ready:", df.shape, "| cities:", sorted(df["city"].unique()))
print("Features:", FEATURES)

# ==========================================
# 3. INDEPENDENT IMD-STYLE HEATWAVE LABEL (not built from the model's formula)
#    Proxy: T >= 40C (37C coastal) AND >= 4.5C above that city+month normal (from TRAIN rows),
#    or T >= 45C outright. Uses 14:00 temperature as a stand-in for daily maximum.
# ==========================================
def imd_proxy_labels(train_idx, test_idx):
    tr = df.iloc[train_idx]
    normal = tr.groupby(["city", "month"])["Temp_C"].mean().rename("T_normal")
    te = df.iloc[test_idx][["city", "month", "Temp_C"]].join(normal, on=["city", "month"])
    thr = te["city"].map(lambda c: 37.0 if c in COASTAL else 40.0)
    dep = te["Temp_C"] - te["T_normal"]
    lab = ((te["Temp_C"] >= thr) & (dep >= 4.5)) | (te["Temp_C"] >= 45.0)
    return lab.astype(int).values

# ==========================================
# 4. TRAIN + EVALUATE EVERY TIME-SERIES FOLD
# ==========================================
tscv = TimeSeriesSplit(n_splits=N_SPLITS)

def safe_auc(y, p):
    try:
        return round(float(roc_auc_score(y, p)), 4)
    except ValueError:
        return None

def fit_fold(train_idx, test_idx):
    X_tr, X_te = X.iloc[train_idx], X.iloc[test_idx]
    yr_tr, yr_te = y_reg.iloc[train_idx], y_reg.iloc[test_idx]
    thr = float(yr_tr.quantile(0.90))                        # threshold from TRAIN rows only
    yc_tr, yc_te = (yr_tr >= thr).astype(int), (yr_te >= thr).astype(int)

    t0 = time.time()
    xc = XGBClassifier(n_estimators=250, max_depth=5, learning_rate=0.05, scale_pos_weight=5,
                       monotone_constraints=mono_tuple, random_state=42, n_jobs=-1)
    lc = LGBMClassifier(n_estimators=250, max_depth=5, learning_rate=0.05, scale_pos_weight=5,
                        monotone_constraints=list(mono_tuple), random_state=42, n_jobs=-1, verbose=-1)
    xr = XGBRegressor(n_estimators=250, max_depth=5, learning_rate=0.05,
                      monotone_constraints=mono_tuple, random_state=42, n_jobs=-1)
    lr = LGBMRegressor(n_estimators=250, max_depth=5, learning_rate=0.05,
                       monotone_constraints=list(mono_tuple), random_state=42, n_jobs=-1, verbose=-1)
    for mdl, yy in ((xc, yc_tr), (lc, yc_tr), (xr, yr_tr), (lr, yr_tr)):
        mdl.fit(X_tr, yy)
    train_ms = round((time.time() - t0) * 1000, 2)

    t1 = time.time()
    prob = 0.5 * xc.predict_proba(X_te)[:, 1] + 0.5 * lc.predict_proba(X_te)[:, 1]
    reg = 0.5 * xr.predict(X_te) + 0.5 * lr.predict(X_te)
    lat_ms = round(((time.time() - t1) * 1000) / len(X_te), 4)
    pred = (prob >= 0.5).astype(int)

    tn, fp, fn, tp = confusion_matrix(yc_te, pred, labels=[0, 1]).ravel()

    imd = imd_proxy_labels(train_idx, test_idx)               # independent check
    n_imd = int(imd.sum())
    has_imd = 0 < n_imd < len(imd)
    m = {
        "label_threshold_score": round(thr, 3),
        "balanced_accuracy": round(float(balanced_accuracy_score(yc_te, pred)), 4),
        "roc_auc": safe_auc(yc_te, prob),
        "pr_auc": round(float(average_precision_score(yc_te, prob)), 4),
        "brier": round(float(brier_score_loss(yc_te, prob)), 4),
        "f1": round(float(f1_score(yc_te, pred)), 4),
        "recall": round(float(recall_score(yc_te, pred)), 4),
        "rmse": round(float(np.sqrt(mean_squared_error(yr_te, reg))), 4),
        "mae": round(float(mean_absolute_error(yr_te, reg)), 4),
        "tp": int(tp), "tn": int(tn), "fp": int(fp), "fn": int(fn),
        "training_time_ms": train_ms, "inference_latency_ms": lat_ms,
        "n_test": int(len(test_idx)), "positive_rate_test": round(float(yc_te.mean()), 4),
        "imd_proxy_positives": n_imd,
        "imd_auc_of_prob": safe_auc(imd, prob) if has_imd else None,
        "imd_auc_of_score": safe_auc(imd, reg) if has_imd else None,
        "imd_recall_at_alert": round(float(((pred == 1) & (imd == 1)).sum() / n_imd), 4) if n_imd else None,
    }
    return m, dict(xc=xc, lc=lc, xr=xr, lr=lr, thr=thr, yc_tr=yc_tr, yc_te=yc_te)

fold_metrics = []
for k, (tr_idx, te_idx) in enumerate(tscv.split(X), start=1):
    m, models = fit_fold(tr_idx, te_idx)
    m["fold"] = k
    m["train_until"] = str(df["date_time"].iloc[tr_idx[-1]].date())
    m["test_from"] = str(df["date_time"].iloc[te_idx[0]].date())
    m["test_to"] = str(df["date_time"].iloc[te_idx[-1]].date())
    fold_metrics.append(m)
    train_idx, test_idx = tr_idx, te_idx                      # last fold stays in these variables

xgb_reg, xgb_cls, lgb_reg, lgb_cls = models["xr"], models["xc"], models["lr"], models["lc"]
M = fold_metrics[-1]
print(pd.DataFrame(fold_metrics)[["fold", "test_from", "test_to", "roc_auc", "pr_auc", "brier", "f1",
                                  "recall", "fn", "fp", "positive_rate_test"]].to_string(index=False))
print("\nINDEPENDENT IMD-STYLE CHECK (model never saw this label):")
print(pd.DataFrame(fold_metrics)[["fold", "imd_proxy_positives", "imd_auc_of_prob",
                                  "imd_auc_of_score", "imd_recall_at_alert"]].to_string(index=False))

# ---------- leakage ablation (same train-only labels as the last fold) ----------
def auc_with(cols):
    mdl = XGBClassifier(n_estimators=250, max_depth=5, learning_rate=0.05, random_state=42, n_jobs=-1)
    mdl.fit(X.iloc[train_idx][cols], models["yc_tr"])
    return safe_auc(models["yc_te"], mdl.predict_proba(X.iloc[test_idx][cols])[:, 1])

ablation = {"Temp_C_only_auc": auc_with(["Temp_C"]),
            "raw_T_RH_wind_only_auc": auc_with(["Temp_C", "Humidity_pct", "Wind_m_s"]),
            "full_features_auc": M["roc_auc"]}
print("\nABLATION:", ablation)

# ==========================================
# 5. MONOTONIC TEMPERATURE SWEEP  (risk must never decrease as T rises)
# ==========================================
P_MED = float(df["Pressure_hPa"].median())
C_MED = float(df["Cloud_pct"].median())

def sweep_rows(Ts, RH, v):
    T = np.asarray(Ts, dtype=float)
    r = pd.DataFrame({"Temp_C": T, "Humidity_pct": float(RH), "Wind_m_s": float(v),
                      "Pressure_hPa": P_MED, "Cloud_pct": C_MED,
                      "Temp_Lag1": T, "Temp_Roll3": T})        # steady conditions: lag/roll follow T
    r["Vapor_Press_hPa"] = vapor_pressure(r["Temp_C"], r["Humidity_pct"])
    r["Stagnation_Idx"] = stagnation_idx(r["Temp_C"], r["Humidity_pct"], r["Wind_m_s"])
    r["Loo_Reversal"] = loo_reversal(r["Temp_C"], r["Wind_m_s"])
    return r[FEATURES].astype(float)

sweep_T = np.arange(25.0, 50.5, 0.5)
sweep_results, worst_drop = [], 0.0
plt.figure(figsize=(9, 5))
for RH in (20, 40, 60, 80):
    for v in (0.5, 2.0, 5.0):
        rows = sweep_rows(sweep_T, RH, v)
        score = 0.5 * xgb_reg.predict(rows) + 0.5 * lgb_reg.predict(rows)
        prob = 0.5 * xgb_cls.predict_proba(rows)[:, 1] + 0.5 * lgb_cls.predict_proba(rows)[:, 1]
        d_score, d_prob = float(np.min(np.diff(score))), float(np.min(np.diff(prob)))
        worst_drop = min(worst_drop, d_score, d_prob)
        sweep_results.append({"RH": RH, "wind_m_s": v,
                              "score_monotonic": bool(d_score >= -1e-6), "worst_score_step": round(d_score, 6),
                              "prob_monotonic": bool(d_prob >= -1e-6), "worst_prob_step": round(d_prob, 6)})
        plt.plot(sweep_T, score, lw=1, label=f"RH{RH} v{v}")
plt.xlabel("Ambient temperature (C)"); plt.ylabel("Predicted thermal stress score")
plt.title("Monotonic sweep: risk vs temperature (all RH / wind combos)")
plt.legend(ncol=3, fontsize=7); plt.tight_layout()
plt.savefig(os.path.join(OUT_DIR, "monotonic_sweep.png"), dpi=200); plt.close()
all_monotone = all(r["score_monotonic"] and r["prob_monotonic"] for r in sweep_results)
print(f"\nMONOTONIC SWEEP: {'PASS' if all_monotone else 'FAIL'} "
      f"({len(sweep_results)} RH/wind combos, worst single-step change = {worst_drop:.6f})")

# ==========================================
# 6. TREESHAP FOR EVERY CITY + GLOBAL RANKING
# ==========================================
explainer = shap.TreeExplainer(xgb_reg)
test_df = df.iloc[test_idx].copy().reset_index(drop=True)
test_df["IMD_proxy"] = imd_proxy_labels(train_idx, test_idx)
X_test_f = test_df[FEATURES].astype(float)
sv = explainer(X_test_f)
base_val = float(np.atleast_1d(explainer.expected_value)[0])
add_err = float(np.max(np.abs(base_val + sv.values.sum(axis=1) - xgb_reg.predict(X_test_f))))

mean_abs = np.abs(sv.values).mean(axis=0)
global_shap = dict(sorted(((f, round(float(v), 3)) for f, v in zip(FEATURES, mean_abs)),
                          key=lambda kv: -kv[1]))
raw_sum = sum(global_shap.get(f, 0) for f in ["Temp_C", "Humidity_pct", "Wind_m_s"])
phys_sum = sum(global_shap.get(f, 0) for f in ["Vapor_Press_hPa", "Stagnation_Idx", "Loo_Reversal"])

# relative tiers: percentiles of the TRAIN-period score (honest: these are relative, not official)
q = y_reg.iloc[train_idx].quantile([0.50, 0.75, 0.90, 0.97]).values
TIER_NAMES = ["Normal", "Caution", "Extreme Caution", "Danger", "Extreme Danger"]
POLICY = {
    "Normal": "No action needed",
    "Caution": "Advise hydration; monitor vulnerable groups",
    "Extreme Caution": "Limit strenuous outdoor work; open cooling shelters",
    "Danger": "Restrict outdoor labour 11:00-16:00; activate heat action plan",
    "Extreme Danger": "Emergency response; stop outdoor work; protect at-risk people",
}
def tier_relative(score):
    return TIER_NAMES[int(np.searchsorted(q, score, side="right"))]

# absolute tier: NWS heat-index bands (C) applied to Steadman AT - an approximation, not an official IMD scale
AT_CUTS = [26.7, 32.2, 39.4, 51.7]
def tier_absolute_at(at):
    return TIER_NAMES[int(np.searchsorted(AT_CUTS, at, side="right"))]

def build_event(i, kind):
    row = test_df.iloc[i]
    contrib = {f: round(float(v), 3) for f, v in zip(FEATURES, sv.values[i])}
    pred = base_val + float(sv.values[i].sum())
    t_rel = tier_relative(pred)
    return {
        "kind": kind, "city": row["city"], "date": row["date_time"].strftime("%Y-%m-%d"),
        "inputs": {f: round(float(row[f]), 3) for f in FEATURES},
        "steadman_AT": round(float(row["Steadman_AT"]), 2),
        "imd_proxy_heatwave": bool(row["IMD_proxy"]),
        "shap_baseline": round(base_val, 3), "shap_prediction": round(pred, 3),
        "model_prediction": round(float(xgb_reg.predict(X_test_f.iloc[[i]])[0]), 3),
        "shap_contributions": contrib,
        "top3_positive": [k for k, v in sorted(contrib.items(), key=lambda kv: -kv[1])[:3] if v > 0],
        "risk_tier_relative": t_rel, "risk_tier_absolute_AT": tier_absolute_at(float(row["Steadman_AT"])),
        "policy_directive": POLICY[t_rel],
    }

city_events, picks = {}, []
for city in sorted(test_df["city"].unique()):
    cdf = test_df[test_df["city"] == city]
    pk = int(cdf["Thermal_Stress_Score"].idxmax())            # peak score day inside the test window
    peak_date = test_df.loc[pk, "date_time"]
    picks.append((city, pk, "peak_day"))
    hum = cdf[(cdf["Humidity_pct"] >= 65) & (cdf["month"].between(6, 9)) & (cdf["date_time"] != peak_date)]
    if hum.empty:
        hum = cdf[(cdf["Humidity_pct"] >= 65) & (cdf["date_time"] != peak_date)]
    if len(hum):
        picks.append((city, int(hum.sort_values(["Stagnation_Idx", "Temp_C"], ascending=False).index[0]),
                      "monsoon_humid_day"))
    city_events[city] = []

for city, i, kind in picks:
    ev = build_event(i, kind)
    city_events[city].append(ev)
    plt.figure(figsize=(10, 5))
    shap.plots.waterfall(sv[i], show=False)
    plt.title(f"TreeSHAP Attribution: {city} ({ev['date']}) [{kind}]", fontsize=12)
    plt.tight_layout()
    plt.savefig(os.path.join(OUT_DIR, f"waterfall_{city}_{kind}.png"), dpi=200)
    plt.close()

# ==========================================
# 7. EXPORT kaggle_artifact.json  (v1 keys kept so the React UI does not break)
# ==========================================
kanpur = city_events.get("Kanpur", [])
bench = kanpur[0] if kanpur else max((e for evs in city_events.values() for e in evs),
                                     key=lambda e: e["shap_prediction"])
artifact = {
    "dataset_name": "Historical Weather Data for Indian Cities (2009-2020)",
    "cities_loaded": sorted(df["city"].unique().tolist()),
    "config": {"use_pressure": USE_PRESSURE, "features": FEATURES, "stagnation_gate_C": [STAG_GATE_LOW, STAG_GATE_HIGH],
               "wind_floor_m_s": WIND_FLOOR, "label_threshold": "90th percentile of TRAIN-fold score",
               "n_splits": N_SPLITS},
    "metrics": {
        "balanced_accuracy": M["balanced_accuracy"], "roc_auc": M["roc_auc"], "rmse": M["rmse"], "mae": M["mae"],
        "training_time_ms": M["training_time_ms"], "inference_latency_ms": M["inference_latency_ms"],
        "confusion_matrix": {"tp": M["tp"], "tn": M["tn"], "fp": M["fp"], "fn": M["fn"]},
        "pr_auc": M["pr_auc"], "brier": M["brier"], "f1": M["f1"], "recall": M["recall"],
    },
    "benchmark_event": {
        "city": bench["city"], "date": bench["date"],
        "raw_inputs": {k: bench["inputs"][k] for k in
                       ["Temp_C", "Humidity_pct", "Wind_m_s", "Vapor_Press_hPa", "Stagnation_Idx", "Loo_Reversal"]},
        "shap_baseline": bench["shap_baseline"], "shap_prediction": bench["shap_prediction"],
        "shap_contributions": bench["shap_contributions"],
        "risk_tier": bench["risk_tier_relative"], "policy_directive": bench["policy_directive"],
    },
    "city_events": city_events,
    "global_mean_abs_shap": global_shap,
    "raw_vs_physics_shap_total": {"raw_T_RH_v": round(raw_sum, 3), "physics_e_stag_loo": round(phys_sum, 3)},
    "additivity_max_abs_error": round(add_err, 6),
    "monotonic_sweep": {"all_pass": all_monotone, "worst_step": round(worst_drop, 6), "combos": sweep_results},
    "per_fold_metrics": fold_metrics,
    "leakage_ablation": ablation,
    "tier_thresholds_score_relative": [round(float(x), 2) for x in q],
    "tier_thresholds_AT_absolute_C": AT_CUTS,
}
with open(os.path.join(OUT_DIR, "kaggle_artifact.json"), "w") as f:
    json.dump(artifact, f, indent=2, default=float)

print(f"\nSaved {OUT_DIR}/kaggle_artifact.json + waterfall PNGs + monotonic_sweep.png")
print("Additivity max error:", add_err)
print("Global mean |SHAP|:", json.dumps(global_shap))
print(f"\n{'city':10s} {'kind':18s} {'date':11s} {'T':>5s} {'RH':>4s} {'score':>6s} {'tier(rel)':>16s} {'tier(AT abs)':>16s}  top3+")
for city, evs in city_events.items():
    for e in evs:
        i = e["inputs"]
        print(f"{city:10s} {e['kind']:18s} {e['date']:11s} {i['Temp_C']:5.0f} {i['Humidity_pct']:4.0f} "
              f"{e['shap_prediction']:6.1f} {e['risk_tier_relative']:>16s} {e['risk_tier_absolute_AT']:>16s}  {e['top3_positive']}")


# ======================================================================
# GRID EXPORT - run this in a NEW cell in the SAME notebook, right after thermoguard_v2.py finished.
# It needs these variables from that script: xgb_reg, xgb_cls, lgb_cls, explainer, FEATURES, P_MED, C_MED,
# vapor_pressure, stagnation_idx, loo_reversal, q, AT_CUTS, TIER_NAMES, POLICY, base_val, OUT_DIR.
# Output: grid_predictor.json  ->  the frontend interpolates it so users can type ANY T / RH / wind.
# ======================================================================
import json, os
import numpy as np
import pandas as pd
from scipy.interpolate import RegularGridInterpolator

# ---- preflight: tell me exactly what is missing instead of failing one name at a time ----
_required = ["df", "xgb_reg", "xgb_cls", "lgb_cls", "explainer", "FEATURES", "vapor_pressure",
             "stagnation_idx", "loo_reversal", "q", "AT_CUTS", "TIER_NAMES", "POLICY", "base_val", "OUT_DIR"]
_missing = [n for n in _required if n not in globals()]
if _missing:
    raise RuntimeError("Missing from the notebook: " + ", ".join(_missing) +
                       "  ->  re-run the FULL thermoguard_v2.py cell first (same session), then run this cell.")
if "P_MED" not in globals():
    P_MED = float(df["Pressure_hPa"].median())   # used only if Pressure_hPa is a feature
if "C_MED" not in globals():
    C_MED = float(df["Cloud_pct"].median())

Ts = np.arange(20.0, 50.01, 1.0)       # 20..50 C
RHs = np.arange(5.0, 100.01, 5.0)      # 5..100 %
Ws = np.arange(0.0, 10.01, 0.5)        # 0..10 m/s
TT, RR, WW = np.meshgrid(Ts, RHs, Ws, indexing="ij")

def grid_rows(T, RH, v):
    # steady-conditions assumption: yesterday and 3-day mean equal today's temperature
    r = pd.DataFrame({"Temp_C": T, "Humidity_pct": RH, "Wind_m_s": v,
                      "Pressure_hPa": P_MED, "Cloud_pct": C_MED,
                      "Temp_Lag1": T, "Temp_Roll3": T})
    r["Vapor_Press_hPa"] = vapor_pressure(r["Temp_C"], r["Humidity_pct"])
    r["Stagnation_Idx"] = stagnation_idx(r["Temp_C"], r["Humidity_pct"], r["Wind_m_s"])
    r["Loo_Reversal"] = loo_reversal(r["Temp_C"], r["Wind_m_s"])
    return r[FEATURES].astype(float)

G = grid_rows(TT.ravel(), RR.ravel(), WW.ravel())
score = xgb_reg.predict(G)                                   # same model the SHAP waterfalls explain
prob = 0.5 * xgb_cls.predict_proba(G)[:, 1] + 0.5 * lgb_cls.predict_proba(G)[:, 1]
sv_g = explainer(G)
shape = (len(Ts), len(RHs), len(Ws))

# ---- accuracy of the lookup: interpolated vs direct model on 500 random in-between points ----
rng = np.random.default_rng(1)
pts = np.c_[rng.uniform(20, 50, 500), rng.uniform(5, 100, 500), rng.uniform(0, 10, 500)]
direct = xgb_reg.predict(grid_rows(pts[:, 0], pts[:, 1], pts[:, 2]))
interp = RegularGridInterpolator((Ts, RHs, Ws), score.reshape(shape))(pts)
err = np.abs(interp - direct)
print(f"Interpolation error vs real model (score points): mean {err.mean():.3f} | p95 {np.percentile(err, 95):.3f} | max {err.max():.3f}")

out = {
    "description": "Lookup grid exported from the trained ThermoGuard-XAI model. Index = (iT*nRH + iRH)*nW + iW.",
    "axes": {"Temp_C": Ts.tolist(), "Humidity_pct": RHs.tolist(), "Wind_m_s": Ws.tolist()},
    "assumptions": {"Temp_Lag1_and_Roll3": "equal to Temp_C (steady conditions)",
                    "Cloud_pct": C_MED, "Pressure_hPa": P_MED,
                    "note": "score and SHAP come from the XGBoost regressor; prob is the XGB+LGB classifier average"},
    "features": FEATURES,
    "baseline": round(float(base_val), 3),
    "score": [round(float(x), 2) for x in score],
    "prob": [round(float(x), 4) for x in prob],
    "shap": {f: [round(float(x), 3) for x in sv_g.values[:, j]] for j, f in enumerate(FEATURES)},
    "tier_thresholds_score_relative": [round(float(x), 2) for x in q],
    "tier_thresholds_AT_absolute_C": AT_CUTS,
    "tier_names": TIER_NAMES,
    "policy": POLICY,
    "interpolation_error": {"mean": round(float(err.mean()), 3), "p95": round(float(np.percentile(err, 95)), 3),
                            "max": round(float(err.max()), 3)},
}
path = os.path.join(OUT_DIR, "grid_predictor.json")
with open(path, "w") as f:
    json.dump(out, f, separators=(",", ":"))
print(f"Saved {path} | {len(score)} grid points | {os.path.getsize(path)/1e6:.2f} MB")
