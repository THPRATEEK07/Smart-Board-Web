import type {
  WireframeAutoLayout,
  WireframeDevicePreset,
  WireframeNode,
} from '../../core/model';
import { createId } from '../../shared/utils/id';
import { getNodesBounds } from './wireframeGeometry';

export type AlignMode = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom';
export type DistributeMode = 'horizontal' | 'vertical';
export type MatchSizeMode = 'width' | 'height' | 'both';

export type WireframeStyleProps = Pick<
  WireframeNode,
  | 'fillColor'
  | 'textColor'
  | 'borderColor'
  | 'borderWidth'
  | 'borderStyle'
  | 'borderRadius'
  | 'fontFamily'
  | 'fontSize'
  | 'fontWeight'
  | 'textAlign'
  | 'padding'
  | 'gap'
>;

export function extractNodeStyle(node: WireframeNode): WireframeStyleProps {
  return {
    fillColor: node.fillColor,
    textColor: node.textColor,
    borderColor: node.borderColor,
    borderWidth: node.borderWidth,
    borderStyle: node.borderStyle,
    borderRadius: node.borderRadius,
    fontFamily: node.fontFamily,
    fontSize: node.fontSize,
    fontWeight: node.fontWeight,
    textAlign: node.textAlign,
    padding: node.padding,
    gap: node.gap,
  };
}

export function alignNodes(
  nodes: readonly WireframeNode[],
  selectedIds: ReadonlySet<string>,
  mode: AlignMode,
): WireframeNode[] {
  const targets = nodes.filter((n) => selectedIds.has(n.id) && !n.locked);
  const bounds = getNodesBounds(targets);
  if (targets.length < 2 || !bounds) return [...nodes];

  return nodes.map((n) => {
    if (!selectedIds.has(n.id) || n.locked) return n;
    switch (mode) {
      case 'left':
        return { ...n, x: Math.round(bounds.x) };
      case 'center':
        return { ...n, x: Math.round(bounds.x + (bounds.width - n.width) / 2) };
      case 'right':
        return { ...n, x: Math.round(bounds.x + bounds.width - n.width) };
      case 'top':
        return { ...n, y: Math.round(bounds.y) };
      case 'middle':
        return { ...n, y: Math.round(bounds.y + (bounds.height - n.height) / 2) };
      case 'bottom':
        return { ...n, y: Math.round(bounds.y + bounds.height - n.height) };
    }
  });
}

export function distributeNodes(
  nodes: readonly WireframeNode[],
  selectedIds: ReadonlySet<string>,
  mode: DistributeMode,
): WireframeNode[] {
  const targets = nodes.filter((n) => selectedIds.has(n.id) && !n.locked);
  if (targets.length < 3) return [...nodes];

  const updates = new Map<string, { x?: number; y?: number }>();
  if (mode === 'horizontal') {
    const sorted = [...targets].sort((a, b) => a.x - b.x);
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    if (!first || !last) return [...nodes];
    const totalW = sorted.reduce((sum, n) => sum + n.width, 0);
    const span = last.x + last.width - first.x;
    const gap = (span - totalW) / (sorted.length - 1);
    let cursor = first.x;
    for (const n of sorted) {
      updates.set(n.id, { x: Math.round(cursor) });
      cursor += n.width + gap;
    }
  } else {
    const sorted = [...targets].sort((a, b) => a.y - b.y);
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    if (!first || !last) return [...nodes];
    const totalH = sorted.reduce((sum, n) => sum + n.height, 0);
    const span = last.y + last.height - first.y;
    const gap = (span - totalH) / (sorted.length - 1);
    let cursor = first.y;
    for (const n of sorted) {
      updates.set(n.id, { y: Math.round(cursor) });
      cursor += n.height + gap;
    }
  }

  return nodes.map((n) => {
    const u = updates.get(n.id);
    return u ? { ...n, ...u } : n;
  });
}

export function matchNodeSizes(
  nodes: readonly WireframeNode[],
  selectedIds: ReadonlySet<string>,
  mode: MatchSizeMode,
): WireframeNode[] {
  const targets = nodes.filter((n) => selectedIds.has(n.id) && !n.locked);
  if (targets.length < 2) return [...nodes];
  const refW = Math.max(...targets.map((n) => n.width));
  const refH = Math.max(...targets.map((n) => n.height));
  return nodes.map((n) => {
    if (!selectedIds.has(n.id) || n.locked) return n;
    return {
      ...n,
      ...(mode === 'width' || mode === 'both' ? { width: Math.round(refW) } : {}),
      ...(mode === 'height' || mode === 'both' ? { height: Math.round(refH) } : {}),
    };
  });
}

