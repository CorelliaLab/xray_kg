# Parseval RMS-Tide Obstruction

> **Unfamiliar Concept (Expanded by BSEE Twin)** · L2 · Dynamical & Field Theory
>
> Combines the ponderomotive stiffness bound ω_sec² <= T_rms²/Ω² with Parseval's theorem to prove that open-loop linear Paul capture cannot simultaneously stay below 1 E and hold a particle during 60 cm / 60 h transit.

## Twin Question

How does Parseval's theorem from DSP show up in a gravity paper to forbid a 'quiet' open-loop Paul trap?

## BSEE Intuition & Analogy

In DSP, Parseval's theorem says you cannot cheat signal energy by reshaping a waveform in time — total time-domain mean-square power `T_rms²` equals the sum of harmonic powers `Σ |T_k|²`.

For an oscillating quadrupole trap, each harmonic `kΩ` contributes ponderomotive stiffness `∝ |T_k|² / (kΩ)² <= |T_k|² / Ω²`. Summing over all harmonics immediately gives a hard inequality:
**`ω_sec² <= T_rms² / Ω²`**!

To carry a particle across `60 cm` in `60 h` without spilling, you need a minimum secular trap stiffness `ω_sec`, AND Mathieu stability (`q < 0.908`) stops you from making `Ω` arbitrarily small. Plugging both bounds in forces **`T_rms ~ 156 E`** — no clever pulse shaping can escape it! You can bunch the pulses together (`50%` duty) to get `51%` quiet coasting windows, but pushing further (`25%` duty) trips the Mathieu boundary.

## Key Math & Proxima VIII Evidence

- **Harmonic Stiffness Bound (`P8C` §1):** Expanding zero-mean periodic `T(t) = Σ_k T_k e^{ikΩt}` gives `ω_sec² ≈ Σ_{k>=1} |T_k|² / (k² Ω²) <= (1/Ω²) Σ |T_k|² = T_rms² / Ω²` (by Parseval's theorem).
- **Quantitative Trade-Off (`P8C`):**
  - Continuous 3-Ring Paul: `RMS_T = 155.9 E`, `0.4%` quiet (`< 1 E`).
  - Pulsed `50%` duty: `RMS_T = 144.9 E`, **`50.9%` quiet** (`TRAPPED`).
  - Pulsed `25%` duty: crosses `q_max ≈ 0.908` → **`SPILLED` at `13 h`**.
  - Closed-Loop Cubic (escapes linear Paul paradigm via dipole feedback): **`< 0.01 E` RMS**, **`100%` quiet**.

## Scope & Where the Analogy Breaks

Applies strictly to open-loop linear quadrupole (`l = 2`) ponderomotive trapping; higher multipoles (`l = 4` Gerlich) or active dipole feedback bypass it.
