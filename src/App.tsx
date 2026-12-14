import { useThermalSimulation } from './hooks/useThermalSimulation';
import { Header } from './components/layout/Header';
import { ControlPanel } from './components/layout/ControlPanel';
import { KPIPanel } from './components/layout/KPIPanel';
import { HowToReadNote } from './components/layout/HowToReadNote';
import { TreeSHAPWaterfall, CouplingHeatmap, TemporalAnomalyTimeline, PolicySituationRoom, ModelCredibility } from './components/viz';

function App() {
  const simulationData = useThermalSimulation({
    T: 34.5,
    RH: 82,
    v: 0.3,
  });
  
  const { 
    inputs, 
    physics, 
    updateInputs, 
    loadPreset, 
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
  } = simulationData;

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <Header 
        onPresetSelect={loadPreset}
        cities={cities}
        selectedCity={selectedCity}
        selectedEventIndex={selectedEventIndex}
        cityEvents={cityEvents}
        onCityEventSelect={selectCityEvent}
        artifact={artifact}
      />
      
      <main className="container mx-auto px-6 py-8 space-y-6">
        {/* Top Row: Control Panel + KPI Panel */}
        <div className="grid grid-cols-2 gap-6">
          <ControlPanel
            temperature={inputs.T}
            humidity={inputs.RH}
            windSpeed={inputs.v}
            physics={physics}
            onUpdate={updateInputs}
          />
          <KPIPanel 
            wbgt={physics.WBGT} 
            riskTier={physics.riskTier}
            mode={mode}
            riskTierLabel={riskTierLabel}
            riskTierAbsolute={riskTierAbsolute}
            policyDirective={policyDirective}
          />
        </div>
        
        {/* Middle Row: TreeSHAP Waterfall + 2D Coupling Heatmap */}
        <div className="grid grid-cols-2 gap-6">
          <TreeSHAPWaterfall simulationData={simulationData} />
          <CouplingHeatmap simulationData={simulationData} />
        </div>
        
        {/* Bottom Row: Temporal Anomaly Timeline + Policy Situation Room */}
        <div className="grid grid-cols-2 gap-6">
          <TemporalAnomalyTimeline simulationData={simulationData} />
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
