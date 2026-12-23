# Liouville Phase-Space Conservation

> **Unfamiliar Concept (Expanded by BSEE Twin)** · L2 · Dynamical & Field Theory
>
> Any open-loop Hamiltonian gravity schedule preserves 6D phase-space volume identically (det J = 1; verified 0.9999x in P8D.3). It can shear errors but never cool a cloud — only sensing + dissipative feedback can compress emittance (51,437x).

## Twin Question

Why does Volume VIII treat 'Liouville's Theorem' as an unbreakable wall separating open-loop traps from closed-loop feedback, even when the rings move in clever time-dependent ways?

## BSEE Intuition & Analogy

Imagine a drop of ink floating in an incompressible liquid (water). You can stir, stretch, twist, and fold that drop into a paper-thin ribbon, **but its total volume can never shrink**.

In `(x, v_x)` phase space, any time-varying conservative gravitational force — no matter how clever your ring trajectory or braking pulses are — acts like an **incompressible fluid** (`area_final = area_initial`).

That directly explains why `B4-W1` failed `0/50` held-out trials: if you squeeze a cloud of uncertain initial positions down in `Δx`, Liouville's theorem *forces* the velocity spread `Δv_x` to blow up proportionally (`25×` velocity stretch in `P8D.3`!), which then explodes into `29.8 mm` RMS drift over 24 hours! To actually **cool** (shrink) the cloud, you must violate Hamiltonian conservation by **measuring** where the particle is and actively dissipating its error energy (`51,437×` compression in the closed-loop cube).

## Key Math & Proxima VIII Evidence

- **Liouville's Theorem:** For any Hamiltonian `H(q, p, t)` (including explicitly time-dependent open-loop `Φ(r, t)`), the phase-space flow has `∇·(q̇, ṗ) = 0`, so symplectic map Jacobian satisfies `det(J) ≡ 1` and phase volume `∫ dq dp` is strictly invariant.
- **Proxima VIII Verification (`P8D.3`, 24-point boundary ellipse):**
  - Initial `(x, v_x)` area: `0.015529 mm·µm/s`.
  - Open-loop `B4-W1` at handoff & `+24 h`: **`0.015528` (ratio = `0.9999×`)**, `rms(dv_x)` stretches `25×` to `0.356 µm/s`, growing to `rms(dx) = 29.84 mm` at `+24 h`.
  - Closed-Loop Cubic Feedback at `+24 h`: RMS emittance shrinks **`51,437×`** (`rms(dx) = 0.0226 mm`, `rms(dv_x) = 0.00026 µm/s`).

## Scope & Where the Analogy Breaks

Liouville forbids shrinking *ensemble* phase-space volume open-loop; it does NOT forbid steering a single perfectly known point to `(0, 0)` (which is why `B4-W1` passes nominal `PPPP` while failing `0/50` perturbed trials).

## Merged From Multiple Branches

- Open-loop 0/50 Monte Carlo ceiling (P8D.2)
- Two-pulse brake velocity stretch (P8B/P8D.3)
- Closed-loop dissipative entropy export (P8D.3)
