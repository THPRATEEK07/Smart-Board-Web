import type { WireframeNode, WireframeScene } from '../../core/model';
import { buildPdfFromPageImages } from '../export/exporters';
import {
  computeConnectorPath,
  getAnchorPoint,
  getNodesBounds,
  sortNodesForRender,
} from './wireframeGeometry';

function escXml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function safeFileStem(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return cleaned || 'wireframe';
}

function parseNums(text: string | undefined, fallback: number[]): number[] {
  if (!text) return fallback;
  const nums = text
    .split(/[,\s]+/)
    .map((s) => Number.parseFloat(s))
    .filter((n) => Number.isFinite(n) && n >= 0);
  return nums.length >= 2 ? nums : fallback;
}

function renderNodeSvg(node: WireframeNode): string {
  if (node.hidden) return '';
  const { x, y, width: w, height: h } = node;
  const rx = Math.min(node.borderRadius, Math.min(w, h) / 2);
  const fill = node.fillColor === 'transparent' ? 'none' : node.fillColor;
  const stroke = node.borderWidth > 0 ? node.borderColor : 'none';
  const dash = node.borderStyle === 'dashed' ? ' stroke-dasharray="6 4"' : '';
  const fontFamily = 'Atkinson Hyperlegible, Noto Sans Devanagari, system-ui, sans-serif';
  const fontWeight = node.fontWeight === 'bold' ? '700' : '400';

  if (node.kind === 'flow-decision') {
    return `<g>
      <polygon points="${x + w / 2},${y + 3} ${x + w - 3},${y + h / 2} ${x + w / 2},${y + h - 3} ${x + 3},${y + h / 2}" fill="${escXml(fill)}" stroke="${escXml(node.borderColor)}" stroke-width="${Math.max(1.5, node.borderWidth)}"${dash}/>
      <text x="${x + w / 2}" y="${y + h / 2}" text-anchor="middle" dominant-baseline="central" font-family="${fontFamily}" font-size="${node.fontSize}" font-weight="${fontWeight}" fill="${escXml(node.textColor)}">${escXml(node.text)}</text>
    </g>`;
  }

  if (node.kind === 'flow-database') {
    return `<g>
      <path d="M ${x + 4} ${y + 18} A ${w / 2 - 4} 14 0 0 1 ${x + w - 4} ${y + 18} L ${x + w - 4} ${y + h - 18} A ${w / 2 - 4} 14 0 0 1 ${x + 4} ${y + h - 18} Z" fill="${escXml(fill)}" stroke="${escXml(node.borderColor)}" stroke-width="${Math.max(1.5, node.borderWidth)}"/>
      <ellipse cx="${x + w / 2}" cy="${y + 18}" rx="${w / 2 - 4}" ry="14" fill="${escXml(fill)}" stroke="${escXml(node.borderColor)}" stroke-width="${Math.max(1.5, node.borderWidth)}"/>
      <text x="${x + w / 2}" y="${y + h / 2 + 8}" text-anchor="middle" dominant-baseline="central" font-family="${fontFamily}" font-size="${node.fontSize}" font-weight="${fontWeight}" fill="${escXml(node.textColor)}">${escXml(node.text)}</text>
    </g>`;
  }

  if (node.kind === 'flow-io') {
    const skew = Math.round(w * 0.14);
    return `<g>
      <polygon points="${x + skew},${y + 3} ${x + w - 3},${y + 3} ${x + w - skew},${y + h - 3} ${x + 3},${y + h - 3}" fill="${escXml(fill)}" stroke="${escXml(node.borderColor)}" stroke-width="${Math.max(1.5, node.borderWidth)}"/>
      <text x="${x + w / 2}" y="${y + h / 2}" text-anchor="middle" dominant-baseline="central" font-family="${fontFamily}" font-size="${node.fontSize}" font-weight="${fontWeight}" fill="${escXml(node.textColor)}">${escXml(node.text)}</text>
    </g>`;
  }

  if (node.kind === 'frame') {
    const title = `${node.text || node.name} (${Math.round(w)}×${Math.round(h)})`;
    return `<g>
      <text x="${x}" y="${y - 10}" font-family="${fontFamily}" font-size="13" font-weight="700" fill="#475569">${escXml(title)}</text>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${escXml(fill)}" stroke="${escXml(node.borderColor)}" stroke-width="${Math.max(1.5, node.borderWidth)}"${dash}/>
    </g>`;
  }

  if (node.kind === 'image-placeholder') {
    return `<g>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${escXml(fill)}" stroke="${escXml(node.borderColor)}" stroke-width="${Math.max(1, node.borderWidth)}" stroke-dasharray="6 4"/>
      <line x1="${x}" y1="${y}" x2="${x + w}" y2="${y + h}" stroke="${escXml(node.borderColor)}" stroke-opacity="0.4"/>
      <line x1="${x + w}" y1="${y}" x2="${x}" y2="${y + h}" stroke="${escXml(node.borderColor)}" stroke-opacity="0.4"/>
      <text x="${x + w / 2}" y="${y + h / 2}" text-anchor="middle" dominant-baseline="central" font-family="${fontFamily}" font-size="${node.fontSize}" font-weight="700" fill="${escXml(node.textColor)}">${escXml(node.text)}</text>
    </g>`;
  }

  if (node.kind === 'bar-chart') {
    const nums = parseNums(node.secondaryText, [30, 55, 42, 70, 62]);
    const max = Math.max(1, ...nums);
    const pad = node.padding;
    const innerW = Math.max(20, w - pad * 2);
    const innerH = Math.max(20, h - pad * 2 - 26);
    const gap = 8;
    const barW = Math.max(6, (innerW - gap * (nums.length - 1)) / nums.length);
    const bars = nums
      .map((v, i) => {
        const bh = Math.max(4, (v / max) * innerH);
        return `<rect x="${x + pad + i * (barW + gap)}" y="${y + h - pad - bh}" width="${barW}" height="${bh}" rx="3" fill="#1D5CD7" opacity="0.85"/>`;
      })
      .join('');
    return `<g>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${escXml(fill)}" stroke="${escXml(stroke)}" stroke-width="${node.borderWidth}"/>
      <text x="${x + pad}" y="${y + pad + 12}" font-family="${fontFamily}" font-size="14" font-weight="700" fill="${escXml(node.textColor)}">${escXml(node.text)}</text>
      ${bars}
    </g>`;
  }

  if (node.kind === 'line-chart') {
    const nums = parseNums(node.secondaryText, [20, 38, 32, 58, 52, 76]);
    const max = Math.max(1, ...nums);
    const pad = node.padding;
    const innerW = Math.max(20, w - pad * 2);
    const innerH = Math.max(20, h - pad * 2 - 26);
    const pts = nums.map((v, i) => {
      const px = x + pad + (nums.length === 1 ? innerW / 2 : (i / (nums.length - 1)) * innerW);
      const py = y + h - pad - (v / max) * innerH;
      return `${px},${py}`;
    });
    return `<g>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${escXml(fill)}" stroke="${escXml(stroke)}" stroke-width="${node.borderWidth}"/>
      <text x="${x + pad}" y="${y + pad + 12}" font-family="${fontFamily}" font-size="14" font-weight="700" fill="${escXml(node.textColor)}">${escXml(node.text)}</text>
      <polyline points="${pts.join(' ')}" fill="none" stroke="#1D5CD7" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    </g>`;
  }

  if (node.kind === 'checkbox' || node.kind === 'radio') {
    const box = node.checked ? node.borderColor : '#FFFFFF';
    const mark =
      node.kind === 'checkbox'
        ? `<rect x="${x + 4}" y="${y + h / 2 - 10}" width="20" height="20" rx="4" fill="${escXml(box)}" stroke="${escXml(node.borderColor)}" stroke-width="2"/>${node.checked ? `<text x="${x + 14}" y="${y + h / 2 + 1}" text-anchor="middle" dominant-baseline="central" font-size="13" font-weight="700" fill="#FFFFFF">✓</text>` : ''}`
        : `<circle cx="${x + 14}" cy="${y + h / 2}" r="10" fill="#FFFFFF" stroke="${escXml(node.borderColor)}" stroke-width="2"/>${node.checked ? `<circle cx="${x + 14}" cy="${y + h / 2}" r="5" fill="${escXml(node.borderColor)}"/>` : ''}`;
    return `<g>${mark}<text x="${x + 34}" y="${y + h / 2}" dominant-baseline="central" font-family="${fontFamily}" font-size="${node.fontSize}" fill="${escXml(node.textColor)}">${escXml(node.text)}</text></g>`;
  }

  if (node.kind === 'toggle') {
    const track = node.checked ? node.borderColor : '#CBD5E1';
    const knobX = node.checked ? x + w - 16 : x + w - 34;
    return `<g>
      <text x="${x + 4}" y="${y + h / 2}" dominant-baseline="central" font-family="${fontFamily}" font-size="${node.fontSize}" fill="${escXml(node.textColor)}">${escXml(node.text)}</text>
      <rect x="${x + w - 44}" y="${y + h / 2 - 12}" width="42" height="24" rx="12" fill="${escXml(track)}"/>
      <circle cx="${knobX}" cy="${y + h / 2}" r="9" fill="#FFFFFF"/>
    </g>`;
  }

  if (node.kind === 'table') {
    const cols = node.text.split('|').map((s) => s.trim()).filter(Boolean);
    const rows = (node.secondaryText ?? '')
      .split('\n')
      .map((r) => r.trim())
      .filter(Boolean)
      .map((r) => r.split('|').map((c) => c.trim()));
    const colW = w / Math.max(1, cols.length);
    const rowH = Math.max(28, h / Math.max(2, rows.length + 1));
    const header = cols
      .map(
        (c, i) =>
          `<text x="${x + i * colW + 10}" y="${y + rowH / 2}" dominant-baseline="central" font-family="${fontFamily}" font-size="12" font-weight="700" fill="${escXml(node.textColor)}">${escXml(c)}</text>`,
      )
      .join('');
    const body = rows
      .map((r, ri) =>
        r
          .slice(0, cols.length)
          .map(
            (cell, ci) =>
              `<text x="${x + ci * colW + 10}" y="${y + (ri + 1.5) * rowH}" dominant-baseline="central" font-family="${fontFamily}" font-size="12" fill="${escXml(node.textColor)}">${escXml(cell)}</text>`,
          )
          .join('') +
        `<line x1="${x}" y1="${y + (ri + 1) * rowH}" x2="${x + w}" y2="${y + (ri + 1) * rowH}" stroke="#E2E8F0"/>`,
      )
      .join('');
    return `<g>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${escXml(fill)}" stroke="${escXml(stroke)}" stroke-width="${node.borderWidth}"/>
      <rect x="${x}" y="${y}" width="${w}" height="${rowH}" rx="${rx}" fill="#F1F5F9"/>
      ${header}${body}
    </g>`;
  }

  const lines = node.text.split('\n');
  const align =
    node.textAlign === 'center' ? 'middle' : node.textAlign === 'right' ? 'end' : 'start';
  const textX =
    node.textAlign === 'center'
      ? x + w / 2
      : node.textAlign === 'right'
        ? x + w - node.padding
        : x + node.padding;
  const centered = [
    'button-primary',
    'button-secondary',
    'badge',
    'flow-process',
    'flow-terminal',
    'dropdown',
    'search-bar',
    'navbar',
  ].includes(node.kind);
  const textY = centered ? y + h / 2 : y + node.padding + node.fontSize * 0.85;
  const textSvg = lines
    .map(
      (line, i) =>
        `<tspan x="${textX}" dy="${i === 0 ? 0 : node.fontSize * 1.35}">${escXml(line)}</tspan>`,
    )
    .join('');

  const extra =
    node.secondaryText && (node.kind === 'card' || node.kind === 'popup' || node.kind === 'input' || node.kind === 'textarea')
      ? `<text x="${x + node.padding}" y="${y + node.padding + node.fontSize * 2.2}" font-family="${fontFamily}" font-size="${Math.max(11, node.fontSize - 1)}" fill="#64748B">${escXml(node.secondaryText.split('\n')[0] ?? '')}</text>`
      : '';

  return `<g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${escXml(fill)}" stroke="${escXml(stroke)}" stroke-width="${node.borderWidth}"${dash}/>
    <text x="${textX}" y="${textY}" text-anchor="${align}" dominant-baseline="${centered ? 'central' : 'auto'}" font-family="${fontFamily}" font-size="${node.fontSize}" font-weight="${fontWeight}" fill="${escXml(node.textColor)}">${textSvg}</text>
    ${extra}
  </g>`;
}

