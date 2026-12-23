# How to Build an X-Ray (Agent Specification & Visual/Functional Blueprint)

> **Purpose of this document:** This is a complete, self-contained engineering and visual specification for AI coding agents (Astra, Claude Code, Codex, Cursor, Antigravity, etc.) and humans building an **X-Ray**—either by feeding a new codebase/domain into the existing X-Ray viewer or by constructing a faithful standalone X-Ray interface.
>
> **Core Principle:** An X-Ray is **not** a generic dark-mode node editor, **not** a static Mermaid diagram, and **not** a flat force-directed hairball. It is a **precision scientific atlas and schematic instrument** modeled on **Connected Papers + Altium Designer OutJob + Windows File Explorer** that lets a human *walk back* from a dense finished output to structural understanding.

---

## 0. First Decision Gate — Choose Path A or Path B

Before writing a single line of UI code, determine which path fits the user's request:

### Path A (Default & Preferred 90% of the Time): Emit `X-Ray IR v1` JSON
If the user wants an X-Ray of a specific repository, language, or dataset and does **not** explicitly require a brand-new standalone viewer:
1. **Do NOT rebuild the UI.**
2. Write a deterministic extractor (or run `python/src/xray/cli.py` for Python repos) that outputs a valid `*.xray.json` conforming to [`schema/xray-ir.schema.json`](../schema/xray-ir.schema.json).
3. Load that JSON directly into the existing X-Ray viewer (`web/` or `https://corellialab.github.io/xray/` via **Try Your Code → Load `.xray.json` Snapshot**).
4. You automatically inherit the exact visual design, 3 lenses, multi-level semantic zoom, edge lifting, Ghost Boundary Ports, Altium cross-pane tethers, circuit tracing, Walk-Back Reading Order, and XML Sitemap export.

### Path B (Building a Custom / Standalone / Single-File / Domain-Adapted X-Ray)
If the user explicitly asks you to build a standalone X-Ray app, HTML artifact, IDE panel, or custom domain X-Ray from scratch, **you MUST implement ALL 7 Non-Negotiable Invariants below**. Skipping the Altium cross-pane tethers, collapsing the abstraction levels into a flat graph, or using a dark neon aesthetic means the result is **not** an X-Ray.

---

## 1. The 7 Non-Negotiable Invariants

Every faithful X-Ray MUST satisfy all seven requirements:

1. **Precision Scientific Atlas Visual Aesthetic (Light Archival Paper):** Warm alabaster/ivory surfaces (`#f5f4ef` → `#ffffff`), `IBM Plex Sans` + `IBM Plex Mono`, Connected Papers teal-slate architectural depth ramp (`#0e5862` → `#9ec8c7`), Altium signal emerald (`#1a9b4b`) for tethers/circuits, and drafting ochre (`#b86114`) for dominator spine choke points. **Never** default to dark-mode neon/purple dashboards or grid-line backgrounds.
2. **Strict Containment Ontology Separated from Typed Flow Edges:** Every node has exactly one canonical parent forming a tree (`workspace → package → file → type → callable → state`), while directed actuation/data edges live at the finest resolved grain.
3. **Multi-Level Abstraction with Deterministic Edge Lifting & Semantic Zoom:** Show **one stratum at a time** (Packages ↔ Files ↔ Drilled Container ↔ Isolated Circuit Symbols), automatically rolling up fine-grained edges onto visible ancestors, with a live breadcrumb bar and **Ghost Boundary Ports** (`External Callers` on the left, `External Callees` on the right) whenever drilled inside a container.
4. **Altium OutJob Cross-Pane Vector Tethers (`T` hotkey, ON by default):** A full-viewport `pointer-events: none` SVG layer physically drawing crisp emerald routed dogleg leader lines with numbered gutter badges (`1`, `2`, `3`...) from Left Explorer rows across the pane divider straight to their matching Center Graph nodes—with nearest-visible-ancestor dashed fallback when folders are collapsed.
5. **Three Coordinated Lenses:** (a) **Constellation** (Connected Papers force/stress topology: radius = centrality, fill = depth), (b) **Schematic** (ELK Layered left-to-right orthogonal blocks with port pins), and (c) **Metrics List** (sortable structural table).
6. **Automatic Circuits, Dominator Spine & Bottom-Up Walk-Back Reading Order:** Auto-detected entry-to-sink pathways selectable from a top circuit strip; activating a circuit dims unrelated nodes, animates dashed emerald signal pulses, numbers nodes sequentially (`1 → 2 → 3`), syncs numbered Altium tethers, and displays a bottom-up **Walk-Back Reading Order** (foundational leaves → dominator hinges → top orchestrator).
7. **Grounded Inspector & Deterministic Export:** Right pane starts scrolled cleanly at the top (never hijacked by code scroll), shows role/dominator badges, 4 structural metrics (`Centrality`, `Hinge`, `Fan-In`, `Fan-Out`), clickable joints, Walk-Back Order, grounded source lines, **XML Sitemap**, and **Copy Agent Pack**.

