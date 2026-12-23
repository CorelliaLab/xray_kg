# Can We Let Go? (Horizon)

> **L0 · Horizon Claim (Proxima VIII)** · L0 · Horizon (Proxima VIII)
>
> Proxima VIII verdict: a 50 kg gravitational machine can deliver a free particle 60 cm in 60 h and withdraw cleanly — open-loop works for one exact initial state (PPPP), while robust 50/50 quiet delivery requires closed-loop sensing and physical withdrawal.

## Twin Question

Starting from Volume VIII's headline question: how can a 50 kg carriage use only gravity to pick up a free particle, carry it 60 cm, let go, and leave it behind without dragging it back — and why does open-loop fail in practice while closed-loop wins?

## BSEE Intuition & Analogy

Think of this like building a contactless magnetic or electrostatic tweezers, except gravity has only one sign of 'charge' (mass is always positive) and you cannot turn it off with a switch.

Because you cannot shield or switch off gravity, solving the problem breaks into three engineering battles that map directly to EE instincts:
1. **Stabilizing an inherently unstable plant** (Earnshaw's theorem says static gravity is always a saddle point, like balancing an inverted pendulum).
2. **Rejecting perturbations vs. open-loop fragility** (open-loop dynamic trapping works like a finely tuned resonant circuit, but Liouville's theorem forbids damping out error clouds without measurement feedback).
3. **Disengaging cleanly** (you cannot turn off the 50 kg mass, so you must physically move it far away — fast enough to minimize impulse, or split it symmetrically to cancel recoil).

## Key Math & Proxima VIII Evidence

- **Course & Budget (`MONOGRAPH-VIII.md` §0):** `M = 50 kg`, `60 cm` travel in `60 h`, bore clearance `>= 8 cm`, carrying 100% of 3D gravity from loading through `+24 h` post-release.
- **Astra `PPPP` Targets:** Transit max offset `<= 20 mm`; handoff `r <= 2.0 mm`, `v <= 0.05 µm/s`; `+24 h` free coast `<= 10 mm`; residual gravitational pull `< 1.0 mm`.
- **Open-Loop (`B4-W1`, 3-ring Paul trap + 2-pulse brake + `-120 m` intact withdrawal):** Passes `PPPP` on nominal initial state (`1.97 mm` 24 h max, `0.856 mm` residual pull), but fails **`0/50`** held-out Monte Carlo trials.
- **Closed-Loop (`8 × 6.25 kg` Cubic 3-Design + `1–10 µm` optical readout):** Passes **`50/50` (100%)** in both `L1` drag-free (`2.76 mm` median) and `L2` moderate engineering (`4.14 mm` median) with **`< 0.01 E` RMS tide** and **`51,437×`** phase-space compression.

## Scope & Where the Analogy Breaks

This is pure classical Newtonian gravity in an extreme drag-free micro-g environment (`|a_bg| < 2.7 × 10⁻¹² m/s²`, matching LISA Pathfinder rather than an Earth lab where vertical gravity gradient is `~3,080 E`). No relativistic shortcut or warp effect is involved.
