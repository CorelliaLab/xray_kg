import type {
  EdgeKind,
  GhostPortNode,
  ViewEdge,
  XRayCircuit,
  XRayDocument,
  XRayEdge,
  XRayNode,
} from '../types/xray';

export interface ScopeGraphProjection {
  scopeNode: XRayNode;
  breadcrumbs: XRayNode[];
  visibleNodes: XRayNode[];
  edges: ViewEdge[];
  ghostIn: GhostPortNode[];
  ghostOut: GhostPortNode[];
  /** Visible nodeId -> sequential circuit step number (1-indexed) */
  circuitStepMap: Map<string, number>;
  /** Visible nodeId -> whether it contains a dominator spine bone of the active circuit */
  circuitDominatorSet: Set<string>;
  /** Visible nodeId -> whether it contains a sink of the active circuit */
  circuitSinkSet: Set<string>;
  /** Whether we are currently viewing an isolated cross-file symbol circuit */
  isCircuitIsolated: boolean;
}

const EDGE_PRIORITY: Record<EdgeKind, number> = {
  CALLS: 0,
  DISPATCHES: 1,
  WRITES: 2,
  READS: 3,
  INSTANTIATES: 4,
  INHERITS: 5,
  IMPORTS: 6,
  USES_TYPE: 7,
};

export function buildNodeMap(doc: XRayDocument): Map<string, XRayNode> {
  const map = new Map<string, XRayNode>();
  for (const node of doc.nodes) {
    map.set(node.id, node);
  }
  return map;
}

export function getAncestors(nodeId: string, nodeMap: Map<string, XRayNode>): XRayNode[] {
  const chain: XRayNode[] = [];
  let curr: string | null = nodeId;
  while (curr) {
    const n = nodeMap.get(curr);
    if (!n) break;
    chain.push(n);
    curr = n.parentId;
  }
  return chain.reverse();
}

export function isDescendantOrSelf(
  candidateId: string,
  ancestorId: string,
  nodeMap: Map<string, XRayNode>,
): boolean {
  let curr: string | null = candidateId;
  while (curr) {
    if (curr === ancestorId) return true;
    const n = nodeMap.get(curr);
    curr = n ? n.parentId : null;
  }
  return false;
}

export function liftNodeToVisible(
  nodeId: string,
  visibleSet: Set<string>,
  nodeMap: Map<string, XRayNode>,
): string | null {
  let curr: string | null = nodeId;
  while (curr) {
    if (visibleSet.has(curr)) return curr;
    const n = nodeMap.get(curr);
    curr = n ? n.parentId : null;
  }
  return null;
}

export function getDepthColor(depth: number): string {
  if (depth < 0) return '#b9c1ca';
  if (depth === 0) return '#0e5862';
  if (depth === 1) return '#1f7680';
  if (depth === 2) return '#3d9298';
  if (depth === 3) return '#6fb0b2';
  return '#9ec8c7';
}

export function canDrillInto(node: XRayNode, nodeMap: Map<string, XRayNode>): boolean {
  if (node.kind === 'callable' || node.kind === 'state') return false;
  return node.childrenIds.some((cid) => nodeMap.has(cid));
}

function dominantEdgeKind(kinds: Partial<Record<EdgeKind, number>>): EdgeKind {
  let best: EdgeKind = 'CALLS';
  let bestScore = -1;
  for (const [k, count] of Object.entries(kinds) as [EdgeKind, number][]) {
    const rankBonus = 10 - (EDGE_PRIORITY[k] ?? 8);
    const score = count * 20 + rankBonus;
    if (score > bestScore) {
      bestScore = score;
      best = k;
    }
  }
  return best;
}

/**
 * Project the canonical X-Ray IR onto the currently active semantic zoom scope
 * (Package stratum, File stratum, Drilled Container, or Isolated Circuit Symbol View).
 * Performs 100% deterministic edge lifting and Ghost Boundary Port synthesis.
 */
