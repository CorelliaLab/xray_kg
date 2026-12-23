"""Extractor plugin architecture for X-Ray.

Contributors can implement BaseExtractor for any language or domain
(TypeScript, Rust/SCIP, Go, CAD netlists, or structured research graphs)
and emit the exact same X-Ray IR.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from pathlib import Path

from ..ir import Edge, Node


@dataclass
class ExtractionResult:
    """Raw deterministic skeleton emitted by an extractor before graph analysis."""

    name: str
    domain: str
    language: str
    extractor_name: str
    root_id: str
    nodes: list[Node] = field(default_factory=list)
    edges: list[Edge] = field(default_factory=list)
    sources: dict[str, str] = field(default_factory=dict)
    description: str = ""


class BaseExtractor(ABC):
    """Protocol for all deterministic X-Ray extractors."""

    extractor_id: str = "base"
    domain: str = "software"
    language: str = "unknown"

    @abstractmethod
    def can_extract(self, target: Path) -> bool:
        """Return True if this extractor can analyze the target path."""

    @abstractmethod
    def extract(
        self,
        target: Path,
        *,
        name: str | None = None,
        include_sources: bool = True,
    ) -> ExtractionResult:
        """Parse target deterministically and return raw containment tree + edges."""
