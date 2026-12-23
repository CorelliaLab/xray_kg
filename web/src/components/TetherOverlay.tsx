import React, { useEffect, useState } from 'react';
import type { XRayNode } from '../types/xray';

export interface TetherSpec {
  id: string;
  treeNodeId: string;
  canvasNodeId: string;
  badge: string;
  primary: boolean;
}

interface ComputedTether {
  id: string;
  badge: string;
  primary: boolean;
  isCollapsedAncestor: boolean;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  path: string;
}

interface TetherOverlayProps {
  enabled: boolean;
  accent?: 'signal' | 'critical';
  specs: TetherSpec[];
  nodeMap: Map<string, XRayNode>;
  explorerScrollRef: React.RefObject<HTMLDivElement>;
  canvasContainerRef: React.RefObject<HTMLDivElement>;
  revision: number;
}

/**
 * Altium OutJob–inspired Full-Viewport Vector Tether Overlay.
 * Draws crisp numbered leader lines (1, 2, 3...) physically crossing
 * the pane divider from Explorer tree rows straight onto target Graph nodes.
 * Uses Royal Violet for Layer 3 Critical Path and Surgical Emerald for sub-circuits.
 */
export const TetherOverlay: React.FC<TetherOverlayProps> = ({
  enabled,
  accent = 'signal',
  specs,
  nodeMap,
  explorerScrollRef,
  canvasContainerRef,
  revision,
}) => {
  const [lines, setLines] = useState<ComputedTether[]>([]);

  useEffect(() => {
    if (!enabled || specs.length === 0) {
      setLines([]);
      return;
    }

    let rafId = 0;
    const measure = () => {
      const explorerEl = explorerScrollRef.current;
      const canvasEl = canvasContainerRef.current;
      if (!explorerEl || !canvasEl) {
        setLines([]);
        return;
      }

      const expRect = explorerEl.getBoundingClientRect();
      const canRect = canvasEl.getBoundingClientRect();
      const explorerOnRight = expRect.left >= canRect.left + canRect.width * 0.5;
      const computed: ComputedTether[] = [];

      const raw: {
        spec: TetherSpec;
        startX: number;
        startY: number;
        endX: number;
        endY: number;
        isCollapsedAncestor: boolean;
      }[] = [];

      for (const spec of specs) {
        let treeEl = document.querySelector<HTMLElement>(
          `[data-xray-tree-id="${CSS.escape(spec.treeNodeId)}"]`,
        );
        let isCollapsedAncestor = false;

        if (!treeEl) {
          let curr: string | null = nodeMap.get(spec.treeNodeId)?.parentId ?? null;
          while (curr && !treeEl) {
            treeEl = document.querySelector<HTMLElement>(
              `[data-xray-tree-id="${CSS.escape(curr)}"]`,
            );
            curr = nodeMap.get(curr)?.parentId ?? null;
          }
          isCollapsedAncestor = Boolean(treeEl);
        }

        const canvasNodeEl = document.querySelector<SVGGElement>(
          `[data-xray-canvas-id="${CSS.escape(spec.canvasNodeId)}"]`,
        );

        if (!treeEl || !canvasNodeEl) continue;

        const tRect = treeEl.getBoundingClientRect();
        const cRect = canvasNodeEl.getBoundingClientRect();

        const startY = tRect.top + tRect.height / 2;
        if (startY < expRect.top + 4 || startY > expRect.bottom - 4) continue;

        const cCenterX = cRect.left + cRect.width / 2;
        const cCenterY = cRect.top + cRect.height / 2;
        if (
          cCenterX < canRect.left + 8 ||
          cCenterX > canRect.right - 8 ||
          cCenterY < canRect.top + 8 ||
          cCenterY > canRect.bottom - 8
        ) {
          continue;
        }

        const startX = explorerOnRight ? expRect.left : expRect.right - 14;
        const endX = explorerOnRight
          ? Math.min(canRect.right - 6, cRect.right + 4)
          : Math.max(canRect.left + 6, cRect.left - 4);
        const endY = cCenterY;

        raw.push({ spec, startX, startY, endX, endY, isCollapsedAncestor });
      }

      raw.sort((a, b) => a.startY - b.startY);

      raw.forEach((item, idx) => {
        const launchY = Math.min(item.startY, canRect.bottom - 14 - (idx % 5) * 4);
        const dy = item.endY - launchY;
        let path: string;

        if (explorerOnRight) {
          const gutterX = expRect.left - 18 - (idx % 5) * 9;
          const span = Math.max(0, gutterX - item.endX);
          const elbowX = Math.max(item.endX + 18, Math.min(gutterX - 10, gutterX - span * 0.26));
          const diagRun = Math.min(Math.abs(dy) * 0.45, Math.max(18, (elbowX - item.endX) * 0.45));
          const midX2 = Math.max(item.endX + 12, elbowX - diagRun);

          path = launchY < item.startY
            ? `M ${item.startX.toFixed(1)} ${item.startY.toFixed(1)} H ${(expRect.left - 4).toFixed(1)} V ${launchY.toFixed(1)} H ${elbowX.toFixed(1)} L ${midX2.toFixed(1)} ${item.endY.toFixed(1)} H ${item.endX.toFixed(1)}`
            : Math.abs(dy) < 6
              ? `M ${item.startX.toFixed(1)} ${item.startY.toFixed(1)} L ${item.endX.toFixed(1)} ${item.endY.toFixed(1)}`
              : `M ${item.startX.toFixed(1)} ${item.startY.toFixed(1)} L ${elbowX.toFixed(1)} ${item.startY.toFixed(1)} L ${midX2.toFixed(1)} ${item.endY.toFixed(1)} L ${item.endX.toFixed(1)} ${item.endY.toFixed(1)}`;
        } else {
          const gutterX = expRect.right + 16 + (idx % 5) * 9;
          const elbowX = Math.min(item.endX - 18, Math.max(gutterX + 12, gutterX + (item.endX - gutterX) * 0.28));
          const diagRun = Math.min(Math.abs(dy) * 0.45, Math.max(18, (item.endX - elbowX) * 0.45));
          const midX2 = Math.min(item.endX - 12, elbowX + diagRun);

          path = launchY < item.startY
            ? `M ${item.startX} ${item.startY} H ${expRect.right - 1} V ${launchY} H ${elbowX} L ${midX2} ${item.endY} H ${item.endX}`
            : Math.abs(dy) < 6
              ? `M ${item.startX.toFixed(1)} ${item.startY.toFixed(1)} L ${item.endX.toFixed(1)} ${item.endY.toFixed(1)}`
              : `M ${item.startX.toFixed(1)} ${item.startY.toFixed(1)} L ${elbowX.toFixed(1)} ${item.startY.toFixed(1)} L ${midX2.toFixed(1)} ${item.endY.toFixed(1)} L ${item.endX.toFixed(1)} ${item.endY.toFixed(1)}`;
        }

        computed.push({
          id: item.spec.id,
          badge: item.spec.badge,
          primary: item.spec.primary,
          isCollapsedAncestor: item.isCollapsedAncestor,
          startX: item.startX,
          startY: item.startY,
          endX: item.endX,
          endY: item.endY,
          path,
        });
      });

      setLines(computed);
    };

    rafId = window.requestAnimationFrame(measure);
    window.addEventListener('resize', measure);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', measure);
    };
  }, [enabled, specs, nodeMap, explorerScrollRef, canvasContainerRef, revision]);

  if (!enabled || lines.length === 0) return null;

  const isCritical = accent === 'critical';
  const primaryColor = isCritical ? '#5b3df5' : '#1a9b4b';
  const primaryMarker = isCritical ? 'url(#tether-arrow-critical)' : 'url(#tether-arrow-primary)';

  return (
    <svg className="tether-overlay" aria-hidden="true">
      <defs>
        <marker
          id="tether-arrow-primary"
          viewBox="0 0 10 10"
          refX="8.5"
          refY="5"
          markerWidth="6.5"
          markerHeight="6.5"
          orient="auto"
        >
          <path d="M 1 1.5 L 8.8 5 L 1 8.5 z" fill="#1a9b4b" />
        </marker>
        <marker
          id="tether-arrow-critical"
          viewBox="0 0 10 10"
          refX="8.5"
          refY="5"
          markerWidth="6.5"
          markerHeight="6.5"
          orient="auto"
        >
          <path d="M 1 1.5 L 8.8 5 L 1 8.5 z" fill="#5b3df5" />
        </marker>
        <marker
          id="tether-arrow-secondary"
          viewBox="0 0 10 10"
          refX="8.5"
          refY="5"
          markerWidth="5.5"
          markerHeight="5.5"
          orient="auto"
        >
          <path d="M 1 1.5 L 8.8 5 L 1 8.5 z" fill="#2c7a7b" />
        </marker>
      </defs>

      {lines.map((line) => (
        <g key={line.id}>
          <path
            d={line.path}
            fill="none"
            stroke="rgba(255, 255, 255, 0.85)"
            strokeWidth={line.primary ? 4.4 : 3.4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={line.path}
            fill="none"
            stroke={line.primary ? primaryColor : '#2c7a7b'}
            strokeWidth={line.primary ? 1.85 : 1.35}
            strokeOpacity={line.primary ? 0.94 : 0.72}
            strokeDasharray={line.isCollapsedAncestor ? '4 3' : undefined}
            strokeLinecap="round"
            strokeLinejoin="round"
            markerEnd={line.primary ? primaryMarker : 'url(#tether-arrow-secondary)'}
          />
          <g transform={`translate(${line.startX.toFixed(1)}, ${line.startY.toFixed(1)})`}>
            <circle
              r={8.5}
              fill={line.primary ? primaryColor : '#2c7a7b'}
              stroke="#ffffff"
              strokeWidth={1.6}
            />
            <text
              textAnchor="middle"
              dy="3.3"
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 9.5,
                fontWeight: 700,
                fill: '#ffffff',
              }}
            >
              {line.badge}
            </text>
          </g>
        </g>
      ))}
    </svg>
  );
};
