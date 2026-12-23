"""100% deterministic graph theory & architectural metrics for X-Ray IR.

Algorithms implemented with zero external dependencies and byte-for-byte reproducibility:
- Power-iteration PageRank (structural gravity / load-bearing bones)
- Brandes' Betweenness Centrality (hinge joints connecting subsystems)
- Tarjan's Strongly Connected Components (feedback loops / cycles)
- Deterministic Label Propagation (emergent subsystem communities)
- Entrypoint-seeded BFS Architectural Depth
- Hierarchical metric roll-up across packages, files, types, and callables
"""

from __future__ import annotations

from collections import defaultdict, deque

from .ir import Community, Edge, Node, SCC

FLOW_EDGE_KINDS = {"CALLS", "DISPATCHES", "INSTANTIATES", "WRITES", "READS"}
STRUCTURAL_EDGE_KINDS = {"CALLS", "DISPATCHES", "INSTANTIATES", "WRITES", "READS", "IMPORTS", "INHERITS", "USES_TYPE"}


def ancestor_of_kind(node_id: str, target_kind: str, nodes_by_id: dict[str, Node]) -> str | None:
    """Walk up the containment tree to find the ancestor with kind == target_kind."""
    curr: str | None = node_id
    while curr is not None:
        node = nodes_by_id.get(curr)
        if node is None:
            return None
        if node.kind == target_kind:
            return curr
        curr = node.parentId
    return None


def compute_pagerank(
    node_ids: list[str],
    edges: list[tuple[str, str, int]],
    *,
    damping: float = 0.85,
    iterations: int = 50,
) -> dict[str, float]:
    """Deterministic power-iteration PageRank normalized to [0, 1]."""
    n = len(node_ids)
    if n == 0:
        return {}
    id_set = set(node_ids)
    out_weight: dict[str, float] = defaultdict(float)
    in_neighbors: dict[str, list[tuple[str, float]]] = defaultdict(list)

    for src, dst, w in edges:
        if src in id_set and dst in id_set and src != dst:
            weight = float(max(1, w))
            out_weight[src] += weight
            in_neighbors[dst].append((src, weight))

    rank = {nid: 1.0 / n for nid in node_ids}
    base = (1.0 - damping) / n

    for _ in range(iterations):
        dangling_sum = sum(rank[nid] for nid in node_ids if out_weight[nid] == 0.0)
        dangling_contrib = damping * dangling_sum / n
        new_rank: dict[str, float] = {}
        for nid in node_ids:
            incoming = sum(rank[src] * (w / out_weight[src]) for src, w in in_neighbors[nid])
            new_rank[nid] = base + dangling_contrib + damping * incoming
        rank = new_rank

    max_r = max(rank.values()) if rank else 1.0
    if max_r <= 0.0:
        return {nid: 0.0 for nid in node_ids}
    return {nid: round(val / max_r, 4) for nid, val in rank.items()}


def compute_betweenness(
    node_ids: list[str],
    edges: list[tuple[str, str, int]],
) -> dict[str, float]:
    """Exact Brandes' algorithm for unweighted directed betweenness centrality, normalized to [0, 1]."""
    if len(node_ids) < 3:
        return {nid: 0.0 for nid in node_ids}
    id_set = set(node_ids)
    adj: dict[str, list[str]] = {nid: [] for nid in node_ids}
    seen_pairs: set[tuple[str, str]] = set()
    for src, dst, _ in edges:
        if src in id_set and dst in id_set and src != dst and (src, dst) not in seen_pairs:
            seen_pairs.add((src, dst))
            adj[src].append(dst)
    for nid in node_ids:
        adj[nid].sort()

    cb: dict[str, float] = {nid: 0.0 for nid in node_ids}

    for s in sorted(node_ids):
        stack: list[str] = []
        pred: dict[str, list[str]] = {v: [] for v in node_ids}
        sigma: dict[str, float] = {v: 0.0 for v in node_ids}
        dist: dict[str, int] = {v: -1 for v in node_ids}
        sigma[s] = 1.0
        dist[s] = 0
        q: deque[str] = deque([s])

        while q:
            v = q.popleft()
            stack.append(v)
            for w in adj[v]:
                if dist[w] < 0:
                    q.append(w)
                    dist[w] = dist[v] + 1
                if dist[w] == dist[v] + 1:
                    sigma[w] += sigma[v]
                    pred[w].append(v)

        delta: dict[str, float] = {v: 0.0 for v in node_ids}
        while stack:
            w = stack.pop()
            for v in pred[w]:
                if sigma[w] > 0:
                    delta[v] += (sigma[v] / sigma[w]) * (1.0 + delta[w])
            if w != s:
                cb[w] += delta[w]

    max_cb = max(cb.values()) if cb else 0.0
    if max_cb <= 0.0:
        return {nid: 0.0 for nid in node_ids}
    return {nid: round(val / max_cb, 4) for nid, val in cb.items()}


