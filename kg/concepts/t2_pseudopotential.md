# Ponderomotive Pseudopotential

> **Unfamiliar Concept (Expanded by BSEE Twin)** · L2 · Dynamical & Field Theory
>
> Oscillating an inhomogeneous saddle gradient T(t) = T_0 cos(Ωt) creates tiny out-of-phase micromotion that time-averages into a strictly positive 3D trapping bowl U_eff ∝ (T_0² / 4Ω²) r².

## Twin Question

Wait — if a ring pushes outward half the time and pulls inward half the time with zero average force, why doesn't the net effect just cancel out to zero? How does oscillation create a stable trap?

## BSEE Intuition & Analogy

This is pure **DSP demodulation / nonlinear rectification** applied to mechanics! Suppose a particle sits at average position `X > 0` while the gradient oscillates `T(t) = T_0 cos(Ωt)`:

1. Because acceleration is `x'' = T_0 cos(Ωt) · x`, the fast response `ξ(t)` integrates `cos(Ωt)` **twice**, picking up a **`180°` phase flip** (`-1/Ω²`): `ξ(t) ≈ -(T_0 / Ω²) X cos(Ωt)`.
2. That means when the tide is pushing **outward** (`cos > 0`), the particle has momentarily jittered slightly **closer** to the origin (weaker field); when the tide pulls **inward** (`cos < 0`), the particle has jittered slightly **farther** out (stronger field)!
3. Plugging `x = X + ξ` back into `T(t) x` multiplies `cos(Ωt) · (-cos(Ωt)) = -cos²(Ωt)`, whose DC average is **`-1/2`**! Because `T_0² > 0` regardless of sign, it focuses on **both** axial and radial axes simultaneously!

## Key Math & Proxima VIII Evidence

- **Equation of Motion:** `x'' = T(t) x` with `T(t) = T_0 cos(Ωt)` and `Ω >> ω_sec`.
- **Fast Micromotion:** `ξ(t) ≈ -(T_0 / Ω²) X cos(Ωt)`.
- **Slow Secular Restoring Force:** `X'' = <T(t) ξ(t)> = -(T_0² / (2 Ω²)) X = -ω_sec² X`.
- **Effective Bowl:** `U_eff(r) = ½ ω_sec² r²` with `ω_sec = T_rms / Ω` (equivalently `T_0 / (√2 Ω)`). Notice stiffness scales as `T_rms² / Ω²`, directly tying trap strength to tidal stress!

## Scope & Where the Analogy Breaks

The adiabatic pseudopotential approximation breaks down when the drive frequency `Ω` is too slow relative to `√T_0` — that is exactly where the full Mathieu equation stability boundary (`q > 0.908`) takes over.

## Merged From Multiple Branches

- Paul trap 3D confinement (P8A)
- P8C Parseval stiffness bound
- Quiet-start capture well
