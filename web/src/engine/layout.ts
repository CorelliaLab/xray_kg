import ELK from 'elkjs/lib/elk.bundled.js';
import type { GhostPortNode, ViewEdge, XRayNode } from '../types/xray';

export interface PositionedNode {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
  isGhost: boolean;
  ghostSide?: 'in' | 'out';
}

export interface RoutedEdge {
  id: string;
  path: string;
  midX: number;
  midY: number;
}

export interface GraphLayoutResult {
  nodes: Map<string, PositionedNode>;
  edges: Map<string, RoutedEdge>;
  bounds: { minX: number; minY: number; maxX: number; maxY: number; width: number; height: number };
}

const elk = new ELK();

function extractLayerIndex(node: XRayNode): number | null {
  const tag = node.tags.find((t) => t.startsWith('layer:'));
  if (!tag) return null;
  const parsed = Number(tag.slice(6));
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Deterministic ELK Layered Schematic Layout (`elkjs`) with orthogonal routed traces.
 * Educational progression: Child / Prerequisite Foundations (L4) sit on the LEFT and
 * arrows flow left-to-right into Parent / Unlocked concepts up to the Horizon (L0) on the RIGHT.
 */
export async function computeSchematicLayout(
  visibleNodes: XRayNode[],
  edges: ViewEdge[],
  ghostIn: GhostPortNode[],
  ghostOut: GhostPortNode[],
): Promise<GraphLayoutResult> {
  const cardW = 196;
  const cardH = 58;
  const ghostW = 156;
  const ghostH = 40;

  const layerValues = visibleNodes
    .map((n) => extractLayerIndex(n))
    .filter((v): v is number => v !== null);
  const useLayerPartitioning =
    layerValues.length > 0 && layerValues.length === visibleNodes.length;
  const maxLayer = useLayerPartitioning ? Math.max(...layerValues) : 4;

  // In X-Ray IR v1, edge.source = parent (dependent) and edge.target = child (prerequisite).
  // For educational progression (left -> right), prerequisites (ghostOut) enter on the LEFT (FIRST)
  // and unlocked parents (ghostIn) exit on the RIGHT (LAST).
  const allChildren: {
    id: string;
    width: number;
    height: number;
    layoutOptions?: Record<string, string>;
  }[] = [
    ...ghostOut.map((g) => ({
      id: g.id,
      width: ghostW,
      height: ghostH,
      layoutOptions: useLayerPartitioning
        ? ({ 'elk.partitioning.partition': '0' } as Record<string, string>)
        : ({ 'elk.layered.layering.layerConstraint': 'FIRST' } as Record<string, string>),
    })),
    ...visibleNodes.map((n) => {
      const layer = extractLayerIndex(n);
      const partition =
        useLayerPartitioning && layer !== null
          ? String(maxLayer - layer + (ghostOut.length > 0 ? 1 : 0))
          : undefined;
      return {
        id: n.id,
        width: cardW,
        height: cardH,
        ...(partition !== undefined
          ? { layoutOptions: { 'elk.partitioning.partition': partition } as Record<string, string> }
          : {}),
      };
    }),
    ...ghostIn.map((g) => ({
      id: g.id,
      width: ghostW,
      height: ghostH,
      layoutOptions: useLayerPartitioning
        ? ({ 'elk.partitioning.partition': String(maxLayer + (ghostOut.length > 0 ? 2 : 1)) } as Record<string, string>)
        : ({ 'elk.layered.layering.layerConstraint': 'LAST' } as Record<string, string>),
    })),
  ];

  const validIds = new Set(allChildren.map((c) => c.id));
  // Route edges from child/prerequisite (e.target) -> parent/unlocked concept (e.source)
  const elkEdges = edges
    .filter((e) => validIds.has(e.source) && validIds.has(e.target) && e.source !== e.target)
    .map((e) => ({
      id: e.id,
      sources: [e.target],
      targets: [e.source],
    }));

  const graph = {
    id: 'xray-schematic-root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': 'RIGHT',
      'elk.edgeRouting': 'ORTHOGONAL',
      ...(useLayerPartitioning ? { 'elk.partitioning.activate': 'true' } : {}),
      'elk.layered.spacing.nodeNodeBetweenLayers': '76',
      'elk.spacing.nodeNode': '30',
      'elk.spacing.edgeNode': '22',
      'elk.spacing.edgeEdge': '14',
      'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
      'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
    },
    children: allChildren,
    edges: elkEdges,
  };

  const laidOut = await elk.layout(graph);

  const ghostInIds = new Set(ghostIn.map((g) => g.id));
  const ghostOutIds = new Set(ghostOut.map((g) => g.id));

  const outNodes = new Map<string, PositionedNode>();
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const child of laidOut.children ?? []) {
    const x0 = child.x ?? 0;
    const y0 = child.y ?? 0;
    const w = child.width ?? cardW;
    const h = child.height ?? cardH;
    const cx = x0 + w / 2;
    const cy = y0 + h / 2;
    const isIn = ghostInIds.has(child.id);
    const isOut = ghostOutIds.has(child.id);

    outNodes.set(child.id, {
      id: child.id,
      x: cx,
      y: cy,
      width: w,
      height: h,
      radius: Math.min(w, h) / 2,
      isGhost: isIn || isOut,
      ghostSide: isIn ? 'in' : isOut ? 'out' : undefined,
    });
    minX = Math.min(minX, x0 - 54);
    minY = Math.min(minY, y0 - 92);
    maxX = Math.max(maxX, x0 + w + 54);
    maxY = Math.max(maxY, y0 + h + 84);
  }

  const outEdges = new Map<string, RoutedEdge>();
  for (const edge of laidOut.edges ?? []) {
    const sections = edge.sections ?? [];
    if (sections.length === 0) continue;
    const sec = sections[0];
    const pts = [sec.startPoint, ...(sec.bendPoints ?? []), sec.endPoint];
    const d = buildRoundedOrthogonalPath(pts, 7);
    const midIdx = Math.floor(pts.length / 2);
    const prev = pts[Math.max(0, midIdx - 1)];
    const curr = pts[midIdx];
    outEdges.set(edge.id, {
      id: edge.id,
      path: d,
      midX: (prev.x + curr.x) / 2,
      midY: (prev.y + curr.y) / 2,
    });
  }

  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 400;
    maxY = 300;
  }

  return {
    nodes: outNodes,
    edges: outEdges,
    bounds: {
      minX,
      minY,
      maxX,
      maxY,
      width: Math.max(200, maxX - minX),
      height: Math.max(200, maxY - minY),
    },
  };
}

function buildRoundedOrthogonalPath(points: { x: number; y: number }[], radius: number): string {
  if (points.length < 2) return '';
  if (points.length === 2) {
    return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)} L ${points[1].x.toFixed(1)} ${points[1].y.toFixed(1)}`;
  }
  const cmds: string[] = [`M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`];
  for (let i = 1; i < points.length - 1; i++) {
    const p0 = points[i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const d1 = Math.hypot(p1.x - p0.x, p1.y - p0.y);
    const d2 = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const r = Math.min(radius, d1 / 2, d2 / 2);
    if (r < 1) {
      cmds.push(`L ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`);
      continue;
    }
    const ax = p1.x - ((p1.x - p0.x) / d1) * r;
    const ay = p1.y - ((p1.y - p0.y) / d1) * r;
    const bx = p1.x + ((p2.x - p1.x) / d2) * r;
    const by = p1.y + ((p2.y - p1.y) / d2) * r;
    cmds.push(`L ${ax.toFixed(1)} ${ay.toFixed(1)} Q ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}`);
  }
  const last = points[points.length - 1];
  cmds.push(`L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`);
  return cmds.join(' ');
}
