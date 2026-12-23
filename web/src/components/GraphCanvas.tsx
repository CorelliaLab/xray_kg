import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Crosshair, Focus, Layers, Minus, Plus, ZoomIn } from 'lucide-react';
import type { ScopeGraphProjection } from '../engine/graphView';
import { canDrillInto, getDepthColor } from '../engine/graphView';
import type { GraphLayoutResult } from '../engine/layout';
import type { GhostPortNode, ViewEdge, XRayCircuit, XRayNode } from '../types/xray';

interface GraphCanvasProps {
  projection: ScopeGraphProjection;
  layout: GraphLayoutResult | null;
  nodeMap: Map<string, XRayNode>;
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  hoveredNodeId: string | null;
  contextNodeId?: string | null;
  activeCircuit: XRayCircuit | null;
  isolateCircuit: boolean;
  rootStratum: 'files' | 'packages';
  highlightDominators: boolean;
  isRootScope: boolean;
  onSelectNode: (id: string) => void;
  onSelectEdge: (edge: ViewEdge) => void;
  onDrillNode: (id: string) => void;
  onJumpToGhost: (ghost: GhostPortNode) => void;
  onHoverNode: (id: string | null) => void;
  onContextMenuNode?: (node: XRayNode, clientX: number, clientY: number) => void;
  onChangeRootStratum: (stratum: 'files' | 'packages') => void;
  onToggleIsolateCircuit: () => void;
  onViewportChange: () => void;
  canvasContainerRef: React.RefObject<HTMLDivElement>;
}

function formatNodeSublabel(node: XRayNode): string {
  if (node.tags.includes('horizon')) return 'L0 · horizon';
  if (node.tags.includes('familiar-leaf')) return 'L4 · familiar leaf';
  if (node.tags.includes('rusty-review')) return 'L3 · rusty review';
  if (node.tags.includes('merged-hub')) return 'merged hub';
  if (node.tags.includes('unfamiliar')) {
    const layerTag = node.tags.find((t) => t.startsWith('layer:'));
    return layerTag ? `L${layerTag.slice(6)} · concept` : 'concept';
  }
  return node.role === 'container' ? `${node.kind} · ${node.metrics.loc}L` : node.role;
}

function computeZoneBox(
  nodes: XRayNode[],
  layout: GraphLayoutResult,
  padX = 28,
  padTop = 44,
  padBottom = 26,
) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let count = 0;

  for (const n of nodes) {
    const pos = layout.nodes.get(n.id);
    if (!pos) continue;
    minX = Math.min(minX, pos.x - pos.width / 2);
    minY = Math.min(minY, pos.y - pos.height / 2);
    maxX = Math.max(maxX, pos.x + pos.width / 2);
    maxY = Math.max(maxY, pos.y + pos.height / 2);
    count++;
  }

  if (count === 0 || !Number.isFinite(minX)) return null;
  return {
    x: minX - padX,
    y: minY - padTop,
    width: maxX - minX + padX * 2,
    height: maxY - minY + padTop + padBottom,
    count,
  };
}

