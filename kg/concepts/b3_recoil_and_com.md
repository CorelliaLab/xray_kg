# Action–Reaction & Non-Inertial Frames

> **Rusty Review (EE–Physics Bridge)** · L3 · EE–Physics Bridges
>
> Accelerating the 50 kg carriage creates a fictitious force -m A(t) in the carriage frame and shifts system center-of-mass by M ΔX = 30 kg·m (6,030 kg·m on -120 m withdrawal), requiring external thrust unless symmetrically split.

## Twin Question

Why does Volume VIII keep auditing 'agency, center-of-mass, and reaction forces' in P8D.4 — isn't this just moving a 50 kg machine along a track?

## BSEE Intuition & Analogy

Remember Project Proxima started from a warp-drive / reactionless-propulsion inquiry — so `P8D.4` performs an airtight **Newton's 3rd law audit** to make sure zero 'magic propulsion' snuck into the simulation.

Two clean physics facts govern the whole accounting:
1. **Carriage-frame equivalence (`P8A.1`):** Analyzing the particle in the carriage's moving coordinate frame `ξ = x - X(t)` simply adds a uniform fictitious acceleration `-A(t) = -X''(t)` (like feeling pushed back into your car seat). Both lab-frame and carriage-frame solvers agree to machine precision.
2. **Momentum & CoM bookkeeping:** Accelerating `50 kg` to `0.50 m/s` for intact withdrawal requires `25 N·s` of external impulse from a rail or spacecraft thruster (`M ΔX = 6,030 kg·m`). Splitting the carriage symmetrically (`+25 kg` left, `+25 kg` right) keeps the system center of mass **stationary** (`M ΔX ≡ 0`, `F_ext,net ≡ 0.000 N`) — purely internal actuator work!

## Key Math & Proxima VIII Evidence

- **Non-Inertial Transform:** `ξ'' = g_rings(ξ, t) - X''(t)` (verified lab vs. carriage match in `P8A.1`).
- **Transit Budget (`60 cm / 60 h`):** `F_ext,peak = 3.71 × 10⁻⁹ N`, `p_peak = 2.60 × 10⁻⁴ N·s`, `M ΔX = 30.0 kg·m`.
- **Intact `-120.6 m` Withdrawal (`0.50 m/s`):** `F_ext,peak = 4.688 N`, `p = 25.0 N·s`, `E_k = 6.25 J` vs `1.36 × 10⁻¹⁷ J` on a `1 mg` particle (energy ratio `2.17 × 10⁻¹⁸`).
- **Symmetric Split (`±8 m` at `0.05 m/s`):** `F_ext,net ≡ 0.000 N`, `M ΔX ≡ 0.0 kg·m`, internal actuator force `0.2344 N`.

## Scope & Where the Analogy Breaks

Confirms the apparatus is an externally powered gravitational tweezers, never a reactionless drive.

## Merged From Multiple Branches

- Carriage frame equivalence (P8A.1)
- Withdrawal reaction audit (P8D.4)
- Mutual receiver pull (P8B.3)