---

## 2. Visual Design System (Exact Tokens & Forbidden Anti-Patterns)

### Exact CSS Design Tokens
Copy these tokens verbatim from [`web/src/index.css`](../web/src/index.css):

```css
:root {
  /* Paper & Architectural Surfaces (Warm Alabaster Light Theme) */
  --bg-ground: #f5f4ef;
  --bg-canvas: #f8f7f3;     /* Use radial-gradient(circle at 50% 42%, #fdfcfa 0%, #f8f7f3 68%, #f1efe8 100%) */
  --bg-pane: #fbfaf7;       /* Left Sitemap Explorer & Sub-bar */
  --bg-surface: #ffffff;    /* TopBar, Right Bone Inspector, Modals, Schematic Cards */
  --bg-recessed: #efede6;   /* Segmented control tracks & code viewer header */
  --bg-hover: #eceae1;
  --bg-selected: #e4f0ef;

  /* Typography & Ink */
  --ink-primary: #15191f;
  --ink-secondary: #495360;
  --ink-muted: #76808f;
  --ink-faint: #9aa2ae;

  /* Crisp 1px Hairlines */
  --border-subtle: #e5e2d9;
  --border-strong: #d1cdc1;

  /* Connected Papers Teal-Slate Architectural Depth Scale */
  --depth-0: #0e5862;        /* Entrypoints / Depth 0 (deepest ocean teal) */
  --depth-1: #1f7680;        /* Orchestrators / Depth 1 */
  --depth-2: #3d9298;        /* Core Transforms / Depth 2 */
  --depth-3: #6fb0b2;        /* Foundations / Depth 3 */
  --depth-4: #9ec8c7;        /* Leaves / Sinks / Depth 4+ */
  --depth-unreached: #b9c1ca;

  /* Altium OutJob Signal Trace Emerald */
  --signal: #1a9b4b;
  --signal-bright: #22b259;
  --signal-deep: #127135;
  --signal-soft: #e6f6ec;

  /* Dominator Spine Ochre & Feedback Loop Crimson */
  --dominator: #b86114;
  --dominator-soft: #fdf2e5;
  --crimson: #b83a3a;
  --crimson-soft: #fcecec;

  /* Fonts */
  --font-sans: 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  --font-mono: 'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
}
```

### Forbidden Visual Anti-Patterns (DO NOT DO THESE)
- **NO dark-mode purple/cyan/neon UI** — X-Ray is a calm, high-contrast archival paper instrument, not a sci-fi terminal.
- **NO grid-line, dot-matrix, or blueprint pattern backgrounds** — use the calm radial paper ground `#f8f7f3` so traces and labels pop effortlessly.
- **NO glowing neon box shadows or thick colored card borders** — use 1px `#e5e2d9` hairlines and subtle neutral shadows (`0 2px 5px rgba(21, 25, 31, 0.06)`).
- **NO static Mermaid / Graphviz SVG dumps** — the center canvas must support interactive pan, wheel zoom, fit-to-view, hover ego-network isolation, click selection, and double-click semantic drill-down.
- **NO flat all-nodes-at-once hairball** — never render packages, files, classes, and functions simultaneously in one flat view.
- **NO skipping the Left Sitemap Explorer or Altium Cross-Pane Tethers** — the physical visual link between the file/ontology tree and the graph nodes is what makes it *feel* like an X-Ray.

