import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, CornerUpLeft, Home, Route, Sparkles, X } from 'lucide-react';
import type {
  GhostPortNode,
  HologramId,
  KGExtras,
  ViewEdge,
  ViewMode,
  XRayDocument,
  XRayNode,
} from './types/xray';
import {
  buildNodeMap,
  canDrillInto,
  getAncestors,
  liftNodeToVisible,
  projectScopeGraph,
} from './engine/graphView';
import { computeSchematicLayout, type GraphLayoutResult } from './engine/layout';
import {
  buildCircuitContextPack,
  buildEdgeContextPack,
  buildNodeContextPack,
} from './engine/exporters';
import { TopBar, type HologramSessionMode } from './components/TopBar';
import { ExplorerPane } from './components/ExplorerPane';
import { GraphCanvas } from './components/GraphCanvas';
import { ListView } from './components/ListView';
import { InspectorPane } from './components/InspectorPane';
import { TetherOverlay, type TetherSpec } from './components/TetherOverlay';
import { SitemapModal } from './components/SitemapModal';
import { HologramModal } from './components/HologramModal';
import { NodeContextMenu } from './components/NodeContextMenu';
import proximaKg from './demos/proxima_viii_kg.xray.json';
import proximaExtras from './demos/proxima_viii_extras.json';

const BUNDLED_DOC = proximaKg as unknown as XRayDocument;
const BUNDLED_EXTRAS = proximaExtras as unknown as KGExtras;

