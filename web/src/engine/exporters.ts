import type { ViewEdge, XRayCircuit, XRayDocument, XRayNode } from '../types/xray';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Deterministic client-side XML Sitemap serializer matching the Python CLI output. */
export function serializeSitemapXml(doc: XRayDocument): string {
  const nodeMap = new Map(doc.nodes.map((n) => [n.id, n]));
  const lines: string[] = [
    `<?xml version="1.0" encoding="utf-8"?>`,
    `<xray-map version="${escapeXml(doc.version)}" id="${escapeXml(doc.meta.id)}" name="${escapeXml(doc.meta.name)}" domain="${escapeXml(doc.meta.domain)}" language="${escapeXml(doc.meta.language)}" extractor="${escapeXml(doc.meta.extractor)}">`,
    `  <stats files="${doc.meta.stats.files}" nodes="${doc.meta.stats.nodes}" edges="${doc.meta.stats.edges}" circuits="${doc.meta.stats.circuits}" loc="${doc.meta.stats.loc}">${escapeXml(doc.meta.description)}</stats>`,
    `  <sitemap>`,
  ];

  function emitNode(id: string, indent: string) {
    const n = nodeMap.get(id);
    if (!n) return;
    const attrs = [
      `id="${escapeXml(n.id)}"`,
      `name="${escapeXml(n.name)}"`,
      `kind="${n.kind}"`,
      `role="${n.role}"`,
      `loc="${n.metrics.loc}"`,
      `fanIn="${n.metrics.fanIn}"`,
      `fanOut="${n.metrics.fanOut}"`,
      `pagerank="${n.metrics.pagerank.toFixed(3)}"`,
      `betweenness="${n.metrics.betweenness.toFixed(3)}"`,
    ];
    if (n.metrics.depth >= 0) attrs.push(`depth="${n.metrics.depth}"`);
    if (n.filePath) attrs.push(`path="${escapeXml(n.filePath)}"`);
    if (n.span) attrs.push(`span="${n.span.startLine}-${n.span.endLine}"`);
    if (n.isDominator) attrs.push(`dominator="true"`);

    const hasInner = Boolean(n.signature || n.docstring || n.childrenIds.length > 0);
    if (!hasInner) {
      lines.push(`${indent}<node ${attrs.join(' ')} />`);
      return;
    }
    lines.push(`${indent}<node ${attrs.join(' ')}>`);
    if (n.signature) lines.push(`${indent}  <signature>${escapeXml(n.signature)}</signature>`);
    if (n.docstring) lines.push(`${indent}  <summary>${escapeXml(n.docstring)}</summary>`);
    for (const cid of n.childrenIds) {
      emitNode(cid, `${indent}  `);
    }
    lines.push(`${indent}</node>`);
  }

  emitNode(doc.rootId, '    ');
  lines.push(`  </sitemap>`);

  lines.push(`  <joints count="${doc.edges.length}">`);
  for (const e of doc.edges) {
    const lineAttr = e.line ? ` line="${e.line}"` : '';
    lines.push(
      `    <joint id="${escapeXml(e.id)}" src="${escapeXml(e.source)}" dst="${escapeXml(e.target)}" kind="${e.kind}" weight="${e.weight}"${lineAttr} />`,
    );
  }
  lines.push(`  </joints>`);

  lines.push(`  <circuits count="${doc.circuits.length}">`);
  for (const c of doc.circuits) {
    lines.push(
      `    <circuit id="${escapeXml(c.id)}" name="${escapeXml(c.name)}" entry="${escapeXml(c.entryId)}" score="${c.score.toFixed(1)}">`,
    );
    lines.push(`      <actuation-sequence>`);
    c.nodeIds.forEach((nid, i) => {
      const dom = c.dominatorIds.includes(nid) ? ' dominator="true"' : '';
      const sink = c.sinkIds.includes(nid) ? ' sink="true"' : '';
      lines.push(`        <step order="${i + 1}" node="${escapeXml(nid)}"${dom}${sink} />`);
    });
    lines.push(`      </actuation-sequence>`);
    lines.push(`      <walk-back-reading-order>`);
    c.readingOrderIds.forEach((nid, i) => {
      lines.push(`        <milestone order="${i + 1}" node="${escapeXml(nid)}" />`);
    });
    lines.push(`      </walk-back-reading-order>`);
    lines.push(`    </circuit>`);
  }
  lines.push(`  </circuits>`);
  lines.push(`</xray-map>`);
  return lines.join('\n');
}

function getSourceSlice(doc: XRayDocument, node: XRayNode, maxLines = 36): string | null {
  if (!node.filePath || !doc.sources[node.filePath] || !node.span) return null;
  const all = doc.sources[node.filePath].split('\n');
  const start = Math.max(0, node.span.startLine - 1);
  const end = Math.min(all.length, node.span.endLine);
  const slice = all.slice(start, end);
  const trimmed = slice.length > maxLines ? [...slice.slice(0, maxLines), `... (${slice.length - maxLines} more lines)`] : slice;
  return trimmed.map((line, i) => `${String(start + i + 1).padStart(4, ' ')} | ${line}`).join('\n');
}

