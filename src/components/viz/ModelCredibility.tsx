/**
 * ModelCredibility Component
 *
 * Model credibility panel for ThermoGuard-XAI v2 (kaggle_artifact.json):
 * - Headline metrics (balanced accuracy, ROC-AUC, PR-AUC, F1, recall, confusion matrix)
 * - Per-fold TimeSeriesSplit table with IMD-style proxy columns
 * - Monotonic sweep badge with expandable combos table
 * - Global mean |SHAP| bar chart
 * - Leakage ablation (shown as-is)
 *
 * All data comes from the static kaggle artifact (build-time import).
 */

import { useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import type { KaggleArtifact } from '../../types/kaggle';

interface ModelCredibilityProps {
  artifact?: KaggleArtifact | null;
}

/** Safe formatter: never renders NaN/undefined */
const fmt = (v: number | undefined, digits = 3): string =>
  typeof v === 'number' && Number.isFinite(v) ? v.toFixed(digits) : '—';

function MetricBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-canvas border border-hairline rounded-md px-3 py-2">
      <div className="text-[10px] text-ink-tertiary uppercase tracking-wide">{label}</div>
      <div className="text-[16px] font-mono font-semibold tabular-nums text-ink">{value}</div>
    </div>
  );
}

export function ModelCredibility({ artifact }: ModelCredibilityProps) {
  const [showMonotonic, setShowMonotonic] = useState(false);
  const [showFolds, setShowFolds] = useState(false);

  if (!artifact) return null;

  const { metrics, per_fold_metrics, monotonic_sweep, global_mean_abs_shap, leakage_ablation, config } = artifact;

  // Global SHAP sorted descending (already sorted in JSON, but re-sort defensively)
  const globalShap = Object.entries(global_mean_abs_shap || {})
    .map(([feature, value]) => ({ feature, value: Number(value) || 0 }))
    .sort((a, b) => b.value - a.value);

  const cm = metrics?.confusion_matrix;
  const nCombos = monotonic_sweep?.combos?.length ?? 0;

  return (
    <div className="bg-surface-1 border border-hairline rounded-panel p-6 space-y-5">
      {/* Header */}
      <div>
        <h3 className="text-[18px] font-semibold tracking-[-0.2px] text-ink">
          Model Credibility — ThermoGuard-XAI v2
        </h3>
        <p className="text-[12px] text-ink-subtle mt-1">
          {artifact.dataset_name} · {config?.n_splits ?? 5}-fold TimeSeriesSplit · label = {config?.label_threshold}
        </p>
      </div>

      {/* Headline Metrics */}
      <div className="grid grid-cols-4 gap-2">
        <MetricBox label="Balanced Acc" value={fmt(metrics?.balanced_accuracy, 4)} />
        <MetricBox label="ROC-AUC" value={fmt(metrics?.roc_auc, 4)} />
        <MetricBox label="PR-AUC" value={fmt(metrics?.pr_auc, 4)} />
        <MetricBox label="F1" value={fmt(metrics?.f1, 4)} />
        <MetricBox label="Recall" value={fmt(metrics?.recall, 4)} />
        <MetricBox label="Brier" value={fmt(metrics?.brier, 4)} />
        <MetricBox
          label="Inference (per row, batch-averaged)"
          value={`${fmt(metrics?.inference_latency_ms, 4)} ms`}
        />
        <MetricBox
          label="Confusion (TP/TN/FP/FN)"
          value={cm ? `${cm.tp}/${cm.tn}/${cm.fp}/${cm.fn}` : '—'}
        />
      </div>

      {/* Per-Fold Table (collapsible) */}
      {per_fold_metrics && per_fold_metrics.length > 0 && (
        <div>
          <button
            onClick={() => setShowFolds((s) => !s)}
            className="text-[13px] font-mono text-ink-muted hover:text-ink transition-colors"
          >
            {showFolds ? '▾' : '▸'} Per-fold metrics ({per_fold_metrics.length} folds)
          </button>
          {showFolds && (
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-[11px] font-mono tabular-nums border-collapse">
                <thead>
                  <tr className="text-ink-tertiary border-b border-hairline">
                    <th className="text-left py-1 px-1">Fold</th>
                    <th className="text-left py-1 px-1">Test Span</th>
                    <th className="text-right py-1 px-1">ROC</th>
                    <th className="text-right py-1 px-1">PR</th>
                    <th className="text-right py-1 px-1">F1</th>
                    <th className="text-right py-1 px-1">Rec</th>
                    <th className="text-right py-1 px-1">FN</th>
                    <th className="text-right py-1 px-1">FP</th>
                    <th className="text-right py-1 px-1">IMD AUC(prob)</th>
                    <th className="text-right py-1 px-1">IMD AUC(score)</th>
                    <th className="text-right py-1 px-1">IMD Rec@alert</th>
                  </tr>
                </thead>
                <tbody>
                  {per_fold_metrics.map((f, i) => (
                    <tr key={f.fold ?? i} className="border-b border-hairline-muted text-ink-muted">
                      <td className="py-1 px-1 text-ink">{f.fold}</td>
                      <td className="py-1 px-1">{f.test_from} → {f.test_to}</td>
                      <td className="py-1 px-1 text-right">{fmt(f.roc_auc, 4)}</td>
                      <td className="py-1 px-1 text-right">{fmt(f.pr_auc, 4)}</td>
                      <td className="py-1 px-1 text-right">{fmt(f.f1, 3)}</td>
                      <td className="py-1 px-1 text-right">{fmt(f.recall, 3)}</td>
                      <td className="py-1 px-1 text-right">{f.fn ?? '—'}</td>
                      <td className="py-1 px-1 text-right">{f.fp ?? '—'}</td>
                      <td className="py-1 px-1 text-right">{fmt(f.imd_auc_of_prob, 4)}</td>
                      <td className="py-1 px-1 text-right">{fmt(f.imd_auc_of_score, 4)}</td>
                      <td className="py-1 px-1 text-right">{fmt(f.imd_recall_at_alert, 4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-[10px] text-ink-tertiary mt-1">
                IMD columns are an independent IMD-style proxy check (not official data).
              </p>
            </div>
          )}
        </div>
      )}

      {/* Monotonic Sweep Badge (expandable) */}
      {monotonic_sweep && (
        <div>
          <button
            onClick={() => setShowMonotonic((s) => !s)}
            className="inline-flex items-center gap-2 text-[13px]"
          >
            <span
              className={`px-2 py-0.5 rounded text-[11px] font-mono font-semibold ${
                monotonic_sweep.all_pass
                  ? 'bg-risk-1/15 text-risk-1 border border-risk-1/40'
                  : 'bg-risk-4/15 text-risk-4 border border-risk-4/40'
              }`}
            >
              {monotonic_sweep.all_pass ? '✓' : '✗'} Monotonic: {monotonic_sweep.all_pass ? 'PASS' : 'FAIL'}
            </span>
            <span className="text-[12px] text-ink-subtle">
              ({nCombos} RH × wind combos){showMonotonic ? ' ▾' : ' ▸'}
            </span>
          </button>
          {showMonotonic && (
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-[11px] font-mono tabular-nums border-collapse">
                <thead>
                  <tr className="text-ink-tertiary border-b border-hairline">
                    <th className="text-left py-1 px-1">RH %</th>
                    <th className="text-left py-1 px-1">Wind m/s</th>
                    <th className="text-right py-1 px-1">Score Mono</th>
                    <th className="text-right py-1 px-1">Worst Step</th>
                    <th className="text-right py-1 px-1">Prob Mono</th>
                    <th className="text-right py-1 px-1">Worst Step</th>
                  </tr>
                </thead>
                <tbody>
                  {monotonic_sweep.combos.map((c, i) => (
                    <tr key={i} className="border-b border-hairline-muted text-ink-muted">
                      <td className="py-1 px-1">{c.RH}</td>
                      <td className="py-1 px-1">{fmt(c.wind_m_s, 1)}</td>
                      <td className={`py-1 px-1 text-right ${c.score_monotonic ? 'text-risk-1' : 'text-risk-4'}`}>
                        {c.score_monotonic ? '✓' : '✗'}
                      </td>
                      <td className="py-1 px-1 text-right">{fmt(c.worst_score_step, 3)}</td>
                      <td className={`py-1 px-1 text-right ${c.prob_monotonic ? 'text-risk-1' : 'text-risk-4'}`}>
                        {c.prob_monotonic ? '✓' : '✗'}
                      </td>
                      <td className="py-1 px-1 text-right">{fmt(c.worst_prob_step, 3)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Global SHAP + Leakage Ablation side by side */}
      <div className="grid grid-cols-2 gap-4">
        {/* Global Mean |SHAP| */}
        {globalShap.length > 0 && (
          <div>
            <div className="text-[12px] text-ink-subtle mb-2">Global Mean |SHAP| (all features)</div>
            <div className="h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={globalShap} layout="vertical" margin={{ left: 20, right: 30, top: 0, bottom: 0 }}>
                  <XAxis type="number" tick={{ fill: '#A9BDC8', fontSize: 10 }} />
                  <YAxis
                    type="category"
                    dataKey="feature"
                    width={110}
                    interval={0}
                    tick={{ fill: '#A9BDC8', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }}
                  />
                  <Tooltip
                    contentStyle={{
                      background: '#102B3A',
                      border: '1px solid #24506A',
                      borderRadius: 6,
                      fontSize: 12,
                      fontFamily: 'JetBrains Mono, monospace',
                    }}
                    formatter={(value: number | string) => [Number(value).toFixed(3), 'Mean |SHAP|']}
                  />
                  <Bar dataKey="value" radius={[0, 4, 4, 0]} label={{ position: 'right', fill: '#A9BDC8', fontSize: 10, formatter: (v: number) => v.toFixed(2) }}>
                    {globalShap.map((_, i) => (
                      <Cell key={i} fill={i === 0 ? '#EE7050' : '#E6C873'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Leakage Ablation (shown as-is) */}
        {leakage_ablation && (
          <div>
            <div className="text-[12px] text-ink-subtle mb-2">Leakage Ablation (AUC, shown as-is)</div>
            <div className="space-y-2">
              <MetricBox label="Temp_C only" value={fmt(leakage_ablation.Temp_C_only_auc, 4)} />
              <MetricBox label="Raw T/RH/wind only" value={fmt(leakage_ablation.raw_T_RH_wind_only_auc, 4)} />
              <MetricBox label="Full features" value={fmt(leakage_ablation.full_features_auc, 4)} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
