import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';

interface PhaseSpaceCloudLabProps {
  initialPreset?: string;
  externalPaused?: boolean;
}

type RegimeMode = 'liouville_shear' | 'separatrix_brake' | 'feedback_cooling';

interface CloudPreset {
  id: RegimeMode;
  label: string;
  timingShiftS: number;
  feedbackKd: number;
  noiseUm: number;
  latencyS: number;
  caption: string;
}

const PRESETS: CloudPreset[] = [
  {
    id: 'liouville_shear',
    label: 'Open-Loop Harmonic (Liouville 1.000×)',
    timingShiftS: 0,
    feedbackKd: 0,
    noiseUm: 0,
    latencyS: 0,
    caption:
      'Any open-loop gravity schedule obeys Hamilton’s equations (div = 0, det J = 1). Watch the ink cloud twist & shear while its area stays glued to 1.000×.',
  },
  {
    id: 'separatrix_brake',
    label: '2-Pulse Separatrix Brake (B4-W1)',
    timingShiftS: 0,
    feedbackKd: 0,
    noiseUm: 0,
    latencyS: 0,
    caption:
      'At δt = 0 s, the nominal dot (★) glides down the stable separatrix to (0, 0) — yet Liouville stretches the surrounding error cloud along the unstable branch (0/50 held-out!). Drag δt to ±120 s to see the cliff.',
  },
  {
    id: 'feedback_cooling',
    label: 'Closed-Loop Optical PD (51,437×)',
    timingShiftS: 0,
    feedbackKd: 1.45,
    noiseUm: 3,
    latencyS: 60,
    caption:
      'Optical position readout + PD damping makes Tr(A - BK) = -k_d < 0, exporting trajectory entropy so the ink cloud visibly implodes down to the sensor-noise floor.',
  },
];

const N_RING = 48;

function shoelaceArea(pts: { x: number; v: number }[]): number {
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += a.x * b.v - b.x * a.v;
  }
  return Math.abs(sum) * 0.5;
}

function makeEllipse(cx: number, cv: number, rx = 0.24, rv = 0.24): { x: number; v: number }[] {
  const pts: { x: number; v: number }[] = [];
  for (let i = 0; i < N_RING; i++) {
    const ang = (i / N_RING) * Math.PI * 2;
    pts.push({ x: cx + rx * Math.cos(ang), v: cv + rv * Math.sin(ang) });
  }
  return pts;
}

