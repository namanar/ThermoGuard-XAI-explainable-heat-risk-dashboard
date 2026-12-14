/**
 * CouplingHeatmap Component
 * 
 * 2D Non-Linear Coupling Contour Heatmap:
 * Ambient Temp T (26-45°C) vs Wind Speed v (0-8 m/s) at fixed RH
 * 
 * Critical Thresholds:
 * - Vertical dashed line at T = 35°C (Skin Temp Limit: High Wind = Convective Heating)
 * - Horizontal dashed line at v = 1.0 m/s (Stagnation Trap)
 * 
 * Visual Design:
 * - 5-tier WBGT risk palette color-coded grid
 * - Crosshair synchronization with slider position
 * - Industrial Scientific Telemetry aesthetic
 */

import { useMemo } from 'react';
import { ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, ResponsiveContainer, Cell } from 'recharts';
import { type ThermalSimulationOutput, getRiskColor } from '../../hooks/useThermalSimulation';
import { computeThermalPhysics } from '../../engine/thermalPhysics';

interface CouplingHeatmapProps {
  simulationData: ThermalSimulationOutput;
}

export function CouplingHeatmap({ simulationData }: CouplingHeatmapProps) {
  const { inputs } = simulationData;
  const { T, RH, v } = inputs;
  
  // Pre-compute WBGT grid: T (26-45°C) × v (0-8 m/s) at current RH
  const gridData = useMemo(() => {
    const T_min = 26;
    const T_max = 45;
    const T_steps = 20;
    const v_min = 0.0;
    const v_max = 8.0;
    const v_steps = 17;
    
    const data: Array<{ T: number; v: number; WBGT: number; tier: 1 | 2 | 3 | 4 | 5 }> = [];
    
    for (let i = 0; i < T_steps; i++) {
      const T_val = T_min + (i / (T_steps - 1)) * (T_max - T_min);
      for (let j = 0; j < v_steps; j++) {
        const v_val = v_min + (j / (v_steps - 1)) * (v_max - v_min);
        const physics = computeThermalPhysics({ T: T_val, RH, v: v_val });
        data.push({
          T: T_val,
          v: v_val,
          WBGT: physics.WBGT,
          tier: physics.riskTier,
        });
      }
    }
    
    return data;
  }, [RH]);
  
  // Custom tooltip
  const CustomTooltip = ({ active, payload }: any) => {
    if (!active || !payload || !payload.length) return null;
    
    const data = payload[0].payload;
    
    return (
      <div className="bg-[#11131A] border border-[#222634] rounded-md px-3 py-2">
        <p className="text-[13px] text-[#F7F8F8] mb-1">
          T = <span className="font-mono tabular-nums">{data.T.toFixed(1)}°C</span>
        </p>
        <p className="text-[13px] text-[#F7F8F8] mb-1">
          v = <span className="font-mono tabular-nums">{data.v.toFixed(1)} m/s</span>
        </p>
        <p className="text-[13px] text-[#F7F8F8]">
          WBGT = <span className="font-mono tabular-nums">{data.WBGT.toFixed(2)}</span>
        </p>
        <p className="text-[11px] text-[#8A8F98] mt-1">
          Risk Tier {data.tier}
        </p>
      </div>
    );
  };
  
  return (
    <div className="bg-[#11131A] border border-[#222634] rounded-lg p-6 h-[400px] flex flex-col">
      <div className="mb-4">
        <h3 className="text-[18px] font-semibold tracking-[-0.2px] text-[#F7F8F8] mb-2">
          2D Non-Linear Coupling Heatmap
        </h3>
        <p className="text-[13px] text-[#D0D6E0]">
          T (26-45°C) vs Wind Speed v (0-8 m/s) at <span className="font-mono tabular-nums">{RH}%</span> RH
        </p>
      </div>
      
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 5, right: 30, left: 50, bottom: 25 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#222634" />
          <XAxis
            type="number"
            dataKey="T"
            domain={[26, 45]}
            stroke="#8A8F98"
            tick={{ fill: '#D0D6E0', fontFamily: 'JetBrains Mono, monospace', fontSize: 12 }}
            label={{ value: 'Ambient Temperature (°C)', position: 'bottom', fill: '#F7F8F8', fontSize: 13, offset: 10 }}
          />
          <YAxis
            type="number"
            dataKey="v"
            domain={[0, 8]}
            stroke="#8A8F98"
            tick={{ fill: '#D0D6E0', fontFamily: 'JetBrains Mono, monospace', fontSize: 12 }}
            label={{ value: 'Wind Speed (m/s)', angle: -90, position: 'insideLeft', fill: '#F7F8F8', fontSize: 13 }}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ strokeDasharray: '3 3' }} />
          
          {/* Critical threshold: Skin Temp Limit at T = 35°C */}
          <ReferenceLine
            x={35}
            stroke="#F59E0B"
            strokeDasharray="5 5"
            strokeWidth={2}
            label={{ value: 'T=35°C Skin Limit', position: 'top', fill: '#F59E0B', fontSize: 11 }}
          />
          
          {/* Critical threshold: Stagnation Trap at v = 1.0 m/s */}
          <ReferenceLine
            y={1.0}
            stroke="#F97316"
            strokeDasharray="5 5"
            strokeWidth={2}
            label={{ value: 'v=1.0 m/s Stagnation', position: 'right', fill: '#F97316', fontSize: 11 }}
          />
          
          {/* Current slider position crosshair */}
          <ReferenceLine
            x={T}
            stroke="#FFFFFF"
            strokeDasharray="3 3"
            strokeOpacity={0.6}
          />
          <ReferenceLine
            y={v}
            stroke="#FFFFFF"
            strokeDasharray="3 3"
            strokeOpacity={0.6}
          />
          
          {/* Grid cells colored by risk tier */}
          <Scatter data={gridData} shape="square">
            {gridData.map((entry, index) => (
              <Cell
                key={`cell-${index}`}
                fill={getRiskColor(entry.tier)}
                opacity={0.7}
              />
            ))}
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
      
      {/* Legend */}
      <div className="flex items-center justify-center gap-4 mt-4 text-[11px] text-[#D0D6E0]">
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 bg-[#10B981] rounded-sm"></div>
          <span>Safe</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 bg-[#F59E0B] rounded-sm"></div>
          <span>Caution</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 bg-[#F97316] rounded-sm"></div>
          <span>Extreme</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 bg-[#EF4444] rounded-sm"></div>
          <span>Danger</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 bg-[#F43F5E] rounded-sm"></div>
          <span>Deadly</span>
        </div>
      </div>
    </div>
  );
}
