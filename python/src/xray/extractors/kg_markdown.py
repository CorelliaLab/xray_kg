"""Deterministic Knowledge Graph Markdown Extractor for X-Ray IR v1.

Parses a declarative `graph_manifest.json` + Markdown concept corpus (`concepts/*.md`)
into X-Ray's canonical containment hierarchy (`workspace -> package (layer) -> file (concept)
-> callable (concept core + detail sections)`), preserves closeness-weighted prerequisite
edges, runs deterministic structural analysis, and builds both the Layer 3 Critical Path
(`kind="critical_path"`) and named conceptual circuits.
"""

from __future__ import annotations

import json
import re
from collections import defaultdict, deque
from pathlib import Path
from typing import Any

from ..analysis import ancestor_of_kind, run_structural_analysis
from ..circuits import _compute_dominators, _compute_walk_back_order
from ..ir import (
    Circuit,
    Edge,
    EdgeKind,
    Meta,
    MetaStats,
    Node,
    NodeMetrics,
    Span,
    XRayDocument,
)
from .base import BaseExtractor, ExtractionResult

_H2_RE = re.compile(r"^##\s+(.+?)\s*$")


def _parse_h2_sections(text: str) -> list[tuple[str, int, int, str]]:
    """Return list of (heading, start_line, end_line, preview) 1-indexed."""
    lines = text.splitlines()
    headings: list[tuple[str, int]] = []
    for idx, line in enumerate(lines, start=1):
        m = _H2_RE.match(line)
        if m:
            headings.append((m.group(1).strip(), idx))

    sections: list[tuple[str, int, int, str]] = []
    for i, (title, start) in enumerate(headings):
        end = headings[i + 1][1] - 1 if i + 1 < len(headings) else len(lines)
        while end > start and not lines[end - 1].strip():
            end -= 1
        body_lines = [ln.strip() for ln in lines[start:end] if ln.strip()]
        preview = body_lines[0][:220] if body_lines else title
        sections.append((title, start, max(start, end), preview))
    return sections


def _slug_section(title: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "_", title.lower()).strip("_")
    return slug or "section"


