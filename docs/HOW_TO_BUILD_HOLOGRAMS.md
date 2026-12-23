# How to Build Intuition Holograms from a Prerequisite Knowledge Tree

> **Goal:** Compress a multi-layer prerequisite DAG (20–50 concepts across 4–7 columns) into **2–4 manipulable interactive sculptures ("Holograms")** so a learner can grasp the whole system by feel in 20–30 minutes — and then dive into individual formal concept notes and primary sources when curious or pursuing mastery.

---

## Why Holograms Beat Concept-by-Concept Reading

When you inspect a prerequisite DAG in Schematic view, three structural patterns emerge:
- **Vertical columns** look like traditional grades/semesters.
- **Horizontal threads** look like separate subject tracks (e.g., E&M, Dynamics, Control).
- **Reconverging diamonds** (`A` splits into `B` and `C`, which reconverge onto shared prerequisite `D`) are **unification moments** — two advanced concepts that are actually two views of the exact same physical or mathematical invariant.

Instead of teaching 18 concepts linearly (or even 1 sculpture per column), **one well-designed Hologram covers an entire reconverging diamond cluster (5–10 concepts at once)**. Every formal concept note in that cluster becomes an *anchor* pointing to a specific lever, failure boundary, or invariant inside the shared sculpture.

---

## The 6-Step Recipe (From Any Prerequisite Tree → Live Holograms)

### Step 1 — Partition the DAG by Reconverging Diamonds (Target: 2–4 Clusters)

Do **not** build one interactive per concept node or one per column. Inspect the compiled X-Ray Schematic (`Critical Path` + `Dominator Spine`) and group concepts around **reconverging diamonds** and **high-betweenness spine hubs**:

1. Trace from the Horizon (`L0`) down through the `Dominator Spine` (`SPINE` nodes).
2. Identify every diamond where two branches split and reconverge on a shared bridge (`L3`) or foundation (`L4`).
3. Merge tightly coupled diamonds that share the same physical/mathematical state space into a single Hologram cluster.
4. Ensure **100% concept coverage**: every node in `kg/graph_manifest.json` maps to one `hologramId` and one starting `hologramPreset`.

*Proxima VIII worked example (32 concepts → 3 clusters):*
- **Cluster 1 (`breathing_saddle`, 14 nodes):** `Paul Trap → {Pseudopotential, Tidal Tensor, Mathieu, Parseval} → Earnshaw → Laplace (∇²Φ = 0)`
- **Cluster 2 (`phase_space_cloud`, 10 nodes):** `Open vs. Closed Verdict → {Two-Pulse Brake, Closed-Loop Cubic} → Liouville → Jacobian`
- **Cluster 3 (`withdrawal_carriage`, 8 nodes):** `Withdrawal & Agency → {Finite Withdrawal, Fixed Railway, Catcher} → Recoil & Newton 1/r`

---

### Step 2 — Identify the "Pushback Invariant" (The Single Most Important Design Step)

A Hologram **fails** if it is a passive movie ("click play and watch an animation"). It succeeds when **the underlying mathematical or physical invariant physically pushes back when the learner tries to break it**.

For each cluster, ask:
> *"What single impossible thing would a learner intuitively try first — and what exact law refuses to let them do it?"*

| Cluster | What the Learner Tries | The Pushback Invariant | What They Feel Immediately |
| --- | --- | --- | --- |
| **Breathing Saddle** | Make a static 3D gravity bowl | $\mathrm{Tr}(T) = -\nabla^2\Phi = 0$ (Laplace / Earnshaw) | Pulling $x$ into a valley bends $r$ into a runaway cliff |
| **Incompressible Ink Cloud** | Shrink an error cloud open-loop | $\det(J) = 1$ (Liouville conservation) | Squeezing $\Delta x$ shoots $\Delta v$ vertically; area stays `1.000×` until feedback turns on |
| **Retreating 50 kg Carriage** | Park nearby or retreat slowly | $|\Delta v|_w = \int g\,dt \approx \frac{GM}{R_{\max} v_w}$ | Shaded force-time area explodes as $1/v_w$; returning to $X=0$ pulls the particle `1.1 m` back |

*Examples in other domains:*
- **Semiconductors / Conductors:** Energy-band & electron/hole lattice sculpture (pushback: Pauli exclusion + Fermi-level balance + charge neutrality).
- **Machine Learning:** 2D loss surface + train/validation data points (pushback: bias–variance trade-off & generalization gap).
- **DSP / Sampling:** Continuous wave + discrete sample comb + spectrum (pushback: Nyquist folding / aliasing when $f_s < 2 f_{\max}$).
- **Distributed Systems:** Multi-node partition diagram (pushback: CAP theorem — severing the link forces choosing stale reads vs. blocked writes).

