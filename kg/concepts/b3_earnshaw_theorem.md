# Earnshaw's Theorem (No Static Trap)

> **Rusty Review (EE–Physics Bridge)** · L3 · EE–Physics Bridges
>
> Because ∇²Φ = 0 in empty space, a static gravitational (or electrostatic) potential cannot have a 3D local minimum — only saddle points. Every static trap leaks along at least one axis, forcing dynamic oscillation or active feedback.

## Twin Question

Wait — why can't we just arrange a clever static cage of masses that holds the particle peacefully in the middle with zero moving parts?

## BSEE Intuition & Analogy

You probably saw this in sophomore/junior E&M under **conductor & electrostatic physics**: you cannot levitate a static point charge in empty space using only static charges or DC electrodes!

The proof is one line of calculus: in source-free space, Laplace's equation says **`∂²Φ/∂x² + ∂²Φ/∂y² + ∂²Φ/∂z² = 0`**. For a 3D minimum (stable trap in all directions), *all three* second derivatives would have to be strictly positive — which is impossible if their sum is zero! At least one axis must curve downward like a saddle.

Since Newtonian gravity obeys the **exact same `1/r` law and `∇²Φ = 0`** as electrostatics, static mass cages are mathematically impossible too. There are only two ways around Earnshaw in classical physics: **(1) oscillate the saddle dynamically** (Paul trap) or **(2) measure & actively stabilize** (closed-loop feedback) — literally the two main architectures of Proxima VIII!

## Key Math & Proxima VIII Evidence

- **Laplace Condition (Source-Free):** `∇²Φ = ∂_xx Φ + ∂_yy Φ + ∂_zz Φ = 0`.
- **Mean-Value Property of Harmonic Functions:** `Φ(r_0)` equals its average over any surrounding empty sphere — so it can have no strict local minimum or maximum in empty space.
- **Proxima VIII Consequence:** Directly explains why the equal-mass static single ring and 4-ring Maxwell controls (`P8A.2`, `P8C`) spill in `1–13 h`.

## Scope & Where the Analogy Breaks

Applies to static conservative inverse-square fields in source-free space. Time-varying fields (Paul trap), active sensing feedback (Cubic 3-Design), or diamagnetism (`μ_r < 1`, which has no gravitational analog!) are required to bypass it.

## Merged From Multiple Branches

- Why static gravity cannot trap (P8A)
- Trace-free tidal tensor constraint (P8C)
- Why multipole cavities need active feedback (P8C)