class KGMarkdownExtractor(BaseExtractor):
    """Deterministic extractor for twin-filtered prerequisite Knowledge Graphs."""

    extractor_id = "kg-markdown"
    domain = "knowledge-graph"
    language = "Markdown KG"

    def can_extract(self, target: Path) -> bool:
        manifest = target / "graph_manifest.json" if target.is_dir() else target
        return manifest.is_file() and manifest.name == "graph_manifest.json"

    def extract(
        self,
        target: Path,
        *,
        name: str | None = None,
        include_sources: bool = True,
    ) -> ExtractionResult:
        manifest_path = target / "graph_manifest.json" if target.is_dir() else target
        repo_root = manifest_path.parent.parent
        manifest: dict[str, Any] = json.loads(manifest_path.read_text(encoding="utf-8"))

        root_id = "kg:root"
        workspace_name = name or manifest["name"]
        root_node = Node(
            id=root_id,
            name=workspace_name,
            qualifiedName=workspace_name,
            kind="workspace",
            parentId=None,
            role="root",
            docstring=manifest.get("description", ""),
            tags=["knowledge-graph", "bsee-twin"],
        )

        nodes: list[Node] = [root_node]
        nodes_by_id: dict[str, Node] = {root_id: root_node}
        edges: list[Edge] = []
        sources: dict[str, str] = {}

        # Embed digital twin file in sources if present for reference
        twin_rel = manifest.get("twinFile")
        if include_sources and twin_rel:
            twin_abs = repo_root / twin_rel
            if twin_abs.is_file():
                sources[twin_rel] = twin_abs.read_text(encoding="utf-8")

        # 1. Layer packages (L0 .. L4)
        layer_map: dict[str, dict[str, Any]] = {}
        for layer in manifest["layers"]:
            lid = f"pkg:{layer['id']}"
            layer_map[layer["id"]] = layer
            pnode = Node(
                id=lid,
                name=layer["name"],
                qualifiedName=f"{workspace_name} / {layer['name']}",
                kind="package",
                parentId=root_id,
                role="container",
                docstring=layer.get("description", ""),
                tags=[f"layer:{layer['depth']}", layer["short"]],
            )
            root_node.childrenIds.append(lid)
            nodes.append(pnode)
            nodes_by_id[lid] = pnode

        # 2. Concept files + primary concept core callable + subsection callables
        concept_core_ids: dict[str, str] = {}
        concept_meta: dict[str, dict[str, Any]] = {}
        edge_counter = 1

        for concept in manifest["concepts"]:
            cid = concept["id"]
            concept_meta[cid] = concept
            pkg_id = f"pkg:{concept['layer']}"
            pkg_node = nodes_by_id[pkg_id]
            layer_depth = layer_map[concept["layer"]]["depth"]

            rel_file = concept["file"]
            abs_file = repo_root / rel_file
            md_text = abs_file.read_text(encoding="utf-8")
            line_count = len(md_text.splitlines())
            if include_sources:
                sources[rel_file] = md_text

            tags = [concept["status"], f"layer:{layer_depth}"]
            if concept.get("mergedFrom"):
                tags.append("merged-hub")
            if concept.get("isEntry"):
                tags.append("main_entry")
            if concept.get("hologramId"):
                tags.append(f"hologram:{concept['hologramId']}")

            file_id = f"file:{cid}"
            file_node = Node(
                id=file_id,
                name=concept["name"],
                qualifiedName=f"{pkg_node.name} / {concept['name']}",
                kind="file",
                parentId=pkg_id,
                role="container",
                filePath=rel_file,
                span=Span(1, max(1, line_count)),
                docstring=concept["summary"],
                tags=list(tags),
                metrics=NodeMetrics(loc=line_count, complexity=1),
            )
            pkg_node.childrenIds.append(file_id)
            nodes.append(file_node)
            nodes_by_id[file_id] = file_node

            sections = _parse_h2_sections(md_text)
            core_end = sections[0][1] - 1 if sections else line_count
            # Keep core span covering title + summary + Twin Question & BSEE Intuition if present
            intuition_sec = next((s for s in sections if "Intuition" in s[0]), None)
            if intuition_sec:
                core_end = intuition_sec[2]

            core_id = f"concept:{cid}"
            concept_core_ids[cid] = core_id
            core_tags = list(tags) + ["concept_core"]
            if concept["status"] == "familiar-leaf":
                core_tags.append("io_sink")  # Marks recursion stopping frontier cleanly

            core_node = Node(
                id=core_id,
                name=concept["name"],
                qualifiedName=f"{pkg_node.name} / {concept['name']}",
                kind="callable",
                parentId=file_id,
                role="entrypoint" if concept.get("isEntry") else "transform",
                filePath=rel_file,
                span=Span(1, max(1, core_end)),
                signature=f"[{concept['status']}] {layer_map[concept['layer']]['name']}",
                docstring=concept["summary"],
                tags=core_tags,
                metrics=NodeMetrics(loc=max(1, core_end), complexity=max(1, len(sections))),
            )
            file_node.childrenIds.append(core_id)
            nodes.append(core_node)
            nodes_by_id[core_id] = core_node

            # Add drill-down child sections linked via USES_TYPE (visible on drill-down, excluded from circuit flow!)
            for sec_title, s_start, s_end, s_preview in sections:
                sec_slug = _slug_section(sec_title)
                sec_id = f"sec:{cid}:{sec_slug}"
                sec_node = Node(
                    id=sec_id,
                    name=sec_title,
                    qualifiedName=f"{concept['name']} / {sec_title}",
                    kind="state",
                    parentId=file_id,
                    role="data",
                    filePath=rel_file,
                    span=Span(s_start, s_end),
                    signature=f"## {sec_title}",
                    docstring=s_preview,
                    tags=[concept["status"], "concept_section"],
                    metrics=NodeMetrics(loc=max(1, s_end - s_start + 1), complexity=1),
                )
                file_node.childrenIds.append(sec_id)
                nodes.append(sec_node)
                nodes_by_id[sec_id] = sec_node

                edges.append(
                    Edge(
                        id=f"e:{edge_counter}",
                        source=core_id,
                        target=sec_id,
                        kind="USES_TYPE",
                        weight=1,
                        line=s_start,
                        label=f"Section · {sec_title}",
                    )
                )
                edge_counter += 1

        # 3. Inter-concept closeness-weighted prerequisite edges
        for raw_edge in manifest["edges"]:
            src_cid = raw_edge["source"]
            dst_cid = raw_edge["target"]
            src_id = concept_core_ids[src_cid]
            dst_id = concept_core_ids[dst_cid]
            kind: EdgeKind = raw_edge.get("kind", "CALLS")
            weight = max(1, int(raw_edge.get("weight", 3)))
            label = raw_edge.get("label") or ("Prerequisite" if kind == "CALLS" else "Bridge")

            edges.append(
                Edge(
                    id=f"e:{edge_counter}",
                    source=src_id,
                    target=dst_id,
                    kind=kind,
                    weight=weight,
                    line=1,
                    label=label,
                )
            )
            edge_counter += 1

        return ExtractionResult(
            name=workspace_name,
            domain=self.domain,
            language=self.language,
            extractor_name="KGMarkdownExtractor (Proxima VIII × BSEE Twin)",
            root_id=root_id,
            nodes=nodes,
            edges=edges,
            sources=sources,
            description=manifest.get("description", ""),
        )