---

## 3. Spatial Layout Architecture (3-Pane + 2-Bar + Fixed Overlay)

```text
+---------------------------------------------------------------------------------------------------+
| TOPBAR (52px, #ffffff, 1px bottom border #e5e2d9)                                                 |
| [Icon] X-Ray DETERMINISTIC | [Dataset Select] | stats | [Constellation|Schematic|Metrics List]    |
|                                               | [Tethers T] [Spine D] [XML Sitemap] [Try Code]    |
+---------------------------------------------------------------------------------------------------+
| SUBBAR (40px, #fbfaf7, 1px bottom border #e5e2d9)                                                 |
| [Home Root] > [package] > [file.py]           | CIRCUITS (N): [Circuit 1] [Circuit 2] ... [Clear] |
+--------------------+-----------------------------------------------------+------------------------+
| EXPLORER (276px)   | CENTER X-RAY CANVAS (1fr, radial #f8f7f3)           | INSPECTOR (370px)      |
| #fbfaf7            | Top-left floating pill:                             | #ffffff                |
| [Filter input]     |   Showing N files [Packages|Files] [Isolate Sym]    | - Role & Spine badges  |
|                    |                                                     | - Title & path:span    |
| v package/         |        (1)=============> ( Node A )                 | - Signature + summary  |
|   > fileA.py   (1)-+-------/                     |  \                    | - [Drill] [Copy Pack]  |
|   > fileB.py   (2)-+----------------\            v   v                   | - 4 Metrics Grid       |
|                    |                 \======> ( Node B ) ---> ( Node C ) | - Walk-Back Order      |
|   [Altium green    |                                                     | - Incoming/Out Joints  |
|    tether arrows   | Bottom-left HUD: Architectural Depth Legend         | - Grounded Source      |
|    cross this      | Bottom-right HUD: [-] [Fit] [+]                     |   (internal scroll!)   |
|    divider!]       |                                                     |                        |
+--------------------+-----------------------------------------------------+------------------------+
  ^ Full-viewport <svg class="tether-overlay"> (position: fixed; inset: 0; pointer-events: none; z-index: 45)
```

Key layout rules:
- Use `height: 100vh; overflow: hidden;` on the outer shell so each of the 3 panes scrolls independently.
- **Explorer row padding:** Reserve `padding-right: 26px` on every `.tree-row` so Altium circular gutter badges sit inside a clean right-hand pin channel without overlapping text or fan-in numbers.
- **No duplicate badges:** When a row is actively tethered by `TetherOverlay`, hide the row's inline step/metric badge so the Altium emerald circle pin is the single numbered badge on that row.
- **Inspector scroll safety:** When selecting a node, edge, or circuit, reset the outer `.inspector-scroll` `scrollTop = 0`. Scroll the grounded source box internally via `codeScrollRef.current.scrollTop = ...`—**never** call `element.scrollIntoView()` (which hijacks the outer pane and hides the title/metrics/Walk-Back Order!).

---

## 4. The Canonical Ontology (`X-Ray IR v1`) & Domain Mapping

Reference schema: [`schema/xray-ir.schema.json`](../schema/xray-ir.schema.json) and [`web/src/types/xray.ts`](../web/src/types/xray.ts).