---

### Step 3 — Pick the Right Interactive Archetype

Most technical domains map cleanly onto one of five lightweight, zero-dependency 60fps HTML5 Canvas / SVG archetypes:

1. **Field / Potential Surface** (3D isometric mesh + test particle) — for PDEs, electrostatics, gravity, optimization landscapes.
2. **State-Space / Phase-Space Flow** (2D `(x, v)` or `(x₁, x₂)` deformable cloud + vector field + area gauge) — for dynamics, control theory, thermodynamics, Markov/flow models.
3. **Physical Track + Live Integral / Spectrum** (spatial view synced to a real-time shaded integral or Fourier plot) — for impulse/momentum, DSP filtering, convolution, transfer functions.
4. **Lattice / Particle Sculpture** (interactive multi-body entities with forces/levels/hops) — for semiconductors, chemistry, statistical mechanics, circuits.
5. **Constraint / Network Switchboard** (interactive nodes + cuttable links + invariant meter) — for distributed systems, information theory, protocols.

---

### Step 4 — Choose Levers, One Regime-Flip Toggle, and Failure Presets

Keep every Hologram focused and uncluttered:
- **2–4 continuous sliders** that directly govern the real equations (never fake cosmetic parameters).
- **1 regime-flip switch** that crosses the fundamental boundary (e.g., *Static ↔ Oscillating*, *Open-Loop ↔ Closed-Loop Feedback*, *Intact ↔ Symmetric Split*).
- **Direct canvas interaction** (click to drop a marble, click to drop a fresh phase-space cloud) so exploration is tactile.
- **3–6 one-click presets** corresponding directly to the **named failure modes and breakthroughs** in the source material (e.g., `Naive Midpoint DC Bias`, `Mathieu Spill (q > 0.908)`, `Return to X = 0 (FAIL)`, `Split Park W2 (0 Recoil)`).
- **1–4 live numeric readouts** color-coded green/red against the exact quantitative thresholds from the primary source (`q < 0.908`, `Area / A₀`, `24 h Pull < 1.0 mm`, `Net Recoil = 0.0 N·s`).

---

### Step 5 — Implement Using Real Equations & Stable Integration

- Run the **actual governing equations** inside the browser component (`web/src/components/holograms/<Name>Lab.tsx`) — never hardcode canned keyframes.
- For conservative/Hamiltonian systems, use **symplectic integrators** (Velocity-Verlet / Leapfrog with sub-stepping) so the invariant you are teaching (`det J = 1`, energy conservation) is numerically faithful rather than broken by Euler drift!
- Use Retina-aware (`devicePixelRatio`) HTML5 `<canvas>` styled in the **same warm archival palette** as X-Ray (`#ffffff` canvas, `#0e5862` teal, `#5b3df5` Royal Violet, `#1a9b4b` emerald, `#b86114` ochre, `#b83a3a` crimson).

---

### Step 6 — Bind Bidirectionally into `kg/graph_manifest.json` & Verify

1. Add the Hologram definition under `holograms[]` in `kg/graph_manifest.json` (`id`, `title`, `subtitle`, `invariant`, `diamond`, `summary`, `conceptIds`).
2. Bind every concept in `concepts[]` to `hologramId` + `hologramPreset` (the exact preset that demonstrates that concept!) and attach `primarySources[]`.
3. Run `python3 scripts/build_kg.py` to regenerate `proxima_viii_kg.xray.{json,xml}` and `proxima_viii_extras.json` deterministically.
4. Run `PYTHONPATH=python/src python3 -m unittest discover -s python/tests -v` (verifies 100% Hologram and Primary Source coverage) and `cd web && npm run build`.
5. **Browser sanity test:** Open every Hologram tab, drag every lever across the failure boundary, verify the invariant meter pushes back and matches the source paper's quantitative claims, click an attached concept chip (or **Peek Map**) to verify the Hologram minimizes into the top **`Return to Hologram ↩`** bookmark bar while highlighting that concept underneath, and click **Return to Hologram** to confirm slider and physics state stay intact.

---

## Copy-Forward Provenance

When copying or adapting this Hologram recipe for a new repository, **keep this guide (`docs/HOW_TO_BUILD_HOLOGRAMS.md`) together with `AGENTS.md`, `BUILD.md`, `docs/HOW_TO_BUILD_AN_XRAY.md`, and `schema/xray-ir.schema.json`** inside the new repo, and preserve the upstream link back to the original canonical recipe at **[https://github.com/CorelliaLab/xray_kg](https://github.com/CorelliaLab/xray_kg)** so downstream builders can always copy forward and trace back to the origin.
