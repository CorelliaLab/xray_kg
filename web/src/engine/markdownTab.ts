import type { PrimarySource } from '../types/xray';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderInline(text: string): string {
  let html = escapeHtml(text);
  // Inline code spans
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
  // Bold
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  // Italic
  html = html.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>');
  // Markdown links
  html = html.replace(
    /\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>',
  );
  return html;
}

function markdownToHtml(md: string): string {
  const lines = md.split(/\r?\n/);
  const out: string[] = [];
  let inList = false;
  let inQuote = false;

  const closeList = () => {
    if (inList) {
      out.push('</ul>');
      inList = false;
    }
  };
  const closeQuote = () => {
    if (inQuote) {
      out.push('</blockquote>');
      inQuote = false;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      closeList();
      closeQuote();
      continue;
    }
    if (line.startsWith('>')) {
      closeList();
      if (!inQuote) {
        out.push('<blockquote>');
        inQuote = true;
      }
      const qText = line.replace(/^>\s?/, '');
      if (qText) out.push(`<p>${renderInline(qText)}</p>`);
      continue;
    }
    closeQuote();

    if (line.startsWith('### ')) {
      closeList();
      out.push(`<h3>${renderInline(line.slice(4))}</h3>`);
    } else if (line.startsWith('## ')) {
      closeList();
      out.push(`<h2>${renderInline(line.slice(3))}</h2>`);
    } else if (line.startsWith('# ')) {
      closeList();
      out.push(`<h1>${renderInline(line.slice(2))}</h1>`);
    } else if (/^[-*]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
      if (!inList) {
        out.push('<ul>');
        inList = true;
      }
      const itemText = line.replace(/^([-*]|\d+\.)\s+/, '');
      out.push(`<li>${renderInline(itemText)}</li>`);
    } else {
      closeList();
      out.push(`<p>${renderInline(line)}</p>`);
    }
  }

  closeList();
  closeQuote();
  return out.join('\n');
}

/**
 * Open a clean, archival-paper formatted standalone reader view of a grounded concept Markdown file
 * in a new browser tab, complete with clickable primary-source links.
 */
export function openMarkdownInNewTab(
  title: string,
  filePath: string,
  markdown: string,
  primarySources: PrimarySource[] = [],
): boolean {
  const bodyHtml = markdownToHtml(markdown);
  const sourcesHtml =
    primarySources.length > 0
      ? `<section class="sources">
          <h2>Primary Sources &amp; References</h2>
          <ul>
            ${primarySources
              .map(
                (s) =>
                  `<li><span class="badge">${escapeHtml(s.kind)}</span> <a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.title)}</a></li>`,
              )
              .join('')}
          </ul>
        </section>`
      : '';

  const fullDoc = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)} — X-Ray KG Note</title>
  <style>
    :root {
      color-scheme: light;
      --paper: #f8f7f3;
      --surface: #ffffff;
      --ink: #15191f;
      --muted: #5a6575;
      --accent: #0e5862;
      --violet: #5b3df5;
      --border: #e5e2d9;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 36px 20px 64px;
      background: var(--paper);
      color: var(--ink);
      font-family: 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      line-height: 1.65;
    }
    article {
      max-width: 780px;
      margin: 0 auto;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 36px 42px;
      box-shadow: 0 8px 28px rgba(21, 25, 31, 0.06);
    }
    .meta-bar {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 12px;
      color: var(--muted);
      padding-bottom: 14px;
      margin-bottom: 20px;
      border-bottom: 1px solid var(--border);
    }
    h1 { margin: 0 0 16px; font-size: 26px; line-height: 1.25; color: var(--ink); }
    h2 { margin: 28px 0 10px; font-size: 17px; color: var(--accent); border-bottom: 1px solid var(--border); padding-bottom: 5px; }
    h3 { margin: 20px 0 8px; font-size: 15px; color: var(--ink); }
    p { margin: 10px 0; font-size: 15px; }
    ul { margin: 10px 0 14px; padding-left: 22px; }
    li { margin: 6px 0; font-size: 15px; }
    blockquote {
      margin: 14px 0 20px;
      padding: 12px 16px;
      background: #f2f6f6;
      border-left: 4px solid var(--accent);
      border-radius: 0 8px 8px 0;
      color: #26353d;
    }
    blockquote p { margin: 4px 0; font-size: 14.5px; }
    code {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.9em;
      background: #efede6;
      padding: 1.5px 5px;
      border-radius: 4px;
      color: #1c2730;
    }
    a { color: var(--violet); text-decoration: none; }
    a:hover { text-decoration: underline; }
    .sources { margin-top: 28px; }
    .badge {
      display: inline-block;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11px;
      padding: 1px 6px;
      border-radius: 4px;
      background: #eeebff;
      color: #4328c9;
      margin-right: 6px;
    }
  </style>
</head>
<body>
  <article>
    <div class="meta-bar">X-Ray KG · Grounded Concept Note · ${escapeHtml(filePath)}</div>
    ${bodyHtml}
    ${sourcesHtml}
  </article>
</body>
</html>`;

  const blob = new Blob([fullDoc], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const win = window.open(url, '_blank', 'noopener,noreferrer');
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return Boolean(win);
}