export const GraphCanvas: React.FC<GraphCanvasProps> = ({
  projection,
  layout,
  nodeMap,
  selectedNodeId,
  selectedEdgeId,
  hoveredNodeId,
  contextNodeId = null,
  activeCircuit,
  isolateCircuit,
  rootStratum,
  highlightDominators,
  isRootScope,
  onSelectNode,
  onSelectEdge,
  onDrillNode,
  onJumpToGhost,
  onHoverNode,
  onContextMenuNode,
  onChangeRootStratum,
  onToggleIsolateCircuit,
  onViewportChange,
  canvasContainerRef,
}) => {
  const [transform, setTransform] = useState({ x: 0, y: 0, k: 1 });
  const transformRef = useRef(transform);
  transformRef.current = transform;

  const [isPanning, setIsPanning] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const panStart = useRef<{ pointerId: number; x: number; y: number; tx: number; ty: number; active: boolean } | null>(null);
  const fittedKeyRef = useRef<string>('');

  const fitToView = useCallback(() => {
    const container = canvasContainerRef.current;
    if (!container || !layout) return;
    const rect = container.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return;

    const padX = 56;
    const padY = 64;
    const availW = Math.max(120, rect.width - padX * 2);
    const availH = Math.max(120, rect.height - padY * 2);
    const scale = Math.min(
      1.35,
      Math.max(0.24, Math.min(availW / layout.bounds.width, availH / layout.bounds.height)),
    );

    const graphMidX = (layout.bounds.minX + layout.bounds.maxX) / 2;
    const graphMidY = (layout.bounds.minY + layout.bounds.maxY) / 2;
    const tx = rect.width / 2 - graphMidX * scale;
    const ty = rect.height / 2 - graphMidY * scale;
    setTransform({ x: tx, y: ty, k: scale });
  }, [canvasContainerRef, layout]);

  const layoutKey = layout
    ? `${projection.scopeNode.id}:schematic:${projection.isCircuitIsolated}:${projection.visibleNodes.length}:${layout.bounds.width.toFixed(0)}`
    : '';

  useEffect(() => {
    if (layout && layoutKey !== fittedKeyRef.current) {
      fittedKeyRef.current = layoutKey;
      fitToView();
    }
  }, [fitToView, layout, layoutKey]);

  useEffect(() => {
    onViewportChange();
  }, [transform, layout, onViewportChange]);

  const handleWheel: React.WheelEventHandler<SVGSVGElement> = (e) => {
    e.preventDefault();
    const container = canvasContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    setTransform((prev) => {
      const nextK = Math.min(2.6, Math.max(0.2, prev.k * factor));
      const ratio = nextK / prev.k;
      return {
        k: nextK,
        x: mx - (mx - prev.x) * ratio,
        y: my - (my - prev.y) * ratio,
      };
    });
  };

  const handleSvgPointerDown: React.PointerEventHandler<SVGSVGElement> = (e) => {
    if (e.pointerType !== 'touch' && e.button !== 0) return;
    panStart.current = {
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      tx: transformRef.current.x,
      ty: transformRef.current.y,
      active: false,
    };
  };

  const handleSvgPointerMove: React.PointerEventHandler<SVGSVGElement> = (e) => {
    const pan = panStart.current;
    if (!pan || pan.pointerId !== e.pointerId) return;
    const dx = e.clientX - pan.x;
    const dy = e.clientY - pan.y;
    if (!pan.active && Math.hypot(dx, dy) >= 3.5) {
      pan.active = true;
      setIsPanning(true);
      try {
        svgRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }
    if (pan.active) {
      setTransform((prev) => ({ ...prev, x: pan.tx + dx, y: pan.ty + dy }));
    }
  };

  const handleSvgPointerUp: React.PointerEventHandler<SVGSVGElement> = (e) => {
    if (panStart.current && panStart.current.pointerId === e.pointerId) {
      try {
        if (svgRef.current?.hasPointerCapture(e.pointerId)) {
          svgRef.current.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
      panStart.current = null;
      setIsPanning(false);
    }
  };

  const zoomBy = (factor: number) => {
    const container = canvasContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    setTransform((prev) => {
      const nextK = Math.min(2.6, Math.max(0.18, prev.k * factor));
      const ratio = nextK / prev.k;
      return { k: nextK, x: cx - (cx - prev.x) * ratio, y: cy - (cy - prev.y) * ratio };
    });
  };

  const focusId = hoveredNodeId;
  const focusNeighbors = new Set<string>();
  if (focusId) {
    focusNeighbors.add(focusId);
    for (const e of projection.edges) {
      if (e.source === focusId) focusNeighbors.add(e.target);
      if (e.target === focusId) focusNeighbors.add(e.source);
    }
  }

  const hasCircuit = Boolean(activeCircuit);
  const isCriticalActive = activeCircuit?.kind === 'critical_path';
  const activeAccentHex = isCriticalActive ? '#5b3df5' : '#1a9b4b';
  const activeAccentDeep = isCriticalActive ? '#4328c9' : '#127135';
  const activeAccentSoft = isCriticalActive ? 'var(--critical-soft)' : 'var(--signal-soft)';

  return (
    <div ref={canvasContainerRef} className="canvas-pane">
      {/* Top-Left Stratum / Scope Controls */}
      <div className="canvas-hud-top-left">
        <div className="stratum-pill">
          <Layers size={13} />
          {projection.isCircuitIsolated && activeCircuit ? (
            <>
              <span>
                {isCriticalActive ? 'Critical Path View:' : 'Circuit View:'}{' '}
                <strong>{activeCircuit.name}</strong> ({projection.visibleNodes.length} concepts)
              </span>
              <button
                id="exit-circuit-isolate-btn"
                type="button"
                className="seg-btn active"
                style={{ height: 22, padding: '0 8px', fontSize: 11 }}
                onClick={onToggleIsolateCircuit}
              >
                Back to Full Map
              </button>
            </>
          ) : (
            <>
              <span>
                Showing <strong>{projection.visibleNodes.length}</strong>{' '}
                {isRootScope
                  ? rootStratum === 'packages'
                    ? 'layers'
                    : 'concepts'
                  : `sections of ${projection.scopeNode.name}`}
              </span>
              {isRootScope && (
                <div className="segmented" style={{ padding: 1 }}>
                  <button
                    id="stratum-packages-btn"
                    type="button"
                    className={`seg-btn ${rootStratum === 'packages' ? 'active' : ''}`}
                    style={{ height: 21, padding: '0 7px', fontSize: 11 }}
                    onClick={() => onChangeRootStratum('packages')}
                  >
                    Layers
                  </button>
                  <button
                    id="stratum-files-btn"
                    type="button"
                    className={`seg-btn ${rootStratum === 'files' ? 'active' : ''}`}
                    style={{ height: 21, padding: '0 7px', fontSize: 11 }}
                    onClick={() => onChangeRootStratum('files')}
                  >
                    Concepts
                  </button>
                </div>
              )}
              {activeCircuit && (
                <button
                  id="isolate-circuit-btn"
                  type="button"
                  className="seg-btn"
                  style={{
                    height: 22,
                    padding: '0 8px',
                    fontSize: 11,
                    background: activeAccentSoft,
                    color: activeAccentDeep,
                    fontWeight: 600,
                  }}
                  onClick={onToggleIsolateCircuit}
                  title="Isolate just the concepts in this active path"
                >
                  <Focus size={12} />
                  Isolate {activeCircuit.nodeIds.length} Concepts
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Main Interactive Schematic SVG Canvas */}
      <svg
        ref={svgRef}
        className={`graph-svg ${isPanning ? 'panning' : ''}`}
        style={{ touchAction: 'none' }}
        onPointerDown={handleSvgPointerDown}
        onPointerMove={handleSvgPointerMove}
        onPointerUp={handleSvgPointerUp}
        onPointerCancel={handleSvgPointerUp}
        onWheel={handleWheel}
      >
        <defs>
          <marker
            id="arrow-default"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto-start-reverse"
          >
            <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#9da7ae" />
          </marker>
          <marker
            id="arrow-signal"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#1a9b4b" />
          </marker>
          <marker
            id="arrow-critical"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6.2"
            markerHeight="6.2"
            orient="auto-start-reverse"
          >
            <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#5b3df5" />
          </marker>
          <marker
            id="arrow-active"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#0e5862" />
          </marker>
        </defs>

        <g transform={`translate(${transform.x.toFixed(1)}, ${transform.y.toFixed(1)}) scale(${transform.k.toFixed(4)})`}>
          {/* Architectural Background Watermark Zones: Foundations (Left) -> Project Scope (Right) */}
          {layout && (() => {
            const foundationNodes = projection.visibleNodes.filter(
              (n) => n.tags.includes('layer:4') || n.tags.includes('familiar-leaf'),
            );
            const projectNodes = projection.visibleNodes.filter(
              (n) => n.tags.includes('layer:0') || n.tags.includes('layer:1') || n.tags.includes('horizon'),
            );
            const foundBox = foundationNodes.length > 0
              ? computeZoneBox(foundationNodes, layout, 34, 68, 34)
              : null;
            const projBox = projectNodes.length > 0
              ? computeZoneBox(projectNodes, layout, 42, 78, 56)
              : null;

            return (
              <g className="watermark-zones" aria-hidden="true" style={{ pointerEvents: 'none' }}>
                {foundBox && (
                  <g>
                    <rect
                      x={foundBox.x}
                      y={foundBox.y}
                      width={foundBox.width}
                      height={foundBox.height}
                      rx={26}
                      ry={26}
                      fill="rgba(107, 122, 133, 0.042)"
                      stroke="rgba(107, 122, 133, 0.3)"
                      strokeWidth={2.4}
                      strokeDasharray="10 8"
                    />
                    <text
                      x={foundBox.x + 18}
                      y={foundBox.y + 38}
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 18,
                        fontWeight: 700,
                        letterSpacing: '0.06em',
                        fill: 'rgba(84, 98, 110, 0.78)',
                      }}
                    >
                      START · FOUNDATIONS
                    </text>
                  </g>
                )}

                {projBox && (
                  <g>
                    <rect
                      x={projBox.x}
                      y={projBox.y}
                      width={projBox.width}
                      height={projBox.height}
                      rx={30}
                      ry={30}
                      fill="rgba(14, 88, 98, 0.055)"
                      stroke="rgba(14, 88, 98, 0.34)"
                      strokeWidth={3}
                      strokeDasharray="14 10"
                    />
                    {/* Crisp architectural top badge inside the project boundary */}
                    <rect
                      x={projBox.x + 20}
                      y={projBox.y + 14}
                      width={Math.min(projBox.width - 40, 520)}
                      height={42}
                      rx={10}
                      fill="rgba(14, 88, 98, 0.1)"
                      stroke="rgba(14, 88, 98, 0.24)"
                      strokeWidth={1.6}
                    />
                    <text
                      x={projBox.x + 36}
                      y={projBox.y + 42}
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 20,
                        fontWeight: 700,
                        letterSpacing: '0.07em',
                        fill: 'rgba(14, 88, 98, 0.9)',
                      }}
                    >
                      PROXIMA VIII · PROJECT SCOPE (L1 → L0)
                    </text>
                    {/* Understated watermark stamp in the lower-right corner */}
                    <text
                      x={projBox.x + projBox.width - 28}
                      y={projBox.y + projBox.height - 22}
                      textAnchor="end"
                      style={{
                        fontFamily: 'var(--font-sans)',
                        fontSize: 56,
                        fontWeight: 800,
                        letterSpacing: '0.12em',
                        fill: 'rgba(14, 88, 98, 0.085)',
                      }}
                    >
                      PROXIMA VIII
                    </text>
                  </g>
                )}

                {foundBox && projBox && (
                  <g>
                    <line
                      x1={foundBox.x + foundBox.width + 36}
                      y1={Math.max(foundBox.y + foundBox.height, projBox.y + projBox.height) + 46}
                      x2={projBox.x - 36}
                      y2={Math.max(foundBox.y + foundBox.height, projBox.y + projBox.height) + 46}
                      stroke="rgba(107, 122, 133, 0.36)"
                      strokeWidth={2.2}
                      strokeDasharray="8 7"
                      markerEnd="url(#arrow-default)"
                    />
                    <text
                      x={(foundBox.x + foundBox.width + projBox.x) / 2}
                      y={Math.max(foundBox.y + foundBox.height, projBox.y + projBox.height) + 32}
                      textAnchor="middle"
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 20,
                        fontWeight: 600,
                        letterSpacing: '0.07em',
                        fill: 'rgba(84, 98, 110, 0.72)',
                      }}
                    >
                      PREREQUISITE CLIMB · FOUNDATIONS → PROJECT HORIZON
                    </text>
                  </g>
                )}
              </g>
            );
          })()}

          {/* Ghost Boundary Lane Headers when drilled in (Left = Prerequisites, Right = Unlocks/Parents) */}
          {layout && projection.ghostOut.length > 0 && (() => {
            const positions = projection.ghostOut
              .map((g) => layout.nodes.get(g.id))
              .filter((p): p is NonNullable<typeof p> => Boolean(p));
            if (positions.length === 0) return null;
            const minTopY = Math.min(...positions.map((p) => p.y - p.height / 2));
            const avgX = positions.reduce((s, p) => s + p.x, 0) / positions.length;
            return (
              <text
                x={avgX}
                y={minTopY - 14}
                textAnchor="middle"
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: '0.07em',
                  fill: '#76808f',
                  textTransform: 'uppercase',
                }}
              >
                Prerequisites (Foundations)
              </text>
            );
          })()}

          {layout && projection.ghostIn.length > 0 && (() => {
            const positions = projection.ghostIn
              .map((g) => layout.nodes.get(g.id))
              .filter((p): p is NonNullable<typeof p> => Boolean(p));
            if (positions.length === 0) return null;
            const minTopY = Math.min(...positions.map((p) => p.y - p.height / 2));
            const avgX = positions.reduce((s, p) => s + p.x, 0) / positions.length;
            return (
              <text
                x={avgX}
                y={minTopY - 14}
                textAnchor="middle"
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: '0.07em',
                  fill: '#76808f',
                  textTransform: 'uppercase',
                }}
              >
                Unlocks / Parents
              </text>
            );
          })()}

          {/* Edges Layer (routed Child/Prerequisite -> Parent/Horizon) */}
          {layout &&
            projection.edges.map((edge) => {
              const routed = layout.edges.get(edge.id);
              if (!routed) return null;

              const isSelected = selectedEdgeId === edge.id;
              const isFocusEdge =
                Boolean(focusId) && (edge.source === focusId || edge.target === focusId);
              const isCircuit = edge.isCircuitEdge;

              const dimmed =
                (hasCircuit && !isCircuit && !isSelected && !isFocusEdge) ||
                (Boolean(focusId) && !isFocusEdge && !isCircuit && !isSelected);

              const strokeW = Math.min(5.0, 1.3 + Math.log2(1 + edge.weight) * 1.0);
              const marker = isCircuit
                ? isCriticalActive
                  ? 'url(#arrow-critical)'
                  : 'url(#arrow-signal)'
                : isSelected || isFocusEdge
                  ? 'url(#arrow-active)'
                  : 'url(#arrow-default)';

              return (
                <g key={edge.id}>
                  <path
                    d={routed.path}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={14}
                    style={{ cursor: 'pointer' }}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      onSelectEdge(edge);
                    }}
                  />
                  <path
                    d={routed.path}
                    className={[
                      'edge-path',
                      edge.isGhostEdge ? 'ghost-edge' : '',
                      isCircuit ? (isCriticalActive ? 'critical-edge' : 'circuit-edge') : '',
                      isSelected || isFocusEdge ? 'selected-edge' : '',
                      dimmed ? 'dimmed' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    strokeWidth={isCircuit ? Math.max(2.4, strokeW) : strokeW}
                    strokeOpacity={isCircuit ? 0.96 : edge.isGhostEdge ? 0.55 : 0.65}
                    markerEnd={marker}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      onSelectEdge(edge);
                    }}
                  />
                  {isCircuit && (
                    <path
                      d={routed.path}
                      className={isCriticalActive ? 'edge-pulse critical-pulse' : 'edge-pulse'}
                    />
                  )}
                  {(isSelected || (edge.weight >= 3 && !dimmed)) && (
                    <g transform={`translate(${routed.midX.toFixed(1)}, ${routed.midY.toFixed(1)})`}>
                      <rect
                        x={-18}
                        y={-9}
                        width={36}
                        height={18}
                        rx={9}
                        fill="#ffffff"
                        stroke={isCircuit ? activeAccentHex : '#cfc9bc'}
                        strokeWidth={1}
                      />
                      <text
                        textAnchor="middle"
                        dy="3.5"
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: 9.5,
                          fontWeight: 600,
                          fill: isCircuit ? activeAccentDeep : '#495360',
                          pointerEvents: 'none',
                        }}
                      >
                        {edge.weight}×
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

          {/* Ghost Boundary Port Nodes (ghostOut on LEFT = prereq, ghostIn on RIGHT = parent/unlocks) */}
          {layout &&
            [...projection.ghostOut, ...projection.ghostIn].map((ghost) => {
              const pos = layout.nodes.get(ghost.id);
              if (!pos) return null;
              const isPrereqLeft = ghost.side === 'out';
              return (
                <g
                  key={ghost.id}
                  className="ghost-node"
                  transform={`translate(${(pos.x - pos.width / 2).toFixed(1)}, ${(pos.y - pos.height / 2).toFixed(1)})`}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    onJumpToGhost(ghost);
                  }}
                >
                  <title>
                    External {isPrereqLeft ? 'Prerequisite' : 'Parent / Unlocks'}: {ghost.node.qualifiedName} — Click to jump there
                  </title>
                  <rect width={pos.width} height={pos.height} className="ghost-card" />
                  <circle
                    cx={isPrereqLeft ? pos.width : 0}
                    cy={pos.height / 2}
                    r={4}
                    fill="#ffffff"
                    stroke="#6b7a85"
                    strokeWidth={1.5}
                  />
                  <text
                    x={10}
                    y={16}
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 10.5,
                      fontWeight: 600,
                      fill: '#2c3844',
                      pointerEvents: 'none',
                    }}
                  >
                    {ghost.node.name.length > 18 ? ghost.node.name.slice(0, 17) + '…' : ghost.node.name}
                  </text>
                  <text
                    x={10}
                    y={29}
                    style={{
                      fontFamily: 'var(--font-sans)',
                      fontSize: 9.5,
                      fill: '#76808f',
                      pointerEvents: 'none',
                    }}
                  >
                    {isPrereqLeft ? 'prereq' : 'unlocks'} · {ghost.weight} link{ghost.weight > 1 ? 's' : ''}
                  </text>
                </g>
              );
            })}

          {/* ELK Layered Schematic Module Cards */}
          {layout &&
            projection.visibleNodes.map((node) => {
              const pos = layout.nodes.get(node.id);
              if (!pos) return null;

              const isSelected = selectedNodeId === node.id;
              const isContextTarget = contextNodeId === node.id;
              const stepNum = projection.circuitStepMap.get(node.id);
              const isCircuitNode = stepNum !== undefined;
              const isDominator =
                (highlightDominators && (node.isDominator || projection.circuitDominatorSet.has(node.id))) ||
                (hasCircuit && projection.circuitDominatorSet.has(node.id));
              const drillable = canDrillInto(node, nodeMap);

              const dimmed =
                (hasCircuit && !isCircuitNode && !isSelected && !isContextTarget && !focusNeighbors.has(node.id)) ||
                (Boolean(focusId) && !focusNeighbors.has(node.id) && !isCircuitNode && !isSelected && !isContextTarget);

              const fill = getDepthColor(node.metrics.depth);

              return (
                <g
                  key={node.id}
                  data-xray-canvas-id={node.id}
                  className={[
                    'graph-node',
                    isSelected ? 'selected' : '',
                    isContextTarget ? 'context-target' : '',
                    isCircuitNode ? (isCriticalActive ? 'critical-node' : 'circuit-node') : '',
                    isDominator ? 'dominator-node' : '',
                    dimmed ? 'dimmed' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  transform={`translate(${(pos.x - pos.width / 2).toFixed(1)}, ${(pos.y - pos.height / 2).toFixed(1)})`}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    onSelectNode(node.id);
                  }}
                  onDoubleClick={(ev) => {
                    ev.stopPropagation();
                    if (drillable) onDrillNode(node.id);
                  }}
                  onContextMenu={(ev) => {
                    ev.preventDefault();
                    ev.stopPropagation();
                    onContextMenuNode?.(node, ev.clientX, ev.clientY);
                  }}
                  onMouseEnter={() => onHoverNode(node.id)}
                  onMouseLeave={() => onHoverNode(null)}
                >
                  <title>
                    {node.qualifiedName} ({formatNodeSublabel(node)} · {node.metrics.fanOut} prereq → unlocks {node.metrics.fanIn})
                    {drillable ? ' — Double-click to drill · Right-click for actions' : ' — Right-click for actions'}
                  </title>
                  <rect width={pos.width} height={pos.height} className="schematic-card" />
                  <rect x={0} y={0} width={5.5} height={pos.height} rx={2.5} fill={fill} />
                  <circle
                    cx={0}
                    cy={pos.height / 2}
                    r={3.5}
                    fill="#ffffff"
                    stroke={isCircuitNode ? activeAccentHex : '#8d99a3'}
                    strokeWidth={1.5}
                  />
                  <circle
                    cx={pos.width}
                    cy={pos.height / 2}
                    r={3.5}
                    fill="#ffffff"
                    stroke={isCircuitNode ? activeAccentHex : '#8d99a3'}
                    strokeWidth={1.5}
                  />

                  <text
                    x={14}
                    y={23}
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 11.5,
                      fontWeight: 600,
                      fill: '#15191f',
                      pointerEvents: 'none',
                    }}
                  >
                    {node.name.length > 22 ? node.name.slice(0, 21) + '…' : node.name}
                  </text>
                  <text
                    x={14}
                    y={41}
                    style={{
                      fontFamily: 'var(--font-sans)',
                      fontSize: 10,
                      fill: '#76808f',
                      pointerEvents: 'none',
                    }}
                  >
                    {formatNodeSublabel(node)} · ←{node.metrics.fanOut} →{node.metrics.fanIn}
                  </text>

                  {stepNum !== undefined && (
                    <g transform={`translate(${pos.width - 14}, 14)`}>
                      <circle r={10} fill={activeAccentHex} stroke="#ffffff" strokeWidth={1.6} />
                      <text
                        textAnchor="middle"
                        dy="3.4"
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: 10,
                          fontWeight: 700,
                          fill: '#ffffff',
                          pointerEvents: 'none',
                        }}
                      >
                        {stepNum}
                      </text>
                    </g>
                  )}

                  {isDominator && stepNum === undefined && (
                    <rect
                      x={pos.width - 48}
                      y={8}
                      width={38}
                      height={15}
                      rx={3.5}
                      fill="#fdf2e5"
                      stroke="rgba(184,97,20,0.4)"
                    />
                  )}
                  {isDominator && stepNum === undefined && (
                    <text
                      x={pos.width - 29}
                      y={18.5}
                      textAnchor="middle"
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 8.5,
                        fontWeight: 700,
                        fill: '#b86114',
                        pointerEvents: 'none',
                      }}
                    >
                      SPINE
                    </text>
                  )}
                </g>
              );
            })}
        </g>
      </svg>

      {/* Compact Single-Row Bottom-Left Legend */}
      <div className="canvas-hud-bottom-left">
        <div className="hud-card legend-card legend-compact">
          <div className="legend-hints">
            <span className="legend-dot">
              <span className="legend-swatch" style={{ background: 'var(--critical)' }} />
              Critical Path (L3)
            </span>
            <span className="legend-dot">
              <span className="legend-swatch" style={{ background: 'var(--signal)' }} />
              Sub-Circuit
            </span>
            <span className="legend-dot">
              <span className="legend-swatch" style={{ background: 'var(--dominator)' }} />
              Spine
            </span>
            <span className="legend-dot" style={{ color: 'var(--ink-muted)' }}>
              <ZoomIn size={11} /> Dbl-click drill · Right-click menu
            </span>
          </div>
        </div>
      </div>

      {/* Bottom-Right Zoom Controls */}
      <div className="canvas-hud-bottom-right">
        <div className="zoom-cluster">
          <button
            type="button"
            className="icon-btn"
            aria-label="Zoom out"
            title="Zoom out"
            onClick={() => zoomBy(1 / 1.2)}
          >
            <Minus size={14} />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="Fit graph to view"
            title="Fit graph to view"
            onClick={fitToView}
          >
            <Crosshair size={14} />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="Zoom in"
            title="Zoom in"
            onClick={() => zoomBy(1.2)}
          >
            <Plus size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};
