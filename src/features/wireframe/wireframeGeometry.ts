import type {
  WireframeAnchor,
  WireframeConnectorStyle,
  WireframeNode,
} from '../../core/model';

export interface BoxRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface AlignmentGuide {
  axis: 'x' | 'y';
  pos: number;
  from: number;
  to: number;
}

export interface SpacingBadge {
  axis: 'x' | 'y';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  distance: number;
}

export const WIREFRAME_ANCHORS: readonly WireframeAnchor[] = [
  'top',
  'right',
  'bottom',
  'left',
];

export function snapValue(value: number, step: number, enabled: boolean): number {
  if (!enabled || step <= 1) return Math.round(value);
  return Math.round(value / step) * step;
}

export function getAnchorPoint(node: BoxRect, anchor: WireframeAnchor): Point {
  switch (anchor) {
    case 'top':
      return { x: node.x + node.width / 2, y: node.y };
    case 'right':
      return { x: node.x + node.width, y: node.y + node.height / 2 };
    case 'bottom':
      return { x: node.x + node.width / 2, y: node.y + node.height };
    case 'left':
      return { x: node.x, y: node.y + node.height / 2 };
  }
}

export function pickClosestAnchor(node: BoxRect, target: Point): WireframeAnchor {
  let best: WireframeAnchor = 'right';
  let bestDist = Infinity;
  for (const anchor of WIREFRAME_ANCHORS) {
    const pt = getAnchorPoint(node, anchor);
    const d = Math.hypot(pt.x - target.x, pt.y - target.y);
    if (d < bestDist) {
      bestDist = d;
      best = anchor;
    }
  }
  return best;
}

function anchorNormal(anchor: WireframeAnchor): Point {
  switch (anchor) {
    case 'top':
      return { x: 0, y: -1 };
    case 'right':
      return { x: 1, y: 0 };
    case 'bottom':
      return { x: 0, y: 1 };
    case 'left':
      return { x: -1, y: 0 };
  }
}

export function computeConnectorPath(
  from: Point,
  fromAnchor: WireframeAnchor,
  to: Point,
  toAnchor: WireframeAnchor,
  style: WireframeConnectorStyle,
): { d: string; mid: Point } {
  if (style === 'straight') {
    return {
      d: `M ${from.x} ${from.y} L ${to.x} ${to.y}`,
      mid: { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 },
    };
  }

  if (style === 'curved') {
    const dist = Math.max(48, Math.min(180, Math.hypot(to.x - from.x, to.y - from.y) * 0.45));
    const n1 = anchorNormal(fromAnchor);
    const n2 = anchorNormal(toAnchor);
    const c1 = { x: from.x + n1.x * dist, y: from.y + n1.y * dist };
    const c2 = { x: to.x + n2.x * dist, y: to.y + n2.y * dist };
    return {
      d: `M ${from.x} ${from.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${to.x} ${to.y}`,
      mid: {
        x: (from.x + 3 * c1.x + 3 * c2.x + to.x) / 8,
        y: (from.y + 3 * c1.y + 3 * c2.y + to.y) / 8,
      },
    };
  }

  // Orthogonal elbow connector leaving/entering perpendicular to each anchor.
  const stub = 24;
  const n1 = anchorNormal(fromAnchor);
  const n2 = anchorNormal(toAnchor);
  const p1 = { x: from.x + n1.x * stub, y: from.y + n1.y * stub };
  const p2 = { x: to.x + n2.x * stub, y: to.y + n2.y * stub };
  const horizontalStart = fromAnchor === 'left' || fromAnchor === 'right';
  const midX = (p1.x + p2.x) / 2;
  const midY = (p1.y + p2.y) / 2;
  const pts: Point[] = horizontalStart
    ? [from, p1, { x: midX, y: p1.y }, { x: midX, y: p2.y }, p2, to]
    : [from, p1, { x: p1.x, y: midY }, { x: p2.x, y: midY }, p2, to];

  return {
    d: pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' '),
    mid: { x: midX, y: midY },
  };
}

export function getNodesBounds(nodes: readonly BoxRect[]): BoxRect | null {
  if (nodes.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of nodes) {
    if (n.x < minX) minX = n.x;
    if (n.y < minY) minY = n.y;
    if (n.x + n.width > maxX) maxX = n.x + n.width;
    if (n.y + n.height > maxY) maxY = n.y + n.height;
  }
  return { x: minX, y: minY, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY) };
}

export function rectsOverlap(a: BoxRect, b: BoxRect): boolean {
  return (
    a.x <= b.x + b.width &&
    a.x + a.width >= b.x &&
    a.y <= b.y + b.height &&
    a.y + a.height >= b.y
  );
}

/**
 * Finds the smallest frame whose interior contains the center of `rect`.
 */
export function findContainingFrame(
  rect: BoxRect,
  nodes: readonly WireframeNode[],
  excludeIds: ReadonlySet<string>,
): WireframeNode | null {
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  let best: WireframeNode | null = null;
  let bestArea = Infinity;
  for (const n of nodes) {
    if (n.kind !== 'frame' || n.hidden || excludeIds.has(n.id)) continue;
    if (cx >= n.x && cx <= n.x + n.width && cy >= n.y && cy <= n.y + n.height) {
      const area = n.width * n.height;
      if (area < bestArea) {
        bestArea = area;
        best = n;
      }
    }
  }
  return best;
}

