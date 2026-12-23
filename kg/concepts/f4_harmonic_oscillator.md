# 2nd-Order ODEs & RLC Oscillators

> **Familiar Sophomore BSEE Leaf (Recursion Stop)** · L4 · Sophomore BSEE Leaves
>
> Familiar BSEE leaf: x'' + ω² x = 0 (imaginary poles ±jω, stable oscillation) vs. x'' - λ² x = 0 (real poles ±λ, unstable saddle) — identical to lossless LC tanks vs. unstable positive-feedback circuits.

## Twin Question

[STOP — Familiar Sophomore Leaf] Quick refresher on 2nd-order linear ODE poles: stable oscillation vs. exponential saddle instability.

## BSEE Intuition & Analogy

You've solved `L C v'' + v = 0` a hundred times in circuits and signals:
- **Restoring stiffness (`x'' + ω² x = 0`):** Poles at **`s = ±jω`** on the imaginary axis → bounded sinusoidal oscillation (`A cos(ωt + φ)`).
- **Defocusing anti-stiffness (`x'' - λ² x = 0`):** Poles at **`s = ±λ`** on the real axis → one decaying mode (`e^{-λt}`, the separatrix!) and one exploding mode (`e^{+λt}`, spilling off the saddle!).
- **Adding damping (`+ 2ζω x'`):** Shifts poles left into the **LHP** (`Re(s) < 0`) → trajectories converge to zero (what closed-loop PD feedback adds, and what Hamiltonian gravity lacks!).

## Key Math & Proxima VIII Evidence

- **Stable Valley:** `x'' + ω² x = 0 ⇒ x(t) = c_1 cos(ωt) + c_2 sin(ωt)`.
- **Unstable Hill:** `x'' - λ² x = 0 ⇒ x(t) = c_- e^{-λt} + c_+ e^{+λt}`.

## Scope & Where the Analogy Breaks

Twin familiarity: HIGH (Sophomore Circuits / DiffEq). Recursive prerequisite dive stops here.
