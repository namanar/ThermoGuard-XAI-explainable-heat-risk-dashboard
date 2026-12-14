/**
 * HowToReadNote Component
 *
 * Short, visible "How to read this" note with honest terminology.
 * Required wording rules:
 * - Always call the validation check "IMD-style proxy" (never imply official status)
 * - Always call the tier labels "heat-risk tiers" (never cite climate-panel classes)
 */

interface HowToReadNoteProps {
  datasetName?: string;
  inferenceLatencyMs?: number;
}

export function HowToReadNote({ datasetName, inferenceLatencyMs }: HowToReadNoteProps) {
  return (
    <div className="bg-surface-1 border border-hairline rounded-panel p-5">
      <h4 className="text-[13px] font-semibold text-ink mb-2">How to read this</h4>
      <ul className="space-y-1.5 text-[12px] text-ink-muted leading-relaxed">
        <li className="flex gap-2">
          <span className="text-ink-tertiary">•</span>
          <span>
            The training label is <span className="text-ink">our own thermal-stress formula</span>
            {datasetName ? ` (computed over ${datasetName})` : ''} — it is not an observed health outcome.
          </span>
        </li>
        <li className="flex gap-2">
          <span className="text-ink-tertiary">•</span>
          <span>
            The independent <span className="text-ink">IMD-style proxy</span> check (AUC 0.97–0.99) is shown for
            validation only; it is not official data.
          </span>
        </li>
        <li className="flex gap-2">
          <span className="text-ink-tertiary">•</span>
          <span>
            The model is trained with a <span className="text-ink">monotonic temperature constraint</span> (dRisk/dT ≥ 0),
            so hotter inputs can never lower predicted risk.
          </span>
        </li>
        <li className="flex gap-2">
          <span className="text-ink-tertiary">•</span>
          <span>
            Tier labels are <span className="text-ink">heat-risk tiers</span> (Normal → Extreme Danger) from our own
            thresholds.
          </span>
        </li>
        {typeof inferenceLatencyMs === 'number' && Number.isFinite(inferenceLatencyMs) && (
          <li className="flex gap-2">
            <span className="text-ink-tertiary">•</span>
            <span>
              Inference latency <span className="font-mono tabular-nums text-ink">{inferenceLatencyMs.toFixed(4)} ms</span> is{' '}
              <span className="text-ink">per row, batch-averaged</span>.
            </span>
          </li>
        )}
      </ul>
    </div>
  );
}
