/**
 * Control Panel Component
 * 
 * Live Counterfactual & Intervention Simulator with 3 sliders:
 * - Ambient Temperature T (25-50°C, threshold at 35°C)
 * - Relative Humidity RH (10-100%)
 * - Wind Speed v (0.0-10.0 m/s, threshold at 1.0 m/s)
 * 
 * Plus 4 live auto-computed physics badges.
 */

import { useState, useCallback, useEffect } from 'react';
import NumberFlow from '@number-flow/react';
import type { PhysicsOutput } from '../../engine/thermalPhysics';

interface ControlPanelProps {
  temperature: number;
  humidity: number;
  windSpeed: number;
  physics: PhysicsOutput;
  onUpdate: (updates: { T?: number; RH?: number; v?: number }) => void;
}

export function ControlPanel({ temperature, humidity, windSpeed, physics, onUpdate }: ControlPanelProps) {
  const [localT, setLocalT] = useState(temperature);
  const [localRH, setLocalRH] = useState(humidity);
  const [localV, setLocalV] = useState(windSpeed);

  // Sync local state when selected city/event changes
  useEffect(() => {
    setLocalT(temperature);
    setLocalRH(humidity);
    setLocalV(windSpeed);
  }, [temperature, humidity, windSpeed]);

  // Debounced update with requestAnimationFrame for 60fps smooth scrubbing
  const handleSliderChange = useCallback((key: 'T' | 'RH' | 'v', value: number) => {
    requestAnimationFrame(() => {
      if (key === 'T') {
        setLocalT(value);
        onUpdate({ T: value });
      } else if (key === 'RH') {
        setLocalRH(value);
        onUpdate({ RH: value });
      } else if (key === 'v') {
        setLocalV(value);
        onUpdate({ v: value });
      }
    });
  }, [onUpdate]);

  return (
    <div className="bg-surface-1 border border-hairline rounded-panel p-6 space-y-6">
      <h2 className="text-[18px] font-semibold tracking-[-0.2px] text-ink">
        Live Counterfactual & Intervention Simulator
      </h2>

      {/* Slider: Ambient Temperature T */}
      <div className="space-y-2">
        <div className="flex items-baseline justify-between">
          <label className="text-[14px] text-ink-muted">
            Ambient Temperature T (°C)
          </label>
          <div className="font-mono text-[16px] tabular-nums text-ink">
            <NumberFlow value={localT} format={{ maximumFractionDigits: 1 }} />
          </div>
        </div>
        <div className="relative">
          <input
            type="range"
            min={25}
            max={50}
            step={0.5}
            value={localT}
            onChange={(e) => handleSliderChange('T', parseFloat(e.target.value))}
            className="w-full h-2 bg-surface-3 rounded appearance-none cursor-pointer slider-thumb"
          />
          {/* Threshold marker at T = 35°C (skin temp limit) */}
          <div
            className="absolute top-0 w-0.5 h-2 bg-risk-4 pointer-events-none"
            style={{ left: `${((35 - 25) / (50 - 25)) * 100}%` }}
            title="35°C Skin Temp Limit"
          />
        </div>
        <div className="flex justify-between text-[11px] font-mono text-ink-tertiary tabular-nums">
          <span>25.0</span>
          <span className="text-risk-4">35.0 (skin limit)</span>
          <span>50.0</span>
        </div>
      </div>

      {/* Slider: Relative Humidity RH */}
      <div className="space-y-2">
        <div className="flex items-baseline justify-between">
          <label className="text-[14px] text-ink-muted">
            Relative Humidity RH (%)
          </label>
          <div className="font-mono text-[16px] tabular-nums text-ink">
            <NumberFlow value={localRH} format={{ maximumFractionDigits: 0 }} />
          </div>
        </div>
        <input
          type="range"
          min={10}
          max={100}
          step={1}
          value={localRH}
          onChange={(e) => handleSliderChange('RH', parseFloat(e.target.value))}
          className="w-full h-2 bg-surface-3 rounded appearance-none cursor-pointer slider-thumb"
        />
        <div className="flex justify-between text-[11px] font-mono text-ink-tertiary tabular-nums">
          <span>10</span>
          <span>100</span>
        </div>
      </div>

      {/* Slider: Wind Speed v */}
      <div className="space-y-2">
        <div className="flex items-baseline justify-between">
          <label className="text-[14px] text-ink-muted">
            Wind Speed v (m/s)
          </label>
          <div className="font-mono text-[16px] tabular-nums text-ink">
            <NumberFlow value={localV} format={{ maximumFractionDigits: 1 }} />
          </div>
        </div>
        <div className="relative">
          <input
            type="range"
            min={0}
            max={10}
            step={0.1}
            value={localV}
            onChange={(e) => handleSliderChange('v', parseFloat(e.target.value))}
            className="w-full h-2 bg-surface-3 rounded appearance-none cursor-pointer slider-thumb"
          />
          {/* Threshold marker at v = 1.0 m/s (Stagnation Trap) */}
          <div
            className="absolute top-0 w-0.5 h-2 bg-risk-4 pointer-events-none"
            style={{ left: `${(1.0 / 10.0) * 100}%` }}
            title="1.0 m/s Stagnation Trap"
          />
        </div>
        <div className="flex justify-between text-[11px] font-mono text-ink-tertiary tabular-nums">
          <span>0.0</span>
          <span className="text-risk-4">1.0 (stagnation trap)</span>
          <span>10.0</span>
        </div>
      </div>

      {/* Live Auto-Computed Physics Badges */}
      <div className="pt-4 border-t border-hairline">
        <h3 className="text-[13px] font-semibold text-ink-muted mb-3">
          Live Auto-Computed Physics
        </h3>
        <div className="grid grid-cols-2 gap-3">
          <PhysicsBadge
            label="Vapor Pressure"
            value={physics.Vapor_Press_hPa}
            unit="hPa"
            digits={1}
          />
          <PhysicsBadge
            label="Steadman AT"
            value={physics.Steadman_AT}
            unit="°C"
            digits={1}
          />
          <PhysicsBadge
            label="Stagnation Index"
            value={physics.Stagnation_Idx}
            unit=""
            digits={1}
            highlight={physics.Stagnation_Idx > 2000}
          />
          <PhysicsBadge
            label="Loo Reversal"
            value={physics.Loo_Reversal}
            unit=""
            digits={2}
            highlight={physics.Loo_Reversal > 0}
          />
        </div>
      </div>
    </div>
  );
}

