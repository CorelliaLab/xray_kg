# Recursive Prerequisite Expansion & Concept Merge Ledger (Layer 2 → Layer 3)

This document records how the **Oracle ↔ BSEE Twin** prerequisite graph for **Proxima Volume VIII (*"Can We Let Go?"*)** was expanded down 4 hops from the horizon (`L0`) to sophomore BSEE leaves (`L4`), how duplicate prerequisites across branches were merged into a true DAG, and how the **Layer 3 Critical Path** was selected.

## 1. Horizon Seeds (`L0`)

Starting from `CorelliaLab/proxima/study/Proxima-P8-Stage/MONOGRAPH-VIII.md` and `DECISION.md`, the horizon breaks into three tightly coupled claims:
1. **`h0_can_we_let_go`** — Headline verdict: passive open-loop gravitational delivery works in principle for one exact initial state (`PPPP`), but robust delivery (`50/50`) requires closed-loop sensing and physical withdrawal.
2. **`h0_open_vs_closed_verdict`** — Why open-loop `B4-W1` collapses (`0/50` held-out, `156 E` RMS tide, `0.9999×` Liouville area conservation) while Closed-Loop Cubic 3-Design achieves `50/50`, `< 0.01 E` RMS tide, and `51,437×` phase-space compression.
3. **`h0_receiver_and_agency`** — Why returning `50 kg` to `X = 0` pulls the particle `1,109 mm` back, why fixed railways fail (`5.7–688 mm/day`), and why any passive receiver `>= 0.74 µg` acts as a gravitational catcher.

## 2. Post-Expansion Concept Merges (Tree → DAG)

During naive branch-by-branch questioning (`"What is this?"`), several identical underlying ideas appeared independently under multiple horizon questions. Merging those duplicates created the load-bearing **Dominator Spine** hubs:

| Canonical Merged Concept | Independent Branches That Asked for It | Structural Role After Merge |
| --- | --- | --- |
| **`t2_tidal_tensor`** (`Gravitational Tidal Tensor T_ij`) | Paul Trap (`m1_paul_trap`), Quiet-Start (`m1_quiet_start_ramp`), Two-Pulse Brake (`m1_two_pulse_brake`), Fixed Railway (`m1_moving_vs_railway`), Pseudopotential (`t2_pseudopotential`), Separatrix (`t2_separatrix_braking`) | Primary physics hub (fan-in 6); translates 3D gravity into Eötvös gradients |
| **`b3_earnshaw_theorem`** (`Earnshaw's Theorem`) | Tidal Tensor (`t2_tidal_tensor`), Pseudopotential (`t2_pseudopotential`), Multipole Cancellation (`t2_multipole_cancellation`) | Core EE–physics bridge choke point; explains *why* static traps fail |
| **`t2_liouville_theorem`** (`Liouville Phase-Space Conservation`) | Open vs. Closed Verdict (`h0_open_vs_closed_verdict`), Two-Pulse Brake (`m1_two_pulse_brake`), Closed-Loop Cubic (`m1_closed_loop_cubic`) | Central thermodynamic boundary separating open-loop fragility from feedback cooling |
| **`b3_ring_potential`** (`Axisymmetric Ring Gravity & Bore`) | Paul Trap (`m1_paul_trap`), Quiet-Start (`m1_quiet_start_ramp`), Finite Withdrawal (`m1_finite_withdrawal`), Fixed Railway (`m1_moving_vs_railway`), Multipole Cancellation (`t2_multipole_cancellation`) | Shared geometric kernel (`R/√2` sign flip + bore clearance + withdrawal tail) |
| **`b3_time_scale_averaging`** (`Fast/Slow Time-Scale Averaging`) | Pseudopotential (`t2_pseudopotential`), Adiabatic Ramp (`t2_adiabatic_ramp`) | DSP carrier–envelope bridge explaining how oscillating saddles create a static bowl |
| **`b3_hamiltonian_phase_space`** (`Hamiltonian Flow & Phase Space`) | Liouville's Theorem (`t2_liouville_theorem`), Separatrix Braking (`t2_separatrix_braking`), Adiabatic Ramp (`t2_adiabatic_ramp`) | Unifies phase-space rotation, saddle braking, and volume preservation |
| **`f4_laplace_gauss`**, **`f4_taylor_jacobian`**, **`f4_harmonic_oscillator`**, **`f4_newton_gravity`** | Converged from 3–5 Layer 3 bridges each | Sophomore BSEE anchor leaves (where recursion terminates) |

