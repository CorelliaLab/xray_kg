import React, { useRef, useState } from 'react';
import { FileJson, FolderUp, Terminal, Upload, X } from 'lucide-react';
import type { XRayDocument } from '../types/xray';
import { scanFilesInBrowser, type RawInputFile } from '../engine/browserScanner';

interface DropModalProps {
  onLoadDocument: (doc: XRayDocument, label: string) => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export const DropModal: React.FC<DropModalProps> = ({ onLoadDocument, onClose, onNotify }) => {
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const handleFileList = async (fileList: FileList | File[]) => {
    setError(null);
    const files = Array.from(fileList);
    if (files.length === 0) return;

    // Case 1: User dropped a `.xray.json` snapshot produced by the Python CLI!
    const jsonFile = files.find((f) => f.name.endsWith('.json'));
    if (jsonFile && files.length === 1) {
      try {
        const text = await jsonFile.text();
        const parsed = JSON.parse(text) as XRayDocument;
        if (!parsed.rootId || !Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) {
          throw new Error('JSON file does not match X-Ray IR v1 schema.');
        }
        onLoadDocument(parsed, parsed.meta?.name || jsonFile.name);
        onNotify(`Loaded X-Ray snapshot: ${parsed.meta?.name || jsonFile.name}`);
        onClose();
        return;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to parse .xray.json');
        return;
      }
    }

    // Case 2: User dropped local Python / JS / TS source files -> run deterministic in-browser scanner!
    const rawInputs: RawInputFile[] = [];
    for (const f of files) {
      if (!/\.(py|ts|tsx|js|jsx|mjs)$/i.test(f.name)) continue;
      const rel = (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
      if (rel.includes('node_modules/') || rel.includes('__pycache__/') || rel.includes('.venv/')) continue;
      const content = await f.text();
      rawInputs.push({ path: rel, content });
    }

    if (rawInputs.length === 0) {
      setError('No .xray.json, .py, .ts, or .js files found in that selection.');
      return;
    }

    // Strip shared top-level folder prefix if webkitRelativePath was provided
    const firstSeg = rawInputs[0].path.includes('/') ? rawInputs[0].path.split('/')[0] : 'My Codebase';
    const allSharePrefix =
      rawInputs.every((r) => r.path.startsWith(`${firstSeg}/`)) && firstSeg !== 'My Codebase';
    const normalized = allSharePrefix
      ? rawInputs.map((r) => ({ path: r.path.slice(firstSeg.length + 1), content: r.content }))
      : rawInputs;

    const doc = scanFilesInBrowser(firstSeg, normalized);
    onLoadDocument(doc, doc.meta.name);
    onNotify(`Scanned ${normalized.length} files deterministically in-browser!`);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Load or Scan Codebase">
      <div className="modal-panel" style={{ width: 'min(640px, 100%)' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">X-Ray Your Own Codebase</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div
            className={`dropzone ${dragging ? 'dragging' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (e.dataTransfer.files) void handleFileList(e.dataTransfer.files);
            }}
            onClick={() => folderInputRef.current?.click()}
          >
            <Upload size={26} color="var(--depth-0)" />
            <div style={{ fontWeight: 600, fontSize: 14 }}>
              Drop a <code>.xray.json</code> snapshot or local <code>.py</code> / <code>.ts</code> / <code>.js</code> files
            </div>
            <div style={{ fontSize: 12, color: 'var(--ink-muted)', maxWidth: 440 }}>
              Everything runs 100% locally in your browser—no code ever leaves your machine and no LLM is used.
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
              <button
                type="button"
                className="tool-btn primary"
                onClick={(e) => {
                  e.stopPropagation();
                  folderInputRef.current?.click();
                }}
              >
                <FolderUp size={13.5} />
                Scan Local Folder (In-Browser)
              </button>
              <button
                type="button"
                className="tool-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  jsonInputRef.current?.click();
                }}
              >
                <FileJson size={13.5} />
                Load .xray.json Snapshot
              </button>
            </div>
          </div>

          {error && (
            <div
              style={{
                padding: '9px 12px',
                borderRadius: 6,
                background: 'var(--crimson-soft)',
                color: 'var(--crimson)',
                fontSize: 12.2,
              }}
            >
              {error}
            </div>
          )}

          {/* Hidden file pickers */}
          <input
            ref={jsonInputRef}
            type="file"
            accept=".json"
            style={{ display: 'none' }}
            onChange={(e) => {
              if (e.target.files) void handleFileList(e.target.files);
            }}
          />
          <input
            ref={folderInputRef}
            type="file"
            multiple
            // @ts-expect-error webkitdirectory is standard across desktop browsers for local folder selection
            webkitdirectory=""
            style={{ display: 'none' }}
            onChange={(e) => {
              if (e.target.files) void handleFileList(e.target.files);
            }}
          />

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div className="insp-section-title">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Terminal size={12.5} />
                Full Compiler-Grade Python CLI (Zero External Dependencies)
              </span>
            </div>
            <div className="cli-snippet">
              <div>pip install -e ./python</div>
              <div>xray scan ./path/to/your_repo -o my_repo.xray.json --xml my_repo.xray.xml</div>
              <div>xray circuits my_repo.xray.json</div>
            </div>
            <div style={{ fontSize: 11.8, color: 'var(--ink-muted)' }}>
              The Python CLI performs exact AST type inference, Brandes betweenness centrality, Tarjan SCC loop detection,
              and Cooper–Harvey–Kennedy dominator spine extraction—then drop the resulting <code>.xray.json</code> right here.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