/**
 * Generates clean standalone SVG for either a single frame (and its children)
 * or the entire visible wireframe board with attached connectors.
 */
export function buildWireframeSvg(
  scene: WireframeScene,
  frameId?: string | null,
): { svg: string; width: number; height: number } {
  const activeNodes = frameId
    ? scene.nodes.filter((n) => !n.hidden && (n.id === frameId || n.parentId === frameId))
    : scene.nodes.filter((n) => !n.hidden);

  const bounds = getNodesBounds(activeNodes) ?? { x: 0, y: 0, width: 800, height: 600 };
  const pad = frameId ? 24 : 48;
  const vx = bounds.x - pad;
  const vy = bounds.y - pad - (frameId ? 16 : 0);
  const vw = Math.max(100, bounds.width + pad * 2);
  const vh = Math.max(100, bounds.height + pad * 2 + (frameId ? 16 : 0));

  const sorted = sortNodesForRender(activeNodes);
  const nodeMap = new Map(activeNodes.map((n) => [n.id, n]));
  const connSvg = scene.connectors
    .map((conn) => {
      const from = nodeMap.get(conn.fromId);
      const to = nodeMap.get(conn.toId);
      if (!from || !to) return '';
      const p1 = getAnchorPoint(from, conn.fromAnchor);
      const p2 = getAnchorPoint(to, conn.toAnchor);
      const { d } = computeConnectorPath(p1, conn.fromAnchor, p2, conn.toAnchor, conn.style);
      return `<path d="${d}" fill="none" stroke="${escXml(conn.color)}" stroke-width="${conn.strokeWidth}" stroke-linecap="round"${conn.arrowEnd ? ' marker-end="url(#wf-exp-arrow)"' : ''}/>`;
    })
    .join('\n');

  const body = sorted.map(renderNodeSvg).join('\n');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx} ${vy} ${vw} ${vh}" width="${vw}" height="${vh}">
  <defs>
    <marker id="wf-exp-arrow" markerWidth="10" markerHeight="8" refX="9" refY="4" orient="auto">
      <polygon points="0 0, 10 4, 0 8" fill="#334155"/>
    </marker>
  </defs>
  <rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="#F8FAFC"/>
  ${connSvg}
  ${body}
