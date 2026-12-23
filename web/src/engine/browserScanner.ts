import type { EdgeKind, XRayCircuit, XRayCommunity, XRayDocument, XRayEdge, XRayNode } from '../types/xray';

export interface RawInputFile {
  path: string;
  content: string;
}

/**
 * 100% deterministic in-browser quick scanner for Python and JS/TS files.
 * Lets visitors on GitHub Pages drop local source files and immediately feel X-Ray
 * without installing anything (while the Python CLI provides full compiler-exact AST analysis).
 */
export function scanFilesInBrowser(projectName: string, files: RawInputFile[]): XRayDocument {
  const supported = files
    .filter((f) => /\.(py|ts|tsx|js|jsx|mjs)$/i.test(f.path))
    .map((f) => ({
      path: f.path.replace(/^\/+/, '').replace(/\\/g, '/'),
      content: f.content,
    }))
    .sort((a, b) => a.path.localeCompare(b.path));

  const rootId = `ws:${projectName}`;
  const nodesById = new Map<string, XRayNode>();
  const sources: Record<string, string> = {};

  const makeNode = (partial: Partial<XRayNode> & Pick<XRayNode, 'id' | 'name' | 'kind' | 'parentId'>): XRayNode => ({
    qualifiedName: partial.name,
    role: 'container',
    childrenIds: [],
    filePath: null,
    span: null,
    signature: null,
    docstring: null,
    decorators: [],
    tags: [],
    communityId: null,
    sccId: null,
    isDominator: false,
    metrics: { loc: 0, complexity: 1, fanIn: 0, fanOut: 0, pagerank: 0, betweenness: 0, depth: -1, circuitCount: 0 },
    ...partial,
  });

  nodesById.set(rootId, makeNode({ id: rootId, name: projectName, kind: 'workspace', parentId: null, role: 'root' }));

  const ensurePackage = (relDir: string): string => {
    const parts = relDir.split('/').filter(Boolean);
    if (parts.length === 0) return rootId;
    let parentId = rootId;
    const acc: string[] = [];
    for (const part of parts) {
      acc.push(part);
      const pkgId = `pkg:${acc.join('/')}`;
      if (!nodesById.has(pkgId)) {
        const node = makeNode({
          id: pkgId,
          name: part,
          qualifiedName: acc.join('.'),
          kind: 'package',
          parentId,
        });
        nodesById.set(pkgId, node);
        nodesById.get(parentId)!.childrenIds.push(pkgId);
      }
      parentId = pkgId;
    }
    return parentId;
  };

  interface ParsedSymbol {
    id: string;
    name: string;
    fileId: string;
    kind: 'type' | 'callable';
    startLine: number;
    endLine: number;
    body: string;
  }

  const fileSymbols = new Map<string, Map<string, string>>();
  const globalCallables = new Map<string, string[]>();
  const globalTypes = new Map<string, string[]>();
  const parsedSymbols: ParsedSymbol[] = [];
  const fileIdByStem = new Map<string, string>();
  const fileImports = new Map<string, Set<string>>();

  // Pass 1: Build Containment Tree & Symbol Tables
  for (const file of supported) {
    sources[file.path] = file.content;
    const lines = file.content.split('\n');
    const dir = file.path.includes('/') ? file.path.slice(0, file.path.lastIndexOf('/')) : '';
    const fileName = file.path.includes('/') ? file.path.slice(file.path.lastIndexOf('/') + 1) : file.path;
    const parentPkg = ensurePackage(dir);
    const fileId = `file:${file.path}`;
    const stem = file.path.replace(/\.[^.]+$/, '');
    const modName = stem.replace(/\//g, '.');
    fileIdByStem.set(stem, fileId);
    fileIdByStem.set(modName, fileId);
    fileIdByStem.set(fileName.replace(/\.[^.]+$/, ''), fileId);
    fileSymbols.set(fileId, new Map());
    fileImports.set(fileId, new Set());

    const fNode = makeNode({
      id: fileId,
      name: fileName,
      qualifiedName: modName,
      kind: 'file',
      parentId: parentPkg,
      filePath: file.path,
      span: { startLine: 1, endLine: Math.max(1, lines.length) },
      metrics: { loc: lines.length, complexity: 1, fanIn: 0, fanOut: 0, pagerank: 0, betweenness: 0, depth: -1, circuitCount: 0 },
    });
    nodesById.set(fileId, fNode);
    nodesById.get(parentPkg)!.childrenIds.push(fileId);

    const isPy = file.path.endsWith('.py');
    const found: { name: string; kind: 'type' | 'callable'; line: number; indent: number; sig: string; parentClass?: string }[] = [];

    if (isPy) {
      let currentClass: { name: string; indent: number } | null = null;
      lines.forEach((rawLine, idx) => {
        const trimmed = rawLine.trim();
        if (!trimmed || trimmed.startsWith('#')) return;
        const indent = rawLine.length - rawLine.trimStart().length;
        if (currentClass && indent <= currentClass.indent) {
          currentClass = null;
        }
        const clsMatch = /^class\s+([A-Za-z_]\w*)/.exec(trimmed);
        if (clsMatch) {
          currentClass = { name: clsMatch[1], indent };
          found.push({ name: clsMatch[1], kind: 'type', line: idx + 1, indent, sig: trimmed.replace(/:$/, '') });
          return;
        }
        const fnMatch = /^(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\(/.exec(trimmed);
        if (fnMatch) {
          found.push({
            name: fnMatch[1],
            kind: 'callable',
            line: idx + 1,
            indent,
            sig: trimmed.replace(/:$/, ''),
            parentClass: currentClass && indent > currentClass.indent ? currentClass.name : undefined,
          });
        }
      });
    } else {
      lines.forEach((rawLine, idx) => {
        const trimmed = rawLine.trim();
        const clsMatch = /^(?:export\s+)?(?:default\s+)?class\s+([A-Za-z_$]\w*)/.exec(trimmed);
        if (clsMatch) {
          found.push({ name: clsMatch[1], kind: 'type', line: idx + 1, indent: 0, sig: trimmed.slice(0, 96) });
          return;
        }
        const fnMatch =
          /^(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+([A-Za-z_$]\w*)\s*\(/.exec(trimmed) ||
          /^(?:export\s+)?const\s+([A-Za-z_$]\w*)\s*=\s*(?:async\s+)?\([^)]*\)\s*(?::[^=]+)?=>/.exec(trimmed);
        if (fnMatch) {
          found.push({ name: fnMatch[1], kind: 'callable', line: idx + 1, indent: 0, sig: trimmed.slice(0, 96) });
        }
      });
    }

    // Materialize nodes with line spans
    found.forEach((sym, i) => {
      const nextLine = i + 1 < found.length ? found[i + 1].line - 1 : lines.length;
      const endLine = Math.max(sym.line, nextLine);
      const body = lines.slice(sym.line - 1, endLine).join('\n');
      const parentClassId = sym.parentClass ? `type:${file.path}::${sym.parentClass}` : null;
      const parentId = parentClassId && nodesById.has(parentClassId) ? parentClassId : fileId;
      const id =
        sym.kind === 'type'
          ? `type:${file.path}::${sym.name}`
          : `fn:${file.path}::${sym.parentClass ? `${sym.parentClass}.` : ''}${sym.name}`;

      if (nodesById.has(id)) return;
      const tags: string[] = [];
      if (/^(main|run|handle|serve|cli|init|start|app|render|App)$/i.test(sym.name)) {
        tags.push('named_entry');
      }
      const node = makeNode({
        id,
        name: sym.name,
        qualifiedName: `${modName}.${sym.parentClass ? `${sym.parentClass}.` : ''}${sym.name}`,
        kind: sym.kind,
        parentId,
        role: sym.kind === 'type' ? 'container' : 'transform',
        filePath: file.path,
        span: { startLine: sym.line, endLine },
        signature: sym.sig,
        tags,
        metrics: {
          loc: Math.max(1, endLine - sym.line + 1),
          complexity: 1 + (body.match(/\b(if|elif|for|while|catch|case|\?|&&|\|\|)\b/g)?.length ?? 0),
          fanIn: 0,
          fanOut: 0,
          pagerank: 0,
          betweenness: 0,
          depth: -1,
          circuitCount: 0,
        },
      });
      nodesById.set(id, node);
      nodesById.get(parentId)!.childrenIds.push(id);
      fileSymbols.get(fileId)!.set(sym.name, id);
      if (sym.kind === 'callable') {
        const list = globalCallables.get(sym.name) ?? [];
        list.push(id);
        globalCallables.set(sym.name, list);
      } else {
        const list = globalTypes.get(sym.name) ?? [];
        list.push(id);
        globalTypes.set(sym.name, list);
      }
      parsedSymbols.push({ id, name: sym.name, fileId, kind: sym.kind, startLine: sym.line, endLine, body });
    });
  }

  // Pass 2: Extract IMPORTS, CALLS, INSTANTIATES deterministically
  const edgeMap = new Map<string, XRayEdge>();
  const addEdge = (source: string, target: string, kind: EdgeKind, line: number | null) => {
    if (source === target || !nodesById.has(source) || !nodesById.has(target)) return;
    const key = `${source}__${target}__${kind}`;
    const existing = edgeMap.get(key);
    if (existing) {
      existing.weight += 1;
    } else {
      edgeMap.set(key, {
        id: `e:${edgeMap.size + 1}`,
        source,
        target,
        kind,
        weight: 1,
        line,
        label: null,
      });
    }
  };

  for (const file of supported) {
    const fileId = `file:${file.path}`;
    const lines = file.content.split('\n');
    const dir = file.path.includes('/') ? file.path.slice(0, file.path.lastIndexOf('/')) : '';
    lines.forEach((line, idx) => {
      const pyFrom = /^\s*from\s+([\w.]+)\s+import\b/.exec(line);
      const pyImp = /^\s*import\s+([\w.]+)/.exec(line);
      const jsImp = /from\s+['"]([^'"]+)['"]|require\(['"]([^'"]+)['"]\)/.exec(line);
      const rawRef = pyFrom?.[1] ?? pyImp?.[1] ?? jsImp?.[1] ?? jsImp?.[2];
      if (!rawRef) return;

      let resolvedFid: string | undefined;
      if (rawRef.startsWith('.')) {
        // Resolve relative path for JS/TS or Python
        const clean = rawRef.replace(/^\.\//, '');
        const parts = dir ? dir.split('/') : [];
        let rel = clean;
        while (rel.startsWith('../')) {
          parts.pop();
          rel = rel.slice(3);
        }
        const joined = [...parts, rel.replace(/^\.+/, '').replace(/\./g, '/')].filter(Boolean).join('/');
        resolvedFid = fileIdByStem.get(joined) ?? fileIdByStem.get(joined.replace(/\/index$/, ''));
      } else {
        resolvedFid =
          fileIdByStem.get(rawRef) ??
          fileIdByStem.get(rawRef.replace(/\./g, '/')) ??
          fileIdByStem.get(rawRef.split('.').pop() ?? '');
      }
      if (resolvedFid && resolvedFid !== fileId) {
        fileImports.get(fileId)!.add(resolvedFid);
        addEdge(fileId, resolvedFid, 'IMPORTS', idx + 1);
      }
    });
  }

  for (const sym of parsedSymbols) {
    if (sym.kind !== 'callable') continue;
    const localMap = fileSymbols.get(sym.fileId)!;
    const impFiles = fileImports.get(sym.fileId)!;
    const callRegex = /\b([A-Za-z_$]\w*)\s*\(/g;
    let m: RegExpExecArray | null;
    while ((m = callRegex.exec(sym.body)) !== null) {
      const callee = m[1];
      if (callee === sym.name || callee === '__init__') continue;
      const localTarget = localMap.get(callee);
      if (localTarget) {
        const kind: EdgeKind = nodesById.get(localTarget)?.kind === 'type' ? 'INSTANTIATES' : 'CALLS';
        addEdge(sym.id, localTarget, kind, sym.startLine);
        continue;
      }
      const typeCands = globalTypes.get(callee) ?? [];
      if (typeCands.length === 1) {
        addEdge(sym.id, typeCands[0], 'INSTANTIATES', sym.startLine);
        continue;
      }
      const fnCands = globalCallables.get(callee) ?? [];
      if (fnCands.length === 1) {
        addEdge(sym.id, fnCands[0], 'CALLS', sym.startLine);
      } else if (fnCands.length > 1) {
        const inImported = fnCands.filter((cid) => impFiles.has(`file:${nodesById.get(cid)?.filePath}`));
        if (inImported.length === 1) {
          addEdge(sym.id, inImported[0], 'CALLS', sym.startLine);
        }
      }
    }
  }

  const nodes = Array.from(nodesById.values());
  const edges = Array.from(edgeMap.values());

  // Pass 3: Deterministic PageRank, Fan-In/Out, Depth, and Circuits
  const fileNodes = nodes.filter((n) => n.kind === 'file');
  const fileIds = fileNodes.map((n) => n.id);
  const symbolIds = nodes.filter((n) => n.kind === 'callable' || n.kind === 'type').map((n) => n.id);

  const symIn = new Map<string, Set<string>>();
  const symOut = new Map<string, Set<string>>();
  const fileAdj = new Map<string, Set<string>>();
  const fileIn = new Map<string, Set<string>>();

  for (const e of edges) {
    if (e.kind === 'CALLS' || e.kind === 'INSTANTIATES') {
      if (!symOut.has(e.source)) symOut.set(e.source, new Set());
      if (!symIn.has(e.target)) symIn.set(e.target, new Set());
      symOut.get(e.source)!.add(e.target);
      symIn.get(e.target)!.add(e.source);
    }
    const sf = nodesById.get(e.source)?.filePath ? `file:${nodesById.get(e.source)!.filePath}` : null;
    const tf = nodesById.get(e.target)?.filePath ? `file:${nodesById.get(e.target)!.filePath}` : null;
    if (sf && tf && sf !== tf) {
      if (!fileAdj.has(sf)) fileAdj.set(sf, new Set());
      if (!fileIn.has(tf)) fileIn.set(tf, new Set());
      fileAdj.get(sf)!.add(tf);
      fileIn.get(tf)!.add(sf);
    }
  }

  for (const sid of symbolIds) {
    const n = nodesById.get(sid)!;
    n.metrics.fanIn = symIn.get(sid)?.size ?? 0;
    n.metrics.fanOut = symOut.get(sid)?.size ?? 0;
  }
  for (const fid of fileIds) {
    const n = nodesById.get(fid)!;
    n.metrics.fanIn = fileIn.get(fid)?.size ?? 0;
    n.metrics.fanOut = fileAdj.get(fid)?.size ?? 0;
  }

  // Simple deterministic PageRank on file graph & symbol graph
  const runPR = (ids: string[], outMap: Map<string, Set<string>>) => {
    const n = ids.length;
    if (n === 0) return;
    let rank = new Map(ids.map((id) => [id, 1 / n]));
    for (let it = 0; it < 30; it++) {
      const next = new Map(ids.map((id) => [id, 0.15 / n]));
      for (const u of ids) {
        const nbrs = Array.from(outMap.get(u) ?? []);
        if (nbrs.length === 0) continue;
        const share = (0.85 * (rank.get(u) ?? 0)) / nbrs.length;
        for (const v of nbrs) {
          if (next.has(v)) next.set(v, (next.get(v) ?? 0) + share);
        }
      }
      rank = next;
    }
    const maxR = Math.max(1e-6, ...rank.values());
    for (const id of ids) {
      nodesById.get(id)!.metrics.pagerank = Number(((rank.get(id) ?? 0) / maxR).toFixed(4));
    }
  };
  runPR(fileIds, fileAdj);
  runPR(symbolIds, symOut);

  // Depth BFS from entry symbols / entry files
  const entryFiles = fileIds.filter((fid) => (fileIn.get(fid)?.size ?? 0) === 0 && (fileAdj.get(fid)?.size ?? 0) > 0);
  const fq = [...(entryFiles.length ? entryFiles : fileIds.slice(0, 1))];
  const fDepth = new Map<string, number>(fq.map((id) => [id, 0]));
  while (fq.length > 0) {
    const curr = fq.shift()!;
    const d = fDepth.get(curr)!;
    for (const nxt of fileAdj.get(curr) ?? []) {
      if (!fDepth.has(nxt)) {
        fDepth.set(nxt, d + 1);
        fq.push(nxt);
      }
    }
  }
  for (const fid of fileIds) {
    const n = nodesById.get(fid)!;
    n.metrics.depth = fDepth.get(fid) ?? 2;
    n.role = n.metrics.depth === 0 ? 'entrypoint' : n.metrics.pagerank > 0.7 ? 'hub' : 'container';
  }

  // Discover up to 6 circuits from zero-in-degree callables
  const circuits: XRayCircuit[] = [];
  const entryCallables = symbolIds
    .filter((id) => nodesById.get(id)?.kind === 'callable' && (symOut.get(id)?.size ?? 0) > 0)
    .sort((a, b) => {
      const fa = symIn.get(a)?.size ?? 0;
      const fb = symIn.get(b)?.size ?? 0;
      return fa - fb || (symOut.get(b)?.size ?? 0) - (symOut.get(a)?.size ?? 0);
    });

  for (const entryId of entryCallables) {
    if (circuits.length >= 6) break;
    const visited: string[] = [entryId];
    const seen = new Set<string>([entryId]);
    const queue = [entryId];
    while (queue.length > 0 && visited.length < 14) {
      const curr = queue.shift()!;
      for (const nxt of symOut.get(curr) ?? []) {
        if (!seen.has(nxt) && nodesById.get(nxt)?.kind === 'callable') {
          seen.add(nxt);
          visited.push(nxt);
          queue.push(nxt);
          if (visited.length >= 14) break;
        }
      }
    }
    if (visited.length < 2) continue;
    const cEdgeIds = edges
      .filter((e) => seen.has(e.source) && seen.has(e.target) && e.kind === 'CALLS')
      .map((e) => e.id);
    const sinks = visited.filter(
      (id) => id !== entryId && !Array.from(symOut.get(id) ?? []).some((t) => seen.has(t)),
    );
    const cFiles = Array.from(
      new Set(visited.map((id) => (nodesById.get(id)?.filePath ? `file:${nodesById.get(id)!.filePath}` : '')).filter(Boolean)),
    );
    const entryNode = nodesById.get(entryId)!;
    entryNode.role = 'entrypoint';
    const readingOrderIds = [...visited].reverse();
    circuits.push({
      id: `circuit:${circuits.length + 1}`,
      name: entryNode.name.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      entryId,
      sinkIds: sinks.length ? sinks : [visited[visited.length - 1]],
      nodeIds: visited,
      edgeIds: cEdgeIds,
      dominatorIds: visited.slice(0, Math.min(3, visited.length)),
      readingOrderIds,
      fileIds: cFiles,
      score: visited.length * 4 + cFiles.length * 6,
      kind: 'flow',
    });
  }

  const communities: XRayCommunity[] = [];
  const totalLoc = fileNodes.reduce((s, f) => s + f.metrics.loc, 0);

  return {
    version: '1.0',
    meta: {
      id: projectName.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'custom_scan',
      name: projectName,
      description: `Live in-browser deterministic X-Ray (${supported.length} files)`,
      domain: 'software',
      language: supported.some((f) => f.path.endsWith('.py')) ? 'python' : 'typescript/js',
      extractor: 'browser-quick-scan-v1',
      stats: {
        files: fileNodes.length,
        nodes: nodes.length,
        edges: edges.length,
        circuits: circuits.length,
        loc: totalLoc,
      },
    },
    rootId,
    nodes,
    edges,
    circuits,
    communities,
    sccs: [],
    sources,
  };
}
