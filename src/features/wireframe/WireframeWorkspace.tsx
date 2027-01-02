import {
  FolderKanban,
  Hand,
  Magnet,
  Maximize2,
  MousePointer2,
  PanelLeft,
  PanelRight,
  Redo2,
  Spline,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  createEmptyWireframeScene,
  type BoardType,
  type WireframeConnector,
  type WireframeNode,
  type WireframeNodeKind,
  type WireframeScene,
} from '../../core/model';
import { SaveStatusIndicator } from '../../core/persistence/SaveStatus';
import type { SaveStatus } from '../../core/persistence/useAutosave';
import { useDocumentStore } from '../../core/store';
import { createId } from '../../shared/utils/id';
import { ProjectTitleInput } from '../../app/ProjectTitleInput';
import { ProjectsDialog } from '../projects/ProjectsDialog';
import { createWireframeNode } from './wireframeCatalog';
import { WireframeCanvas, type WireframeTool, type WireframeViewport } from './WireframeCanvas';
import { findContainingFrame, getNodesBounds, snapValue } from './wireframeGeometry';
import { commitWireframeChange, useWireframeHistory } from './wireframeHistory';
import { WireframeInspector } from './WireframeInspector';
import { WireframeSidebar } from './WireframeSidebar';

export interface WireframeWorkspaceProps {
  projectId: string;
  slideId: string;
  saveStatus: SaveStatus;
  readOnly: boolean;
  onDownloadBackup: () => void;
  onSelectProject: (id: string) => Promise<void>;
  onCreateNew: (boardType: BoardType) => Promise<void>;
  onDuplicateCurrent: () => Promise<void>;
  onDeleteProject: (id: string) => Promise<void>;
}

