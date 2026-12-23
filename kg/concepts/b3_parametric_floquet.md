# Parametric Excitation & Floquet

> **Rusty Review (EE–Physics Bridge)** · L3 · EE–Physics Bridges
>
> When an oscillator's stiffness varies periodically (ω²(t + T) = ω²(t)), one-period evolution is a 2×2 matrix M (monodromy matrix). Stability holds iff both eigenvalues satisfy |μ| <= 1; |μ| > 1 causes exponential pumping.

## Twin Question

In undergraduate ODEs we mostly solved constant-coefficient systems; how do you analyze stability when the coefficient itself oscillates periodically in time?

## BSEE Intuition & Analogy

Think of **discrete-time state-space poles** (`z`-plane!) from DSP and digital control, applied once per drive period `T`!

Even though the continuous ODE `x'' + p(t) x = 0` has a time-varying coefficient `p(t + T) = p(t)`, integrating the 2D state `(x, x')` across **one full period `T`** gives a constant `2×2` transfer matrix `M` (`s_{n+1} = M s_n`), called the **Floquet / monodromy matrix**.

Because the system is lossless (Hamiltonian), `det(M) = 1`, so its two eigenvalues satisfy `μ_1 μ_2 = 1`:
- If `|Tr(M)| < 2`: complex conjugate pair **right on the unit circle** (`|μ_1| = |μ_2| = 1`) → **neutrally stable trapping**!
- If `|Tr(M)| > 2`: real pair (`|μ_1| > 1, |μ_2| < 1`) → **exponential parametric blow-up** (just like a `z`-plane pole leaving the unit circle)!

## Key Math & Proxima VIII Evidence

- **Floquet Map:** `s((n+1)T) = M s(nT)` with `s = [x, x']^T` and `det(M) = 1` (by Abel–Liouville identity).
- **Stability Criterion:** `|Tr(M)| < 2 ⇔ |μ_{1,2}| = 1` (stable); `|Tr(M)| > 2 ⇔` instability tongue (`q > 0.908` for pure cosine Mathieu).
- **EE Analog:** Varactor parametric amplifiers and pumped LC circuits intentionally sit near `|Tr(M)| > 2` for gain; the Paul trap must stay strictly inside `|Tr(M)| < 2`.

## Scope & Where the Analogy Breaks

Notice that `|μ| = 1` means *marginal* stability (never strictly inside the unit circle `|μ| < 1`), which is another way of seeing Liouville's no-cooling rule!