export function projectScopeGraph(
  doc: XRayDocument,
  nodeMap: Map<string, XRayNode>,
  options: {
    scopeId: string;
    rootStratum: 'files' | 'packages';
    activeCircuit: XRayCircuit | null;
    isolateCircuit: boolean;
  },
): ScopeGraphProjection {
  const { scopeId, rootStratum, activeCircuit, isolateCircuit } = options;
  const rootNode = nodeMap.get(doc.rootId) ?? doc.nodes[0];
  const scopeNode = nodeMap.get(scopeId) ?? rootNode;

  // Mode A: Isolated Symbol-Level Circuit View
  if (activeCircuit && isolateCircuit) {
    const visibleNodes = activeCircuit.nodeIds
      .map((id) => nodeMap.get(id))
      .filter((n): n is XRayNode => Boolean(n));
    const visibleSet = new Set(visibleNodes.map((n) => n.id));
    const circuitEdgeIds = new Set(activeCircuit.edgeIds);

    const edgeBuckets = new Map<
      string,
      { source: string; target: string; kinds: Partial<Record<EdgeKind, number>>; raw: XRayEdge[]; isCirc: boolean }
    >();

    for (const e of doc.edges) {
      if (!visibleSet.has(e.source) || !visibleSet.has(e.target) || e.source === e.target) continue;
      if (e.kind === 'IMPORTS' || e.kind === 'USES_TYPE') continue;
      const key = `${e.source}__${e.target}`;
      const bucket = edgeBuckets.get(key) ?? {
        source: e.source,
        target: e.target,
        kinds: {},
        raw: [],
        isCirc: false,
      };
      bucket.kinds[e.kind] = (bucket.kinds[e.kind] ?? 0) + e.weight;
      bucket.raw.push(e);
      if (circuitEdgeIds.has(e.id)) bucket.isCirc = true;
      edgeBuckets.set(key, bucket);
    }

    const edges: ViewEdge[] = Array.from(edgeBuckets.entries()).map(([key, b]) => ({
      id: `ve:${key}`,
      source: b.source,
      target: b.target,
      weight: b.raw.reduce((acc, item) => acc + item.weight, 0),
      dominantKind: dominantEdgeKind(b.kinds),
      kinds: b.kinds,
      underlyingEdges: b.raw,
      isCircuitEdge: b.isCirc || true,
      isGhostEdge: false,
    }));

    const circuitStepMap = new Map<string, number>();
    const orderedIds =
      activeCircuit.kind === 'critical_path' && activeCircuit.readingOrderIds.length > 0
        ? activeCircuit.readingOrderIds
        : activeCircuit.nodeIds;
    orderedIds.forEach((id, i) => circuitStepMap.set(id, i + 1));

    return {
      scopeNode: rootNode,
      breadcrumbs: [rootNode],
      visibleNodes,
      edges,
      ghostIn: [],
      ghostOut: [],
      circuitStepMap,
      circuitDominatorSet: new Set(activeCircuit.dominatorIds),
      circuitSinkSet: new Set(activeCircuit.sinkIds),
      isCircuitIsolated: true,
    };
  }

  // Mode B: Hierarchical Stratum / Container Drill-Down View
  let visibleNodes: XRayNode[] = [];
  if (scopeNode.id === doc.rootId) {
    if (rootStratum === 'packages') {
      const topChildren = scopeNode.childrenIds
        .map((id) => nodeMap.get(id))
        .filter((n): n is XRayNode => Boolean(n));
      // If all files live directly under root with no packages, fall back to files
      visibleNodes = topChildren;
    } else {
      visibleNodes = doc.nodes.filter((n) => n.kind === 'file');
    }
  } else {
    visibleNodes = scopeNode.childrenIds
      .map((id) => nodeMap.get(id))
      .filter((n): n is XRayNode => Boolean(n));
  }

  const visibleSet = new Set(visibleNodes.map((n) => n.id));
  const circuitEdgeSet = new Set(activeCircuit ? activeCircuit.edgeIds : []);

  // Lift internal edges between visible nodes & collect external ghost ports
  const internalBuckets = new Map<
    string,
    { source: string; target: string; kinds: Partial<Record<EdgeKind, number>>; raw: XRayEdge[]; isCirc: boolean }
  >();

  const ghostInMap = new Map<string, { extNode: XRayNode; edges: XRayEdge[]; targets: Map<string, XRayEdge[]> }>();
  const ghostOutMap = new Map<string, { extNode: XRayNode; edges: XRayEdge[]; sources: Map<string, XRayEdge[]> }>();

  const isDrilled = scopeNode.id !== doc.rootId;

  function findExternalAnchor(extId: string): XRayNode | null {
    const ext = nodeMap.get(extId);
    if (!ext) return null;
    // When drilled inside a file/type, anchor external nodes at their callable/type or file level
    if (scopeNode.kind === 'package') {
      let curr: XRayNode | undefined = ext;
      while (curr && curr.kind !== 'file' && curr.kind !== 'package') {
        curr = curr.parentId ? nodeMap.get(curr.parentId) : undefined;
      }
      return curr ?? ext;
    }
    return ext;
  }

  for (const edge of doc.edges) {
    const liftedSrc = liftNodeToVisible(edge.source, visibleSet, nodeMap);
    const liftedDst = liftNodeToVisible(edge.target, visibleSet, nodeMap);

    if (liftedSrc && liftedDst) {
      if (liftedSrc === liftedDst) continue;
      // Ignore pure USES_TYPE when there are already direct behavioral edges at symbol level
      const key = `${liftedSrc}__${liftedDst}`;
      const bucket = internalBuckets.get(key) ?? {
        source: liftedSrc,
        target: liftedDst,
        kinds: {},
        raw: [],
        isCirc: false,
      };
      bucket.kinds[edge.kind] = (bucket.kinds[edge.kind] ?? 0) + edge.weight;
      bucket.raw.push(edge);
      if (circuitEdgeSet.has(edge.id)) bucket.isCirc = true;
      internalBuckets.set(key, bucket);
    } else if (isDrilled && !liftedSrc && liftedDst && edge.kind !== 'IMPORTS' && edge.kind !== 'USES_TYPE') {
      const anchor = findExternalAnchor(edge.source);
      if (!anchor || isDescendantOrSelf(anchor.id, scopeNode.id, nodeMap)) continue;
      const entry = ghostInMap.get(anchor.id) ?? {
        extNode: anchor,
        edges: [],
        targets: new Map<string, XRayEdge[]>(),
      };
      entry.edges.push(edge);
      const tList = entry.targets.get(liftedDst) ?? [];
      tList.push(edge);
      entry.targets.set(liftedDst, tList);
      ghostInMap.set(anchor.id, entry);
    } else if (isDrilled && liftedSrc && !liftedDst && edge.kind !== 'IMPORTS' && edge.kind !== 'USES_TYPE') {
      const anchor = findExternalAnchor(edge.target);
      if (!anchor || isDescendantOrSelf(anchor.id, scopeNode.id, nodeMap)) continue;
      const entry = ghostOutMap.get(anchor.id) ?? {
        extNode: anchor,
        edges: [],
        sources: new Map<string, XRayEdge[]>(),
      };
      entry.edges.push(edge);
      const sList = entry.sources.get(liftedSrc) ?? [];
      sList.push(edge);
      entry.sources.set(liftedSrc, sList);
      ghostOutMap.set(anchor.id, entry);
    }
  }

  const edges: ViewEdge[] = Array.from(internalBuckets.entries()).map(([key, b]) => ({
    id: `ve:${key}`,
    source: b.source,
    target: b.target,
    weight: b.raw.reduce((sum, item) => sum + item.weight, 0),
    dominantKind: dominantEdgeKind(b.kinds),
    kinds: b.kinds,
    underlyingEdges: b.raw,
    isCircuitEdge: b.isCirc,
    isGhostEdge: false,
  }));

  // Cap ghost ports to top 6 per side by weight so drilled views stay surgically legible
  const ghostIn: GhostPortNode[] = Array.from(ghostInMap.values())
    .sort((a, b) => b.edges.length - a.edges.length || a.extNode.name.localeCompare(b.extNode.name))
    .slice(0, 6)
    .map((entry) => {
      const ghostId = `ghost:in:${entry.extNode.id}`;
      for (const [targetId, rawEdges] of entry.targets.entries()) {
        const kinds: Partial<Record<EdgeKind, number>> = {};
        for (const r of rawEdges) kinds[r.kind] = (kinds[r.kind] ?? 0) + r.weight;
        edges.push({
          id: `ve:${ghostId}__${targetId}`,
          source: ghostId,
          target: targetId,
          weight: rawEdges.reduce((s, r) => s + r.weight, 0),
          dominantKind: dominantEdgeKind(kinds),
          kinds,
          underlyingEdges: rawEdges,
          isCircuitEdge: rawEdges.some((r) => circuitEdgeSet.has(r.id)),
          isGhostEdge: true,
        });
      }
      return {
        id: ghostId,
        nodeId: entry.extNode.id,
        node: entry.extNode,
        side: 'in' as const,
        weight: entry.edges.length,
        underlyingEdges: entry.edges,
      };
    });

  const ghostOut: GhostPortNode[] = Array.from(ghostOutMap.values())
    .sort((a, b) => b.edges.length - a.edges.length || a.extNode.name.localeCompare(b.extNode.name))
    .slice(0, 6)
    .map((entry) => {
      const ghostId = `ghost:out:${entry.extNode.id}`;
      for (const [sourceId, rawEdges] of entry.sources.entries()) {
        const kinds: Partial<Record<EdgeKind, number>> = {};
        for (const r of rawEdges) kinds[r.kind] = (kinds[r.kind] ?? 0) + r.weight;
        edges.push({
          id: `ve:${sourceId}__${ghostId}`,
          source: sourceId,
          target: ghostId,
          weight: rawEdges.reduce((s, r) => s + r.weight, 0),
          dominantKind: dominantEdgeKind(kinds),
          kinds,
          underlyingEdges: rawEdges,
          isCircuitEdge: rawEdges.some((r) => circuitEdgeSet.has(r.id)),
          isGhostEdge: true,
        });
      }
      return {
        id: ghostId,
        nodeId: entry.extNode.id,
        node: entry.extNode,
        side: 'out' as const,
        weight: entry.edges.length,
        underlyingEdges: entry.edges,
      };
    });

  // Project active circuit sequential step order onto visible ancestors!
  const circuitStepMap = new Map<string, number>();
  const circuitDominatorSet = new Set<string>();
  const circuitSinkSet = new Set<string>();

  if (activeCircuit) {
    let stepCounter = 1;
    const orderedIds =
      activeCircuit.kind === 'critical_path' && activeCircuit.readingOrderIds.length > 0
        ? activeCircuit.readingOrderIds
        : activeCircuit.nodeIds;
    for (const symId of orderedIds) {
      const vis = liftNodeToVisible(symId, visibleSet, nodeMap);
      if (vis && !circuitStepMap.has(vis)) {
        circuitStepMap.set(vis, stepCounter++);
      }
    }
    for (const domId of activeCircuit.dominatorIds) {
      const vis = liftNodeToVisible(domId, visibleSet, nodeMap);
      if (vis) circuitDominatorSet.add(vis);
    }
    for (const sinkId of activeCircuit.sinkIds) {
      const vis = liftNodeToVisible(sinkId, visibleSet, nodeMap);
      if (vis) circuitSinkSet.add(vis);
    }
    // Also mark lifted edges connecting sequential circuit visible nodes if they carry circuit edges
    const circuitVisPairs = new Set<string>();
    for (const e of doc.edges) {
      if (!circuitEdgeSet.has(e.id)) continue;
      const ls = liftNodeToVisible(e.source, visibleSet, nodeMap);
      const ld = liftNodeToVisible(e.target, visibleSet, nodeMap);
      if (ls && ld && ls !== ld) circuitVisPairs.add(`${ls}__${ld}`);
    }
    for (const ve of edges) {
      if (circuitVisPairs.has(`${ve.source}__${ve.target}`)) {
        ve.isCircuitEdge = true;
      }
    }
  }

  return {
    scopeNode,
    breadcrumbs: getAncestors(scopeNode.id, nodeMap),
    visibleNodes,
    edges,
    ghostIn,
    ghostOut,
    circuitStepMap,
    circuitDominatorSet,
    circuitSinkSet,
    isCircuitIsolated: false,
  };
}
