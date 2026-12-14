/**
 * Live Predictor Panel
 *
 * Sliders + number fields for Temperature (20-50), Humidity (5-100), Wind (0-10).
 * Outputs from src/engine/gridPredictor.ts: risk score, alert probability, relative tier + policy,
 * AT tier (approx.), derived physics, clamped notice, assumption note.
 */

import { useState, useCallback, useEffect } from 'react';
import NumberFlow from '@number-flow/react';
import { predict } from '../../engine/gridPredictor';
import type { GridPrediction } from '../../engine/gridPredictor';
import type { PhysicsOutput } from '../../engine/thermalPhysics';
import gridPredictorRaw from '../../data/grid_predictor.json';
import { validateGridPredictor } from '../../engine/dataLoader';
import type { GridPredictor } from '../../types/gridPredictor';
import { getRiskColor, parseTierName } from '../../hooks/useThermalSimulation';

const _v = validateGridPredictor(gridPredictorRaw);
const grid = (_v.data ?? gridPredictorRaw) as unknown as GridPredictor;

interface LivePredictorProps {
  T: number;
  RH: number;
  v: number;
  onInputsChange: (T: number, RH: number, v: number) => void;
  resetValues?: { T: number; RH: number; v: number } | null;
}

export function LivePredictor({ T, RH, v, onInputsChange, resetValues }: LivePredictorProps) {
  const [localT, setLocalT] = useState(T);
  const [localRH, setLocalRH] = useState(RH);
  const [localV, setLocalV] = useState(v);
  const [strT, setStrT] = useState(String(T));
  const [strRH, setStrRH] = useState(String(RH));
  const [strV, setStrV] = useState(String(v));

  // Sync when parent changes (selected city/event)
  useEffect(() => {
    setLocalT(T);
    setLocalRH(RH);
    setLocalV(v);
    setStrT(String(T));
    setStrRH(String(RH));
    setStrV(String(v));
  }, [T, RH, v]);

  // (Reset is triggered by the button; sync on parent change handles city/event switches)

  const prediction: GridPrediction = predict(grid, localT, localRH, localV);
  const tierNum = parseTierName(prediction.tier);
  const tierColor = getRiskColor(tierNum);

  const handleT = useCallback((val: number) => {
    const clamped = Math.max(20, Math.min(50, val));
    setLocalT(clamped);
    onInputsChange(clamped, localRH, localV);
  }, [localRH, localV, onInputsChange]);

  const handleRH = useCallback((val: number) => {
    const clamped = Math.max(5, Math.min(100, val));
    setLocalRH(clamped);
    onInputsChange(localT, clamped, localV);
  }, [localT, localV, onInputsChange]);

  const handleV = useCallback((val: number) => {
    const clamped = Math.max(0, Math.min(10, val));
    setLocalV(clamped);
    onInputsChange(localT, localRH, clamped);
  }, [localT, localRH, onInputsChange]);

  const physics: PhysicsOutput = prediction.physics;

  return (
    <div className="bg-surface-1 border border-hairline rounded-panel p-6 space-y-6">
      <h2 className="text-[18px] font-semibold tracking-[-0.2px] text-ink">
        Live Predictor (lookup-based)
      </h2>

      {/* Temperature */}
      <div className="space-y-2">
        <div className="flex items-baseline justify-between">
          <label className="text-[14px] text-ink-muted">Temperature (°C)</label>
          <div className="font-mono text-[16px] tabular-nums text-ink">
            <NumberFlow value={localT} format={{ maximumFractionDigits: 1 }} />
          </div>
        </div>
        <div className="flex gap-2">
          <input type="range" min={20} max={50} step={1} value={localT}
            onChange={(e) => handleT(parseFloat(e.target.value))}
            className="flex-1 h-2 bg-surface-2 rounded appearance-none cursor-pointer slider-thumb" />
          <input type="number" min={20} max={50} step={1} value={strT}
            onChange={(e) => {
              setStrT(e.target.value);
              const n = parseFloat(e.target.value);
              if (!isNaN(n)) handleT(n);
            }}
            className="w-20 bg-surface-2 border border-hairline rounded px-2 py-1 text-[13px] font-mono text-ink" />
        </div>
      </div>

      {/* Humidity */}
      <div className="space-y-2">
        <div className="flex items-baseline justify-between">
          <label className="text-[14px] text-ink-muted">Humidity (%)</label>
          <div className="font-mono text-[16px] tabular-nums text-ink">
            <NumberFlow value={localRH} format={{ maximumFractionDigits: 0 }} />
          </div>
        </div>
        <div className="flex gap-2">
          <input type="range" min={5} max={100} step={5} value={localRH}
            onChange={(e) => handleRH(parseFloat(e.target.value))}
            className="flex-1 h-2 bg-surface-2 rounded appearance-none cursor-pointer slider-thumb" />
          <input type="number" min={5} max={100} step={5} value={strRH}
            onChange={(e) => {
              setStrRH(e.target.value);
              const n = parseFloat(e.target.value);
              if (!isNaN(n)) handleRH(n);
            }}
            className="w-20 bg-surface-2 border border-hairline rounded px-2 py-1 text-[13px] font-mono text-ink" />
        </div>
      </div>

      {/* Wind */}
      <div className="space-y-2">
        <div className="flex items-baseline justify-between">
          <label className="text-[14px] text-ink-muted">Wind (m/s)</label>
          <div className="font-mono text-[16px] tabular-nums text-ink">
            <NumberFlow value={localV} format={{ maximumFractionDigits: 1 }} />
          </div>
        </div>
        <div className="flex gap-2">
          <input type="range" min={0} max={10} step={0.5} value={localV}
            onChange={(e) => handleV(parseFloat(e.target.value))}
            className="flex-1 h-2 bg-surface-2 rounded appearance-none cursor-pointer slider-thumb" />
          <input type="number" min={0} max={10} step={0.5} value={strV}
            onChange={(e) => {
              setStrV(e.target.value);
              const n = parseFloat(e.target.value);
              if (!isNaN(n)) handleV(n);
            }}
            className="w-20 bg-surface-2 border border-hairline rounded px-2 py-1 text-[13px] font-mono text-ink" />
        </div>
      </div>

      {/* Reset to selected event */}
      {resetValues && (
        <button
          onClick={() => {
            setLocalT(resetValues.T);
            setLocalRH(resetValues.RH);
            setLocalV(resetValues.v);
            setStrT(String(resetValues.T));
            setStrRH(String(resetValues.RH));
            setStrV(String(resetValues.v));
            onInputsChange(resetValues.T, resetValues.RH, resetValues.v);
          }}
          className="px-3 py-1.5 bg-accent-deep text-ink rounded-md text-[13px] font-medium hover:opacity-90 transition-opacity"
        >
          Reset to selected event
        </button>
      )}

      {/* Clamped notice */}
      {prediction.clamped && (
        <div className="text-[12px] text-risk-3 bg-risk-3/10 border border-risk-3/40 rounded-md px-3 py-2">
          Inputs clamped to grid range.
        </div>
      )}

      {/* Outputs */}
      <div className="pt-4 border-t border-hairline space-y-3">
        <div className="flex items-baseline justify-between">
          <span className="text-[14px] text-ink-muted">Risk score</span>
          <span className="font-mono text-[24px] tabular-nums text-ink">
            <NumberFlow value={prediction.score} format={{ maximumFractionDigits: 2 }} />
          </span>
        </div>
        <div className="flex items-baseline justify-between">
          <span className="text-[14px] text-ink-muted">Alert probability</span>
          <span className="font-mono text-[16px] tabular-nums text-ink">
            <NumberFlow value={prediction.prob * 100} format={{ maximumFractionDigits: 1 }} />%
          </span>
        </div>
        <div className="flex items-baseline justify-between">
          <span className="text-[14px] text-ink-muted">Tier</span>
          <span className="px-3 py-1 rounded text-[12px] font-semibold text-canvas" style={{ backgroundColor: tierColor }}>
            {prediction.tier}
          </span>
        </div>
        <div className="text-[12px] text-ink-muted leading-relaxed">
          {prediction.policy}
        </div>
        <div className="text-[11px] text-ink-muted">
          Apparent-temperature tier (approx.): <span className="font-semibold">{prediction.atTier}</span>
        </div>
      </div>

      {/* Derived physics */}
      <div className="pt-4 border-t border-hairline">
        <h3 className="text-[13px] font-semibold text-ink-muted mb-3">Derived physics</h3>
        <div className="grid grid-cols-2 gap-2">
          <PhysicsBadge label="Vapor Pressure" value={physics.Vapor_Press_hPa} unit="hPa" digits={1} />
          <PhysicsBadge label="Steadman AT" value={physics.Steadman_AT} unit="°C" digits={1} />
          <PhysicsBadge label="Stagnation Index" value={physics.Stagnation_Idx} unit="" digits={1} />
          <PhysicsBadge label="Loo Reversal" value={physics.Loo_Reversal} unit="" digits={2} />
        </div>
      </div>

      {/* Assumption note */}
      <div className="text-[11px] text-ink-muted italic">
        lookup-based prediction from the trained model; assumes yesterday and 3-day mean temperature equal today's
      </div>

      {/* Interpolation error */}
      <div className="text-[10px] text-ink-muted">
        Lookup approximation error: mean {prediction.interpolationError.mean.toFixed(3)}, p95 {prediction.interpolationError.p95.toFixed(3)}, max {prediction.interpolationError.max.toFixed(3)}
      </div>
    </div>
  );
}

function PhysicsBadge({ label, value, unit, digits }: { label: string; value: number; unit: string; digits: number }) {
  return (
    <div className="bg-surface-2 border border-hairline rounded-md px-3 py-2">
      <div className="text-[11px] text-ink-muted mb-1">{label}</div>
      <div className="font-mono text-[13px] tabular-nums text-ink">
        <NumberFlow value={value} format={{ maximumFractionDigits: digits }} />
        {unit && <span className="ml-1 text-ink-muted">{unit}</span>}
      </div>
    </div>
  );
}