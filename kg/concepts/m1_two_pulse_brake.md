# Two-Pulse Separatrix Brake

> **Unfamiliar Concept (Expanded by BSEE Twin)** · L1 · Trap & Delivery Mechanics
>
> Uses front-back mirror symmetry at X=0.60 m to decouple axial and radial braking into two timed defocusing pulses, dropping one nominal trajectory to 1.02 mm and 0.013 µm/s — at the price of razor-thin ±120 s timing fragility.

## Twin Question

Why did turning off the trap at 60 h or ramping it down adiabatically fail to leave the particle stationary, and how does this 'Two-Pulse Separatrix Brake' stop it in both x and r?

## BSEE Intuition & Analogy

Inside a Paul trap, the particle is continuously sloshing around like a lossless LC resonator (`r ≈ 2 mm, v ≈ 0.35 µm/s`). If you just let go at 60 h (`B1`), it coasts `34 mm` away. If you ramp down slowly (`B3`), conservation of phase-space action makes the orbit widen as the spring softens (`29.5 mm` drift).

Instead, `B4` freezes the rings in two carefully timed **defocusing hill** configurations — like pushing a swinging pendulum *up* onto its exact top-dead-center balance point so its velocity hits zero right at the peak!
- **Pulse 1** freezes the axial hill (`+348 E`) as `x` approaches `0.60 m`, parking `x` on the exact mirror plane (`g_x ≡ 0`).
- **Pulse 2** freezes the radial hill (`+116 E`) as `r_⊥` swings inward, braking radial velocity to `0.013 µm/s` while `x` stays focused on the mirror plane.
Because balancing on a hilltop is exponentially unstable, missing Pulse 2 by just `±120 s` (`0.04%` of the trip) sends the particle rolling down the wrong side (`19 mm` drift).

## Key Math & Proxima VIII Evidence

- **Why Alternatives Fail (`P8B.2`):** Raw release `B1` (`34.3 mm`), turning-point `B2` (`r = 3.27 mm > 2 mm`), adiabatic ramp-down `B3` (`29.5 mm`), single-pulse `B4-1P` (couples `x` and `r`, misses at `2.18 mm, 0.0504 µm/s`).
- **Two-Pulse Schedule (`B4-W1`):** Pulse 1 at `t_1 = 64.1903 h` (`τ_1 = 3600 s`, `R_c = 45 cm, R_f = 12 cm`); Pulse 2 at `t_2 = 74.7857 h` (`τ_2 = 5399.9 s`, `R_c = 12 cm, R_f = 45 cm`); release at `T_rel = 76.2857 h`.
- **Nominal Result:** Handoff **`(1.017 mm, 0.0134 µm/s)`**, 24 h max **`1.966 mm`** (`PPPP`), but pass window for `δt_rel` is only `[-58 s, +65 s]`.

## Scope & Where the Analogy Breaks

Strictly open-loop phase-space rotation — works only for a single known initial state because Liouville's theorem forbids compressing an ensemble.
