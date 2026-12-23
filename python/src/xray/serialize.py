"""Deterministic serializers for X-Ray IR:
1. Canonical JSON (`.xray.json`) matching `schema/xray-ir.schema.json`
2. Nested XML Sitemap Ontology (`.xray.xml`)
3. Minimal Agent Context Pack (for pointing any LLM/agent at a bone, joint, or circuit)
"""

from __future__ import annotations

import json
import xml.etree.ElementTree as ET
from xml.dom import minidom

from .ir import Circuit, Edge, Node, XRayDocument


def to_json(doc: XRayDocument, *, indent: int = 2) -> str:
    """Serialize XRayDocument to deterministic JSON."""
    return json.dumps(doc.to_dict(), indent=indent, ensure_ascii=False) + "\n"


def to_xml(doc: XRayDocument) -> str:
    """Serialize XRayDocument into a clean, nested XML Sitemap Ontology."""
    nodes_by_id = {n.id: n for n in doc.nodes}

    root_el = ET.Element(
        "xray-map",
        {
            "version": doc.version,
            "id": doc.meta.id,
            "name": doc.meta.name,
            "domain": doc.meta.domain,
            "language": doc.meta.language,
            "extractor": doc.meta.extractor,
        },
    )

    stats_el = ET.SubElement(
        root_el,
        "stats",
        {
            "files": str(doc.meta.stats.files),
            "nodes": str(doc.meta.stats.nodes),
            "edges": str(doc.meta.stats.edges),
            "circuits": str(doc.meta.stats.circuits),
            "loc": str(doc.meta.stats.loc),
        },
    )
    if doc.meta.description:
        stats_el.text = doc.meta.description

    tree_el = ET.SubElement(root_el, "sitemap")

    def build_node_el(parent_el: ET.Element, node_id: str) -> None:
        node = nodes_by_id[node_id]
        attrs = {
            "id": node.id,
            "name": node.name,
            "kind": node.kind,
            "role": node.role,
            "loc": str(node.metrics.loc),
            "fanIn": str(node.metrics.fanIn),
            "fanOut": str(node.metrics.fanOut),
            "pagerank": f"{node.metrics.pagerank:.3f}",
            "betweenness": f"{node.metrics.betweenness:.3f}",
        }
        if node.metrics.depth >= 0:
            attrs["depth"] = str(node.metrics.depth)
        if node.filePath:
            attrs["path"] = node.filePath
        if node.span:
            attrs["span"] = f"{node.span.startLine}-{node.span.endLine}"
        if node.isDominator:
            attrs["dominator"] = "true"
        if node.communityId:
            attrs["community"] = node.communityId
        if node.sccId:
            attrs["scc"] = node.sccId

        el = ET.SubElement(parent_el, "node", attrs)
        if node.signature:
            sig_el = ET.SubElement(el, "signature")
            sig_el.text = node.signature
        if node.docstring:
            doc_el = ET.SubElement(el, "summary")
            doc_el.text = node.docstring
        for child_id in node.childrenIds:
            if child_id in nodes_by_id:
                build_node_el(el, child_id)

    if doc.rootId in nodes_by_id:
        build_node_el(tree_el, doc.rootId)

    edges_el = ET.SubElement(root_el, "joints")
    for e in doc.edges:
        e_attrs = {
            "id": e.id,
            "src": e.source,
            "dst": e.target,
            "kind": e.kind,
            "weight": str(e.weight),
        }
        if e.line is not None:
            e_attrs["line"] = str(e.line)
        if e.label:
            e_attrs["label"] = e.label
        ET.SubElement(edges_el, "joint", e_attrs)

    circuits_el = ET.SubElement(root_el, "circuits")
    for c in doc.circuits:
        c_el = ET.SubElement(
            circuits_el,
            "circuit",
            {
                "id": c.id,
                "name": c.name,
                "kind": c.kind,
                "entry": c.entryId,
                "score": f"{c.score:.1f}",
            },
        )
        steps_el = ET.SubElement(c_el, "actuation-sequence")
        for idx, nid in enumerate(c.nodeIds, start=1):
            ET.SubElement(
                steps_el,
                "step",
                {
                    "order": str(idx),
                    "node": nid,
                    "dominator": "true" if nid in c.dominatorIds else "false",
                    "sink": "true" if nid in c.sinkIds else "false",
                },
            )
        study_el = ET.SubElement(c_el, "walk-back-reading-order")
        for idx, nid in enumerate(c.readingOrderIds, start=1):
            ET.SubElement(study_el, "milestone", {"order": str(idx), "node": nid})

    raw_bytes = ET.tostring(root_el, encoding="utf-8")
    pretty = minidom.parseString(raw_bytes).toprettyxml(indent="  ", encoding="utf-8")
    return pretty.decode("utf-8")


