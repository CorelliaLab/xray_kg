# Hamiltonian Flow & Phase Space

> **Rusty Review (EE–Physics Bridge)** · L3 · EE–Physics Bridges
>
> Viewing mechanics in (position, velocity) state space turns Newton's 2nd law into a 2D/6D vector flow (ẋ, v̇). Conservative forces have strictly zero phase-space divergence (∂ẋ/∂x + ∂v̇/∂v = 0), preserving area identically.

## Twin Question

I remember plotting state-space trajectories in control theory, so what makes a 'Hamiltonian' phase-space flow special compared to an ordinary damped circuit?

## BSEE Intuition & Analogy

You already know **phase portraits** from Control (`(x, ẋ)`) and **RLC circuits** (`(v_C, i_L)`):
- In an **RLC circuit with a resistor `R > 0`**, trajectories spiral inward to `(0, 0)` — a cloud of initial voltages shrinks to a point because the resistor dissipates energy as heat (`divergence < 0`).
- In a **lossless LC circuit** (or a particle moving purely under gravity `Φ(r, t)`), there is **no resistor**! Every coordinate obeys Hamilton's equations (`ẋ = v`, `v̇ = -∇Φ(x, t)`). Compute the divergence of that velocity field in state space: `∂(v)/∂x + ∂(-∇Φ(x, t))/∂v = 0 + 0 = 0`!

Because the state-space flow has **zero divergence** even when `Φ(x, t)` changes in time, no region of initial conditions can ever shrink — that one-line calculation *is* the proof of Liouville's theorem!

## Key Math & Proxima VIII Evidence

- **Hamilton's Equations:** `q̇_i = ∂H/∂p_i`, `ṗ_i = -∂H/∂q_i` with `H = |p|²/(2m) + m Φ(q, t)`.
- **Phase-Space Divergence:** `∑_i (∂q̇_i/∂q_i + ∂ṗ_i/∂p_i) = ∑_i (∂²H/∂q_i∂p_i - ∂²H/∂p_i∂q_i) ≡ 0`.
- **Consequence:** Area/volume element `dV` evolves as `dV/dt = (div f) V = 0`, so `det(J_flow) ≡ 1` identically.

## Scope & Where the Analogy Breaks

Holds strictly for conservative forces without velocity-dependent damping or measurement feedback. Once optical sensing drives an actuator `u(x̂, v̂)`, `∂v̇/∂v = -k_d < 0` breaks divergence-free flow!

## Merged From Multiple Branches

- Liouville proof substrate
- Separatrix phase portrait
- Adiabatic action area ∮ p dq
