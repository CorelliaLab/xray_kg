"""Canonical X-Ray Intermediate Representation (X-Ray IR v1).

This data model is intentionally domain-agnostic:
- Containment tree (Nodes with parentId/childrenIds) represents the Sitemap Ontology.
- Typed directed Edges represent actuation & information flow joints.
- Circuits represent automatically extracted end-to-end pathways and walk-back reading orders.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from typing import Any, Literal

NodeKind = Literal["workspace", "package", "file", "type", "callable", "state"]
NodeRole = Literal[
    "root",
    "entrypoint",
    "orchestrator",
    "hub",
    "transform",
    "sink",
    "data",
    "utility",
    "container",
]
EdgeKind = Literal[
    "CALLS",
    "IMPORTS",
    "INSTANTIATES",
    "INHERITS",
    "READS",
    "WRITES",
    "USES_TYPE",
    "DISPATCHES",
]


@dataclass
class Span:
    startLine: int
    endLine: int
    startCol: int = 0
    endCol: int = 0


@dataclass
class NodeMetrics:
    loc: int = 0
    complexity: int = 1
    fanIn: int = 0
    fanOut: int = 0
    pagerank: float = 0.0
    betweenness: float = 0.0
    depth: int = -1
    circuitCount: int = 0


@dataclass
class Node:
    id: str
    name: str
    qualifiedName: str
    kind: NodeKind
    parentId: str | None
    role: NodeRole = "container"
    childrenIds: list[str] = field(default_factory=list)
    filePath: str | None = None
    span: Span | None = None
    signature: str | None = None
    docstring: str | None = None
    decorators: list[str] = field(default_factory=list)
    tags: list[str] = field(default_factory=list)
    communityId: str | None = None
    sccId: str | None = None
    isDominator: bool = False
    metrics: NodeMetrics = field(default_factory=NodeMetrics)


@dataclass
class Edge:
    id: str
    source: str
    target: str
    kind: EdgeKind
    weight: int = 1
    line: int | None = None
    label: str | None = None


@dataclass
class Circuit:
    id: str
    name: str
    entryId: str
    sinkIds: list[str]
    nodeIds: list[str]
    edgeIds: list[str]
    dominatorIds: list[str]
    readingOrderIds: list[str]
    fileIds: list[str] = field(default_factory=list)
    score: float = 0.0
    kind: str = "flow"


@dataclass
class Community:
    id: str
    label: str
    nodeIds: list[str]


@dataclass
class SCC:
    id: str
    nodeIds: list[str]


@dataclass
class MetaStats:
    files: int = 0
    nodes: int = 0
    edges: int = 0
    circuits: int = 0
    loc: int = 0


@dataclass
class Meta:
    id: str
    name: str
    description: str
    domain: str
    language: str
    extractor: str
    stats: MetaStats = field(default_factory=MetaStats)


@dataclass
class XRayDocument:
    version: str
    meta: Meta
    rootId: str
    nodes: list[Node]
    edges: list[Edge]
    circuits: list[Circuit] = field(default_factory=list)
    communities: list[Community] = field(default_factory=list)
    sccs: list[SCC] = field(default_factory=list)
    sources: dict[str, str] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> XRayDocument:
        meta_raw = data["meta"]
        meta = Meta(
            id=meta_raw["id"],
            name=meta_raw["name"],
            description=meta_raw.get("description", ""),
            domain=meta_raw.get("domain", "software"),
            language=meta_raw.get("language", "unknown"),
            extractor=meta_raw.get("extractor", "unknown"),
            stats=MetaStats(**meta_raw.get("stats", {})),
        )
        nodes = [
            Node(
                id=n["id"],
                name=n["name"],
                qualifiedName=n.get("qualifiedName", n["name"]),
                kind=n["kind"],
                parentId=n.get("parentId"),
                role=n.get("role", "container"),
                childrenIds=list(n.get("childrenIds", [])),
                filePath=n.get("filePath"),
                span=Span(**n["span"]) if n.get("span") else None,
                signature=n.get("signature"),
                docstring=n.get("docstring"),
                decorators=list(n.get("decorators", [])),
                tags=list(n.get("tags", [])),
                communityId=n.get("communityId"),
                sccId=n.get("sccId"),
                isDominator=bool(n.get("isDominator", False)),
                metrics=NodeMetrics(**n.get("metrics", {})),
            )
            for n in data.get("nodes", [])
        ]
        edges = [Edge(**e) for e in data.get("edges", [])]
        circuits = [Circuit(**c) for c in data.get("circuits", [])]
        communities = [Community(**c) for c in data.get("communities", [])]
        sccs = [SCC(**s) for s in data.get("sccs", [])]
        return cls(
            version=data.get("version", "1.0"),
            meta=meta,
            rootId=data["rootId"],
            nodes=nodes,
            edges=edges,
            circuits=circuits,
            communities=communities,
            sccs=sccs,
            sources=dict(data.get("sources", {})),
        )
