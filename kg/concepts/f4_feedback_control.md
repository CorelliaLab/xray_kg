# Feedback Loops, Gain & Sensor Noise

> **Familiar Sophomore BSEE Leaf (Recursion Stop)** · L4 · Sophomore BSEE Leaves
>
> Familiar BSEE leaf: undergraduate Control & DSP — measuring output with noise/latency and feeding back proportional + derivative corrections stabilizes unstable plants and rejects unknown disturbances.

## Twin Question

[STOP — Familiar Sophomore Leaf] Quick refresher on closed-loop PD feedback, disturbance rejection, and sensor noise/latency trade-offs.

## BSEE Intuition & Analogy

Classic BSEE Control Systems:
- **Open-loop** cannot see plant mismatch (`δm`, `δΩ`) or external disturbances (`T_bg`, `a_bg`) — errors integrate unchecked.
- **Closed-loop PD control (`u = -k_p e - k_d ė`)** measures actual position `x̂ = x + n`, injects restoring stiffness (`k_p`) AND synthetic damping (`k_d`), pushing poles into the LHP and rejecting background perturbations — up to the fundamental floor set by **sensor noise (`1–10 µm`)**, **readout latency (`60–300 s`)**, and **equivalence-principle platform acceleration**.

## Key Math & Proxima VIII Evidence

- **Closed-Loop Characteristic Poly:** `s² + k_d s + k_p = 0` (damping ratio `ζ = k_d / (2√k_p)`).
- **Phase Margin / Latency Limit:** Pure delay `e^{-s τ}` adds phase lag `-ω τ`, requiring closed-loop bandwidth `ω_bw << 1/τ` (`τ = 60–300 s` easily stabilizes a `60 h` gravity transit).

## Scope & Where the Analogy Breaks

Twin familiarity: HIGH (Control Systems & DSP core). Recursive prerequisite dive stops here.
