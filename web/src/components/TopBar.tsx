import React from 'react';
import {
  Code2,
  GitBranch,
  Layers,
  Network,
  ScanEye,
  Share2,
  Table2,
  Upload,
  Workflow,
} from 'lucide-react';
import type { DemoEntry, ViewMode, XRayDocument } from '../types/xray';

interface TopBarProps {
  demos: DemoEntry[];
  activeDemoSlug: string;
  customName: string | null;
  doc: XRayDocument | null;
  viewMode: ViewMode;
  tethersEnabled: boolean;
  highlightDominators: boolean;
  onSelectDemo: (slug: string) => void;
  onChangeViewMode: (mode: ViewMode) => void;
  onToggleTethers: () => void;
  onToggleDominators: () => void;
  onOpenXmlModal: () => void;
  onOpenDropModal: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  demos,
  activeDemoSlug,
  customName,
  doc,
  viewMode,
  tethersEnabled,
  highlightDominators,
  onSelectDemo,
  onChangeViewMode,
  onToggleTethers,
  onToggleDominators,
  onOpenXmlModal,
  onOpenDropModal,
}) => {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <ScanEye size={16} strokeWidth={2.2} />
          </div>
          <h1 className="brand-title">
            X-Ray <span className="brand-sub">Deterministic</span>
          </h1>
        </div>

        <select
          id="dataset-selector"
          className="dataset-select"
          aria-label="Select codebase snapshot"
          value={customName ? '__custom__' : activeDemoSlug}
          onChange={(e) => {
            if (e.target.value !== '__custom__') onSelectDemo(e.target.value);
          }}
        >
          {demos.map((d) => (
            <option key={d.slug} value={d.slug}>
              {d.label}
            </option>
          ))}
          {customName && <option value="__custom__">Loaded: {customName}</option>}
        </select>

        {doc && (
          <span className="pane-stat" title="Deterministic structural summary">
            {doc.meta.stats.files} files · {doc.meta.stats.nodes} bones · {doc.meta.stats.edges} joints
          </span>
        )}
      </div>

      <div className="topbar-center">
        <div className="segmented" role="tablist" aria-label="Visualization mode">
          <button
            id="mode-constellation"
            type="button"
            role="tab"
            aria-selected={viewMode === 'constellation'}
            className={`seg-btn ${viewMode === 'constellation' ? 'active' : ''}`}
            onClick={() => onChangeViewMode('constellation')}
            title="Connected Papers–style topology constellation (size = centrality, color = depth)"
          >
            <Network size={13.5} />
            Constellation
          </button>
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
          id="toggle-tethers-btn"
          type="button"
          className={`tool-btn ${tethersEnabled ? 'active-signal' : ''}`}
          onClick={onToggleTethers}
          title="Toggle Altium-style numbered leader arrows linking Explorer files directly to Graph nodes (Hotkey: T)"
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

        <button
          id="open-drop-btn"
          type="button"
          className="tool-btn primary"
          onClick={onOpenDropModal}
          title="Load your own .xray.json or drop local Python / JS / TS files to X-Ray in-browser"
        >
          <Upload size={13.5} />
          Try Your Code
        </button>
      </div>
    </header>
  );
};
