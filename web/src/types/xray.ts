export type NodeKind = 'workspace' | 'package' | 'file' | 'type' | 'callable' | 'state';

export type NodeRole =
  | 'root'
  | 'entrypoint'
  | 'orchestrator'
  | 'hub'
  | 'transform'
  | 'sink'
  | 'data'
  | 'utility'
  | 'container';

export type EdgeKind =
  | 'CALLS'
  | 'IMPORTS'
  | 'INSTANTIATES'
  | 'INHERITS'
  | 'READS'
  | 'WRITES'
  | 'USES_TYPE'
  | 'DISPATCHES';

export interface Span {
  startLine: number;
  endLine: number;
  startCol?: number;
  endCol?: number;
}

export interface NodeMetrics {
  loc: number;
  complexity: number;
  fanIn: number;
  fanOut: number;
  pagerank: number;
  betweenness: number;
  depth: number;
  circuitCount: number;
}

export interface XRayNode {
  id: string;
  name: string;
  qualifiedName: string;
  kind: NodeKind;
  role: NodeRole;
  parentId: string | null;
  childrenIds: string[];
  filePath: string | null;
  span: Span | null;
  signature: string | null;
  docstring: string | null;
  decorators: string[];
  tags: string[];
  communityId: string | null;
  sccId: string | null;
  isDominator: boolean;
  metrics: NodeMetrics;
}

export interface XRayEdge {
  id: string;
  source: string;
  target: string;
  kind: EdgeKind;
  weight: number;
  line: number | null;
  label: string | null;
}

export interface XRayCircuit {
  id: string;
  name: string;
  entryId: string;
  sinkIds: string[];
  nodeIds: string[];
  edgeIds: string[];
  dominatorIds: string[];
  readingOrderIds: string[];
  fileIds: string[];
  score: number;
  kind: string;
}

export interface XRayCommunity {
  id: string;
  label: string;
  nodeIds: string[];
}

export interface XRaySCC {
  id: string;
  nodeIds: string[];
}

export interface XRayMeta {
  id: string;
  name: string;
  description: string;
  domain: string;
  language: string;
  extractor: string;
  stats: {
    files: number;
    nodes: number;
    edges: number;
    circuits: number;
    loc: number;
  };
}

export interface XRayDocument {
  version: string;
  meta: XRayMeta;
  rootId: string;
  nodes: XRayNode[];
  edges: XRayEdge[];
  circuits: XRayCircuit[];
  communities: XRayCommunity[];
  sccs: XRaySCC[];
  sources: Record<string, string>;
}

/** A lifted/aggregated edge rendered at the current semantic zoom scope. */
export interface ViewEdge {
  id: string;
  source: string;
  target: string;
  weight: number;
  dominantKind: EdgeKind;
  kinds: Partial<Record<EdgeKind, number>>;
  underlyingEdges: XRayEdge[];
  isCircuitEdge: boolean;
  isGhostEdge: boolean;
}

/** A ghost boundary port pinned on the left (external caller) or right (external callee) during drill-down. */
export interface GhostPortNode {
  id: string;
  nodeId: string;
  node: XRayNode;
  side: 'in' | 'out';
  weight: number;
  underlyingEdges: XRayEdge[];
}

export type ViewMode = 'schematic' | 'list';
export type ScopeLevel = 'files' | 'packages' | 'drill';

export type HologramId = 'breathing_saddle' | 'phase_space_cloud' | 'withdrawal_carriage';

export interface PrimarySource {
  title: string;
  url: string;
  kind: string;
}

export interface HologramDef {
  id: HologramId;
  title: string;
  subtitle: string;
  invariant: string;
  diamond: string;
  summary: string;
  conceptIds: string[];
}

export interface ConceptExtra {
  id: string;
  name: string;
  layer: string;
  status: string;
  hologramId: HologramId | null;
  hologramPreset: string | null;
  primarySources: PrimarySource[];
  mergedFrom: string[];
  filePath: string;
}

export interface KGExtras {
  holograms: HologramDef[];
  concepts: Record<string, ConceptExtra>;
}