export const PhaseSpaceCloudLab: React.FC<PhaseSpaceCloudLabProps> = ({
  initialPreset,
  externalPaused = false,
}) => {
  const startPreset = PRESETS.find((p) => p.id === initialPreset) ?? PRESETS[1];
  const [regime, setRegime] = useState<RegimeMode>(startPreset.id);
  const [timingShiftS, setTimingShiftS] = useState(startPreset.timingShiftS);
  const [feedbackKd, setFeedbackKd] = useState(startPreset.feedbackKd);
  const [noiseUm, setNoiseUm] = useState(startPreset.noiseUm);
  const [latencyS, setLatencyS] = useState(startPreset.latencyS);
  const [paused, setPaused] = useState(false);
  const [caption, setCaption] = useState(startPreset.caption);
  const [metrics, setMetrics] = useState({ areaRatio: 1.0, rmsX: 0.25, rmsV: 0.25 });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paramsRef = useRef({
    regime,
    timingShiftS,
    feedbackKd,
    noiseUm,
    latencyS,
    paused: paused || externalPaused,
  });
  paramsRef.current = {
    regime,
    timingShiftS,
    feedbackKd,
    noiseUm,
    latencyS,
    paused: paused || externalPaused,
  };

  const cloudRef = useRef({
    t: 0,
    baseArea: 1,
    pts: makeEllipse(-0.85, 0.85, 0.22, 0.22),
    center: { x: -0.85, v: 0.85 },
    historyX: [] as number[][],
  });

  const resetCloud = (mode: RegimeMode = paramsRef.current.regime, shiftS = paramsRef.current.timingShiftS) => {
    const shiftNorm = (shiftS / 120) * 0.24;
    const cx = mode === 'separatrix_brake' ? -0.92 : -0.78;
    // Separatrix line for x'' = +lambda^2 x (lambda = 1) is v = -x!
    const cv = mode === 'separatrix_brake' ? -cx + shiftNorm : 0.62;
    const pts = makeEllipse(cx, cv, 0.22, 0.22);
    const baseArea = shoelaceArea(pts);
    cloudRef.current = {
      t: 0,
      baseArea,
      pts,
      center: { x: cx, v: cv },
      historyX: [pts.map((p) => p.x)],
    };
    setMetrics({ areaRatio: 1.0, rmsX: 0.22, rmsV: 0.22 });
  };

  useEffect(() => {
    const match = PRESETS.find((p) => p.id === initialPreset);
    if (match) {
      setRegime(match.id);
      setTimingShiftS(match.timingShiftS);
      setFeedbackKd(match.feedbackKd);
      setNoiseUm(match.noiseUm);
      setLatencyS(match.latencyS);
      setCaption(match.caption);
      resetCloud(match.id, match.timingShiftS);
    }
  }, [initialPreset]);

  useEffect(() => {
    resetCloud(regime, timingShiftS);
  }, [regime, timingShiftS]);

  useEffect(() => {
    let raf = 0;
    let frameCount = 0;

    const stepPoint = (
      pt: { x: number; v: number },
      delayedX: number,
      mode: RegimeMode,
      kd: number,
      noiseAmp: number,
      dt: number,
      tNow: number,
      idxSeed: number,
    ) => {
      if (mode === 'liouville_shear') {
        // Time-varying Hamiltonian spring (symplectic leapfrog -> exact area conservation!)
        const k = 1.35 + 0.85 * Math.cos(2.1 * tNow);
        const a0 = -k * pt.x;
        pt.v += 0.5 * a0 * dt;
        pt.x += pt.v * dt;
        const k1 = 1.35 + 0.85 * Math.cos(2.1 * (tNow + dt));
        pt.v += 0.5 * (-k1 * pt.x) * dt;
      } else if (mode === 'separatrix_brake') {
        // Exact hyperbolic saddle x'' = +lambda^2 x (symplectic leapfrog -> exact det J = 1!)
        const lam2 = 1.0;
        pt.v += 0.5 * lam2 * pt.x * dt;
        pt.x += pt.v * dt;
        pt.v += 0.5 * lam2 * pt.x * dt;
      } else {
        // Non-Hamiltonian optical PD feedback (Tr(A - BK) = -kd < 0) + optical sensor noise + readout latency
        const kp = 1.65;
        const nX = noiseAmp * Math.sin(tNow * 19.3 + idxSeed * 1.73);
        const acc = -kp * (delayedX + nX) - kd * pt.v;
        pt.v += acc * dt;
        pt.x += pt.v * dt;
      }
    };

    const draw = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const cssW = canvas.clientWidth || 640;
        const cssH = canvas.clientHeight || 360;
        if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
          canvas.width = Math.round(cssW * dpr);
          canvas.height = Math.round(cssH * dpr);
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          ctx.clearRect(0, 0, cssW, cssH);

          const p = paramsRef.current;
          const cl = cloudRef.current;

          if (!p.paused) {
            const subSteps = 6;
            const dt = 0.022 / subSteps;
            const delayFrames = Math.min(35, Math.round((p.latencyS / 600) * 30));
            const delayedSnapshot =
              cl.historyX[Math.max(0, cl.historyX.length - 1 - delayFrames)] ?? cl.pts.map((q) => q.x);
            const noiseAmp = (p.noiseUm / 25) * 0.095;

            // Pause auto-blowup once separatrix cloud exits view so user can read the stretch clearly
            const maxExtent = Math.max(...cl.pts.map((q) => Math.max(Math.abs(q.x), Math.abs(q.v))));
            if (p.regime !== 'separatrix_brake' || maxExtent < 3.4) {
              for (let s = 0; s < subSteps; s++) {
                for (let i = 0; i < cl.pts.length; i++) {
                  stepPoint(cl.pts[i], delayedSnapshot[i] ?? cl.pts[i].x, p.regime, p.feedbackKd, noiseAmp, dt, cl.t, i);
                }
                const cDelay = delayedSnapshot[0] ?? cl.center.x;
                stepPoint(cl.center, p.regime === 'feedback_cooling' ? cl.center.x : cDelay, p.regime, p.feedbackKd, 0, dt, cl.t, 99);
                cl.t += dt;
              }
              cl.historyX.push(cl.pts.map((q) => q.x));
              if (cl.historyX.length > 45) cl.historyX.shift();
            }
          }

          const cx = cssW * 0.5;
          const cy = cssH * 0.5;
          const scale = Math.min(cssW, cssH) * 0.22;
          const toScreen = (x: number, v: number) => ({ sx: cx + x * scale, sy: cy - v * scale });

          // Subtle coordinate grid
          ctx.strokeStyle = 'rgba(21, 25, 31, 0.07)';
          ctx.lineWidth = 1;
          for (let g = -3; g <= 3; g++) {
            const p1 = toScreen(g, -3);
            const p2 = toScreen(g, 3);
            ctx.beginPath();
            ctx.moveTo(p1.sx, p1.sy);
            ctx.lineTo(p2.sx, p2.sy);
            ctx.stroke();

            const h1 = toScreen(-3, g);
            const h2 = toScreen(3, g);
            ctx.beginPath();
            ctx.moveTo(h1.sx, h1.sy);
            ctx.lineTo(h2.sx, h2.sy);
            ctx.stroke();
          }

          // Axes
          ctx.strokeStyle = '#9aa2ae';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(20, cy);
          ctx.lineTo(cssW - 20, cy);
          ctx.moveTo(cx, 16);
          ctx.lineTo(cx, cssH - 16);
          ctx.stroke();

          ctx.font = '600 11px "IBM Plex Mono", monospace';
          ctx.fillStyle = '#495360';
          ctx.fillText('Position Δx (mm)', cssW - 122, cy - 8);
          ctx.fillText('Velocity Δv (µm/s)', cx + 8, 26);

          // Target handoff box near origin
          const b1 = toScreen(-0.28, 0.28);
          const b2 = toScreen(0.28, -0.28);
          ctx.fillStyle = 'rgba(26, 155, 75, 0.09)';
          ctx.strokeStyle = 'rgba(26, 155, 75, 0.55)';
          ctx.setLineDash([4, 3]);
          ctx.fillRect(b1.sx, b1.sy, b2.sx - b1.sx, b2.sy - b1.sy);
          ctx.strokeRect(b1.sx, b1.sy, b2.sx - b1.sx, b2.sy - b1.sy);
          ctx.setLineDash([]);

          // Draw X-shaped Separatrix ridges when in separatrix mode
          if (p.regime === 'separatrix_brake') {
            const s1 = toScreen(-2.6, 2.6);
            const s2 = toScreen(2.6, -2.6);
            ctx.strokeStyle = 'rgba(26, 155, 75, 0.55)';
            ctx.setLineDash([6, 4]);
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(s1.sx, s1.sy);
            ctx.lineTo(s2.sx, s2.sy);
            ctx.stroke();

            const u1 = toScreen(-2.6, -2.6);
            const u2 = toScreen(2.6, 2.6);
            ctx.strokeStyle = 'rgba(184, 58, 58, 0.45)';
            ctx.beginPath();
            ctx.moveTo(u1.sx, u1.sy);
            ctx.lineTo(u2.sx, u2.sy);
            ctx.stroke();
            ctx.setLineDash([]);

            ctx.font = '600 10px "IBM Plex Mono", monospace';
            ctx.fillStyle = '#127135';
            ctx.fillText('Stable Separatrix (e^-λt)', s1.sx + 26, s1.sy + 18);
            ctx.fillStyle = '#b83a3a';
            ctx.fillText('Unstable Ridge (e^+λt)', u2.sx - 146, u2.sy + 18);
          }

          // Draw deformable Ink Cloud polygon
          ctx.beginPath();
          cl.pts.forEach((pt, idx) => {
            const sp = toScreen(pt.x, pt.v);
            if (idx === 0) ctx.moveTo(sp.sx, sp.sy);
            else ctx.lineTo(sp.sx, sp.sy);
          });
          ctx.closePath();
          const isFeedback = p.regime === 'feedback_cooling';
          ctx.fillStyle = isFeedback ? 'rgba(26, 155, 75, 0.22)' : 'rgba(91, 61, 245, 0.2)';
          ctx.fill();
          ctx.strokeStyle = isFeedback ? '#1a9b4b' : '#5b3df5';
          ctx.lineWidth = 2.2;
          ctx.stroke();

          // Draw sample boundary dots
          for (let i = 0; i < cl.pts.length; i += 4) {
            const sp = toScreen(cl.pts[i].x, cl.pts[i].v);
            ctx.beginPath();
            ctx.arc(sp.sx, sp.sy, 2.8, 0, Math.PI * 2);
            ctx.fillStyle = isFeedback ? '#127135' : '#4328c9';
            ctx.fill();
          }

          // Draw nominal trajectory center star dot
          const cSp = toScreen(cl.center.x, cl.center.v);
          ctx.beginPath();
          ctx.arc(cSp.sx, cSp.sy, 5.5, 0, Math.PI * 2);
          ctx.fillStyle = '#b86114';
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.6;
          ctx.stroke();

          // Update React readouts every 6 frames
          frameCount++;
          if (frameCount % 6 === 0) {
            const areaNow = shoelaceArea(cl.pts);
            const ratio = cl.baseArea > 0 ? areaNow / cl.baseArea : 1;
            const rmsX = Math.sqrt(cl.pts.reduce((s, q) => s + q.x * q.x, 0) / cl.pts.length);
            const rmsV = Math.sqrt(cl.pts.reduce((s, q) => s + q.v * q.v, 0) / cl.pts.length);
            setMetrics({ areaRatio: ratio, rmsX, rmsV });
          }

          // Top-left invariant box
          const areaRatioLive = cl.baseArea > 0 ? shoelaceArea(cl.pts) / cl.baseArea : 1;
          ctx.fillStyle = 'rgba(255,255,255,0.92)';
          ctx.strokeStyle = '#d1cdc1';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(12, 12, 245, 46, 7);
          ctx.fill();
          ctx.stroke();
          ctx.font = '700 10.5px "IBM Plex Mono", monospace';
          ctx.fillStyle = isFeedback ? '#127135' : '#4328c9';
          ctx.fillText(
            isFeedback
              ? `FEEDBACK COOLING: Tr(A-BK) = -${p.feedbackKd.toFixed(2)}`
              : `LIOUVILLE LOCK: div(ẋ, v̇) = 0`,
            21,
            30,
          );
          ctx.font = '600 10.5px "IBM Plex Mono", monospace';
          ctx.fillStyle = '#15191f';
          ctx.fillText(`Phase Area / A₀ = ${areaRatioLive.toFixed(4)}×`, 21, 47);

          ctx.font = '500 10.5px "IBM Plex Sans", sans-serif';
          ctx.fillStyle = '#76808f';
          ctx.fillText('Click anywhere in (x, v) space to drop a fresh cloud', cssW - 266, cssH - 12);

          ctx.restore();
        }
      }
      raf = window.requestAnimationFrame(draw);
    };

    raf = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const handleCanvasClick: React.MouseEventHandler<HTMLCanvasElement> = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = rect.width * 0.5;
    const cy = rect.height * 0.5;
    const scale = Math.min(rect.width, rect.height) * 0.22;
    const x0 = Math.max(-1.8, Math.min(1.8, (e.clientX - rect.left - cx) / scale));
    const v0 = Math.max(-1.8, Math.min(1.8, -(e.clientY - rect.top - cy) / scale));
    const pts = makeEllipse(x0, v0, 0.22, 0.22);
    cloudRef.current = {
      t: 0,
      baseArea: shoelaceArea(pts),
      pts,
      center: { x: x0, v: v0 },
      historyX: [pts.map((q) => q.x)],
    };
  };

  const applyPreset = (p: CloudPreset) => {
    setRegime(p.id);
    setTimingShiftS(p.timingShiftS);
    setFeedbackKd(p.feedbackKd);
    setNoiseUm(p.noiseUm);
    setLatencyS(p.latencyS);
    setCaption(p.caption);
    resetCloud(p.id, p.timingShiftS);
  };

  return (
    <div className="holo-lab">
      <div className="holo-presets">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`circuit-chip ${regime === p.id ? 'critical-chip active' : ''}`}
            onClick={() => applyPreset(p)}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="holo-stage">
        <div className="holo-canvas-wrap">
          <canvas
            ref={canvasRef}
            className="holo-canvas"
            onClick={handleCanvasClick}
            title="Click anywhere in phase space to release a fresh 48-point ink cloud"
          />
          <p className="holo-caption">{caption}</p>
        </div>

        <div className="holo-controls">
          <div className="holo-readouts">
            <div className={`holo-metric ${metrics.areaRatio < 0.25 ? 'good' : 'neutral'}`}>
              <span>Area / A₀</span>
              <strong>{metrics.areaRatio < 0.01 ? `${(1 / Math.max(1e-5, metrics.areaRatio)).toFixed(0)}× shrink` : `${metrics.areaRatio.toFixed(3)}×`}</strong>
            </div>
            <div className="holo-metric neutral">
              <span>Flow Law</span>
              <strong>{regime === 'feedback_cooling' ? 'Dissipative' : 'det J = 1'}</strong>
            </div>
            <div className="holo-metric neutral">
              <span>RMS Δx</span>
              <strong>{(metrics.rmsX * 4.5).toFixed(2)} mm</strong>
            </div>
            <div className="holo-metric neutral">
              <span>RMS Δv</span>
              <strong>{(metrics.rmsV * 0.14).toFixed(3)} µm/s</strong>
            </div>
          </div>

          {regime === 'separatrix_brake' && (
            <label className="holo-slider">
              <div className="holo-slider-head">
                <span>Pulse 2 Timing Error (δt_rel)</span>
                <code>{timingShiftS >= 0 ? `+${timingShiftS}` : timingShiftS} s</code>
              </div>
              <input
                type="range"
                min={-180}
                max={180}
                step={10}
                value={timingShiftS}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setTimingShiftS(val);
                  setCaption(
                    Math.abs(val) <= 50
                      ? 'Inside the razor-thin ±58 s pass window: the nominal center dot rides the separatrix, though the error cloud still stretches exponentially.'
                      : `Outside ±58 s (δt = ${val} s): even the nominal center dot slips onto the e^{+λt} unstable ridge — matching Proxima VIII’s ±120 s reversal cliff.`,
                  );
                }}
              />
            </label>
          )}

          {regime === 'feedback_cooling' && (
            <>
              <label className="holo-slider">
                <div className="holo-slider-head">
                  <span>PD Damping Gain (k_d)</span>
                  <code>{feedbackKd.toFixed(2)}</code>
                </div>
                <input
                  type="range"
                  min={0}
                  max={2.8}
                  step={0.05}
                  value={feedbackKd}
                  onChange={(e) => setFeedbackKd(Number(e.target.value))}
                />
              </label>

              <label className="holo-slider">
                <div className="holo-slider-head">
                  <span>Optical Readout Noise</span>
                  <code>{noiseUm} µm</code>
                </div>
                <input
                  type="range"
                  min={0}
                  max={25}
                  step={1}
                  value={noiseUm}
                  onChange={(e) => setNoiseUm(Number(e.target.value))}
                />
              </label>

              <label className="holo-slider">
                <div className="holo-slider-head">
                  <span>Sensor Latency (τ)</span>
                  <code>{latencyS} s</code>
                </div>
                <input
                  type="range"
                  min={0}
                  max={600}
                  step={20}
                  value={latencyS}
                  onChange={(e) => setLatencyS(Number(e.target.value))}
                />
              </label>
            </>
          )}

          {regime === 'liouville_shear' && (
            <div className="holo-note-box">
              <strong>Try breaking it:</strong> Switch to <em>2-Pulse Separatrix Brake</em> to see a single point stop while the cloud stretches, or switch to <em>Closed-Loop Optical PD</em> to break Liouville via measurement entropy export.
            </div>
          )}

          <div className="holo-btn-row">
            <button type="button" className="tool-btn" onClick={() => setPaused((v) => !v)}>
              {paused ? <Play size={12.5} /> : <Pause size={12.5} />}
              {paused ? 'Resume' : 'Pause'}
            </button>
            <button type="button" className="tool-btn primary" onClick={() => resetCloud()}>
              <RotateCcw size={12.5} />
              Reset Ink Cloud
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
