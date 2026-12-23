# Zero-DC Quiet-Start Ramp

> **Unfamiliar Concept (Expanded by BSEE Twin)** · L1 · Trap & Delivery Mechanics
>
> Captures a particle from a static zero-tide park (0.02 E) by ramping ring oscillation along an exact cycle-averaged zero-DC curve <T_xx(η)> = 0, avoiding the -48.15 E defocusing bias that causes naive midpoint ramps to spill.

## Twin Question

Why did simply ramping up the ring oscillation from the midpoint radius (28.5 cm) spill the particle in 6.4 hours, and what is a 'Zero-DC Variable-Stroke Ramp'?

## BSEE Intuition & Analogy

Think of an AC-coupled amplifier or DC-biased switching converter: if your waveform has an unintended **DC offset** during soft-start, your signal rails before the AC loop ever takes hold.

Because the tidal gradient of a ring is a nonlinear function of radius `R` (flipping sign at `R = √2 d_flank`), simply starting halfway between `12 cm` and `45 cm` (`R = 28.5 cm`) does **not** give zero tide! At `28.5 cm`, the flanking rings sit past `√2 d_flank = 20.78 cm`, so both center and flanking rings defocus radially at the same time (`-48.15 E` DC push), ejecting the particle in `6.41 h`.

The fix (`zero_dc_ring_radii(eta, phase)`) solves a lookup spline so that for every intermediate stroke amplitude `η ∈ [0, 1]`, the cycle-averaged DC tide `<T_xx(η)> = 0` identically — starting from a silent `0.02 E` park and smoothly ramping to full capture.

## Key Math & Proxima VIII Evidence

- **Naive Midpoint Ramp (`R_c = R_f = 28.5 cm`, 6 cycles):** `R_f > √2 d_flank = 20.78 cm` produces **`-48.15 E` static DC radial defocusing** → **`SPILLED` at `6.41 h`**.
- **Static Zero-Tide Park:** `(R_f = 0.150 m, R_c = 0.1301 m)` achieves `T_ij(0) ≡ 0` identically (`|T| = 0.02 E` at `2 mm` off-axis).
- **Zero-DC Spline Ramp (`P8A.3`):** 4-cycle (`7.81 h`) and 8-cycle (`15.62 h`) ramps both **`CAPTURE & CARRY`** (`max_off = 5.08–5.18 mm`, arrival `1.11–2.67 mm`). Combined with 2-pulse braking (`B4-Quiet`), handoff reaches `(0.180 mm, 0.0004 µm/s)`.

## Scope & Where the Analogy Breaks

Guarantees zero cycle-averaged DC bias only at the nominal center; large initial offsets or background static gradients (`>= 0.20 E`) still break the symmetry.