/**
 * Arranges selected items into a neat evenly spaced row or grid anchored at
 * their current top-left corner.
 */
export function tidyUpNodes(
  nodes: readonly WireframeNode[],
  selectedIds: ReadonlySet<string>,
  gap = 20,
): WireframeNode[] {
  const targets = nodes.filter((n) => selectedIds.has(n.id) && !n.locked);
  const bounds = getNodesBounds(targets);
  if (targets.length < 2 || !bounds) return [...nodes];

  const sorted = [...targets].sort((a, b) =>
    Math.abs(a.y - b.y) < 32 ? a.x - b.x : a.y - b.y,
  );
  const cols =
    bounds.width >= bounds.height * 1.4
      ? sorted.length
      : Math.max(1, Math.ceil(Math.sqrt(sorted.length)));

  const cellW = Math.max(...sorted.map((n) => n.width));
  const cellH = Math.max(...sorted.map((n) => n.height));
  const pos = new Map<string, { x: number; y: number }>();
  sorted.forEach((n, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    pos.set(n.id, {
      x: Math.round(bounds.x + col * (cellW + gap)),
      y: Math.round(bounds.y + row * (cellH + gap)),
    });
  });

  return nodes.map((n) => {
    const p = pos.get(n.id);
    return p ? { ...n, x: p.x, y: p.y } : n;
  });
}

/**
 * Generates repeated copies in a row/grid with optional newline-separated sample labels.
 */
export function buildRepeatNodes(
  source: WireframeNode,
  cols: number,
  rows: number,
  gapX: number,
  gapY: number,
  sampleDataText: string,
): WireframeNode[] {
  const safeCols = Math.max(1, Math.min(10, Math.round(cols)));
  const safeRows = Math.max(1, Math.min(10, Math.round(rows)));
  const labels = sampleDataText
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);

  const created: WireframeNode[] = [];
  for (let r = 0; r < safeRows; r += 1) {
    for (let c = 0; c < safeCols; c += 1) {
      if (r === 0 && c === 0) continue;
      const idx = r * safeCols + c;
      const nextLabel = labels.length > 0 ? labels[idx % labels.length] : undefined;
      created.push({
        ...source,
        id: createId(),
        x: Math.round(source.x + c * (source.width + gapX)),
        y: Math.round(source.y + r * (source.height + gapY)),
        locked: false,
        ...(nextLabel !== undefined ? { text: nextLabel } : {}),
      });
    }
  }
  return created;
}

/**
 * Applies auto-layout rules to every direct child inside a device frame.
 */
export function applyFrameAutoLayout(
  nodes: readonly WireframeNode[],
  frameId: string,
  layout: WireframeAutoLayout,
): WireframeNode[] {
  const frame = nodes.find((n) => n.id === frameId && n.kind === 'frame');
  if (!frame || !layout.enabled) {
    return nodes.map((n) => (n.id === frameId ? { ...n, autoLayout: layout } : n));
  }

  const children = nodes.filter((n) => n.parentId === frameId && !n.hidden);
  const topOffset = frame.devicePreset === 'laptop' ? 28 : frame.devicePreset === 'phone' ? 20 : 0;
  const innerW = Math.max(40, frame.width - layout.padding * 2);
  const innerH = Math.max(40, frame.height - topOffset - layout.padding * 2);

  let cursorX = frame.x + layout.padding;
  let cursorY = frame.y + topOffset + layout.padding;
  const updates = new Map<string, Partial<WireframeNode>>();

  for (const child of children) {
    if (layout.direction === 'vertical') {
      const nextW = layout.align === 'stretch' ? innerW : child.width;
      const nextX =
        layout.align === 'center'
          ? frame.x + (frame.width - nextW) / 2
          : frame.x + layout.padding;
      updates.set(child.id, {
        x: Math.round(nextX),
        y: Math.round(cursorY),
        width: Math.round(nextW),
      });
      cursorY += child.height + layout.gap;
    } else {
      const nextH = layout.align === 'stretch' ? innerH : child.height;
      const nextY =
        layout.align === 'center'
          ? frame.y + topOffset + (frame.height - topOffset - nextH) / 2
          : frame.y + topOffset + layout.padding;
      updates.set(child.id, {
        x: Math.round(cursorX),
        y: Math.round(nextY),
        height: Math.round(nextH),
      });
      cursorX += child.width + layout.gap;
    }
  }

  return nodes.map((n) => {
    if (n.id === frameId) return { ...n, autoLayout: layout };
    const u = updates.get(n.id);
    return u ? { ...n, ...u } : n;
  });
}

