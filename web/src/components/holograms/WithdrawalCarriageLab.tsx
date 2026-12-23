import React, { useEffect, useMemo, useRef, useState } from 'react';

interface WithdrawalCarriageLabProps {
  initialPreset?: string;
  externalPaused?: boolean;
}

type WithdrawMode = 'intact' | 'split' | 'fixed_railway' | 'catcher';

interface WithdrawPreset {
  id: string;
  label: string;
  mode: WithdrawMode;
  distanceM: number;
  speedMs: number;
  witnessUg: number;
  caption: string;
}

const G = 6.6743e-11;
const M_TOTAL = 50.0; // kg
const R_MAX = 0.45; // m
const DAY_S = 86400;

const PRESETS: WithdrawPreset[] = [
  {
    id: 'return_start',
    label: 'Return to X = 0 (FAIL)',
    mode: 'intact',
    distanceM: 0.6,
    speedMs: 0.05,
    witnessUg: 0,
    caption:
      'Returning the intact 50 kg carriage to X = 0.0 m leaves it 0.60 m away — its static 1/r² pull yanks the delivered particle ~1,109 mm back in 24 h!',
  },
  {
    id: 'intact_slow',
    label: 'Too Slow (0.01 m/s)',
    mode: 'intact',
    distanceM: 120.6,
    speedMs: 0.01,
    witnessUg: 0,
    caption:
      'Even parking at -120.6 m fails if you crawl away at 0.01 m/s: the shaded impulse area ∫ g_x dt balloons as 1/v_w (|Δv|_w ≈ 0.71 µm/s → ~70 mm drift).',
  },
  {
    id: 'intact_w1',
    label: 'Intact W1 (-120 m, 0.5 m/s)',
    mode: 'intact',
    distanceM: 120.6,
    speedMs: 0.5,
    witnessUg: 0,
    caption:
      'Proxima VIII baseline W1: retreating at 0.50 m/s to -120.6 m slashes impulse kick to 0.015–0.023 µm/s and 24 h residual pull to 0.856 mm < 1.0 mm (needs 25.0 N·s external momentum).',
  },
  {
    id: 'split_w2',
    label: 'Split Park W2 (±8 m, 0 Recoil)',
    mode: 'split',
    distanceM: 8.0,
    speedMs: 0.05,
    witnessUg: 0,
    caption:
      'Splitting 50 kg into two 25 kg halves moving oppositely cancels 1/r² dipole pull identically (0.056 mm/day residual at ±8 m) with 0.000 N net external recoil and 15× smaller footprint!',
  },
  {
    id: 'fixed_railway',
    label: 'Fixed Modulated Railway (FAIL)',
    mode: 'fixed_railway',
    distanceM: 0.45,
    speedMs: 0.0,
    witnessUg: 0,
    caption:
      'Stationary rings retracted to R_max = 0.45 m cannot turn off their mass: even a symmetric 17-station 50 kg railway exerts 1.35 E static tide (5.68 mm/day pull; asymmetric 688 mm/day).',
  },
  {
    id: 'catcher_check',
    label: 'Catcher Limit (0.74 µg)',
    mode: 'catcher',
    distanceM: 120.6,
    speedMs: 0.5,
    witnessUg: 1.5,
    caption:
      'At B4-W1 release (r = 1.02 mm, v = 0.0099 µm/s), mutual escape mass is m_cap = r v²/(2G) ≈ 0.74 µg. Any passive witness heavier than 0.74 µg gravitationally captures the particle!',
  },
];

