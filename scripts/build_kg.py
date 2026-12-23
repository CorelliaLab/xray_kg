"""Deterministically compile the Proxima VIII BSEE Knowledge Graph into X-Ray IR v1 JSON + XML."""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "python" / "src"))

from xray.extractors.kg_markdown import analyze_kg_directory
from xray.serialize import to_json, to_xml


def main() -> None:
    kg_dir = ROOT / "kg"
    doc = analyze_kg_directory(kg_dir)

    json_text = to_json(doc)
    xml_text = to_xml(doc)

    targets = [
        ROOT / "web" / "src" / "demos",
        ROOT / "web" / "public" / "demos",
    ]
    for out_dir in targets:
        out_dir.mkdir(parents=True, exist_ok=True)
        (out_dir / "proxima_viii_kg.xray.json").write_text(json_text, encoding="utf-8")
        (out_dir / "proxima_viii_kg.xray.xml").write_text(xml_text, encoding="utf-8")

    print(
        f"Built proxima_viii_kg: {doc.meta.stats.files} concepts, "
        f"{doc.meta.stats.nodes} nodes, {doc.meta.stats.edges} edges, "
        f"{doc.meta.stats.circuits} paths"
    )
    nmap = {n.id: n for n in doc.nodes}
    for c in doc.circuits:
        tag = "[CRITICAL PATH]" if c.kind == "critical_path" else "[CIRCUIT]"
        print(
            f"  {tag} {c.id} ({c.name}): {len(c.nodeIds)} concepts, "
            f"{len(c.dominatorIds)} spine/doms, {len(c.sinkIds)} leaves"
        )
        if c.kind == "critical_path":
            print("    Bottom-up study order:")
            for i, nid in enumerate(c.readingOrderIds, start=1):
                n = nmap[nid]
                role_lbl = (
                    "HORIZON"
                    if nid == c.entryId
                    else "LEAF"
                    if nid in c.sinkIds
                    else "SPINE"
                    if nid in c.dominatorIds
                    else "STEP"
                )
                print(f"      {i:2d}. {n.name} [{role_lbl}] (depth={n.metrics.depth})")


if __name__ == "__main__":
    main()
