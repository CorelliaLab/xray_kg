"""Command-line interface for X-Ray (`xray scan`, `xray circuits`, `xray pack`)."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from .ir import XRayDocument
from .pipeline import analyze_path
from .serialize import build_context_pack, to_json, to_xml


def _cmd_scan(args: argparse.Namespace) -> int:
    doc = analyze_path(
        args.target,
        name=args.name,
        description=args.description,
        include_sources=not args.no_sources,
    )

    json_text = to_json(doc)
    if args.out:
        out_path = Path(args.out)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json_text, encoding="utf-8")
        print(f"[xray] wrote JSON IR -> {out_path}")
    else:
        default_out = Path(f"{doc.meta.id}.xray.json")
        default_out.write_text(json_text, encoding="utf-8")
        print(f"[xray] wrote JSON IR -> {default_out}")

    if args.xml:
        xml_path = Path(args.xml)
        xml_path.parent.mkdir(parents=True, exist_ok=True)
        xml_path.write_text(to_xml(doc), encoding="utf-8")
        print(f"[xray] wrote XML Sitemap -> {xml_path}")

    s = doc.meta.stats
    print(
        f"[xray] {doc.meta.name}: {s.files} files | {s.nodes} bones | {s.edges} joints | "
        f"{s.circuits} circuits | {len(doc.communities)} clusters | {len(doc.sccs)} feedback loops"
    )
    return 0


def _cmd_circuits(args: argparse.Namespace) -> int:
    raw = json.loads(Path(args.snapshot).read_text(encoding="utf-8"))
    doc = XRayDocument.from_dict(raw)
    nodes_by_id = {n.id: n for n in doc.nodes}

    print(f"=== X-Ray Circuits for {doc.meta.name} ({len(doc.circuits)} discovered) ===")
    for c in doc.circuits:
        print(f"\n[{c.id}] {c.name}  (score={c.score:.1f}, files={len(c.fileIds)}, steps={len(c.nodeIds)})")
        print("  Actuation Sequence:")
        for idx, nid in enumerate(c.nodeIds, start=1):
            n = nodes_by_id[nid]
            markers: list[str] = []
            if nid == c.entryId:
                markers.append("ENTRY")
            if nid in c.dominatorIds and nid != c.entryId:
                markers.append("DOMINATOR")
            if nid in c.sinkIds:
                markers.append("SINK")
            badge = f" [{', '.join(markers)}]" if markers else ""
            print(f"    {idx:>2}. {n.qualifiedName}{badge}")
        print("  Walk-Back Reading Order:")
        order_str = " -> ".join(nodes_by_id[nid].name for nid in c.readingOrderIds)
        print(f"    {order_str}")
    return 0


def _cmd_pack(args: argparse.Namespace) -> int:
    raw = json.loads(Path(args.snapshot).read_text(encoding="utf-8"))
    doc = XRayDocument.from_dict(raw)
    pack = build_context_pack(doc, args.target_id)
    print(pack)
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="xray",
        description="100% deterministic structural X-Ray for software repositories.",
    )
    sub = parser.add_subparsers(dest="command", required=True)

    p_scan = sub.add_parser("scan", help="Analyze a repository into .xray.json and optional .xray.xml sitemap.")
    p_scan.add_argument("target", help="Path to a Python project directory or file.")
    p_scan.add_argument("-o", "--out", help="Output path for .xray.json IR.")
    p_scan.add_argument("--xml", help="Optional output path for .xray.xml Sitemap Ontology.")
    p_scan.add_argument("--name", help="Override project display name.")
    p_scan.add_argument("--description", help="Override project description.")
    p_scan.add_argument("--no-sources", action="store_true", help="Omit embedded source files from JSON.")
    p_scan.set_defaults(func=_cmd_scan)

    p_circ = sub.add_parser("circuits", help="List auto-discovered information-flow circuits from an .xray.json.")
    p_circ.add_argument("snapshot", help="Path to a .xray.json file.")
    p_circ.set_defaults(func=_cmd_circuits)

    p_pack = sub.add_parser("pack", help="Export a deterministic Agent Context Pack for a node or circuit ID.")
    p_pack.add_argument("snapshot", help="Path to a .xray.json file.")
    p_pack.add_argument("target_id", help="Node ID (e.g. fn:...) or Circuit ID (e.g. circuit:1).")
    p_pack.set_defaults(func=_cmd_pack)

    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