Every X-Ray separates:
1. **`nodes[]` (Containment Tree):** Strict tree via `parentId` + `childrenIds` with `kind ∈ {workspace, package, file, type, callable, state}`, `role ∈ {root, entrypoint, orchestrator, hub, transform, sink, data, utility, container}`, `filePath`, `span: {startLine, endLine}`, `isDominator`, `sccId`, `communityId`, and `metrics: {loc, complexity, fanIn, fanOut, pagerank, betweenness, depth, circuitCount}`.
2. **`edges[]` (Typed Actuation & Data-Flow Joints):** Stored at the finest resolved grain with `kind ∈ {CALLS, DISPATCHES, INSTANTIATES, INHERITS, READS, WRITES, IMPORTS, USES_TYPE}`, `weight`, `line`.
3. **`circuits[]` (Information-Flow Pathways):** `{id, name, entryId, sinkIds[], nodeIds[], edgeIds[], dominatorIds[], readingOrderIds[], fileIds[], score, kind}`.
4. **`sources{}`:** Map of `filePath → raw text` so the Right Inspector is 100% self-contained.

### Adapting X-Ray Beyond Software (Keep the Exact Same Schema!)
| X-Ray `kind` | Software Codebase | Research Program / Papers | Hardware / PCB | Dense Prose / Essay |
| :--- | :--- | :--- | :--- | :--- |
| `workspace` | Repository | Research Program | Full System | Document / Book |
| `package` | Package / Folder | Research Thread / Track | Subsystem | Part / Theme |
| `file` | Source File | Paper / Study | Board / Schematic Sheet | Chapter / Section |
| `type` | Class / Struct / Interface | Model / Framework | IC / Functional Block | Argument Group |
| `callable` | Function / Method / Route | Claim / Theorem / Experiment | Stage / Signal Pin / Net | Core Step / Claim |
| `state` | Shared Table / Config | Dataset / Axiom / Constant | Power Rail / Register | Premise / Evidence |

Keep the exact same edge lifting, Ghost Ports, Altium tethers, and Walk-Back Reading Order across any domain.

---

## 5. Multi-Level Abstraction, Edge Lifting & Ghost Boundary Ports

Reference implementation: [`web/src/engine/graphView.ts`](../web/src/engine/graphView.ts).

This is where agents most often fail. **Never dump all nodes at once.** Implement **4 explicit abstraction levels** via a single deterministic projection function `projectScopeGraph(doc, scopeId, rootStratum, activeCircuit, isolateCircuit)`:

### The 4 Abstraction Levels
1. **Packages Stratum (`scopeId === rootId`, `rootStratum === 'packages'`):**
   Visible nodes = top-level `package` nodes (e.g., `api`, `domain`, `services`, `infra`). Gives the highest-level architectural overview.
2. **Files Stratum (`scopeId === rootId`, `rootStratum === 'files'`, default on load):**
   Visible nodes = all `file` nodes. Ideal Connected Papers–scale topology (6–30 nodes).
3. **Container Drill-Down (`scopeId === pkg:* | file:* | type:*`):**
   Triggered by double-clicking any container node on the canvas, double-clicking in Explorer, or clicking **Drill Inside** in the Inspector.
   Visible nodes = direct `childrenIds` of `scopeId` (e.g., inside `checkout.py` → `CheckoutOrchestrator` & `validate_items`; double-click `CheckoutOrchestrator` → its methods `submit_order`, `process_refund`, `fetch_order_status`).
4. **Isolated Circuit Symbol View (`activeCircuit !== null && isolateCircuit === true`):**
   Triggered by clicking **Isolate N Symbols** while a circuit is selected. Automatically switches to **Schematic (ELK)** layout (remembering the prior layout mode so **Back to Full Map** restores it), expands ancestor folders in Explorer, and shows the exact cross-file `activeCircuit.nodeIds` flowing left-to-right.

