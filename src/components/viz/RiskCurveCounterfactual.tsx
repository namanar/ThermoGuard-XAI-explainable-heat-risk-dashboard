/**
 * Risk-vs-Temperature Curve + Counterfactual What-If Panel
 */

import { useState, useMemo } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { predict, counterfactual } from '../../engine/gridPredictor';
import gridPredictorRaw from '../../data/grid_predictor.json';
import { validateGridPredictor } from '../../engine/dataLoader';
import type { GridPredictor } from '../../types/gridPredictor';
import type { ThermalSimulationOutput } from '../../hooks/useThermalSimulation';

const _v = validateGridPredictor(gridPredictorRaw);
const grid = (_v.data ?? gridPredictorRaw) as unknown as GridPredictor;

interface Props {
  simulationData: ThermalSimulationOutput;
}

export function RiskCurveCounterfactual({ simulationData }: Props) {
  const { inputs } = simulationData;
  const { T, RH, v } = inputs;

  // Risk-vs-T curve at current RH and wind
  const curveData = useMemo(() => {
    const Tarr = grid.axes.Temp_C;
    return Tarr.map((t) => ({ T: t, score: predict(grid, t, RH, v).score }));
  }, [RH, v]);

  // Counterfactual state
  const [dT, setDdT] = useState(0);
  const [dRH, setDRH] = useState(0);
  const [dv, setDV] = useState(0);

  const cf = useMemo(() => {
    const adjusted = { T: T + dT, RH: RH + dRH, v: v + dv };
    const base = { T, RH, v };
    return counterfactual(grid, base, adjusted);
  }, [T, RH, v, dT, dRH, dv]);

  return (
    <div className="bg-surface border border-border rounded-lg p-6 space-y-6">
      <div>
        <h3 className="text-[18px] font-semibold tracking-[-0.2px] text-ink mb-2">
          Risk vs Temperature (current humidity & wind)
        </h3>
        <div className="h-[220px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={curveData} margin={{ top: 5, right: 20, left: 60, bottom: 25 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#24506A" />
              <XAxis dataKey="T" stroke="#A9BDC8" tick={{ fill: '#A9BDC8', fontSize: 11 }} label={{ value: 'Temperature (°C)', position: 'bottom', fill: '#F5EEDD', fontSize: 11 }} />
              <YAxis stroke="#A9BDC8" tick={{ fill: '#A9BDC8', fontSize: 11 }} label={{ value: 'Risk score', angle: -90, position: 'insideLeft', fill: '#F5EEDD', fontSize: 11 }} />
              <Tooltip contentStyle={{ background: '#102B3A', border: '1px solid #24506A', borderRadius: 6, fontSize: 12 }} />
              <ReferenceLine x={T} stroke="#F5EEDD" strokeDasharray="3 3" />
              <Line type="monotone" dataKey="score" stroke="#EE7050" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div>
        <h3 className="text-[18px] font-semibold tracking-[-0.2px] text-ink mb-2">
          Counterfactual (what-if on inputs)
        </h3>
        <div className="grid grid-cols-3 gap-3 mb-3">
          <div>
            <label className="text-[12px] text-ink-muted">ΔT (°C)</label>
            <input type="number" step={1} value={dT} onChange={(e) => setDdT(parseFloat(e.target.value) || 0)}
              className="w-full bg-surface-2 border border-hairline rounded px-2 py-1 text-[13px] font-mono text-ink" />
          </div>
          <div>
            <label className="text-[12px] text-ink-muted">ΔRH (%)</label>
            <input type="number" step={5} value={dRH} onChange={(e) => setDRH(parseFloat(e.target.value) || 0)}
              className="w-full bg-surface-2 border border-hairline rounded px-2 py-1 text-[13px] font-mono text-ink" />
          </div>
          <div>
            <label className="text-[12px] text-ink-muted">ΔWind (m/s)</label>
            <input type="number" step={0.5} value={dv} onChange={(e) => setDV(parseFloat(e.target.value) || 0)}
              className="w-full bg-surface-2 border border-hairline rounded px-2 py-1 text-[13px] font-mono text-ink" />
          </div>
        </div>
        <div className="space-y-1 text-[13px] text-ink-muted">
          <div>Base score: <span className="font-mono text-ink">{cf.base.score.toFixed(2)}</span> → Adjusted: <span className="font-mono text-ink">{cf.adjusted.score.toFixed(2)}</span></div>
          <div>Delta: <span className="font-mono text-ink">{cf.deltaScore >= 0 ? '+' : ''}{cf.deltaScore.toFixed(2)}</span></div>
          <div>Tier: {cf.tierChange}</div>
          <div>Policy: {cf.policyChange}</div>
        </div>
      </div>
    </div>
  );
}