import React, { useMemo, useState } from 'react';
import { Copy, Download, X } from 'lucide-react';
import type { XRayDocument } from '../types/xray';
import { serializeSitemapXml } from '../engine/exporters';

interface SitemapModalProps {
  doc: XRayDocument;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export const SitemapModal: React.FC<SitemapModalProps> = ({ doc, onClose, onNotify }) => {
  const [tab, setTab] = useState<'xml' | 'json'>('xml');

  const xmlText = useMemo(() => serializeSitemapXml(doc), [doc]);
  const jsonText = useMemo(() => {
    const slim = { ...doc, sources: `{ ${Object.keys(doc.sources).length} embedded source files }` };
    return JSON.stringify(doc, null, 2);
  }, [doc]);

  const activeText = tab === 'xml' ? xmlText : jsonText;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeText);
      onNotify(`Copied ${tab.toUpperCase()} sitemap to clipboard`);
    } catch {
      onNotify('Clipboard copy blocked in this context');
    }
  };

  const handleDownload = () => {
    const fullText = tab === 'xml' ? xmlText : JSON.stringify(doc, null, 2);
    const blob = new Blob([fullText], {
      type: tab === 'xml' ? 'application/xml' : 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${doc.meta.id}.xray.${tab}`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Downloaded ${doc.meta.id}.xray.${tab}`);
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Sitemap Ontology">
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <h2 className="modal-title">Canonical Sitemap Ontology — {doc.meta.name}</h2>
            <div className="segmented">
              <button
                type="button"
                className={`seg-btn ${tab === 'xml' ? 'active' : ''}`}
                onClick={() => setTab('xml')}
              >
                XML Sitemap
              </button>
              <button
                type="button"
                className={`seg-btn ${tab === 'json' ? 'active' : ''}`}
                onClick={() => setTab('json')}
              >
                JSON IR v1
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button type="button" className="tool-btn" onClick={handleCopy}>
              <Copy size={13} /> Copy
            </button>
            <button type="button" className="tool-btn primary" onClick={handleDownload}>
              <Download size={13} /> Download .{tab}
            </button>
            <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="modal-body">
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-secondary)' }}>
            This 100% deterministic ontology nests every component (<code>workspace → package → file → type → callable</code>),
            separates typed actuation <code>&lt;joints&gt;</code>, and records every auto-discovered <code>&lt;circuit&gt;</code>{' '}
            and its bottom-up <code>&lt;walk-back-reading-order&gt;</code>. Any external extractor emitting this schema works in X-Ray.
          </p>
          <pre className="xml-pre">{activeText}</pre>
        </div>
      </div>
    </div>
  );
};