### Deterministic Edge Lifting Algorithm
Given `visibleSet = Set(visibleNodes.map(n => n.id))`:
```ts
function liftNodeToVisible(nodeId: string, visibleSet: Set<string>, nodeMap: Map<string, XRayNode>): string | null {
  let curr: string | null = nodeId;
  while (curr) {
    if (visibleSet.has(curr)) return curr;
    curr = nodeMap.get(curr)?.parentId ?? null;
  }
  return null;
}
```
For every raw edge `(e.source, e.target)`:
- Compute `ls = liftNodeToVisible(e.source, visibleSet)` and `ld = liftNodeToVisible(e.target, visibleSet)`.
- **Internal Lifted Edge (`ls && ld && ls !== ld`):** Aggregate into a single `ViewEdge` between `ls → ld`, summing `weight`, counting each `EdgeKind`, collecting `underlyingEdges[]`, and marking `isCircuitEdge = true` if any underlying edge belongs to `activeCircuit.edgeIds`. Clicking a lifted edge opens the **Joint Inspector** listing every underlying tendon!
- **External Boundary Edges (ONLY when drilled inside a container, `scopeId !== rootId`):**
  - If `!ls && ld` (external caller → internal child): create a **Ghost In-Port** (`ghost:in:<externalId>`) pinned on the **left** under header `EXTERNAL CALLERS (IN-PORTS)` connected via dashed edge (`stroke-dasharray: 5 4`).
  - If `ls && !ld` (internal child → external callee): create a **Ghost Out-Port** (`ghost:out:<externalId>`) pinned on the **right** under header `EXTERNAL CALLEES (OUT-PORTS)` connected via dashed edge.
  - Cap ghost ports to top 6 per side by weight so drilled views stay clean.
  - Clicking a Ghost Port navigates `scopeId` to that external node's parent container and selects it!
  - **Header Alignment Rule:** Always compute `minTopY = Math.min(...ghostPositions.map(p => p.y - p.height / 2))` and place the column header at `y = minTopY - 14` so ELK vertical reordering never misaligns the header!

### Circuit Projection Across Strata
When a circuit is active at a macro stratum (e.g., Files or Packages), map each symbol in `activeCircuit.nodeIds` up to `liftNodeToVisible(symId, visibleSet)`. Assign each visible node its **first-visit sequential step number (`1`, `2`, `3`...)** so macro views stay numbered cleanly without needing to zoom in first.

---

## 6. Altium OutJob Cross-Pane Tether Overlay (Exact Implementation Spec)

Reference implementation: [`web/src/components/TetherOverlay.tsx`](../web/src/components/TetherOverlay.tsx).

This is X-Ray's signature visual cue. Never omit it.

### DOM Anchor Contract
1. Every rendered row in the Left Sitemap Explorer MUST carry:
   ```tsx
   data-xray-tree-id={node.id}
   ```
2. Every rendered primary node `<g>` in the Center Graph Canvas MUST carry:
   ```tsx
   data-xray-canvas-id={node.id}
   ```
3. Mount a single viewport-wide SVG overlay outside the 3-pane grid:
   ```css
   .tether-overlay {
     position: fixed;
     inset: 0;
     width: 100vw;
     height: 100vh;
     pointer-events: none;
     z-index: 45;
     overflow: visible;
   }
   ```

### What Gets Tethered?
- **When a Circuit is active:** Draw numbered emerald primary traces (`badge = String(stepNum)`, `#1a9b4b`) for up to 8 visible steps (up to 14 in Isolated Symbol View), matching the exact step badges on the graph nodes!
- **When no Circuit is active:**
  - `badge = "1"` (primary emerald `#1a9b4b`): Selected node's Explorer row → its visible Canvas node (lifted if a child symbol is selected while viewing Files).
  - `badge = "2"`, `"3"` (secondary slate-teal `#2c7a7b`): Top 2 strongest outgoing neighbor nodes of the selected node for instant spatial grounding.
  - `badge = "→"` (live hover preview): Hovered node's Explorer row → its Canvas node.

