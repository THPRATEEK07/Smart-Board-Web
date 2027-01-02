import {
  Command,
  Download,
  FolderKanban,
  Hand,
  Magnet,
  Maximize2,
  MousePointer2,
  PanelLeft,
  PanelRight,
  Play,
  Redo2,
  Replace,
  Spline,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  createEmptyWireframeScene,
  type BoardType,
  type WireframeAutoLayout,
  type WireframeConnector,
  type WireframeDevicePreset,
  type WireframeNode,
  type WireframeNodeKind,
  type WireframeScene,
  type WireframeTextStyle,
} from '../../core/model';
import { SaveStatusIndicator } from '../../core/persistence/SaveStatus';
import type { SaveStatus } from '../../core/persistence/useAutosave';
import { useDocumentStore } from '../../core/store';
import { createId } from '../../shared/utils/id';
import { ProjectTitleInput } from '../../app/ProjectTitleInput';
import { ProjectsDialog } from '../projects/ProjectsDialog';
import {
  createWireframeNode,
  DEVICE_FRAME_PRESETS,
  WIREFRAME_CATALOG,
} from './wireframeCatalog';
import { WireframeCanvas, type WireframeTool, type WireframeViewport } from './WireframeCanvas';
import {
  WireframeCommandPalette,
  type WireframeCommand,
} from './WireframeCommandPalette';
import { WireframeFindReplaceDialog } from './WireframeFindReplaceDialog';
import { findContainingFrame, getNodesBounds, snapValue } from './wireframeGeometry';
import { commitWireframeChange, useWireframeHistory } from './wireframeHistory';
import { WireframeInspector } from './WireframeInspector';
import {
  adaptFrameToSize,
  alignNodes,
  applyFrameAutoLayout,
  buildRepeatNodes,
  distributeNodes,
  extractNodeStyle,
  findAndReplaceInNodes,
  matchNodeSizes,
  syncComponentCopies,
  tidyUpNodes,
  type AlignMode,
  type DistributeMode,
  type MatchSizeMode,
  type WireframeStyleProps,
} from './wireframeLayoutOps';
import { WireframeRepeatDialog } from './WireframeRepeatDialog';
import { WireframeExportDialog } from './WireframeExportDialog';
import { WireframePreviewModal } from './WireframePreviewModal';
import { WireframeSidebar } from './WireframeSidebar';
import {
  buildStarterScreen,
  STARTER_SCREENS,
  type StarterScreenId,
} from './wireframeTemplates';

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
  const projectName = useDocumentStore((s) => s.project.name);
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
  const [repeatOpen, setRepeatOpen] = useState(false);
  const [findReplaceOpen, setFindReplaceOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [copiedStyle, setCopiedStyle] = useState<WireframeStyleProps | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const showNotice = useCallback((msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => {
      setStatusNotice((curr) => (curr === msg ? null : curr));
    }, 2600);
  }, []);

  const selectedNodes = useMemo(
    () => scene.nodes.filter((n) => selectedNodeIds.includes(n.id)),
    [scene.nodes, selectedNodeIds],
  );
  const allFrames = useMemo(
    () => scene.nodes.filter((n) => n.kind === 'frame' && !n.hidden),
    [scene.nodes],
  );
  const activeFrameId = useMemo(() => {
    const sel = selectedNodes[0];
    if (!sel) return allFrames[0]?.id ?? null;
    if (sel.kind === 'frame') return sel.id;
    return sel.parentId ?? allFrames[0]?.id ?? null;
  }, [allFrames, selectedNodes]);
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
      handleCommit((s) => {
        let nextNodes = [...s.nodes, node];
        if (node.parentId) {
          const parent = nextNodes.find((n) => n.id === node.parentId);
          if (parent?.autoLayout?.enabled) {
            nextNodes = applyFrameAutoLayout(nextNodes, parent.id, parent.autoLayout);
          }
        }
        return { ...s, nodes: nextNodes };
      });
      setTool('select');
      setSelectedNodeIds([node.id]);
      setSelectedConnectorId(null);
    },
    [handleCommit, readOnly, scene.gridSize, scene.nodes, scene.snapToGrid, selectedNodes, viewport],
  );

  const handleAddStarterScreen = useCallback(
    (screenId: StarterScreenId) => {
      if (readOnly) return;
      const existingFrames = scene.nodes.filter((n) => n.kind === 'frame');
      const offsetX =
        existingFrames.length > 0
          ? Math.max(...existingFrames.map((f) => f.x + f.width)) + 80
          : 60;
      const offsetY = 40;
      const screenNodes = buildStarterScreen(screenId, offsetX, offsetY);
      const frameId = screenNodes[0]?.id;
      handleCommit((s) => ({ ...s, nodes: [...s.nodes, ...screenNodes] }));
      if (frameId) setSelectedNodeIds([frameId]);
      showNotice(`Added ${STARTER_SCREENS.find((st) => st.id === screenId)?.label ?? 'starter'} screen.`);
    },
    [handleCommit, readOnly, scene.nodes, showNotice],
  );

  const handleInsertComponent = useCallback(
    (componentId: string) => {
      const master = (scene.components ?? []).find((c) => c.id === componentId);
      if (!master || readOnly) return;
      const cx = (window.innerWidth * 0.45 - viewport.offsetX) / viewport.scale;
      const cy = (window.innerHeight * 0.45 - viewport.offsetY) / viewport.scale;
      const instance: WireframeNode = {
        ...master.template,
        id: createId(),
        x: snapValue(cx - master.template.width / 2, scene.gridSize, scene.snapToGrid),
        y: snapValue(cy - master.template.height / 2, scene.gridSize, scene.snapToGrid),
        componentId: master.id,
        locked: false,
      };
      delete instance.parentId;
      delete instance.groupId;
      handleCommit((s) => ({ ...s, nodes: [...s.nodes, instance] }));
      setSelectedNodeIds([instance.id]);
    },
    [handleCommit, readOnly, scene.components, scene.gridSize, scene.snapToGrid, viewport],
  );

  const handleSaveAsComponent = useCallback(() => {
    const single = selectedNodes.length === 1 ? selectedNodes[0] : null;
    if (!single || single.kind === 'frame') return;
    const compId = createId();
    const label = single.name || single.text || 'Component';
    handleCommit((s) => ({
      ...s,
      components: [...(s.components ?? []), { id: compId, name: label, template: { ...single } }],
      nodes: s.nodes.map((n) => (n.id === single.id ? { ...n, componentId: compId } : n)),
    }));
    showNotice(`Saved "${label}" as a reusable component.`);
  }, [handleCommit, selectedNodes, showNotice]);

  const handleUpdateAllComponentCopies = useCallback(() => {
    const single = selectedNodes.length === 1 ? selectedNodes[0] : null;
    if (!single?.componentId) return;
    const compId = single.componentId;
    handleCommit((s) => ({
      ...s,
      components: (s.components ?? []).map((c) =>
        c.id === compId ? { ...c, template: { ...single } } : c,
      ),
      nodes: syncComponentCopies(s.nodes, compId, single),
    }));
    showNotice('Updated all copies of this component.');
  }, [handleCommit, selectedNodes, showNotice]);

  const handleDetachComponent = useCallback(() => {
    const single = selectedNodes.length === 1 ? selectedNodes[0] : null;
    if (!single?.componentId) return;
    handleCommit((s) => ({
      ...s,
      nodes: s.nodes.map((n) => {
        if (n.id !== single.id) return n;
        const copy = { ...n };
        delete copy.componentId;
        return copy;
      }),
    }));
  }, [handleCommit, selectedNodes]);

  const handleCopyStyle = useCallback(() => {
    const single = selectedNodes.length === 1 ? selectedNodes[0] : null;
    if (!single) return;
    setCopiedStyle(extractNodeStyle(single));
    showNotice('Copied style.');
  }, [selectedNodes, showNotice]);

  const handlePasteStyle = useCallback(() => {
    if (!copiedStyle || selectedNodeIds.length === 0) return;
    const idSet = new Set(selectedNodeIds);
    handleCommit((s) => ({
      ...s,
      nodes: s.nodes.map((n) => (idSet.has(n.id) ? { ...n, ...copiedStyle } : n)),
    }));
    showNotice('Applied copied style.');
  }, [copiedStyle, handleCommit, selectedNodeIds, showNotice]);

  const handleAlign = useCallback(
    (mode: AlignMode) => {
      const idSet = new Set(selectedNodeIds);
      handleCommit((s) => ({ ...s, nodes: alignNodes(s.nodes, idSet, mode) }));
    },
    [handleCommit, selectedNodeIds],
  );

  const handleDistribute = useCallback(
    (mode: DistributeMode) => {
      const idSet = new Set(selectedNodeIds);
      handleCommit((s) => ({ ...s, nodes: distributeNodes(s.nodes, idSet, mode) }));
    },
    [handleCommit, selectedNodeIds],
  );

  const handleMatchSize = useCallback(
    (mode: MatchSizeMode) => {
      const idSet = new Set(selectedNodeIds);
      handleCommit((s) => ({ ...s, nodes: matchNodeSizes(s.nodes, idSet, mode) }));
    },
    [handleCommit, selectedNodeIds],
  );

  const handleTidyUp = useCallback(() => {
    const idSet = new Set(selectedNodeIds);
    handleCommit((s) => ({ ...s, nodes: tidyUpNodes(s.nodes, idSet, 20) }));
  }, [handleCommit, selectedNodeIds]);

  const handleApplyRepeat = useCallback(
    (opts: { cols: number; rows: number; gapX: number; gapY: number; sampleData: string }) => {
      const single = selectedNodes.length === 1 ? selectedNodes[0] : null;
      if (!single) return;
      const copies = buildRepeatNodes(
        single,
        opts.cols,
        opts.rows,
        opts.gapX,
        opts.gapY,
        opts.sampleData,
      );
      if (copies.length === 0) return;
      handleCommit((s) => ({ ...s, nodes: [...s.nodes, ...copies] }));
      setSelectedNodeIds([single.id, ...copies.map((c) => c.id)]);
      showNotice(`Added ${copies.length} repeated copies.`);
    },
    [handleCommit, selectedNodes, showNotice],
  );

  const handleSetAutoLayout = useCallback(
    (frameId: string, layout: WireframeAutoLayout) => {
      handleCommit((s) => ({
        ...s,
        nodes: applyFrameAutoLayout(s.nodes, frameId, layout),
      }));
    },
    [handleCommit],
  );

  const handleAdaptFrame = useCallback(
    (frameId: string, preset: Exclude<WireframeDevicePreset, 'custom'>) => {
      const target = DEVICE_FRAME_PRESETS[preset];
      handleCommit((s) => ({
        ...s,
        nodes: adaptFrameToSize(s.nodes, frameId, target.width, target.height, preset),
      }));
      showNotice(`Adapted screen to ${target.label} (${target.width}×${target.height}).`);
    },
    [handleCommit, showNotice],
  );

  const handleSaveColor = useCallback(
    (color: string) => {
      if (!color || color === 'transparent') return;
      handleCommit((s) => {
        const prev = s.savedColors ?? [];
        if (prev.some((c) => c.toLowerCase() === color.toLowerCase())) return s;
        return { ...s, savedColors: [...prev, color] };
      });
      showNotice('Saved colour.');
    },
    [handleCommit, showNotice],
  );

  const handleSaveTextStyle = useCallback(() => {
    const single = selectedNodes.length === 1 ? selectedNodes[0] : null;
    if (!single) return;
    const style: WireframeTextStyle = {
      id: createId(),
      name: single.name.slice(0, 24) || 'Style',
      fontFamily: single.fontFamily,
      fontSize: single.fontSize,
      fontWeight: single.fontWeight,
      textAlign: single.textAlign,
      textColor: single.textColor,
    };
    handleCommit((s) => ({
      ...s,
      savedTextStyles: [...(s.savedTextStyles ?? []), style],
    }));
    showNotice(`Saved text style "${style.name}".`);
  }, [handleCommit, selectedNodes, showNotice]);

  const handleApplyTextStyle = useCallback(
    (style: WireframeTextStyle) => {
      if (selectedNodeIds.length === 0) return;
      const idSet = new Set(selectedNodeIds);
      handleCommit((s) => ({
        ...s,
        nodes: s.nodes.map((n) =>
          idSet.has(n.id)
            ? {
                ...n,
                fontFamily: style.fontFamily,
                fontSize: style.fontSize,
                fontWeight: style.fontWeight,
                textAlign: style.textAlign,
                textColor: style.textColor,
              }
            : n,
        ),
      }));
    },
    [handleCommit, selectedNodeIds],
  );

  const handleUpdateNodes = useCallback(
    (ids: readonly string[], patch: Partial<WireframeNode>) => {
      const idSet = new Set(ids);
      handleCommit((s) => ({
        ...s,
        nodes: s.nodes.map((n) => {
          if (!idSet.has(n.id)) return n;
          const merged = { ...n, ...patch };
          if ('linkToFrameId' in patch && !patch.linkToFrameId) {
            delete merged.linkToFrameId;
          }
          return merged;
        }),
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
          const updated = { ...n };
          if (updated.parentId && delSet.has(updated.parentId)) {
            delete updated.parentId;
          }
          if (updated.linkToFrameId && delSet.has(updated.linkToFrameId)) {
            delete updated.linkToFrameId;
          }
          return updated;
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

  const commands = useMemo<WireframeCommand[]>(() => {
    const list: WireframeCommand[] = [
      { id: 'tool-select', label: 'Select tool', group: 'Tools', run: () => setTool('select') },
      { id: 'tool-pan', label: 'Pan tool', group: 'Tools', run: () => setTool('hand') },
      { id: 'tool-connect', label: 'Connector arrow tool', group: 'Tools', run: () => setTool('connect') },
      { id: 'toggle-snap', label: 'Toggle snap to grid', group: 'Canvas', run: () => handleCommit((s) => ({ ...s, snapToGrid: !s.snapToGrid })) },
      { id: 'zoom-fit', label: 'Zoom to fit all', group: 'Canvas', run: handleZoomToFit },
      { id: 'preview', label: 'Preview clickable prototype', group: 'Preview', run: () => setPreviewOpen(true) },
      { id: 'export', label: 'Export PNG / SVG / PDF / React code', group: 'Export', run: () => setExportOpen(true) },
      { id: 'find-replace', label: 'Find and replace text', group: 'Edit', run: () => setFindReplaceOpen(true) },
      { id: 'undo', label: 'Undo', group: 'Edit', run: () => void useWireframeHistory.getState().undo(slideId) },
      { id: 'redo', label: 'Redo', group: 'Edit', run: () => void useWireframeHistory.getState().redo(slideId) },
      { id: 'repeat', label: 'Repeat in row or grid', group: 'Layout', run: () => setRepeatOpen(true) },
      { id: 'copy-style', label: 'Copy style', group: 'Style', run: handleCopyStyle },
      { id: 'paste-style', label: 'Paste style', group: 'Style', run: handlePasteStyle },
      { id: 'save-comp', label: 'Save as reusable component', group: 'Components', run: handleSaveAsComponent },
      { id: 'align-left', label: 'Align left', group: 'Align', run: () => handleAlign('left') },
      { id: 'align-center', label: 'Align center', group: 'Align', run: () => handleAlign('center') },
      { id: 'align-right', label: 'Align right', group: 'Align', run: () => handleAlign('right') },
      { id: 'align-top', label: 'Align top', group: 'Align', run: () => handleAlign('top') },
      { id: 'align-middle', label: 'Align middle', group: 'Align', run: () => handleAlign('middle') },
      { id: 'tidy-up', label: 'Tidy up selection', group: 'Align', run: handleTidyUp },
      { id: 'group', label: 'Group selection', group: 'Arrange', run: handleGroupSelected },
      { id: 'ungroup', label: 'Ungroup selection', group: 'Arrange', run: handleUngroupSelected },
      { id: 'lock', label: 'Lock / Unlock selection', group: 'Arrange', run: handleToggleLockSelected },
    ];
    for (const sc of STARTER_SCREENS) {
      list.push({
        id: `screen-${sc.id}`,
        label: `Add ${sc.label} starter screen`,
        group: 'Screens',
        keywords: sc.description,
        run: () => handleAddStarterScreen(sc.id),
      });
    }
    for (const item of WIREFRAME_CATALOG) {
      list.push({
        id: `block-${item.kind}${item.devicePreset ? `-${item.devicePreset}` : ''}`,
        label: `Add ${item.label}`,
        group: 'Library',
        keywords: item.keywords,
        run: () =>
          handleAddItem(item.kind, {
            width: item.width,
            height: item.height,
            ...(item.devicePreset ? { devicePreset: item.devicePreset, text: item.label, name: item.label } : {}),
          }),
      });
    }
    return list;
  }, [
    handleAddItem,
    handleAddStarterScreen,
    handleAlign,
    handleCommit,
    handleCopyStyle,
    handleGroupSelected,
    handlePasteStyle,
    handleSaveAsComponent,
    handleTidyUp,
    handleToggleLockSelected,
    handleUngroupSelected,
    handleZoomToFit,
    slideId,
  ]);

  // Keyboard shortcuts isolated to Wireframe workspace.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (mod && key === 'k') {
        e.preventDefault();
        setCommandOpen((o) => !o);
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      if (mod && e.altKey && key === 'c') {
        e.preventDefault();
        handleCopyStyle();
        return;
      }
      if (mod && e.altKey && key === 'v') {
        e.preventDefault();
        handlePasteStyle();
        return;
      }
      if (mod && key === 'f') {
        e.preventDefault();
        setFindReplaceOpen(true);
        return;
      }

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
    handleCopyStyle,
    handleDeleteSelected,
    handleDuplicateSelected,
    handleGroupSelected,
    handlePasteStyle,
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
            data-testid="wf-open-preview"
            aria-label="Preview clickable prototype"
            title="Preview prototype"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-md bg-accent px-2.5 text-xs font-bold text-on-accent hover:opacity-90"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Preview</span>
          </button>
          <button
            type="button"
            data-testid="wf-open-export"
            aria-label="Export and code handoff"
            title="Export PNG, SVG, PDF, project file or React code"
            onClick={() => setExportOpen(true)}
            className="inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center gap-1 rounded-md border border-border bg-surface px-2 text-xs font-bold text-ink hover:bg-surface-hover"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden xl:inline">Export</span>
          </button>
          <button
            type="button"
            data-testid="wf-open-commands"
            aria-label="Quick command search"
            title="Quick command search (Ctrl+K)"
            onClick={() => setCommandOpen(true)}
            className="hidden min-h-9 cursor-pointer items-center gap-1 rounded-md border border-border bg-surface px-2 text-xs font-bold text-ink hover:bg-surface-hover sm:inline-flex"
          >
            <Command className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden xl:inline">Commands</span>
          </button>
          <button
            type="button"
            data-testid="wf-open-find-replace"
            aria-label="Find and replace text"
            title="Find and replace text"
            onClick={() => setFindReplaceOpen(true)}
            className="hidden min-h-9 min-w-9 cursor-pointer items-center justify-center rounded-md border border-border text-ink hover:bg-surface-hover md:inline-flex"
          >
            <Replace className="h-4 w-4" aria-hidden="true" />
          </button>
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
              components={scene.components ?? []}
              selectedNodeIds={selectedNodeIds}
              selectedConnectorId={selectedConnectorId}
              onAddItem={(kind, overrides) => handleAddItem(kind, overrides)}
              onAddStarterScreen={handleAddStarterScreen}
              onInsertComponent={handleInsertComponent}
              onDeleteComponent={(compId) =>
                handleCommit((s) => ({
                  ...s,
                  components: (s.components ?? []).filter((c) => c.id !== compId),
                }))
              }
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
              allFrames={allFrames}
              selectedNodes={selectedNodes}
              selectedConnector={selectedConnector}
              snapToGrid={scene.snapToGrid}
              gridSize={scene.gridSize}
              hasCopiedStyle={copiedStyle !== null}
              savedColors={scene.savedColors ?? []}
              savedTextStyles={scene.savedTextStyles ?? []}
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
              onAlign={handleAlign}
              onDistribute={handleDistribute}
              onMatchSize={handleMatchSize}
              onTidyUp={handleTidyUp}
              onOpenRepeat={() => setRepeatOpen(true)}
              onCopyStyle={handleCopyStyle}
              onPasteStyle={handlePasteStyle}
              onSaveAsComponent={handleSaveAsComponent}
              onUpdateAllComponentCopies={handleUpdateAllComponentCopies}
              onDetachComponent={handleDetachComponent}
              onSaveColor={handleSaveColor}
              onSaveTextStyle={handleSaveTextStyle}
              onApplyTextStyle={handleApplyTextStyle}
              onDeleteTextStyle={(id) =>
                handleCommit((s) => ({
                  ...s,
                  savedTextStyles: (s.savedTextStyles ?? []).filter((st) => st.id !== id),
                }))
              }
              onSetAutoLayout={handleSetAutoLayout}
              onAdaptFrame={handleAdaptFrame}
              onOpenPreview={() => setPreviewOpen(true)}
            />
          </div>
        ) : null}
      </div>

      {statusNotice ? (
        <div
          role="status"
          className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-lg"
        >
          {statusNotice}
        </div>
      ) : null}

      <WireframeRepeatDialog
        open={repeatOpen}
        sourceLabel={selectedNodes[0]?.text ?? 'Item 1'}
        onOpenChange={setRepeatOpen}
        onApply={handleApplyRepeat}
      />

      <WireframeFindReplaceDialog
        open={findReplaceOpen}
        nodes={scene.nodes}
        onOpenChange={setFindReplaceOpen}
        onReplaceAll={(find, replace, cs) => {
          const res = findAndReplaceInNodes(scene.nodes, find, replace, cs);
          if (res.count === 0) return;
          handleCommit((s) => ({ ...s, nodes: findAndReplaceInNodes(s.nodes, find, replace, cs).nodes }));
          showNotice(`Replaced ${res.count} ${res.count === 1 ? 'match' : 'matches'}.`);
        }}
      />

      <WireframeCommandPalette
        open={commandOpen}
        commands={commands}
        onOpenChange={setCommandOpen}
      />

      {previewOpen ? (
        <WireframePreviewModal
          key={activeFrameId ?? 'none'}
          open
          scene={scene}
          initialFrameId={activeFrameId}
          onClose={() => setPreviewOpen(false)}
        />
      ) : null}

      <WireframeExportDialog
        open={exportOpen}
        projectName={projectName}
        scene={scene}
        selectedFrameId={activeFrameId}
        onOpenChange={setExportOpen}
        onExportProjectJson={onDownloadBackup}
      />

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
