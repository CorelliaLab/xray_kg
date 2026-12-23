import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Copy,
  CornerDownRight,
  Crosshair,
  ExternalLink,
  FolderInput,
  GitMerge,
  Link2,
  Sparkles,
} from 'lucide-react';
import type { HologramDef, HologramId, KGExtras, XRayDocument, XRayNode } from '../types/xray';
import { canDrillInto, isDescendantOrSelf } from '../engine/graphView';
import { openMarkdownInNewTab } from '../engine/markdownTab';
import { resolveConceptId } from './InspectorPane';

interface NodeContextMenuProps {
  doc: XRayDocument;
  extras: KGExtras;
  nodeMap: Map<string, XRayNode>;
  node: XRayNode;
  x: number;
  y: number;
  onClose: () => void;
  onSelectNode: (id: string) => void;
  onDrillNode: (id: string) => void;
  onOpenHologram: (hologramId: HologramId, conceptId?: string, preset?: string) => void;
  onFocusInspectorSection: (nodeId: string, section: 'joints' | 'sources') => void;
  onCopyNodePack: (node: XRayNode) => void;
}

export const NodeContextMenu: React.FC<NodeContextMenuProps> = ({
  doc,
  extras,
  nodeMap,
  node,
  x,
  y,
  onClose,
  onSelectNode,
  onDrillNode,
  onOpenHologram,
  onFocusInspectorSection,
  onCopyNodePack,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y });
  const [expandedPanel, setExpandedPanel] = useState<'joints' | 'sources' | null>(null);

  const conceptId = resolveConceptId(node);
  const conceptExtra = conceptId ? extras.concepts[conceptId] ?? null : null;
  const linkedHologram: HologramDef | null =
    conceptExtra?.hologramId
      ? extras.holograms.find((h) => h.id === conceptExtra.hologramId) ?? null
      : null;
  const primarySources = conceptExtra?.primarySources ?? [];
  const drillable = canDrillInto(node, nodeMap) && node.kind !== 'workspace';
  const sourceText = node.filePath ? doc.sources[node.filePath] : undefined;

  const { prereqJoints, unlocksJoints } = useMemo(() => {
    const prereqMap = new Map<string, { other: XRayNode; weight: number }>();
    const unlocksMap = new Map<string, { other: XRayNode; weight: number }>();

    for (const e of doc.edges) {
      const srcIn = isDescendantOrSelf(e.source, node.id, nodeMap);
      const dstIn = isDescendantOrSelf(e.target, node.id, nodeMap);
      if (srcIn && !dstIn) {
        const prereq = nodeMap.get(e.target);
        if (prereq) {
          const prev = prereqMap.get(prereq.id);
          if (prev) prev.weight += e.weight;
          else prereqMap.set(prereq.id, { other: prereq, weight: e.weight });
        }
      } else if (!srcIn && dstIn) {
        const parent = nodeMap.get(e.source);
        if (parent) {
          const prev = unlocksMap.get(parent.id);
          if (prev) prev.weight += e.weight;
          else unlocksMap.set(parent.id, { other: parent, weight: e.weight });
        }
      }
    }

    return {
      prereqJoints: Array.from(prereqMap.values()).sort((a, b) => b.weight - a.weight),
      unlocksJoints: Array.from(unlocksMap.values()).sort((a, b) => b.weight - a.weight),
    };
  }, [doc.edges, node.id, nodeMap]);

  const totalJoints = prereqJoints.length + unlocksJoints.length;

  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const margin = 12;
    const clampedLeft = Math.max(margin, Math.min(x, window.innerWidth - rect.width - margin));
    const clampedTop = Math.max(margin, Math.min(y, window.innerHeight - rect.height - margin));
    setPos({ left: clampedLeft, top: clampedTop });
  }, [x, y, expandedPanel]);

  useEffect(() => {
    const handlePointerDown = (ev: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(ev.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.stopPropagation();
        onClose();
      }
    };
    const handleScroll = () => onClose();

    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('resize', handleScroll);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('resize', handleScroll);
    };
  }, [onClose]);

  const subtitle = (() => {
    if (node.tags.includes('horizon')) return 'L0 · Horizon';
    if (node.tags.includes('familiar-leaf')) return 'L4 · Familiar BSEE Leaf';
    if (node.tags.includes('rusty-review')) return 'L3 · Rusty Review';
    const layerTag = node.tags.find((t) => t.startsWith('layer:'));
    if (layerTag) return `L${layerTag.slice(6)} · Concept`;
    return node.kind;
  })();

  return (
    <div
      ref={menuRef}
      id="node-context-menu"
      className="ctx-menu"
      role="menu"
      aria-label={`Actions for ${node.name}`}
      style={{ left: pos.left, top: pos.top }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="ctx-header">
        <div className="ctx-title">{node.name}</div>
        <div className="ctx-sub">
          <span>{subtitle}</span>
          {node.isDominator && <span className="ctx-pill-dom">SPINE</span>}
        </div>
      </div>

      <div className="ctx-group">
        {linkedHologram && (
          <button
            id="ctx-action-hologram"
            type="button"
            role="menuitem"
            className="ctx-item ctx-item-hologram"
            onClick={() => {
              onOpenHologram(
                linkedHologram.id,
                conceptId ?? undefined,
                conceptExtra?.hologramPreset ?? undefined,
              );
              onClose();
            }}
          >
            <Sparkles size={13.5} />
            <span className="ctx-item-label">Hologram: {linkedHologram.title}</span>
          </button>
        )}

        {drillable && (
          <button
            id="ctx-action-drill"
            type="button"
            role="menuitem"
            className="ctx-item"
            onClick={() => {
              onDrillNode(node.id);
              onClose();
            }}
          >
            <FolderInput size={13.5} />
            <span className="ctx-item-label">Drill Inside</span>
            <span className="ctx-item-meta">{node.childrenIds.length}</span>
          </button>
        )}

        <button
          id="ctx-action-joints"
          type="button"
          role="menuitem"
          aria-expanded={expandedPanel === 'joints'}
          className={`ctx-item ${expandedPanel === 'joints' ? 'expanded' : ''}`}
          disabled={totalJoints === 0}
          onClick={() => setExpandedPanel((prev) => (prev === 'joints' ? null : 'joints'))}
        >
          <GitMerge size={13.5} />
          <span className="ctx-item-label">Joints</span>
          <span className="ctx-item-meta">
            ←{prereqJoints.length} · →{unlocksJoints.length}
          </span>
          {expandedPanel === 'joints' ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        </button>

        {expandedPanel === 'joints' && totalJoints > 0 && (
          <div className="ctx-drawer" role="region" aria-label="Node joints">
            {prereqJoints.length > 0 && (
              <>
                <div className="ctx-drawer-heading">Built From (Prerequisites)</div>
                {prereqJoints.slice(0, 6).map((j) => (
                  <button
                    key={`ctx-pre-${j.other.id}`}
                    type="button"
                    className="ctx-subitem"
                    onClick={() => {
                      onSelectNode(j.other.id);
                      onClose();
                    }}
                  >
                    <span className="ctx-subitem-name">← {j.other.name}</span>
                    {j.weight > 1 && <span className="ctx-item-meta">×{j.weight}</span>}
                  </button>
                ))}
              </>
            )}

            {unlocksJoints.length > 0 && (
              <>
                <div className="ctx-drawer-heading">Unlocks (Parents)</div>
                {unlocksJoints.slice(0, 6).map((j) => (
                  <button
                    key={`ctx-unl-${j.other.id}`}
                    type="button"
                    className="ctx-subitem"
                    onClick={() => {
                      onSelectNode(j.other.id);
                      onClose();
                    }}
                  >
                    <span className="ctx-subitem-name">
                      <CornerDownRight size={10.5} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                      {j.other.name}
                    </span>
                    {j.weight > 1 && <span className="ctx-item-meta">×{j.weight}</span>}
                  </button>
                ))}
              </>
            )}

            <button
              type="button"
              className="ctx-drawer-footer-btn"
              onClick={() => {
                onFocusInspectorSection(node.id, 'joints');
                onClose();
              }}
            >
              Show all joints in Inspector →
            </button>
          </div>
        )}

        <button
          id="ctx-action-sources"
          type="button"
          role="menuitem"
          aria-expanded={expandedPanel === 'sources'}
          className={`ctx-item ${expandedPanel === 'sources' ? 'expanded' : ''}`}
          disabled={primarySources.length === 0}
          onClick={() => setExpandedPanel((prev) => (prev === 'sources' ? null : 'sources'))}
        >
          <Link2 size={13.5} />
          <span className="ctx-item-label">Primary Sources</span>
          <span className="ctx-item-meta">{primarySources.length}</span>
          {expandedPanel === 'sources' ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        </button>

        {expandedPanel === 'sources' && primarySources.length > 0 && (
          <div className="ctx-drawer" role="region" aria-label="Primary sources">
            {primarySources.map((src) => (
              <a
                key={src.url + src.title}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="ctx-subitem ctx-source-link"
                onClick={onClose}
              >
                <div className="ctx-source-text">
                  <span className="ctx-source-kind">{src.kind}</span>
                  <span className="ctx-subitem-name">{src.title}</span>
                </div>
                <ExternalLink size={11.5} className="ctx-ext-icon" />
              </a>
            ))}
            <button
              type="button"
              className="ctx-drawer-footer-btn"
              onClick={() => {
                onFocusInspectorSection(node.id, 'sources');
                onClose();
              }}
            >
              Show sources in Inspector →
            </button>
          </div>
        )}
      </div>

      <div className="ctx-divider" />

      <div className="ctx-group">
        <button
          id="ctx-action-inspect"
          type="button"
          role="menuitem"
          className="ctx-item"
          onClick={() => {
            onSelectNode(node.id);
            onClose();
          }}
        >
          <Crosshair size={13.5} />
          <span className="ctx-item-label">Focus in Inspector</span>
        </button>

        {sourceText && node.filePath && (
          <button
            id="ctx-action-open-note"
            type="button"
            role="menuitem"
            className="ctx-item"
            onClick={() => {
              openMarkdownInNewTab(node.name, node.filePath!, sourceText, primarySources);
              onClose();
            }}
          >
            <ExternalLink size={13.5} />
            <span className="ctx-item-label">Open Note in New Tab</span>
          </button>
        )}

        <button
          id="ctx-action-copy-pack"
          type="button"
          role="menuitem"
          className="ctx-item"
          onClick={() => {
            onCopyNodePack(node);
            onClose();
          }}
        >
          <Copy size={13.5} />
          <span className="ctx-item-label">Copy Agent Pack</span>
        </button>
      </div>
    </div>
  );
};
