import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Home, Route, Sparkles, X } from 'lucide-react';
import type {
  GhostPortNode,
  HologramId,
  KGExtras,
  ViewEdge,
  ViewMode,
  XRayDocument,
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
import { TopBar } from './components/TopBar';
import { ExplorerPane } from './components/ExplorerPane';
import { GraphCanvas } from './components/GraphCanvas';
import { ListView } from './components/ListView';
import { InspectorPane } from './components/InspectorPane';
import { TetherOverlay, type TetherSpec } from './components/TetherOverlay';
import { SitemapModal } from './components/SitemapModal';
import { HologramModal } from './components/HologramModal';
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

  // Interactive Instrument Toggles
  const [tethersEnabled, setTethersEnabled] = useState<boolean>(true);
  const [highlightDominators, setHighlightDominators] = useState<boolean>(true);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals & Hologram Studio State
  const [xmlModalOpen, setXmlModalOpen] = useState(false);
  const [hologramState, setHologramState] = useState<{
    open: boolean;
    id: HologramId;
    conceptId?: string;
    preset?: string;
  }>({
    open: false,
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

  // Keyboard shortcuts: T (Tethers), D (Dominator Spine), Escape (Close modals / Clear path)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 't' || e.key === 'T') {
        setTethersEnabled((prev) => !prev);
      } else if (e.key === 'd' || e.key === 'D') {
        setHighlightDominators((prev) => !prev);
      } else if (e.key === 'Escape') {
        if (hologramState.open) setHologramState((prev) => ({ ...prev, open: false }));
        else if (xmlModalOpen) setXmlModalOpen(false);
        else if (isolateCircuit) setIsolateCircuit(false);
        else if (activeCircuitId) setActiveCircuitId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hologramState.open, xmlModalOpen, isolateCircuit, activeCircuitId]);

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

  const handleDrillNode = useCallback(
    (id: string) => {
      const target = nodeMap.get(id);
      if (!target || !canDrillInto(target, nodeMap)) return;
      setIsolateCircuit(false);
      setPane('map');
      setScopeId(id);
      setSelectedNodeId(id);
      setSelectedEdge(null);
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
      setHologramState({ open: true, id: hologramId, conceptId, preset });
    },
    [],
  );

  const handleJumpFromHologram = useCallback(
    (conceptId: string) => {
      setHologramState((prev) => ({ ...prev, open: false }));
      const fileId = `file:${conceptId}`;
      if (nodeMap.has(fileId)) {
        setIsolateCircuit(false);
        if (doc) setScopeId(doc.rootId);
        setRootStratum('files');
        setViewMode('schematic');
        handleSelectNode(fileId);
      }
    },
    [doc, handleSelectNode, nodeMap],
  );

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
          badge: '→',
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

  return (
    <div className="xray-shell">
      <TopBar
        doc={doc}
        viewMode={viewMode}
        tethersEnabled={tethersEnabled}
        highlightDominators={highlightDominators}
        hologramCount={BUNDLED_EXTRAS.holograms.length}
        onChangeViewMode={setViewMode}
        onToggleTethers={() => setTethersEnabled((prev) => !prev)}
        onToggleDominators={() => setHighlightDominators((prev) => !prev)}
        onOpenXmlModal={() => setXmlModalOpen(true)}
        onOpenHolograms={() => {
          // Open the Hologram tied to the currently selected concept if available!
          const cid = selectedNode?.id.startsWith('file:')
            ? selectedNode.id.slice(5)
            : selectedNode?.id.startsWith('concept:')
              ? selectedNode.id.slice(8)
              : undefined;
          const extra = cid ? BUNDLED_EXTRAS.concepts[cid] : undefined;
          setHologramState({
            open: true,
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
        {['index', 'map', 'inspector'].map((x) => (
          <button key={x} className={'tool-btn ' + (x === pane ? 'active' : '')} onClick={() => setPane(x)}>
            {x}
          </button>
        ))}
      </div>

      <main className={`workspace-grid pane-${pane} ${viewMode === 'list' ? 'list-mode' : ''}`}>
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
          onTreeScroll={bumpTethers}
          scrollContainerRef={explorerScrollRef}
        />

        <div className="study-map study-map-full">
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

        <InspectorPane
          doc={doc}
          extras={BUNDLED_EXTRAS}
          nodeMap={nodeMap}
          selectedNode={selectedNode}
          selectedEdge={selectedEdge}
          activeCircuit={activeCircuit}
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
      </main>

      {/* Altium OutJob Full-Viewport Vector Tethers */}
      <TetherOverlay
        enabled={tethersEnabled && viewMode !== 'list' && !hologramState.open}
        accent={activeCircuit?.kind === 'critical_path' ? 'critical' : 'signal'}
        specs={tetherSpecs}
        nodeMap={nodeMap}
        explorerScrollRef={explorerScrollRef}
        canvasContainerRef={canvasContainerRef}
        revision={tetherRev}
      />

      {xmlModalOpen && (
        <SitemapModal doc={doc} onClose={() => setXmlModalOpen(false)} onNotify={notify} />
      )}

      {hologramState.open && (
        <HologramModal
          extras={BUNDLED_EXTRAS}
          activeHologramId={hologramState.id}
          activePreset={hologramState.preset}
          focusedConceptId={hologramState.conceptId}
          onSelectHologram={(id) =>
            setHologramState({ open: true, id, conceptId: undefined, preset: undefined })
          }
          onJumpToConcept={handleJumpFromHologram}
          onClose={() => setHologramState((prev) => ({ ...prev, open: false }))}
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