export default function WireframeWorkspace({
  projectId,
  slideId,
  saveStatus,
  readOnly,
  onDownloadBackup,
  onSelectProject,
  onCreateNew,
  onDuplicateCurrent,
  onDeleteProject,
}: WireframeWorkspaceProps) {
  const slide = useDocumentStore((s) => s.slidesById[slideId]);
  const scene = useMemo(
    () => slide?.wireframe ?? createEmptyWireframeScene(),
    [slide?.wireframe],
  );
  const canUndo = useWireframeHistory(
    (s) => (s.stacks[slideId]?.past.length ?? 0) > 0,
  );
  const canRedo = useWireframeHistory(
    (s) => (s.stacks[slideId]?.future.length ?? 0) > 0,
  );

  const [tool, setTool] = useState<WireframeTool>('select');
  const [viewport, setViewport] = useState<WireframeViewport>({
    scale: 0.9,
    offsetX: 80,
    offsetY: 80,
  });
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);
  const [selectedConnectorId, setSelectedConnectorId] = useState<string | null>(null);
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [leftOpen, setLeftOpen] = useState(() =>
    typeof window === 'undefined' ? true : window.innerWidth >= 768,
  );
  const [rightOpen, setRightOpen] = useState(() =>
    typeof window === 'undefined' ? true : window.innerWidth >= 1024,
  );
  const [projectsOpen, setProjectsOpen] = useState(false);

  const selectedNodes = useMemo(
    () => scene.nodes.filter((n) => selectedNodeIds.includes(n.id)),
    [scene.nodes, selectedNodeIds],
  );
  const selectedConnector = useMemo(
    () => scene.connectors.find((c) => c.id === selectedConnectorId) ?? null,
    [scene.connectors, selectedConnectorId],
  );

  const handleCommit = useCallback(
    (updater: (s: WireframeScene) => WireframeScene) => {
      if (readOnly) return;
      commitWireframeChange(slideId, updater, true);
    },
    [readOnly, slideId],
  );

  const handlePreview = useCallback(
    (updater: (s: WireframeScene) => WireframeScene) => {
      if (readOnly) return;
      commitWireframeChange(slideId, updater, false);
    },
    [readOnly, slideId],
  );

  const handlePushSnapshot = useCallback(
    (snapshot: WireframeScene) => {
      useWireframeHistory.getState().pushSnapshot(slideId, snapshot);
    },
    [slideId],
  );

  const handleAddItem = useCallback(
    (kind: WireframeNodeKind, overrides?: Partial<WireframeNode>, worldPos?: { x: number; y: number }) => {
      if (readOnly) return;
      const w = overrides?.width ?? 180;
      const h = overrides?.height ?? 60;
      // Place inside selected frame or centred in the visible canvas.
      const targetFrame = selectedNodes.length === 1 && selectedNodes[0]?.kind === 'frame' ? selectedNodes[0] : null;
      const cx = (window.innerWidth * 0.45 - viewport.offsetX) / viewport.scale;
      const cy = (window.innerHeight * 0.45 - viewport.offsetY) / viewport.scale;
      const rawX =
        worldPos?.x ??
        (targetFrame && kind !== 'frame'
          ? targetFrame.x + (targetFrame.width - w) / 2
          : cx - w / 2 + (scene.nodes.length % 5) * 18);
      const rawY =
        worldPos?.y ??
        (targetFrame && kind !== 'frame'
          ? targetFrame.y + 80 + (scene.nodes.filter((n) => n.parentId === targetFrame.id).length % 6) * 56
          : cy - h / 2 + (scene.nodes.length % 5) * 18);

      const x = snapValue(rawX, scene.gridSize, scene.snapToGrid);
      const y = snapValue(rawY, scene.gridSize, scene.snapToGrid);
      const node = createWireframeNode(kind, x, y, overrides);
      if (kind !== 'frame') {
        const host = targetFrame ?? findContainingFrame(node, scene.nodes, new Set([node.id]));
        if (host) node.parentId = host.id;
      }
      handleCommit((s) => ({ ...s, nodes: [...s.nodes, node] }));
      setTool('select');
      setSelectedNodeIds([node.id]);
      setSelectedConnectorId(null);
    },
    [handleCommit, readOnly, scene.gridSize, scene.nodes, scene.snapToGrid, selectedNodes, viewport],
  );

  const handleUpdateNodes = useCallback(
    (ids: readonly string[], patch: Partial<WireframeNode>) => {
      const idSet = new Set(ids);
      handleCommit((s) => ({
        ...s,
        nodes: s.nodes.map((n) => (idSet.has(n.id) ? { ...n, ...patch } : n)),
      }));
    },
    [handleCommit],
  );

  const handleUpdateConnector = useCallback(
    (id: string, patch: Partial<WireframeConnector>) => {
      handleCommit((s) => ({
        ...s,
        connectors: s.connectors.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      }));
    },
    [handleCommit],
  );

  const handleDeleteSelected = useCallback(() => {
    if (selectedConnectorId) {
      const cid = selectedConnectorId;
      handleCommit((s) => ({
        ...s,
        connectors: s.connectors.filter((c) => c.id !== cid),
      }));
      setSelectedConnectorId(null);
      return;
    }
    if (selectedNodeIds.length === 0) return;
    const delSet = new Set(selectedNodeIds.filter((id) => !scene.nodes.find((n) => n.id === id)?.locked));
    if (delSet.size === 0) return;
    handleCommit((s) => ({
      ...s,
      nodes: s.nodes
        .filter((n) => !delSet.has(n.id))
        .map((n) => {
          if (n.parentId && delSet.has(n.parentId)) {
            const copy = { ...n };
            delete copy.parentId;
            return copy;
          }
          return n;
        }),
      connectors: s.connectors.filter((c) => !delSet.has(c.fromId) && !delSet.has(c.toId)),
    }));
    setSelectedNodeIds([]);
  }, [handleCommit, scene.nodes, selectedConnectorId, selectedNodeIds]);

  const handleDuplicateSelected = useCallback(() => {
    if (selectedNodeIds.length === 0) return;
    const srcSet = new Set(selectedNodeIds);
    const idMap = new Map<string, string>();
    const clones: WireframeNode[] = [];
    for (const n of scene.nodes) {
      if (!srcSet.has(n.id)) continue;
      const nextId = createId();
      idMap.set(n.id, nextId);
      clones.push({
        ...n,
        id: nextId,
        x: n.x + 24,
        y: n.y + 24,
        locked: false,
      });
    }
    for (const c of clones) {
      if (c.parentId && idMap.has(c.parentId)) {
        c.parentId = idMap.get(c.parentId);
      }
    }
    handleCommit((s) => ({ ...s, nodes: [...s.nodes, ...clones] }));
    setSelectedNodeIds(clones.map((c) => c.id));
  }, [handleCommit, scene.nodes, selectedNodeIds]);

  const handleGroupSelected = useCallback(() => {
    if (selectedNodeIds.length < 2) return;
    const gid = createId();
    const idSet = new Set(selectedNodeIds);
    handleCommit((s) => ({
      ...s,
      nodes: s.nodes.map((n) => (idSet.has(n.id) ? { ...n, groupId: gid } : n)),
    }));
  }, [handleCommit, selectedNodeIds]);

  const handleUngroupSelected = useCallback(() => {
    const idSet = new Set(selectedNodeIds);
    handleCommit((s) => ({
      ...s,
      nodes: s.nodes.map((n) => {
        if (!idSet.has(n.id) || !n.groupId) return n;
        const copy = { ...n };
        delete copy.groupId;
        return copy;
      }),
    }));
  }, [handleCommit, selectedNodeIds]);

  const handleToggleLockSelected = useCallback(() => {
    if (selectedNodeIds.length === 0) return;
    const idSet = new Set(selectedNodeIds);
    const anyUnlocked = scene.nodes.some((n) => idSet.has(n.id) && !n.locked);
    handleCommit((s) => ({
      ...s,
      nodes: s.nodes.map((n) => (idSet.has(n.id) ? { ...n, locked: anyUnlocked } : n)),
    }));
  }, [handleCommit, scene.nodes, selectedNodeIds]);

  const handleMoveLayer = useCallback(
    (nodeId: string, dir: 'up' | 'down') => {
      handleCommit((s) => {
        const idx = s.nodes.findIndex((n) => n.id === nodeId);
        if (idx === -1) return s;
        const targetIdx = dir === 'up' ? Math.min(s.nodes.length - 1, idx + 1) : Math.max(0, idx - 1);
        if (targetIdx === idx) return s;
        const next = [...s.nodes];
        const [item] = next.splice(idx, 1);
        if (!item) return s;
        next.splice(targetIdx, 0, item);
        return { ...s, nodes: next };
      });
    },
    [handleCommit],
  );

  const handleZoomToFit = useCallback(() => {
    const bounds = getNodesBounds(scene.nodes.filter((n) => !n.hidden));
    if (!bounds) {
      setViewport({ scale: 0.9, offsetX: 80, offsetY: 80 });
      return;
    }
    const availW = Math.max(300, window.innerWidth - (leftOpen ? 256 : 0) - (rightOpen ? 256 : 0) - 80);
    const availH = Math.max(240, window.innerHeight - 136);
    const s = Math.max(0.15, Math.min(2, Math.min(availW / bounds.width, availH / bounds.height)));
    setViewport({
      scale: s,
      offsetX: (availW + 80 - bounds.width * s) / 2 - bounds.x * s,
      offsetY: (availH + 80 - bounds.height * s) / 2 - bounds.y * s,
    });
  }, [leftOpen, rightOpen, scene.nodes]);

  // Keyboard shortcuts isolated to Wireframe workspace.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      if (mod && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) useWireframeHistory.getState().redo(slideId);
        else useWireframeHistory.getState().undo(slideId);
        return;
      }
      if (mod && key === 'd') {
        e.preventDefault();
        handleDuplicateSelected();
        return;
      }
      if (mod && key === 'g') {
        e.preventDefault();
        if (e.shiftKey) handleUngroupSelected();
        else handleGroupSelected();
        return;
      }
      if (key === 'delete' || key === 'backspace') {
        e.preventDefault();
        handleDeleteSelected();
        return;
      }
      if (mod) return;
      if (key === 'v') setTool('select');
      else if (key === 'h') setTool('hand');
      else if (key === 'c') setTool('connect');
      else if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key) && selectedNodeIds.length > 0) {
        e.preventDefault();
        const step = e.shiftKey ? 16 : scene.snapToGrid ? scene.gridSize : 1;
        const dx = key === 'arrowleft' ? -step : key === 'arrowright' ? step : 0;
        const dy = key === 'arrowup' ? -step : key === 'arrowdown' ? step : 0;
        const idSet = new Set(selectedNodeIds);
        handleCommit((s) => ({
          ...s,
          nodes: s.nodes.map((n) => (idSet.has(n.id) && !n.locked ? { ...n, x: n.x + dx, y: n.y + dy } : n)),
        }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleCommit,
    handleDeleteSelected,
    handleDuplicateSelected,
    handleGroupSelected,
    handleUngroupSelected,
    scene.gridSize,
    scene.snapToGrid,
    selectedNodeIds,
    slideId,
  ]);

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-surface text-ink">
      <header className="flex h-14 shrink-0 items-center justify-between gap-1 overflow-x-auto border-b border-border bg-surface px-2 shadow-xs">
        <div className="flex min-w-0 shrink-0 items-center gap-1">
          <a
            href={import.meta.env.BASE_URL}
            aria-label="SKETORA Home"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md p-1 text-sm font-bold text-ink no-underline hover:bg-surface-hover"
          >
            <img src={`${import.meta.env.BASE_URL}logo.png`} alt="" className="h-6 w-6 rounded" />
            <span className="hidden sm:inline">SKETORA</span>
          </a>
          <button
            type="button"
            aria-label="Boards"
            onClick={() => setProjectsOpen(true)}
            className="inline-flex min-h-9 min-w-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-border px-2 text-xs font-bold text-ink hover:bg-surface-hover"
          >
            <FolderKanban className="h-4 w-4" aria-hidden="true" />
            <span className="hidden md:inline">Boards</span>
          </button>
          <span className="hidden rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-bold text-accent sm:inline">
            Wireframe
          </span>
          <div className="hidden min-w-0 max-w-44 md:block">
            <ProjectTitleInput />
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1" role="toolbar" aria-label="Wireframe tools">
          {(
            [
              ['select', MousePointer2, 'Select'],
              ['hand', Hand, 'Pan'],
              ['connect', Spline, 'Connect'],
            ] as const
          ).map(([id, Icon, label]) => (
            <button
              key={id}
              type="button"
              data-testid={`wf-tool-${id}`}
              aria-pressed={tool === id}
              aria-label={label}
              title={label}
              onClick={() => setTool(id)}
              className={`inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center gap-1 rounded-md px-2 text-xs font-bold ${
                tool === id
                  ? 'bg-accent text-on-accent'
                  : 'border border-border bg-surface text-ink hover:bg-surface-hover'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{label}</span>
            </button>
          ))}
          <button
            type="button"
            aria-label="Toggle snap to grid"
            aria-pressed={scene.snapToGrid}
            onClick={() => handleCommit((s) => ({ ...s, snapToGrid: !s.snapToGrid }))}
            className={`inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center gap-1 rounded-md border px-2 text-xs font-bold ${
              scene.snapToGrid
                ? 'border-accent bg-accent-soft text-accent'
                : 'border-border bg-surface text-ink-muted hover:bg-surface-hover'
            }`}
          >
            <Magnet className="h-4 w-4" aria-hidden="true" />
            <span className="hidden lg:inline">Snap</span>
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            aria-label="Undo"
            disabled={!canUndo}
            onClick={() => useWireframeHistory.getState().undo(slideId)}
            className="inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center rounded-md border border-border text-ink hover:bg-surface-hover disabled:opacity-35"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Redo"
            disabled={!canRedo}
            onClick={() => useWireframeHistory.getState().redo(slideId)}
            className="hidden min-h-9 min-w-9 cursor-pointer items-center justify-center rounded-md border border-border text-ink hover:bg-surface-hover disabled:opacity-35 sm:inline-flex"
          >
            <Redo2 className="h-4 w-4" />
          </button>

          <div className="hidden items-center gap-0.5 rounded-md border border-border px-1 lg:flex">
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() =>
                setViewport((v) => ({ ...v, scale: Math.max(0.15, v.scale / 1.2) }))
              }
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded hover:bg-surface-hover"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <span className="min-w-11 text-center text-xs font-bold" data-testid="wf-zoom-pct">
              {Math.round(viewport.scale * 100)}%
            </span>
            <button
              type="button"
              aria-label="Zoom in"
              onClick={() =>
                setViewport((v) => ({ ...v, scale: Math.min(4, v.scale * 1.2) }))
              }
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded hover:bg-surface-hover"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Zoom to fit"
              title="Zoom to fit"
              onClick={handleZoomToFit}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded hover:bg-surface-hover"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="hidden sm:block">
            <SaveStatusIndicator status={saveStatus} onDownloadBackup={onDownloadBackup} />
          </div>

          <button
            type="button"
            aria-label="Toggle library panel"
            onClick={() => setLeftOpen((o) => !o)}
            className="inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center rounded-md border border-border text-ink hover:bg-surface-hover"
          >
            <PanelLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Toggle properties panel"
            onClick={() => setRightOpen((o) => !o)}
            className="inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center rounded-md border border-border text-ink hover:bg-surface-hover"
          >
            <PanelRight className="h-4 w-4" />
          </button>
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {leftOpen ? (
          <div className="absolute inset-y-0 left-0 z-40 shadow-xl md:static md:z-auto md:shadow-none">
            <WireframeSidebar
            nodes={scene.nodes}
            connectors={scene.connectors}
            selectedNodeIds={selectedNodeIds}
            selectedConnectorId={selectedConnectorId}
            onAddItem={(kind, overrides) => handleAddItem(kind, overrides)}
            onSelectNode={(id, additive) => {
              setSelectedConnectorId(null);
              setSelectedNodeIds((prev) =>
                additive
                  ? prev.includes(id)
                    ? prev.filter((p) => p !== id)
                    : [...prev, id]
                  : [id],
              );
            }}
            onSelectConnector={(id) => {
              setSelectedNodeIds([]);
              setSelectedConnectorId(id);
            }}
            onToggleHidden={(id) =>
              handleCommit((s) => ({
                ...s,
                nodes: s.nodes.map((n) => (n.id === id ? { ...n, hidden: !n.hidden } : n)),
              }))
            }
            onToggleLock={(id) =>
              handleCommit((s) => ({
                ...s,
                nodes: s.nodes.map((n) => (n.id === id ? { ...n, locked: !n.locked } : n)),
              }))
            }
            onMoveLayer={handleMoveLayer}
            onDeleteNode={(id) => {
              setSelectedNodeIds([id]);
              handleCommit((s) => ({
                ...s,
                nodes: s.nodes.filter((n) => n.id !== id),
                connectors: s.connectors.filter((c) => c.fromId !== id && c.toId !== id),
              }));
              setSelectedNodeIds((prev) => prev.filter((p) => p !== id));
            }}
            onDeleteConnector={(id) => {
              handleCommit((s) => ({
                ...s,
                connectors: s.connectors.filter((c) => c.id !== id),
              }));
              if (selectedConnectorId === id) setSelectedConnectorId(null);
            }}
          />
          </div>
        ) : null}

        <WireframeCanvas
          scene={scene}
          tool={tool}
          viewport={viewport}
          selectedNodeIds={selectedNodeIds}
          selectedConnectorId={selectedConnectorId}
          editingNodeId={editingNodeId}
          onViewportChange={setViewport}
          onSelectNodes={setSelectedNodeIds}
          onSelectConnector={setSelectedConnectorId}
          onRequestEdit={setEditingNodeId}
          onDropCatalogItem={(kind, worldPos, overrides) =>
            handleAddItem(kind, overrides, worldPos)
          }
          onCommitScene={handleCommit}
          onPreviewScene={handlePreview}
          onPushSnapshot={handlePushSnapshot}
        />

        {rightOpen ? (
          <div className="absolute inset-y-0 right-0 z-40 shadow-xl lg:static lg:z-auto lg:shadow-none">
            <WireframeInspector
              selectedNodes={selectedNodes}
              selectedConnector={selectedConnector}
              snapToGrid={scene.snapToGrid}
              gridSize={scene.gridSize}
              onUpdateNodes={handleUpdateNodes}
              onUpdateConnector={handleUpdateConnector}
              onDeleteSelected={handleDeleteSelected}
              onDuplicateSelected={handleDuplicateSelected}
              onGroupSelected={handleGroupSelected}
              onUngroupSelected={handleUngroupSelected}
              onToggleLockSelected={handleToggleLockSelected}
              onSetGridOptions={(snapToGrid, gridSize) =>
                handleCommit((s) => ({ ...s, snapToGrid, gridSize }))
              }
            />
          </div>
        ) : null}
      </div>

      <ProjectsDialog
        open={projectsOpen}
        currentProjectId={projectId}
        readOnly={readOnly}
        onOpenChange={setProjectsOpen}
        onSelectProject={onSelectProject}
        onCreateNew={onCreateNew}
        onDuplicateCurrent={onDuplicateCurrent}
        onDeleteProject={onDeleteProject}
      />
    </div>
  );
}
