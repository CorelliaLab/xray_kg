# Fourier, Parseval & Demodulation

> **Familiar Sophomore BSEE Leaf (Recursion Stop)** · L4 · Sophomore BSEE Leaves
>
> Familiar BSEE leaf: DSP core — Parseval equates time-domain RMS power to spectral energy Σ|X_k|², and multiplying two signals at frequency Ω rectifies cos²(Ωt) into a 1/2 DC component.

## Twin Question

[STOP — Familiar Sophomore Leaf] Quick refresher on Parseval's theorem and trigonometric carrier rectification from Signals & Systems / DSP.

## BSEE Intuition & Analogy

Two DSP identities you already carry in muscle memory power both the **Paul trap** and its **quietness limit**:
1. **Product-to-DC rectification:** `cos(Ωt) · cos(Ωt) = ½ + ½ cos(2Ωt)`. Multiplying two in-phase tones at carrier `Ω` creates a nonzero DC offset (`½`) plus a `2Ω` ripple — literally how synchronous AM demodulation and ponderomotive trapping both work!
2. **Parseval's theorem:** Total mean-square time-domain power `(1/T) ∫ |T(t)|² dt` equals the sum of squared Fourier coefficients `Σ |T_k|²`. That's why reshaping a periodic trap waveform cannot deliver trapping stiffness without paying the `156 E` RMS tide bill.

## Key Math & Proxima VIII Evidence

- **Parseval's Identity (Periodic):** `T_rms² = (1/T) ∫_0^T |T(t)|² dt = Σ_{k=-∞}^{∞} |T_k|²`.
- **DC Rectification:** `<cos²(Ωt)> = ½`.

## Scope & Where the Analogy Breaks

Twin familiarity: HIGH (DSP / Signals & Systems core). Recursive prerequisite dive stops here.