def _slice_circuit_from_subset(
    circuit_id: str,
    name: str,
    kind: str,
    entry_core_id: str,
    allowed_core_ids: set[str] | None,
    nodes_by_id: dict[str, Node],
    flow_edges: list[Edge],
    *,
    max_nodes: int = 20,
    max_depth: int = 6,
) -> Circuit:
    """Deterministically build a Circuit (dominators + bottom-up walk-back order) over concept cores."""
    adj: dict[str, list[tuple[str, Edge]]] = defaultdict(list)
    for e in flow_edges:
        if allowed_core_ids is not None and (e.source not in allowed_core_ids or e.target not in allowed_core_ids):
            continue
        adj[e.source].append((e.target, e))

    # Prefer higher-closeness (heavier weight) prerequisite links first during BFS slicing
    for src in adj:
        adj[src].sort(key=lambda pair: (-pair[1].weight, 0 if pair[1].kind == "CALLS" else 1, pair[0]))

    visited_order: list[str] = [entry_core_id]
    visited_set: set[str] = {entry_core_id}
    q: deque[tuple[str, int]] = deque([(entry_core_id, 0)])

    while q and len(visited_order) < max_nodes:
        curr, depth = q.popleft()
        if depth >= max_depth:
            continue
        for nxt, _edge in adj.get(curr, []):
            if nxt not in visited_set:
                visited_set.add(nxt)
                visited_order.append(nxt)
                q.append((nxt, depth + 1))
                if len(visited_order) >= max_nodes:
                    break

    sub_adj: dict[str, list[str]] = defaultdict(list)
    sub_edges: list[Edge] = []
    for u in visited_order:
        for v, edge in adj.get(u, []):
            if v in visited_set:
                sub_adj[u].append(v)
                sub_edges.append(edge)

    sink_ids = [
        nid
        for nid in visited_order
        if nid != entry_core_id
        and (
            len(sub_adj.get(nid, [])) == 0
            or "familiar-leaf" in nodes_by_id[nid].tags
        )
    ]
    if not sink_ids:
        sink_ids = [visited_order[-1]]

    dom_map = _compute_dominators(entry_core_id, visited_order, sub_adj)
    dominated_count: dict[str, int] = defaultdict(int)
    for v, doms in dom_map.items():
        for d in doms:
            if d != v:
                dominated_count[d] += 1

    sink_doms: set[str] = set()
    for sk in sink_ids:
        sink_doms |= dom_map.get(sk, set())

    # For multi-leaf knowledge DAGs, a dominator spine also includes high-betweenness
    # intermediate concepts inside the circuit that bridge leaves to the horizon.
    dominator_ids = [
        nid
        for nid in visited_order
        if nid == entry_core_id
        or dominated_count[nid] >= 1
        or (nid in sink_doms and nid not in sink_ids)
        or (
            nid not in sink_ids
            and "merged-hub" in nodes_by_id[nid].tags
            and nodes_by_id[nid].metrics.betweenness >= 0.08
        )
    ]

    reading_order = _compute_walk_back_order(visited_order, sub_adj, set(dominator_ids))

    # Order reading_order smoothly by layer depth descending (L4 -> L3 -> L2 -> L1 -> L0)
    # while respecting topological prerequisite order!
    reading_order = _topo_layer_reading_order(visited_order, sub_adj, nodes_by_id, set(dominator_ids))

    file_ids: list[str] = []
    seen_files: set[str] = set()
    for nid in visited_order:
        fid = ancestor_of_kind(nid, "file", nodes_by_id)
        if fid and fid not in seen_files:
            seen_files.add(fid)
            file_ids.append(fid)

    score = round(
        (200.0 if kind == "critical_path" else 50.0)
        + len(file_ids) * 4.0
        + len(dominator_ids) * 3.0
        + len(sub_edges) * 1.2,
        2,
    )

    return Circuit(
        id=circuit_id,
        name=name,
        entryId=entry_core_id,
        sinkIds=sink_ids,
        nodeIds=visited_order,
        edgeIds=[e.id for e in sub_edges],
        dominatorIds=dominator_ids,
        readingOrderIds=reading_order,
        fileIds=file_ids,
        score=score,
        kind=kind,
    )


