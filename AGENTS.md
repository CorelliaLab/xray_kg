# X-Ray KG — Agent Instructions & Recipe Invariants

This repository pairs an **agentic / twin-filtered prerequisite knowledge graph recipe** (`twin/` + `kg/`) with a **100% deterministic X-Ray IR v1 compiler and interactive viewer** (`python/` + `web/`).

## Hard Invariants

1. **Preserve X-Ray IR v1 compatibility (`schema/xray-ir.schema.json`).** All emitted snapshots must remain valid X-Ray IR v1 JSON/XML so they load cleanly in both `xray_kg` and upstream [CorelliaLab/xray](https://github.com/CorelliaLab/xray).
2. **Deterministic compilation:** Running `python3 scripts/build_kg.py` twice must emit byte-for-byte identical JSON and XML (`python/tests/test_kg_extractor.py`).
3. **True DAG with merged prerequisites:** When expanding a new horizon downward, merge duplicate concepts across branches into single canonical nodes before finalizing `kg/graph_manifest.json` so PageRank, betweenness, and Dominator Spine choke-points reflect real shared foundations.
4. **Honest closeness weights (`1–6`):** Edge `weight` directly controls spring rest length and stiffness in Constellation view (`web/src/engine/forceSim.ts`). Use `5–6` for strict mathematical/physical prerequisites, `3–4` for load-bearing dependencies, and `1–2` for looser cross-branch analogies.
5. **Ground every horizon claim:** Preserve exact quantitative results, caveats, and failure modes from the source material in `kg/concepts/*.md`. Never claim a concept note proves more than its underlying evidence.

## Adapting This Recipe to a New Twin or Horizon

1. Author a new learner profile in `twin/<profile>.md` specifying intuition anchors, rusty bridge topics, and familiar stopping leaves.
2. Perform recursive `"What is this?"` expansion from the target horizon (`L0`) down 4–6 hops until hitting familiar leaves (`L4`+), merging shared prerequisites and recording merges in `kg/expansion_log.md`.
3. Write one concise Markdown concept note per node in `kg/concepts/<id>.md` with `## Twin Question`, `## BSEE Intuition & Analogy` (or domain equivalent), `## Key Math & Evidence`, and `## Scope & Where the Analogy Breaks`.
4. Update `kg/graph_manifest.json` with concepts, closeness-weighted edges, the Layer 3 `criticalPath` (`kind: "critical_path"`), and branch `subCircuits`.
5. Run `python3 scripts/build_kg.py` and `PYTHONPATH=python/src python3 -m unittest discover -s python/tests -v`, then `cd web && npm run build`.
