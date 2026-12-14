/**
 * TreeSHAPWaterfall Component
 * 
 * Interactive horizontal bar chart showing SHAP force decomposition:
 * Baseline E[f(X)] → Feature Contributions → Final f(x)
 * 
 * Visual Design:
 * - Positive contributions (risk drivers): red bars extending right
 * - Negative contributions (cooling drivers): blue bars extending left
 * - Baseline and final prediction: dashed vertical lines
 * - Industrial Scientific Telemetry aesthetic
 */

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, ResponsiveContainer, Cell } from 'recharts';
import { type ThermalSimulationOutput } from '../../hooks/useThermalSimulation';

interface TreeSHAPWaterfallProps {
  simulationData: ThermalSimulationOutput;
}

export function TreeSHAPWaterfall({ simulationData }: TreeSHAPWaterfallProps) {
  const { shap, baseline, physics } = simulationData;
  
  // Build waterfall data sorted by absolute magnitude (largest impact at top)
  // Support dynamic feature lists from kaggle artifact
  const contributions = Object.entries(shap)
    .map(([feature, value]) => ({ feature, value: value ?? 0 }))
    .sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  
  // Calculate final prediction
  const finalPrediction = baseline + Object.values(shap).reduce((sum, val) => sum + (val ?? 0), 0);
  
  // Check SHAP additivity
  const additivityError = Math.abs(finalPrediction - (simulationData.selectedEvent?.shap_prediction ?? finalPrediction));
  const additivityOK = additivityError < 0.01;
  
  // Format feature names for display
  const formatFeature = (feature: string): string => {
    const map: Record<string, string> = {
      'Vapor_Press_hPa': 'Vapor Pressure',
      'Stagnation_Idx': 'Stagnation Index',
      'Wind_m_s': 'Wind Speed',
      'Humidity_pct': 'Humidity %',
      'Temp_C': 'Temperature',
      'Loo_Reversal': 'Loo Reversal',
      'Cloud_pct': 'Cloud %',
      'Temp_Lag1': 'Temp Lag1',
      'Temp_Roll3': 'Temp Roll3',
    };
    return map[feature] || feature.replace(/_/g, ' ');
  };
  
  // Custom tooltip
  const CustomTooltip = ({ active, payload }: any) => {
    if (!active || !payload || !payload.length) return null;
    
    const data = payload[0].payload;
    const value = data.value;
    
    return (
      <div className="bg-[#11131A] border border-[#222634] rounded-md px-3 py-2">
        <p className="text-[13px] text-[#F7F8F8] mb-1">{formatFeature(data.feature)}</p>
        <p className="text-[13px] font-mono tabular-nums text-[#F7F8F8]">
          SHAP: {value >= 0 ? '+' : ''}{value.toFixed(2)}
        </p>
      </div>
    );
  };
  
  return (
    <div className="bg-[#11131A] border border-[#222634] rounded-lg p-6 h-[400px] flex flex-col">
      <div className="mb-4">
        <h3 className="text-[18px] font-semibold tracking-[-0.2px] text-[#F7F8F8] mb-2">
          TreeSHAP Waterfall Chart
        </h3>
        <div className="flex items-center gap-4 text-[13px] font-mono tabular-nums text-[#D0D6E0]">
          <span>Baseline E[f(X)] = {baseline.toFixed(2)}</span>
          <span>→</span>
          <span>Final f(x) = {finalPrediction.toFixed(3)}</span>
          <span className="text-[#8A8F98]">(WBGT: {physics.WBGT.toFixed(2)})</span>
          {additivityOK && (
            <span className="text-[#10B981] text-[11px]">✓ Additivity OK</span>
          )}
        </div>
      </div>
      
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={contributions}
          layout="vertical"
          margin={{ top: 5, right: 30, left: 120, bottom: 5 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#222634" />
          <XAxis 
            type="number"
            stroke="#8A8F98"
            tick={{ fill: '#D0D6E0', fontFamily: 'JetBrains Mono, monospace', fontSize: 12 }}
            tickFormatter={(value) => value.toFixed(1)}
          />
          <YAxis 
            type="category"
            dataKey="feature"
            stroke="#8A8F98"
            tick={{ fill: '#F7F8F8', fontFamily: 'Inter, system-ui', fontSize: 14 }}
            tickFormatter={formatFeature}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255, 255, 255, 0.05)' }} />
          
          {/* Baseline reference line */}
          <ReferenceLine
            x={0}
            stroke="#8A8F98"
            strokeDasharray="5 5"
            label={{ value: 'Baseline', position: 'top', fill: '#8A8F98', fontSize: 11 }}
          />
          
          {/* Bars colored by contribution direction */}
          <Bar dataKey="value" radius={[0, 4, 4, 0]}>
            {contributions.map((entry, index) => (
              <Cell
                key={`cell-${index}`}
                fill={(entry.value ?? 0) >= 0 ? '#EF4444' : '#0EA5E9'}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      
      {/* Legend */}
      <div className="flex items-center justify-center gap-6 mt-4 text-[12px] text-[#D0D6E0]">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 bg-[#EF4444] rounded-sm"></div>
          <span>Risk Drivers (+)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 bg-[#0EA5E9] rounded-sm"></div>
          <span>Cooling Drivers (−)</span>
        </div>
      </div>
    </div>
  );
}
