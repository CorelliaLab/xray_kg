# Mathieu Equation & Stability

> **Unfamiliar Concept (Expanded by BSEE Twin)** · L2 · Dynamical & Field Theory
>
> Periodic quadrupole motion obeys x'' + (a - 2q cos 2τ) x = 0. Stability holds only for q < 0.908 (at a = 0): driving too slowly or pulsing at 25% duty crosses the boundary into exponential parametric spill.

## Twin Question

Why did pulsing the Paul trap at 25% duty cycle to buy more quiet time suddenly spill at 13 hours, and what is the 'Mathieu instability boundary q_max ≈ 0.908'?

## BSEE Intuition & Analogy

The pseudopotential story assumes the drive `Ω` is much faster than the particle's oscillation. What if you slow `Ω` down (or crank up `T_0` / pulse harder at lower duty cycle) to keep the same trapping stiffness?

Just like pushing a child on a swing at **twice the natural frequency**, once the oscillating gradient period approaches the particle's own response time, the micromotion no longer stays safely `180°` out of phase — it locks into **parametric resonance** and pumps energy *exponentially* into the particle until it hits the bore wall!

The Mathieu diagram is the exact `(a, q)` stability map (`a` = static DC bias, `q` = AC drive amplitude normalized by `Ω²`): for `a = 0`, you must stay strictly inside **`0 < q < 0.908`** — and if `a ≠ 0` (like the naive midpoint ramp's `-48 E` DC bias), the stable zone shrinks or vanishes completely.

## Key Math & Proxima VIII Evidence

- **Canonical Mathieu ODE:** `d²x/dτ² + (a - 2 q cos 2τ) x = 0`, where `τ = Ω t / 2`, `a = -4 T_DC / Ω²`, and `q = 2 T_AC / Ω²`.
- **First Stability Tongue (`a = 0`):** Bounded strictly by **`q < q_max ≈ 0.908`**.
- **Proxima VIII (`P8C`):** `50%` duty pulsed coast (`T = 2.73 h`) stays inside the stable tongue (`TRAPPED`, `50.9%` quiet `< 1 E`); dropping duty to `25%` forces period `T = 6.89 h` to preserve stiffness, pushing past `q_max ≈ 0.908` → **`SPILLED` at `13 h`**.

## Scope & Where the Analogy Breaks

Exact Mathieu applies to pure sinusoidal `T(t)`; pulsed/square waveforms use generalized Meissner/Hill Floquet matrices with the same stability-tongue structure.

## Merged From Multiple Branches

- Paul trap drive period limit
- P8C 25%-duty pulsed spill
- Quiet-start DC bias stability
