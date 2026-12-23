# Closed-Loop Cubic 3-Design

> **Unfamiliar Concept (Expanded by BSEE Twin)** · L1 · Trap & Delivery Mechanics
>
> Eight 6.25 kg corner masses on cube diagonals (36.7 cm clear bore) cancel static dipole, quadrupole, and octupole fields (<0.01 E RMS) while optical-sensing corner trims steer the particle to 50/50 held-out delivery.

## Twin Question

What is an '8-mass Cubic 3-Design carriage', why did an earlier 6-mass octahedron slingshot the particle 34 meters, and how does tiny corner breathing steer the particle with <0.01 E tide?

## BSEE Intuition & Analogy

Picture placing 8 identical `6.25 kg` balls on the 8 corners of a cube surrounding the particle. By pure cubic symmetry, the static force (`l=1`), tidal gradient (`l=2`), and next distortion (`l=3`) **all cancel to exact zero** at the center — creating a dead-quiet gravity cavity (`< 0.01 E`, over `10,000×` quieter than the Paul trap).

To push the particle gently in any direction `δ`, you breathe the corners radially (`R_s = R_0 - s·δ`), creating a pure uniform linear acceleration `a ∝ δ` with only tiny second-order `O(δ²)` tidal leakage (`0.06 E` peak). Feeding back `1–10 µm` optical position measurements (`60–300 s` latency) turns an unstable plant into a rock-solid, overdamped closed-loop servo (`50/50` held-out success).

**Why a cube instead of an octahedron?** Putting masses directly on the `±x, ±y, ±z` axes worked during transit, *until withdrawal*: retreating along `-x` drove the `+x` mass straight through the particle's spot, slingshotting it **`34.35 m`**! Corner diagonals open a `36.74 cm` clear tunnel along all three axes.

## Key Math & Proxima VIII Evidence

- **Geometry (`P8C` §3):** `8 × 6.25 kg = 50 kg` along `u_s = (±1, ±1, ±1)/√3` at `R_0 = 0.45 m` (`36.74 cm` clear axial bore); radial trims `R_s = R_0 - s·δ` generate isotropic control `a = (2 G M / (√3 R_0³)) δ`.
- **Quietness (`P8C`):** Peak tide **`0.06 E`**, RMS tide **`< 0.01 E`**, **`100.0%`** of transit below `1 E`, 2-probe drift `118.7 µm`.
- **Robustness (`P8D.2–3`):** **`50/50 (100%)`** `PPPP` in both `L1` (`2.76 mm` median) and `L2` (`4.14 mm` median); **`51,437×`** RMS emittance compression; clean `-120 m` withdrawal (`2.69 mm` 24 h max, `0.856 mm` residual pull).

## Scope & Where the Analogy Breaks

Requires optical sensing (meaning the particle is no longer strictly unmeasured) and space-grade drag-free isolation (`|a_bg| < 2.7 × 10⁻¹² m/s²`). Finite corner-mass machining errors (`±0.1%`) may require integral trim (`PID` instead of `PD`).

## Merged From Multiple Branches

- P8C quiet closed-loop carriage
- P8D.2 held-out winner
