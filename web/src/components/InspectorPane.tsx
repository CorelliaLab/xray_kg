import React, { useEffect, useMemo, useRef } from 'react';
import {
  ArrowRight,
  BookOpen,
  Copy,
  CornerDownRight,
  FolderInput,
  GitMerge,
  Layers,
  Route,
} from 'lucide-react';
import type { ViewEdge, XRayCircuit, XRayDocument, XRayNode } from '../types/xray';
import { canDrillInto, isDescendantOrSelf } from '../engine/graphView';

interface InspectorPaneProps {
  doc: XRayDocument;
  nodeMap: Map<string, XRayNode>;
  selectedNode: XRayNode | null;
  selectedEdge: ViewEdge | null;
  activeCircuit: XRayCircuit | null;
  onSelectNode: (id: string) => void;
  onDrillNode: (id: string) => void;
  onSelectCircuit: (circuitId: string | null) => void;
  onCopyNodePack: (node: XRayNode) => void;
  onCopyEdgePack: (edge: ViewEdge) => void;
  onCopyCircuitPack: (circuit: XRayCircuit) => void;
}

export const InspectorPane: React.FC<InspectorPaneProps> = ({
  doc,
  nodeMap,
  selectedNode,
  selectedEdge,
  activeCircuit,
  onSelectNode,
  onDrillNode,
  onSelectCircuit,
  onCopyNodePack,
  onCopyEdgePack,
  onCopyCircuitPack,
}) => {
  const inspectorScrollRef = useRef<HTMLDivElement>(null);
  const codeScrollRef = useRef<HTMLDivElement>(null);

  // Keep hero dossier, metrics & Walk-Back Reading Order cleanly visible at top when selection changes
  useEffect(() => {
    if (inspectorScrollRef.current) {
      inspectorScrollRef.current.scrollTop = 0;
    }
  }, [selectedNode?.id, selectedEdge?.id, activeCircuit?.id]);

  // Scroll ONLY the internal grounded code viewer (never hijack the outer InspectorPane scroll!)
  useEffect(() => {
    const scroller = codeScrollRef.current;
    if (!selectedNode?.span || !scroller) return;
    if (selectedNode.kind === 'file') {
      scroller.scrollTop = 0;
      return;
    }
    const targetLine = selectedNode.span.startLine;
    const lineEl = scroller.querySelector<HTMLElement>(`[data-line="${targetLine}"]`);
    if (lineEl) {
      const targetTop = Math.max(0, lineEl.offsetTop - scroller.offsetTop - scroller.clientHeight * 0.3);
      scroller.scrollTop = targetTop;
    }
  }, [selectedNode?.id, selectedNode?.kind, selectedNode?.span?.startLine]);

  // Compute direct incoming/outgoing edges for the selected node (lifted if container)
  const { incomingJoints, outgoingJoints } = useMemo(() => {
    if (!selectedNode) return { incomingJoints: [], outgoingJoints: [] };
    const inc: { other: XRayNode; kind: string; weight: number }[] = [];
    const out: { other: XRayNode; kind: string; weight: number }[] = [];
    const incMap = new Map<string, { other: XRayNode; kind: string; weight: number }>();
    const outMap = new Map<string, { other: XRayNode; kind: string; weight: number }>();

    for (const e of doc.edges) {
      const srcIn = isDescendantOrSelf(e.source, selectedNode.id, nodeMap);
      const dstIn = isDescendantOrSelf(e.target, selectedNode.id, nodeMap);
      if (srcIn && !dstIn) {
        const target = nodeMap.get(e.target);
        if (target) {
          const prev = outMap.get(target.id);
          if (prev) prev.weight += e.weight;
          else outMap.set(target.id, { other: target, kind: e.kind, weight: e.weight });
        }
      } else if (!srcIn && dstIn) {
        const source = nodeMap.get(e.source);
        if (source) {
          const prev = incMap.get(source.id);
          if (prev) prev.weight += e.weight;
          else incMap.set(source.id, { other: source, kind: e.kind, weight: e.weight });
        }
      }
    }
    inc.push(...Array.from(incMap.values()).sort((a, b) => b.weight - a.weight).slice(0, 10));
    out.push(...Array.from(outMap.values()).sort((a, b) => b.weight - a.weight).slice(0, 10));
    return { incomingJoints: inc, outgoingJoints: out };
  }, [doc.edges, nodeMap, selectedNode]);

  // Mode 1: Joint (Edge) Inspector
  if (selectedEdge) {
    const srcNode = nodeMap.get(selectedEdge.source.replace(/^ghost:(in|out):/, ''));
    const dstNode = nodeMap.get(selectedEdge.target.replace(/^ghost:(in|out):/, ''));
    return (
      <aside className="inspector-pane" aria-label="Joint Inspector">
        <div className="pane-header">
          <div className="pane-title-row">
            <span className="pane-eyebrow">Joint / Edge Inspector</span>
            <span className="pane-stat">{selectedEdge.weight}× total</span>
          </div>
        </div>
        <div className="inspector-scroll">
          <div className="inspector-hero">
            <div className="role-row">
              <span className="pill-tag role-entrypoint">{selectedEdge.dominantKind}</span>
              {selectedEdge.isCircuitEdge && <span className="pill-tag role-sink">Active Circuit Joint</span>}
            </div>
            <h2 className="inspector-title" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span>{srcNode?.name ?? selectedEdge.source}</span>
              <ArrowRight size={15} />
              <span>{dstNode?.name ?? selectedEdge.target}</span>
            </h2>
            <p className="inspector-doc">
              Aggregated boundary joint lifting {selectedEdge.underlyingEdges.length} underlying symbol tendon
              {selectedEdge.underlyingEdges.length === 1 ? '' : 's'} across this stratum.
            </p>
            <div className="inspector-actions">
              <button
                type="button"
                className="tool-btn"
                onClick={() => onCopyEdgePack(selectedEdge)}
              >
                <Copy size={12.5} />
                Copy Joint Pack for Agent
              </button>
            </div>
          </div>

          <div className="insp-section">
            <div className="insp-section-title">
              <span>Underlying Tendons ({selectedEdge.underlyingEdges.length})</span>
            </div>
            <div className="joint-list">
              {selectedEdge.underlyingEdges.map((u) => {
                const s = nodeMap.get(u.source);
                const t = nodeMap.get(u.target);
                return (
                  <button
                    key={u.id}
                    type="button"
                    className="joint-item"
                    onClick={() => onSelectNode(u.source)}
                    title="Click to jump to source symbol & code line"
                  >
                    <span className="joint-item-name">
                      {u.label && <small>{u.label}<br/></small>}{s?.name ?? u.source} → {t?.name ?? u.target}
                      {u.line ? ` :${u.line}` : ''}
                    </span>
                    <span className="joint-kind">
                      {u.kind}
                      {u.weight > 1 ? ` ×${u.weight}` : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </aside>
    );
  }

  // Mode 2: Bone (Node) + Active Circuit Inspector
  const activeNode = selectedNode ?? nodeMap.get(doc.rootId) ?? doc.nodes[0];
  if (!activeNode) return null;

  const drillable = canDrillInto(activeNode, nodeMap);
  const sourceCode = activeNode.filePath ? doc.sources[activeNode.filePath] : null;
  const sourceLines = sourceCode ? sourceCode.split('\n') : [];

  const containingCircuits = doc.circuits.filter((c) =>
    c.nodeIds.some((nid) => isDescendantOrSelf(nid, activeNode.id, nodeMap)),
  );

  return (
    <aside className="inspector-pane" aria-label="Bone and Circuit Inspector">
      <div className="pane-header">
        <div className="pane-title-row">
          <span className="pane-eyebrow">Bone Inspector</span>
          <span className="pane-stat">{activeNode.kind}</span>
        </div>
      </div>

      <div ref={inspectorScrollRef} className="inspector-scroll">
        {/* Hero Dossier */}
        <div className="inspector-hero">
          <div className="role-row">
            <span className={`pill-tag role-${activeNode.role}`}>{activeNode.role}</span>
            {activeNode.isDominator && (
              <span className="pill-tag dom-tag" title="Mandatory choke-point on circuit dominator spine">
                Dominator Spine
              </span>
            )}
            {activeNode.sccId && <span className="pill-tag scc-tag">Feedback Loop</span>}
          </div>

          <h2 className="inspector-title">{activeNode.name}</h2>
          <div className="inspector-qname">
            {activeNode.qualifiedName}
            {activeNode.filePath && activeNode.span
              ? ` · ${activeNode.filePath}:${activeNode.span.startLine}-${activeNode.span.endLine}`
              : ''}
          </div>

          {activeNode.signature && (
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 11,
                background: 'var(--bg-pane)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 5,
                padding: '5px 8px',
                color: 'var(--depth-0)',
                overflowX: 'auto',
              }}
            >
              {activeNode.signature}
            </div>
          )}

          {activeNode.docstring && <p className="inspector-doc">{activeNode.docstring}</p>}

          <div className="inspector-actions">
            {drillable && activeNode.kind !== 'workspace' && (
              <button
                id="inspector-drill-btn"
                type="button"
                className="tool-btn primary"
                onClick={() => onDrillNode(activeNode.id)}
              >
                <FolderInput size={13} />
                Drill Inside ({activeNode.childrenIds.length})
              </button>
            )}
            <button
              id="copy-node-pack-btn"
              type="button"
              className="tool-btn"
              onClick={() => onCopyNodePack(activeNode)}
              title="Copy deterministic XML + grounded source slice to hand to any coding agent"
            >
              <Copy size={12.5} />
              Copy Agent Pack
            </button>
          </div>
        </div>

        {/* Structural Metrics */}
        <div className="metric-grid">
          <div className="metric-cell" title="PageRank structural gravity (0-100)">
            <span className="metric-cell-val">{Math.round(activeNode.metrics.pagerank * 100)}</span>
            <span className="metric-cell-lbl">Centrality</span>
          </div>
          <div className="metric-cell" title="Brandes Betweenness Centrality (hinge score 0-100)">
            <span className="metric-cell-val">{Math.round(activeNode.metrics.betweenness * 100)}</span>
            <span className="metric-cell-lbl">Hinge</span>
          </div>
          <div className="metric-cell" title="Incoming dependencies / callers">
            <span className="metric-cell-val">{activeNode.metrics.fanIn}</span>
            <span className="metric-cell-lbl">Fan-In</span>
          </div>
          <div className="metric-cell" title="Outgoing dependencies / callees">
            <span className="metric-cell-val">{activeNode.metrics.fanOut}</span>
            <span className="metric-cell-lbl">Fan-Out</span>
          </div>
        </div>

        {/* Active Circuit Walk-Back Reading Order ("Walking Back from the Solution") */}
        {activeCircuit && (
          <div className="insp-section">
            <div className="insp-section-title">
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  color: activeCircuit.kind === 'critical_path' ? 'var(--critical-deep)' : 'var(--signal-deep)',
                }}
              >
                <BookOpen size={12.5} />
                {activeCircuit.kind === 'critical_path'
                  ? 'Critical Path Study Order'
                  : `Walk-Back Reading Order: ${activeCircuit.name}`}
              </span>
              <button
                type="button"
                className="tool-btn"
                style={{ height: 22, padding: '0 7px', fontSize: 10.5 }}
                onClick={() => onCopyCircuitPack(activeCircuit)}
                title="Copy full study path & grounded concept notes XML for an agent"
              >
                <Copy size={11} />
                Pack
              </button>
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: -3 }}>
              {activeCircuit.kind === 'critical_path'
                ? 'Layer 3 Critical Path (BSEE Twin): climb from familiar sophomore leaves → dominator spine → Horizon.'
                : 'Learn bottom-up: foundational leaves → dominator spine → target concept.'}
            </div>
            <div className="walkback-list">
              {activeCircuit.readingOrderIds.map((nid, idx) => {
                const n = nodeMap.get(nid);
                if (!n) return null;
                const isDom = activeCircuit.dominatorIds.includes(nid) && nid !== activeCircuit.entryId;
                const isEntry = nid === activeCircuit.entryId;
                const isCrit = activeCircuit.kind === 'critical_path';
                const label = isEntry
                  ? n.tags.includes('horizon')
                    ? 'HORIZON'
                    : 'ENTRY'
                  : activeCircuit.sinkIds.includes(nid)
                    ? 'LEAF'
                    : isDom
                      ? 'SPINE'
                      : n.tags.includes('rusty-review')
                        ? 'RUSTY'
                        : n.role;
                return (
                  <button
                    key={nid}
                    type="button"
                    className={`walkback-step ${isCrit ? 'is-critical' : ''} ${isDom ? 'is-dom' : ''} ${isEntry ? 'is-entry' : ''}`}
                    onClick={() => onSelectNode(nid)}
                  >
                    <span className="walkback-num">{idx + 1}</span>
                    <span className="joint-item-name" style={{ flex: 1 }}>
                      {n.name}
                    </span>
                    <span className="joint-kind">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Circuits passing through this bone */}
        {!activeCircuit && containingCircuits.length > 0 && (
          <div className="insp-section">
            <div className="insp-section-title">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Route size={12} />
                Circuits Through This Bone ({containingCircuits.length})
              </span>
            </div>
            <div className="joint-list">
              {containingCircuits.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className="joint-item"
                  onClick={() => onSelectCircuit(c.id)}
                >
                  <span className="joint-item-name">{c.name}</span>
                  <span className="joint-kind">{c.nodeIds.length} steps</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Incoming & Outgoing Joints */}
        {(incomingJoints.length > 0 || outgoingJoints.length > 0) && (
          <div className="insp-section">
            <div className="insp-section-title">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <GitMerge size={12} />
                Joints ({incomingJoints.length} in · {outgoingJoints.length} out)
              </span>
            </div>
            <div className="joint-list">
              {incomingJoints.map((j) => (
                <button
                  key={`in-${j.other.id}`}
                  type="button"
                  className="joint-item"
                  onClick={() => onSelectNode(j.other.id)}
                >
                  <span className="joint-item-name">← {j.other.name}</span>
                  <span className="joint-kind">
                    {j.kind}
                    {j.weight > 1 ? ` ×${j.weight}` : ''}
                  </span>
                </button>
              ))}
              {outgoingJoints.map((j) => (
                <button
                  key={`out-${j.other.id}`}
                  type="button"
                  className="joint-item"
                  onClick={() => onSelectNode(j.other.id)}
                >
                  <span className="joint-item-name">
                    <CornerDownRight size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                    {j.other.name}
                  </span>
                  <span className="joint-kind">
                    {j.kind}
                    {j.weight > 1 ? ` ×${j.weight}` : ''}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Grounded Source Code Viewer */}
        {sourceLines.length > 0 && (
          <div className="insp-section">
            <div className="insp-section-title">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Layers size={12} />
                Grounded Source
              </span>
              <span className="pane-stat">{activeNode.filePath}</span>
            </div>
            <div className="code-viewer">
              <div className="code-viewer-bar">
                <span>{activeNode.filePath}</span>
                {activeNode.span && (
                  <span>
                    L{activeNode.span.startLine}–L{activeNode.span.endLine}
                  </span>
                )}
              </div>
              <div ref={codeScrollRef} className={activeNode.filePath?.endsWith(".md")?"code-scroll paper-scroll":"code-scroll"}>
                {sourceLines.map((line, i) => {
                  const ln = i + 1;
                  const inSpan =
                    activeNode.span &&
                    activeNode.kind !== 'file' &&
                    ln >= activeNode.span.startLine &&
                    ln <= activeNode.span.endLine;
                  return (
                    <div
                      key={ln}
                      data-line={ln}
                      className={`code-line ${inSpan ? 'highlight' : ''}`}
                    >
                      <span className="code-ln">{ln}</span>
                      <span className="code-text">{line || ' '}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
