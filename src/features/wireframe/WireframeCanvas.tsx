import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  WireframeAnchor,
  WireframeConnector,
  WireframeNode,
  WireframeNodeKind,
  WireframeScene,
} from '../../core/model';
import { createId } from '../../shared/utils/id';
import {
  computeConnectorPath,
  computeSmartGuides,
  findContainingFrame,
  getAnchorPoint,
  pickClosestAnchor,
  rectsOverlap,
  snapValue,
  sortNodesForRender,
  type AlignmentGuide,
  type BoxRect,
  type Point,
  type SpacingBadge,
} from './wireframeGeometry';
import { WireframeNodeView, type ResizeHandle } from './WireframeNodeView';

export type WireframeTool = 'select' | 'hand' | 'connect';

export interface WireframeViewport {
  scale: number;
  offsetX: number;
  offsetY: number;
}

export interface WireframeCanvasProps {
  scene: WireframeScene;
  tool: WireframeTool;
  viewport: WireframeViewport;
  selectedNodeIds: readonly string[];
  selectedConnectorId: string | null;
  editingNodeId: string | null;
  onViewportChange: (next: WireframeViewport) => void;
  onSelectNodes: (ids: string[]) => void;
  onSelectConnector: (id: string | null) => void;
  onRequestEdit: (nodeId: string | null) => void;
  onDropCatalogItem: (
    kind: WireframeNodeKind,
    worldPos: Point,
    overrides?: Partial<WireframeNode>,
  ) => void;
  onCommitScene: (updater: (scene: WireframeScene) => WireframeScene) => void;
  onPreviewScene: (updater: (scene: WireframeScene) => WireframeScene) => void;
  onPushSnapshot: (snapshot: WireframeScene) => void;
}

const MIN_SCALE = 0.15;
const MAX_SCALE = 4;

type DragAction =
  | {
      kind: 'pan';
      pointerId: number;
      startClient: Point;
      startOffset: Point;
    }
  | {
      kind: 'move';
      pointerId: number;
      startWorld: Point;
      snapshot: WireframeScene;
      movingIds: string[];
      initialPositions: Map<string, Point>;
      dragBounds: BoxRect;
      moved: boolean;
    }
  | {
      kind: 'resize';
      pointerId: number;
      nodeId: string;
      handle: ResizeHandle;
      startWorld: Point;
      startRect: BoxRect;
      snapshot: WireframeScene;
      moved: boolean;
    }
  | {
      kind: 'marquee';
      pointerId: number;
      startWorld: Point;
    }
  | {
      kind: 'connect';
      pointerId: number;
      fromId: string;
      fromAnchor: WireframeAnchor;
      currentWorld: Point;
    };

function clampScale(s: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, s));
}

