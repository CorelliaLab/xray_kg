# Finite Withdrawal & Split Park

> **Unfamiliar Concept (Expanded by BSEE Twin)** · L1 · Trap & Delivery Mechanics
>
> Moving the retracted 50 kg carriage away imparts an axial impulse |Δv|_w ≈ GM/(R_max v_w). Intact withdrawal needs -120 m at >=0.5 m/s (0.856 mm pull); symmetric split parking (±8 m) cuts footprint 15x with zero net recoil.

## Twin Question

What sets the exact distance (-120 m) and speed (0.50 m/s) needed to take the 50 kg machine away, and why does splitting it in half let you park only 8 meters away?

## BSEE Intuition & Analogy

Two competing effects happen when you pull `50 kg` away from the particle:
1. **Departure tug (transient impulse):** While the carriage accelerates away along `-x`, its one-sided gravity tugs the particle backward. Moving **faster** (`v_w = 0.50 m/s` instead of `0.01 m/s`) shortens the exposure time, slashing the kick `|Δv|_w ∝ 1/v_w` from `0.71 µm/s` down to `0.023 µm/s`.
2. **Parking tail (static DC pull):** Once parked at distance `D_w`, a single intact mass still pulls with `GM / D_w²`. To keep 24-hour drift `< 1 mm`, you must clear `D_w >= 112 m`.

**Symmetric Split (`W2`)** is an elegant dipole-cancellation trick: split the `50 kg` into two `25 kg` halves moving oppositely to `-8 m` and `+8 m`. Their `1/r²` pulls cancel identically at the midpoint, leaving only a tiny `1/r³` tidal residual (`0.056 mm/day` at `±8 m`) AND zero center-of-mass recoil (`0.000 N`)!

## Key Math & Proxima VIII Evidence

- **Impulse Law (`P8B.1`):** `|Δv|_w = ∫ G M s(t) / (s(t)² + R_max²)^(3/2) dt ≈ G M / (R_max v_w) = 7.416 × 10⁻⁹ / v_w` (m/s).
- **Intact `W1` (`D_w = 120.6 m, v_w = 0.50 m/s, 4.19 min`):** `|Δv|_w = 0.02325 µm/s`, static `a_park = 2.294 × 10⁻¹³ m/s²`, 24 h residual pull = **`0.8564 mm < 1.0 mm`**.
- **Slow Intact (`v_w = 0.01 m/s`):** `|Δv|_w = 0.706 µm/s` → `70.2 mm` drift (fails!).
- **Symmetric Split `W2` (`±8.0 m` at `0.05 m/s`, `2.83 min`):** `|Δv|_w = 0.00003 µm/s`, 24 h residual pull = **`0.0564 mm`** (`0.0307 mm` on `B4-W2`), `15×` smaller clearance.

## Scope & Where the Analogy Breaks

Intact withdrawal needs an unobstructed clear bore so no source mass sweeps across the particle (which caused the 34.35 m octahedral slingshot before switching to the cubic bore).

## Merged From Multiple Branches

- P8B.1 withdrawal impulse scaling
- P8D.4 intact vs split park
