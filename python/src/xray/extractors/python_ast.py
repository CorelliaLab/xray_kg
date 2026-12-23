"""100% deterministic Python AST extractor using only the Python standard library.

Extracts:
- Containment tree: workspace -> package -> file -> type -> callable (+ shared state)
- Typed edges: IMPORTS, INHERITS, INSTANTIATES, CALLS, DISPATCHES, READS, WRITES, USES_TYPE
- Static type inference from annotations, __init__ bindings, class fields, and constructor assignments
- Exact line/column spans, signatures, docstrings, cyclomatic complexity, entrypoint & sink tags
"""

from __future__ import annotations

import ast
from collections import defaultdict
from dataclasses import dataclass, field
from pathlib import Path

from ..ir import Edge, EdgeKind, Node, NodeMetrics, Span
from .base import BaseExtractor, ExtractionResult

IGNORED_DIRS = {
    ".git",
    ".hg",
    ".svn",
    ".venv",
    "venv",
    "__pycache__",
    "node_modules",
    ".mypy_cache",
    ".pytest_cache",
    ".ruff_cache",
    "dist",
    "build",
    ".egg-info",
}

ENTRY_DECORATOR_HINTS = (
    "route",
    "get",
    "post",
    "put",
    "patch",
    "delete",
    "command",
    "cli",
    "endpoint",
    "handler",
    "task",
    "on_event",
    "subscribe",
    "app.",
    "router.",
)

SINK_CALL_HINTS = {
    "print",
    "write",
    "write_text",
    "write_bytes",
    "writelines",
    "open",
    "dump",
    "dumps",
    "save",
    "persist",
    "commit",
    "execute",
    "executemany",
    "insert",
    "update",
    "delete",
    "upsert",
    "publish",
    "emit",
    "send",
    "post",
    "put",
    "notify",
    "charge",
    "refund",
    "log",
    "info",
    "warning",
    "error",
}

DISPATCH_CALL_HINTS = {
    "subscribe",
    "register",
    "register_handler",
    "add_handler",
    "on",
    "listen",
    "bind",
    "schedule",
    "dispatch",
    "publish",
    "emit",
    "set_defaults",
}

MUTATING_METHODS = {
    "append",
    "extend",
    "insert",
    "pop",
    "remove",
    "clear",
    "update",
    "setdefault",
    "add",
    "discard",
    "put",
    "set",
    "save",
    "delete",
}


@dataclass
class _FileUnit:
    file_id: str
    rel_path: str
    module_name: str
    package_name: str
    tree: ast.Module
    source: str
    # Local top-level symbol name -> node id
    symbols: dict[str, str] = field(default_factory=dict)
    # Imported alias -> target node id (file, type, callable, or state)
    imports: dict[str, str] = field(default_factory=dict)
    # Imported file ids for fallback resolution
    imported_files: set[str] = field(default_factory=set)
    # Pending raw imports for Pass 2
    raw_imports: list[ast.Import | ast.ImportFrom] = field(default_factory=list)


def _unparse_safe(node: ast.AST | None) -> str:
    if node is None:
        return ""
    try:
        return ast.unparse(node)
    except Exception:
        return ""


def _cyclomatic_complexity(node: ast.AST) -> int:
    score = 1
    for child in ast.walk(node):
        if isinstance(
            child,
            (
                ast.If,
                ast.For,
                ast.AsyncFor,
                ast.While,
                ast.ExceptHandler,
                ast.With,
                ast.AsyncWith,
                ast.IfExp,
                ast.comprehension,
            ),
        ):
            score += 1
        elif isinstance(child, ast.BoolOp):
            score += max(1, len(child.values) - 1)
        elif hasattr(ast, "match_case") and isinstance(child, ast.match_case):
            score += 1
    return score


def _format_signature(fn: ast.FunctionDef | ast.AsyncFunctionDef) -> str:
    prefix = "async def" if isinstance(fn, ast.AsyncFunctionDef) else "def"
    args_str = _unparse_safe(fn.args)
    ret = f" -> {_unparse_safe(fn.returns)}" if fn.returns else ""
    sig = f"{prefix} {fn.name}({args_str}){ret}"
    return sig if len(sig) <= 120 else f"{prefix} {fn.name}(...){ret}"


def _first_docline(node: ast.AST) -> str | None:
    if not isinstance(node, (ast.Module, ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef)):
        return None
    doc = ast.get_docstring(node)
    if not doc:
        return None
    first = doc.strip().splitlines()[0].strip()
    return first[:180] if first else None


def _extract_type_names(annotation: ast.AST | None) -> list[str]:
    """Extract referenced type identifiers from an annotation AST."""
    if annotation is None:
        return []
    names: list[str] = []

    def visit(n: ast.AST) -> None:
        if isinstance(n, ast.Name):
            names.append(n.id)
        elif isinstance(n, ast.Attribute):
            names.append(n.attr)
        elif isinstance(n, ast.Constant) and isinstance(n.value, str):
            # Forward reference string like "Order" or "list[Order]"
            try:
                parsed = ast.parse(n.value, mode="eval").body
                visit(parsed)
            except SyntaxError:
                names.append(n.value)
        elif isinstance(n, ast.Subscript):
            visit(n.value)
            visit(n.slice)
        elif isinstance(n, ast.Tuple):
            for elt in n.elts:
                visit(elt)
        elif isinstance(n, ast.BinOp):
            visit(n.left)
            visit(n.right)

    visit(annotation)
    return names