### Measurement, Ancestor Fallback & Altium Dogleg Geometry
Re-measure on `requestAnimationFrame` whenever pan/zoom, layout, Explorer scroll, expand/collapse, selection, active circuit, or window resize occurs:
1. Locate `treeEl = document.querySelector('[data-xray-tree-id="' + CSS.escape(treeNodeId) + '"]')`.
2. **Collapsed-Folder Fallback:** If `treeEl` is `null`, walk up `parentId` until finding the nearest visible ancestor row in the DOM and set `isCollapsedAncestor = true` (draw the line with `stroke-dasharray="4 3"`).
3. Locate `canvasEl = document.querySelector('[data-xray-canvas-id="' + CSS.escape(canvasNodeId) + '"]')`.
4. **Viewport Clipping:** Skip if `startY` is outside Explorer's scroll container rect, or if `canvasEl`'s center is outside the Canvas container rect.
5. **Exact Endpoints:**
   - `startX = explorerRect.right - 14`, `startY = treeRect.top + treeRect.height / 2`
   - `endX = Math.max(canvasRect.left + 6, canvasNodeRect.left - 4)`, `endY = canvasNodeRect.top + canvasNodeRect.height / 2`
6. **Altium Dogleg Path (Sorted top-to-bottom by `startY` with staggered gutter rails):**
   ```ts
   const gutterX = expRect.right + 16 + (idx % 5) * 9;
   const elbowX = Math.min(endX - 18, Math.max(gutterX + 12, gutterX + (endX - gutterX) * 0.28));
   const dy = endY - startY;
   const diagRun = Math.min(Math.abs(dy) * 0.45, Math.max(18, (endX - elbowX) * 0.45));
   const midX2 = Math.min(endX - 12, elbowX + diagRun);
   const path = Math.abs(dy) < 6
     ? `M ${startX} ${startY} L ${endX} ${endY}`
     : `M ${startX} ${startY} L ${elbowX} ${startY} L ${midX2} ${endY} L ${endX} ${endY}`;
   ```
7. **Rendering Polish:**
   - Draw a white paper halo underneath (`stroke="rgba(255,255,255,0.85)"`, `strokeWidth={4.4}`) so crossing lines stay razor-legible over pane dividers and nodes.
   - Draw the crisp emerald/teal stroke (`strokeWidth={1.85}`) with an SVG arrowhead `markerEnd`.
   - Draw the Altium numbered circular pin (`r={8.5}`, `fill="#1a9b4b"`, `stroke="#ffffff"`, bold `IBM Plex Mono` `9.5px` number) right at `(startX, startY)`.

---

## 7. Dual Graph Layouts & Visual Encoding

Reference implementation: [`web/src/engine/layout.ts`](../web/src/engine/layout.ts) and [`web/src/components/GraphCanvas.tsx`](../web/src/components/GraphCanvas.tsx).

### Mode 1: Constellation (Connected Papers Style)
- **Deterministic seeding:** Hash each `node.id` with FNV-1a and bias initial `x` by architectural depth (`depth / maxDepth`) so layouts are 100% reproducible across reloads.
- **Force simulation (180 iterations):** Pairwise repulsion + anti-overlap separation (`minSep = rA + rB + 74`) + edge springs weighted by `log2(1 + edge.weight)` + gentle left-to-right directional bias (`source` left of `target`).
- **Node visual encoding:**
  - `radius = Math.round(18 + Math.max(pagerank, Math.min(1, fanIn / 8)) * 22)` (range `18px–40px`).
  - `fill = getDepthColor(node.metrics.depth)` (`#0e5862` → `#1f7680` → `#3d9298` → `#6fb0b2` → `#9ec8c7`, unreached `#b9c1ca`).
  - White `2px` border + subtle inner dashed ring (`rgba(255,255,255,0.34)`) showing child count if drillable.
  - Outer halo (`r + 5.5`): solid emerald (`#1a9b4b`) when in active circuit; dashed ochre (`#b86114`) when Dominator Spine (`D` toggle); solid deep teal (`#0e5862`) when selected/hovered.
  - Label below circle with paper halo (`paint-order: stroke; stroke: rgba(248, 247, 243, 0.92); stroke-width: 3.5px`).
- **Edges:** Quadratic Bezier curves trimmed to circle perimeters, thickness `1.3 + log2(1 + weight) * 1.05`. Active circuit edges turn `#1a9b4b` with an animated white dashed `.edge-pulse` overlay (`@keyframes signalFlow`).

