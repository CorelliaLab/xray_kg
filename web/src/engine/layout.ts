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

/** Deterministic hash in [0, 1) so force layouts are 100% reproducible across sessions. */
function stableHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

export function nodeRadiusForConstellation(node: XRayNode): number {
  const gravity = Math.max(node.metrics.pagerank, Math.min(1, node.metrics.fanIn / 8));
  return Math.round(18 + gravity * 22);
}

/**
 * Mode 1: Connected Papers–inspired Deterministic Force / Stress Constellation Layout.
 * - Nodes start arranged along their architectural depth (left-to-right flow bias)
 *   and community band, then relax under deterministic spring + repulsion forces.
 * - Ghost Boundary Ports dock cleanly on the left (incoming) and right (outgoing) margins.
 */
export function computeConstellationLayout(
  visibleNodes: XRayNode[],
  edges: ViewEdge[],
  ghostIn: GhostPortNode[],
  ghostOut: GhostPortNode[],
): GraphLayoutResult {
  const pos = new Map<string, { x: number; y: number; vx: number; vy: number; r: number }>();

  // Group by depth for clean initial deterministic seeding (prevents tangled local minima)
  const sorted = [...visibleNodes].sort((a, b) => a.id.localeCompare(b.id));
  const maxDepth = Math.max(1, ...sorted.map((n) => (n.metrics.depth >= 0 ? n.metrics.depth : 2)));
  const spreadX = Math.max(760, sorted.length * 64);
  const spreadY = Math.max(540, sorted.length * 44);

  sorted.forEach((node, idx) => {
    const r = nodeRadiusForConstellation(node);
    const dNorm = node.metrics.depth >= 0 ? node.metrics.depth / maxDepth : 0.7;
    const angle = (idx / Math.max(1, sorted.length)) * Math.PI * 2 + stableHash(node.id) * 0.4;
    const x = (dNorm - 0.5) * spreadX * 0.8 + Math.cos(angle) * 165;
    const y = Math.sin(angle) * (spreadY * 0.48) + (stableHash(node.id + ':y') - 0.5) * 120;
    pos.set(node.id, { x, y, vx: 0, vy: 0, r });
  });

  const internalEdges = edges.filter((e) => !e.isGhostEdge && pos.has(e.source) && pos.has(e.target));
  const nodeIds = sorted.map((n) => n.id);
  const iterations = 210;

  for (let iter = 0; iter < iterations; iter++) {
    const alpha = 1 - iter / iterations;
    const cooling = 0.24 + 0.76 * alpha;

    // Pairwise repulsion + generous anti-overlap collision so labels stay crisp
    for (let i = 0; i < nodeIds.length; i++) {
      const a = pos.get(nodeIds[i])!;
      for (let j = i + 1; j < nodeIds.length; j++) {
        const b = pos.get(nodeIds[j])!;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let dist = Math.hypot(dx, dy);
        if (dist < 0.01) {
          dx = 1;
          dy = 0.5;
          dist = 1.12;
        }
        const minSep = a.r + b.r + 114;
        const repulse = 34000 / (dist * dist + 140);
        let fx = (dx / dist) * repulse;
        let fy = (dy / dist) * repulse;
        if (dist < minSep) {
          const push = (minSep - dist) * 0.46;
          fx += (dx / dist) * push;
          fy += (dy / dist) * push;
        }
        a.vx -= fx * cooling * 0.14;
        a.vy -= fy * cooling * 0.14;
        b.vx += fx * cooling * 0.14;
        b.vy += fy * cooling * 0.14;
      }
    }

    // Spring attraction along lifted edges (stronger conceptual closeness pulls closer!)
    for (const e of internalEdges) {
      const a = pos.get(e.source)!;
      const b = pos.get(e.target)!;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const ideal = Math.max(155, 295 - Math.min(8, e.weight) * 18);
      const strength = 0.014 * Math.min(2.2, 0.85 + Math.log2(1 + e.weight) * 0.42);
      const force = (dist - ideal) * strength * cooling;
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;
      a.vx += fx;
      a.vy += fy;
      b.vx -= fx;
      b.vy -= fy;

      // Gentle directional flow bias (Horizon on left -> BSEE leaves on right)
      const dirBias = 0.68 * cooling;
      a.vx -= dirBias;
      b.vx += dirBias;
    }

    // Gentle centering gravity
    for (const nid of nodeIds) {
      const p = pos.get(nid)!;
      p.vx -= p.x * 0.005 * cooling;
      p.vy -= p.y * 0.008 * cooling;
      p.x += Math.max(-26, Math.min(26, p.vx));
      p.y += Math.max(-26, Math.min(26, p.vy));
      p.vx *= 0.65;
      p.vy *= 0.65;
    }
  }

  // Re-center core graph around (0, 0)
  let cx = 0;
  let cy = 0;
  if (nodeIds.length > 0) {
    for (const nid of nodeIds) {
      cx += pos.get(nid)!.x;
      cy += pos.get(nid)!.y;
    }
    cx /= nodeIds.length;
    cy /= nodeIds.length;
  }

  const outNodes = new Map<string, PositionedNode>();
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const nid of nodeIds) {
    const p = pos.get(nid)!;
    const x = p.x - cx;
    const y = p.y - cy;
    outNodes.set(nid, {
      id: nid,
      x,
      y,
      width: p.r * 2,
      height: p.r * 2,
      radius: p.r,
      isGhost: false,
    });
    minX = Math.min(minX, x - p.r - 55);
    maxX = Math.max(maxX, x + p.r + 55);
    minY = Math.min(minY, y - p.r - 36);
    maxY = Math.max(maxY, y + p.r + 44);
  }

  if (!Number.isFinite(minX)) {
    minX = -200;
    maxX = 200;
    minY = -140;
    maxY = 140;
  }

  // Dock Ghost Boundary Ports cleanly on Left (incoming) and Right (outgoing)
  const ghostW = 146;
  const ghostH = 38;
  const ghostSpacing = 54;

  const leftX = minX - 150;
  ghostIn.forEach((g, idx) => {
    const y = (idx - (ghostIn.length - 1) / 2) * ghostSpacing;
    outNodes.set(g.id, {
      id: g.id,
      x: leftX,
      y,
      width: ghostW,
      height: ghostH,
      radius: 18,
      isGhost: true,
      ghostSide: 'in',
    });
    minX = Math.min(minX, leftX - ghostW / 2 - 24);
    minY = Math.min(minY, y - ghostH / 2 - 20);
    maxY = Math.max(maxY, y + ghostH / 2 + 20);
  });

  const rightX = maxX + 150;
  ghostOut.forEach((g, idx) => {
    const y = (idx - (ghostOut.length - 1) / 2) * ghostSpacing;
    outNodes.set(g.id, {
      id: g.id,
      x: rightX,
      y,
      width: ghostW,
      height: ghostH,
      radius: 18,
      isGhost: true,
      ghostSide: 'out',
    });
    maxX = Math.max(maxX, rightX + ghostW / 2 + 24);
    minY = Math.min(minY, y - ghostH / 2 - 20);
    maxY = Math.max(maxY, y + ghostH / 2 + 20);
  });

  // Compute smooth curved quadratic Bezier paths trimmed to node perimeters
  const outEdges = routeConstellationEdges(outNodes, edges);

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

