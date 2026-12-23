import React from 'react';
import {
  Code2,
  GitBranch,
  ScanEye,
  Share2,
  Sparkles,
  Table2,
  Workflow,
} from 'lucide-react';
import type { ViewMode, XRayDocument } from '../types/xray';

export type HologramSessionMode = 'closed' | 'open' | 'minimized';

interface TopBarProps {
  doc: XRayDocument | null;
  viewMode: ViewMode;
  hologramMode: HologramSessionMode;
  xmlModalOpen: boolean;
  tethersEnabled: boolean;
  highlightDominators: boolean;
  hologramCount: number;
  onChangeViewMode: (mode: ViewMode) => void;
  onToggleTethers: () => void;
  onToggleDominators: () => void;
  onOpenXmlModal: () => void;
  onOpenHolograms: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  doc,
  viewMode,
  hologramMode,
  xmlModalOpen,
  tethersEnabled,
  highlightDominators,
  hologramCount,
  onChangeViewMode,
  onToggleTethers,
  onToggleDominators,
  onOpenXmlModal,
  onOpenHolograms,
}) => {
  const isSchematicActive = viewMode === 'schematic' && hologramMode !== 'open' && !xmlModalOpen;
  const isListActive = viewMode === 'list' && hologramMode !== 'open' && !xmlModalOpen;
  const isHologramActive = hologramMode === 'open';
  const isHologramMinimized = hologramMode === 'minimized';
  const overlaysDimmed = viewMode === 'list';

  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <ScanEye size={16} strokeWidth={2.2} />
          </div>
          <h1 className="brand-title">X-Ray</h1>
        </div>

        {doc && (
          <span className="pane-stat" title="Knowledge map structural summary">
            {doc.meta.stats.files} concepts · {doc.meta.stats.nodes} bones · {doc.meta.stats.edges} joints
          </span>
        )}
      </div>

      {/* Primary Workspace Views: Schematic, Metrics List, Holograms, XML Sitemap */}
      <div className="topbar-center">
        <nav className="primary-views-bar" role="tablist" aria-label="Primary workspaces">
          <button
            id="mode-schematic"
            type="button"
            role="tab"
            aria-selected={isSchematicActive}
            className={`view-tab ${isSchematicActive ? 'active' : ''}`}
            onClick={() => onChangeViewMode('schematic')}
            title="ELK Layered educational schematic flowing left-to-right from Foundations → Horizon"
          >
            <Workflow size={14} />
            <span>Schematic</span>
          </button>

          <button
            id="mode-list"
            type="button"
            role="tab"
            aria-selected={isListActive}
            className={`view-tab ${isListActive ? 'active' : ''}`}
            onClick={() => onChangeViewMode('list')}
            title="Sortable structural metrics table"
          >
            <Table2 size={14} />
            <span>Metrics List</span>
          </button>

          <span className="view-tab-sep" aria-hidden="true" />

          <button
            id="open-holograms-btn"
            type="button"
            role="tab"
            aria-selected={isHologramActive}
            className={`view-tab view-tab-hologram ${isHologramActive ? 'active' : ''} ${isHologramMinimized ? 'minimized' : ''}`}
            onClick={onOpenHolograms}
            title={
              isHologramMinimized
                ? 'Resume your paused Intuition Hologram right where you left off'
                : 'Open the interactive Intuition Holograms workspace collapsing this map into 3 physical sculptures'
            }
          >
            <Sparkles size={14} />
            <span>Holograms</span>
            <span className="view-tab-count">{hologramCount}</span>
            {isHologramMinimized && <span className="view-tab-dot" aria-label="Hologram paused" />}
          </button>

          <button
            id="open-xml-btn"
            type="button"
            role="tab"
            aria-selected={xmlModalOpen}
            className={`view-tab view-tab-xml ${xmlModalOpen ? 'active' : ''}`}
            onClick={onOpenXmlModal}
            title="Inspect & export the canonical X-Ray IR v1 XML / JSON Sitemap Ontology"
          >
            <Code2 size={14} />
            <span>XML Sitemap</span>
          </button>
        </nav>
      </div>

      {/* Secondary Map Overlay Toggles */}
      <div className={`topbar-right overlays-cluster ${overlaysDimmed ? 'dimmed' : ''}`}>
        <span className="overlays-label">Overlays</span>

        <button
          id="toggle-tethers-btn"
          type="button"
          className={`overlay-toggle ${tethersEnabled ? 'active-signal' : ''}`}
          onClick={onToggleTethers}
          title="Toggle Altium-style numbered leader arrows linking Sitemap concepts to Schematic nodes (Hotkey: T)"
        >
          <Share2 size={12.5} />
          Tethers
          <span className="kbd">T</span>
        </button>

        <button
          id="toggle-dominators-btn"
          type="button"
          className={`overlay-toggle ${highlightDominators ? 'active-dominator' : ''}`}
          onClick={onToggleDominators}
          title="Highlight mandatory Dominator Spine choke-points (Hotkey: D)"
        >
          <GitBranch size={12.5} />
          Spine
          <span className="kbd">D</span>
        </button>
      </div>
    </header>
  );
};