def compute_tarjan_sccs(
    node_ids: list[str],
    edges: list[tuple[str, str, int]],
) -> list[list[str]]:
    """Tarjan's algorithm returning non-trivial Strongly Connected Components (cycles)."""
    id_set = set(node_ids)
    adj: dict[str, list[str]] = {nid: [] for nid in node_ids}
    self_loops: set[str] = set()
    for src, dst, _ in edges:
        if src in id_set and dst in id_set:
            if src == dst:
                self_loops.add(src)
            else:
                adj[src].append(dst)
    for nid in node_ids:
        adj[nid] = sorted(set(adj[nid]))

    index_counter = 0
    indices: dict[str, int] = {}
    lowlink: dict[str, int] = {}
    stack: list[str] = []
    on_stack: set[str] = set()
    components: list[list[str]] = []

    def strongconnect(v: str) -> None:
        nonlocal index_counter
        # Iterative Tarjan to avoid recursion limits on deep graphs
        call_stack: list[tuple[str, int]] = [(v, 0)]
        indices[v] = lowlink[v] = index_counter
        index_counter += 1
        stack.append(v)
        on_stack.add(v)

        while call_stack:
            curr, idx = call_stack[-1]
            neighbors = adj[curr]
            if idx < len(neighbors):
                call_stack[-1] = (curr, idx + 1)
                w = neighbors[idx]
                if w not in indices:
                    indices[w] = lowlink[w] = index_counter
                    index_counter += 1
                    stack.append(w)
                    on_stack.add(w)
                    call_stack.append((w, 0))
                elif w in on_stack:
                    lowlink[curr] = min(lowlink[curr], indices[w])
            else:
                call_stack.pop()
                if call_stack:
                    parent = call_stack[-1][0]
                    lowlink[parent] = min(lowlink[parent], lowlink[curr])
                if lowlink[curr] == indices[curr]:
                    comp: list[str] = []
                    while True:
                        w = stack.pop()
                        on_stack.remove(w)
                        comp.append(w)
                        if w == curr:
                            break
                    if len(comp) >= 2:
                        components.append(sorted(comp))

    for nid in sorted(node_ids):
        if nid not in indices:
            strongconnect(nid)

    components.sort(key=lambda c: (-len(c), c[0]))
    return components


def compute_communities(
    file_ids: list[str],
    lifted_file_edges: list[tuple[str, str, int]],
    nodes_by_id: dict[str, Node],
    *,
    max_iters: int = 20,
) -> list[Community]:
    """Deterministic undirected weighted label propagation over files to find emergent clusters."""
    if not file_ids:
        return []
    id_set = set(file_ids)
    neighbors: dict[str, dict[str, float]] = {fid: defaultdict(float) for fid in file_ids}

    for src, dst, w in lifted_file_edges:
        if src in id_set and dst in id_set and src != dst:
            neighbors[src][dst] += float(w)
            neighbors[dst][src] += float(w)

    # Small affinity bonus for files sharing the same parent package
    by_pkg: dict[str | None, list[str]] = defaultdict(list)
    for fid in file_ids:
        by_pkg[nodes_by_id[fid].parentId].append(fid)
    for peers in by_pkg.values():
        if len(peers) > 1:
            for a in peers:
                for b in peers:
                    if a != b:
                        neighbors[a][b] += 0.35

    labels = {fid: fid for fid in sorted(file_ids)}
    ordered = sorted(file_ids)

    for _ in range(max_iters):
        changed = False
        next_labels = dict(labels)
        for fid in ordered:
            if not neighbors[fid]:
                continue
            scores: dict[str, float] = defaultdict(float)
            for nb, weight in neighbors[fid].items():
                scores[labels[nb]] += weight
            best_label = min(scores.items(), key=lambda kv: (-kv[1], kv[0]))[0]
            if best_label != labels[fid]:
                next_labels[fid] = best_label
                changed = True
        labels = next_labels
        if not changed:
            break

    groups: dict[str, list[str]] = defaultdict(list)
    for fid, lbl in labels.items():
        groups[lbl].append(fid)

    sorted_groups = sorted(
        (sorted(members) for members in groups.values()),
        key=lambda g: (-len(g), g[0]),
    )

    communities: list[Community] = []
    for idx, members in enumerate(sorted_groups, start=1):
        # Deterministic human-readable cluster label from dominant package or hub file
        pkg_counts: dict[str, int] = defaultdict(int)
        for fid in members:
            pid = nodes_by_id[fid].parentId
            if pid and pid in nodes_by_id and nodes_by_id[pid].kind == "package":
                pkg_counts[nodes_by_id[pid].name] += 1
        if pkg_counts:
            top_pkg = min(pkg_counts.items(), key=lambda kv: (-kv[1], kv[0]))[0]
            label = f"Cluster {idx}: {top_pkg}"
        else:
            lead = nodes_by_id[members[0]].name.removesuffix(".py")
            label = f"Cluster {idx}: {lead}"
        communities.append(Community(id=f"comm:{idx}", label=label, nodeIds=members))
    return communities


