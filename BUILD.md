# X-Ray KG · Build & Verification

Requires **Python 3.10+** (zero third-party Python dependencies) and **Node.js 22+**.

## 1. Test and Rebuild the Deterministic Knowledge Graph IR

From the repository root:

```bash
PYTHONPATH=python/src python3 -m unittest discover -s python/tests -v
python3 scripts/build_kg.py
```

`scripts/build_kg.py` reads `kg/graph_manifest.json`, `kg/concepts/*.md`, and `twin/bsee_twin.md`, runs `KGMarkdownExtractor` + X-Ray's deterministic graph analysis (PageRank, Brandes betweenness, Cooper–Harvey–Kennedy dominator trees, and bottom-up topological study ordering), and writes identical snapshots to:
- `web/src/demos/proxima_viii_kg.xray.json` and `.xml`
- `web/public/demos/proxima_viii_kg.xray.json` and `.xml`

## 2. Run or Build the Web Viewer

```bash
cd web
npm ci
npm run dev     # local dev server
npm run build   # production bundle -> web/dist/
```

## 3. GitHub Pages Deployment

Pushing to `main` runs `.github/workflows/deploy-pages.yml`, which executes the Python unit tests, regenerates the IR deterministically, builds `web/dist`, and publishes to `https://corellialab.github.io/xray_kg/`.