/** Recompute smooth curved quadratic Bezier paths trimmed to Constellation circle rims. */
export function routeConstellationEdges(
  outNodes: Map<string, PositionedNode>,
  edges: ViewEdge[],
): Map<string, RoutedEdge> {
  const outEdges = new Map<string, RoutedEdge>();
  const bidirectional = new Set<string>();
  const pairSet = new Set(edges.map((e) => `${e.source}__${e.target}`));
  for (const e of edges) {
    if (pairSet.has(`${e.target}__${e.source}`)) {
      bidirectional.add(`${e.source}__${e.target}`);
    }
  }

  for (const e of edges) {
    const src = outNodes.get(e.source);
    const dst = outNodes.get(e.target);
    if (!src || !dst) continue;

    let sx = src.x;
    let sy = src.y;
    let tx = dst.x;
    let ty = dst.y;

    if (src.isGhost) {
      sx = src.ghostSide === 'in' ? src.x + src.width / 2 : src.x - src.width / 2;
    }
    if (dst.isGhost) {
      tx = dst.ghostSide === 'out' ? dst.x - dst.width / 2 : dst.x + dst.width / 2;
    }

    const dx = tx - sx;
    const dy = ty - sy;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / dist;
    const uy = dy / dist;

    if (!src.isGhost) {
      sx += ux * (src.radius + 2);
      sy += uy * (src.radius + 2);
    }
    if (!dst.isGhost) {
      tx -= ux * (dst.radius + 8);
      ty -= uy * (dst.radius + 8);
    }

    const curveOffset = bidirectional.has(`${e.source}__${e.target}`)
      ? 34
      : Math.min(26, dist * 0.11);
    const nx = -uy;
    const ny = ux;
    const ctrlX = (sx + tx) / 2 + nx * curveOffset;
    const ctrlY = (sy + ty) / 2 + ny * curveOffset;

    const midX = 0.25 * sx + 0.5 * ctrlX + 0.25 * tx;
    const midY = 0.25 * sy + 0.5 * ctrlY + 0.25 * ty;

    outEdges.set(e.id, {
      id: e.id,
      path: `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)}`,
      midX,
      midY,
    });
  }

  return outEdges;
}

/**
 * Mode 2: Real ELK Layered Schematic Layout (`elkjs`) with orthogonal routed traces!
 * Renders nodes as precision schematic modules flowing cleanly left-to-right.
 */
export async function computeSchematicLayout(
  visibleNodes: XRayNode[],
  edges: ViewEdge[],
  ghostIn: GhostPortNode[],
  ghostOut: GhostPortNode[],
): Promise<GraphLayoutResult> {
  const cardW = 192;
  const cardH = 58;
  const ghostW = 154;
  const ghostH = 40;

  const allChildren = [
    ...ghostIn.map((g) => ({
      id: g.id,
      width: ghostW,
      height: ghostH,
      layoutOptions: { 'elk.layered.layering.layerConstraint': 'FIRST' },
    })),
    ...visibleNodes.map((n) => ({
      id: n.id,
      width: cardW,
      height: cardH,
    })),
    ...ghostOut.map((g) => ({
      id: g.id,
      width: ghostW,
      height: ghostH,
      layoutOptions: { 'elk.layered.layering.layerConstraint': 'LAST' },
    })),
  ];

  const validIds = new Set(allChildren.map((c) => c.id));
  const elkEdges = edges
    .filter((e) => validIds.has(e.source) && validIds.has(e.target) && e.source !== e.target)
    .map((e) => ({
      id: e.id,
      sources: [e.source],
      targets: [e.target],
    }));

  const graph = {
    id: 'xray-schematic-root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': 'RIGHT',
      'elk.edgeRouting': 'ORTHOGONAL',
      'elk.layered.spacing.nodeNodeBetweenLayers': '74',
      'elk.spacing.nodeNode': '32',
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
    minX = Math.min(minX, x0 - 24);
    minY = Math.min(minY, y0 - 24);
    maxX = Math.max(maxX, x0 + w + 24);
    maxY = Math.max(maxY, y0 + h + 24);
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
