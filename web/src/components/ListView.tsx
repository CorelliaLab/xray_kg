import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, FolderInput } from 'lucide-react';
import type { XRayDocument, XRayNode } from '../types/xray';
import { canDrillInto } from '../engine/graphView';

interface ListViewProps {
  doc: XRayDocument;
  nodeMap: Map<string, XRayNode>;
  selectedNodeId: string | null;
  onSelectNode: (id: string) => void;
  onDrillAndShowGraph: (id: string) => void;
}

type SortKey = 'name' | 'kind' | 'role' | 'fanIn' | 'fanOut' | 'pagerank' | 'betweenness' | 'depth' | 'circuitCount' | 'loc';
type KindFilter = 'all' | 'file' | 'type' | 'callable' | 'package';

export const ListView: React.FC<ListViewProps> = ({
  doc,
  nodeMap,
  selectedNodeId,
  onSelectNode,
  onDrillAndShowGraph,
}) => {
  const [sortKey, setSortKey] = useState<SortKey>('pagerank');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [kindFilter, setKindFilter] = useState<KindFilter>('file');

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'name' || key === 'depth' ? 'asc' : 'desc');
    }
  };

  const rows = useMemo(() => {
    const base = doc.nodes.filter((n) => {
      if (n.kind === 'workspace') return false;
      if (kindFilter === 'all') return true;
      return n.kind === kindFilter;
    });
    return [...base].sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'name':
          cmp = a.name.localeCompare(b.name);
          break;
        case 'kind':
          cmp = a.kind.localeCompare(b.kind);
          break;
        case 'role':
          cmp = a.role.localeCompare(b.role);
          break;
        default:
          cmp = (a.metrics[sortKey] ?? 0) - (b.metrics[sortKey] ?? 0);
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [doc.nodes, kindFilter, sortKey, sortDir]);

  const sortIcon = (key: SortKey) => {
    if (sortKey !== key) return null;
    return sortDir === 'asc' ? <ArrowUp size={11} style={{ marginLeft: 3 }} /> : <ArrowDown size={11} style={{ marginLeft: 3 }} />;
  };

  return (
    <div className="list-view-wrap">
      <div className="list-view-header">
        <div>
          <h2 className="list-view-title">Structural Metrics Table</h2>
          <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
            Sort by Centrality to find load-bearing bones, or Hinge (Betweenness) to find architectural choke-points.
          </span>
        </div>

        <div className="segmented" role="group" aria-label="Filter node stratum">
          {(['file', 'callable', 'type', 'package', 'all'] as KindFilter[]).map((f) => (
            <button
              key={f}
              type="button"
              className={`seg-btn ${kindFilter === f ? 'active' : ''}`}
              onClick={() => setKindFilter(f)}
            >
              {f === 'all' ? 'All Bones' : f === 'file' ? 'Files' : f === 'callable' ? 'Callables' : f === 'type' ? 'Types' : 'Packages'}
            </button>
          ))}
        </div>
      </div>

      <table className="metric-table">
        <thead>
          <tr>
            <th onClick={() => handleSort('name')}>Component {sortIcon('name')}</th>
            <th onClick={() => handleSort('role')}>Role {sortIcon('role')}</th>
            <th className="num" onClick={() => handleSort('pagerank')}>Centrality {sortIcon('pagerank')}</th>
            <th className="num" onClick={() => handleSort('betweenness')}>Hinge {sortIcon('betweenness')}</th>
            <th className="num" onClick={() => handleSort('fanIn')}>Fan-In {sortIcon('fanIn')}</th>
            <th className="num" onClick={() => handleSort('fanOut')}>Fan-Out {sortIcon('fanOut')}</th>
            <th className="num" onClick={() => handleSort('depth')}>Depth {sortIcon('depth')}</th>
            <th className="num" onClick={() => handleSort('circuitCount')}>Circuits {sortIcon('circuitCount')}</th>
            <th className="num" onClick={() => handleSort('loc')}>LOC {sortIcon('loc')}</th>
            <th style={{ width: 64 }}></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((node) => {
            const drillable = canDrillInto(node, nodeMap);
            return (
              <tr
                key={node.id}
                className={selectedNodeId === node.id ? 'selected' : ''}
                onClick={() => onSelectNode(node.id)}
              >
                <td>
                  <div className="table-name-cell">
                    <span className="table-name-main">{node.name}</span>
                    <span className="table-name-sub">{node.qualifiedName}</span>
                  </div>
                </td>
                <td>
                  <span className={`pill-tag role-${node.role}`}>{node.role}</span>
                  {node.isDominator && (
                    <span className="pill-tag dom-tag" style={{ marginLeft: 4 }}>
                      spine
                    </span>
                  )}
                </td>
                <td className="num">{Math.round(node.metrics.pagerank * 100)}</td>
                <td className="num">{Math.round(node.metrics.betweenness * 100)}</td>
                <td className="num">{node.metrics.fanIn}</td>
                <td className="num">{node.metrics.fanOut}</td>
                <td className="num">{node.metrics.depth >= 0 ? node.metrics.depth : '—'}</td>
                <td className="num">{node.metrics.circuitCount}</td>
                <td className="num">{node.metrics.loc}</td>
                <td>
                  {drillable && (
                    <button
                      type="button"
                      className="tool-btn"
                      style={{ height: 24, padding: '0 7px', fontSize: 11 }}
                      title="Open inside Graph view"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDrillAndShowGraph(node.id);
                      }}
                    >
                      <FolderInput size={12} />
                      Drill
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
