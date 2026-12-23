# Axisymmetric Ring Gravity & Bore

> **Rusty Review (EE–Physics Bridge)** · L3 · EE–Physics Bridges
>
> A mass ring of radius R produces exact axial field g_x = -G M x / (x² + R²)^(3/2) — identical to a charged ring in E&M. Its axial gradient T_xx changes sign precisely at |x| = R/√2, dictating every ring geometry in Proxima VIII.

## Twin Question

Why did R_f = 28.5 cm > √2 d_flank suddenly flip the sign of the tidal force in quiet-start, and why does the withdrawal impulse formula have (s² + R_max²)^(3/2) in the denominator?

## BSEE Intuition & Analogy

Remember the classic sophomore Physics II / E&M exam problem: **find the electric field on the axis of a uniformly charged ring of radius `R`**! By circular symmetry, sideways components cancel and every mass element contributes a factor `x / √(x² + R²)`, giving:
**`g_x(x) = -G M x / (x² + R²)^(3/2)`**.

Look at the shape of that curve:
- At the ring center (`x = 0`), `g_x = 0` and pulls **inward** (`T_xx = ∂g_x/∂x < 0`) — axially focusing!
- At **`|x| = R / √2`**, `|g_x|` hits its peak (`∂g_x/∂x = 0`) — zero tide!
- Farther out (`|x| > R / √2`), gravity weakens with distance so the slope **flips positive (`T_xx > 0`)** — axially defocusing (and radially focusing)!

That single sophomore formula explains **four** parts of Volume VIII at once: (1) how center vs. flanking rings create opposite-sign tides, (2) why `R_f > √2 d_flank` broke quiet-start (`-48 E`), (3) the exact withdrawal impulse integral `∫ g_x(s) dt = GM / (R_max v_w)`, and (4) why bore clearance `R >= 0.08 m` matters.

## Key Math & Proxima VIII Evidence

- **On-Axis Ring Field:** `g_x(x) = -G M x / (x² + R²)^(3/2)`.
- **On-Axis Axial Tide:** `T_xx(x) = ∂g_x/∂x = -G M (R² - 2 x²) / (x² + R²)^(5/2)`.
- **Sign-Flip Condition:** `T_xx = 0 ⇔ R = √2 |x|` (the **Helmholtz-cone angle** used in both the zero-tide park and the `l = 4` Gerlich box!).
- **Exact Withdrawal Integral:** `∫_0^∞ G M s / (s² + R_max²)^(3/2) ds = G M / R_max` → `|Δv|_w = G M / (R_max v_w)`.

## Scope & Where the Analogy Breaks

Off-axis ring gravity (`r_⊥ > 0`) has no elementary closed form and is computed via complete elliptic integrals (`K(m), E(m)`) in `p8_core.py`.

## Merged From Multiple Branches

- 3-ring Paul trap kernel
- Quiet-start R = √2 d_flank sign flip
- Withdrawal impulse exact integral
- Helmholtz-cone Gerlich condition
- Fixed railway retracted ring tide