/**
 * Physics Badge Component
 */
interface PhysicsBadgeProps {
  label: string;
  value: number;
  unit: string;
  digits: number;
  highlight?: boolean;
}

function PhysicsBadge({ label, value, unit, digits, highlight = false }: PhysicsBadgeProps) {
  return (
    <div
      className={`bg-surface-1 border rounded-md px-3 py-2 ${
        highlight ? 'border-risk-4 bg-risk-4/5' : 'border-hairline'
      }`}
    >
      <div className="text-[11px] text-ink-subtle mb-1">{label}</div>
      <div className="font-mono text-[13px] tabular-nums text-ink">
        <NumberFlow value={value} format={{ maximumFractionDigits: digits }} />
        {unit && <span className="ml-1 text-ink-muted">{unit}</span>}
      </div>
    </div>
  );
}

/**
 * Custom slider thumb styles
 * 
 * NOTE: Add this to index.css for proper slider styling:
 * 
 * .slider-thumb::-webkit-slider-thumb {
 *   appearance: none;
 *   width: 16px;
 *   height: 16px;
 *   border-radius: 50%;
 *   background: #F5EEDD;
 *   cursor: pointer;
 *   box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
 * }
 * 
 * .slider-thumb::-moz-range-thumb {
 *   width: 16px;
 *   height: 16px;
 *   border-radius: 50%;
 *   background: #F5EEDD;
 *   cursor: pointer;
 *   border: none;
 *   box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
 * }
 */
