"""Deterministic unit tests for the X-Ray Python analyzer, graph algorithms, and serializers."""

from __future__ import annotations

import json
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

from xray.analysis import compute_betweenness, compute_pagerank, compute_tarjan_sccs
from xray.pipeline import analyze_path
from xray.serialize import build_context_pack, to_json, to_xml

REPO_ROOT = Path(__file__).resolve().parents[2]
XRAY_SRC_DIR = REPO_ROOT / "python" / "src" / "xray"


class TestXRayDeterminismAndExtraction(unittest.TestCase):
    def test_byte_for_byte_determinism(self) -> None:
        doc_a = analyze_path(XRAY_SRC_DIR, name="X-Ray Engine")
        doc_b = analyze_path(XRAY_SRC_DIR, name="X-Ray Engine")
        self.assertEqual(to_json(doc_a), to_json(doc_b))
        self.assertEqual(to_xml(doc_a), to_xml(doc_b))
        self.assertGreaterEqual(len(doc_a.edges), 20)
        self.assertGreaterEqual(len(doc_a.circuits), 2)

    def test_xml_sitemap_and_context_pack(self) -> None:
        doc = analyze_path(XRAY_SRC_DIR, name="X-Ray Engine")
        xml_str = to_xml(doc)
        root = ET.fromstring(xml_str)
        self.assertEqual(root.tag, "xray-map")
        self.assertIsNotNone(root.find("sitemap"))
        self.assertIsNotNone(root.find("joints"))
        self.assertIsNotNone(root.find("circuits"))

        # Test context pack on both a circuit and a node
        c_pack = build_context_pack(doc, doc.circuits[0].id)
        self.assertIn("<xray-context-pack", c_pack)
        self.assertIn("<walk-back-reading-order>", c_pack)

        fn_node = next(n for n in doc.nodes if n.kind == "callable")
        n_pack = build_context_pack(doc, fn_node.id)
        self.assertIn(fn_node.id, n_pack)

        # JSON round-trip
        parsed = json.loads(to_json(doc))
        self.assertEqual(parsed["rootId"], doc.rootId)

    def test_graph_algorithms_exactness(self) -> None:
        # Line graph a -> b -> c -> d: b and c have highest betweenness, d has highest pagerank
        nodes = ["a", "b", "c", "d"]
        edges = [("a", "b", 1), ("b", "c", 1), ("c", "d", 1)]
        pr = compute_pagerank(nodes, edges)
        cb = compute_betweenness(nodes, edges)
        self.assertGreater(pr["d"], pr["a"])
        self.assertGreater(cb["b"], cb["a"])
        self.assertEqual(cb["a"], 0.0)
        self.assertEqual(cb["d"], 0.0)

        # Cycle a -> b -> c -> a forms 1 SCC
        sccs = compute_tarjan_sccs(nodes, [*edges, ("c", "a", 1)])
        self.assertEqual(sccs, [["a", "b", "c"]])


if __name__ == "__main__":
    unittest.main()