export default function App() {
  const [pane, setPane] = useState('map');
  const [doc, setDoc] = useState<XRayDocument | null>(null);

  // Navigation & View State (Schematic-first!)
  const [viewMode, setViewMode] = useState<ViewMode>('schematic');
  const [rootStratum, setRootStratum] = useState<'files' | 'packages'>('files');
  const [scopeId, setScopeId] = useState<string>('');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<ViewEdge | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [activeCircuitId, setActiveCircuitId] = useState<string | null>(null);
  const [isolateCircuit, setIsolateCircuit] = useState<boolean>(false);
  const [inspectorFocusSection, setInspectorFocusSection] = useState<{
    section: 'joints' | 'sources';
    rev: number;
  } | null>(null);

  // Interactive Instrument Toggles (Tethers off by default for an uncluttered first-glance Schematic)
  const [tethersEnabled, setTethersEnabled] = useState<boolean>(false);
  const [highlightDominators, setHighlightDominators] = useState<boolean>(true);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Right-click Node Context Menu
  const [contextMenu, setContextMenu] = useState<{
    node: XRayNode;
    x: number;
    y: number;
  } | null>(null);

  // Modals & Persistent Hologram Studio State
  const [xmlModalOpen, setXmlModalOpen] = useState(false);
  const [hologramState, setHologramState] = useState<{
    mode: HologramSessionMode;
    id: HologramId;
    conceptId?: string;
    preset?: string;
    peekingConceptName?: string;
  }>({
    mode: 'closed',
    id: 'breathing_saddle',
  });
  const [toast, setToast] = useState<string | null>(null);

  // Layout & Tether Synchronization
  const [layout, setLayout] = useState<GraphLayoutResult | null>(null);
  const [tetherRev, setTetherRev] = useState<number>(0);
  const explorerScrollRef = useRef<HTMLDivElement>(null);
  const canvasContainerRef = useRef<HTMLDivElement>(null);

  const bumpTethers = useCallback(() => {
    setTetherRev((r) => r + 1);
  }, []);

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const initializeDocument = useCallback((nextDoc: XRayDocument) => {
    setDoc(nextDoc);
    setScopeId(nextDoc.rootId);
    setRootStratum(window.innerWidth < 981 ? 'packages' : 'files');
    setSelectedEdge(null);
    setIsolateCircuit(false);
    setSearchQuery('');

    const critical = nextDoc.circuits.find((c) => c.kind === 'critical_path') ?? null;
    setActiveCircuitId(critical ? critical.id : null);

    const initialExpanded = new Set<string>([nextDoc.rootId]);
    for (const n of nextDoc.nodes) {
      if (n.kind === 'package') initialExpanded.add(n.id);
    }
    setExpandedIds(initialExpanded);

    const horizonFile = nextDoc.nodes.find(
      (n) => n.kind === 'file' && n.tags.includes('horizon'),
    );
    const files = nextDoc.nodes
      .filter((n) => n.kind === 'file')
      .sort((a, b) => b.metrics.betweenness - a.metrics.betweenness || b.metrics.pagerank - a.metrics.pagerank);
    setSelectedNodeId(horizonFile?.id ?? files[0]?.id ?? nextDoc.rootId);
  }, []);

  useEffect(() => {
    initializeDocument(BUNDLED_DOC);
  }, [initializeDocument]);

  // Keyboard shortcuts: T (Tethers), D (Dominator Spine), Escape (Close menu / Minimize Hologram / Clear path)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 't' || e.key === 'T') {
        setTethersEnabled((prev) => !prev);
      } else if (e.key === 'd' || e.key === 'D') {
        setHighlightDominators((prev) => !prev);
      } else if (e.key === 'Escape') {
        if (contextMenu) setContextMenu(null);
        else if (hologramState.mode === 'open') {
          setHologramState((prev) => ({ ...prev, mode: 'minimized' }));
          bumpTethers();
        } else if (xmlModalOpen) setXmlModalOpen(false);
        else if (isolateCircuit) setIsolateCircuit(false);
        else if (activeCircuitId) setActiveCircuitId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [contextMenu, hologramState.mode, xmlModalOpen, isolateCircuit, activeCircuitId, bumpTethers]);

  const nodeMap = useMemo(() => (doc ? buildNodeMap(doc) : new Map()), [doc]);

  const activeCircuit = useMemo(
    () => (doc && activeCircuitId ? doc.circuits.find((c) => c.id === activeCircuitId) ?? null : null),
    [doc, activeCircuitId],
  );

  const activeCircuitNodeIds = useMemo(
    () => new Set(activeCircuit ? [...activeCircuit.nodeIds, ...activeCircuit.fileIds] : []),
    [activeCircuit],
  );

  const projection = useMemo(() => {
    if (!doc) return null;
    return projectScopeGraph(doc, nodeMap, {
      scopeId: scopeId || doc.rootId,
      rootStratum,
      activeCircuit,
      isolateCircuit,
    });
  }, [doc, nodeMap, scopeId, rootStratum, activeCircuit, isolateCircuit]);

  // Compute deterministic ELK Schematic layout whenever projection changes
  useEffect(() => {
    if (!projection || viewMode === 'list') return;
    let cancelled = false;
    computeSchematicLayout(
      projection.visibleNodes,
      projection.edges,
      projection.ghostIn,
      projection.ghostOut,
    ).then((next) => {
      if (!cancelled) {
        setLayout(next);
        bumpTethers();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [projection, viewMode, bumpTethers]);

  const copyText = useCallback(
    async (text: string, label: string) => {
      try {
        await navigator.clipboard.writeText(text);
        notify(`Copied ${label} to clipboard`);
      } catch {
        notify(`Could not copy ${label}`);
      }
    },
    [notify],
  );

  const handleSelectNode = useCallback(
    (id: string) => {
      setSelectedNodeId(id);
      setSelectedEdge(null);
      setInspectorFocusSection(null);
      const ancestors = getAncestors(id, nodeMap);
      setExpandedIds((prev) => {
        const next = new Set(prev);
        for (const a of ancestors) {
          if (a.id !== id) next.add(a.id);
        }
        return next;
      });
      bumpTethers();
    },
    [nodeMap, bumpTethers],
  );

  const handleFocusInspectorSection = useCallback(
    (nodeId: string, section: 'joints' | 'sources') => {
      setSelectedNodeId(nodeId);
      setSelectedEdge(null);
      setPane('inspector');
      const ancestors = getAncestors(nodeId, nodeMap);
      setExpandedIds((prev) => {
        const next = new Set(prev);
        for (const a of ancestors) {
          if (a.id !== nodeId) next.add(a.id);
        }
        return next;
      });
      setInspectorFocusSection({ section, rev: Date.now() });
      bumpTethers();
    },
    [nodeMap, bumpTethers],
  );

  const handleDrillNode = useCallback(
    (id: string) => {
      const target = nodeMap.get(id);
      if (!target || !canDrillInto(target, nodeMap)) return;
      setIsolateCircuit(false);
      setPane('map');
      setScopeId(id);
      setSelectedNodeId(id);
      setSelectedEdge(null);
      setInspectorFocusSection(null);
      setExpandedIds((prev) => {
        const next = new Set(prev);
        getAncestors(id, nodeMap).forEach((a) => next.add(a.id));
        next.add(id);
        return next;
      });
      bumpTethers();
    },
    [nodeMap, bumpTethers],
  );

  const handleJumpToGhost = useCallback(
    (ghost: GhostPortNode) => {
      const target = ghost.node;
      setSelectedEdge(null);
      if (target.kind === 'file' || target.kind === 'package') {
        handleDrillNode(target.id);
      } else if (target.parentId && nodeMap.has(target.parentId)) {
        const parent = nodeMap.get(target.parentId)!;
        if (canDrillInto(parent, nodeMap)) {
          setScopeId(parent.id);
        }
        handleSelectNode(target.id);
      } else {
        handleSelectNode(target.id);
      }
    },
    [handleDrillNode, handleSelectNode, nodeMap],
  );

  const handleToggleExpand = useCallback(
    (id: string) => {
      setExpandedIds((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
      bumpTethers();
    },
    [bumpTethers],
  );

  const handleSelectCircuit = useCallback(
    (circuitId: string | null) => {
      if (circuitId === activeCircuitId || circuitId === null) {
        setActiveCircuitId(null);
        setIsolateCircuit(false);
        bumpTethers();
        return;
      }
      setActiveCircuitId(circuitId);
      setSelectedEdge(null);
      if (doc) {
        const circ = doc.circuits.find((c) => c.id === circuitId);
        if (circ) {
          setExpandedIds((prev) => {
            const next = new Set(prev);
            for (const fid of circ.fileIds) {
              getAncestors(fid, nodeMap).forEach((a) => next.add(a.id));
            }
            return next;
          });
          setSelectedNodeId(circ.entryId);
        }
      }
      bumpTethers();
    },
    [activeCircuitId, doc, nodeMap, bumpTethers],
  );

  const handleOpenHologram = useCallback(
    (hologramId: HologramId, conceptId?: string, preset?: string) => {
      setXmlModalOpen(false);
      setContextMenu(null);
      setHologramState({
        mode: 'open',
        id: hologramId,
        conceptId,
        preset,
        peekingConceptName: undefined,
      });
    },
    [],
  );

  const handleMinimizeHologram = useCallback(() => {
    setHologramState((prev) => ({
      ...prev,
      mode: prev.mode === 'closed' ? 'closed' : 'minimized',
    }));
    bumpTethers();
  }, [bumpTethers]);

  const handleRestoreHologram = useCallback(() => {
    setXmlModalOpen(false);
    setContextMenu(null);
    setHologramState((prev) => ({
      ...prev,
      mode: 'open',
      peekingConceptName: undefined,
    }));
  }, []);

  const handleCloseHologram = useCallback(() => {
    setHologramState((prev) => ({
      ...prev,
      mode: 'closed',
      peekingConceptName: undefined,
    }));
    bumpTethers();
  }, [bumpTethers]);

  const handleJumpFromHologram = useCallback(
    (conceptId: string) => {
      const conceptName = BUNDLED_EXTRAS.concepts[conceptId]?.name;
      // Minimize (not close) so the learner can peek underneath and return right back!
      setHologramState((prev) => ({
        ...prev,
        mode: 'minimized',
        conceptId,
        peekingConceptName: conceptName,
      }));
      const fileId = `file:${conceptId}`;
      if (nodeMap.has(fileId)) {
        setIsolateCircuit(false);
        if (doc) setScopeId(doc.rootId);
        setRootStratum('files');
        setViewMode('schematic');
        handleSelectNode(fileId);
      }
      bumpTethers();
    },
    [doc, handleSelectNode, nodeMap, bumpTethers],
  );

  const handleContextMenuNode = useCallback((node: XRayNode, x: number, y: number) => {
    setContextMenu({ node, x, y });
  }, []);

  // Compute Altium OutJob Cross-Pane Tether Specifications
  const tetherSpecs = useMemo<TetherSpec[]>(() => {
    if (!tethersEnabled || !projection || viewMode === 'list') return [];

    const visibleSet = new Set(projection.visibleNodes.map((n) => n.id));
    const specs: TetherSpec[] = [];

    if (activeCircuit) {
      const limit = isolateCircuit ? 12 : 8;
      const orderedSteps = Array.from(projection.circuitStepMap.entries())
        .sort((a, b) => a[1] - b[1])
        .slice(0, limit);
      for (const [visNodeId, stepNum] of orderedSteps) {
        specs.push({
          id: `tether:circ:${visNodeId}`,
          treeNodeId: visNodeId,
          canvasNodeId: visNodeId,
          badge: String(stepNum),
          primary: true,
        });
      }
      return specs;
    }

    const focusPrimary = selectedNodeId ? liftNodeToVisible(selectedNodeId, visibleSet, nodeMap) : null;
    const seenCanvas = new Set<string>();
    let idx = 1;

    if (focusPrimary && selectedNodeId) {
      seenCanvas.add(focusPrimary);
      specs.push({
        id: `tether:sel:${selectedNodeId}`,
        treeNodeId: selectedNodeId,
        canvasNodeId: focusPrimary,
        badge: String(idx++),
        primary: true,
      });

      const outNeighbors = projection.edges
        .filter((e) => !e.isGhostEdge && e.source === focusPrimary && !seenCanvas.has(e.target))
        .sort((a, b) => b.weight - a.weight)
        .slice(0, 2);

      for (const e of outNeighbors) {
        seenCanvas.add(e.target);
        specs.push({
          id: `tether:out:${e.target}`,
          treeNodeId: e.target,
          canvasNodeId: e.target,
          badge: String(idx++),
          primary: false,
        });
      }
    }

    if (hoveredNodeId) {
      const hoverVis = liftNodeToVisible(hoveredNodeId, visibleSet, nodeMap);
      if (hoverVis && !seenCanvas.has(hoverVis)) {
        specs.push({
          id: `tether:hov:${hoveredNodeId}`,
          treeNodeId: hoveredNodeId,
          canvasNodeId: hoverVis,
          badge: '←',
          primary: true,
        });
      }
    }

    return specs;
  }, [tethersEnabled, projection, viewMode, activeCircuit, isolateCircuit, selectedNodeId, hoveredNodeId, nodeMap]);

  const anchor = activeCircuit ? tetherSpecs[0]?.treeNodeId : selectedNodeId;
  useEffect(() => {
    const el = explorerScrollRef.current;
    if (!el || !anchor) return;
    const row = el.querySelector<HTMLElement>('[data-xray-tree-id="' + CSS.escape(anchor) + '"]');
    if (!row) return;
    const box = el.getBoundingClientRect();
    const r = row.getBoundingClientRect();
    if (
      r.top < box.top ||
      r.bottom > Math.min(box.bottom, canvasContainerRef.current?.getBoundingClientRect().bottom || box.bottom)
    ) {
      el.scrollTop += r.top - box.top - box.height * 0.42;
      bumpTethers();
    }
  }, [anchor, activeCircuitId, isolateCircuit, viewMode, pane, bumpTethers]);

  const tetheredTreeIds = useMemo(
    () => new Set(tetherSpecs.map((s) => s.treeNodeId)),
    [tetherSpecs],
  );

  if (!doc || !projection) {
    return (
      <div className="xray-shell">
        <div style={{ margin: 'auto', color: 'var(--ink-muted)', fontFamily: 'var(--font-mono)' }}>
          Loading knowledge map…
        </div>
      </div>
    );
  }

  const selectedNode = selectedNodeId ? nodeMap.get(selectedNodeId) ?? null : null;
  const isRootScope = projection.scopeNode.id === doc.rootId && !projection.isCircuitIsolated;
  const activeHologramDef =
    BUNDLED_EXTRAS.holograms.find((h) => h.id === hologramState.id) ?? BUNDLED_EXTRAS.holograms[0];

  return (
    <div className="xray-shell">
      <TopBar
        doc={doc}
        viewMode={viewMode}
        hologramMode={hologramState.mode}
        xmlModalOpen={xmlModalOpen}
        tethersEnabled={tethersEnabled}
        highlightDominators={highlightDominators}
        hologramCount={BUNDLED_EXTRAS.holograms.length}
        onChangeViewMode={(nextMode) => {
          setXmlModalOpen(false);
          if (hologramState.mode === 'open') {
            setHologramState((prev) => ({ ...prev, mode: 'minimized' }));
          }
          setViewMode(nextMode);
          bumpTethers();
        }}
        onToggleTethers={() => setTethersEnabled((prev) => !prev)}
        onToggleDominators={() => setHighlightDominators((prev) => !prev)}
        onOpenXmlModal={() => {
          setContextMenu(null);
          if (hologramState.mode === 'open') {
            setHologramState((prev) => ({ ...prev, mode: 'minimized' }));
          }
          setXmlModalOpen(true);
        }}
        onOpenHolograms={() => {
          setXmlModalOpen(false);
          setContextMenu(null);
          if (hologramState.mode === 'minimized') {
            handleRestoreHologram();
            return;
          }
          const cid = selectedNode?.id.startsWith('file:')
            ? selectedNode.id.slice(5)
            : selectedNode?.id.startsWith('concept:')
              ? selectedNode.id.slice(8)
              : undefined;
          const extra = cid ? BUNDLED_EXTRAS.concepts[cid] : undefined;
          setHologramState({
            mode: 'open',
            id: extra?.hologramId ?? 'breathing_saddle',
            conceptId: cid,
            preset: extra?.hologramPreset ?? undefined,
          });
        }}
      />

      {/* Two-Row Subbar: Row 1 = Full-Width Breadcrumbs, Row 2 = Wrapping Paths & Circuits */}
      <div className="subbar-stack">
        <div className="subbar-row breadcrumbs-row">
          <nav className="breadcrumbs" aria-label="Semantic zoom breadcrumbs">
            {projection.breadcrumbs.map((crumb, idx) => {
              const isLast = idx === projection.breadcrumbs.length - 1 && !isolateCircuit;
              return (
                <React.Fragment key={crumb.id}>
                  {idx > 0 && <ChevronRight size={13} className="crumb-sep" />}
                  <button
                    type="button"
                    className={`crumb-btn ${isLast ? 'current' : ''}`}
                    onClick={() => {
                      if (isolateCircuit) {
                        setIsolateCircuit(false);
                      }
                      setScopeId(crumb.id);
                      setSelectedNodeId(crumb.id);
                      setSelectedEdge(null);
                      bumpTethers();
                    }}
                  >
                    {idx === 0 && <Home size={12.5} />}
                    {crumb.name}
                  </button>
                </React.Fragment>
              );
            })}
            {isolateCircuit && activeCircuit && (
              <>
                <ChevronRight size={13} className="crumb-sep" />
                <span
                  className="crumb-btn current"
                  style={{
                    color: activeCircuit.kind === 'critical_path' ? 'var(--critical-deep)' : 'var(--signal-deep)',
                  }}
                >
                  {activeCircuit.kind === 'critical_path' ? 'Critical Path: ' : 'Circuit: '}
                  {activeCircuit.name}
                </span>
              </>
            )}
          </nav>
        </div>

        <div className="subbar-row paths-row" role="region" aria-label="Critical Path and concept circuits">
          <span className="circuit-strip-label">
            <Route size={12.5} />
            Paths ({doc.circuits.length})
          </span>
          {activeCircuitId && (
            <button
              id="clear-circuit-btn"
              type="button"
              className="circuit-chip"
              onClick={() => handleSelectCircuit(null)}
              title="Clear active path highlight to view full Layer 2 DAG"
            >
              <X size={12} /> Clear
            </button>
          )}
          {doc.circuits.map((circ) => {
            const active = activeCircuitId === circ.id;
            const isCritical = circ.kind === 'critical_path';
            return (
              <button
                key={circ.id}
                id={`circuit-btn-${circ.id}`}
                type="button"
                className={`circuit-chip ${isCritical ? 'critical-chip' : ''} ${active ? 'active' : ''}`}
                onClick={() => handleSelectCircuit(circ.id)}
                title={
                  isCritical
                    ? `Layer 3 Critical Path: ${circ.nodeIds.length} concepts from BSEE leaves → Horizon`
                    : `Trace ${circ.name}: ${circ.nodeIds.length} concepts across ${circ.fileIds.length} files (Dominators: ${circ.dominatorIds.length})`
                }
              >
                {isCritical && <Sparkles size={11.5} />}
                <span>{circ.name}</span>
                <span className="circuit-chip-meta">{circ.nodeIds.length}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="narrow">
        {['inspector', 'map', 'index'].map((x) => (
          <button key={x} className={'tool-btn ' + (x === pane ? 'active' : '')} onClick={() => setPane(x)}>
            {x}
          </button>
        ))}
      </div>

      {/* Swapped Educational Layout: Inspector (Left) | Schematic (Center) | Concept Sitemap (Right) */}
      <main className={`workspace-grid pane-${pane} ${viewMode === 'list' ? 'list-mode' : ''}`}>
        <InspectorPane
          doc={doc}
          extras={BUNDLED_EXTRAS}
          nodeMap={nodeMap}
          selectedNode={selectedNode}
          selectedEdge={selectedEdge}
          activeCircuit={activeCircuit}
          focusSection={inspectorFocusSection}
          onSelectNode={handleSelectNode}
          onDrillNode={handleDrillNode}
          onSelectCircuit={handleSelectCircuit}
          onOpenHologram={handleOpenHologram}
          onCopyNodePack={(node) => void copyText(buildNodeContextPack(doc, node), `Agent Pack for ${node.name}`)}
          onCopyEdgePack={(edge) => void copyText(buildEdgeContextPack(doc, edge), 'Joint Context Pack')}
          onCopyCircuitPack={(circ) =>
            void copyText(buildCircuitContextPack(doc, circ), `Study Path Pack for ${circ.name}`)
          }
        />

        <div className="study-map study-map-full">
          {/* Textbook-Bookmark Bar when Peeking Underneath an Active Hologram */}
          {hologramState.mode === 'minimized' && activeHologramDef && (
            <div
              id="hologram-return-dock"
              className="holo-bookmark-bar"
              role="region"
              aria-label="Paused Intuition Hologram bookmark"
            >
              <div className="holo-bookmark-info">
                <span className="holo-bookmark-pill">
                  <Sparkles size={11.5} />
                  Hologram paused
                </span>
                <strong className="holo-bookmark-title">{activeHologramDef.title}</strong>
                {hologramState.peekingConceptName && (
                  <span className="holo-bookmark-peek">
                    · Peeking at <em>{hologramState.peekingConceptName}</em>
                  </span>
                )}
              </div>
              <div className="holo-bookmark-actions">
                <button
                  id="return-to-hologram-btn"
                  type="button"
                  className="tool-btn hologram-return-btn"
                  onClick={handleRestoreHologram}
                  title="Flip right back into your paused Hologram without losing slider or simulation state"
                >
                  <CornerUpLeft size={13} />
                  Return to Hologram
                </button>
                <button
                  id="dismiss-hologram-dock-btn"
                  type="button"
                  className="icon-btn"
                  aria-label="Close bookmarked Hologram"
                  title="Close Hologram session"
                  onClick={handleCloseHologram}
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          )}

          {viewMode === 'list' ? (
            <ListView
              doc={doc}
              nodeMap={nodeMap}
              selectedNodeId={selectedNodeId}
              onSelectNode={handleSelectNode}
              onDrillAndShowGraph={(id) => {
                setViewMode('schematic');
                handleDrillNode(id);
              }}
            />
          ) : (
            <GraphCanvas
              projection={projection}
              layout={layout}
              nodeMap={nodeMap}
              selectedNodeId={selectedNodeId}
              selectedEdgeId={selectedEdge?.id ?? null}
              hoveredNodeId={hoveredNodeId}
              contextNodeId={contextMenu?.node.id ?? null}
              activeCircuit={activeCircuit}
              isolateCircuit={isolateCircuit}
              rootStratum={rootStratum}
              highlightDominators={highlightDominators}
              isRootScope={isRootScope}
              onSelectNode={handleSelectNode}
              onSelectEdge={(edge) => {
                setSelectedEdge(edge);
              }}
              onDrillNode={handleDrillNode}
              onJumpToGhost={handleJumpToGhost}
              onHoverNode={setHoveredNodeId}
              onContextMenuNode={handleContextMenuNode}
              onChangeRootStratum={(s) => {
                setRootStratum(s);
                bumpTethers();
              }}
              onToggleIsolateCircuit={() => {
                setIsolateCircuit((prev) => {
                  const next = !prev;
                  if (next && activeCircuit) {
                    setExpandedIds((old) => {
                      const updated = new Set(old);
                      for (const nid of activeCircuit.nodeIds) {
                        getAncestors(nid, nodeMap).forEach((a) => updated.add(a.id));
                      }
                      return updated;
                    });
                  }
                  return next;
                });
                bumpTethers();
              }}
              onViewportChange={bumpTethers}
              canvasContainerRef={canvasContainerRef}
            />
          )}
        </div>

        <ExplorerPane
          doc={doc}
          nodeMap={nodeMap}
          expandedIds={expandedIds}
          selectedNodeId={selectedNodeId}
          hoveredNodeId={hoveredNodeId}
          circuitStepMap={projection.circuitStepMap}
          activeCircuitNodeIds={activeCircuitNodeIds}
          isCriticalPathActive={activeCircuit?.kind === 'critical_path'}
          tetheredTreeIds={tetheredTreeIds}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onToggleExpand={handleToggleExpand}
          onSelectNode={handleSelectNode}
          onDrillNode={handleDrillNode}
          onHoverNode={setHoveredNodeId}
          onContextMenuNode={handleContextMenuNode}
          onTreeScroll={bumpTethers}
          scrollContainerRef={explorerScrollRef}
        />
      </main>

      {/* Altium OutJob Full-Viewport Vector Tethers (Mirrored from Right Sitemap -> Schematic) */}
      <TetherOverlay
        enabled={tethersEnabled && viewMode !== 'list' && hologramState.mode !== 'open'}
        accent={activeCircuit?.kind === 'critical_path' ? 'critical' : 'signal'}
        specs={tetherSpecs}
        nodeMap={nodeMap}
        explorerScrollRef={explorerScrollRef}
        canvasContainerRef={canvasContainerRef}
        revision={tetherRev}
      />

      {/* Right-Click Node Context Menu */}
      {contextMenu && (
        <NodeContextMenu
          doc={doc}
          extras={BUNDLED_EXTRAS}
          nodeMap={nodeMap}
          node={contextMenu.node}
          x={contextMenu.x}
          y={contextMenu.y}
          onClose={() => setContextMenu(null)}
          onSelectNode={handleSelectNode}
          onDrillNode={handleDrillNode}
          onOpenHologram={handleOpenHologram}
          onFocusInspectorSection={handleFocusInspectorSection}
          onCopyNodePack={(node) => void copyText(buildNodeContextPack(doc, node), `Agent Pack for ${node.name}`)}
        />
      )}

      {xmlModalOpen && (
        <SitemapModal doc={doc} onClose={() => setXmlModalOpen(false)} onNotify={notify} />
      )}

      {/* Keep Hologram mounted while minimized so lab sliders & physics state stay intact */}
      {hologramState.mode !== 'closed' && (
        <HologramModal
          extras={BUNDLED_EXTRAS}
          activeHologramId={hologramState.id}
          activePreset={hologramState.preset}
          focusedConceptId={hologramState.conceptId}
          hidden={hologramState.mode === 'minimized'}
          onSelectHologram={(id) =>
            setHologramState({
              mode: 'open',
              id,
              conceptId: undefined,
              preset: undefined,
              peekingConceptName: undefined,
            })
          }
          onJumpToConcept={handleJumpFromHologram}
          onMinimize={handleMinimizeHologram}
          onClose={handleCloseHologram}
        />
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
