# X-Ray KG · Build & Verification

Requires **Python 3.10+** (zero third-party Python dependencies) and **Node.js 22+**.

## 1. Test and Rebuild the Deterministic Knowledge Graph IR & Extras

From the repository root:

```bash
PYTHONPATH=python/src python3 -m unittest discover -s python/tests -v
python3 scripts/build_kg.py
```

`scripts/build_kg.py` reads `kg/graph_manifest.json`, `kg/concepts/*.md`, and `twin/bsee_twin.md`, runs `KGMarkdownExtractor` + X-Ray's deterministic graph analysis (PageRank, Brandes betweenness, Cooper–Harvey–Kennedy dominator trees, and bottom-up topological study ordering), and writes deterministic outputs to `web/src/demos/` and `web/public/demos/`:
- `proxima_viii_kg.xray.json` and `.xml` (strict X-Ray IR v1)
- `proxima_viii_extras.json` (Hologram cluster bindings & per-concept Primary Sources)

## 2. Run or Build the Streamlined Schematic Viewer & Hologram Studio

```bash
cd web
npm ci
npm run dev     # local dev server
npm run build   # production bundle -> web/dist/
```

## 3. GitHub Pages Deployment

Pushing to `main` triggers `.github/workflows/deploy-pages.yml`, which executes all Python tests, regenerates the IR and extras deterministically, builds `web/dist`, and deploys to GitHub Pages (canonical demo: `https://corellialab.github.io/xray_kg/`).

## 4. Copying This Repo Forward

When reusing this repository (or any derivative repo) for a new research horizon, keep `AGENTS.md`, `BUILD.md`, `docs/HOW_TO_BUILD_AN_XRAY.md`, `docs/HOW_TO_BUILD_HOLOGRAMS.md`, and `schema/xray-ir.schema.json` bundled in the new repository and preserve the upstream link back to **[https://github.com/CorelliaLab/xray_kg](https://github.com/CorelliaLab/xray_kg)**.
