/**
 * TemporalAnomalyTimeline Component
 * 
 * 14-day timeline split at present time t = t₀:
 * - Historical (t ≤ t₀): 7 days of standardized anomaly scores
 * - Present (t = t₀): Large badge with anomaly score + intensity + impact
 * - Future (t > t₀): 7-day projection with 20-member epistemic uncertainty fan
 * 
 * Visual Design:
 * - Historical: solid white line
 * - Future: dashed line with shaded epistemic uncertainty band
 * - Present marker: vertical dashed line at day 7
 * - Industrial Scientific Telemetry aesthetic
 */

import { LineChart, Line, Area, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, ResponsiveContainer } from 'recharts';
import { type ThermalSimulationOutput } from '../../hooks/useThermalSimulation';

interface TemporalAnomalyTimelineProps {
  simulationData: ThermalSimulationOutput;
}

export function TemporalAnomalyTimeline({ simulationData }: TemporalAnomalyTimelineProps) {
  const { anomaly } = simulationData;
  
  // Mock historical time series (t ≤ t₀): 7 days
  const historicalData = [
    { day: 1, anomaly: -0.5 },
    { day: 2, anomaly: -0.3 },
    { day: 3, anomaly: 0.1 },
    { day: 4, anomaly: 0.4 },
    { day: 5, anomaly: 0.8 },
    { day: 6, anomaly: 1.2 },
    { day: 7, anomaly: 1.5 }, // Present time t₀
  ];
  
  // Mock future projection (t > t₀): 7 days with epistemic uncertainty
  const futureData = [
    { day: 7, anomaly: 1.5, lower: 1.0, upper: 2.0 },
    { day: 8, anomaly: 1.8, lower: 1.2, upper: 2.4 },
    { day: 9, anomaly: 2.1, lower: 1.5, upper: 2.7 },
    { day: 10, anomaly: 2.4, lower: 1.8, upper: 3.0 },
    { day: 11, anomaly: 2.7, lower: 2.1, upper: 3.3 },
    { day: 12, anomaly: 3.0, lower: 2.4, upper: 3.6 },
    { day: 13, anomaly: 3.3, lower: 2.7, upper: 3.9 },
    { day: 14, anomaly: 3.6, lower: 3.0, upper: 4.2 },
  ];
  
  // Combine all data points for chart
  const allData = [
    ...historicalData.map(d => ({ ...d, type: 'historical' })),
    ...futureData.slice(1).map(d => ({ ...d, type: 'future' })),
  ];
  
  // Get anomaly intensity label
  const getAnomalyIntensityLabel = (intensity: number): string => {
    if (intensity < 10) return 'Moderate';
    if (intensity < 20) return 'Severe';
    return 'Extreme';
  };
  
  // Get impact estimation label
  const getImpactLabel = (impact: string): string => {
    const map: Record<string, string> = {
      'low': 'Local MUN Alert',
      'medium': 'Regional Emergency',
      'high': 'National Crisis',
      'extreme': 'Catastrophic Crisis',
    };
    return map[impact] || 'Unknown';
  };
  
  // Custom tooltip
  const CustomTooltip = ({ active, payload }: any) => {
    if (!active || !payload || !payload.length) return null;
    
    const data = payload[0].payload;
    
    return (
      <div className="bg-[#11131A] border border-[#222634] rounded-md px-3 py-2">
        <p className="text-[13px] text-[#F7F8F8] mb-1">
          Day {data.day}
        </p>
        <p className="text-[13px] text-[#F7F8F8]">
          Anomaly: <span className="font-mono tabular-nums">{data.anomaly.toFixed(2)}</span>
        </p>
        {data.lower !== undefined && (
          <p className="text-[11px] text-[#8A8F98] mt-1">
            95% CI: [{data.lower.toFixed(1)}, {data.upper.toFixed(1)}]
          </p>
        )}
      </div>
    );
  };
  
  return (
    <div className="bg-[#11131A] border border-[#222634] rounded-lg p-6 h-[280px] flex flex-col">
      <div className="mb-4">
        <h3 className="text-[18px] font-semibold tracking-[-0.2px] text-[#F7F8F8] mb-2">
          Temporal Anomaly Horizon (t ≤ t₀ vs t {'>'} t₀)
        </h3>
        <p className="text-[13px] text-[#D0D6E0]">
          14-day timeline with 20-member epistemic uncertainty fan
        </p>
      </div>
      
      <div className="flex-1 flex gap-4">
        {/* Chart */}
        <div className="flex-1">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={allData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#222634" />
              <XAxis
                dataKey="day"
                stroke="#8A8F98"
                tick={{ fill: '#D0D6E0', fontFamily: 'JetBrains Mono, monospace', fontSize: 11 }}
                label={{ value: 'Day', position: 'insideBottom', fill: '#F7F8F8', fontSize: 12, offset: -5 }}
              />
              <YAxis
                stroke="#8A8F98"
                tick={{ fill: '#D0D6E0', fontFamily: 'JetBrains Mono, monospace', fontSize: 11 }}
                label={{ value: 'Anomaly Score', angle: -90, position: 'insideLeft', fill: '#F7F8F8', fontSize: 12 }}
              />
              <Tooltip content={<CustomTooltip />} />
              
              {/* Present marker at t = t₀ (day 7) */}
              <ReferenceLine
                x={7}
                stroke="#FFFFFF"
                strokeDasharray="5 5"
                strokeWidth={2}
                label={{ value: 't₀', position: 'top', fill: '#FFFFFF', fontSize: 12 }}
              />
              
              {/* Future uncertainty band (epistemic fan) */}
              <Area
                data={futureData}
                dataKey="upper"
                stroke="none"
                fill="rgba(239, 68, 68, 0.2)"
                animationDuration={300}
              />
              <Area
                data={futureData}
                dataKey="lower"
                stroke="none"
                fill="rgba(9, 10, 15, 1)"
                animationDuration={300}
              />
              
              {/* Historical line (solid) */}
              <Line
                data={historicalData}
                type="monotone"
                dataKey="anomaly"
                stroke="#F7F8F8"
                strokeWidth={2}
                dot={{ fill: '#F7F8F8', r: 3 }}
                animationDuration={300}
              />
              
              {/* Future line (dashed) */}
              <Line
                data={futureData}
                type="monotone"
                dataKey="anomaly"
                stroke="#EF4444"
                strokeWidth={2}
                strokeDasharray="5 5"
                dot={{ fill: '#EF4444', r: 3 }}
                animationDuration={300}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
        
        {/* Present badge (t = t₀) */}
        <div className="w-48 bg-[#1A1D26] border-2 border-[#EF4444] rounded-lg p-4 flex flex-col justify-center">
          <div className="text-center mb-3">
            <div className="text-[11px] text-[#8A8F98] uppercase tracking-wider mb-1">
              Present (t = t₀)
            </div>
            <div className="text-[32px] font-mono tabular-nums text-[#F7F8F8] font-bold">
              {anomaly.score.toFixed(2)}
            </div>
            <div className="text-[11px] text-[#D0D6E0]">Anomaly Score</div>
          </div>
          
          <div className="space-y-2 text-[12px]">
            <div className="flex justify-between">
              <span className="text-[#8A8F98]">Intensity:</span>
              <span className="text-[#F7F8F8] font-medium">
                {getAnomalyIntensityLabel(anomaly.intensity)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#8A8F98]">Impact:</span>
              <span className="text-[#EF4444] font-medium">
                {getImpactLabel(anomaly.impact)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
