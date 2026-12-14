/**
 * ModelFlowAnimation
 *
 * Animated, network-style diagram of how the trained model turns inputs into outputs.
 * IMPORTANT: XGBoost and LightGBM are gradient-boosted DECISION TREES, not neural networks.
 * The diagram shows what really happens: each input feature flows into the tree ensembles,
 * every tree routes the sample down to one leaf, leaf values are summed, and the outputs are
 *   - Risk score  : XGBoost regressor (the model TreeSHAP explains)
 *   - Alert prob. : average of the XGBoost and LightGBM classifiers (0.5 / 0.5)
 * Link thickness = |TreeSHAP| of that input for the CURRENT scenario (real model output).
 * Tree shapes are schematic (the exported data does not contain the actual tree structures).
 *
 * Pure SVG + CSS/SMIL animation, no extra dependencies, works offline.
 */

import { useMemo } from 'react';
import { type ThermalSimulationOutput, getRiskColor, parseTierName } from '../../hooks/useThermalSimulation';
import type { GridPredictor } from '../../types/gridPredictor';

interface Props {
  simulationData: ThermalSimulationOutput & { gridPredictor?: GridPredictor };
}

const POS = '#EE7050'; // pushes risk up
const NEG = '#84B3CE'; // pushes risk down

const SHORT: Record<string, string> = {
  Temp_C: 'Temp_C',
  Humidity_pct: 'Humidity_pct',
  Wind_m_s: 'Wind_m_s',
  Vapor_Press_hPa: 'Vapor_Press',
  Stagnation_Idx: 'Stagnation_Idx',
  Loo_Reversal: 'Loo_Reversal',
  Cloud_pct: 'Cloud_pct',
  Temp_Lag1: 'Temp_Lag1',
  Temp_Roll3: 'Temp_Roll3',
};

function fmt(v: number | null | undefined, d = 1): string {
  return typeof v === 'number' && Number.isFinite(v) ? v.toFixed(d) : '—';
}