## 3. Prerequisite Dependency Weights & Hologram Compression

Every prerequisite edge carries an integer strength weight (`1–6`) displayed on Schematic edges and used for ranking:
- **`weight = 5–6` (Strict mathematical/physical prerequisite):** Direct derivation or necessary precondition (e.g., `Earnshaw's Theorem → Laplace's Equation`, `Tidal Tensor → Earnshaw's Theorem`, `Liouville → Hamiltonian Phase Space`, `Closed-Loop Cubic → State-Space Feedback`).
- **`weight = 3–4` (Load-bearing dependency):** Structural physical link or quantitative constraint (e.g., `Paul Trap → Pseudopotential`, `Parseval Quietness → Fourier & Parseval`, `Finite Withdrawal → Impulse & Momentum`).
- **`weight = 1–2` (Contextual / cross-branch bridge):** Secondary geometric or comparative connection.

Inspecting the resulting Schematic exposed three **reconverging diamonds** that collapse all 32 concepts into **3 interactive Intuition Holograms** (`breathing_saddle`, `phase_space_cloud`, `withdrawal_carriage`) — see `docs/HOW_TO_BUILD_HOLOGRAMS.md`.

## 4. Layer 3 Critical Path Selection (`BSEE Twin → Proxima VIII Horizon`)

To reach full intuitive + quantitative comprehension of `Can We Let Go?` via the **minimum load-bearing curriculum** (without needing every failed detour first), the Layer 3 Critical Path climbs through **15 concepts** from the BSEE twin's strongest sophomore anchors through the Dominator Spine to the Horizon:

1. `Newtonian Gravity & Potential (1/r)` *(L4 · Familiar Leaf)*
2. `Gauss's Law & Laplace (∇²Φ = 0)` *(L4 · Familiar Leaf)*
3. `2nd-Order ODEs & RLC Oscillators` *(L4 · Familiar Leaf)*
4. `Fourier, Parseval & Demodulation` *(L4 · Familiar Leaf)*
5. `Taylor Expansion & Jacobian Matrix` *(L4 · Familiar Leaf)*
6. `Impulse, Momentum & CoM` *(L4 · Familiar Leaf)*
7. `Feedback Loops, Gain & Sensor Noise` *(L4 · Familiar Leaf)*
8. `Earnshaw's Theorem (No Static Trap)` *(L3 · Spine Bridge)*
9. `Fast/Slow Time-Scale Averaging` *(L3 · Spine Bridge)*
10. `Hamiltonian Flow & Phase Space` *(L3 · Spine Bridge)*
11. `State-Space Feedback & Entropy` *(L3 · Spine Bridge)*
12. `Gravitational Tidal Tensor (T_ij)` *(L2 · Spine Theory)*
13. `Ponderomotive Pseudopotential` *(L2 · Spine Theory)*
14. `Liouville Phase-Space Conservation` *(L2 · Spine Theory)*
15. `Gravitational Paul Trap (3-Ring)` → `Closed-Loop Cubic 3-Design` → `Finite Withdrawal & Split Park` → `Can We Let Go? (Horizon)` *(L1 → L0 Synthesis)*

All secondary branches (`Quiet-Start Ramp`, `Two-Pulse Separatrix Brake`, `Mathieu Stability Tongues`, `Parseval Quietness Obstruction`, `Multipole 3-Design / Gerlich Box`, `Moving vs. Fixed Railway`, `Catcher Threshold`) remain visible in the full Layer 2 graph and inspectable via dedicated emerald **Circuits**.
