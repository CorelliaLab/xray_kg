# Fast/Slow Time-Scale Averaging

> **Rusty Review (EE–Physics Bridge)** · L3 · EE–Physics Bridges
>
> Splits particle motion into slow baseband drift X(t) plus fast carrier jitter ξ(t) (ω_sec << Ω). Substituting ξ back into the oscillating force rectifies cos²(Ωt) into a steady DC restoring force — the exact twin of synchronous DSP demodulation.

## Twin Question

How do you mathematically separate the fast ring-cycle wiggle from the slow overall motion of the particle to derive the effective trapping bowl?

## BSEE Intuition & Analogy

This is literally **RF carrier vs. baseband envelope separation** (or synchronous demodulation) from DSP!

Write the particle position as `x(t) = X(t) + ξ(t)`, where `X(t)` is the slow envelope (baseband) and `ξ(t)` is the tiny fast ripple at carrier frequency `Ω`:
1. **High-pass (fast) equation:** Only the fast curvature term survives: `ξ'' ≈ T_0 X cos(Ωt)` → double integration multiplies by `-1/Ω²`.
2. **Low-pass (DC / baseband) average:** Average `x'' = T_0 cos(Ωt)(X + ξ)` over one carrier cycle. The linear `X cos(Ωt)` term averages to `0`, while the mixed `ξ cos(Ωt)` term multiplies two carriers in phase (`-cos²(Ωt) = -½ - ½ cos(2Ωt)`), leaving a **pure DC baseband restoring force `-½ (T_0²/Ω²) X`**!

Just like a mixer/demodulator turning an AC carrier into a DC signal, the particle's own fast jitter mixes with the oscillating tide to generate a steady inward restoring force.

## Key Math & Proxima VIII Evidence

- **Two-Scale Ansatz (Kapitza / Dehmelt method):** `x(t) = X(t) + ξ(t)` with `|ξ| << |X|` and `ω_sec << Ω`.
- **Fast Response:** `ξ(t) = -(T_0 / Ω²) X cos(Ωt)`.
- **Cycle-Averaged Baseband ODE:** `X'' = <T_0 cos(Ωt) ξ(t)> = -(T_0² / Ω²) X <cos²(Ωt)> = -(T_0² / 2Ω²) X`.

## Scope & Where the Analogy Breaks

Requires clear spectral separation `Ω >> ω_sec` (just like baseband bandwidth `<<` carrier frequency in AM/FM). When `Ω` drops toward `ω_sec`, sidebands overlap and you enter Mathieu instability.

## Merged From Multiple Branches

- Ponderomotive derivation
- Adiabatic slow-envelope capture
