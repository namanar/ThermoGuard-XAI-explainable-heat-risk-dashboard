/**
 * PolicySituationRoom Component
 * 
 * Last-Mile MUN Policy Action Panel:
 * Display actionable early warning directives mapped to the current risk tier.
 * 
 * Supports two modes:
 * - Kaggle mode: Shows policy directive from real ML data
 * - Physics mode: Shows computed directives based on tier
 * 
 * Visual Design:
 * - Dynamic content based on current risk tier
 * - Tier-specific color overlay background
 * - Large status emoji indicator
 * - Industrial Scientific Telemetry aesthetic
 */

import { type ThermalSimulationOutput, getRiskColor, getRiskLabel, parseTierName } from '../../hooks/useThermalSimulation';
import gridPredictorRaw from '../../data/grid_predictor.json';
import { validateGridPredictor } from '../../engine/dataLoader';
import type { GridPredictor } from '../../types/gridPredictor';

const _v = validateGridPredictor(gridPredictorRaw);
const grid = (_v.data ?? gridPredictorRaw) as unknown as GridPredictor;

interface PolicySituationRoomProps {
  simulationData: ThermalSimulationOutput;
}

// Policy directives mapped to each risk tier (fallback for physics mode)
const POLICY_DIRECTIVES: Record<1 | 2 | 3 | 4 | 5, { emoji: string; actions: string[] }> = {
  1: {
    emoji: '✓',
    actions: [
      'Normal operations',
      'Monitor weather forecasts',
      'Maintain standard hydration protocols',
    ],
  },
  2: {
    emoji: '⚠',
    actions: [
      'Increase hydration stations',
      'Issue heat advisories to vulnerable populations',
      'Reduce outdoor activity duration by 20%',
      'Activate community awareness campaigns',
    ],
  },
  3: {
    emoji: '⚠',
    actions: [
      'Cancel outdoor events 12:00-16:00',
      'Deploy emergency cooling centers',
      'Activate community health workers',
      'Mandatory hydration breaks every 30 minutes',
      'Issue red flag warnings for outdoor labor',
    ],
  },
  4: {
    emoji: '🚨',
    actions: [
      'Declare local heat emergency',
      'Prohibit outdoor labor during peak hours',
      'Mandatory check-ins for elderly residents',
      'Open 24/7 cooling shelters',
      'Deploy mobile medical units',
      'Suspend non-essential outdoor activities',
    ],
  },
  5: {
    emoji: '🚨',
    actions: [
      'NATIONAL CRISIS: Declare state of emergency',
      'Enforce complete outdoor work ban',
      'Mass evacuation to cooling shelters',
      'Deploy military medical support',
      'Emergency water distribution',
      'Activate all emergency response protocols',
    ],
  },
};

export function PolicySituationRoom({ simulationData }: PolicySituationRoomProps) {
  const { physics, mode, riskTierLabel, policyDirective, score } = simulationData;
  const { riskTier } = physics;
  
  // Determine display tier and label
  const displayTier = mode === 'kaggle' && riskTierLabel 
    ? parseTierName(riskTierLabel) 
    : riskTier;
  
  const tierLabel = mode === 'kaggle' && riskTierLabel 
    ? riskTierLabel 
    : getRiskLabel(riskTier);
  
  const tierColor = getRiskColor(displayTier);
  
  // Policy text from grid_predictor.json policy{} (framework guidance) — shown as one sentence
  let directive = POLICY_DIRECTIVES[displayTier];
  let policyText: string = directive.actions.join(' ');

  const gridPolicy = grid.policy?.[tierLabel];
  if (gridPolicy) policyText = gridPolicy;

  if (mode === 'kaggle' && policyDirective) {
    policyText = policyDirective;
  }
  
  // Convert hex color to rgba for background overlay
  const hexToRgba = (hex: string, alpha: number): string => {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  };
  
  return (
    <div
      className="rounded-lg p-6 h-[280px] flex flex-col transition-all duration-300"
      style={{
        backgroundColor: hexToRgba(tierColor, 0.1),
        borderWidth: '2px',
        borderStyle: 'solid',
        borderColor: tierColor,
      }}
    >
      {/* Header */}
      <div className="mb-4">
        <h3 className="text-[18px] font-semibold tracking-[-0.2px] text-ink mb-2">
          Last-Mile MUN Policy Situation Room
        </h3>
        <div className="flex items-center gap-3">
          <span className="text-[13px] text-ink-muted">
            Actionable directives for <span className="font-semibold" style={{ color: tierColor }}>{tierLabel}</span>
          </span>
          <span className="text-[11px] font-mono tabular-nums text-ink-muted">
            Risk score: {score.toFixed(2)}
          </span>
        </div>
      </div>
      
      {/* Policy directive as one sentence */}
      <div className="flex items-start gap-4 flex-1">
          <div
            className="flex-shrink-0 w-16 h-16 rounded-lg flex items-center justify-center text-[40px] transition-all duration-300"
            style={{
              backgroundColor: `rgba(${parseInt(tierColor.slice(1,3),16)}, ${parseInt(tierColor.slice(3,5),16)}, ${parseInt(tierColor.slice(5,7),16)}, 0.2)`,
              borderWidth: '1px',
              borderStyle: 'solid',
              borderColor: tierColor,
            }}
          >
            {directive.emoji}
          </div>
          <p className="text-[14px] leading-relaxed text-ink flex-1">
            {policyText}
          </p>
        </div>
      
      {/* Footer timestamp */}
      <div className="mt-4 pt-3 border-t border-border text-[11px] text-ink-muted">
        Tier from the trained model; actions are framework guidance
      </div>
    </div>
  );
}