def _primary_type_name(annotation: ast.AST | None) -> str | None:
    """Return the most likely concrete class name from an annotation like Optional[OrderRepo]."""
    wrappers = {
        "Optional",
        "Union",
        "Annotated",
        "ClassVar",
        "Final",
        "Sequence",
        "Iterable",
        "list",
        "List",
        "dict",
        "Dict",
        "set",
        "Set",
        "tuple",
        "Tuple",
        "None",
        "Any",
        "str",
        "int",
        "float",
        "bool",
        "bytes",
    }
    for candidate in _extract_type_names(annotation):
        if candidate not in wrappers:
            return candidate
    return None


def _decorator_names(decorators: list[ast.expr]) -> list[str]:
    result: list[str] = []
    for dec in decorators:
        txt = _unparse_safe(dec)
        if txt:
            result.append(txt[:80])
    return result


class PythonAstExtractor(BaseExtractor):
    """Deterministic Python AST extractor."""

    extractor_id = "python-ast-v1"
    domain = "software"
    language = "python"

    def can_extract(self, target: Path) -> bool:
        if target.is_file():
            return target.suffix == ".py"
        if target.is_dir():
            return any(self._iter_python_files(target))
        return False

    def _iter_python_files(self, target: Path) -> list[Path]:
        if target.is_file():
            return [target] if target.suffix == ".py" else []
        found: list[Path] = []
        for path in sorted(target.rglob("*.py")):
            rel_parts = path.relative_to(target).parts
            if any(
                part in IGNORED_DIRS or part.startswith(".") or part.endswith(".egg-info")
                for part in rel_parts[:-1]
            ):
                continue
            found.append(path)
        return found

    def extract(
        self,
        target: Path,
        *,
        name: str | None = None,
        include_sources: bool = True,
    ) -> ExtractionResult:
        target = target.resolve()
        base_dir = target.parent if target.is_file() else target
        py_files = self._iter_python_files(target)
        project_name = name or (target.stem if target.is_file() else target.name)

        root_id = f"ws:{project_name}"
        nodes_by_id: dict[str, Node] = {
            root_id: Node(
                id=root_id,
                name=project_name,
                qualifiedName=project_name,
                kind="workspace",
                parentId=None,
                role="root",
            )
        }
        sources: dict[str, str] = {}
        file_units: dict[str, _FileUnit] = {}
        module_to_file_id: dict[str, str] = {}
        class_methods: dict[str, dict[str, str]] = defaultdict(dict)
        class_bases: dict[str, list[str]] = defaultdict(list)
        class_base_exprs: dict[str, list[tuple[str, str]]] = defaultdict(list)
        class_field_types: dict[str, dict[str, str]] = defaultdict(dict)
        callable_return_types: dict[str, str] = {}
        state_nodes: set[str] = set()
        referenced_states: set[str] = set()

        def ensure_package(rel_dir: Path) -> str:
            parts = [p for p in rel_dir.parts if p and p != "."]
            if not parts:
                return root_id
            parent_id = root_id
            acc: list[str] = []
            for part in parts:
                acc.append(part)
                pkg_path = "/".join(acc)
                pkg_id = f"pkg:{pkg_path}"
                if pkg_id not in nodes_by_id:
                    node = Node(
                        id=pkg_id,
                        name=part,
                        qualifiedName=".".join(acc),
                        kind="package",
                        parentId=parent_id,
                        role="container",
                    )
                    nodes_by_id[pkg_id] = node
                    nodes_by_id[parent_id].childrenIds.append(pkg_id)
                parent_id = pkg_id
            return parent_id

        # ------------------------------------------------------------------
        # PASS 1: Build Containment Tree & Symbol Tables
        # ------------------------------------------------------------------
        for py_path in py_files:
            rel_path = py_path.relative_to(base_dir).as_posix()
            try:
                source = py_path.read_text(encoding="utf-8")
            except UnicodeDecodeError:
                source = py_path.read_text(encoding="latin-1")
            try:
                tree = ast.parse(source, filename=rel_path)
            except SyntaxError:
                continue

            if include_sources:
                sources[rel_path] = source

            rel_parent = py_path.relative_to(base_dir).parent
            parent_pkg_id = ensure_package(rel_parent)

            # Compute dotted module name
            stem_parts = list(py_path.relative_to(base_dir).with_suffix("").parts)
            if stem_parts and stem_parts[-1] == "__init__":
                module_name = ".".join(stem_parts[:-1]) or project_name
                package_name = module_name
            else:
                module_name = ".".join(stem_parts)
                package_name = ".".join(stem_parts[:-1])

            file_id = f"file:{rel_path}"
            loc = len(source.splitlines())
            file_node = Node(
                id=file_id,
                name=py_path.name,
                qualifiedName=module_name,
                kind="file",
                parentId=parent_pkg_id,
                role="container",
                filePath=rel_path,
                span=Span(startLine=1, endLine=max(1, loc)),
                docstring=_first_docline(tree),
                metrics=NodeMetrics(loc=loc, complexity=1),
            )
            nodes_by_id[file_id] = file_node
            nodes_by_id[parent_pkg_id].childrenIds.append(file_id)

            unit = _FileUnit(
                file_id=file_id,
                rel_path=rel_path,
                module_name=module_name,
                package_name=package_name,
                tree=tree,
                source=source,
            )
            file_units[file_id] = unit
            module_to_file_id[module_name] = file_id
            # Also register without leading "src." if present for clean imports
            if module_name.startswith("src."):
                module_to_file_id[module_name[4:]] = file_id

            for stmt in tree.body:
                if isinstance(stmt, (ast.Import, ast.ImportFrom)):
                    unit.raw_imports.append(stmt)
                elif isinstance(stmt, ast.ClassDef):
                    type_id = f"type:{rel_path}::{stmt.name}"
                    decs = _decorator_names(stmt.decorator_list)
                    tags: list[str] = []
                    if any("dataclass" in d for d in decs):
                        tags.append("dataclass")
                    end_line = getattr(stmt, "end_lineno", stmt.lineno) or stmt.lineno
                    type_node = Node(
                        id=type_id,
                        name=stmt.name,
                        qualifiedName=f"{module_name}.{stmt.name}",
                        kind="type",
                        parentId=file_id,
                        role="data" if "dataclass" in tags else "container",
                        filePath=rel_path,
                        span=Span(
                            startLine=stmt.lineno,
                            endLine=end_line,
                            startCol=stmt.col_offset,
                            endCol=getattr(stmt, "end_col_offset", 0) or 0,
                        ),
                        signature=f"class {stmt.name}({', '.join(_unparse_safe(b) for b in stmt.bases)})"
                        if stmt.bases
                        else f"class {stmt.name}",
                        docstring=_first_docline(stmt),
                        decorators=decs,
                        tags=tags,
                        metrics=NodeMetrics(
                            loc=max(1, end_line - stmt.lineno + 1),
                            complexity=_cyclomatic_complexity(stmt),
                        ),
                    )
                    nodes_by_id[type_id] = type_node
                    file_node.childrenIds.append(type_id)
                    unit.symbols[stmt.name] = type_id

                    for base in stmt.bases:
                        base_name = _unparse_safe(base)
                        if base_name:
                            class_base_exprs[type_id].append((file_id, base_name))

                    # Inspect class body: annotated fields & methods
                    for item in stmt.body:
                        if isinstance(item, ast.AnnAssign) and isinstance(item.target, ast.Name):
                            tname = _primary_type_name(item.annotation)
                            if tname:
                                class_field_types[type_id][item.target.id] = tname
                        elif isinstance(item, (ast.FunctionDef, ast.AsyncFunctionDef)):
                            fn_id = f"fn:{rel_path}::{stmt.name}.{item.name}"
                            fn_node = self._make_callable_node(
                                fn_id=fn_id,
                                fn_ast=item,
                                qualified_name=f"{module_name}.{stmt.name}.{item.name}",
                                parent_id=type_id,
                                rel_path=rel_path,
                            )
                            nodes_by_id[fn_id] = fn_node
                            type_node.childrenIds.append(fn_id)
                            class_methods[type_id][item.name] = fn_id
                            ret_t = _primary_type_name(item.returns)
                            if ret_t:
                                callable_return_types[fn_id] = ret_t

                            if item.name == "__init__":
                                # Capture constructor parameter types -> self.<attr>
                                param_types: dict[str, str] = {}
                                all_args = (
                                    list(item.args.posonlyargs)
                                    + list(item.args.args)
                                    + list(item.args.kwonlyargs)
                                )
                                for arg in all_args:
                                    tname = _primary_type_name(arg.annotation)
                                    if tname:
                                        param_types[arg.arg] = tname
                                for init_stmt in ast.walk(item):
                                    if isinstance(init_stmt, ast.Assign):
                                        for tgt in init_stmt.targets:
                                            if (
                                                isinstance(tgt, ast.Attribute)
                                                and isinstance(tgt.value, ast.Name)
                                                and tgt.value.id == "self"
                                            ):
                                                if (
                                                    isinstance(init_stmt.value, ast.Name)
                                                    and init_stmt.value.id in param_types
                                                ):
                                                    class_field_types[type_id][tgt.attr] = (
                                                        param_types[init_stmt.value.id]
                                                    )
                                                elif isinstance(init_stmt.value, ast.Call):
                                                    callee = _unparse_safe(init_stmt.value.func)
                                                    simple = callee.split(".")[-1]
                                                    if simple and simple[0].isupper():
                                                        class_field_types[type_id][tgt.attr] = simple
                                    elif isinstance(init_stmt, ast.AnnAssign):
                                        if (
                                            isinstance(init_stmt.target, ast.Attribute)
                                            and isinstance(init_stmt.target.value, ast.Name)
                                            and init_stmt.target.value.id == "self"
                                        ):
                                            tname = _primary_type_name(init_stmt.annotation)
                                            if tname:
                                                class_field_types[type_id][
                                                    init_stmt.target.attr
                                                ] = tname

                elif isinstance(stmt, (ast.FunctionDef, ast.AsyncFunctionDef)):
                    fn_id = f"fn:{rel_path}::{stmt.name}"
                    fn_node = self._make_callable_node(
                        fn_id=fn_id,
                        fn_ast=stmt,
                        qualified_name=f"{module_name}.{stmt.name}",
                        parent_id=file_id,
                        rel_path=rel_path,
                    )
                    nodes_by_id[fn_id] = fn_node
                    file_node.childrenIds.append(fn_id)
                    unit.symbols[stmt.name] = fn_id
                    ret_t = _primary_type_name(stmt.returns)
                    if ret_t:
                        callable_return_types[fn_id] = ret_t

                elif isinstance(stmt, (ast.Assign, ast.AnnAssign)):
                    # Top-level module state (constants, registries, tables, singletons)
                    targets: list[str] = []
                    if isinstance(stmt, ast.Assign):
                        for t in stmt.targets:
                            if isinstance(t, ast.Name):
                                targets.append(t.id)
                    elif isinstance(stmt, ast.AnnAssign) and isinstance(stmt.target, ast.Name):
                        targets.append(stmt.target.id)
                    for var_name in targets:
                        if var_name.startswith("__") and var_name.endswith("__"):
                            continue
                        state_id = f"state:{rel_path}::{var_name}"
                        if state_id in nodes_by_id:
                            continue
                        end_line = getattr(stmt, "end_lineno", stmt.lineno) or stmt.lineno
                        st_node = Node(
                            id=state_id,
                            name=var_name,
                            qualifiedName=f"{module_name}.{var_name}",
                            kind="state",
                            parentId=file_id,
                            role="data",
                            filePath=rel_path,
                            span=Span(startLine=stmt.lineno, endLine=end_line),
                            signature=_unparse_safe(stmt)[:100],
                            metrics=NodeMetrics(loc=max(1, end_line - stmt.lineno + 1)),
                        )
                        nodes_by_id[state_id] = st_node
                        file_node.childrenIds.append(state_id)
                        unit.symbols[var_name] = state_id
                        state_nodes.add(state_id)

        # Build global symbol name index for unique fallback lookup across modules
        global_types_by_name: dict[str, list[str]] = defaultdict(list)
        global_methods_by_name: dict[str, list[str]] = defaultdict(list)
        for nid, node in nodes_by_id.items():
            if node.kind == "type":
                global_types_by_name[node.name].append(nid)
            elif node.kind == "callable" and node.parentId and node.parentId.startswith("type:"):
                global_methods_by_name[node.name].append(nid)

        # ------------------------------------------------------------------
        # PASS 2A: Resolve Imports & Inheritance
        # ------------------------------------------------------------------
        edge_map: dict[tuple[str, str, EdgeKind], Edge] = {}

        def add_edge(
            src: str,
            dst: str,
            kind: EdgeKind,
            line: int | None = None,
            label: str | None = None,
        ) -> None:
            if src == dst or src not in nodes_by_id or dst not in nodes_by_id:
                return
            key = (src, dst, kind)
            if key in edge_map:
                edge_map[key].weight += 1
            else:
                edge_map[key] = Edge(
                    id=f"e:{len(edge_map) + 1}",
                    source=src,
                    target=dst,
                    kind=kind,
                    weight=1,
                    line=line,
                    label=label,
                )

        def resolve_module_name(unit: _FileUnit, mod: str | None, level: int) -> str | None:
            if level > 0:
                pkg_parts = unit.package_name.split(".") if unit.package_name else []
                trim = level - 1
                if trim > len(pkg_parts):
                    base_parts: list[str] = []
                else:
                    base_parts = pkg_parts[: len(pkg_parts) - trim]
                if mod:
                    candidate = ".".join([*base_parts, mod])
                else:
                    candidate = ".".join(base_parts)
                return candidate or None
            return mod

        def find_module_file(mod_name: str | None) -> str | None:
            if not mod_name:
                return None
            if mod_name in module_to_file_id:
                return module_to_file_id[mod_name]
            # Try stripping leading workspace prefix if repo root was scanned
            parts = mod_name.split(".")
            for i in range(1, len(parts)):
                sub = ".".join(parts[i:])
                if sub in module_to_file_id:
                    return module_to_file_id[sub]
            return None

        for unit in file_units.values():
            for imp in unit.raw_imports:
                if isinstance(imp, ast.Import):
                    for alias in imp.names:
                        target_fid = find_module_file(alias.name)
                        if target_fid:
                            local_name = alias.asname or alias.name.split(".")[0]
                            unit.imports[local_name] = target_fid
                            unit.imported_files.add(target_fid)
                            add_edge(unit.file_id, target_fid, "IMPORTS", line=imp.lineno)
                elif isinstance(imp, ast.ImportFrom):
                    resolved_mod = resolve_module_name(unit, imp.module, imp.level)
                    target_fid = find_module_file(resolved_mod)
                    for alias in imp.names:
                        if alias.name == "*":
                            if target_fid and target_fid in file_units:
                                unit.imported_files.add(target_fid)
                                add_edge(unit.file_id, target_fid, "IMPORTS", line=imp.lineno)
                                for sname, sid in file_units[target_fid].symbols.items():
                                    if not sname.startswith("_"):
                                        unit.imports[sname] = sid
                            continue
                        local_name = alias.asname or alias.name
                        if target_fid and target_fid in file_units:
                            target_unit = file_units[target_fid]
                            unit.imported_files.add(target_fid)
                            add_edge(unit.file_id, target_fid, "IMPORTS", line=imp.lineno)
                            if alias.name in target_unit.symbols:
                                unit.imports[local_name] = target_unit.symbols[alias.name]
                            else:
                                # Maybe importing a submodule from a package
                                sub_mod = f"{resolved_mod}.{alias.name}" if resolved_mod else alias.name
                                sub_fid = find_module_file(sub_mod)
                                if sub_fid:
                                    unit.imports[local_name] = sub_fid
                                    unit.imported_files.add(sub_fid)
                                    add_edge(unit.file_id, sub_fid, "IMPORTS", line=imp.lineno)
                        else:
                            sub_mod = f"{resolved_mod}.{alias.name}" if resolved_mod else alias.name
                            sub_fid = find_module_file(sub_mod)
                            if sub_fid:
                                unit.imports[local_name] = sub_fid
                                unit.imported_files.add(sub_fid)
                                add_edge(unit.file_id, sub_fid, "IMPORTS", line=imp.lineno)

        # Follow __init__.py re-exports one hop
        for unit in file_units.values():
            for imp in unit.raw_imports:
                if isinstance(imp, ast.ImportFrom):
                    resolved_mod = resolve_module_name(unit, imp.module, imp.level)
                    target_fid = find_module_file(resolved_mod)
                    if target_fid and target_fid in file_units:
                        target_unit = file_units[target_fid]
                        for alias in imp.names:
                            local_name = alias.asname or alias.name
                            if local_name not in unit.imports and alias.name in target_unit.imports:
                                unit.imports[local_name] = target_unit.imports[alias.name]

        def resolve_symbol_in_file(unit: _FileUnit, name: str) -> str | None:
            if name in unit.symbols:
                return unit.symbols[name]
            if name in unit.imports:
                return unit.imports[name]
            # Dotted access like mod.Symbol
            if "." in name:
                head, tail = name.split(".", 1)
                head_id = unit.imports.get(head) or unit.symbols.get(head)
                if head_id and head_id in file_units:
                    return resolve_symbol_in_file(file_units[head_id], tail)
            return None

        def resolve_type_id(unit: _FileUnit, type_name: str) -> str | None:
            sym = resolve_symbol_in_file(unit, type_name)
            if sym and nodes_by_id[sym].kind == "type":
                return sym
            candidates = global_types_by_name.get(type_name, [])
            if len(candidates) == 1:
                return candidates[0]
            # Prefer one from an imported file
            for cand in candidates:
                fid = f"file:{nodes_by_id[cand].filePath}"
                if fid in unit.imported_files:
                    return cand
            return None

        # Resolve class inheritance
        for type_id, base_list in class_base_exprs.items():
            for fid, base_expr in base_list:
                unit = file_units[fid]
                base_tid = resolve_type_id(unit, base_expr.split("[")[0])
                if base_tid and base_tid != type_id:
                    class_bases[type_id].append(base_tid)
                    add_edge(type_id, base_tid, "INHERITS", line=nodes_by_id[type_id].span.startLine if nodes_by_id[type_id].span else None)

        def lookup_method_on_type(type_id: str, method_name: str, visited: set[str] | None = None) -> str | None:
            if visited is None:
                visited = set()
            if type_id in visited:
                return None
            visited.add(type_id)
            if method_name in class_methods.get(type_id, {}):
                return class_methods[type_id][method_name]
            for base_tid in class_bases.get(type_id, []):
                found = lookup_method_on_type(base_tid, method_name, visited)
                if found:
                    return found
            return None

        def lookup_field_type_on_class(type_id: str, field_name: str, unit: _FileUnit, visited: set[str] | None = None) -> str | None:
            if visited is None:
                visited = set()
            if type_id in visited:
                return None
            visited.add(type_id)
            raw = class_field_types.get(type_id, {}).get(field_name)
            if raw:
                return resolve_type_id(unit, raw)
            for base_tid in class_bases.get(type_id, []):
                found = lookup_field_type_on_class(base_tid, field_name, unit, visited)
                if found:
                    return found
            return None

        # ------------------------------------------------------------------
        # PASS 2B: Analyze Callables & Module Bodies for Actuation & Data Flow
        # ------------------------------------------------------------------
        def analyze_body(
            owner_id: str,
            body_nodes: list[ast.stmt],
            unit: _FileUnit,
            current_class_id: str | None = None,
            fn_ast: ast.FunctionDef | ast.AsyncFunctionDef | None = None,
        ) -> None:
            local_var_types: dict[str, str] = {}
            local_var_names: set[str] = set()

            # Parameter annotations -> local_var_types + USES_TYPE edges
            if fn_ast is not None:
                all_args = (
                    list(fn_ast.args.posonlyargs)
                    + list(fn_ast.args.args)
                    + list(fn_ast.args.kwonlyargs)
                )
                for arg in all_args:
                    local_var_names.add(arg.arg)
                    for tname in _extract_type_names(arg.annotation):
                        tid = resolve_type_id(unit, tname)
                        if tid:
                            add_edge(owner_id, tid, "USES_TYPE", line=fn_ast.lineno)
                    primary = _primary_type_name(arg.annotation)
                    if primary:
                        tid = resolve_type_id(unit, primary)
                        if tid:
                            local_var_types[arg.arg] = tid
                if fn_ast.returns:
                    for tname in _extract_type_names(fn_ast.returns):
                        tid = resolve_type_id(unit, tname)
                        if tid:
                            add_edge(owner_id, tid, "USES_TYPE", line=fn_ast.lineno)

            # Collect assignments for local variable type inference & state writes
            for stmt in body_nodes:
                for node in ast.walk(stmt):
                    if isinstance(node, ast.Assign):
                        rhs_type = self._infer_expr_type(
                            node.value,
                            unit,
                            local_var_types,
                            current_class_id,
                            nodes_by_id,
                            resolve_symbol_in_file,
                            resolve_type_id,
                            callable_return_types,
                            lookup_method_on_type,
                            lookup_field_type_on_class,
                        )
                        for tgt in node.targets:
                            if isinstance(tgt, ast.Name):
                                local_var_names.add(tgt.id)
                                if rhs_type:
                                    local_var_types[tgt.id] = rhs_type
                                # Check if writing to module-level state
                                st_id = unit.symbols.get(tgt.id) or unit.imports.get(tgt.id)
                                if st_id and st_id in state_nodes and owner_id != unit.file_id:
                                    add_edge(owner_id, st_id, "WRITES", line=node.lineno)
                                    referenced_states.add(st_id)
                            elif isinstance(tgt, ast.Subscript) and isinstance(tgt.value, ast.Name):
                                st_id = unit.symbols.get(tgt.value.id) or unit.imports.get(tgt.value.id)
                                if st_id and st_id in state_nodes:
                                    add_edge(owner_id, st_id, "WRITES", line=node.lineno)
                                    referenced_states.add(st_id)
                                    self._add_tag(nodes_by_id[owner_id], "state_mutation")
                    elif isinstance(node, ast.AnnAssign) and isinstance(node.target, ast.Name):
                        local_var_names.add(node.target.id)
                        primary = _primary_type_name(node.annotation)
                        if primary:
                            tid = resolve_type_id(unit, primary)
                            if tid:
                                local_var_types[node.target.id] = tid
                    elif isinstance(node, ast.AugAssign) and isinstance(node.target, ast.Name):
                        st_id = unit.symbols.get(node.target.id) or unit.imports.get(node.target.id)
                        if st_id and st_id in state_nodes:
                            add_edge(owner_id, st_id, "WRITES", line=node.lineno)
                            referenced_states.add(st_id)

            # Walk expressions for calls, dispatches, state reads/writes, and sinks
            for stmt in body_nodes:
                for node in ast.walk(stmt):
                    if isinstance(node, ast.Call):
                        self._resolve_call(
                            call=node,
                            owner_id=owner_id,
                            unit=unit,
                            current_class_id=current_class_id,
                            local_var_types=local_var_types,
                            nodes_by_id=nodes_by_id,
                            file_units=file_units,
                            state_nodes=state_nodes,
                            referenced_states=referenced_states,
                            global_methods_by_name=global_methods_by_name,
                            resolve_symbol_in_file=resolve_symbol_in_file,
                            lookup_method_on_type=lookup_method_on_type,
                            lookup_field_type_on_class=lookup_field_type_on_class,
                            add_edge=add_edge,
                        )
                    elif isinstance(node, ast.Name) and isinstance(node.ctx, ast.Load):
                        if node.id not in local_var_names:
                            st_id = unit.symbols.get(node.id) or unit.imports.get(node.id)
                            if st_id and st_id in state_nodes and owner_id != unit.file_id:
                                add_edge(owner_id, st_id, "READS", line=getattr(node, "lineno", None))
                                referenced_states.add(st_id)

        for unit in file_units.values():
            top_level_stmts: list[ast.stmt] = []
            for stmt in unit.tree.body:
                if isinstance(stmt, ast.ClassDef):
                    type_id = unit.symbols.get(stmt.name)
                    if not type_id:
                        continue
                    for item in stmt.body:
                        if isinstance(item, (ast.FunctionDef, ast.AsyncFunctionDef)):
                            fn_id = class_methods[type_id].get(item.name)
                            if fn_id:
                                analyze_body(fn_id, item.body, unit, current_class_id=type_id, fn_ast=item)
                elif isinstance(stmt, (ast.FunctionDef, ast.AsyncFunctionDef)):
                    fn_id = unit.symbols.get(stmt.name)
                    if fn_id:
                        analyze_body(fn_id, stmt.body, unit, current_class_id=None, fn_ast=stmt)
                elif isinstance(stmt, ast.If):
                    # Detect `if __name__ == "__main__":` and mark called functions as entrypoints!
                    cond = _unparse_safe(stmt.test)
                    if "__name__" in cond and "__main__" in cond:
                        self._add_tag(nodes_by_id[unit.file_id], "main_module")
                        for sub in ast.walk(stmt):
                            if isinstance(sub, ast.Call) and isinstance(sub.func, ast.Name):
                                target_id = resolve_symbol_in_file(unit, sub.func.id)
                                if target_id and target_id in nodes_by_id:
                                    self._add_tag(nodes_by_id[target_id], "main_entry")
                        top_level_stmts.append(stmt)
                    else:
                        top_level_stmts.append(stmt)
                elif not isinstance(stmt, (ast.Import, ast.ImportFrom)):
                    top_level_stmts.append(stmt)

            if top_level_stmts:
                analyze_body(unit.file_id, top_level_stmts, unit, current_class_id=None, fn_ast=None)

        # Prune unreferenced module-level state nodes so trivial constants don't clutter the X-Ray
        pruned_states = state_nodes - referenced_states
        for st_id in pruned_states:
            st_node = nodes_by_id.pop(st_id, None)
            if st_node and st_node.parentId and st_node.parentId in nodes_by_id:
                parent_children = nodes_by_id[st_node.parentId].childrenIds
                if st_id in parent_children:
                    parent_children.remove(st_id)

        # Filter edges to surviving nodes and re-index deterministically
        valid_edges = [
            e
            for e in edge_map.values()
            if e.source in nodes_by_id and e.target in nodes_by_id
        ]
        valid_edges.sort(key=lambda e: (e.source, e.target, e.kind))
        for idx, edge in enumerate(valid_edges, start=1):
            edge.id = f"e:{idx}"

        # Deterministic ordering of nodes and childrenIds
        for node in nodes_by_id.values():
            node.childrenIds.sort(
                key=lambda cid: (
                    nodes_by_id[cid].span.startLine if nodes_by_id[cid].span else 0,
                    nodes_by_id[cid].name,
                )
            )
        ordered_nodes = list(nodes_by_id.values())

        return ExtractionResult(
            name=project_name,
            domain=self.domain,
            language=self.language,
            extractor_name=self.extractor_id,
            root_id=root_id,
            nodes=ordered_nodes,
            edges=valid_edges,
            sources=sources,
            description=f"Deterministic Python AST X-Ray of {project_name}",
        )

    def _make_callable_node(
        self,
        *,
        fn_id: str,
        fn_ast: ast.FunctionDef | ast.AsyncFunctionDef,
        qualified_name: str,
        parent_id: str,
        rel_path: str,
    ) -> Node:
        end_line = getattr(fn_ast, "end_lineno", fn_ast.lineno) or fn_ast.lineno
        decs = _decorator_names(fn_ast.decorator_list)
        tags: list[str] = []
        dec_lower = " ".join(decs).lower()
        if any(h in dec_lower for h in ENTRY_DECORATOR_HINTS):
            tags.append("route_handler")
        if fn_ast.name in {"main", "run", "cli", "serve", "execute", "handle", "start"}:
            tags.append("named_entry")
        if fn_ast.name.startswith("test_"):
            tags.append("test_entry")
        return Node(
            id=fn_id,
            name=fn_ast.name,
            qualifiedName=qualified_name,
            kind="callable",
            parentId=parent_id,
            role="transform",
            filePath=rel_path,
            span=Span(
                startLine=fn_ast.lineno,
                endLine=end_line,
                startCol=fn_ast.col_offset,
                endCol=getattr(fn_ast, "end_col_offset", 0) or 0,
            ),
            signature=_format_signature(fn_ast),
            docstring=_first_docline(fn_ast),
            decorators=decs,
            tags=tags,
            metrics=NodeMetrics(
                loc=max(1, end_line - fn_ast.lineno + 1),
                complexity=_cyclomatic_complexity(fn_ast),
            ),
        )

    def _add_tag(self, node: Node, tag: str) -> None:
        if tag not in node.tags:
            node.tags.append(tag)

    def _infer_expr_type(
        self,
        expr: ast.AST,
        unit: _FileUnit,
        local_var_types: dict[str, str],
        current_class_id: str | None,
        nodes_by_id: dict[str, Node],
        resolve_symbol_in_file,
        resolve_type_id,
        callable_return_types: dict[str, str],
        lookup_method_on_type,
        lookup_field_type_on_class,
    ) -> str | None:
        if isinstance(expr, ast.Call):
            if isinstance(expr.func, ast.Name):
                sym = resolve_symbol_in_file(unit, expr.func.id)
                if sym and sym in nodes_by_id:
                    if nodes_by_id[sym].kind == "type":
                        return sym
                    ret = callable_return_types.get(sym)
                    if ret:
                        return resolve_type_id(unit, ret)
            elif isinstance(expr.func, ast.Attribute):
                # e.g., self.repo.get(...) or mod.make_order(...)
                if isinstance(expr.func.value, ast.Name):
                    obj_name = expr.func.value.id
                    if obj_name in local_var_types:
                        m_id = lookup_method_on_type(local_var_types[obj_name], expr.func.attr)
                        if m_id and m_id in callable_return_types:
                            return resolve_type_id(unit, callable_return_types[m_id])
                    elif obj_name == "self" and current_class_id:
                        m_id = lookup_method_on_type(current_class_id, expr.func.attr)
                        if m_id and m_id in callable_return_types:
                            return resolve_type_id(unit, callable_return_types[m_id])
                elif (
                    isinstance(expr.func.value, ast.Attribute)
                    and isinstance(expr.func.value.value, ast.Name)
                    and expr.func.value.value.id == "self"
                    and current_class_id
                ):
                    dep_tid = lookup_field_type_on_class(
                        current_class_id, expr.func.value.attr, unit
                    )
                    if dep_tid:
                        m_id = lookup_method_on_type(dep_tid, expr.func.attr)
                        if m_id and m_id in callable_return_types:
                            return resolve_type_id(unit, callable_return_types[m_id])
        elif isinstance(expr, ast.Name) and expr.id in local_var_types:
            return local_var_types[expr.id]
        elif (
            isinstance(expr, ast.Attribute)
            and isinstance(expr.value, ast.Name)
            and expr.value.id == "self"
            and current_class_id
        ):
            return lookup_field_type_on_class(current_class_id, expr.attr, unit)
        elif isinstance(expr, ast.BoolOp):
            for val in expr.values:
                inferred = self._infer_expr_type(
                    val,
                    unit,
                    local_var_types,
                    current_class_id,
                    nodes_by_id,
                    resolve_symbol_in_file,
                    resolve_type_id,
                    callable_return_types,
                    lookup_method_on_type,
                    lookup_field_type_on_class,
                )
                if inferred:
                    return inferred
        elif isinstance(expr, ast.IfExp):
            for branch in (expr.body, expr.orelse):
                inferred = self._infer_expr_type(
                    branch,
                    unit,
                    local_var_types,
                    current_class_id,
                    nodes_by_id,
                    resolve_symbol_in_file,
                    resolve_type_id,
                    callable_return_types,
                    lookup_method_on_type,
                    lookup_field_type_on_class,
                )
                if inferred:
                    return inferred
        return None

    def _resolve_call(
        self,
        *,
        call: ast.Call,
        owner_id: str,
        unit: _FileUnit,
        current_class_id: str | None,
        local_var_types: dict[str, str],
        nodes_by_id: dict[str, Node],
        file_units: dict[str, _FileUnit],
        state_nodes: set[str],
        referenced_states: set[str],
        global_methods_by_name: dict[str, list[str]],
        resolve_symbol_in_file,
        lookup_method_on_type,
        lookup_field_type_on_class,
        add_edge,
    ) -> None:
        line = getattr(call, "lineno", None)
        owner_node = nodes_by_id[owner_id]
        callee_name = ""

        # Check callback / dispatch arguments (positional & keyword, e.g. bus.subscribe("evt", handler) or set_defaults(func=_cmd))
        func_tail = ""
        if isinstance(call.func, ast.Name):
            func_tail = call.func.id
        elif isinstance(call.func, ast.Attribute):
            func_tail = call.func.attr

        if func_tail in DISPATCH_CALL_HINTS:
            dispatch_exprs = [*call.args, *(kw.value for kw in call.keywords)]
            for arg in dispatch_exprs:
                if isinstance(arg, ast.Name):
                    cb_id = resolve_symbol_in_file(unit, arg.id)
                    if cb_id and cb_id in nodes_by_id and nodes_by_id[cb_id].kind == "callable":
                        add_edge(owner_id, cb_id, "DISPATCHES", line=line, label=func_tail)
                elif (
                    isinstance(arg, ast.Attribute)
                    and isinstance(arg.value, ast.Name)
                    and arg.value.id == "self"
                    and current_class_id
                ):
                    cb_id = lookup_method_on_type(current_class_id, arg.attr)
                    if cb_id:
                        add_edge(owner_id, cb_id, "DISPATCHES", line=line, label=func_tail)

        # Case 1: Direct call `foo(...)`
        if isinstance(call.func, ast.Name):
            callee_name = call.func.id
            target_id = resolve_symbol_in_file(unit, callee_name)
            if target_id and target_id in nodes_by_id:
                kind = nodes_by_id[target_id].kind
                if kind == "type":
                    add_edge(owner_id, target_id, "INSTANTIATES", line=line)
                    init_id = lookup_method_on_type(target_id, "__init__")
                    if init_id and init_id != owner_id:
                        add_edge(owner_id, init_id, "CALLS", line=line)
                elif kind == "callable":
                    add_edge(owner_id, target_id, "CALLS", line=line)
            if callee_name in SINK_CALL_HINTS:
                self._add_tag(owner_node, "io_sink")
            return

        # Case 2: Attribute call `obj.method(...)`
        if isinstance(call.func, ast.Attribute):
            attr = call.func.attr
            callee_name = attr
            if attr in SINK_CALL_HINTS:
                self._add_tag(owner_node, "io_sink")

            # 2a. `self.method(...)` or `cls.method(...)`
            if isinstance(call.func.value, ast.Name) and call.func.value.id in {"self", "cls"}:
                if current_class_id:
                    target_id = lookup_method_on_type(current_class_id, attr)
                    if target_id:
                        add_edge(owner_id, target_id, "CALLS", line=line)
                        return

            # 2b. `self.dep.method(...)`
            if (
                isinstance(call.func.value, ast.Attribute)
                and isinstance(call.func.value.value, ast.Name)
                and call.func.value.value.id == "self"
                and current_class_id
            ):
                dep_field = call.func.value.attr
                dep_tid = lookup_field_type_on_class(current_class_id, dep_field, unit)
                if dep_tid:
                    target_id = lookup_method_on_type(dep_tid, attr)
                    if target_id:
                        ekind: EdgeKind = "DISPATCHES" if attr in {"publish", "emit", "dispatch"} else "CALLS"
                        add_edge(owner_id, target_id, ekind, line=line)
                        return

            # 2c. `obj.method(...)` where obj is local var, imported module, class, or module state
            if isinstance(call.func.value, ast.Name):
                obj_name = call.func.value.id
                # Check state mutation like `STORE.append(...)`
                st_id = unit.symbols.get(obj_name) or unit.imports.get(obj_name)
                if st_id and st_id in state_nodes:
                    ekind = "WRITES" if attr in MUTATING_METHODS else "READS"
                    add_edge(owner_id, st_id, ekind, line=line)
                    referenced_states.add(st_id)
                    if ekind == "WRITES":
                        self._add_tag(owner_node, "state_mutation")
                    return

                # Local variable with known type
                if obj_name in local_var_types:
                    target_id = lookup_method_on_type(local_var_types[obj_name], attr)
                    if target_id:
                        ekind = "DISPATCHES" if attr in {"publish", "emit", "dispatch"} else "CALLS"
                        add_edge(owner_id, target_id, ekind, line=line)
                        return

                # Imported module or class
                sym_id = resolve_symbol_in_file(unit, obj_name)
                if sym_id and sym_id in file_units:
                    mod_target = file_units[sym_id].symbols.get(attr)
                    if mod_target and mod_target in nodes_by_id:
                        if nodes_by_id[mod_target].kind == "type":
                            add_edge(owner_id, mod_target, "INSTANTIATES", line=line)
                        elif nodes_by_id[mod_target].kind == "callable":
                            add_edge(owner_id, mod_target, "CALLS", line=line)
                        return
                elif sym_id and sym_id in nodes_by_id and nodes_by_id[sym_id].kind == "type":
                    target_id = lookup_method_on_type(sym_id, attr)
                    if target_id:
                        add_edge(owner_id, target_id, "CALLS", line=line)
                        return

            # 2d. Deterministic unique-method fallback (only if unambiguous within repo/imports)
            if not attr.startswith("__"):
                cands = global_methods_by_name.get(attr, [])
                if len(cands) == 1:
                    add_edge(owner_id, cands[0], "CALLS", line=line)
                elif len(cands) > 1:
                    imp_cands = [
                        c
                        for c in cands
                        if f"file:{nodes_by_id[c].filePath}" in unit.imported_files
                    ]
                    if len(imp_cands) == 1:
                        add_edge(owner_id, imp_cands[0], "CALLS", line=line)