</svg>`;
  return { svg, width: vw, height: vh };
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function exportWireframeSvgFile(
  scene: WireframeScene,
  name: string,
  frameId?: string | null,
): void {
  const { svg } = buildWireframeSvg(scene, frameId);
  downloadBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), `${safeFileStem(name)}.svg`);
}

async function svgToPngBlob(
  svg: string,
  width: number,
  height: number,
): Promise<{ blob: Blob; width: number; height: number }> {
  const maxDim = 4096;
  const scale = Math.min(2, maxDim / Math.max(1, Math.max(width, height)));
  const outW = Math.max(1, Math.round(width * scale));
  const outH = Math.max(1, Math.round(height * scale));
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not render SVG image.'));
      el.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas not available.');
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, outW, outH);
    ctx.drawImage(img, 0, 0, outW, outH);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encode failed.'))), 'image/png');
    });
    return { blob, width: outW, height: outH };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function exportWireframePngFile(
  scene: WireframeScene,
  name: string,
  frameId?: string | null,
): Promise<void> {
  const { svg, width, height } = buildWireframeSvg(scene, frameId);
  const { blob } = await svgToPngBlob(svg, width, height);
  downloadBlob(blob, `${safeFileStem(name)}.png`);
}

export async function exportWireframePdfFile(
  scene: WireframeScene,
  name: string,
  frameId?: string | null,
): Promise<void> {
  const frames = frameId
    ? [frameId]
    : scene.nodes.filter((n) => n.kind === 'frame' && !n.hidden).map((f) => f.id);
  const targets = frames.length > 0 ? frames : [null];
  const pages: { bytes: Uint8Array; format: 'png'; width: number; height: number }[] = [];
  for (const id of targets) {
    const { svg, width, height } = buildWireframeSvg(scene, id);
    const rendered = await svgToPngBlob(svg, width, height);
    pages.push({
      bytes: new Uint8Array(await rendered.blob.arrayBuffer()),
      format: 'png',
      width,
      height,
    });
  }
  const pdfBytes = await buildPdfFromPageImages(pages);
  const pdfCopy = new Uint8Array(pdfBytes.byteLength);
  pdfCopy.set(pdfBytes);
  downloadBlob(
    new Blob([pdfCopy], { type: 'application/pdf' }),
    `${safeFileStem(name)}.pdf`,
  );
}

function safeComponentName(label: string): string {
  const words = label
    .replace(/[^a-zA-Z0-9\s]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const joined = words.map((w) => w[0]?.toUpperCase() + w.slice(1)).join('');
  return joined ? `${joined}Screen` : 'WireframeScreen';
}

function jsxText(text: string): string {
  return JSON.stringify(text);
}

/**
 * Generates clean starter React + Tailwind CSS JSX code for a selected frame.
 * Always clearly labelled as a starting point for developers to adapt.
 */
export function generateReactTailwindCode(
  scene: WireframeScene,
  frameId: string,
): string {
  const frame = scene.nodes.find((n) => n.id === frameId && n.kind === 'frame');
  if (!frame) {
    return '// Starting point only: select a screen frame to generate React + Tailwind code.\n';
  }
  const children = scene.nodes
    .filter((n) => n.parentId === frame.id && !n.hidden)
    .sort((a, b) => (Math.abs(a.y - b.y) < 12 ? a.x - b.x : a.y - b.y));
  const compName = safeComponentName(frame.text || frame.name);

  const lines: string[] = [
    '/*',
    ' * STARTING POINT ONLY — Generated by SKETORA Wireframe.',
    ' * Review layout responsiveness, state, accessibility, and styling before shipping.',
    ' */',
    `export function ${compName}() {`,
    '  return (',
    `    <div className="relative mx-auto overflow-hidden border border-slate-200 bg-white shadow-sm" style={{ width: ${Math.round(frame.width)}, minHeight: ${Math.round(frame.height)}, borderRadius: ${Math.round(frame.borderRadius)} }}>`,
  ];

  for (const n of children) {
    const pos = `className="absolute" style={{ left: ${Math.round(n.x - frame.x)}, top: ${Math.round(n.y - frame.y)}, width: ${Math.round(n.width)}, height: ${Math.round(n.height)} }}`;
    if (n.kind === 'button-primary' || n.kind === 'button-secondary') {
      const cls =
        n.kind === 'button-primary'
          ? 'rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700'
          : 'rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50';
      lines.push(`      <div ${pos}>`);
      lines.push(`        <button type="button" className="h-full w-full ${cls}">{${jsxText(n.text)}}</button>`);
      lines.push('      </div>');
    } else if (n.kind === 'input' || n.kind === 'search-bar') {
      lines.push(`      <label ${pos}>`);
      if (n.kind === 'input' && n.text) {
        lines.push(`        <span className="mb-1 block text-xs font-semibold text-slate-700">{${jsxText(n.text)}}</span>`);
      }
      lines.push(`        <input type="text" placeholder={${jsxText(n.secondaryText ?? n.text)}} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900" />`);
      lines.push('      </label>');
    } else if (n.kind === 'textarea') {
      lines.push(`      <label ${pos}>`);
      lines.push(`        <span className="mb-1 block text-xs font-semibold text-slate-700">{${jsxText(n.text)}}</span>`);
      lines.push(`        <textarea placeholder={${jsxText(n.secondaryText ?? '')}} className="h-full w-full rounded-lg border border-slate-300 p-2 text-sm text-slate-900" />`);
      lines.push('      </label>');
    } else if (n.kind === 'heading') {
      lines.push(`      <h1 ${pos.replace('className="absolute"', 'className="absolute font-bold text-slate-900 text-2xl"')}>{${jsxText(n.text)}}</h1>`);
    } else if (n.kind === 'text-block') {
      lines.push(`      <p ${pos.replace('className="absolute"', 'className="absolute text-sm leading-relaxed text-slate-600"')}>{${jsxText(n.text)}}</p>`);
    } else if (n.kind === 'checkbox' || n.kind === 'radio') {
      lines.push(`      <label ${pos.replace('className="absolute"', 'className="absolute flex items-center gap-2 text-sm text-slate-800"')}>`);
      lines.push(`        <input type="${n.kind}" defaultChecked={${Boolean(n.checked)}} />`);
      lines.push(`        <span>{${jsxText(n.text)}}</span>`);
      lines.push('      </label>');
    } else if (n.kind === 'dropdown') {
      const opts = (n.secondaryText ?? 'Option 1\nOption 2')
        .split('\n')
        .map((o) => o.trim())
        .filter(Boolean);
      lines.push(`      <select ${pos.replace('className="absolute"', 'className="absolute rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800"')}>`);
      for (const opt of opts) {
        lines.push(`        <option>{${jsxText(opt)}}</option>`);
      }
      lines.push('      </select>');
    } else if (n.kind === 'card' || n.kind === 'popup') {
      lines.push(`      <section ${pos.replace('className="absolute"', 'className="absolute rounded-xl border border-slate-200 bg-white p-4 shadow-sm"')}>`);
      lines.push(`        <h2 className="text-base font-bold text-slate-900">{${jsxText(n.text)}}</h2>`);
      if (n.secondaryText) {
        lines.push(`        <p className="mt-1 text-sm text-slate-600">{${jsxText(n.secondaryText)}}</p>`);
      }
      lines.push('      </section>');
    } else {
      lines.push(`      <div ${pos.replace('className="absolute"', 'className="absolute flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs text-slate-700"')}>`);
      lines.push(`        {${jsxText(n.text || n.name)}}`);
      lines.push('      </div>');
    }
  }

  lines.push('    </div>');
  lines.push('  );');
  lines.push('}');
  return lines.join('\n');
}

export function downloadTextFile(text: string, filename: string, mime = 'text/plain;charset=utf-8'): void {
  downloadBlob(new Blob([text], { type: mime }), filename);
}