/**
 * Computes edge/center alignment guides and live pixel spacing measurements
 * against sibling nodes and parent frames while dragging.
 */
export function computeSmartGuides(
  dragRect: BoxRect,
  others: readonly BoxRect[],
  threshold = 6,
): {
  snapDx: number;
  snapDy: number;
  guides: AlignmentGuide[];
  spacings: SpacingBadge[];
} {
  const dragX = [
    dragRect.x,
    dragRect.x + dragRect.width / 2,
    dragRect.x + dragRect.width,
  ];
  const dragY = [
    dragRect.y,
    dragRect.y + dragRect.height / 2,
    dragRect.y + dragRect.height,
  ];

  let bestXDiff = threshold + 1;
  let snapDx = 0;
  let bestXGuide: AlignmentGuide | null = null;

  let bestYDiff = threshold + 1;
  let snapDy = 0;
  let bestYGuide: AlignmentGuide | null = null;

  for (const other of others) {
    const oX = [other.x, other.x + other.width / 2, other.x + other.width];
    const oY = [other.y, other.y + other.height / 2, other.y + other.height];

    for (const dx of dragX) {
      for (const ox of oX) {
        const diff = ox - dx;
        if (Math.abs(diff) < Math.abs(bestXDiff)) {
          bestXDiff = diff;
          snapDx = diff;
          bestXGuide = {
            axis: 'x',
            pos: ox,
            from: Math.min(dragRect.y, other.y) - 16,
            to: Math.max(dragRect.y + dragRect.height, other.y + other.height) + 16,
          };
        }
      }
    }

    for (const dy of dragY) {
      for (const oy of oY) {
        const diff = oy - dy;
        if (Math.abs(diff) < Math.abs(bestYDiff)) {
          bestYDiff = diff;
          snapDy = diff;
          bestYGuide = {
            axis: 'y',
            pos: oy,
            from: Math.min(dragRect.x, other.x) - 16,
            to: Math.max(dragRect.x + dragRect.width, other.x + other.width) + 16,
          };
        }
      }
    }
  }

  const guides: AlignmentGuide[] = [];
  if (Math.abs(bestXDiff) <= threshold && bestXGuide) guides.push(bestXGuide);
  else snapDx = 0;
  if (Math.abs(bestYDiff) <= threshold && bestYGuide) guides.push(bestYGuide);
  else snapDy = 0;

  const snapped: BoxRect = {
    ...dragRect,
    x: dragRect.x + snapDx,
    y: dragRect.y + snapDy,
  };

  // Compute nearest horizontal and vertical gaps to non-overlapping neighbours.
  const spacings: SpacingBadge[] = [];
  let minH: SpacingBadge | null = null;
  let minV: SpacingBadge | null = null;

  for (const other of others) {
    const vOverlap =
      Math.min(snapped.y + snapped.height, other.y + other.height) -
      Math.max(snapped.y, other.y);
    if (vOverlap > 4) {
      const yMid =
        (Math.max(snapped.y, other.y) +
          Math.min(snapped.y + snapped.height, other.y + other.height)) /
        2;
      if (other.x >= snapped.x + snapped.width) {
        const d = Math.round(other.x - (snapped.x + snapped.width));
        if (d > 0 && d <= 260 && (!minH || d < minH.distance)) {
          minH = { axis: 'x', x1: snapped.x + snapped.width, y1: yMid, x2: other.x, y2: yMid, distance: d };
        }
      } else if (snapped.x >= other.x + other.width) {
        const d = Math.round(snapped.x - (other.x + other.width));
        if (d > 0 && d <= 260 && (!minH || d < minH.distance)) {
          minH = { axis: 'x', x1: other.x + other.width, y1: yMid, x2: snapped.x, y2: yMid, distance: d };
        }
      }
    }

    const hOverlap =
      Math.min(snapped.x + snapped.width, other.x + other.width) -
      Math.max(snapped.x, other.x);
    if (hOverlap > 4) {
      const xMid =
        (Math.max(snapped.x, other.x) +
          Math.min(snapped.x + snapped.width, other.x + other.width)) /
        2;
      if (other.y >= snapped.y + snapped.height) {
        const d = Math.round(other.y - (snapped.y + snapped.height));
        if (d > 0 && d <= 260 && (!minV || d < minV.distance)) {
          minV = { axis: 'y', x1: xMid, y1: snapped.y + snapped.height, x2: xMid, y2: other.y, distance: d };
        }
      } else if (snapped.y >= other.y + other.height) {
        const d = Math.round(snapped.y - (other.y + other.height));
        if (d > 0 && d <= 260 && (!minV || d < minV.distance)) {
          minV = { axis: 'y', x1: xMid, y1: other.y + other.height, x2: xMid, y2: snapped.y, distance: d };
        }
      }
    }
  }

  if (minH) spacings.push(minH);
  if (minV) spacings.push(minV);

  return { snapDx, snapDy, guides, spacings };
}

/**
 * Ensures device frames always render before their child nodes in layer order
 * while preserving user ordering within frames and within children.
 */
export function sortNodesForRender(nodes: readonly WireframeNode[]): WireframeNode[] {
  const frames: WireframeNode[] = [];
  const rest: WireframeNode[] = [];
  for (const n of nodes) {
    if (n.kind === 'frame') frames.push(n);
    else rest.push(n);
  }
  return [...frames, ...rest];
}