def run_structural_analysis(
    nodes: list[Node],
    edges: list[Edge],
) -> tuple[list[Community], list[SCC]]:
    """Populate deterministic structural metrics, roles, communities, and SCCs in-place."""
    nodes_by_id = {n.id: n for n in nodes}

    # 1. Build symbol-level execution graph & file-level lifted graph
    symbol_ids = sorted(n.id for n in nodes if n.kind in {"callable", "type", "state"})
    file_ids = sorted(n.id for n in nodes if n.kind == "file")
    pkg_ids = sorted(n.id for n in nodes if n.kind == "package")

    symbol_flow_edges: list[tuple[str, str, int]] = []
    for e in edges:
        if e.kind in FLOW_EDGE_KINDS and e.source in nodes_by_id and e.target in nodes_by_id:
            if nodes_by_id[e.source].kind in {"callable", "type", "state"} and nodes_by_id[e.target].kind in {
                "callable",
                "type",
                "state",
            }:
                symbol_flow_edges.append((e.source, e.target, e.weight))

    # Lifted file-to-file edges (all edge kinds)
    file_edge_weights: dict[tuple[str, str], int] = defaultdict(int)
    for e in edges:
        sf = ancestor_of_kind(e.source, "file", nodes_by_id)
        tf = ancestor_of_kind(e.target, "file", nodes_by_id)
        if sf and tf and sf != tf:
            file_edge_weights[(sf, tf)] += e.weight
    lifted_file_edges = [(s, t, w) for (s, t), w in sorted(file_edge_weights.items())]

    # Lifted package-to-package edges
    pkg_edge_weights: dict[tuple[str, str], int] = defaultdict(int)
    for e in edges:
        sp = ancestor_of_kind(e.source, "package", nodes_by_id)
        tp = ancestor_of_kind(e.target, "package", nodes_by_id)
        if sp and tp and sp != tp:
            pkg_edge_weights[(sp, tp)] += e.weight
    lifted_pkg_edges = [(s, t, w) for (s, t), w in sorted(pkg_edge_weights.items())]

    # 2. Fan-in / Fan-out at each stratum
    sym_in: dict[str, set[str]] = defaultdict(set)
    sym_out: dict[str, set[str]] = defaultdict(set)
    for src, dst, _ in symbol_flow_edges:
        sym_out[src].add(dst)
        sym_in[dst].add(src)
    # Include structural edges (INHERITS / USES_TYPE) on types
    for e in edges:
        if e.kind in {"INHERITS", "USES_TYPE"} and e.source in nodes_by_id and e.target in nodes_by_id:
            sym_out[e.source].add(e.target)
            sym_in[e.target].add(e.source)

    for sid in symbol_ids:
        nodes_by_id[sid].metrics.fanIn = len(sym_in[sid])
        nodes_by_id[sid].metrics.fanOut = len(sym_out[sid])

    file_in: dict[str, set[str]] = defaultdict(set)
    file_out: dict[str, set[str]] = defaultdict(set)
    for src, dst, _ in lifted_file_edges:
        file_out[src].add(dst)
        file_in[dst].add(src)
    for fid in file_ids:
        nodes_by_id[fid].metrics.fanIn = len(file_in[fid])
        nodes_by_id[fid].metrics.fanOut = len(file_out[fid])

    pkg_in: dict[str, set[str]] = defaultdict(set)
    pkg_out: dict[str, set[str]] = defaultdict(set)
    for src, dst, _ in lifted_pkg_edges:
        pkg_out[src].add(dst)
        pkg_in[dst].add(src)
    for pid in pkg_ids:
        nodes_by_id[pid].metrics.fanIn = len(pkg_in[pid])
        nodes_by_id[pid].metrics.fanOut = len(pkg_out[pid])

    # Roll up LOC & Complexity into files, packages, and workspace
    for fid in file_ids:
        fnode = nodes_by_id[fid]
        child_complexities = [
            nodes_by_id[cid].metrics.complexity
            for cid in fnode.childrenIds
            if cid in nodes_by_id
        ]
        if child_complexities:
            fnode.metrics.complexity = sum(child_complexities)

    def rollup_container(nid: str) -> tuple[int, int]:
        node = nodes_by_id[nid]
        if node.kind == "file":
            return node.metrics.loc, node.metrics.complexity
        total_loc = 0
        total_cx = 0
        for cid in node.childrenIds:
            if cid in nodes_by_id and nodes_by_id[cid].kind in {"package", "file"}:
                cl, cc = rollup_container(cid)
                total_loc += cl
                total_cx += cc
        if node.kind in {"package", "workspace"}:
            node.metrics.loc = total_loc
            node.metrics.complexity = max(1, total_cx)
        return total_loc, total_cx

    roots = [n.id for n in nodes if n.parentId is None]
    for r in roots:
        rollup_container(r)

    # 3. PageRank & Betweenness Centrality at symbol, file, and package strata
    sym_pr = compute_pagerank(symbol_ids, symbol_flow_edges)
    sym_cb = compute_betweenness(symbol_ids, symbol_flow_edges)
    for sid in symbol_ids:
        nodes_by_id[sid].metrics.pagerank = sym_pr.get(sid, 0.0)
        nodes_by_id[sid].metrics.betweenness = sym_cb.get(sid, 0.0)

    file_pr = compute_pagerank(file_ids, lifted_file_edges)
    file_cb = compute_betweenness(file_ids, lifted_file_edges)
    for fid in file_ids:
        nodes_by_id[fid].metrics.pagerank = file_pr.get(fid, 0.0)
        nodes_by_id[fid].metrics.betweenness = file_cb.get(fid, 0.0)

    pkg_pr = compute_pagerank(pkg_ids, lifted_pkg_edges)
    pkg_cb = compute_betweenness(pkg_ids, lifted_pkg_edges)
    for pid in pkg_ids:
        nodes_by_id[pid].metrics.pagerank = pkg_pr.get(pid, 0.0)
        nodes_by_id[pid].metrics.betweenness = pkg_cb.get(pid, 0.0)

    # 4. Tarjan SCCs (feedback loops) on symbol execution graph
    raw_sccs = compute_tarjan_sccs(symbol_ids, symbol_flow_edges)
    sccs: list[SCC] = []
    for idx, comp in enumerate(raw_sccs, start=1):
        scc_id = f"scc:{idx}"
        sccs.append(SCC(id=scc_id, nodeIds=comp))
        for nid in comp:
            nodes_by_id[nid].sccId = scc_id

    # 5. Architectural Depth via BFS from entrypoints
    entry_seeds = [
        sid
        for sid in symbol_ids
        if nodes_by_id[sid].kind == "callable"
        and (
            any(t in nodes_by_id[sid].tags for t in ("main_entry", "route_handler", "named_entry"))
            or (nodes_by_id[sid].metrics.fanIn == 0 and nodes_by_id[sid].metrics.fanOut > 0 and not nodes_by_id[sid].name.startswith("_"))
        )
    ]
    if not entry_seeds:
        entry_seeds = [
            sid
            for sid in symbol_ids
            if nodes_by_id[sid].metrics.fanIn == 0 and nodes_by_id[sid].metrics.fanOut > 0
        ]

    flow_adj: dict[str, list[str]] = defaultdict(list)
    for src, dst, _ in symbol_flow_edges:
        flow_adj[src].append(dst)
    for k in flow_adj:
        flow_adj[k] = sorted(set(flow_adj[k]))

    depth_map: dict[str, int] = {}
    q: deque[str] = deque()
    for seed in sorted(set(entry_seeds)):
        depth_map[seed] = 0
        q.append(seed)
    while q:
        curr = q.popleft()
        for nxt in flow_adj.get(curr, []):
            if nxt not in depth_map:
                depth_map[nxt] = depth_map[curr] + 1
                q.append(nxt)

    for sid in symbol_ids:
        nodes_by_id[sid].metrics.depth = depth_map.get(sid, -1)

    # File depth = minimum non-negative depth of its children (or BFS on lifted file graph)
    file_adj: dict[str, list[str]] = defaultdict(list)
    for src, dst, _ in lifted_file_edges:
        file_adj[src].append(dst)
    file_depth: dict[str, int] = {}
    for fid in file_ids:
        child_depths: list[int] = []
        stack_c = list(nodes_by_id[fid].childrenIds)
        while stack_c:
            cid = stack_c.pop()
            cn = nodes_by_id.get(cid)
            if not cn:
                continue
            if cn.metrics.depth >= 0:
                child_depths.append(cn.metrics.depth)
            stack_c.extend(cn.childrenIds)
        if child_depths:
            file_depth[fid] = min(child_depths)
    # Fill any unseeded files via BFS from depth-0 files
    fq: deque[str] = deque(sorted(fid for fid, d in file_depth.items() if d == 0))
    while fq:
        curr = fq.popleft()
        for nxt in sorted(set(file_adj.get(curr, []))):
            if nxt not in file_depth:
                file_depth[nxt] = file_depth[curr] + 1
                fq.append(nxt)
    for fid in file_ids:
        nodes_by_id[fid].metrics.depth = file_depth.get(fid, -1)

    # Package depth = min depth of contained files
    for pid in pkg_ids:
        pnode = nodes_by_id[pid]
        depths = [
            nodes_by_id[cid].metrics.depth
            for cid in pnode.childrenIds
            if cid in nodes_by_id and nodes_by_id[cid].metrics.depth >= 0
        ]
        pnode.metrics.depth = min(depths) if depths else -1

    # 6. Community detection over files, propagated down to descendants
    communities = compute_communities(file_ids, lifted_file_edges, nodes_by_id)
    file_to_comm: dict[str, str] = {}
    for comm in communities:
        for fid in comm.nodeIds:
            file_to_comm[fid] = comm.id
    for node in nodes:
        if node.kind == "file":
            node.communityId = file_to_comm.get(node.id)
        elif node.kind in {"type", "callable", "state"}:
            fid = ancestor_of_kind(node.id, "file", nodes_by_id)
            if fid:
                node.communityId = file_to_comm.get(fid)

    # 7. Deterministic Role Classification
    for node in nodes:
        if node.kind == "workspace":
            node.role = "root"
        elif node.kind == "state":
            node.role = "data"
        elif node.kind == "type":
            if "dataclass" in node.tags or (node.metrics.fanIn >= 2 and node.metrics.fanOut == 0):
                node.role = "data"
            elif node.metrics.betweenness >= 0.35 or node.metrics.pagerank >= 0.65:
                node.role = "hub"
            else:
                node.role = "container"
        elif node.kind == "callable":
            is_explicit_entry = any(
                t in node.tags for t in ("main_entry", "route_handler", "named_entry")
            )
            is_sink_tagged = any(t in node.tags for t in ("io_sink", "state_mutation"))
            if is_explicit_entry or (node.metrics.fanIn == 0 and node.metrics.fanOut >= 2 and not node.name.startswith("_")):
                node.role = "entrypoint"
            elif node.metrics.betweenness >= 0.35:
                node.role = "hub"
            elif is_sink_tagged and node.metrics.fanOut <= 1:
                node.role = "sink"
            elif node.metrics.fanOut == 0 and node.metrics.fanIn > 0:
                node.role = "sink" if is_sink_tagged else "utility"
            elif node.metrics.fanOut >= 3 and node.metrics.depth <= 1:
                node.role = "orchestrator"
            elif node.metrics.pagerank >= 0.65 and node.metrics.fanIn >= 2:
                node.role = "hub"
            else:
                node.role = "transform"
        elif node.kind in {"file", "package"}:
            if node.metrics.depth == 0 and node.metrics.fanOut >= 1:
                node.role = "entrypoint"
            elif node.metrics.betweenness >= 0.45 or node.metrics.pagerank >= 0.7:
                node.role = "hub"
            elif node.metrics.fanOut == 0 and node.metrics.fanIn >= 1:
                node.role = "utility"
            else:
                node.role = "container"

    return communities, sccs
