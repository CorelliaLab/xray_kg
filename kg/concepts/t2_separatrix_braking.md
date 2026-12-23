# Phase-Space Saddle & Separatrix

> **Unfamiliar Concept (Expanded by BSEE Twin)** · L2 · Dynamical & Field Theory
>
> A static defocusing gravitational hill (x'' = +λ² x) creates a hyperbolic saddle in (x, v) phase space whose stable manifold (separatrix) decelerates an inbound particle to rest at the crest — with exponential e^{+λt} sensitivity.

## Twin Question

What is a 'separatrix' in the Two-Pulse Separatrix Brake, and why does riding it produce exact stopping on paper yet extreme sensitivity to tiny errors?

## BSEE Intuition & Analogy

Picture a ball rolling toward the top of a smooth symmetric hill (`x = 0`). In `(x, v)` phase space, the trajectories form an **X-shaped saddle**:
- Too fast → rolls over the crest and escapes to `+∞`.
- Too slow → stalls early and rolls back down to `-∞`.
- **Exactly on the dividing line (the separatrix, `v = -λ x`):** the ball climbs smoothly up the slope and coasts asymptotically to **dead rest `(0, 0)` right at the crest**!

In EE terms, `x'' - λ² x = 0` has one **stable LHP pole (`-λ`)** and one **unstable RHP pole (`+λ`)**. The separatrix excites *only* the decaying `e^{-λt}` mode with zero projection onto the growing `e^{+λt}` mode. Any tiny timing error (`±120 s`) or position jitter leaks a nonzero seed into `e^{+λt}`, which amplifies exponentially!

## Key Math & Proxima VIII Evidence

- **Saddle Dynamics:** `x'' = +λ² x` (`λ = √T_hill > 0`) → `x(t) = c_- e^{-λt} + c_+ e^{+λt}`.
- **Separatrix Condition:** `c_+ = 0 ⇔ v = -λ x` (approaches `(0, 0)` exponentially).
- **Proxima VIII (`P8B.2` & `P8D.1`):** Pulse 1 uses `+348 E` axial hill (`λ_x ≈ 5.9 × 10⁻⁴ s⁻¹`); Pulse 2 uses `+116 E` radial hill (`λ_r ≈ 3.4 × 10⁻⁴ s⁻¹`). Nominal handoff hits `(1.02 mm, 0.013 µm/s)`, while `±120 s` shift leaks into `c_+ e^{+λt}` and blows 24 h drift to `18.6–19.0 mm`.

## Scope & Where the Analogy Breaks

Open-loop separatrix braking is equivalent to delta-kick cooling on a single state; it requires `δt_rel` accuracy better than `±58 s` out of `76.3 hours`.
