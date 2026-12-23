# Adiabatic Invariance & DC Drift

> **Unfamiliar Concept (Expanded by BSEE Twin)** · L2 · Dynamical & Field Theory
>
> Slowly varying trap strength preserves phase-space action J = ∮ p dq — which helps capture during a zero-DC ramp-up, hurts during ramp-down (widening the orbit), and fails immediately if any static DC tide tilts the well.

## Twin Question

Why does slowly ramping the trap UP capture cleanly (B4-Quiet), yet slowly ramping the trap DOWN (protocol B3) fail to leave the particle stationary?

## BSEE Intuition & Analogy

Think of slowly shortening or lengthening a pendulum string (or slowly tuning the capacitance of an LC tank): the energy changes, **but the ratio `E / ω` (the phase-space area `J = ∮ p dq`) stays constant**!

Look at what `J = m ω A² = const` implies for orbit amplitude `A ∝ ω^{-1/2}` and speed `v ∝ ω^{+1/2}`:
- **Ramping UP (`ω` increases):** The bowl tightens and pulls the particle inward (`A` shrinks!), *as long as* you hold zero DC bias (`<T_xx> = 0`) so the bowl doesn't tip sideways during the ramp.
- **Ramping DOWN (`ω → 0`, protocol `B3`):** Yes, velocity drops (`v ∝ √ω`), **but amplitude blows up (`A ∝ 1/√ω`)**! Before `v` gets small enough, the particle drifts past `5.6 mm` and coasts `29.5 mm` away over 24 hours.

## Key Math & Proxima VIII Evidence

- **Adiabatic Action Invariant:** `J = ∮ p dq = π m ω_sec A² ≈ const` when `|ω̇_sec| << ω_sec²`.
- **Ramp-Up (`P8A.3`):** Zero-DC 4-cycle (`7.81 h`) and 8-cycle (`15.62 h`) ramps tighten capture cleanly (`max_off = 5.08–5.18 mm`).
- **Ramp-Down (`P8B.2`, protocol `B3`):** 8-cycle adiabatic zero-DC ramp-down widens handoff to **`r = 5.607 mm, v = 0.255 µm/s`**, yielding **`29.52 mm`** 24 h drift (`PFFP` fail).

## Scope & Where the Analogy Breaks

Adiabatic invariance requires slow parameter change (`>> 1` secular period) and breaks near zero stiffness (`ω_sec → 0`) where the secular period diverges.
