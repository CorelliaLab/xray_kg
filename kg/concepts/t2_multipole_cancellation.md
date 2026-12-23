# Multipole Cancellation & 3-Design

> **Unfamiliar Concept (Expanded by BSEE Twin)** · L2 · Dynamical & Field Theory
>
> Arranging equal masses on a spherical 3-design (cube corners) zeroes l=1, 2, 3 multipoles simultaneously; an l=4 Gerlich box cancels l=2 everywhere (0.1 E stationary) but its soft r⁵ wall cannot sustain 60 cm transit.

## Twin Question

What do 'spherical 3-design', 'octupole cancellation', and an 'l=4 Gravitational Gerlich box' mean — and why did the Gerlich box stay quiet when stationary yet spill during transit?

## BSEE Intuition & Analogy

Just as a Fourier series decomposes a 1D waveform into harmonics (`1f, 2f, 3f, 4f...`), a **multipole expansion** decomposes a 3D gravitational field around the center into geometric orders:
- **`l = 1` (Dipole):** uniform pull (`g`).
- **`l = 2` (Quadrupole):** linear tidal gradient (`T_ij ∝ r`).
- **`l = 3` (Octupole):** quadratic curvature (`∝ r²`).
- **`l = 4` (Hexadecapole):** cubic field (`∝ r³`).

Just like cancelling harmonics in a polyphase inverter or antenna array by placing elements symmetrically, putting 8 equal masses on cube corners (**a spherical 3-design**) cancels `l = 1, 2, 3` simultaneously! That leaves an almost perfectly flat gravitational cavity.

The **`l = 4` Gerlich box** tries to build an *open-loop* quiet trap by oscillating the `l = 4` term while keeping `l = 2 ≡ 0` identically. That works when stationary (`0.1 E`!), because the particle sits in a flat dead-zone surrounded by steep outer walls (`U_eff ∝ r⁶`, restoring force `∝ r⁵`) — **but** a flat dead-zone can't supply the steady acceleration needed to push the particle across `60 cm`, so it hits the wall and spills at `13 h`!

## Key Math & Proxima VIII Evidence

- **Spherical 3-Design (Cube):** `8` equal masses at `u_s = (±1, ±1, ±1)/√3` satisfy `Σ u_s = 0`, `Σ (u_s⊗u_s - ⅓I) = 0`, `Σ u_s⊗u_s⊗u_s = 0` → exact `l = 1, 2, 3` cancellation (`T_ij(0) ≡ 0`).
- **Gravitational Gerlich Box (`P8C` §2):** `18.39 kg` Helmholtz-cone pair (`d_A = R_A/√2 ⇒ f_2 ≡ 0, f_4 < 0`) + `31.61 kg` 3-ring zero-tide group (`f_2 ≡ 0, f_4 > 0`) achieves **`T_ij(0, t) ≡ 0` to `1.1 × 10⁻¹³ E`**.
- **Stationary vs. Transit (`P8C`):** Stationary Gerlich box stays at **`0.1 E` RMS** (`4.0 µm` 2-probe drift); translating `60 cm / 60 h` spills at **`13 h`** because `r⁵` walls cannot deliver `7.43 × 10⁻¹¹ m/s²` cleanly.

## Scope & Where the Analogy Breaks

Perfect multipole cancellation assumes exact mass equality and symmetry; real machining tolerances (`±0.1%`) reintroduce small static `l = 1, 2` leakage that feedback must trim.

## Merged From Multiple Branches

- P8C l=4 Gerlich box
- P8C 8-mass Cubic 3-Design cavity