def _extract_snippet(doc: XRayDocument, node: Node, max_lines: int = 40) -> str | None:
    if not node.filePath or node.filePath not in doc.sources or not node.span:
        return None
    lines = doc.sources[node.filePath].splitlines()
    start = max(0, node.span.startLine - 1)
    end = min(len(lines), node.span.endLine)
    chunk = lines[start:end]
    if len(chunk) > max_lines:
        chunk = [*chunk[:max_lines], f"... ({len(chunk) - max_lines} more lines)"]
    return "\n".join(f"{start + i + 1:>4} | {line}" for i, line in enumerate(chunk))


def build_context_pack(doc: XRayDocument, target_id: str) -> str:
    """Build a crisp, 100% deterministic Agent Context Pack for a node or circuit."""
    nodes_by_id = {n.id: n for n in doc.nodes}
    circuits_by_id = {c.id: c for c in doc.circuits}

    if target_id in circuits_by_id:
        circuit: Circuit = circuits_by_id[target_id]
        lines = [
            f'<xray-context-pack kind="circuit" id="{circuit.id}" name="{circuit.name}" repo="{doc.meta.name}">',
            "  <actuation-sequence>",
        ]
        for idx, nid in enumerate(circuit.nodeIds, start=1):
            n = nodes_by_id[nid]
            loc_ref = f"{n.filePath}:{n.span.startLine}-{n.span.endLine}" if n.filePath and n.span else ""
            dom_flag = ' dominator="true"' if nid in circuit.dominatorIds else ""
            lines.append(
                f'    <step n="{idx}" id="{n.id}" name="{n.qualifiedName}" role="{n.role}" ref="{loc_ref}"{dom_flag} />'
            )
        lines.append("  </actuation-sequence>")
        lines.append("  <walk-back-reading-order>")
        for idx, nid in enumerate(circuit.readingOrderIds, start=1):
            n = nodes_by_id[nid]
            lines.append(f'    <milestone n="{idx}" id="{n.id}" name="{n.qualifiedName}" />')
        lines.append("  </walk-back-reading-order>")
        lines.append("  <grounded-sources>")
        for nid in circuit.nodeIds[:8]:
            n = nodes_by_id[nid]
            snippet = _extract_snippet(doc, n, max_lines=24)
            if snippet:
                lines.append(f'    <source node="{n.id}" path="{n.filePath}">')
                lines.append(snippet)
                lines.append("    </source>")
        lines.append("  </grounded-sources>")
        lines.append("</xray-context-pack>")
        return "\n".join(lines)

    if target_id in nodes_by_id:
        node = nodes_by_id[target_id]
        incoming: list[Edge] = [e for e in doc.edges if e.target == target_id]
        outgoing: list[Edge] = [e for e in doc.edges if e.source == target_id]
        loc_ref = f"{node.filePath}:{node.span.startLine}-{node.span.endLine}" if node.filePath and node.span else ""
        lines = [
            f'<xray-context-pack kind="node" id="{node.id}" name="{node.qualifiedName}" role="{node.role}" ref="{loc_ref}">',
            f'  <metrics loc="{node.metrics.loc}" fanIn="{node.metrics.fanIn}" fanOut="{node.metrics.fanOut}" pagerank="{node.metrics.pagerank:.3f}" betweenness="{node.metrics.betweenness:.3f}" depth="{node.metrics.depth}" />',
            "  <incoming-joints>",
        ]
        for e in incoming[:15]:
            src_n = nodes_by_id.get(e.source)
            lines.append(
                f'    <joint kind="{e.kind}" from="{e.source}" name="{src_n.qualifiedName if src_n else e.source}" weight="{e.weight}" />'
            )
        lines.append("  </incoming-joints>")
        lines.append("  <outgoing-joints>")
        for e in outgoing[:15]:
            dst_n = nodes_by_id.get(e.target)
            lines.append(
                f'    <joint kind="{e.kind}" to="{e.target}" name="{dst_n.qualifiedName if dst_n else e.target}" weight="{e.weight}" />'
            )
        lines.append("  </outgoing-joints>")
        snippet = _extract_snippet(doc, node, max_lines=50)
        if snippet:
            lines.append(f'  <source path="{node.filePath}">')
            lines.append(snippet)
            lines.append("  </source>")
        lines.append("</xray-context-pack>")
        return "\n".join(lines)

    raise KeyError(f"Unknown node or circuit id: {target_id}")
