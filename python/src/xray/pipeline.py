"""End-to-end deterministic analysis pipeline: Extract -> Analyze -> Discover Circuits -> Emit IR."""

from __future__ import annotations

import re
from pathlib import Path

from .analysis import run_structural_analysis
from .circuits import extract_circuits
from .extractors import BaseExtractor, PythonAstExtractor
from .ir import Meta, MetaStats, XRayDocument


def _slugify(value: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9]+", "_", value.strip().lower()).strip("_")
    return slug or "xray_project"


def analyze_path(
    target: str | Path,
    *,
    name: str | None = None,
    description: str | None = None,
    include_sources: bool = True,
    extractor: BaseExtractor | None = None,
) -> XRayDocument:
    """Run the 100% deterministic X-Ray pipeline on a directory or file."""
    target_path = Path(target).resolve()
    if not target_path.exists():
        raise FileNotFoundError(f"Target path does not exist: {target_path}")

    active_extractor = extractor or PythonAstExtractor()
    if not active_extractor.can_extract(target_path):
        raise ValueError(
            f"Extractor '{active_extractor.extractor_id}' found no supported source files in: {target_path}"
        )

    extracted = active_extractor.extract(
        target_path,
        name=name,
        include_sources=include_sources,
    )

    communities, sccs = run_structural_analysis(extracted.nodes, extracted.edges)
    circuits = extract_circuits(extracted.nodes, extracted.edges)

    file_nodes = [n for n in extracted.nodes if n.kind == "file"]
    total_loc = sum(n.metrics.loc for n in file_nodes)

    meta = Meta(
        id=_slugify(extracted.name),
        name=extracted.name,
        description=description or extracted.description,
        domain=extracted.domain,
        language=extracted.language,
        extractor=extracted.extractor_name,
        stats=MetaStats(
            files=len(file_nodes),
            nodes=len(extracted.nodes),
            edges=len(extracted.edges),
            circuits=len(circuits),
            loc=total_loc,
        ),
    )

    return XRayDocument(
        version="1.0",
        meta=meta,
        rootId=extracted.root_id,
        nodes=extracted.nodes,
        edges=extracted.edges,
        circuits=circuits,
        communities=communities,
        sccs=sccs,
        sources=extracted.sources,
    )
