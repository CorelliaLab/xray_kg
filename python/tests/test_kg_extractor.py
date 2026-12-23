"""Deterministic tests for the Knowledge Graph Markdown extractor and Critical Path."""

from __future__ import annotations

import unittest
from pathlib import Path

from xray.extractors.kg_markdown import KGMarkdownExtractor, analyze_kg_directory
from xray.serialize import to_json, to_xml

REPO_ROOT = Path(__file__).resolve().parents[2]
KG_DIR = REPO_ROOT / "kg"


class TestKGExtractor(unittest.TestCase):
    def test_can_extract_manifest(self) -> None:
        ext = KGMarkdownExtractor()
        self.assertTrue(ext.can_extract(KG_DIR))
        self.assertTrue(ext.can_extract(KG_DIR / "graph_manifest.json"))

    def test_deterministic_json_and_xml(self) -> None:
        doc1 = analyze_kg_directory(KG_DIR)
        doc2 = analyze_kg_directory(KG_DIR)
        self.assertEqual(to_json(doc1), to_json(doc2))
        self.assertEqual(to_xml(doc1), to_xml(doc2))

    def test_structure_and_critical_path(self) -> None:
        doc = analyze_kg_directory(KG_DIR)
        self.assertEqual(doc.version, "1.0")
        self.assertEqual(doc.meta.domain, "knowledge-graph")
        self.assertEqual(doc.meta.stats.files, 32)
        self.assertGreaterEqual(len(doc.circuits), 5)

        critical = doc.circuits[0]
        self.assertEqual(critical.kind, "critical_path")
        self.assertEqual(critical.entryId, "concept:h0_can_we_let_go")
        self.assertEqual(len(critical.nodeIds), len(critical.readingOrderIds))
        # Bottom-up topological order must finish on the Horizon entrypoint
        self.assertEqual(critical.readingOrderIds[-1], critical.entryId)
        # Every prerequisite in the critical path must appear before its dependent
        edge_map = {e.id: e for e in doc.edges}
        pos = {nid: idx for idx, nid in enumerate(critical.readingOrderIds)}
        for eid in critical.edgeIds:
            e = edge_map[eid]
            self.assertLess(
                pos[e.target],
                pos[e.source],
                f"Prerequisite {e.target} should appear before dependent {e.source}",
            )

    def test_merged_hubs_have_high_fanin(self) -> None:
        doc = analyze_kg_directory(KG_DIR)
        nmap = {n.id: n for n in doc.nodes}
        self.assertGreaterEqual(nmap["concept:t2_tidal_tensor"].metrics.fanIn, 5)
        self.assertGreaterEqual(nmap["concept:b3_earnshaw_theorem"].metrics.fanIn, 3)
        self.assertGreaterEqual(nmap["concept:t2_liouville_theorem"].metrics.fanIn, 3)

    def test_hologram_and_primary_source_coverage(self) -> None:
        import json

        manifest = json.loads((KG_DIR / "graph_manifest.json").read_text(encoding="utf-8"))
        holo_ids = {h["id"] for h in manifest["holograms"]}
        self.assertEqual(holo_ids, {"breathing_saddle", "phase_space_cloud", "withdrawal_carriage"})
        for c in manifest["concepts"]:
            self.assertIn(c["hologramId"], holo_ids, f"Concept {c['id']} missing valid hologramId")
            self.assertTrue(c.get("primarySources"), f"Concept {c['id']} missing primarySources")


if __name__ == "__main__":
    unittest.main()
