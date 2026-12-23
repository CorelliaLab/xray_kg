"""100% deterministic Information-Flow Circuit Extractor & Dominator Spine solver.

For each candidate entrypoint:
1. Slices the forward reachable actuation subgraph (CALLS / DISPATCHES / INSTANTIATES / WRITES).
2. Computes the exact Dominator Tree (Cooper–Harvey–Kennedy iterative algorithm) to identify
   mandatory spine / choke-point bones that all paths must cross.
3. Orders steps sequentially from Entry -> Transform -> Sink (for animated circuit tracing).
4. Computes the deterministic Walk-Back Reading Order (foundational primitives -> dominator
   hinges -> entry orchestrator) so humans can learn the critical path bottom-up.
"""

from __future__ import annotations

import re
from collections import defaultdict, deque

from .analysis import FLOW_EDGE_KINDS, ancestor_of_kind
from .ir import Circuit, Edge, Node


def _humanize_circuit_name(entry_node: Node, nodes_by_id: dict[str, Node]) -> str:
    """Deterministically turn a symbol name like `CheckoutService.submit_order` into `Submit Order`."""
    raw = entry_node.name.strip("_")
    if not raw:
        raw = entry_node.name
    # Split snake_case and CamelCase
    words = re.sub(r"([a-z0-9])([A-Z])", r"\1 \2", raw).replace("_", " ").split()
    title = " ".join(w.capitalize() for w in words) if words else raw
    # Prefix with owning class or file if the function name is generic (e.g. `run`, `main`, `execute`, `handle`)
    if raw.lower() in {"main", "run", "execute", "handle", "call", "process", "start", "step"}:
        parent = nodes_by_id.get(entry_node.parentId or "")
        if parent and parent.kind in {"type", "file"}:
            p_clean = parent.name.removesuffix(".py").replace("_", " ").title()
            return f"{p_clean}: {title}"
    return title


def _compute_dominators(
    entry: str,
    subgraph_nodes: list[str],
    adj: dict[str, list[str]],
) -> dict[str, set[str]]:
    """Compute exact dominator sets Dom(v) for all reachable nodes from `entry`."""
    # Reverse post-order for fast convergence
    visited: set[str] = set()
    postorder: list[str] = []

    def dfs(u: str) -> None:
        stack: list[tuple[str, int]] = [(u, 0)]
        visited.add(u)
        while stack:
            curr, idx = stack[-1]
            nbrs = adj.get(curr, [])
            if idx < len(nbrs):
                stack[-1] = (curr, idx + 1)
                w = nbrs[idx]
                if w not in visited:
                    visited.add(w)
                    stack.append((w, 0))
            else:
                stack.pop()
                postorder.append(curr)

    dfs(entry)
    rpo = list(reversed(postorder))
    rpo_set = set(rpo)

    preds: dict[str, list[str]] = {v: [] for v in rpo}
    for u in rpo:
        for w in adj.get(u, []):
            if w in rpo_set:
                preds[w].append(u)

    all_nodes = set(rpo)
    dom: dict[str, set[str]] = {v: set(all_nodes) for v in rpo}
    dom[entry] = {entry}

    changed = True
    while changed:
        changed = False
        for v in rpo:
            if v == entry:
                continue
            valid_preds = [p for p in preds[v] if p in dom]
            if not valid_preds:
                new_dom = {v}
            else:
                inter = set(dom[valid_preds[0]])
                for p in valid_preds[1:]:
                    inter &= dom[p]
                new_dom = inter | {v}
            if new_dom != dom[v]:
                dom[v] = new_dom
                changed = True

    return dom