function prefersReducedMotion(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

// Schematic mini tree: root -> 2 nodes -> 4 leaves, with one highlighted root-to-leaf path
function MiniTree({ x, y, leaf, delay, label }: { x: number; y: number; leaf: number; delay: number; label?: string }) {
  const leaves = [5, 15, 25, 35];
  const mid = leaf < 2 ? 10 : 30;
  const path = `M20,4 L${mid},16 L${leaves[leaf]},30`;
  return (
    <g transform={`translate(${x},${y})`} aria-hidden="true">
      <g stroke="var(--border)" strokeWidth="1" fill="none">
        <path d="M20,4 L10,16 M20,4 L30,16 M10,16 L5,30 M10,16 L15,30 M30,16 L25,30 M30,16 L35,30" />
      </g>
      <circle cx="20" cy="4" r="2.6" style={{ fill: 'var(--text-muted)' }} />
      <circle cx="10" cy="16" r="2.2" style={{ fill: 'var(--text-muted)' }} />
      <circle cx="30" cy="16" r="2.2" style={{ fill: 'var(--text-muted)' }} />
      {leaves.map((lx, i) => (
        <circle key={i} cx={lx} cy="30" r="2.4" style={{ fill: i === leaf ? 'var(--accent)' : 'var(--surface-2)', stroke: 'var(--border)' }} strokeWidth="0.8" />
      ))}
      <path
        className="mfa-walk"
        d={path}
        fill="none"
        style={{ stroke: 'var(--accent)', animationDelay: `${delay}s` }}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {label && <text x="20" y="46" textAnchor="middle" fontSize="8" style={{ fill: 'var(--text-muted)' }}>{label}</text>}
    </g>
  );
}

export function ModelFlowAnimation({ simulationData }: Props) {
  const { shap, score, prob, mode, selectedEvent, inputs, physics, riskTierLabel, baseline } = simulationData;
  const reduce = useMemo(prefersReducedMotion, []);

  const features = useMemo(() => Object.keys(shap || {}), [shap]);

  // Feature values: stored event has all of them; live mode derives them (lag/roll assumed = T)
  const values: Record<string, number | null> = useMemo(() => {
    const out: Record<string, number | null> = {};
    const ev = (selectedEvent?.inputs || selectedEvent?.raw_inputs || {}) as Record<string, number>;
    const cloud = simulationData.gridPredictor?.assumptions?.Cloud_pct;
    for (const f of features) {
      if (mode === 'event' && typeof ev[f] === 'number') { out[f] = ev[f]; continue; }
      switch (f) {
        case 'Temp_C': out[f] = inputs.T; break;
        case 'Humidity_pct': out[f] = inputs.RH; break;
        case 'Wind_m_s': out[f] = inputs.v; break;
        case 'Vapor_Press_hPa': out[f] = physics?.Vapor_Press_hPa ?? null; break;
        case 'Stagnation_Idx': out[f] = physics?.Stagnation_Idx ?? null; break;
        case 'Loo_Reversal': out[f] = physics?.Loo_Reversal ?? null; break;
        case 'Temp_Lag1':
        case 'Temp_Roll3': out[f] = inputs.T; break;
        case 'Cloud_pct': out[f] = typeof cloud === 'number' ? cloud : null; break;
        default: out[f] = null;
      }
    }
    return out;
  }, [features, mode, selectedEvent, inputs, physics, simulationData.gridPredictor]);

  const maxAbs = Math.max(1e-9, ...features.map((f) => Math.abs(shap[f] ?? 0)));
  const tierName = riskTierLabel || 'Normal';
  const tierColor = getRiskColor(parseTierName(tierName));

  // ---- geometry ----
  const W = 840, H = 430;
  const inX = 185;                       // input node x
  const n = Math.max(1, features.length);
  const yIn = (i: number) => 50 + (n === 1 ? 170 : (i * 340) / (n - 1));
  const XG = { x: 340, y: 40, w: 180, h: 160 };
  const LG = { x: 340, y: 230, w: 180, h: 160 };
  const tgt = (blk: { y: number; h: number }, i: number) => blk.y + 15 + (n === 1 ? 65 : (i * (blk.h - 30)) / (n - 1));

  const edges = features.map((f, i) => {
    const s = shap[f] ?? 0;
    const frac = Math.abs(s) / maxAbs;
    const y0 = yIn(i);
    const yx = tgt(XG, i);
    const yl = tgt(LG, i);
    return {
      f, s, frac, y0,
      dx: `M${inX + 10},${y0} C${inX + 100},${y0} ${XG.x - 90},${yx} ${XG.x},${yx}`,
      dl: `M${inX + 10},${y0} C${inX + 100},${y0} ${LG.x - 90},${yl} ${LG.x},${yl}`,
      color: s >= 0 ? POS : NEG,
    };
  });

  const outEdges = [
    { id: 'mfa-o1', d: `M${XG.x + XG.w},105 C590,105 600,110 640,112`, color: 'var(--accent)' },
    { id: 'mfa-o2', d: `M${XG.x + XG.w},175 C560,175 560,285 592,296`, color: 'var(--accent)' },
    { id: 'mfa-o3', d: `M${LG.x + LG.w},320 C560,320 565,310 592,306`, color: 'var(--accent)' },
    { id: 'mfa-o4', d: `M622,301 C645,301 650,302 672,302`, color: 'var(--accent)' },
  ];

  return (
    <div className="bg-surface border border-border rounded-lg p-4 flex-1 min-h-[400px] flex flex-col" data-testid="model-flow">
      <style>{`
        .mfa-walk { stroke-dasharray: 44; stroke-dashoffset: 44; animation: mfa-walk 3.2s ease-in-out infinite; }
        @keyframes mfa-walk {
          0% { stroke-dashoffset: 44; opacity: .15; }
          35% { stroke-dashoffset: 0; opacity: 1; }
          80% { stroke-dashoffset: 0; opacity: 1; }
          100% { stroke-dashoffset: 0; opacity: 0; }
        }
        .mfa-edge { transition: stroke-width .35s ease, opacity .35s ease, stroke .35s ease; }
        .mfa-glow { animation: mfa-glow 2.4s ease-in-out infinite; }
        @keyframes mfa-glow { 0%,100% { opacity: .55; } 50% { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) {
          .mfa-walk { animation: none; stroke-dashoffset: 0; opacity: .9; }
          .mfa-glow { animation: none; opacity: 1; }
        }
      `}</style>

      <div className="mb-2">
        <h3 className="text-[16px] font-semibold tracking-[-0.2px] text-ink">How the model computes this</h3>
        <p className="text-[12px] text-ink-muted">
          Inputs flow through boosted decision trees (XGBoost and LightGBM). Link thickness = how strongly each input moves this prediction (|TreeSHAP|).
        </p>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full flex-1 min-h-0"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={`Model flow: ${features.length} input features go through XGBoost and LightGBM tree ensembles to a risk score of ${fmt(score, 1)} (${tierName}) and an alert probability of ${fmt(prob * 100, 0)} percent`}
      >
        {/* stage titles */}
        <g fontSize="10" letterSpacing="1.2" style={{ fill: 'var(--text-muted)' }}>
          <text x="110" y="16" textAnchor="middle">INPUT FEATURES</text>
          <text x="430" y="16" textAnchor="middle">BOOSTED TREES</text>
          <text x="735" y="16" textAnchor="middle">OUTPUT</text>
        </g>

        {/* input -> tree links */}
        <g fill="none">
          {edges.map((e, i) => (
            <g key={e.f}>
              <path id={`mfa-x-${i}`} d={e.dx} className="mfa-edge" stroke={e.color}
                strokeWidth={0.6 + 3.4 * e.frac} opacity={0.2 + 0.6 * e.frac} />
              <path id={`mfa-l-${i}`} d={e.dl} className="mfa-edge" stroke={e.color}
                strokeWidth={0.6 + 3.4 * e.frac} opacity={0.2 + 0.6 * e.frac} />
            </g>
          ))}
        </g>

        {/* travelling pulses (skipped when the user prefers reduced motion) */}
        {!reduce && edges.map((e, i) => (e.frac > 0.06 ? (
          <g key={`p-${e.f}`}>
            <circle r={2 + 1.8 * e.frac} fill={e.color}>
              <animateMotion dur={`${2.6 - 1.0 * e.frac}s`} begin={`${(i * 0.23).toFixed(2)}s`} repeatCount="indefinite">
                <mpath href={`#mfa-x-${i}`} />
              </animateMotion>
            </circle>
            <circle r={2 + 1.8 * e.frac} fill={e.color}>
              <animateMotion dur={`${2.6 - 1.0 * e.frac}s`} begin={`${(i * 0.23 + 0.4).toFixed(2)}s`} repeatCount="indefinite">
                <mpath href={`#mfa-l-${i}`} />
              </animateMotion>
            </circle>
          </g>
        ) : null))}

        {/* input nodes */}
        {edges.map((e) => (
          <g key={`n-${e.f}`}>
            <circle cx={inX} cy={e.y0} r="9" style={{ fill: 'var(--surface-2)' }} stroke={e.color} strokeWidth="2" opacity={0.55 + 0.45 * e.frac} />
            <circle cx={inX} cy={e.y0} r="3.2" fill={e.color} />
            <text x={inX - 66} y={e.y0 + 4} textAnchor="end" fontSize="11" fontFamily="'JetBrains Mono', ui-monospace, monospace" style={{ fill: 'var(--text)' }}>
              {SHORT[e.f] ?? e.f}
            </text>
            <text x={inX - 16} y={e.y0 + 4} textAnchor="end" fontSize="11" fontFamily="'JetBrains Mono', ui-monospace, monospace" style={{ fill: 'var(--text-muted)' }}>
              {fmt(values[e.f], 1)}
            </text>
          </g>
        ))}

        {/* XGBoost block */}
        <g>
          <rect x={XG.x} y={XG.y} width={XG.w} height={XG.h} rx="10" style={{ fill: 'var(--canvas)', stroke: 'var(--accent)' }} strokeWidth="1.2" />
          <text x={XG.x + XG.w / 2} y={XG.y + 20} textAnchor="middle" fontSize="13" fontWeight="600" style={{ fill: 'var(--text)' }}>XGBoost</text>
          <MiniTree x={XG.x + 12} y={XG.y + 34} leaf={1} delay={0} />
          <MiniTree x={XG.x + 70} y={XG.y + 34} leaf={2} delay={0.5} />
          <MiniTree x={XG.x + 128} y={XG.y + 34} leaf={0} delay={1.0} />
          <text x={XG.x + XG.w / 2} y={XG.y + 98} textAnchor="middle" fontSize="10" style={{ fill: 'var(--text-muted)' }}>250 trees · depth ≤ 5 · level-wise</text>
          <text x={XG.x + XG.w / 2} y={XG.y + 116} textAnchor="middle" fontSize="10" style={{ fill: 'var(--text-muted)' }}>each tree: input → one leaf</text>
          <text x={XG.x + XG.w / 2} y={XG.y + 134} textAnchor="middle" fontSize="10" style={{ fill: 'var(--text-muted)' }}>leaf values are summed</text>
          <text x={XG.x + XG.w / 2} y={XG.y + 151} textAnchor="middle" fontSize="9" style={{ fill: 'var(--accent)' }}>regressor + classifier</text>
        </g>

        {/* LightGBM block */}
        <g>
          <rect x={LG.x} y={LG.y} width={LG.w} height={LG.h} rx="10" style={{ fill: 'var(--canvas)', stroke: 'var(--accent)' }} strokeWidth="1.2" />
          <text x={LG.x + LG.w / 2} y={LG.y + 20} textAnchor="middle" fontSize="13" fontWeight="600" style={{ fill: 'var(--text)' }}>LightGBM</text>
          <MiniTree x={LG.x + 12} y={LG.y + 34} leaf={3} delay={0.25} />
          <MiniTree x={LG.x + 70} y={LG.y + 34} leaf={0} delay={0.75} />
          <MiniTree x={LG.x + 128} y={LG.y + 34} leaf={2} delay={1.25} />
          <text x={LG.x + LG.w / 2} y={LG.y + 98} textAnchor="middle" fontSize="10" style={{ fill: 'var(--text-muted)' }}>250 trees · depth ≤ 5 · leaf-wise</text>
          <text x={LG.x + LG.w / 2} y={LG.y + 116} textAnchor="middle" fontSize="10" style={{ fill: 'var(--text-muted)' }}>each tree: input → one leaf</text>
          <text x={LG.x + LG.w / 2} y={LG.y + 134} textAnchor="middle" fontSize="10" style={{ fill: 'var(--text-muted)' }}>leaf values are summed</text>
          <text x={LG.x + LG.w / 2} y={LG.y + 151} textAnchor="middle" fontSize="9" style={{ fill: 'var(--accent)' }}>classifier</text>
        </g>

        {/* tree -> output links */}
        <g fill="none" strokeWidth="2.2" opacity="0.8">
          {outEdges.map((o) => (<path key={o.id} id={o.id} d={o.d} style={{ stroke: o.color }} />))}
        </g>
        {!reduce && outEdges.map((o, i) => (
          <circle key={`op-${o.id}`} r="3.2" style={{ fill: 'var(--text)' }}>
            <animateMotion dur="1.8s" begin={`${(i * 0.3).toFixed(1)}s`} repeatCount="indefinite">
              <mpath href={`#${o.id}`} />
            </animateMotion>
          </circle>
        ))}

        {/* blend node */}
        <g>
          <circle cx="607" cy="301" r="16" style={{ fill: 'var(--surface-2)', stroke: 'var(--accent)' }} strokeWidth="1.5" className="mfa-glow" />
          <text x="607" y="305" textAnchor="middle" fontSize="11" fontWeight="600" style={{ fill: 'var(--text)' }}>avg</text>
          <text x="607" y="330" textAnchor="middle" fontSize="9" style={{ fill: 'var(--text-muted)' }}>0.5 · XGB + 0.5 · LGBM</text>
        </g>

        {/* risk score output */}
        <g>
          <rect x="640" y="62" width="190" height="112" rx="10" style={{ fill: 'var(--canvas)' }} stroke={tierColor} strokeWidth="1.6" />
          <text x="735" y="80" textAnchor="middle" fontSize="10" style={{ fill: 'var(--text-muted)' }}>Risk score (XGBoost regressor)</text>
          <text x="735" y="118" textAnchor="middle" fontSize="34" fontWeight="700" fontFamily="'JetBrains Mono', ui-monospace, monospace" style={{ fill: 'var(--text)' }}>{fmt(score, 1)}</text>
          <rect x="680" y="130" width="110" height="26" rx="6" fill={tierColor} />
          <text x="735" y="147" textAnchor="middle" fontSize="12" fontWeight="600" style={{ fill: 'var(--canvas)' }}>{tierName}</text>
          <text x="735" y="169" textAnchor="middle" fontSize="9" style={{ fill: 'var(--text-muted)' }}>baseline {fmt(baseline, 1)} + Σ SHAP</text>
        </g>

        {/* alert probability output */}
        <g>
          <rect x="672" y="262" width="158" height="82" rx="10" style={{ fill: 'var(--canvas)', stroke: 'var(--accent)' }} strokeWidth="1.4" />
          <text x="751" y="281" textAnchor="middle" fontSize="10" style={{ fill: 'var(--text-muted)' }}>Alert probability</text>
          <text x="751" y="316" textAnchor="middle" fontSize="26" fontWeight="700" fontFamily="'JetBrains Mono', ui-monospace, monospace" style={{ fill: 'var(--text)' }}>{fmt(prob * 100, 1)}%</text>
          <text x="751" y="334" textAnchor="middle" fontSize="9" style={{ fill: 'var(--text-muted)' }}>XGB + LGBM classifiers</text>
        </g>

        {/* legend */}
        <g fontSize="10" style={{ fill: 'var(--text-muted)' }}>
          <circle cx="600" cy="392" r="4" fill={POS} /><text x="609" y="396">pushes risk up</text>
          <circle cx="710" cy="392" r="4" fill={NEG} /><text x="719" y="396">pushes risk down</text>
        </g>
      </svg>

      <p className="text-[11px] text-ink-muted mt-2 leading-snug">
        Not a neural network: both models are ensembles of decision trees. Tree shapes are schematic; the numbers, link strengths, score and probability are the model's real outputs for the selected scenario.
      </p>
    </div>
  );
}
