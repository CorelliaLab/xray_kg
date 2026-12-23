# Gravitational Catcher Threshold

> **Unfamiliar Concept (Expanded by BSEE Twin)** · L1 · Trap & Delivery Mechanics
>
> At B4-W1's ultra-slow release (0.01 µm/s at 1 mm), any passive receiver heavier than 0.74 µg gravitationally captures the particle; meanwhile an unclamped target present during transit gets pulled 8.50 m off station.

## Twin Question

Why does Volume VIII audit unclamped receivers and distant beacons, and where does the tiny 0.74 microgram 'gravitational catcher' number come from?

## BSEE Intuition & Analogy

In lab metrology you always check whether your **probe disturbs the measurement** (like loading a high-impedance node with a `10×` scope probe).

Here the gravity loading is astonishingly extreme on *both* ends of the experiment:
- **Before release:** If you leave an unanchored target sitting at `X = 0.60 m` while the `50 kg` carriage approaches over 60 hours, the carriage's gravity slingshots your target **`8.50 meters`** away before you even arrive!
- **After release:** Once the carriage withdraws, the delivered particle is drifting at just `10 nanometers per second` (`0.01 µm/s`). Its kinetic energy is so microscopic that the escape velocity of a **1-microgram speck of tungsten** (`23 µm` radius) `1 mm` away exceeds `0.01 µm/s` — so any real physical 'receiver' doesn't passively observe free delivery, it **captures** the particle into orbit or impact!

## Key Math & Proxima VIII Evidence

- **Escape-Mass Threshold (`P8B.3`):** Setting `½ v² = G m_cap / r` at `r = 1.02 mm, v = 0.0099 µm/s` gives **`m_cap = r v² / (2 G) ≈ 0.74 µg`**.
- **Independent Mutual-3D Audits:**
  - Unclamped free target at `(0.60, 0, 0)` from `t = 0`: displaced **`850.42 cm`** (`PULLED_OFF_STATION`).
  - Distant free witness beacon at `+120 m`: drifts **`14.54 mm`** over 100.4 h (requires **`>= 460 m`** standoff for `< 1 mm` inertial drift).
  - Post-release `1 µg` tungsten speck: **`BOUND_GRAV_ORBIT`**; `0.1 mg` sphere: **`SURFACE_CAPTURE`** at `+3.83 h`.

## Scope & Where the Analogy Breaks

Shows why free delivery must be verified against an inertial frame or a `>= 460 m` distant witness rather than a co-located passive mass.
