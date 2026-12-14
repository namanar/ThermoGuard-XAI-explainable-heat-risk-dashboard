/**
 * KPI Panel Component
 * 
 * Large continuous WBGT score display + risk classification badge.
 * Supports both physics mode and kaggle mode with secondary AT-based tier.
 */

import NumberFlow from '@number-flow/react';
import { getRiskColor, getRiskLabel, parseTierName } from '../../hooks/useThermalSimulation';

interface KPIPanelProps {
  score: number;
  riskTier: 1 | 2 | 3 | 4 | 5;
  mode?: 'physics' | 'kaggle';
  riskTierLabel?: string;
  riskTierAbsolute?: string;
  policyDirective?: string;
}

export function KPIPanel({ score, riskTier, mode = 'physics', riskTierLabel, riskTierAbsolute, policyDirective }: KPIPanelProps) {
  // In kaggle mode, use the tier label from data; otherwise use default
  const displayTier = mode === 'kaggle' && riskTierLabel 
    ? parseTierName(riskTierLabel) 
    : riskTier;
  
  const riskColor = getRiskColor(displayTier);
  const riskLabel = mode === 'kaggle' && riskTierLabel 
    ? riskTierLabel 
    : getRiskLabel(displayTier);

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
          className="px-6 py-3 rounded-lg text-white font-semibold text-[14px] transition-colors duration-200"
          style={{ backgroundColor: riskColor }}
        >
          {riskLabel}
        </div>
        
        {/* Secondary AT-based tier (kaggle mode only) */}
        {mode === 'kaggle' && riskTierAbsolute && riskTierAbsolute !== riskTierLabel && (
          <div className="text-[12px] text-ink-muted">
            Apparent-temperature tier (approx.): <span className="font-semibold">{riskTierAbsolute}</span>
          </div>
        )}
      </div>

      {/* Policy Directive (kaggle mode) or Additional Context (physics mode) */}
      <div className="text-center space-y-1 pt-4 border-t border-hairline w-full">
        {mode === 'kaggle' && policyDirective ? (
          <div className="text-[13px] text-ink-muted leading-relaxed px-2">
            {policyDirective}
          </div>
        ) : (
          <>
            <div className="text-[12px] text-ink-subtle">
              Model risk score + heat-risk tier
            </div>
            <div className="text-[11px] font-mono text-ink-tertiary">
              Constrained GBDT Ensemble Output
            </div>
          </>
        )}
      </div>
    </div>
  );
}