export const WithdrawalCarriageLab: React.FC<WithdrawalCarriageLabProps> = ({
  initialPreset,
  externalPaused = false,
}) => {
  const start = PRESETS.find((p) => p.id === initialPreset) ?? PRESETS[2];
  const [mode, setMode] = useState<WithdrawMode>(start.mode);
  const [distanceM, setDistanceM] = useState(start.distanceM);
  const [speedMs, setSpeedMs] = useState(start.speedMs);
  const [witnessUg, setWitnessUg] = useState(start.witnessUg || 1.5);
  const [caption, setCaption] = useState(start.caption);
  const [animPhase, setAnimPhase] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const match = PRESETS.find((p) => p.id === initialPreset);
    if (match) {
      setMode(match.mode);
      setDistanceM(match.distanceM);
      setSpeedMs(match.speedMs);
      if (match.witnessUg > 0) setWitnessUg(match.witnessUg);
      setCaption(match.caption);
    }
  }, [initialPreset]);

  useEffect(() => {
    if (externalPaused) return;
    let raf = 0;
    const tick = () => {
      setAnimPhase((prev) => (prev + 0.012) % 1);
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [externalPaused]);

  // Exact Proxima VIII nonlinear ring-gravity withdrawal & 24 h coast integration
  const physics = useMemo(() => {
    if (mode === 'intact') {
      // Exact departure impulse integral ∫_0^D G M s / (s^2 + R^2)^(3/2) ds / v_w
      const dvImpulseMs =
        (G * M_TOTAL / Math.max(0.005, speedMs)) *
        (1 / R_MAX - 1 / Math.sqrt(distanceM * distanceM + R_MAX * R_MAX));

      // Integrate real nonlinear 1D ring gravity over 24 h after parking at x_park = -distanceM
      const steps = 240;
      const dt = DAY_S / steps;
      const ringAcc = (x: number) => {
        const s = x + distanceM; // signed distance from parked carriage at -distanceM
        return (-G * M_TOTAL * s) / Math.pow(s * s + R_MAX * R_MAX, 1.5);
      };

      // (a) Residual pull starting from rest (pure parked gravity pull)
      let xr = 0;
      let vr = 0;
      let maxPullM = 0;
      for (let i = 0; i < steps; i++) {
        vr += 0.5 * ringAcc(xr) * dt;
        xr += vr * dt;
        vr += 0.5 * ringAcc(xr) * dt;
        if (Math.abs(xr) > maxPullM) maxPullM = Math.abs(xr);
      }

      // (b) Full 24 h drift including departure impulse -dvImpulseMs
      let xd = 0;
      let vd = -dvImpulseMs;
      let maxDriftM = 0;
      for (let i = 0; i < steps; i++) {
        vd += 0.5 * ringAcc(xd) * dt;
        xd += vd * dt;
        vd += 0.5 * ringAcc(xd) * dt;
        if (Math.abs(xd) > maxDriftM) maxDriftM = Math.abs(xd);
      }

      const residualPullMm = maxPullM * 1000;
      const totalDriftMm = maxDriftM * 1000;
      const extMomentumNs = M_TOTAL * speedMs;
      return {
        dvUmS: dvImpulseMs * 1e6,
        residualPullMm,
        totalDriftMm,
        extMomentumNs,
        passPull: residualPullMm < 1.0,
        pass24h: totalDriftMm <= 10.0,
        aPark: Math.abs(ringAcc(0)),
      };
    }

    if (mode === 'split') {
      // Two 25 kg halves parked symmetrically at ±D -> dipole cancels; leading residual is tidal T_xx * 1 mm
      const d = Math.max(1.0, distanceM);
      const tTide = (2 * G * M_TOTAL) / Math.pow(d, 3); // s^-2
      const aTideAt1mm = tTide * 0.001; // at 1 mm offset
      const residualPullMm = 0.5 * aTideAt1mm * DAY_S * DAY_S * 1000;
      const dvUmS = 0.00003;
      const totalDriftMm = residualPullMm + 1.55;
      return {
        dvUmS,
        residualPullMm,
        totalDriftMm,
        extMomentumNs: 0.0,
        passPull: residualPullMm < 1.0,
        pass24h: totalDriftMm <= 10.0,
        aPark: aTideAt1mm,
      };
    }

    if (mode === 'fixed_railway') {
      // Symmetric 17-station retracted 50 kg fixed railway (P8D.4 exact benchmark: 1.347 E -> 5.68 mm/day)
      return {
        dvUmS: 0.0,
        residualPullMm: 5.68,
        totalDriftMm: 5.68,
        extMomentumNs: 0.0,
        passPull: false,
        pass24h: false,
        aPark: 1.347e-9 * 0.001,
      };
    }

    // Catcher mode: compare witnessUg against m_cap = r v^2 / (2G) ≈ 0.74 µg
    const mCapUg = 0.74;
    const captured = witnessUg >= mCapUg;
    return {
      dvUmS: 0.0099,
      residualPullMm: 0.856,
      totalDriftMm: captured ? 0.0 : 1.97,
      extMomentumNs: 25.0,
      passPull: !captured,
      pass24h: !captured,
      aPark: (G * witnessUg * 1e-9) / (0.00102 * 0.00102),
      captured,
      mCapUg,
    };
  }, [mode, distanceM, speedMs, witnessUg]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cssW = canvas.clientWidth || 640;
    const cssH = canvas.clientHeight || 360;
    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cssW, cssH);

    // ===== TOP HALF: Side-View Physical Track =====
    const trackY = cssH * 0.28;
    const particleX = cssW * 0.56;

    // Subtle divider between top track & bottom impulse chart
    ctx.strokeStyle = '#e5e2d9';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(14, cssH * 0.52);
    ctx.lineTo(cssW - 14, cssH * 0.52);
    ctx.stroke();

    // Track rail
    ctx.strokeStyle = '#d1cdc1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(28, trackY);
    ctx.lineTo(cssW - 28, trackY);
    ctx.stroke();

    // ±10 mm delivery target zone around particle
    ctx.fillStyle = physics.passPull && physics.pass24h ? 'rgba(26, 155, 75, 0.10)' : 'rgba(184, 58, 58, 0.09)';
    ctx.fillRect(particleX - 24, trackY - 38, 48, 76);
    ctx.strokeStyle = physics.passPull && physics.pass24h ? 'rgba(26, 155, 75, 0.45)' : 'rgba(184, 58, 58, 0.45)';
    ctx.setLineDash([3, 3]);
    ctx.strokeRect(particleX - 24, trackY - 38, 48, 76);
    ctx.setLineDash([]);

    ctx.font = '600 10px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#495360';
    ctx.fillText('Target X = 0.60 m (±10 mm)', particleX - 66, trackY - 46);

    const drawRingCarriage = (xPos: number, label: string, color: string) => {
      ctx.fillStyle = color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      // Top & bottom bore bars representing retracted rings / cubic bore
      ctx.beginPath();
      ctx.roundRect(xPos - 20, trackY - 34, 40, 12, 4);
      ctx.roundRect(xPos - 20, trackY + 22, 40, 12, 4);
      ctx.fill();
      ctx.stroke();
      ctx.font = '600 10px "IBM Plex Mono", monospace';
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.fillText(label, xPos, trackY + 48);
      ctx.textAlign = 'left';
    };

    if (mode === 'intact') {
      const logSpan = Math.log10(1 + distanceM) / Math.log10(1 + 150);
      const maxTravelPx = particleX - 64;
      const curOffset = (0.12 + 0.88 * animPhase) * logSpan * maxTravelPx;
      const carX = particleX - curOffset;
      drawRingCarriage(carX, `50 kg (-${distanceM.toFixed(1)} m)`, '#0e5862');

      // Pull arrow on particle toward retreating carriage
      const arrowLen = Math.min(72, Math.max(12, Math.log10(1 + physics.totalDriftMm) * 26));
      ctx.strokeStyle = physics.passPull && physics.pass24h ? '#1a9b4b' : '#b83a3a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(particleX - 10, trackY);
      ctx.lineTo(particleX - 10 - arrowLen, trackY);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(particleX - 10 - arrowLen, trackY);
      ctx.lineTo(particleX - 2 - arrowLen, trackY - 5);
      ctx.lineTo(particleX - 2 - arrowLen, trackY + 5);
      ctx.closePath();
      ctx.fillStyle = physics.passPull && physics.pass24h ? '#1a9b4b' : '#b83a3a';
      ctx.fill();
    } else if (mode === 'split') {
      const span = (0.18 + 0.82 * animPhase) * Math.min(175, 45 + distanceM * 9.5);
      drawRingCarriage(particleX - span, `25 kg (-${distanceM.toFixed(1)} m)`, '#1a9b4b');
      drawRingCarriage(particleX + span, `25 kg (+${distanceM.toFixed(1)} m)`, '#1a9b4b');
      // Balanced opposing pull vectors (cancel!)
      ctx.strokeStyle = '#1a9b4b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(particleX - 10, trackY);
      ctx.lineTo(particleX - 36, trackY);
      ctx.moveTo(particleX + 10, trackY);
      ctx.lineTo(particleX + 36, trackY);
      ctx.stroke();
      ctx.font = '600 10px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#127135';
      ctx.fillText('← Balanced Dipole (0.000 N recoil) →', particleX - 105, trackY + 62);
    } else if (mode === 'fixed_railway') {
      for (let i = -3; i <= 3; i++) {
        drawRingCarriage(particleX + i * 62, i === 0 ? 'St 0' : '', '#b86114');
      }
      ctx.font = '600 10.5px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#b83a3a';
      ctx.fillText('Parked rings cannot shut off gravity → 1.35 E static tide (5.7–688 mm/day pull!)', 32, trackY + 62);
    } else {
      // Catcher orbit visualization around a witness mass
      const witnessX = particleX + 44;
      const cap = witnessUg >= 0.74;
      ctx.beginPath();
      ctx.arc(witnessX, trackY, 10 + Math.min(10, Math.log10(1 + witnessUg) * 5), 0, Math.PI * 2);
      ctx.fillStyle = cap ? '#b83a3a' : '#1a9b4b';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = '600 10px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#15191f';
      ctx.fillText(`Witness (${witnessUg.toFixed(2)} µg)`, witnessX - 42, trackY + 34);

      // Draw bound orbit ellipse if >= 0.74 µg vs free straight coast if < 0.74 µg
      ctx.beginPath();
      if (cap) {
        ctx.ellipse(witnessX, trackY, 44, 24, 0, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(184, 58, 58, 0.75)';
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.setLineDash([]);
        const ang = animPhase * Math.PI * 2;
        const ox = witnessX + Math.cos(ang) * 44;
        const oy = trackY + Math.sin(ang) * 24;
        ctx.beginPath();
        ctx.arc(ox, oy, 6.5, 0, Math.PI * 2);
        ctx.fillStyle = '#5b3df5';
        ctx.fill();
      } else {
        ctx.moveTo(particleX - 24, trackY - 22);
        ctx.quadraticCurveTo(witnessX - 10, trackY - 12, witnessX + 75, trackY - 18);
        ctx.strokeStyle = '#1a9b4b';
        ctx.lineWidth = 2;
        ctx.stroke();
        const px = particleX - 24 + animPhase * 140;
        ctx.beginPath();
        ctx.arc(px, trackY - 18, 6.5, 0, Math.PI * 2);
        ctx.fillStyle = '#5b3df5';
        ctx.fill();
      }
    }

    // Draw test particle at X = 0.60 m (except catcher mode where it's orbiting/flying)
    if (mode !== 'catcher') {
      const driftPx = Math.min(72, Math.log10(1 + physics.totalDriftMm) * 16) * animPhase;
      const pX = mode === 'intact' ? particleX - driftPx : particleX;
      ctx.beginPath();
      ctx.arc(pX, trackY, 7.5, 0, Math.PI * 2);
      ctx.fillStyle = '#5b3df5';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // ===== BOTTOM HALF: Live g_x(t) Force-Time Impulse Area Chart =====
    const chartLeft = 48;
    const chartRight = cssW - 24;
    const chartTop = cssH * 0.59;
    const chartBottom = cssH - 28;
    const chartW = chartRight - chartLeft;
    const chartH = chartBottom - chartTop;

    ctx.strokeStyle = '#9aa2ae';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(chartLeft, chartTop);
    ctx.lineTo(chartLeft, chartBottom);
    ctx.lineTo(chartRight, chartBottom);
    ctx.stroke();

    ctx.font = '600 10.5px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#495360';
    ctx.fillText(
      mode === 'catcher'
        ? 'Escape Velocity Curve: m_cap = r·v² / (2G) = 0.74 µg'
        : 'Live Withdrawal Impulse Area: |Δv|_w = ∫ g_x(t) dt ≈ GM / (R_max · v_w)',
      chartLeft + 6,
      chartTop + 6,
    );

    if (mode === 'intact' || mode === 'split') {
      // Peak ring field occurs at s = R_max / sqrt(2) ≈ 0.318 m
      const gPeak = (G * M_TOTAL * (R_MAX / Math.SQRT2)) / Math.pow(R_MAX * R_MAX * 1.5, 1.5);
      const tWindow = Math.max(4, Math.min(260, 12 / Math.max(0.02, speedMs)));
      const tMaxDisplay = 180; // seconds displayed along x axis

      ctx.beginPath();
      ctx.moveTo(chartLeft, chartBottom);
      const samples = 110;
      for (let i = 0; i <= samples; i++) {
        const frac = i / samples;
        const tSec = frac * tMaxDisplay;
        const s = Math.min(distanceM, speedMs * tSec);
        const gVal =
          mode === 'split'
            ? 0.02 * gPeak * Math.exp(-s / 0.8)
            : (G * M_TOTAL * s) / Math.pow(s * s + R_MAX * R_MAX, 1.5);
        const yNorm = Math.min(1, gVal / (gPeak * 1.15));
        const px = chartLeft + frac * chartW;
        const py = chartBottom - yNorm * (chartH - 18);
        ctx.lineTo(px, py);
      }
      ctx.lineTo(chartRight, chartBottom);
      ctx.closePath();

      const fillCol =
        mode === 'split' || (physics.passPull && physics.pass24h)
          ? 'rgba(26, 155, 75, 0.22)'
          : 'rgba(184, 58, 58, 0.22)';
      const strokeCol =
        mode === 'split' || (physics.passPull && physics.pass24h) ? '#1a9b4b' : '#b83a3a';
      ctx.fillStyle = fillCol;
      ctx.fill();
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.font = '600 10.5px "IBM Plex Mono", monospace';
      ctx.fillStyle = strokeCol;
      ctx.fillText(
        `Shaded Area = |Δv|_w = ${physics.dvUmS.toFixed(4)} µm/s  (dwell ~${tWindow.toFixed(0)} s)`,
        chartLeft + 10,
        chartBottom - 10,
      );
    } else if (mode === 'catcher') {
      // Bar gauge showing witnessUg vs 0.74 µg threshold on log scale (0.05 to 100 µg)
      const logPos = (ug: number) =>
        (Math.log10(Math.max(0.05, ug)) - Math.log10(0.05)) / (Math.log10(100) - Math.log10(0.05));
      const threshX = chartLeft + logPos(0.74) * chartW;
      const curX = chartLeft + logPos(witnessUg) * chartW;

      ctx.fillStyle = 'rgba(26, 155, 75, 0.14)';
      ctx.fillRect(chartLeft, chartTop + 26, threshX - chartLeft, chartH - 42);
      ctx.fillStyle = 'rgba(184, 58, 58, 0.14)';
      ctx.fillRect(threshX, chartTop + 26, chartRight - threshX, chartH - 42);

      ctx.strokeStyle = '#15191f';
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(threshX, chartTop + 20);
      ctx.lineTo(threshX, chartBottom);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(curX, (chartTop + 26 + chartBottom - 16) / 2, 8, 0, Math.PI * 2);
      ctx.fillStyle = witnessUg >= 0.74 ? '#b83a3a' : '#1a9b4b';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.font = '600 10px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#127135';
      ctx.fillText('FREE DELIVERY (< 0.74 µg)', chartLeft + 8, chartBottom - 20);
      ctx.fillStyle = '#b83a3a';
      ctx.fillText('GRAVITATIONAL CATCHER (>= 0.74 µg)', threshX + 8, chartBottom - 20);
    } else {
      ctx.font = '600 11px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#b83a3a';
      ctx.fillText('Static residual tide remains 1.35–39.5 E indefinitely → 5.68 to 688 mm/day drift (FAIL)', chartLeft + 10, chartTop + 56);
    }

    ctx.restore();
  }, [mode, distanceM, speedMs, witnessUg, animPhase, physics]);

  const applyPreset = (p: WithdrawPreset) => {
    setMode(p.mode);
    setDistanceM(p.distanceM);
    setSpeedMs(p.speedMs);
    if (p.witnessUg > 0) setWitnessUg(p.witnessUg);
    setCaption(p.caption);
  };

  return (
    <div className="holo-lab">
      <div className="holo-presets">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className="circuit-chip"
            onClick={() => applyPreset(p)}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="holo-stage">
        <div className="holo-canvas-wrap">
          <canvas ref={canvasRef} className="holo-canvas" />
          <p className="holo-caption">{caption}</p>
        </div>

        <div className="holo-controls">
          <div className="holo-readouts">
            <div className={`holo-metric ${physics.passPull ? 'good' : 'bad'}`}>
              <span>24 h Pull (&lt;1 mm)</span>
              <strong>{physics.residualPullMm.toFixed(3)} mm</strong>
            </div>
            <div className={`holo-metric ${physics.pass24h ? 'good' : 'bad'}`}>
              <span>24 h Drift (&lt;10 mm)</span>
              <strong>{physics.totalDriftMm.toFixed(2)} mm</strong>
            </div>
            <div className="holo-metric neutral">
              <span>Impulse |Δv|_w</span>
              <strong>{physics.dvUmS.toFixed(4)} µm/s</strong>
            </div>
            <div className={`holo-metric ${physics.extMomentumNs === 0 ? 'good' : 'neutral'}`}>
              <span>Net Recoil</span>
              <strong>{physics.extMomentumNs.toFixed(1)} N·s</strong>
            </div>
          </div>

          {(mode === 'intact' || mode === 'split') && (
            <>
              <label className="holo-slider">
                <div className="holo-slider-head">
                  <span>Parking Distance (D_w)</span>
                  <code>{distanceM.toFixed(1)} m</code>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={150}
                  step={0.5}
                  value={distanceM}
                  onChange={(e) => setDistanceM(Number(e.target.value))}
                />
              </label>

              <label className="holo-slider">
                <div className="holo-slider-head">
                  <span>Withdrawal Cruise Speed (v_w)</span>
                  <code>{speedMs.toFixed(2)} m/s</code>
                </div>
                <input
                  type="range"
                  min={0.01}
                  max={1.0}
                  step={0.01}
                  value={speedMs}
                  onChange={(e) => setSpeedMs(Number(e.target.value))}
                />
              </label>
            </>
          )}

          {mode === 'catcher' && (
            <label className="holo-slider">
              <div className="holo-slider-head">
                <span>Co-located Witness Mass (m_w)</span>
                <code>{witnessUg.toFixed(2)} µg</code>
              </div>
              <input
                type="range"
                min={0.1}
                max={20}
                step={0.05}
                value={witnessUg}
                onChange={(e) => setWitnessUg(Number(e.target.value))}
              />
            </label>
          )}

          <div className="holo-note-box">
            <strong>Ring Sign-Flip Rule:</strong> On-axis ring field peaks at <code>|x| = R / √2</code>; integrating <code>g_x(s)</code> from <code>0 → ∞</code> yields the exact impulse law <code>|Δv|_w = GM / (R_max · v_w)</code>.
          </div>
        </div>
      </div>
    </div>
  );
};
