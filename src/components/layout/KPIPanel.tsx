/**
 * KPI Panel Component
 *
 * Large continuous risk score display + risk classification badge.
 */

import NumberFlow from '@number-flow/react';
import { getRiskColor, parseTierName } from '../../hooks/useThermalSimulation';

interface KPIPanelProps {
  score: number;
  riskTierLabel?: string;
  riskTierAbsolute?: string;
  atTier?: string;
  policyDirective?: string;
}

export function KPIPanel({ score, riskTierLabel, riskTierAbsolute, atTier, policyDirective }: KPIPanelProps) {
  const tierLabel = riskTierLabel ?? 'Normal';
  const displayTier = parseTierName(tierLabel);
  const riskColor = getRiskColor(displayTier);
  const riskLabel = tierLabel;

  // Secondary AT-based tier: atTier in live mode, riskTierAbsolute in event mode
  const secondaryTier = atTier ?? riskTierAbsolute;

  return (
    <div className="bg-surface-1 border border-hairline rounded-panel p-6 flex flex-col items-center justify-center space-y-6">
      {/* Primary KPI: Risk Score */}
      <div className="text-center">
        <div className="font-mono text-[72px] font-bold tabular-nums text-ink leading-none">
          <NumberFlow value={score} format={{ maximumFractionDigits: 1 }} />
        </div>
        <div className="text-[16px] text-ink-subtle mt-2">Risk score</div>
      </div>

      {/* Risk Classification Badge */}
      <div className="flex flex-col items-center gap-2 w-full">
        <div
          data-testid="risk-badge"
          className="px-6 py-3 rounded-lg text-canvas font-semibold text-[14px] transition-colors duration-200"
          style={{ backgroundColor: riskColor }}
        >
          {riskLabel}
        </div>

        {/* Secondary AT-based tier */}
        {secondaryTier && secondaryTier !== tierLabel && (
          <div className="text-[12px] text-ink-muted">
            Apparent-temperature tier (approx.): <span className="font-semibold">{secondaryTier}</span>
          </div>
        )}
      </div>

      {/* Policy directive */}
      <div className="text-center space-y-1 pt-4 border-t border-hairline w-full">
        {policyDirective ? (
          <div className="text-[13px] text-ink-muted leading-relaxed px-2">
            {policyDirective}
          </div>
        ) : (
          <div className="text-[12px] text-ink-subtle">
            Model risk score + heat-risk tier
          </div>
        )}
      </div>
    </div>
  );
}