def _node_layer_num(node: Node) -> int:
    for t in node.tags:
        if t.startswith("layer:"):
            try:
                return int(t.split(":", 1)[1])
            except ValueError:
                pass
    return node.metrics.depth if node.metrics.depth >= 0 else 2


def _topo_layer_reading_order(
    node_ids: list[str],
    sub_adj: dict[str, list[str]],
    nodes_by_id: dict[str, Node],
    dominator_set: set[str],
) -> list[str]:
    """Deterministic bottom-up topological study order: learn every prerequisite before its dependent.

    Among currently unlocked concepts (all prerequisites already learned), prefer deeper
    layers first (L4 leaves -> L3 bridges -> L2 theory -> L1 mechanisms -> L0 horizon),
    then dominator hubs, then PageRank centrality.
    """
    node_set = set(node_ids)
    # Reverse edges: prerequisite -> dependent
    dependents: dict[str, list[str]] = defaultdict(list)
    prereq_remaining: dict[str, int] = {nid: 0 for nid in node_ids}
    for u in node_ids:
        for v in sub_adj.get(u, []):
            if v in node_set and v != u:
                dependents[v].append(u)
                prereq_remaining[u] += 1

    ready = [nid for nid in node_ids if prereq_remaining[nid] == 0]
    order: list[str] = []
    seen: set[str] = set()

    def sort_key(nid: str) -> tuple[int, int, float, str]:
        n = nodes_by_id[nid]
        return (
            -_node_layer_num(n),
            0 if nid in dominator_set else 1,
            -n.metrics.pagerank,
            nid,
        )

    while ready:
        ready.sort(key=sort_key)
        curr = ready.pop(0)
        if curr in seen:
            continue
        seen.add(curr)
        order.append(curr)
        for dep in dependents.get(curr, []):
            prereq_remaining[dep] -= 1
            if prereq_remaining[dep] == 0 and dep not in seen:
                ready.append(dep)

    # Fallback if any cycle ever existed
    for nid in reversed(node_ids):
        if nid not in seen:
            order.append(nid)
    return order