/** Deterministic Agent Context Pack for pointing an LLM/agent at a specific node. */
export function buildNodeContextPack(doc: XRayDocument, node: XRayNode): string {
  const nodeMap = new Map(doc.nodes.map((n) => [n.id, n]));
  const incoming = doc.edges.filter((e) => e.target === node.id).slice(0, 12);
  const outgoing = doc.edges.filter((e) => e.source === node.id).slice(0, 12);
  const ref = node.filePath && node.span ? `${node.filePath}:${node.span.startLine}-${node.span.endLine}` : '';

  const lines = [
    `<xray-context-pack kind="node" repo="${escapeXml(doc.meta.name)}" id="${escapeXml(node.id)}" name="${escapeXml(node.qualifiedName)}" role="${node.role}" ref="${escapeXml(ref)}">`,
    `  <metrics loc="${node.metrics.loc}" fanIn="${node.metrics.fanIn}" fanOut="${node.metrics.fanOut}" pagerank="${node.metrics.pagerank.toFixed(3)}" betweenness="${node.metrics.betweenness.toFixed(3)}" depth="${node.metrics.depth}" />`,
    `  <incoming-joints>`,
    ...incoming.map(
      (e) =>
        `    <joint kind="${e.kind}" from="${escapeXml(e.source)}" name="${escapeXml(nodeMap.get(e.source)?.qualifiedName ?? e.source)}" weight="${e.weight}" />`,
    ),
    `  </incoming-joints>`,
    `  <outgoing-joints>`,
    ...outgoing.map(
      (e) =>
        `    <joint kind="${e.kind}" to="${escapeXml(e.target)}" name="${escapeXml(nodeMap.get(e.target)?.qualifiedName ?? e.target)}" weight="${e.weight}" />`,
    ),
    `  </outgoing-joints>`,
  ];
  const snippet = getSourceSlice(doc, node);
  if (snippet) {
    lines.push(`  <source path="${escapeXml(node.filePath ?? '')}">`);
    lines.push(snippet);
    lines.push(`  </source>`);
  }
  lines.push(`</xray-context-pack>`);
  return lines.join('\n');
}

/** Deterministic Agent Context Pack for an edge ("joint") connecting two modules. */
export function buildEdgeContextPack(doc: XRayDocument, edge: ViewEdge): string {
  const nodeMap = new Map(doc.nodes.map((n) => [n.id, n]));
  const srcName = nodeMap.get(edge.source)?.qualifiedName ?? edge.source;
  const dstName = nodeMap.get(edge.target)?.qualifiedName ?? edge.target;
  const lines = [
    `<xray-context-pack kind="joint" repo="${escapeXml(doc.meta.name)}" from="${escapeXml(srcName)}" to="${escapeXml(dstName)}" dominantKind="${edge.dominantKind}" totalWeight="${edge.weight}">`,
    `  <underlying-tendons>`,
    ...edge.underlyingEdges.map((u) => {
      const s = nodeMap.get(u.source)?.qualifiedName ?? u.source;
      const t = nodeMap.get(u.target)?.qualifiedName ?? u.target;
      const ln = u.line ? ` line="${u.line}"` : '';
      return `    <tendon kind="${u.kind}" src="${escapeXml(s)}" dst="${escapeXml(t)}" weight="${u.weight}"${ln} />`;
    }),
    `  </underlying-tendons>`,
    `</xray-context-pack>`,
  ];
  return lines.join('\n');
}

/** Deterministic Agent Context Pack for an entire circuit + walk-back curriculum spine. */
export function buildCircuitContextPack(doc: XRayDocument, circuit: XRayCircuit): string {
  const nodeMap = new Map(doc.nodes.map((n) => [n.id, n]));
  const lines = [
    `<xray-context-pack kind="circuit" repo="${escapeXml(doc.meta.name)}" id="${escapeXml(circuit.id)}" name="${escapeXml(circuit.name)}">`,
    `  <actuation-sequence>`,
    ...circuit.nodeIds.map((nid, idx) => {
      const n = nodeMap.get(nid);
      const ref = n?.filePath && n?.span ? `${n.filePath}:${n.span.startLine}-${n.span.endLine}` : '';
      const dom = circuit.dominatorIds.includes(nid) ? ' dominator="true"' : '';
      const sink = circuit.sinkIds.includes(nid) ? ' sink="true"' : '';
      return `    <step n="${idx + 1}" id="${escapeXml(nid)}" name="${escapeXml(n?.qualifiedName ?? nid)}" ref="${escapeXml(ref)}"${dom}${sink} />`;
    }),
    `  </actuation-sequence>`,
    `  <walk-back-reading-order>`,
    ...circuit.readingOrderIds.map((nid, idx) => {
      const n = nodeMap.get(nid);
      return `    <milestone n="${idx + 1}" id="${escapeXml(nid)}" name="${escapeXml(n?.qualifiedName ?? nid)}" />`;
    }),
    `  </walk-back-reading-order>`,
    `</xray-context-pack>`,
  ];
  return lines.join('\n');
}