/**
 * Scales and reflows a frame and all its children to adapt cleanly to another
 * device preset or custom width/height (undoable via wireframeHistory).
 */
export function adaptFrameToSize(
  nodes: readonly WireframeNode[],
  frameId: string,
  targetWidth: number,
  targetHeight: number,
  targetPreset: WireframeDevicePreset,
): WireframeNode[] {
  const frame = nodes.find((n) => n.id === frameId && n.kind === 'frame');
  if (!frame) return [...nodes];
  const nextW = Math.max(180, Math.round(targetWidth));
  const nextH = Math.max(240, Math.round(targetHeight));
  const sx = nextW / Math.max(1, frame.width);
  const sy = nextH / Math.max(1, frame.height);
  const oldRight = frame.x + frame.width;
  const newRight = frame.x + nextW;
  const widthGrowth = newRight - oldRight;

  // Nudge sibling frames (and their children) to the right if growing overlaps them.
  const shiftedFrameIds = new Set<string>();
  const shiftDx = widthGrowth > 0 ? widthGrowth + 40 : 0;
  if (shiftDx > 0) {
    for (const other of nodes) {
      if (other.kind !== 'frame' || other.id === frameId) continue;
      const vOverlap =
        Math.min(frame.y + Math.max(frame.height, nextH), other.y + other.height) >
        Math.max(frame.y, other.y);
      if (vOverlap && other.x >= oldRight - 8 && other.x < newRight + 24) {
        shiftedFrameIds.add(other.id);
      }
    }
  }

  return nodes.map((n) => {
    if (n.id === frameId) {
      return {
        ...n,
        width: nextW,
        height: nextH,
        devicePreset: targetPreset,
        borderRadius: targetPreset === 'phone' ? 28 : targetPreset === 'tablet' ? 20 : 12,
      };
    }
    if (n.parentId === frameId) {
      const relX = n.x - frame.x;
      const relY = n.y - frame.y;
      const scaledW = Math.max(24, Math.min(nextW - 8, Math.round(n.width * sx)));
      const scaledH = Math.max(24, Math.round(n.height * Math.min(1.25, Math.max(0.75, sy))));
      const nextX = frame.x + Math.max(0, Math.min(nextW - scaledW, Math.round(relX * sx)));
      const nextY = frame.y + Math.max(0, Math.min(nextH - scaledH, Math.round(relY * sy)));
      return { ...n, x: nextX, y: nextY, width: scaledW, height: scaledH };
    }
    if (shiftedFrameIds.has(n.id) || (n.parentId && shiftedFrameIds.has(n.parentId))) {
      return { ...n, x: Math.round(n.x + shiftDx) };
    }
    return n;
  });
}

export function findAndReplaceInNodes(
  nodes: readonly WireframeNode[],
  find: string,
  replace: string,
  caseSensitive = false,
): { nodes: WireframeNode[]; count: number } {
  const query = find.trim();
  if (!query) return { nodes: [...nodes], count: 0 };
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(escaped, caseSensitive ? 'g' : 'gi');
  let count = 0;

  const replaceStr = (str: string): string =>
    str.replace(regex, () => {
      count += 1;
      return replace;
    });

  const next = nodes.map((n) => {
    const nextText = replaceStr(n.text);
    const nextSecondary = n.secondaryText !== undefined ? replaceStr(n.secondaryText) : undefined;
    const nextName = replaceStr(n.name);
    if (nextText === n.text && nextSecondary === n.secondaryText && nextName === n.name) {
      return n;
    }
    return {
      ...n,
      text: nextText,
      name: nextName,
      ...(nextSecondary !== undefined ? { secondaryText: nextSecondary } : {}),
    };
  });

  return { nodes: next, count };
}

/**
 * Updates every linked copy of a reusable component while keeping each copy's
 * own position, parent frame, group, and lock state intact.
 */
export function syncComponentCopies(
  nodes: readonly WireframeNode[],
  componentId: string,
  template: WireframeNode,
): WireframeNode[] {
  return nodes.map((n) => {
    if (n.componentId !== componentId) return n;
    return {
      ...template,
      id: n.id,
      x: n.x,
      y: n.y,
      ...(n.parentId ? { parentId: n.parentId } : {}),
      ...(n.groupId ? { groupId: n.groupId } : {}),
      ...(n.locked !== undefined ? { locked: n.locked } : {}),
      ...(n.hidden !== undefined ? { hidden: n.hidden } : {}),
      componentId,
    };
  });
}
