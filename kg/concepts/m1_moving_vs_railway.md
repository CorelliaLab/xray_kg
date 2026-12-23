# Moving Carriage vs. Fixed Railway

> **Unfamiliar Concept (Expanded by BSEE Twin)** · L1 · Trap & Delivery Mechanics
>
> A stationary array of modulated mass stations along the track fails both transit (21-station radial-iris spills at 2.11 h) and release (even symmetric retracted stations exert 5.7–105 mm/day static tidal pull).

## Twin Question

Could you avoid moving a 50 kg carriage 120 meters away by instead building a stationary phased-array 'gravitational railway' of rings along the track that hands off the particle like a linear motor?

## BSEE Intuition & Analogy

In EE, a linear induction motor or phased-array antenna moves a wave *without* moving the coils — so it's a super natural question to ask whether stationary modulated rings can do the same for gravity.

Volume VIII (`P8D.4`) tests this directly and shows **two separate failures**:
1. **Diluted mass budget during transit:** Splitting `50 kg` across 21 fixed stations leaves too little mass near the particle at any instant — the propagating Paul wave spills at `2.11 h` (`x = 8 cm`).
2. **You can't unplug a parked mass:** Even if you retract every stationary ring to `R_max = 0.45 m` and arrange 17 stations symmetrically so net force `g(0.60) = 0`, the surrounding ring mass STILL produces a static quadrupole tide `T = 1.35–6.74 E` right next to the particle, pulling it `5.7–105 mm` in 24 hours. Unlike electromagnets, you cannot zero the current — the hardware must physically leave.

## Key Math & Proxima VIII Evidence

- **Active Transit Test (`P8D.4`):** 21-station `50 kg` fixed modulated radial-iris railway (`[-0.20, +0.80] m`) spills at **`t = 2.11 h`** (`x = 8.02 cm`).
- **Parked Static Release Audit (`R_max = 0.45 m`):**
  - Asymmetric fixed railway (`50 kg`, 13 stations): `|g| = 3.25 × 10⁻⁹ m/s²`, `|T| = 9.19 E` → **`688.24 mm`** 24 h pull (**NO**).
  - Symmetric fixed railway (`50 kg`, 17 stations): `|g| ≈ 0`, but `|T| = 1.35 E` → **`5.68 mm`** pull (**NO**); `250 kg` symmetric → **`104.98 mm`** pull (**NO**).
  - Moving carriage `W1` (`-120 m`): **`0.856 mm`** (**YES**); split `W2` (`±8 m`): **`0.056 mm`** (**YES**).

## Scope & Where the Analogy Breaks

Closes fixed modulated ring tracks within a `0.45 m` envelope; larger-bore fixed infrastructure would scale total mass as `R³` to maintain the same transit gradient.