def analyze_kg_directory(kg_dir: str | Path) -> XRayDocument:
    """Build a complete deterministic XRayDocument for a knowledge graph directory."""
    kg_path = Path(kg_dir).resolve()
    manifest_path = kg_path / "graph_manifest.json"
    manifest: dict[str, Any] = json.loads(manifest_path.read_text(encoding="utf-8"))

    extractor = KGMarkdownExtractor()
    extracted = extractor.extract(kg_path, include_sources=True)

    communities, sccs = run_structural_analysis(extracted.nodes, extracted.edges)
    nodes_by_id = {n.id: n for n in extracted.nodes}

    # Ensure layer depths align cleanly with the conceptual prerequisite hierarchy (0..4)
    for node in extracted.nodes:
        if node.kind in {"package", "file", "callable"}:
            for t in node.tags:
                if t.startswith("layer:"):
                    node.metrics.depth = int(t.split(":", 1)[1])
                    break
        if "familiar-leaf" in node.tags and node.kind == "callable":
            node.role = "sink"

    # Build flow edges between concept cores only
    core_flow_edges = [
        e
        for e in extracted.edges
        if e.kind in {"CALLS", "READS"}
        and e.source.startswith("concept:")
        and e.target.startswith("concept:")
    ]

    circuits: list[Circuit] = []

    # 1. Layer 3 Critical Path (first in list, distinct kind="critical_path")
    cp = manifest["criticalPath"]
    cp_allowed = {f"concept:{cid}" for cid in cp["conceptIds"]}
    critical_circuit = _slice_circuit_from_subset(
        circuit_id=cp.get("id", "circuit:critical"),
        name=cp["name"],
        kind="critical_path",
        entry_core_id=f"concept:{cp['entry']}",
        allowed_core_ids=cp_allowed,
        nodes_by_id=nodes_by_id,
        flow_edges=core_flow_edges,
        max_nodes=len(cp_allowed),
        max_depth=8,
    )
    circuits.append(critical_circuit)

    # 2. Named emerald sub-circuits for exploring each Proxima VIII branch
    for idx, sc in enumerate(manifest.get("subCircuits", []), start=1):
        entry_cid = f"concept:{sc['entry']}"
        if entry_cid not in nodes_by_id:
            continue
        sub_c = _slice_circuit_from_subset(
            circuit_id=f"circuit:{idx}",
            name=sc["name"],
            kind="flow",
            entry_core_id=entry_cid,
            allowed_core_ids=None,
            nodes_by_id=nodes_by_id,
            flow_edges=core_flow_edges,
            max_nodes=18,
            max_depth=6,
        )
        circuits.append(sub_c)

    # Annotate circuitCount & isDominator cleanly across nodes and their file/package containers
    for n in extracted.nodes:
        n.metrics.circuitCount = 0
        n.isDominator = False

    for circ in circuits:
        touched_files: set[str] = set()
        for nid in circ.nodeIds:
            nodes_by_id[nid].metrics.circuitCount += 1
            fid = ancestor_of_kind(nid, "file", nodes_by_id)
            if fid:
                touched_files.add(fid)
        for fid in touched_files:
            nodes_by_id[fid].metrics.circuitCount += 1
            pid = ancestor_of_kind(fid, "package", nodes_by_id)
            if pid:
                nodes_by_id[pid].metrics.circuitCount += 1
        for dom_id in circ.dominatorIds:
            if dom_id != circ.entryId and dom_id not in circ.sinkIds:
                nodes_by_id[dom_id].isDominator = True
                fid = ancestor_of_kind(dom_id, "file", nodes_by_id)
                if fid:
                    nodes_by_id[fid].isDominator = True

    file_nodes = [n for n in extracted.nodes if n.kind == "file"]
    meta = Meta(
        id=manifest["id"],
        name=manifest["name"],
        description=manifest.get("description", ""),
        domain=extracted.domain,
        language=extracted.language,
        extractor=extracted.extractor_name,
        stats=MetaStats(
            files=len(file_nodes),
            nodes=len(extracted.nodes),
            edges=len(extracted.edges),
            circuits=len(circuits),
            loc=sum(n.metrics.loc for n in file_nodes),
        ),
    )

    return XRayDocument(
        version="1.0",
        meta=meta,
        rootId=extracted.root_id,
        nodes=extracted.nodes,
        edges=extracted.edges,
        circuits=circuits,
        communities=communities,
        sccs=sccs,
        sources=extracted.sources,
    )
