import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Home, Route, Sparkles, X } from 'lucide-react';
import type { DemoEntry, GhostPortNode, ViewEdge, ViewMode, XRayDocument } from './types/xray';
import {
  buildNodeMap,
  canDrillInto,
  getAncestors,
  liftNodeToVisible,
  projectScopeGraph,
} from './engine/graphView';
import {
  computeConstellationLayout,
  computeSchematicLayout,
  type GraphLayoutResult,
} from './engine/layout';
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
import { DropModal } from './components/DropModal';
import proximaKg from './demos/proxima_viii_kg.xray.json';

const BUNDLED_DEMOS: Record<string, XRayDocument> = {
  proxima_viii_kg: proximaKg as unknown as XRayDocument,
};
const DEMOS: DemoEntry[] = [
  {
    slug: 'proxima_viii_kg',
    label: 'Proxima VIII · BSEE Map',
    tagline: '4-layer prerequisite DAG + Layer 3 Critical Path (BSEE Twin)',
    url: './demos/proxima_viii_kg.xray.json',
    xmlUrl: './demos/proxima_viii_kg.xray.xml',
  },
];

export default function App() {
  const [pane, setPane] = useState('map');
  const [activeDemoSlug, setActiveDemoSlug] = useState<string>(DEMOS[0].slug);
  const [customName, setCustomName] = useState<string | null>(null);
  const [doc, setDoc] = useState<XRayDocument | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Navigation & View State
  const [viewMode, setViewMode] = useState<ViewMode>('constellation');
  const [rootStratum, setRootStratum] = useState<'files' | 'packages'>('files');
  const [scopeId, setScopeId] = useState<string>('');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<ViewEdge | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [activeCircuitId, setActiveCircuitId] = useState<string | null>(null);
  const [isolateCircuit, setIsolateCircuit] = useState<boolean>(false);

  // Interactive Instrument Toggles (Tethers ON by default so visitors immediately feel Altium magic!)
  const [tethersEnabled, setTethersEnabled] = useState<boolean>(true);
  const [highlightDominators, setHighlightDominators] = useState<boolean>(true);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals & Toast
  const [xmlModalOpen, setXmlModalOpen] = useState(false);
  const [dropModalOpen, setDropModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const preIsolateModeRef = useRef<ViewMode>('constellation');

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

    // Auto-highlight the Layer 3 Critical Path when present so Layer 2 + Critical Path shine immediately!
    const critical = nextDoc.circuits.find((c) => c.kind === 'critical_path') ?? null;
    setActiveCircuitId(critical ? critical.id : null);

    // Expand all packages by default so all concepts are immediately visible in Explorer & tetherable!
    const initialExpanded = new Set<string>([nextDoc.rootId]);
    for (const n of nextDoc.nodes) {
      if (n.kind === 'package') initialExpanded.add(n.id);
    }
    setExpandedIds(initialExpanded);

    // Pre-select the Horizon target (or highest-centrality file for loaded snapshots)
    const horizonFile = nextDoc.nodes.find(
      (n) => n.kind === 'file' && n.tags.includes('horizon'),
    );
    const files = nextDoc.nodes
      .filter((n) => n.kind === 'file')
      .sort((a, b) => b.metrics.betweenness - a.metrics.betweenness || b.metrics.pagerank - a.metrics.pagerank);
    setSelectedNodeId(horizonFile?.id ?? files[0]?.id ?? nextDoc.rootId);
  }, []);

  // Load built-in demo snapshots instantaneously from bundled deterministic IR
  useEffect(() => {
    if (customName) return;
    setLoadError(null);
    const bundled = BUNDLED_DEMOS[activeDemoSlug] ?? BUNDLED_DEMOS[DEMOS[0].slug];
    if (bundled) {
      initializeDocument(bundled);
    } else {
      setLoadError(`Unknown demo snapshot: ${activeDemoSlug}`);
    }
  }, [activeDemoSlug, customName, initializeDocument]);

  // Keyboard shortcuts: T (Tethers), D (Dominator Spine), Escape (Clear circuit / close modals)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 't' || e.key === 'T') {
        setTethersEnabled((prev) => !prev);
      } else if (e.key === 'd' || e.key === 'D') {
        setHighlightDominators((prev) => !prev);
      } else if (e.key === 'Escape') {
        if (xmlModalOpen) setXmlModalOpen(false);
        else if (dropModalOpen) setDropModalOpen(false);
        else if (isolateCircuit) setIsolateCircuit(false);
        else if (activeCircuitId) setActiveCircuitId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [xmlModalOpen, dropModalOpen, isolateCircuit, activeCircuitId]);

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

  // Compute graph layout whenever projection or layout mode changes
  useEffect(() => {
    if (!projection || viewMode === 'list') return;
    let cancelled = false;
    if (viewMode === 'constellation') {
      const next = computeConstellationLayout(
        projection.visibleNodes,
        projection.edges,
        projection.ghostIn,
        projection.ghostOut,
      );
      setLayout(next);
      bumpTethers();
    } else {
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
    }
    return () => {
      cancelled = true;
    };
  }, [projection, viewMode, bumpTethers]);

  // Auto-expand tree ancestors whenever a node is selected
  const ensureTreeExpandedFor = useCallback(
    (nodeId: string) => {
      const ancestors = getAncestors(nodeId, nodeMap);
      setExpandedIds((prev) => {
        let changed = false;
        const next = new Set(prev);
        for (const anc of ancestors) {
          if (anc.id !== nodeId && !next.has(anc.id)) {
            next.add(anc.id);
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    },
    [nodeMap],
  );

  const handleSelectNode = useCallback(
    (id: string) => {
      setSelectedNodeId(id);
      setSelectedEdge(null);
      ensureTreeExpandedFor(id);
      bumpTethers();
    },
    [ensureTreeExpandedFor, bumpTethers],
  );

  const handleDrillNode = useCallback(
    (id: string) => {
      const target = nodeMap.get(id);
      if (!target || !canDrillInto(target, nodeMap)) return;
      setIsolateCircuit(false);
      setPane("map"); setScopeId(id);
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
      // Navigate to the parent container of the external node so it's front-and-center
      const parentId = target.parentId ?? doc?.rootId ?? '';
      setIsolateCircuit(false);
      setScopeId(parentId);
      setSelectedNodeId(target.id);
      setSelectedEdge(null);
      ensureTreeExpandedFor(target.id);
      bumpTethers();
    },
    [doc?.rootId, ensureTreeExpandedFor, bumpTethers],
  );

  const handleSelectCircuit = useCallback(
    (circuitId: string | null) => {
      if (!circuitId || circuitId === activeCircuitId) {
        setActiveCircuitId(null);
        setIsolateCircuit(false);
        bumpTethers();
        return;
      }
      setActiveCircuitId(circuitId);
      setSelectedEdge(null);
      const circ = doc?.circuits.find((c) => c.id === circuitId);
      if (circ) {
        setSelectedNodeId(circ.entryId);
        // Expand files/packages touched by the circuit so Altium tethers have crisp direct anchors!
        setExpandedIds((prev) => {
          const next = new Set(prev);
          for (const fid of circ.fileIds) {
            getAncestors(fid, nodeMap).forEach((a) => next.add(a.id));
          }
          return next;
        });
      }
      bumpTethers();
    },
    [activeCircuitId, doc?.circuits, nodeMap, bumpTethers],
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

  // Build Altium OutJob Tether Specs connecting Explorer rows -> Visible Canvas Nodes!
  const tetherSpecs: TetherSpec[] = useMemo(() => {
    if (!tethersEnabled || !projection || viewMode === 'list') return [];
    const visibleSet = new Set(projection.visibleNodes.map((n) => n.id));
    const specs: TetherSpec[] = [];

    // Case 1: Active Circuit -> Altium numbered green traces (1, 2, 3...) matching exact circuit steps!
    if (activeCircuit && projection.circuitStepMap.size > 0) {
      const limit = isolateCircuit ? 14 : 8;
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

    // Case 2: Selected node (+ live hover preview + up to 2 primary outgoing targets!)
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

      // Also trace top 2 strongest outgoing joints from the selected node for instant spatial grounding!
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

  // Keep the first circuit step in the explorer viewport without scrolling other panes.
  const anchor = activeCircuit ? tetherSpecs[0]?.treeNodeId : selectedNodeId;
  useEffect(()=>{
    const el=explorerScrollRef.current;
    if(!el || !anchor)return;
    const row=el.querySelector<HTMLElement>('[data-xray-tree-id="'+CSS.escape(anchor)+'"]');
    if(!row)return;
    const box=el.getBoundingClientRect(),r=row.getBoundingClientRect();
    if(r.top<box.top||r.bottom>Math.min(box.bottom,canvasContainerRef.current?.getBoundingClientRect().bottom||box.bottom)){
      el.scrollTop+=r.top-box.top-box.height*.42;
      bumpTethers();
    }
  },[anchor,activeCircuitId,isolateCircuit,viewMode,pane,bumpTethers]);
  const tetheredTreeIds = useMemo(
    () => new Set(tetherSpecs.map((s) => s.treeNodeId)),
    [tetherSpecs],
  );

  // Sync tether measurements when layout or specs settle
  useEffect(() => {
    bumpTethers();
  }, [tetherSpecs, expandedIds, bumpTethers]);

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notify(`Copied ${label} to clipboard`);
    } catch {
      notify('Could not access clipboard');
    }
  };

  if (loadError) {
    return (
      <div className="xray-shell">
        <TopBar
          demos={DEMOS}
          activeDemoSlug={activeDemoSlug}
          customName={customName}
          doc={doc}
          viewMode={viewMode}
          tethersEnabled={tethersEnabled}
          highlightDominators={highlightDominators}
          onSelectDemo={(slug) => {
            setCustomName(null);
            setLoadError(null);
            setActiveDemoSlug(slug);
          }}
          onChangeViewMode={setViewMode}
          onToggleTethers={() => setTethersEnabled((prev) => !prev)}
          onToggleDominators={() => setHighlightDominators((prev) => !prev)}
          onOpenXmlModal={() => setXmlModalOpen(true)}
          onOpenDropModal={() => setDropModalOpen(true)}
        />
        <div style={{ padding: 40, fontFamily: 'var(--font-sans)', maxWidth: 560 }}>
          <h2 style={{ marginTop: 0 }}>Could not load snapshot</h2>
          <p style={{ color: 'var(--crimson)' }}>{loadError}</p>
          <button
            type="button"
            className="tool-btn primary"
            onClick={() => {
              setLoadError(null);
              setActiveDemoSlug(DEMOS[0].slug);
            }}
          >
            Return to Proxima Demo
          </button>
        </div>
      </div>
    );
  }

  if (!doc || !projection) {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--ink-muted)',
          fontFamily: 'var(--font-mono)',
        }}
      >
        Loading deterministic X-Ray skeleton...
      </div>
    );
  }

  const selectedNode = selectedNodeId ? nodeMap.get(selectedNodeId) ?? null : null;
  const isRootScope = (scopeId || doc.rootId) === doc.rootId;

  return (
    <div className="xray-shell">
      <TopBar
        demos={DEMOS}
        activeDemoSlug={activeDemoSlug}
        customName={customName}
        doc={doc}
        viewMode={viewMode}
        tethersEnabled={tethersEnabled}
        highlightDominators={highlightDominators}
        onSelectDemo={(slug) => {
          setCustomName(null);
          setActiveDemoSlug(slug);
        }}
        onChangeViewMode={setViewMode}
        onToggleTethers={() => setTethersEnabled((prev) => !prev)}
        onToggleDominators={() => setHighlightDominators((prev) => !prev)}
        onOpenXmlModal={() => setXmlModalOpen(true)}
        onOpenDropModal={() => setDropModalOpen(true)}
      />

      {/* Sub-bar: Semantic Zoom Breadcrumbs + Automatic Information-Flow Circuits */}
      <div className="subbar">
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
                      setViewMode(preIsolateModeRef.current);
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

        <div className="circuit-strip" role="region" aria-label="Critical Path and concept circuits">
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

        <div className="study-map">
          {viewMode === 'list' ? (
            <ListView
              doc={doc}
              nodeMap={nodeMap}
              selectedNodeId={selectedNodeId}
              onSelectNode={handleSelectNode}
              onDrillAndShowGraph={(id) => {
                setViewMode('constellation');
                handleDrillNode(id);
              }}
            />
          ) : (
            <GraphCanvas
              projection={projection}
              layout={layout}
              layoutMode={viewMode}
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
                    preIsolateModeRef.current = viewMode;
                    setViewMode('schematic');
                    setExpandedIds((old) => {
                      const updated = new Set(old);
                      for (const nid of activeCircuit.nodeIds) {
                        getAncestors(nid, nodeMap).forEach((a) => updated.add(a.id));
                      }
                      return updated;
                    });
                  } else if (!next) {
                    setViewMode(preIsolateModeRef.current);
                  }
                  return next;
                });
                bumpTethers();
              }}
              onViewportChange={bumpTethers}
              canvasContainerRef={canvasContainerRef}
            />
          )}

          <div key={selectedEdge?.id ?? selectedNode?.id} className="study-note" aria-live="polite">
            {selectedEdge ? (
              <>
                <strong>
                  Prerequisite Link · closeness weight {selectedEdge.weight}× ({selectedEdge.underlyingEdges.length}{' '}
                  edge{selectedEdge.underlyingEdges.length === 1 ? '' : 's'})
                </strong>
                <p>
                  {[...new Set(selectedEdge.underlyingEdges.map((e) => e.label || e.kind))].join(' · ')}. Higher
                  closeness weight pulls nodes closer with a stiffer elastic spring in Constellation view.
                </p>
              </>
            ) : (
              selectedNode && (
                <>
                  <div className="note-heading">
                    <span className={`twin-pill status-${selectedNode.tags[0] || selectedNode.kind}`}>
                      {selectedNode.tags[0] || selectedNode.kind}
                    </span>
                    {selectedNode.tags.includes('merged-hub') && (
                      <span className="twin-pill status-merged">merged hub</span>
                    )}
                    <strong>{selectedNode.name}</strong>
                    {canDrillInto(selectedNode, nodeMap) && selectedNode.id !== scopeId && (
                      <button className="tool-btn" onClick={() => handleDrillNode(selectedNode.id)}>
                        Drill inside →
                      </button>
                    )}
                  </div>
                  <p>{selectedNode.docstring || selectedNode.signature || selectedNode.qualifiedName}</p>
                  {selectedNode.filePath?.endsWith('.md') && (
                    <small>
                      BSEE Twin note grounded in {selectedNode.filePath} · Open the right inspector for full intuition,
                      equations &amp; limits.
                    </small>
                  )}
                </>
              )
            )}
          </div>
        </div>
        <InspectorPane
          doc={doc}
          nodeMap={nodeMap}
          selectedNode={selectedNode}
          selectedEdge={selectedEdge}
          activeCircuit={activeCircuit}
          onSelectNode={handleSelectNode}
          onDrillNode={handleDrillNode}
          onSelectCircuit={handleSelectCircuit}
          onCopyNodePack={(node) => void copyText(buildNodeContextPack(doc, node), `Agent Pack for ${node.name}`)}
          onCopyEdgePack={(edge) => void copyText(buildEdgeContextPack(doc, edge), 'Joint Context Pack')}
          onCopyCircuitPack={(circ) =>
            void copyText(buildCircuitContextPack(doc, circ), `Study Path Pack for ${circ.name}`)
          }
        />
      </main>

      {/* Altium OutJob Full-Viewport Vector Tethers */}
      <TetherOverlay
        enabled={tethersEnabled && viewMode !== 'list'}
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

      {dropModalOpen && (
        <DropModal
          onLoadDocument={(nextDoc, label) => {
            setCustomName(label);
            initializeDocument(nextDoc);
          }}
          onClose={() => setDropModalOpen(false)}
          onNotify={notify}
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
