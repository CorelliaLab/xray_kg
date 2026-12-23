import React, { useEffect, useMemo, useRef } from 'react';
import {
  ArrowRight,
  BookOpen,
  Copy,
  CornerDownRight,
  ExternalLink,
  FolderInput,
  GitMerge,
  Layers,
  Link2,
  Route,
  Sparkles,
} from 'lucide-react';
import type {
  ConceptExtra,
  HologramDef,
  HologramId,
  KGExtras,
  ViewEdge,
  XRayCircuit,
  XRayDocument,
  XRayNode,
} from '../types/xray';
import { canDrillInto, isDescendantOrSelf } from '../engine/graphView';
import { openMarkdownInNewTab } from '../engine/markdownTab';

interface InspectorPaneProps {
  doc: XRayDocument;
  extras: KGExtras;
  nodeMap: Map<string, XRayNode>;
  selectedNode: XRayNode | null;
  selectedEdge: ViewEdge | null;
  activeCircuit: XRayCircuit | null;
  onSelectNode: (id: string) => void;
  onDrillNode: (id: string) => void;
  onSelectCircuit: (circuitId: string | null) => void;
  onOpenHologram: (hologramId: HologramId, conceptId?: string, preset?: string) => void;
  onCopyNodePack: (node: XRayNode) => void;
  onCopyEdgePack: (edge: ViewEdge) => void;
  onCopyCircuitPack: (circuit: XRayCircuit) => void;
}

function resolveConceptId(node: XRayNode | null): string | null {
  if (!node) return null;
  if (node.id.startsWith('file:')) return node.id.slice(5);
  if (node.id.startsWith('concept:')) return node.id.slice(8);
  if (node.id.startsWith('sec:')) {
    const parts = node.id.split(':');
    return parts.length >= 2 ? parts[1] : null;
  }
  return null;
}

