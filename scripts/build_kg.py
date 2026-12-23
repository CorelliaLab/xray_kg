"""Deterministically compile the Proxima VIII BSEE Knowledge Graph into X-Ray IR v1 JSON + XML + companion extras."""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "python" / "src"))

from xray.extractors.kg_markdown import analyze_kg_directory
from xray.serialize import to_json, to_xml


def build_extras_payload(kg_dir: Path) -> str:
    """Emit deterministic companion metadata (holograms + primary source links) keyed by concept/file/node ID."""
    manifest = json.loads((kg_dir / "graph_manifest.json").read_text(encoding="utf-8"))
    concepts_meta: dict[str, dict] = {}
    for c in manifest["concepts"]:
        cid = c["id"]
        entry = {
            "id": cid,
            "name": c["name"],
            "layer": c["layer"],
            "status": c["status"],
            "hologramId": c.get("hologramId"),
            "hologramPreset": c.get("hologramPreset"),
            "primarySources": c.get("primarySources", []),
            "mergedFrom": c.get("mergedFrom", []),
            "filePath": c["file"],
        }
        concepts_meta[cid] = entry

    payload = {
        "holograms": manifest.get("holograms", []),
        "concepts": concepts_meta,
    }
    return json.dumps(payload, indent=2, ensure_ascii=False, sort_keys=True) + "\n"


def main() -> None:
    kg_dir = ROOT / "kg"
    doc = analyze_kg_directory(kg_dir)

    json_text = to_json(doc)
    xml_text = to_xml(doc)
    extras_text = build_extras_payload(kg_dir)

    targets = [
        ROOT / "web" / "src" / "demos",
        ROOT / "web" / "public" / "demos",
    ]
    for out_dir in targets:
        out_dir.mkdir(parents=True, exist_ok=True)
        (out_dir / "proxima_viii_kg.xray.json").write_text(json_text, encoding="utf-8")
        (out_dir / "proxima_viii_kg.xray.xml").write_text(xml_text, encoding="utf-8")
        (out_dir / "proxima_viii_extras.json").write_text(extras_text, encoding="utf-8")

    print(
        f"Built proxima_viii_kg: {doc.meta.stats.files} concepts, "
        f"{doc.meta.stats.nodes} nodes, {doc.meta.stats.edges} edges, "
        f"{doc.meta.stats.circuits} paths + companion hologram/source extras"
    )


if __name__ == "__main__":
    main()
