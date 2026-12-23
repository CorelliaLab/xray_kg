# State-Space Feedback & Entropy

> **Rusty Review (EE–Physics Bridge)** · L3 · EE–Physics Bridges
>
> Optical position sensing + PD actuation adds synthetic damping u = -k_p x̂ - k_d v̂, making phase-space divergence strictly negative (Tr(A - BK) < 0) and shrinking uncertainty 51,437x down to the sensor-noise floor.

## Twin Question

How does closed-loop feedback 'legally' break Liouville's theorem and shrink the particle's phase-space volume by 51,437x?

## BSEE Intuition & Analogy

This is home turf for a BSEE! Look at a standard linear plant `ẋ = A x + B u` (a free particle is just a double integrator `x'' = u`):
- Open-loop (`u = u(t)`): `Tr(A) = 0` → volume `V(t) = V_0 e^{Tr(A) t} = V_0` (Liouville locked!).
- Closed-loop PD control (`u = -k_p x̂ - k_d v̂`): the closed-loop state matrix becomes `A_cl = A - B K`, whose trace is **`-k_d < 0`**! Now phase-space volume contracts **exponentially**: `V(t) = V_0 e^{-k_d t}`!

Physically, this doesn't violate the 2nd law of thermodynamics — it works like a **Maxwell's Demon / feedback cooler**: the optical sensor extracts bits of information about the particle's error, and the actuators + electronics dump that entropy as heat/photons, shrinking the particle cloud until it hits the `1–10 µm` readout noise & `60–300 s` latency floor.

## Key Math & Proxima VIII Evidence

- **Double Integrator with PD Feedback:** `x'' = -k_p (x + n_x) - k_d (x' + n_v)` → `Tr(A_cl) = -k_d < 0`.
- **Phase-Volume Contraction:** `d(ln V)/dt = Tr(A_cl) = -k_d < 0` (non-Hamiltonian dissipative cooling).
- **Proxima VIII (`P8C` & `P8D.3`):** With `1–10 µm` optical readout and `60–300 s` latency on the Cubic 3-Design, RMS emittance contracts **`51,437×`** (`rms(dx) = 0.0226 mm`, `rms(dv_x) = 0.00026 µm/s`) and delivers **`50/50`** held-out.

## Scope & Where the Analogy Breaks

Latency `τ_lat` introduces phase lag `e^{-s τ_lat}`, capping closed-loop bandwidth `ω_bw << 1/τ_lat`; fortunately gravitational transit timescales (`60 h`) are so slow that `60–300 s` latency is negligible!

## Merged From Multiple Branches

- Closed-loop cooling (P8D.3)
- Cubic 3-Design servo control (P8C)