export function WireframeCanvas({
  scene,
  tool,
  viewport,
  selectedNodeIds,
  selectedConnectorId,
  editingNodeId,
  onViewportChange,
  onSelectNodes,
  onSelectConnector,
  onRequestEdit,
  onDropCatalogItem,
  onCommitScene,
  onPreviewScene,
  onPushSnapshot,
}: WireframeCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const vpRef = useRef(viewport);
  const sceneRef = useRef(scene);

  useEffect(() => {
    vpRef.current = viewport;
  }, [viewport]);

  useEffect(() => {
    sceneRef.current = scene;
  }, [scene]);

  const dragRef = useRef<DragAction | null>(null);
  const lastTapRef = useRef<{ nodeId: string; time: number } | null>(null);
  const [guides, setGuides] = useState<AlignmentGuide[]>([]);
  const [spacings, setSpacings] = useState<SpacingBadge[]>([]);
  const [marquee, setMarquee] = useState<BoxRect | null>(null);
  const [connectPreview, setConnectPreview] = useState<{
    from: Point;
    fromAnchor: WireframeAnchor;
    to: Point;
  } | null>(null);
  const [pendingConnectFrom, setPendingConnectFrom] = useState<{
    nodeId: string;
    anchor: WireframeAnchor;
  } | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const selectedSet = useMemo(() => new Set(selectedNodeIds), [selectedNodeIds]);
  const sortedNodes = useMemo(() => sortNodesForRender(scene.nodes), [scene.nodes]);
  const nodesById = useMemo(() => {
    const map = new Map<string, WireframeNode>();
    for (const n of scene.nodes) map.set(n.id, n);
    return map;
  }, [scene.nodes]);

  const clientToWorld = useCallback((clientX: number, clientY: number): Point => {
    const rect = containerRef.current?.getBoundingClientRect();
    const vp = vpRef.current;
    const lx = clientX - (rect?.left ?? 0);
    const ly = clientY - (rect?.top ?? 0);
    return {
      x: (lx - vp.offsetX) / vp.scale,
      y: (ly - vp.offsetY) / vp.scale,
    };
  }, []);

  // Native non-passive wheel handler for zero-warning pointer-anchored zoom & pan.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const vp = vpRef.current;
      if (e.ctrlKey || e.metaKey || tool !== 'hand') {
        const anchor = { x: e.clientX - rect.left, y: e.clientY - rect.top };
        const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
        const nextScale = clampScale(vp.scale * factor);
        const wx = (anchor.x - vp.offsetX) / vp.scale;
        const wy = (anchor.y - vp.offsetY) / vp.scale;
        onViewportChange({
          scale: nextScale,
          offsetX: anchor.x - wx * nextScale,
          offsetY: anchor.y - wy * nextScale,
        });
      } else {
        onViewportChange({
          scale: vp.scale,
          offsetX: vp.offsetX - e.deltaX,
          offsetY: vp.offsetY - e.deltaY,
        });
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [onViewportChange, tool]);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button === 1 || tool === 'hand') {
      e.currentTarget.setPointerCapture?.(e.pointerId);
      dragRef.current = {
        kind: 'pan',
        pointerId: e.pointerId,
        startClient: { x: e.clientX, y: e.clientY },
        startOffset: { x: vpRef.current.offsetX, y: vpRef.current.offsetY },
      };
      return;
    }

    if (e.button !== 0) return;
    onRequestEdit(null);
    onSelectConnector(null);
    setPendingConnectFrom(null);

    const startWorld = clientToWorld(e.clientX, e.clientY);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = { kind: 'marquee', pointerId: e.pointerId, startWorld };
    onSelectNodes([]);
    setMarquee({ x: startWorld.x, y: startWorld.y, width: 0, height: 0 });
  };

  const handleStartDragNode = useCallback(
    (e: React.PointerEvent, node: WireframeNode) => {
      if (tool === 'hand' || e.button === 1) return;
      e.stopPropagation();
      if (e.button !== 0) return;

      if (tool === 'connect') {
        if (!pendingConnectFrom) {
          const anchor = pickClosestAnchor(node, clientToWorld(e.clientX, e.clientY));
          setPendingConnectFrom({ nodeId: node.id, anchor });
        } else if (pendingConnectFrom.nodeId !== node.id) {
          const fromNode = nodesById.get(pendingConnectFrom.nodeId);
          if (fromNode) {
            // Choose facing anchors automatically between the two nodes so arrows
            // route cleanly between edges instead of crossing across labels.
            const fromCenter = {
              x: fromNode.x + fromNode.width / 2,
              y: fromNode.y + fromNode.height / 2,
            };
            const toCenter = {
              x: node.x + node.width / 2,
              y: node.y + node.height / 2,
            };
            const fromAnchor = pickClosestAnchor(fromNode, toCenter);
            const toAnchor = pickClosestAnchor(node, fromCenter);
            const newConn: WireframeConnector = {
              id: createId(),
              fromId: fromNode.id,
              fromAnchor,
              toId: node.id,
              toAnchor,
              color: '#334155',
              strokeWidth: 2,
              style: 'orthogonal',
              arrowEnd: true,
            };
            onCommitScene((s) => ({ ...s, connectors: [...s.connectors, newConn] }));
            onSelectConnector(newConn.id);
            onSelectNodes([]);
          }
          setPendingConnectFrom(null);
        }
        return;
      }

      onSelectConnector(null);
      const currentScene = sceneRef.current;

      // Expand selection to include group mates.
      const expandGroup = (seedIds: string[]): string[] => {
        const groupIds = new Set<string>();
        for (const id of seedIds) {
          const g = currentScene.nodes.find((n) => n.id === id)?.groupId;
          if (g) groupIds.add(g);
        }
        if (groupIds.size === 0) return seedIds;
        return currentScene.nodes
          .filter((n) => seedIds.includes(n.id) || (n.groupId && groupIds.has(n.groupId)))
          .map((n) => n.id);
      };

      let nextSelected: string[];
      if (e.shiftKey) {
        const exists = selectedSet.has(node.id);
        nextSelected = exists
          ? selectedNodeIds.filter((id) => id !== node.id)
          : expandGroup([...selectedNodeIds, node.id]);
      } else if (selectedSet.has(node.id)) {
        nextSelected = expandGroup([...selectedNodeIds]);
      } else {
        nextSelected = expandGroup([node.id]);
      }
      onSelectNodes(nextSelected);

      if (node.locked) return;

      // Moving a frame also carries its attached child nodes.
      const movingSet = new Set(nextSelected.filter((id) => !nodesById.get(id)?.locked));
      for (const id of [...movingSet]) {
        const n = nodesById.get(id);
        if (n?.kind === 'frame') {
          for (const child of currentScene.nodes) {
            if (child.parentId === n.id && !child.locked) {
              movingSet.add(child.id);
            }
          }
        }
      }
      const movingIds = [...movingSet];
      const initialPositions = new Map<string, Point>();
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const id of movingIds) {
        const n = nodesById.get(id);
        if (!n) continue;
        initialPositions.set(id, { x: n.x, y: n.y });
        if (n.x < minX) minX = n.x;
        if (n.y < minY) minY = n.y;
        if (n.x + n.width > maxX) maxX = n.x + n.width;
        if (n.y + n.height > maxY) maxY = n.y + n.height;
      }

      // Support both mouse dblclick and quick touch double-tap on a node to edit its label.
      const now = performance.now();
      const prevTap = lastTapRef.current;
      if (
        prevTap &&
        prevTap.nodeId === node.id &&
        now - prevTap.time < 420 &&
        !node.locked &&
        node.kind !== 'icon'
      ) {
        lastTapRef.current = null;
        onSelectNodes([node.id]);
        onRequestEdit(node.id);
        return;
      }
      lastTapRef.current = { nodeId: node.id, time: now };

      // Capture pointer only after real drag movement begins (inside pointermove) so
      // click and dblclick events keep firing directly on the node element.
      dragRef.current = {
        kind: 'move',
        pointerId: e.pointerId,
        startWorld: clientToWorld(e.clientX, e.clientY),
        snapshot: currentScene,
        movingIds,
        initialPositions,
        dragBounds: { x: minX, y: minY, width: maxX - minX, height: maxY - minY },
        moved: false,
      };
    },
    [
      clientToWorld,
      nodesById,
      onCommitScene,
      onRequestEdit,
      onSelectConnector,
      onSelectNodes,
      pendingConnectFrom,
      selectedNodeIds,
      selectedSet,
      tool,
    ],
  );

  const handleStartResize = useCallback(
    (e: React.PointerEvent, node: WireframeNode, handle: ResizeHandle) => {
      if (node.locked) return;
      containerRef.current?.setPointerCapture?.(e.pointerId);
      dragRef.current = {
        kind: 'resize',
        pointerId: e.pointerId,
        nodeId: node.id,
        handle,
        startWorld: clientToWorld(e.clientX, e.clientY),
        startRect: { x: node.x, y: node.y, width: node.width, height: node.height },
        snapshot: sceneRef.current,
        moved: false,
      };
    },
    [clientToWorld],
  );

  const handleStartConnect = useCallback(
    (e: React.PointerEvent, node: WireframeNode, anchor: WireframeAnchor) => {
      const startPt = getAnchorPoint(node, anchor);
      containerRef.current?.setPointerCapture?.(e.pointerId);
      dragRef.current = {
        kind: 'connect',
        pointerId: e.pointerId,
        fromId: node.id,
        fromAnchor: anchor,
        currentWorld: startPt,
      };
      setConnectPreview({ from: startPt, fromAnchor: anchor, to: startPt });
    },
    [],
  );

  const handleFinishConnect = useCallback(
    (toNode: WireframeNode, toAnchor: WireframeAnchor) => {
      const d = dragRef.current;
      if (!d || d.kind !== 'connect' || d.fromId === toNode.id) return;
      const newConn: WireframeConnector = {
        id: createId(),
        fromId: d.fromId,
        fromAnchor: d.fromAnchor,
        toId: toNode.id,
        toAnchor,
        color: '#334155',
        strokeWidth: 2,
        style: 'orthogonal',
        arrowEnd: true,
      };
      onCommitScene((s) => ({ ...s, connectors: [...s.connectors, newConn] }));
      onSelectConnector(newConn.id);
      onSelectNodes([]);
      dragRef.current = null;
      setConnectPreview(null);
    },
    [onCommitScene, onSelectConnector, onSelectNodes],
  );

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;

    if (d.kind === 'pan') {
      onViewportChange({
        scale: vpRef.current.scale,
        offsetX: d.startOffset.x + (e.clientX - d.startClient.x),
        offsetY: d.startOffset.y + (e.clientY - d.startClient.y),
      });
      return;
    }

    const world = clientToWorld(e.clientX, e.clientY);

    if (d.kind === 'marquee') {
      setMarquee({
        x: Math.min(d.startWorld.x, world.x),
        y: Math.min(d.startWorld.y, world.y),
        width: Math.abs(world.x - d.startWorld.x),
        height: Math.abs(world.y - d.startWorld.y),
      });
      return;
    }

    if (d.kind === 'connect') {
      d.currentWorld = world;
      const fromNode = nodesById.get(d.fromId);
      if (fromNode) {
        setConnectPreview({
          from: getAnchorPoint(fromNode, d.fromAnchor),
          fromAnchor: d.fromAnchor,
          to: world,
        });
      }
      return;
    }

    if (d.kind === 'move') {
      const rawDx = world.x - d.startWorld.x;
      const rawDy = world.y - d.startWorld.y;
      if (!d.moved && Math.hypot(rawDx, rawDy) < 3) return;
      if (!d.moved) {
        d.moved = true;
        lastTapRef.current = null;
        containerRef.current?.setPointerCapture?.(e.pointerId);
      }

      const s = sceneRef.current;
      const snappedX = snapValue(d.dragBounds.x + rawDx, s.gridSize, s.snapToGrid);
      const snappedY = snapValue(d.dragBounds.y + rawDy, s.gridSize, s.snapToGrid);
      let dx = snappedX - d.dragBounds.x;
      let dy = snappedY - d.dragBounds.y;

      const movingSet = new Set(d.movingIds);
      const others = s.nodes.filter((n) => !n.hidden && !movingSet.has(n.id));
      const smart = computeSmartGuides(
        { ...d.dragBounds, x: d.dragBounds.x + dx, y: d.dragBounds.y + dy },
        others,
        6 / Math.max(0.25, vpRef.current.scale),
      );
      dx += smart.snapDx;
      dy += smart.snapDy;
      setGuides(smart.guides);
      setSpacings(smart.spacings);

      onPreviewScene((curr) => ({
        ...curr,
        nodes: curr.nodes.map((n) => {
          const start = d.initialPositions.get(n.id);
          if (!start) return n;
          return { ...n, x: Math.round(start.x + dx), y: Math.round(start.y + dy) };
        }),
      }));
      return;
    }

    if (d.kind === 'resize') {
      d.moved = true;
      const s = sceneRef.current;
      const dx = world.x - d.startWorld.x;
      const dy = world.y - d.startWorld.y;
      let { x, y, width, height } = d.startRect;
      const minSize = 24;

      if (d.handle.includes('e')) width = Math.max(minSize, snapValue(width + dx, s.gridSize, s.snapToGrid));
      if (d.handle.includes('s')) height = Math.max(minSize, snapValue(height + dy, s.gridSize, s.snapToGrid));
      if (d.handle.includes('w')) {
        const nextW = Math.max(minSize, snapValue(width - dx, s.gridSize, s.snapToGrid));
        x += width - nextW;
        width = nextW;
      }
      if (d.handle.includes('n')) {
        const nextH = Math.max(minSize, snapValue(height - dy, s.gridSize, s.snapToGrid));
        y += height - nextH;
        height = nextH;
      }

      onPreviewScene((curr) => ({
        ...curr,
        nodes: curr.nodes.map((n) =>
          n.id === d.nodeId ? { ...n, x, y, width, height } : n,
        ),
      }));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    setGuides([]);
    setSpacings([]);

    if (d.kind === 'marquee') {
      if (marquee && (marquee.width > 4 || marquee.height > 4)) {
        const hits = sceneRef.current.nodes
          .filter((n) => !n.hidden && rectsOverlap(n, marquee))
          .map((n) => n.id);
        onSelectNodes(hits);
      }
      setMarquee(null);
      return;
    }

    if (d.kind === 'connect') {
      const target = sceneRef.current.nodes.find(
        (n) =>
          !n.hidden &&
          n.id !== d.fromId &&
          d.currentWorld.x >= n.x - 16 &&
          d.currentWorld.x <= n.x + n.width + 16 &&
          d.currentWorld.y >= n.y - 16 &&
          d.currentWorld.y <= n.y + n.height + 16,
      );
      if (target) {
        const newConn: WireframeConnector = {
          id: createId(),
          fromId: d.fromId,
          fromAnchor: d.fromAnchor,
          toId: target.id,
          toAnchor: pickClosestAnchor(target, d.currentWorld),
          color: '#334155',
          strokeWidth: 2,
          style: 'orthogonal',
          arrowEnd: true,
        };
        onCommitScene((s) => ({ ...s, connectors: [...s.connectors, newConn] }));
        onSelectConnector(newConn.id);
        onSelectNodes([]);
      }
      setConnectPreview(null);
      return;
    }

    if (d.kind === 'move' && d.moved) {
      // Re-parent non-frame moved items to whichever frame now contains them.
      const movingSet = new Set(d.movingIds);
      onPreviewScene((curr) => ({
        ...curr,
        nodes: curr.nodes.map((n) => {
          if (!movingSet.has(n.id) || n.kind === 'frame') return n;
          if (n.parentId && movingSet.has(n.parentId)) return n;
          const frame = findContainingFrame(n, curr.nodes, movingSet);
          if (frame) return { ...n, parentId: frame.id };
          if (n.parentId) {
            const copy = { ...n };
            delete copy.parentId;
            return copy;
          }
          return n;
        }),
      }));
      onPushSnapshot(d.snapshot);
      return;
    }

    if (d.kind === 'resize' && d.moved) {
      onPushSnapshot(d.snapshot);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const raw = e.dataTransfer.getData('application/x-sketora-wireframe');
    if (!raw) return;
    try {
      const payload = JSON.parse(raw) as {
        kind: WireframeNodeKind;
        devicePreset?: WireframeNode['devicePreset'];
        width?: number;
        height?: number;
        label?: string;
      };
      const world = clientToWorld(e.clientX, e.clientY);
      const w = payload.width ?? 180;
      const h = payload.height ?? 60;
      onDropCatalogItem(
        payload.kind,
        {
          x: snapValue(world.x - w / 2, scene.gridSize, scene.snapToGrid),
          y: snapValue(world.y - h / 2, scene.gridSize, scene.snapToGrid),
        },
        {
          ...(payload.width ? { width: payload.width } : {}),
          ...(payload.height ? { height: payload.height } : {}),
          ...(payload.devicePreset ? { devicePreset: payload.devicePreset } : {}),
          ...(payload.devicePreset && payload.label
            ? { text: payload.label, name: payload.label }
            : {}),
        },
      );
    } catch {
      // Ignore malformed drop payload
    }
  };

  const dotStep = Math.max(12, Math.max(8, scene.gridSize * 2) * viewport.scale);

  return (
    <div
      ref={containerRef}
      data-testid="wf-canvas"
      onPointerDown={handleStagePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={handleDrop}
      className={`relative h-full min-h-0 flex-1 overflow-hidden bg-slate-100 select-none ${
        tool === 'hand'
          ? 'cursor-grab active:cursor-grabbing'
          : tool === 'connect'
            ? 'cursor-crosshair'
            : 'cursor-default'
      } ${isDragOver ? 'ring-2 ring-inset ring-accent' : ''}`}
      style={{
        touchAction: 'none',
        backgroundImage: `radial-gradient(circle, rgba(100,116,139,0.28) 1px, transparent 1px)`,
        backgroundSize: `${dotStep}px ${dotStep}px`,
        backgroundPosition: `${viewport.offsetX}px ${viewport.offsetY}px`,
      }}
    >
      <div
        className="absolute top-0 left-0 origin-top-left"
        style={{
          transform: `translate3d(${viewport.offsetX}px, ${viewport.offsetY}px, 0) scale(${viewport.scale})`,
          willChange: 'transform',
        }}
      >
        {/* Wireframe nodes (frames first, then UI blocks/notes/flowchart) */}
        {sortedNodes.map((node) => (
          <WireframeNodeView
            key={node.id}
            node={node}
            selected={selectedSet.has(node.id)}
            showSingleHandles={selectedNodeIds.length === 1 && selectedSet.has(node.id)}
            showConnectorPorts={tool === 'connect' || connectPreview !== null}
            isEditing={editingNodeId === node.id}
            isConnectSource={pendingConnectFrom?.nodeId === node.id}
            scale={viewport.scale}
            onStartDrag={handleStartDragNode}
            onStartResize={handleStartResize}
            onStartConnect={handleStartConnect}
            onFinishConnect={handleFinishConnect}
            onRequestEdit={onRequestEdit}
            onCommitEdit={(nodeId, nextText) => {
              onRequestEdit(null);
              const existing = nodesById.get(nodeId);
              if (!existing || existing.text === nextText) return;
              onCommitScene((s) => ({
                ...s,
                nodes: s.nodes.map((n) => (n.id === nodeId ? { ...n, text: nextText } : n)),
              }));
            }}
            onCancelEdit={() => onRequestEdit(null)}
          />
        ))}

        {/* Connectors layer: sits cleanly above frames and behind UI widgets so lines never cross labels */}
        <svg
          className="pointer-events-none absolute top-0 left-0 overflow-visible"
          width="1"
          height="1"
          style={{ zIndex: 5 }}
        >
          <defs>
            <marker
              id="wf-arrow"
              markerWidth="10"
              markerHeight="8"
              refX="9"
              refY="4"
              orient="auto"
            >
              <polygon points="0 0, 10 4, 0 8" fill="context-stroke" />
            </marker>
          </defs>

          {scene.connectors.map((conn) => {
            const fromNode = nodesById.get(conn.fromId);
            const toNode = nodesById.get(conn.toId);
            if (!fromNode || !toNode || fromNode.hidden || toNode.hidden) return null;
            const fromPt = getAnchorPoint(fromNode, conn.fromAnchor);
            const toPt = getAnchorPoint(toNode, conn.toAnchor);
            const { d, mid } = computeConnectorPath(
              fromPt,
              conn.fromAnchor,
              toPt,
              conn.toAnchor,
              conn.style,
            );
            const isSelected = selectedConnectorId === conn.id;
            return (
              <g key={conn.id} className="pointer-events-auto cursor-pointer">
                <path
                  d={d}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={Math.max(12, conn.strokeWidth + 10)}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onSelectNodes([]);
                    onSelectConnector(conn.id);
                  }}
                />
                <path
                  d={d}
                  fill="none"
                  stroke={isSelected ? '#1D5CD7' : conn.color}
                  strokeWidth={isSelected ? conn.strokeWidth + 1 : conn.strokeWidth}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  markerEnd={conn.arrowEnd ? 'url(#wf-arrow)' : undefined}
                />
                {conn.label ? (
                  <g transform={`translate(${mid.x}, ${mid.y})`}>
                    <rect
                      x={-Math.max(24, conn.label.length * 4 + 8)}
                      y={-11}
                      width={Math.max(48, conn.label.length * 8 + 16)}
                      height={22}
                      rx={11}
                      fill="#FFFFFF"
                      stroke={isSelected ? '#1D5CD7' : '#CBD5E1'}
                      strokeWidth="1.5"
                    />
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="12"
                      fontWeight="bold"
                      fill="#1E293B"
                    >
                      {conn.label}
                    </text>
                  </g>
                ) : null}
              </g>
            );
          })}
        </svg>

        {/* Top SVG overlay for drag previews, alignment guides, spacing badges & marquee */}
        <svg
          className="pointer-events-none absolute top-0 left-0 overflow-visible"
          width="1"
          height="1"
          style={{ zIndex: 40 }}
        >
          {connectPreview ? (() => {
            const { d } = computeConnectorPath(
              connectPreview.from,
              connectPreview.fromAnchor,
              connectPreview.to,
              'left',
              'curved',
            );
            return (
              <path
                d={d}
                fill="none"
                stroke="#1D5CD7"
                strokeWidth="2.5"
                strokeDasharray="6 4"
                markerEnd="url(#wf-arrow)"
              />
            );
          })() : null}

          {guides.map((g, i) =>
            g.axis === 'x' ? (
              <line
                key={`gx-${i}`}
                x1={g.pos}
                y1={g.from}
                x2={g.pos}
                y2={g.to}
                stroke="#E11D48"
                strokeWidth={1.5 / Math.max(0.25, viewport.scale)}
                strokeDasharray="4 3"
              />
            ) : (
              <line
                key={`gy-${i}`}
                x1={g.from}
                y1={g.pos}
                x2={g.to}
                y2={g.pos}
                stroke="#E11D48"
                strokeWidth={1.5 / Math.max(0.25, viewport.scale)}
                strokeDasharray="4 3"
              />
            ),
          )}

          {spacings.map((sp, i) => (
            <g key={`sp-${i}`}>
              <line
                x1={sp.x1}
                y1={sp.y1}
                x2={sp.x2}
                y2={sp.y2}
                stroke="#E11D48"
                strokeWidth={1.5 / Math.max(0.25, viewport.scale)}
              />
              <rect
                x={(sp.x1 + sp.x2) / 2 - 20}
                y={(sp.y1 + sp.y2) / 2 - 10}
                width={40}
                height={20}
                rx={4}
                fill="#E11D48"
              />
              <text
                x={(sp.x1 + sp.x2) / 2}
                y={(sp.y1 + sp.y2) / 2}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="11"
                fontWeight="bold"
                fill="#FFFFFF"
              >
                {sp.distance}px
              </text>
            </g>
          ))}

          {marquee ? (
            <rect
              x={marquee.x}
              y={marquee.y}
              width={marquee.width}
              height={marquee.height}
              fill="rgba(29, 92, 215, 0.1)"
              stroke="#1D5CD7"
              strokeWidth={1.5 / Math.max(0.25, viewport.scale)}
              strokeDasharray="5 4"
            />
          ) : null}
        </svg>
      </div>

      {scene.nodes.length === 0 ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
          <div className="max-w-sm rounded-xl border border-dashed border-slate-400 bg-white/90 p-5 text-center shadow-sm">
            <p className="m-0 text-base font-bold text-ink">Start your wireframe</p>
            <p className="mt-1 mb-0 text-sm text-ink-muted">
              Pick a Phone, Tablet, or Laptop frame from the Library on the left, then drag or tap buttons, inputs, cards, and sticky notes onto it.
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
