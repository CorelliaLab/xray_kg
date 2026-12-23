# Open-Loop Fragility vs. Feedback

> **L0 · Horizon Claim (Proxima VIII)** · L0 · Horizon (Proxima VIII)
>
> Explains the central P8C–P8D contrast: open-loop Hamiltonian trapping preserves phase-space area (0.9999x) and fails 0/50 held-out trials at 156 E tide, whereas optical closed-loop feedback exports entropy for 51,437x compression, <0.01 E tide, and 50/50 delivery.

## Twin Question

Why did the open-loop 3-ring Paul trap pass all four targets on the nominal run yet collapse to 0/50 on held-out Monte Carlo trials — and how does optical feedback simultaneously make the ride 10,000x quieter?

## BSEE Intuition & Analogy

In ML terms, open-loop `B4-W1` is severely **overfit to one training trajectory**: it hits `(1.02 mm, 0.013 µm/s)` by timing two braking kicks to sub-minute precision on a razor-thin saddle point. Evaluate it on 50 held-out test draws with tiny initial jitter and accuracy drops to `0%`.

In Control terms, an open-loop conservative field has **zero damping** — its poles sit on the imaginary axis (or mirror pairs `±λ` on a saddle). You can rotate a distribution of initial errors in phase space, never shrink it. Adding `1–10 µm` optical position sensing lets a PD controller place closed-loop poles strictly in the left half-plane, shrinking the error cloud by `51,437×` while applying gentle dipole trims instead of violent `348 E` alternating tides.

## Key Math & Proxima VIII Evidence

- **Single-Parameter Cliffs (`P8D.1`):** Shifting Pulse 2 start by just `±120 s` (`0.04%` of 76 h) blows 24 h drift from `1.97 mm` to `18.6–19.0 mm`. Drive frequency error `±0.10%` → `25.0 mm`; initial offset `±0.50 mm` → `75–79 mm`.
- **Held-Out Monte Carlo (`P8D.2`, `seed = 202699`, `N = 50`):** Open-loop `B4-W1` scores **`0/50`** in `L1_DragFreeLab` (median `74.2 mm`) and **`0/50`** in `L2_ModerateEng` (median `279.4 mm`). Closed-Loop Cubic scores **`50/50`** in both (`2.76 mm` and `4.14 mm` medians).
- **Thermodynamic Split (`P8D.3`):** Open-loop phase-space area ratio = **`0.9999×`**; Closed-loop RMS emittance drops **`51,437×`**.

## Scope & Where the Analogy Breaks

As `PAPERS_TO_CODE.md` notes for §4.2, the Monte Carlo comparison changes both the hardware geometry (3-ring vs. 8-mass cube) and the controller (open-loop vs. feedback) together — isolating pure feedback gain would hold hardware fixed.
