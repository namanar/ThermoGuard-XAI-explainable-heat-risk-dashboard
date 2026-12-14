import { useState } from 'react';
import { useThermalSimulation } from './hooks/useThermalSimulation';
import { Header } from './components/layout/Header';
import { LivePredictor } from './components/layout/LivePredictor';
import { KPIPanel } from './components/layout/KPIPanel';
import { ArtifactLoaderModal } from './components/layout/ArtifactLoaderModal';
import { HowToReadNote } from './components/layout/HowToReadNote';
import { TreeSHAPWaterfall, CouplingHeatmap, TemporalAnomalyTimeline, PolicySituationRoom, ModelCredibility, RiskCurveCounterfactual, ModelFlowAnimation } from './components/viz';

function App() {
  const [loaderOpen, setLoaderOpen] = useState(false);
  const simulationData = useThermalSimulation({
    T: 34.5,
    RH: 82,
    v: 0.3,
  });
  
  const { 
    inputs, 
    updateInputs, 
    selectCityEvent,
    cities,
    cityEvents,
    selectedCity,
    selectedEventIndex,
    mode,
    riskTierLabel,
    riskTierAbsolute,
    policyDirective,
    artifact,
    selectedEvent,
  } = simulationData;

  // Original inputs of the selected event (for "Reset to selected event")
  const selectedEventInputs = selectedEvent
    ? (selectedEvent.inputs || selectedEvent.raw_inputs || {})
    : {};
  const resetValues = selectedEvent
    ? { T: selectedEventInputs.Temp_C ?? inputs.T, RH: selectedEventInputs.Humidity_pct ?? inputs.RH, v: selectedEventInputs.Wind_m_s ?? inputs.v }
    : null;

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <Header 
        cities={cities}
        selectedCity={selectedCity}
        selectedEventIndex={selectedEventIndex}
        cityEvents={cityEvents}
        onCityEventSelect={selectCityEvent}
        artifact={artifact}
        onCityPeakSelect={(city) => selectCityEvent(city, 0)}
      />
      <div className="container mx-auto px-6 pt-4">
        <button onClick={() => setLoaderOpen(true)} className="px-3 py-1.5 bg-canvas border border-hairline rounded-md text-[13px] text-ink-muted hover:text-ink">
          Load artifacts
        </button>
      </div>
      <ArtifactLoaderModal open={loaderOpen} onClose={() => setLoaderOpen(false)} onLoad={simulationData.loadArtifacts} onReset={simulationData.resetToBundled} />
      
      <main className="container mx-auto px-6 py-8 space-y-6">
        {/* Top Row: Live Predictor + KPI Panel + model flow animation */}
        <div className="grid grid-cols-2 gap-6">
          <LivePredictor
            T={inputs.T}
            RH={inputs.RH}
            v={inputs.v}
            onInputsChange={(t, rh, v) => updateInputs({ T: t, RH: rh, v })}
            resetValues={resetValues}
          />
          <div className="flex flex-col gap-4">
            <KPIPanel 
              score={simulationData.score} 
              riskTierLabel={riskTierLabel}
              riskTierAbsolute={riskTierAbsolute}
              atTier={simulationData.atTier}
              policyDirective={policyDirective}
            />
            {mode === 'event' && selectedEvent && (
              <div className="bg-surface border border-border rounded-panel p-4">
                <div className="text-[12px] text-ink-muted mb-1">Selected event (actual day)</div>
                <div className="font-mono text-[20px] tabular-nums text-ink">
                  {selectedEvent.shap_prediction?.toFixed(2) ?? '—'}
                </div>
                <div className="text-[12px] text-ink-muted">
                  {selectedEvent.risk_tier_relative || selectedEvent.risk_tier} · actual day inputs incl. real yesterday/3-day values
                </div>
              </div>
            )}
            <div className="text-[11px] text-ink-muted italic">
              Live lookup assumes yesterday and 3-day mean temperature equal today's, so it can differ slightly from the actual-day score.
            </div>
            <ModelFlowAnimation simulationData={simulationData} />
          </div>
        </div>
        
        {/* Middle Row: TreeSHAP Waterfall + 2D Coupling Heatmap */}
        <div className="grid grid-cols-2 gap-6">
          <TreeSHAPWaterfall simulationData={simulationData} />
          <CouplingHeatmap simulationData={simulationData} />
        </div>

        {/* Risk Curve + Counterfactual */}
        <RiskCurveCounterfactual simulationData={simulationData} />
        
        {/* Bottom Row: Temporal Anomaly Timeline + Policy Situation Room */}
        <div className="grid grid-cols-2 gap-6">
          <TemporalAnomalyTimeline />
          <PolicySituationRoom simulationData={simulationData} />
        </div>

        {/* Credibility Row: How-to-Read Note + Model Credibility Panel */}
        <div className="grid grid-cols-[1fr_2fr] gap-6 items-start">
          <HowToReadNote
            datasetName={artifact?.dataset_name}
            inferenceLatencyMs={artifact?.metrics?.inference_latency_ms}
          />
          <ModelCredibility artifact={artifact ?? null} />
        </div>
      </main>
    </div>
  );
}

export default App;
