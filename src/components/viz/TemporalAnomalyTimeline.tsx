/**
 * Temporal Anomaly Timeline — disabled placeholder
 *
 * Real time-series export is not available in this model run.
 */
export function TemporalAnomalyTimeline() {
  return (
    <div className="bg-surface border border-border rounded-lg p-6 h-[280px] flex flex-col items-center justify-center text-center">
      <h3 className="text-[18px] font-semibold tracking-[-0.2px] text-ink mb-2">
        Temporal Anomaly Horizon
      </h3>
      <p className="text-[13px] text-ink-muted">
        Needs time-series export (not in this model run)
      </p>
    </div>
  );
}