### Mode 2: Schematic (ELK Layered Orthogonal Flow)
- Use `elkjs` with `elk.algorithm: 'layered'`, `elk.direction: 'RIGHT'`, `elk.edgeRouting: 'ORTHOGONAL'`, `elk.layered.nodePlacement.strategy: 'NETWORK_SIMPLEX'`, `elk.layered.crossingMinimization.strategy: 'LAYER_SWEEP'`.
- Pin Ghost In-Ports with `'elk.layered.layering.layerConstraint': 'FIRST'` and Ghost Out-Ports with `'LAST'`.
- Render crisp white rounded module cards (`192×58px`, `rx=8`) with a `5.5px` left depth color bar, left/right schematic port pin circles (`r=3.5`), monospace title, `role · in:X out:Y · N↓` subtitle, emerald step badge or ochre `SPINE` tag, and rounded-corner orthogonal routed edges (`radius = 7px`).

### Mode 3: Metrics List (Connected Papers Table Style)
- Sortable sticky-header table with stratum filter pills (`Files`, `Callables`, `Types`, `Packages`, `All Bones`).
- Columns: `Component`, `Role (+ spine badge)`, `Centrality`, `Hinge`, `Fan-In`, `Fan-Out`, `Depth`, `Circuits`, `LOC`, plus `Drill` action button.

---

## 8. Deterministic Graph Analysis & Circuit Algorithms

Reference implementation: [`python/src/xray/analysis.py`](../python/src/xray/analysis.py) and [`python/src/xray/circuits.py`](../python/src/xray/circuits.py).

Every metric and circuit is computed deterministically (tie-broken by sorted `node.id`):
1. **PageRank (Centrality):** Power iteration (`damping = 0.85`, 50 iterations), normalized to `[0, 1]`, run separately at package, file, and symbol strata.
2. **Brandes Betweenness Centrality (Hinge Score):** Exact unweighted shortest-path betweenness, normalized to `[0, 1]`, surfacing architectural bottlenecks connecting subsystems.
3. **Tarjan's Strongly Connected Components (SCCs):** Identifies feedback loops (`len >= 2`).
4. **Architectural Depth:** Multi-source BFS from detected entrypoints (`main`, route decorators, CLI commands, or zero-in-degree public callables).
5. **Community Detection:** Weighted undirected label propagation with deterministic ID tie-breaking.
6. **Automatic Circuit Slicing:**
   - Rank candidate entrypoints (route handlers → `main` → zero-in-degree public callables → high-fanout orchestrators).
   - Run bounded forward BFS over actuation edges (`CALLS`, `DISPATCHES`, `WRITES`, `READS` — excluding `__init__` constructor boilerplate), prioritizing active calls before passive reads.
   - Run **Cooper–Harvey–Kennedy Iterative Dominators** rooted at `entryId` to identify mandatory spine bones (`dominatorIds`) and mark `isDominator = true`.
   - Compute **Walk-Back Reading Order (`readingOrderIds`)**: deterministic post-order DFS traversal over the circuit subgraph so leaf primitives come first, dominator hinges follow, and the top orchestrator comes last.
   - Deduplicate >80% overlapping non-explicit subset circuits.

---

## 9. Copy-Paste Prompt for Other Agents (Astra, Cursor, Claude Code, etc.)

If you want another agent to build an X-Ray for a new project or domain, give it this prompt:

