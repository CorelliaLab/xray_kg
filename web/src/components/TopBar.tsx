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

interface TopBarProps {
  doc: XRayDocument | null;
  viewMode: ViewMode;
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
  tethersEnabled,
  highlightDominators,
  hologramCount,
  onChangeViewMode,
  onToggleTethers,
  onToggleDominators,
  onOpenXmlModal,
  onOpenHolograms,
}) => {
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

      <div className="topbar-center">
        <div className="segmented" role="tablist" aria-label="Visualization mode">
          <button
            id="mode-schematic"
            type="button"
            role="tab"
            aria-selected={viewMode === 'schematic'}
            className={`seg-btn ${viewMode === 'schematic' ? 'active' : ''}`}
            onClick={() => onChangeViewMode('schematic')}
            title="ELK Layered left-to-right orthogonal schematic"
          >
            <Workflow size={13.5} />
            Schematic
          </button>
          <button
            id="mode-list"
            type="button"
            role="tab"
            aria-selected={viewMode === 'list'}
            className={`seg-btn ${viewMode === 'list' ? 'active' : ''}`}
            onClick={() => onChangeViewMode('list')}
            title="Sortable structural metrics table"
          >
            <Table2 size={13.5} />
            Metrics List
          </button>
        </div>
      </div>

      <div className="topbar-right">
        <button
          id="open-holograms-btn"
          type="button"
          className="tool-btn hologram-trigger"
          onClick={onOpenHolograms}
          title="Open the interactive intuition holograms that collapse this knowledge map into 3 physical sculptures"
        >
          <Sparkles size={13.5} />
          Holograms ({hologramCount})
        </button>

        <button
          id="toggle-tethers-btn"
          type="button"
          className={`tool-btn ${tethersEnabled ? 'active-signal' : ''}`}
          onClick={onToggleTethers}
          title="Toggle Altium-style numbered leader arrows linking Explorer concepts directly to Schematic nodes (Hotkey: T)"
        >
          <Share2 size={13.5} />
          Tethers
          <span className="kbd">T</span>
        </button>

        <button
          id="toggle-dominators-btn"
          type="button"
          className={`tool-btn ${highlightDominators ? 'active-dominator' : ''}`}
          onClick={onToggleDominators}
          title="Highlight mandatory Dominator Spine choke-points (Hotkey: D)"
        >
          <GitBranch size={13.5} />
          Spine
          <span className="kbd">D</span>
        </button>

        <button
          id="open-xml-btn"
          type="button"
          className="tool-btn"
          onClick={onOpenXmlModal}
          title="Inspect & download the canonical XML Sitemap Ontology"
        >
          <Code2 size={13.5} />
          XML Sitemap
        </button>
      </div>
    </header>
  );
};
