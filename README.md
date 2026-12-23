# X-Ray KG — Twin-Filtered Prerequisite Knowledge Maps

**Walk back from a research horizon to where you are standing — deterministically mapped into X-Ray's Schematic, Circuits, and tactile Constellation views.**

**[Live Interactive Map → corellialab.github.io/xray_kg](https://corellialab.github.io/xray_kg/)**

---

## What This Pilot Explores

[CorelliaLab/proxima](https://github.com/CorelliaLab/proxima) proved that [CorelliaLab/xray](https://github.com/CorelliaLab/xray) can map research papers and simulation code onto one unified graph — giving a bottom-up walk-back order *inside* the project, assuming the reader already brings the physics and math prerequisites.

**`xray_kg`** extends that walk-back **below the floor of the project** using a lightweight learner model (**digital twin**):

1. **Faux BSEE Digital Twin (`twin/bsee_twin.md`):** Models a recent BSEE graduate whose coursework specifics have started fading, with strong intuition in **control systems**, **ML / optimization**, **conductor & field physics**, and **DSP / information processing** — stopping recursion at sophomore EE/Physics foundations (`L4`).
2. **Layer 2 Prerequisite DAG (`kg/`):** Starts from **Proxima Volume VIII (*"Can We Let Go?"*)** — passive 3D gravitational Paul-trap capture, quiet-start ramp, 2-pulse separatrix braking, finite withdrawal vs. symmetric split parking, Parseval quietness bounds, Liouville phase-space conservation, and Closed-Loop Cubic 3-Design feedback — and expands downward **4 hops (5 strata: `L0 → L4`)** into **32 merged concepts** and **82 closeness-weighted prerequisite edges**.
3. **Layer 3 Critical Path (Royal Violet Highlight):** Highlights the optimal 18-concept bottom-up curriculum climbing from the twin's 7 familiar sophomore anchors through the load-bearing Dominator Spine (`Earnshaw`, `Tidal Tensor`, `Pseudopotential`, `Liouville`) straight to the Horizon verdict — visually distinct from the 6 Emerald sub-circuits.
4. **Tactile Connected-Papers–Style Constellation View:** Click and hold any circle in **Constellation** mode and drag it across the canvas — live spring-force physics elastically pulls connected concepts along, with spring rest length and stiffness driven by conceptual closeness (`weight = 1..6`), so you can explore the conceptual topology by feel.

---

## How to Explore the Map

- **Constellation (default):** Grab and drag any circle to feel which concepts are tightly bound vs. loosely coupled. Double-click any concept to drill into its internal sections (`Twin Question`, `BSEE Intuition`, `Key Math & Proxima VIII Evidence`, `Scope & Limits`). Use the reset button (`↺`) in the bottom-right zoom cluster to return to equilibrium.
- **Schematic:** Switch to **Schematic** in the top bar for the crisp left-to-right ELK orthogonal prerequisite diagram.
- **Critical Path (Violet) vs. Sub-Circuits (Emerald):** The Layer 3 **Critical Path · BSEE → Horizon** loads highlighted in Royal Violet (`#5b3df5`), numbered `1 → 18` bottom-up from familiar BSEE leaves to the Horizon. Click **Clear** to inspect the full unhighlighted Layer 2 DAG, or click any Emerald pill to isolate a specific branch (`Paul Trap Confinement`, `Open-Loop vs. Feedback`, `Quiet-Start Capture`, `Two-Pulse Braking`, `Withdrawal & Recoil`, `Quiet Cubic 3-Design`).
- **Tethers (`T`) & Spine (`D`):** Toggle Altium-style cross-pane tethers and Dominator Spine choke-points, read the twin-tailored summary in the bottom study note, and open the right Inspector for full grounded Markdown notes and XML Agent Context Packs.

---

## Repository Structure

```text
xray_kg/
├── twin/bsee_twin.md               # Faux BSEE digital twin profile & stopping rubric
├── kg/
│   ├── graph_manifest.json         # Declarative 32-concept DAG, closeness weights & Critical Path
│   ├── expansion_log.md            # Recursive expansion trace & post-expansion merge ledger
│   └── concepts/*.md               # 32 BSEE-tailored Markdown concept notes grounded in Proxima VIII
├── python/src/xray/                # Deterministic X-Ray IR v1 engine + KGMarkdownExtractor
├── scripts/build_kg.py             # Compiles kg/ -> web/{src,public}/demos/proxima_viii_kg.xray.{json,xml}
├── web/                            # Full X-Ray + Proxima React viewer + forceSim.ts + Critical Path UI
└── .github/workflows/deploy-pages.yml
```

See [BUILD.md](BUILD.md) for local build commands and [AGENTS.md](AGENTS.md) for adapting this quasi-deterministic recipe to another twin or research horizon.

## License

MIT — see [LICENSE](LICENSE) and [licenses/](licenses/).
