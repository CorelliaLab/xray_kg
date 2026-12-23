# Digital Twin Profile — Recent BSEE Graduate (Faux Twin v1)

> **Purpose:** Approximate learner model used by `xray_kg` to filter prerequisite expansion (Layer 2) and anchor the bottom-up critical-path curriculum (Layer 3) for **Proxima Volume VIII (*"Can We Let Go?"*)**.

## 1. Learner Persona

- **Background:** Recent BSEE (Bachelor of Science in Electrical Engineering) graduate, a couple of years removed from coursework.
- **Memory State:** Specific lecture derivations, closed-form integrals, and textbook formulas have started fading — even familiar undergraduate topics benefit from a crisp 3–5 line refresher anchored to intuition rather than dry theorem-proof notation.
- **Learning Style:** Learns fastest by **physical/systems intuition and analogy** first (circuits, block diagrams, energy/signal flows, spatial feel), then verifying with concise math and concrete numbers.

## 2. Core Intuition Pillars (High-Leverage Anchors)

| Pillar | What Feels Natural | Strongest Mental Models |
| --- | --- | --- |
| **Control Systems** | Open-loop drift vs. closed-loop correction, stability poles, disturbance rejection, latency/bandwidth limits | Feedback block diagrams, PD/PID damping, unstable inverted pendulum vs. active stabilization |
| **Machine Learning / Optimization** | Objective landscapes, saddle points, held-out Monte Carlo generalization, Pareto trade-offs, constrained optimization | Loss-surface curvature (Hessians), train-vs-held-out robustness, Jacobians |
| **Conductor & Field Physics** | Electrostatics, Gauss's law, Laplace's equation ($\nabla^2\Phi = 0$), charge superposition, dipoles/quadrupoles | Parallel-plate / ring charge fields, conductors & boundary conditions, why static charges can't levitate |
| **Information Processing (DSP)** | Frequency vs. time domain, Parseval's theorem, modulation/demodulation, carrier vs. envelope averaging, SNR | Fast carrier + slow baseband envelope, $\cos^2(\Omega t)$ DC rectification, RMS power bounds |

## 3. Knowledge Frontier & Stopping Rubric

During recursive Oracle ↔ Twin prerequisite expansion (`"What is this?"`), each candidate concept is classified into one of four states:

1. **`horizon` (Depth 0):** Target claims and quantitative results inside `CorelliaLab/proxima` Volume VIII (`MONOGRAPH-VIII.md` / `DECISION.md`). Always expand downward.
2. **`unfamiliar` (Depths 1–2):** Specialized classical-mechanics, gravitational-trapping, or dynamical-systems machinery not covered in a standard BSEE curriculum (e.g., gravitational tidal tensor $T_{ij}$, ponderomotive pseudopotential, Mathieu stability tongues, Liouville phase-space conservation, separatrix braking, spherical 3-design multipole cancellation). **Must expand.**
3. **`rusty-review` (Depth 3):** Bridge physics/math concepts partially encountered in EE or Physics II but rusty enough that skipping them leaves a real gap (e.g., Earnshaw's theorem, fast/slow time-scale averaging, parametric Floquet resonance, Hamiltonian phase-space divergence, state-space entropy export, ring-potential calculus). **Explain via EE bridge + expand 1 hop to sophomore ground.**
4. **`familiar-leaf` (Depth 4 — STOP):** Sophomore-level EE and Physics I/II foundations the twin recognizes immediately (with a short refresher note):
   - `f4_newton_gravity`: Newtonian gravity & $1/r$ scalar potential (Coulomb's law twin)
   - `f4_laplace_gauss`: Gauss's law, divergence & Laplace's equation ($\nabla^2\Phi = 0$)
   - `f4_harmonic_oscillator`: 2nd-order linear ODEs & RLC / spring-mass oscillators
   - `f4_fourier_parseval`: Fourier analysis, Parseval's theorem & carrier–envelope demodulation
   - `f4_taylor_jacobian`: Taylor linearization, Hessians & Jacobian determinant
   - `f4_impulse_momentum`: Impulse ($\int F\,dt$), momentum & center-of-mass conservation
   - `f4_feedback_control`: Feedback loop gain, bandwidth, latency & sensor noise

## 4. Horizon Target Selection Rationale

**Chosen Target:** `CorelliaLab/proxima` **Volume VIII — *Can We Let Go?*** (specifically P8A–P8D: passive 3D gravitational Paul-trap capture, quiet-start ramp, two-pulse separatrix braking, finite withdrawal vs. symmetric split park, Parseval quietness obstruction, Liouville phase-space audit, and Closed-Loop Cubic 3-Design feedback).

Why this target fits this twin best:
- It directly explains the `Withdrawal` circuit in the Proxima X-Ray.
- It stays within classical Newtonian gravity + dynamical systems + feedback control, reaching solid sophomore BSEE ground cleanly in **4 hops (5 strata: L0 → L4)** without requiring a deep detour into General Relativity tensor calculus.
- Every major verdict in Volume VIII directly activates one of the twin's four intuition pillars (**Earnshaw/Laplace**, **Parseval/demodulation**, **state-space feedback**, and **held-out Monte Carlo generalization**).
