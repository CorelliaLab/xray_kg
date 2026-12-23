"""X-Ray: 100% deterministic structural X-Ray for software systems."""

from .ir import (
    Circuit,
    Community,
    Edge,
    Meta,
    MetaStats,
    Node,
    NodeMetrics,
    SCC,
    Span,
    XRayDocument,
)
from .pipeline import analyze_path

__all__ = [
    "Circuit",
    "Community",
    "Edge",
    "Meta",
    "MetaStats",
    "Node",
    "NodeMetrics",
    "SCC",
    "Span",
    "XRayDocument",
    "analyze_path",
]
__version__ = "0.1.0"
