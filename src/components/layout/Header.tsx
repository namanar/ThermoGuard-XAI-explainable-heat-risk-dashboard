/**
 * Header Component
 * 
 * Top situation room header with:
 * - Left: Title + City/Event Selector
 * - Center: 4 Model Guardrail Pills (read-only status badges)
 * - Right: 3 Heatwave Preset Buttons (physics mode)
 */

import { CityEventSelector } from './CityEventSelector';

interface HeaderProps {
  onPresetSelect?: (presetName: string) => void;
  cities?: string[];
  selectedCity?: string;
  selectedEventIndex?: number;
  cityEvents?: Array<{ kind?: string; city: string; date: string }>;
  onCityEventSelect?: (city: string, eventIndex: number) => void;
}

export function Header({ 
  onPresetSelect, 
  cities = [], 
  selectedCity = 'Kanpur', 
  selectedEventIndex = 0,
  cityEvents = [],
  onCityEventSelect,
}: HeaderProps) {
  const presets = [
    { name: 'Monsoon Stagnation Trap', params: '34.5°C, 82% RH, 0.3 m/s' },
    { name: 'Dry Loo Convective Blast', params: '44.2°C, 18% RH, 6.4 m/s' },
    { name: '2021 Córdoba Compound Heatwave', params: '38.7°C, 55% RH, 1.8 m/s' },
  ];

  return (
    <header className="bg-surface-1 border-b border-hairline px-6 py-3 flex items-center justify-between">
      {/* Left: Title + City/Event Selector */}
      <div className="flex items-center gap-6">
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

      {/* Center: Model Guardrail Pills */}
      <div className="flex items-center gap-2">
        <GuardrailPill>TimeSeriesSplit ✓</GuardrailPill>
        <GuardrailPill>5× False-Neg Penalty</GuardrailPill>
        <GuardrailPill>Monotonic dRisk/dT ≥ 0</GuardrailPill>
        <GuardrailPill>20-Seed Ensemble</GuardrailPill>
      </div>

      {/* Right: Preset Buttons (Physics Mode) */}
      <div className="flex items-center gap-2">
        {presets.map((preset) => (
          <button
            key={preset.name}
            onClick={() => onPresetSelect?.(preset.name)}
            className="px-3 py-1.5 bg-canvas border border-hairline rounded-md text-[13px] text-ink-muted hover:text-ink hover:border-hairline-strong transition-colors duration-200"
            title={`Physics Mode: ${preset.params}`}
          >
            {preset.name}
          </button>
        ))}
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
