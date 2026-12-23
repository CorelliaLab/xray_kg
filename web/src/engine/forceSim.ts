/**
 * Connected Papers–inspired interactive spring-force simulation for Constellation mode.
 *
 * Holding and dragging any node circle pins it to the pointer while reheating elastic
 * spring forces so connected neighbors physically follow with rest length & stiffness
 * inversely proportional to edge weight (conceptual closeness).
 */

import type { ViewEdge } from '../types/xray';
import { routeConstellationEdges, type GraphLayoutResult, type PositionedNode } from './layout';

export interface SimBody {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  width: number;
  height: number;
  isGhost: boolean;
  ghostSide?: 'in' | 'out';
  pinned: boolean;
  px: number;
  py: number;
}

export class ConstellationForceSim {
  private bodies = new Map<string, SimBody>();
  private bodyList: SimBody[] = [];
  private activeBodies: SimBody[] = [];
  private internalEdges: ViewEdge[] = [];
  private allEdges: ViewEdge[] = [];
  private baseBounds: GraphLayoutResult['bounds'];
  private draggedId: string | null = null;
  public alpha = 0;

  constructor(initialLayout: GraphLayoutResult, edges: ViewEdge[]) {
    this.baseBounds = { ...initialLayout.bounds };
    this.allEdges = edges;

    for (const [id, pn] of initialLayout.nodes.entries()) {
      const body: SimBody = {
        id,
        x: pn.x,
        y: pn.y,
        vx: 0,
        vy: 0,
        radius: pn.radius,
        width: pn.width,
        height: pn.height,
        isGhost: pn.isGhost,
        ghostSide: pn.ghostSide,
        pinned: false,
        px: pn.x,
        py: pn.y,
      };
      this.bodies.set(id, body);
      this.bodyList.push(body);
      if (!pn.isGhost) this.activeBodies.push(body);
    }

    this.internalEdges = edges.filter((e) => {
      if (e.isGhostEdge) return false;
      const a = this.bodies.get(e.source);
      const b = this.bodies.get(e.target);
      return Boolean(a && b && !a.isGhost && !b.isGhost && a.id !== b.id);
    });
  }

  public startDrag(nodeId: string, gx: number, gy: number): void {
    const body = this.bodies.get(nodeId);
    if (!body || body.isGhost) return;
    this.draggedId = nodeId;
    body.pinned = true;
    body.px = gx;
    body.py = gy;
    body.x = gx;
    body.y = gy;
    body.vx = 0;
    body.vy = 0;
    this.alpha = Math.max(this.alpha, 0.6);
  }

  public moveDrag(nodeId: string, gx: number, gy: number): void {
    const body = this.bodies.get(nodeId);
    if (!body || !body.pinned) return;
    body.px = gx;
    body.py = gy;
    body.x = gx;
    body.y = gy;
    body.vx = 0;
    body.vy = 0;
    this.alpha = Math.max(this.alpha, 0.52);
  }

  public endDrag(nodeId: string): void {
    const body = this.bodies.get(nodeId);
    if (body) {
      body.pinned = false;
      body.vx = 0;
      body.vy = 0;
    }
    if (this.draggedId === nodeId) {
      this.draggedId = null;
    }
    // Gentle coast after release so neighborhood settles organically
    this.alpha = Math.max(this.alpha, 0.34);
  }

  /** Advance one animation frame. Returns true if simulation still has energy to keep ticking. */
  public tick(): boolean {
    if (this.draggedId === null && this.alpha < 0.005) {
      return false;
    }

    const alphaEff = Math.min(0.85, Math.max(0.08, this.alpha));
    const list = this.activeBodies;
    const n = list.length;

    // 1. Pairwise Coulomb repulsion + soft anti-overlap collision
    for (let i = 0; i < n; i++) {
      const a = list[i];
      for (let j = i + 1; j < n; j++) {
        const b = list[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let distSq = dx * dx + dy * dy;
        let dist = Math.sqrt(distSq);
        if (dist < 0.1) {
          dx = 1;
          dy = 0.4;
          dist = 1.08;
          distSq = 1.16;
        }
        const ux = dx / dist;
        const uy = dy / dist;

        // Smooth long-range repulsion (Connected Papers spacing)
        const repulse = (26000 / (distSq + 280)) * alphaEff * 0.14;
        let fx = ux * repulse;
        let fy = uy * repulse;

        // Soft collision cushion so circles and labels stay legible while sliding past each other
        const minSep = a.radius + b.radius + 96;
        if (dist < minSep) {
          const push = (minSep - dist) * 0.24 * alphaEff;
          fx += ux * push;
          fy += uy * push;
        }

        if (!a.pinned) {
          a.vx -= fx;
          a.vy -= fy;
        }
        if (!b.pinned) {
          b.vx += fx;
          b.vy += fy;
        }
      }
    }

    // 2. Elastic springs along edges: higher conceptual closeness (weight) -> shorter, stiffer spring!
    for (const e of this.internalEdges) {
      const a = this.bodies.get(e.source)!;
      const b = this.bodies.get(e.target)!;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const ux = dx / dist;
      const uy = dy / dist;

      const w = Math.max(1, e.weight);
      const closeness = Math.min(1.25, Math.log2(1 + w) / Math.log2(1 + 6));
      const idealDist = a.radius + b.radius + (255 - closeness * 118);
      const k = 0.016 + 0.048 * closeness * closeness;
      const force = (dist - idealDist) * k * alphaEff;

      const fx = ux * force;
      const fy = uy * force;

      // Boost tactile follow-through on neighbors directly attached to the dragged node
      const aBoost = b.pinned ? 1.55 : 1.0;
      const bBoost = a.pinned ? 1.55 : 1.0;

      if (!a.pinned) {
        a.vx += fx * aBoost;
        a.vy += fy * aBoost;
      }
      if (!b.pinned) {
        b.vx -= fx * bBoost;
        b.vy -= fy * bBoost;
      }
    }

    // 3. Gentle centering pull + damped velocity integration
    let maxSpeed = 0;
    for (let i = 0; i < n; i++) {
      const p = list[i];
      if (p.pinned) {
        p.x = p.px;
        p.y = p.py;
        p.vx = 0;
        p.vy = 0;
        continue;
      }

      p.vx -= p.x * 0.0022 * alphaEff;
      p.vy -= p.y * 0.0028 * alphaEff;

      p.vx *= 0.77;
      p.vy *= 0.77;

      const speed = Math.hypot(p.vx, p.vy);
      if (speed > 26) {
        const scale = 26 / speed;
        p.vx *= scale;
        p.vy *= scale;
      }

      p.x += p.vx;
      p.y += p.vy;
      if (speed > maxSpeed) maxSpeed = speed;
    }

    if (this.draggedId !== null) {
      this.alpha = Math.max(this.alpha * 0.992, 0.48);
      return true;
    }

    this.alpha *= 0.962;
    return this.alpha >= 0.005 || maxSpeed >= 0.09;
  }

  public snapshot(): GraphLayoutResult {
    const outNodes = new Map<string, PositionedNode>();
    for (const b of this.bodyList) {
      outNodes.set(b.id, {
        id: b.id,
        x: b.x,
        y: b.y,
        width: b.width,
        height: b.height,
        radius: b.radius,
        isGhost: b.isGhost,
        ghostSide: b.ghostSide,
      });
    }
    const outEdges = routeConstellationEdges(outNodes, this.allEdges);
    return {
      nodes: outNodes,
      edges: outEdges,
      bounds: this.baseBounds,
    };
  }
}