export const InspectorPane: React.FC<InspectorPaneProps> = ({
  doc,
  extras,
  nodeMap,
  selectedNode,
  selectedEdge,
  activeCircuit,
  onSelectNode,
  onDrillNode,
  onSelectCircuit,
  onOpenHologram,
  onCopyNodePack,
  onCopyEdgePack,
  onCopyCircuitPack,
}) => {
  const inspectorScrollRef = useRef<HTMLDivElement>(null);
  const codeScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (inspectorScrollRef.current) {
      inspectorScrollRef.current.scrollTop = 0;
    }
  }, [selectedNode?.id, selectedEdge?.id, activeCircuit?.id]);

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
            <span className="pane-stat">{selectedEdge.weight}× closeness</span>
          </div>
        </div>
        <div className="inspector-scroll">
          <div className="inspector-hero">
            <div className="role-row">
              <span className="pill-tag role-entrypoint">{selectedEdge.dominantKind}</span>
              {selectedEdge.isCircuitEdge && <span className="pill-tag role-sink">Active Path Joint</span>}
            </div>
            <h2 className="inspector-title" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span>{srcNode?.name ?? selectedEdge.source}</span>
              <ArrowRight size={15} />
              <span>{dstNode?.name ?? selectedEdge.target}</span>
            </h2>
            <p className="inspector-doc">
              Aggregated prerequisite link lifting {selectedEdge.underlyingEdges.length} underlying edge
              {selectedEdge.underlyingEdges.length === 1 ? '' : 's'} across this stratum.
            </p>
            <div className="inspector-actions">
              <button
                type="button"
                className="tool-btn"
                onClick={() => onCopyEdgePack(selectedEdge)}
              >
                <Copy size={12.5} />
                Copy Joint Pack
              </button>
            </div>
          </div>

          <div className="insp-section">
            <div className="insp-section-title">
              <span>Underlying Links ({selectedEdge.underlyingEdges.length})</span>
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
                    title="Jump to source concept"
                  >
                    <span className="joint-item-name">
                      {s?.name ?? u.source} → {t?.name ?? u.target}
                    </span>
                    <span className="joint-kind">
                      {u.label || u.kind}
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

  const activeNode = selectedNode ?? nodeMap.get(doc.rootId) ?? doc.nodes[0];
  if (!activeNode) {
    return <aside className="inspector-pane" />;
  }

  const conceptId = resolveConceptId(activeNode);
  const conceptExtra: ConceptExtra | null = conceptId ? extras.concepts[conceptId] ?? null : null;
  const linkedHologram: HologramDef | null =
    conceptExtra?.hologramId
      ? extras.holograms.find((h) => h.id === conceptExtra.hologramId) ?? null
      : null;

  const containingCircuits = doc.circuits.filter(
    (c) =>
      c.nodeIds.includes(activeNode.id) ||
      c.fileIds.includes(activeNode.id) ||
      c.nodeIds.some((nid) => isDescendantOrSelf(nid, activeNode.id, nodeMap)),
  );

  const sourceText = activeNode.filePath ? doc.sources[activeNode.filePath] : undefined;
  const sourceLines = sourceText ? sourceText.split('\n') : [];
  const drillable = canDrillInto(activeNode, nodeMap);

  const handleOpenInNewTab = () => {
    if (!sourceText || !activeNode.filePath) return;
    openMarkdownInNewTab(
      activeNode.name,
      activeNode.filePath,
      sourceText,
      conceptExtra?.primarySources ?? [],
    );
  };

  return (
    <aside className="inspector-pane" aria-label="Concept and Path Inspector">
      <div className="pane-header">
        <div className="pane-title-row">
          <span className="pane-eyebrow">Concept Inspector</span>
          <span className="pane-stat">{activeNode.kind}</span>
        </div>
      </div>

      <div ref={inspectorScrollRef} className="inspector-scroll">
        {/* Hero Dossier */}
        <div className="inspector-hero">
          <div className="role-row">
            {conceptExtra ? (
              <span className={`twin-pill status-${conceptExtra.status}`}>
                {conceptExtra.status}
              </span>
            ) : (
              <span className={`pill-tag role-${activeNode.role}`}>{activeNode.role}</span>
            )}
            {activeNode.tags.includes('merged-hub') && (
              <span className="twin-pill status-merged">merged hub</span>
            )}
            {activeNode.isDominator && (
              <span className="pill-tag dom-tag" title="Mandatory choke-point on dominator spine">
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

          {activeNode.docstring && <p className="inspector-doc">{activeNode.docstring}</p>}

          <div className="inspector-actions">
            {linkedHologram && (
              <button
                id="inspector-hologram-btn"
                type="button"
                className="tool-btn hologram-trigger"
                onClick={() =>
                  onOpenHologram(
                    linkedHologram.id,
                    conceptId ?? undefined,
                    conceptExtra?.hologramPreset ?? undefined,
                  )
                }
                title={`Open the interactive intuition hologram covering this concept: ${linkedHologram.title}`}
              >
                <Sparkles size={12.5} />
                Hologram: {linkedHologram.title}
              </button>
            )}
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
              title="Copy deterministic XML + grounded concept note to hand to an agent"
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
          <div className="metric-cell" title="Incoming upstream dependents">
            <span className="metric-cell-val">{activeNode.metrics.fanIn}</span>
            <span className="metric-cell-lbl">Fan-In</span>
          </div>
          <div className="metric-cell" title="Outgoing prerequisites">
            <span className="metric-cell-val">{activeNode.metrics.fanOut}</span>
            <span className="metric-cell-lbl">Fan-Out</span>
          </div>
        </div>

        {/* Active Path Walk-Back Study Order */}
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
                  : `Walk-Back Study Order: ${activeCircuit.name}`}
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

        {/* Circuits passing through this concept */}
        {!activeCircuit && containingCircuits.length > 0 && (
          <div className="insp-section">
            <div className="insp-section-title">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Route size={12} />
                Paths Through This Concept ({containingCircuits.length})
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

        {/* Primary Sources & Grounded References */}
        {conceptExtra && conceptExtra.primarySources.length > 0 && (
          <div className="insp-section">
            <div className="insp-section-title">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Link2 size={12} />
                Primary Sources ({conceptExtra.primarySources.length})
              </span>
            </div>
            <div className="source-link-list">
              {conceptExtra.primarySources.map((src) => (
                <a
                  key={src.url + src.title}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="source-link-item"
                >
                  <div className="source-link-main">
                    <span className="source-link-kind">{src.kind}</span>
                    <span className="source-link-title">{src.title}</span>
                  </div>
                  <ExternalLink size={12} className="source-link-ext" />
                </a>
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

        {/* Grounded Source Viewer + Open in New Tab */}
        {sourceLines.length > 0 && (
          <div className="insp-section">
            <div className="insp-section-title">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Layers size={12} />
                Grounded Source
              </span>
              <button
                id="open-source-new-tab-btn"
                type="button"
                className="tool-btn"
                style={{ height: 22, padding: '0 7px', fontSize: 10.5 }}
                onClick={handleOpenInNewTab}
                title="Open a clean formatted reader view of this concept note in a new browser tab"
              >
                <ExternalLink size={11} />
                Open in new tab
              </button>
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
              <div
                ref={codeScrollRef}
                className={activeNode.filePath?.endsWith('.md') ? 'code-scroll paper-scroll' : 'code-scroll'}
              >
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
