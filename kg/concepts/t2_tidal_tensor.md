# Gravitational Tidal Tensor (T_ij)

> **Unfamiliar Concept (Expanded by BSEE Twin)** · L2 · Dynamical & Field Theory
>
> The 3×3 spatial gradient of gravity T_ij = ∂_i g_j = -∂_i ∂_j Φ (measured in Eötvös, 1 E = 10⁻⁹ s⁻²). Laplace's equation forces Tr(T) = 0 in empty space, locking axial focusing to radial defocusing.

## Twin Question

Every table in Proxima VIII quotes numbers in 'E' (Eötvös) like '348 E' or '0.01 E' and talks about T_xx and T_ij. What exactly is the gravitational tidal tensor?

## BSEE Intuition & Analogy

If gravitational potential `Φ(r)` is the **voltage landscape** and gravitational acceleration `g = -∇Φ` is the **electric field**, then the **tidal tensor `T_ij`** is the **Hessian matrix (local curvature)** of that landscape — the exact same Hessian you see in ML loss surfaces!

Its eigenvalues tell you the local spring constant per unit mass along each axis (`a_i ≈ Σ T_ij Δx_j`):
- **Negative eigenvalue (`T_ii < 0`):** Restoring spring (focusing toward the center, like a valley).
- **Positive eigenvalue (`T_ii > 0`):** Anti-spring / hill (defocusing away from the center).

Here is the killer constraint from E&M: outside the source masses, Laplace's equation `∇²Φ = 0` says the **trace of `T` is identically zero**: `T_xx + T_yy + T_zz = 0`. For an axisymmetric ring (`T_yy = T_zz = T_rr`), that forces **`T_rr = -½ T_xx`**! Whenever you focus axially (`T_xx < 0`), you *must* defocus radially (`T_rr > 0`), and vice versa. Units: `1 Eötvös (E) = 10⁻⁹ s⁻²` (a `1 nm/s²` acceleration difference per meter of separation).

## Key Math & Proxima VIII Evidence

- **Definition:** `T_ij(r) = ∂g_j / ∂x_i = -∂²Φ / (∂x_i ∂x_j)` (symmetric `3×3` matrix, units `s⁻²`, `1 E = 10⁻⁹ s⁻²`).
- **Trace-Free Law (Vacuum):** `Tr(T) = -∇²Φ = 0` → `T_xx + T_yy + T_zz = 0`. Axisymmetry gives `T_rr = -½ T_xx`.
- **Proxima VIII Scale:** Earth surface vertical gravity gradient ≈ `3,080 E`; Proxima 3-ring Paul trap peaks at `348 E` (`156 E` RMS); Cubic 3-Design achieves `< 0.01 E` RMS (`0.06 E` peak); background gradient tolerance for open-loop `B4-W1` is `< 0.002 E`.

## Scope & Where the Analogy Breaks

Linear tidal approximation `g(r_0 + Δr) ≈ g(r_0) + T Δr` holds near the center; higher-order multipoles (`l >= 4`, like the Gerlich box's `r⁵` wall) appear when `T_ij = 0`.

## Merged From Multiple Branches

- Paul trap alternating tides (P8A)
- Quiet-start zero-tide condition (P8A.3)
- Separatrix hill curvature (P8B.2)
- P8C quietness metric |λ|_max (E)
- Fixed railway static residual tide (P8D.4)