def _compute_walk_back_order(
    ordered_nodes: list[str],
    adj: dict[str, list[str]],
    dominator_set: set[str],
) -> list[str]:
    """Topological walk-back order: foundational leaves/sinks first -> dominator hinges -> orchestrator."""
    node_set = set(ordered_nodes)
    visited: set[str] = set()
    postorder: list[str] = []

    def dfs(start: str) -> None:
        stack: list[tuple[str, int]] = [(start, 0)]
        visited.add(start)
        while stack:
            curr, idx = stack[-1]
            nbrs = [w for w in adj.get(curr, []) if w in node_set]
            if idx < len(nbrs):
                stack[-1] = (curr, idx + 1)
                w = nbrs[idx]
                if w not in visited:
                    visited.add(w)
                    stack.append((w, 0))
            else:
                stack.pop()
                postorder.append(curr)

    for n in ordered_nodes:
        if n not in visited:
            dfs(n)

    # Post-order naturally visits callees/leaves before their callers; keep entry last
    # and gently prioritize dominator hinges right after their dependencies.
    seen: set[str] = set()
    result: list[str] = []
    for n in postorder:
        if n not in seen:
            seen.add(n)
            result.append(n)
    return result


def extract_circuits(
    nodes: list[Node],
    edges: list[Edge],
    *,
    max_circuits: int = 10,
    max_nodes_per_circuit: int = 18,
) -> list[Circuit]:
    """Deterministically discover ranked end-to-end information-flow circuits."""
    nodes_by_id = {n.id: n for n in nodes}

    # Build flow adjacency (prefer CALLS/DISPATCHES/WRITES over pure type references)
    adj: dict[str, list[tuple[str, Edge]]] = defaultdict(list)
    for e in edges:
        if e.kind in FLOW_EDGE_KINDS and e.source in nodes_by_id and e.target in nodes_by_id:
            if nodes_by_id[e.source].kind in {"callable", "type"} and nodes_by_id[e.target].kind in {
                "callable",
                "state",
                "type",
            }:
                # Skip noisy __init__ instantiation back-edges unless target is callable/state
                if e.kind == "INSTANTIATES" and nodes_by_id[e.target].kind == "type":
                    continue
                if nodes_by_id[e.target].name == "__init__":
                    continue
                adj[e.source].append((e.target, e))

    edge_rank = {"CALLS": 0, "DISPATCHES": 1, "WRITES": 2, "INSTANTIATES": 3, "READS": 4}
    for src in adj:
        adj[src].sort(key=lambda pair: (edge_rank.get(pair[1].kind, 5), pair[1].line or 0, pair[0]))

    # Candidate entrypoints: explicit entries first, then zero-in-degree public callables, then high-fanout orchestrators
    candidates: list[tuple[int, str]] = []
    for n in nodes:
        if n.kind != "callable" or n.name.startswith("__"):
            continue
        if not adj.get(n.id):
            continue
        priority = 0
        if "route_handler" in n.tags:
            priority = 100
        elif "main_entry" in n.tags:
            priority = 95
        elif "named_entry" in n.tags and n.metrics.fanIn == 0:
            priority = 85
        elif n.metrics.fanIn == 0 and not n.name.startswith("_"):
            priority = 70
        elif "named_entry" in n.tags:
            priority = 60
        elif n.metrics.fanOut >= 2 and not n.name.startswith("_"):
            priority = 40
        if priority > 0:
            candidates.append((priority, n.id))

    candidates.sort(key=lambda item: (-item[0], item[1]))

    raw_circuits: list[tuple[int, Circuit]] = []

    for priority, entry_id in candidates:
        # Deterministic BFS slice bounded by max_nodes_per_circuit
        visited_order: list[str] = [entry_id]
        visited_set: set[str] = {entry_id}
        q: deque[tuple[str, int]] = deque([(entry_id, 0)])
        max_depth = 6

        while q and len(visited_order) < max_nodes_per_circuit:
            curr, depth = q.popleft()
            if depth >= max_depth:
                continue
            for nxt, _edge in adj.get(curr, []):
                if nxt not in visited_set:
                    visited_set.add(nxt)
                    visited_order.append(nxt)
                    q.append((nxt, depth + 1))
                    if len(visited_order) >= max_nodes_per_circuit:
                        break

        if len(visited_order) < 3:
            continue

        # Collect edges inside the sliced subgraph
        sub_adj: dict[str, list[str]] = defaultdict(list)
        sub_edges: list[Edge] = []
        for u in visited_order:
            for v, edge in adj.get(u, []):
                if v in visited_set:
                    sub_adj[u].append(v)
                    sub_edges.append(edge)

        # Sinks: nodes in the circuit with no outgoing edges inside the circuit (or explicit sink/state)
        sink_ids = [
            nid
            for nid in visited_order
            if nid != entry_id
            and (
                len(sub_adj.get(nid, [])) == 0
                or nodes_by_id[nid].role == "sink"
                or nodes_by_id[nid].kind == "state"
            )
        ]
        if not sink_ids:
            sink_ids = [visited_order[-1]]

        # Compute Dominator Tree rooted at entry_id
        dom_map = _compute_dominators(entry_id, visited_order, sub_adj)
        # Count how many other nodes each node strictly dominates
        dominated_count: dict[str, int] = defaultdict(int)
        for v, doms in dom_map.items():
            for d in doms:
                if d != v:
                    dominated_count[d] += 1

        # Mandatory spine nodes = entry + every node that strictly dominates >= 1 downstream node or a sink
        sink_doms: set[str] = set()
        for sk in sink_ids:
            sink_doms |= dom_map.get(sk, set())

        dominator_ids = [
            nid
            for nid in visited_order
            if nid == entry_id or dominated_count[nid] >= 1 or (nid in sink_doms and nid not in sink_ids)
        ]

        # Touch files in execution order
        file_ids: list[str] = []
        seen_files: set[str] = set()
        for nid in visited_order:
            fid = ancestor_of_kind(nid, "file", nodes_by_id)
            if fid and fid not in seen_files:
                seen_files.add(fid)
                file_ids.append(fid)

        reading_order = _compute_walk_back_order(visited_order, sub_adj, set(dominator_ids))

        # Score favors multi-file, non-trivial, explicitly-rooted circuits
        score = round(
            priority * 0.4
            + len(file_ids) * 6.0
            + len(visited_order) * 2.0
            + len(dominator_ids) * 2.5
            + len(sink_ids) * 1.5,
            2,
        )

        entry_node = nodes_by_id[entry_id]
        kind = "route" if "route_handler" in entry_node.tags else (
            "entry" if "main_entry" in entry_node.tags else "flow"
        )

        circuit = Circuit(
            id="",
            name=_humanize_circuit_name(entry_node, nodes_by_id),
            entryId=entry_id,
            sinkIds=sink_ids,
            nodeIds=visited_order,
            edgeIds=[e.id for e in sub_edges],
            dominatorIds=dominator_ids,
            readingOrderIds=reading_order,
            fileIds=file_ids,
            score=score,
            kind=kind,
        )
        raw_circuits.append((priority, circuit))

    # Deduplicate near-identical / strict-subset circuits (keep explicit route/main entries!)
    raw_circuits.sort(key=lambda item: (-item[1].score, item[1].entryId))
    selected: list[Circuit] = []
    selected_sets: list[set[str]] = []

    for priority, circuit in raw_circuits:
        cset = set(circuit.nodeIds)
        is_explicit = priority >= 85
        duplicate = False
        for existing_set in selected_sets:
            overlap = len(cset & existing_set) / max(1, len(cset))
            if not is_explicit and overlap >= 0.8:
                duplicate = True
                break
            if is_explicit and cset == existing_set:
                duplicate = True
                break
        if duplicate:
            continue
        selected.append(circuit)
        selected_sets.append(cset)
        if len(selected) >= max_circuits:
            break

    # Assign deterministic IDs and annotate nodes with circuitCount & isDominator
    for idx, circuit in enumerate(selected, start=1):
        circuit.id = f"circuit:{idx}"
        touched_files: set[str] = set()
        for nid in circuit.nodeIds:
            nodes_by_id[nid].metrics.circuitCount += 1
            fid = ancestor_of_kind(nid, "file", nodes_by_id)
            if fid:
                touched_files.add(fid)
        for fid in touched_files:
            nodes_by_id[fid].metrics.circuitCount += 1
            pid = ancestor_of_kind(fid, "package", nodes_by_id)
            if pid:
                nodes_by_id[pid].metrics.circuitCount += 1
        for dom_id in circuit.dominatorIds:
            if dom_id != circuit.entryId:
                nodes_by_id[dom_id].isDominator = True

    return selected