```text
Read docs/HOW_TO_BUILD_AN_XRAY.md and AGENTS.md in https://github.com/CorelliaLab/xray before writing any code.

Build an X-Ray for <YOUR PROJECT / DOMAIN>.
- If this can be emitted as X-Ray IR v1 JSON (schema/xray-ir.schema.json) and loaded in the existing web/ viewer, do that instead of rebuilding the UI.
- If building a standalone viewer, strictly follow every requirement in docs/HOW_TO_BUILD_AN_XRAY.md:
  1. Light warm-paper Precision Scientific Atlas palette (#f5f4ef / #f8f7f3 / #0e5862 depth ramp / #1a9b4b emerald tethers / #b86114 dominators, IBM Plex Sans & Mono — NO dark neon/purple theme, NO grid backgrounds).
  2. Multi-level abstraction with deterministic edge lifting (Packages <-> Files <-> Container Drill-Down with Left/Right Ghost Boundary Ports <-> Isolated Circuit Symbols) + Breadcrumbs.
  3. Toggleable Altium OutJob cross-pane SVG tether arrows (numbered emerald badges physically crossing from the Left Sitemap Explorer rows onto the Center Graph nodes, with collapsed-folder ancestor fallback).
  4. All 3 lenses: Constellation (size=centrality, color=depth), ELK Layered Schematic, and Sortable Metrics List.
  5. Auto-detected Circuits with animated flow, Dominator Spine, bottom-up Walk-Back Reading Order, Grounded Source (internal scroll only), XML Sitemap, and Copy Agent Pack.

Verify every item in the Verification Checklist in docs/HOW_TO_BUILD_AN_XRAY.md in a real browser before finishing.
```

---

## 10. Mandatory Verification Checklist (Must Pass Before Done)

An agent implementing or modifying an X-Ray MUST verify all 10 items visually and functionally:

- [ ] **Style Fidelity:** Light warm archival-paper theme (`#f5f4ef`/`#f8f7f3`), teal-slate depth scale (`#0e5862` → `#9ec8c7`), emerald `#1a9b4b` signal traces, ochre `#b86114` dominator spine, `IBM Plex Sans`/`Mono`. Zero dark-mode neon or grid backgrounds.
- [ ] **Altium Cross-Pane Tethers:** Tethers are ON by default (`T` toggles them). Numbered emerald circular badges (`1`, `2`, `3`...) physically draw routed dogleg arrows across the pane gutter from Left Explorer rows onto matching Center Canvas nodes—updating smoothly on pan, zoom, and Explorer scroll, with dashed fallback if a folder is collapsed and zero duplicate badges on tethered rows.
- [ ] **Multi-Level Abstraction & Edge Lifting:** Top-left pill switches `Packages` ↔ `Files` with rolled-up weighted edges. Double-clicking a container drills inside cleanly and updates the breadcrumb trail.
- [ ] **Ghost Boundary Ports:** When drilled inside a package, file, or class, external callers appear pinned on the left (`EXTERNAL CALLERS (IN-PORTS)`) and external callees on the right (`EXTERNAL CALLEES (OUT-PORTS)`), with headers cleanly above the topmost card; clicking a ghost port jumps to that external module.
- [ ] **Three Working Lenses:** Switching between **Constellation**, **Schematic** (left-to-right orthogonal ELK layout), and **Metrics List** (sortable table) works cleanly with 0 console errors.
- [ ] **Circuits & Symbol Isolation:** Clicking a circuit pill dims unrelated nodes, animates emerald flow pulses, numbers visible nodes sequentially, syncs numbered Altium tethers, and offers **Isolate N Symbols** (entering ELK Schematic mode and restoring the prior mode on **Back to Full Map**).
- [ ] **Walk-Back Reading Order & Scroll Safety:** Selecting a bone or circuit opens the Right Inspector scrolled cleanly at the **top** (title, metrics, and Walk-Back Reading Order immediately visible); grounded source lines scroll internally without scrolling the outer inspector.
- [ ] **Joint (Edge) Inspector:** Clicking any lifted edge opens the Joint Inspector listing every underlying symbol tendon (`CALLS`, `READS`, `WRITES`, etc.) and line number.
- [ ] **Open Substrate Exports:** **XML Sitemap** modal displays valid `<xray-map>` XML + JSON IR v1 with Copy & Download; **Copy Agent Pack** copies grounded deterministic XML context for the active bone, joint, or circuit.
- [ ] **100% Deterministic Output:** Re-running extraction/analysis produces byte-for-byte identical JSON IR, XML sitemap, metrics, and layouts.
