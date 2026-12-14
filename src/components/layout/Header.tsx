/**
 * Header Component
 * 
 * Top situation room header with:
 * - Left: Title + City/Event Selector
 * - Center: 4 Model Guardrail Pills (read-only status badges)
 * - Right: 3 Heatwave Preset Buttons (physics mode)
 */

import { CityEventSelector } from './CityEventSelector';
import type { KaggleArtifact } from '../../types/kaggle';

interface HeaderProps {
  cities?: string[];
  selectedCity?: string;
  selectedEventIndex?: number;
  cityEvents?: Array<{ kind?: string; city: string; date: string }>;
  onCityEventSelect?: (city: string, eventIndex: number) => void;
  artifact?: KaggleArtifact | null;
  onCityPeakSelect?: (city: string) => void;
}

export function Header({ 
  cities = [], 
  selectedCity = 'Kanpur', 
  selectedEventIndex = 0,
  cityEvents = [],
  onCityEventSelect,
  artifact,
  onCityPeakSelect,
}: HeaderProps) {
  const nSplits = artifact?.config?.n_splits ?? 5;
  const allPass = artifact?.monotonic_sweep?.all_pass ?? false;
  const nCombos = artifact?.monotonic_sweep?.combos?.length ?? 0;
  // (presets removed; city buttons load peak_day events)

  return (
    <header className="bg-surface-1 border-b border-hairline px-6 py-3 space-y-2">
      {/* Top row: Title + City/Event Selector + Presets */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-6 flex-wrap">
          <h1 className="text-[20px] font-semibold tracking-[-0.4px] text-ink whitespace-nowrap">
            Heatwave XAI & Policy Situation Room
          </h1>
          {cities.length > 0 && onCityEventSelect && (
            <CityEventSelector
              cities={cities}
              selectedCity={selectedCity}
              selectedEventIndex={selectedEventIndex}
              cityEvents={cityEvents}
              onSelect={onCityEventSelect}
            />
          )}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {cities.map((city) => (
            <button
              key={city}
              onClick={() => onCityPeakSelect?.(city)}
              className={`px-3 py-1.5 border rounded-md text-[13px] transition-colors duration-200 ${selectedCity === city && selectedEventIndex === 0 ? 'bg-accent-deep text-ink border-accent-deep' : 'bg-canvas text-ink-muted border-hairline hover:text-ink hover:border-hairline-strong'}`}
            >
              {city}
            </button>
          ))}
        </div>
      </div>
      {/* Guardrail pills row (horizontally scrollable) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <GuardrailPill>TimeSeriesSplit x{nSplits}</GuardrailPill>
        <GuardrailPill>5x False-Neg Penalty</GuardrailPill>
        <GuardrailPill>Monotonic dRisk/dT &gt;= 0: {allPass ? 'PASS' : 'FAIL'} ({nCombos})</GuardrailPill>
        <GuardrailPill>XGBoost + LightGBM 0.5/0.5</GuardrailPill>
      </div>
    </header>
  );
}

/**
 * Guardrail Status Pill
 */
function GuardrailPill({ children }: { children: React.ReactNode }) {
  return (
    <div className="px-3 py-1 bg-canvas border border-hairline rounded-md text-[12px] font-mono text-ink-subtle">
      {children}
    </div>
  );
}
