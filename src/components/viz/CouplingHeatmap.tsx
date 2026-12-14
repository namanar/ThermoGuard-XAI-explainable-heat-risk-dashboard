/**
 * CouplingHeatmap Component
 *
 * 2D Coupling: Temperature (20-50°C) vs Wind (0-10 m/s) at a selectable RH.
 * Built from grid_predictor.json via the heatmap() helper.
 * Dashed reference lines at v=1.0 m/s (stagnation trap) and T=35°C (skin temp limit).
 * Legend uses the model's tier names.
 */

import { useState, useMemo, useEffect } from 'react';
import { heatmap } from '../../engine/gridPredictor';
import gridPredictorRaw from '../../data/grid_predictor.json';
import { validateGridPredictor } from '../../engine/dataLoader';
import type { GridPredictor } from '../../types/gridPredictor';
import { getRiskColor } from '../../hooks/useThermalSimulation';

const _v = validateGridPredictor(gridPredictorRaw);
const grid = (_v.data ?? gridPredictorRaw) as unknown as GridPredictor;

interface CouplingHeatmapProps {
  simulationData: { inputs: { T: number; RH: number; v: number } };
}

export function CouplingHeatmap({ simulationData }: CouplingHeatmapProps) {
  const [rh, setRh] = useState(simulationData.inputs.RH);
  useEffect(() => { setRh(simulationData.inputs.RH); }, [simulationData.inputs.RH]);
  const Tarr = grid.axes.Temp_C;
  const Warr = grid.axes.Wind_m_s;
  const RHarr = grid.axes.Humidity_pct;

  // Snap rh to nearest grid RH
  const snappedRh = useMemo(() => {
    let best: number = RHarr[0] as number;
    let bestD = Infinity;
    for (const r of RHarr) {
      if (Math.abs(r - rh) < bestD) { bestD = Math.abs(r - rh); best = r; }
    }
    return best;
  }, [rh, RHarr]);

  const matrix = useMemo(() => heatmap(grid, snappedRh), [snappedRh]);

  // Tier for each cell
  const cellTier = (score: number): number => {
    const thr = grid.tier_thresholds_score_relative;
    let idx = 0;
    for (let k = 0; k < thr.length; k++) if (score >= (thr[k] as number)) idx = k + 1;
    if (idx > 4) idx = 4;
    return idx;
  };

  // Reference line positions (as % of grid)
  const tIdx = Tarr.indexOf(35);
  const tIndex35 = tIdx >= 0 ? tIdx : Math.round((35 - (Tarr[0] as number)) / ((Tarr[1] as number) - (Tarr[0] as number)));
  const vIdx = Warr.indexOf(1.0);
  const vIndex1 = vIdx >= 0 ? vIdx : Math.round((1.0 - (Warr[0] as number)) / ((Warr[1] as number) - (Warr[0] as number)));
  const tPct = (tIndex35 / (Tarr.length - 1)) * 100;
  const vPct = (vIndex1 / (Warr.length - 1)) * 100;

  return (
    <div className="bg-surface border border-border rounded-lg p-6 h-[440px] flex flex-col">
      <div className="mb-3 flex items-center justify-between gap-4">
        <div>
          <h3 className="text-[18px] font-semibold tracking-[-0.2px] text-ink mb-1">
            2D Coupling Heatmap
          </h3>
          <p className="text-[13px] text-ink-muted">
            T (20-50°C) vs Wind (0-10 m/s) at <span className="font-mono tabular-nums">{snappedRh}%</span> RH
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-[12px] text-ink-muted">RH</label>
          <select
            value={snappedRh}
            onChange={(e) => setRh(parseFloat(e.target.value))}
            className="bg-canvas border border-hairline rounded-md px-2 py-1 text-[12px] text-ink"
          >
            {RHarr.map((r) => (
              <option key={r} value={r}>{r}%</option>
            ))}
          </select>
        </div>
      </div>

      <div className="relative flex-1 min-h-0 ml-8 mb-6">
        {/* Left axis: wind labels */}
        <div className="absolute -left-8 top-0 bottom-0 flex flex-col justify-between text-[9px] text-ink-muted font-mono">
          {Warr.filter((_,i) => i % 4 === 0).map((w) => (
            <span key={w}>{w.toFixed(0)}</span>
          ))}
        </div>
        {/* Bottom axis: temp labels */}
        <div className="absolute left-0 right-0 -bottom-5 flex justify-between text-[9px] text-ink-muted font-mono">
          {Tarr.filter((_,i) => i % 5 === 0).map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
        {/* Axis titles */}
        <div className="absolute -bottom-12 left-1/2 -translate-x-1/2 text-[10px] text-ink-muted">Temperature (°C)</div>
        <div className="absolute -left-12 top-1/2 -translate-y-1/2 -rotate-90 text-[10px] text-ink-muted whitespace-nowrap">Wind (m/s)</div>
        <div
          className="grid h-full w-full"
          style={{ gridTemplateColumns: `repeat(${Tarr.length}, 1fr)`, gridTemplateRows: `repeat(${Warr.length}, 1fr)` }}
        >
          {Warr.map((vw, vi) =>
            Tarr.map((t, ti) => {
              const score = matrix[ti]?.[vi] ?? 0;
              const tier = cellTier(score);
              return (
                <div
                  key={`${vi}-${ti}`}
                  className="border border-border/30"
                  style={{ backgroundColor: getRiskColor(Math.min(5, Math.max(1, tier + 1)) as 1|2|3|4|5), opacity: 0.85 }}
                  title={`T=${t} v=${vw} score=${score.toFixed(1)}`}
                />
              );
            })
          )}
        </div>
        {/* Reference line: T = 35°C (vertical) */}
        <div
          className="absolute top-0 bottom-0 border-l-2 border-dashed border-risk-2 pointer-events-none"
          style={{ left: `${tPct}%` }}
        >
          <span className="absolute top-1 left-1 text-[10px] text-risk-2 whitespace-nowrap">T=35°C Skin Limit</span>
        </div>
        {/* Reference line: v = 1.0 m/s (horizontal) */}
        <div
          className="absolute left-0 right-0 border-t-2 border-dashed border-risk-3 pointer-events-none"
          style={{ top: `${vPct}%` }}
        >
          <span className="absolute right-1 -top-4 text-[10px] text-risk-3 whitespace-nowrap">v=1.0 m/s Stagnation</span>
        </div>
        {/* Current live point marker */}
        {(() => {
          const T = simulationData.inputs.T;
          const v = simulationData.inputs.v;
          const xPct = ((T - (Tarr[0] as number)) / ((Tarr[Tarr.length-1] as number) - (Tarr[0] as number))) * 100;
          const yPct = ((v - (Warr[0] as number)) / ((Warr[Warr.length-1] as number) - (Warr[0] as number))) * 100;
          return (
            <div
              className="absolute w-3 h-3 rounded-full bg-ink border-2 border-canvas pointer-events-none z-10"
              style={{ left: `calc(${xPct}% - 6px)`, top: `calc(${yPct}% - 6px)` }}
              title={`T=${T} v=${v}`}
            />
          );
        })()}
      </div>

      {/* Legend */}
      <div className="flex items-center justify-center gap-3 mt-3 text-[11px] text-ink-muted flex-wrap">
        {grid.tier_names.map((name, i) => (
          <div key={name} className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: getRiskColor((i + 1) as 1|2|3|4|5) }} />
            <span>{name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}