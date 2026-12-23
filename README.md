# X-Ray KG — Twin-Filtered Prerequisite Knowledge Maps & Intuition Holograms

**Walk back from a research horizon to where you are standing — mapped into X-Ray's ELK Schematic, Layer 3 Critical Path, and interactive physics Intuition Holograms.**

**[Live Interactive Map → corellialab.github.io/xray_kg](https://corellialab.github.io/xray_kg/)**

---

## What This Project Does

[CorelliaLab/proxima](https://github.com/CorelliaLab/proxima) mapped research monographs and simulation scripts onto a single X-Ray graph — giving a walk-back order *inside* the project, assuming the reader already brings the physics and math prerequisites.

**`xray_kg`** extends that walk-back **below the floor of the project** using a lightweight learner profile (**digital twin**) and collapses the resulting prerequisite tree into manipulable **Intuition Holograms**:

1. **Faux BSEE Digital Twin (`twin/bsee_twin.md`):** Models a recent BSEE graduate whose coursework specifics have started fading, with strong intuition in **control systems**, **ML / optimization**, **conductor & field physics**, and **DSP / information processing** — stopping recursion at 7 sophomore EE/Physics anchor leaves (`L4`).
2. **Layer 2 Merged Prerequisite DAG (`kg/`):** Expands **Proxima Volume VIII (*"Can We Let Go?"*)** downward **4 hops (5 strata: `L0 → L4`)** into **32 merged concepts** and **82 weighted prerequisite links**, deduplicating shared foundations (`Tidal Tensor`, `Earnshaw's Theorem`, `Liouville`, `Ring Potential`, `Hamiltonian Phase Space`) into canonical Dominator Spine hubs.
3. **Layer 3 Critical Path (Royal Violet `#5b3df5`):** Highlights the 18-concept bottom-up curriculum climbing from the twin's 7 familiar sophomore anchors through the Dominator Spine straight to the Horizon verdict — visually distinct from the 6 Emerald (`#1a9b4b`) sub-circuits and Amber (`#b86114`) Spine markers.
4. **Three Interactive Intuition Holograms (`web/src/components/holograms/`):** Instead of forcing a learner through 18 separate lessons first, the entire 32-concept tree collapses into **3 real-time 60fps physical sculptures** built around reconverging diamonds and pushback invariants:
   - **1. The Breathing Saddle** — enforces Laplace's vacuum lock $\mathrm{Tr}(T) = 0$ (Earnshaw), then oscillates the saddle to reveal the ponderomotive bowl and the $q = 0.908$ Mathieu spill cliff.
   - **2. The Incompressible Ink Cloud** — propagates a 48-point phase-space cloud with live Shoelace area measurement (`1.0000×` Liouville lock open-loop vs. dissipative feedback cooling under optical sensing & latency).
   - **3. The Retreating 50 kg Carriage** — animates intact vs. recoil-free symmetric split withdrawal with a synchronized live impulse-area integral ($|\Delta v|_w = \int g\,dt \propto 1/v_w$), parked fixed-railway tide, and the `0.74 µg` gravitational catcher threshold.

---

## Streamlined Educational Schematic UI

- **Header:** **`Schematic | Catalog`** view switcher alongside standalone **`Holograms (3)`** and **`Export XML`** buttons in the center, separated cleanly from secondary map overlay toggles on the right (**Overlays: Tethers `T` · Spine `D`**).
- **Two-Row Subbar:** Full-width semantic-zoom **Breadcrumbs** on row 1; wrapping **Paths** strip (`Clear`, Royal Violet **Critical Path**, and all 6 Emerald sub-circuits) on row 2 so nothing is clipped.
- **Educational Schematic Canvas (Center):** Partitioned ELK Layered diagram flowing **left-to-right from Child/Foundations (`L4`) → Parent/Horizon (`L0`)** with arrows pointing from prerequisites into the concepts they unlock. Subtle rounded-corner background watermark boxes mark **Start · Foundations (`L4`)** on the left and **Proxima VIII · Project Scope (`L1 → L0`)** on the right so project boundaries stay unmistakable.
- **Concept Inspector (Left) & Concept Sitemap (Right):** Swapped panel layout paired with mirrored Altium tethers. The Left Inspector holds twin status pills, context-aware **Hologram** launch, **Critical Path Study Order (`1 → 18`)**, clickable **Primary Sources**, **Joints** (`Prerequisites → Unlocks`), and **Grounded Source** Markdown preview with **`Open in new tab`**.
- **Textbook-Bookmark Hologram Peeking & Right-Click Context Menu:** Clicking any concept chip inside a Hologram (or **Peek Map**) minimizes the Hologram into a top bookmark bar (**Return to Hologram ↩**) while preserving exact simulation/slider state. Right-clicking any Schematic or Sitemap node opens a quick menu for **Hologram**, **Drill Inside**, expandable **Joints**, **Primary Sources**, **Open Note in New Tab**, and **Copy Agent Pack**.

---

## Status & Work in Progress

> **Work in Progress — Digital Twin Creation:** This pilot demonstrates the full X-Ray KG viewer, prerequisite DAG compiler, and interactive Intuition Holograms using a **hand-authored sample learner profile** (`twin/bsee_twin.md`). We are still actively developing a repeatable, principled method for creating accurate **digital twins** tailored to real individual learners (capturing what a specific person genuinely remembers, what is rusty, and which intuition anchors actually click for them). Expect the twin-generation layer to evolve substantially.

---

## Copy-Forward Recipe (Reusing This Repo for Your Own Research)

Every repo built from this recipe is designed to be **self-replicating**: you can copy this repository (or any downstream repository built from it) and ask an AI agent—or follow the guides yourself—to generate an X-Ray Knowledge Map for a new paper, codebase, or research horizon.

When creating a derivative repository:
1. **Keep the instruction suite bundled inside your new repo** (`AGENTS.md`, `docs/HOW_TO_BUILD_AN_XRAY.md`, `docs/HOW_TO_BUILD_HOLOGRAMS.md`, `BUILD.md`, and `schema/xray-ir.schema.json`) so the next person can copy *your* repo directly without hunting down missing instructions.
2. **Preserve the upstream provenance link** back to the canonical recipe at **[github.com/CorelliaLab/xray_kg](https://github.com/CorelliaLab/xray_kg)** (and upstream X-Ray IR viewer **[github.com/CorelliaLab/xray](https://github.com/CorelliaLab/xray)**) so readers and downstream builders can always find their way back to the original project.

---

## Repository Structure

```text
xray_kg/
├── AGENTS.md                           # Copy-forward agent invariants & recipe rules
├── BUILD.md                            # Local build, test & GitHub Pages workflow
├── twin/bsee_twin.md                   # Sample faux BSEE digital twin profile (WIP layer)
├── kg/
│   ├── graph_manifest.json             # 32-concept DAG, weights, Critical Path, Holograms & sources
│   ├── expansion_log.md                # Recursive expansion trace & post-expansion merge ledger
│   └── concepts/*.md                   # 32 BSEE-tailored Markdown concept notes
├── docs/
│   ├── HOW_TO_BUILD_AN_XRAY.md         # Complete end-to-end X-Ray KG architecture & UI recipe
│   └── HOW_TO_BUILD_HOLOGRAMS.md       # General recipe for deriving Holograms from any concept DAG
├── schema/xray-ir.schema.json          # Canonical X-Ray IR v1 JSON Schema
├── python/src/xray/                    # Deterministic X-Ray IR v1 engine + KGMarkdownExtractor
├── scripts/build_kg.py                 # Compiles kg/ -> .xray.{json,xml} + extras.json
├── web/                                # Streamlined educational Schematic viewer + 3 Hologram labs
└── .github/workflows/deploy-pages.yml
```

- **Canonical Recipe Repo:** [CorelliaLab/xray_kg](https://github.com/CorelliaLab/xray_kg)
- **Upstream X-Ray IR Viewer:** [CorelliaLab/xray](https://github.com/CorelliaLab/xray)
- See [BUILD.md](BUILD.md) for local build commands, [AGENTS.md](AGENTS.md) for repo invariants, [docs/HOW_TO_BUILD_AN_XRAY.md](docs/HOW_TO_BUILD_AN_XRAY.md) for the full UI & IR blueprint, and [docs/HOW_TO_BUILD_HOLOGRAMS.md](docs/HOW_TO_BUILD_HOLOGRAMS.md) for the general Hologram synthesis recipe.

## License

MIT — see [LICENSE](LICENSE) and [licenses/](licenses/).
