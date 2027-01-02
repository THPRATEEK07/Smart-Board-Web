import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Lock,
  Plus,
  Search,
  Trash2,
  Unlock,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  WireframeComponentMaster,
  WireframeConnector,
  WireframeNode,
  WireframeNodeKind,
} from '../../core/model';
import { Button } from '../../shared/ui';
import { cn } from '../../shared/utils/cn';
import {
  WIREFRAME_CATALOG,
  WIREFRAME_CATEGORIES,
  type WireframeCategory,
} from './wireframeCatalog';
import { STARTER_SCREENS, type StarterScreenId } from './wireframeTemplates';

export interface WireframeSidebarProps {
  nodes: readonly WireframeNode[];
  connectors: readonly WireframeConnector[];
  components: readonly WireframeComponentMaster[];
  selectedNodeIds: readonly string[];
  selectedConnectorId: string | null;
  onAddItem: (kind: WireframeNodeKind, overrides?: Partial<WireframeNode>) => void;
  onAddStarterScreen: (screenId: StarterScreenId) => void;
  onInsertComponent: (componentId: string) => void;
  onDeleteComponent: (componentId: string) => void;
  onSelectNode: (nodeId: string, additive: boolean) => void;
  onSelectConnector: (connectorId: string) => void;
  onToggleHidden: (nodeId: string) => void;
  onToggleLock: (nodeId: string) => void;
  onMoveLayer: (nodeId: string, dir: 'up' | 'down') => void;
  onDeleteNode: (nodeId: string) => void;
  onDeleteConnector: (connectorId: string) => void;
}

export function WireframeSidebar({
  nodes,
  connectors,
  components,
  selectedNodeIds,
  selectedConnectorId,
  onAddItem,
  onAddStarterScreen,
  onInsertComponent,
  onDeleteComponent,
  onSelectNode,
  onSelectConnector,
  onToggleHidden,
  onToggleLock,
  onMoveLayer,
  onDeleteNode,
  onDeleteConnector,
}: WireframeSidebarProps) {
  const [tab, setTab] = useState<'library' | 'screens' | 'layers'>('library');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<WireframeCategory>('all');
  const [customOpen, setCustomOpen] = useState(false);
  const [customW, setCustomW] = useState('480');
  const [customH, setCustomH] = useState('720');
  const [customName, setCustomName] = useState('Custom screen');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return WIREFRAME_CATALOG.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return `${item.label} ${item.keywords} ${item.category}`.toLowerCase().includes(q);
    });
  }, [category, search]);

  const selectedSet = useMemo(() => new Set(selectedNodeIds), [selectedNodeIds]);

  const orderedLayers = useMemo(() => {
    const frames = nodes.filter((n) => n.kind === 'frame');
    const childrenByFrame = new Map<string, WireframeNode[]>();
    const loose: WireframeNode[] = [];
    for (const n of nodes) {
      if (n.kind === 'frame') continue;
      if (n.parentId && frames.some((f) => f.id === n.parentId)) {
        const list = childrenByFrame.get(n.parentId) ?? [];
        list.push(n);
        childrenByFrame.set(n.parentId, list);
      } else {
        loose.push(n);
      }
    }
    return { frames, childrenByFrame, loose };
  }, [nodes]);

  const handleAddCustomFrame = () => {
    const w = Math.max(120, Math.min(4000, Number.parseInt(customW, 10) || 480));
    const h = Math.max(120, Math.min(4000, Number.parseInt(customH, 10) || 720));
    onAddItem('frame', {
      width: w,
      height: h,
      devicePreset: 'custom',
      text: customName.trim() || 'Custom screen',
      name: customName.trim() || 'Custom screen',
      borderRadius: 12,
    });
    setCustomOpen(false);
  };

  return (
    <aside
      aria-label="Wireframe library and layers"
      className="flex h-full w-64 shrink-0 flex-col border-r border-border bg-surface"
    >
      <div className="flex border-b border-border p-1" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'library'}
          data-testid="wf-tab-library"
          onClick={() => setTab('library')}
          className={cn(
            'min-h-9 flex-1 cursor-pointer rounded-md text-xs font-bold',
            tab === 'library' ? 'bg-accent-soft text-accent' : 'text-ink-muted hover:bg-surface-hover',
          )}
        >
          Library
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'screens'}
          data-testid="wf-tab-screens"
          onClick={() => setTab('screens')}
          className={cn(
            'min-h-9 flex-1 cursor-pointer rounded-md text-xs font-bold',
            tab === 'screens' ? 'bg-accent-soft text-accent' : 'text-ink-muted hover:bg-surface-hover',
          )}
        >
          Screens
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'layers'}
          data-testid="wf-tab-layers"
          onClick={() => setTab('layers')}
          className={cn(
            'min-h-9 flex-1 cursor-pointer rounded-md text-xs font-bold',
            tab === 'layers' ? 'bg-accent-soft text-accent' : 'text-ink-muted hover:bg-surface-hover',
          )}
        >
          Layers ({nodes.length})
        </button>
      </div>

      {tab === 'screens' ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-2.5">
          <p className="m-0 mb-2 text-xs text-ink-muted">
            Tap any starter screen to drop a ready-to-edit design on your canvas.
          </p>
          <div className="flex flex-col gap-2">
            {STARTER_SCREENS.map((screen) => (
              <button
                key={screen.id}
                type="button"
                data-testid={`wf-starter-${screen.id}`}
                onClick={() => onAddStarterScreen(screen.id)}
                className="flex cursor-pointer flex-col items-start rounded-lg border border-border bg-surface p-2.5 text-left transition-colors hover:border-accent hover:bg-accent-soft"
              >
                <span className="text-sm font-bold text-ink">{screen.label}</span>
                <span className="text-xs text-ink-muted">
                  {screen.description} · {screen.defaultDevice}
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : tab === 'library' ? (
        <div className="flex min-h-0 flex-1 flex-col gap-2 p-2.5">
          {components.length > 0 && !search.trim() ? (
            <div className="rounded-lg border border-accent/30 bg-accent-soft/50 p-2">
              <p className="m-0 mb-1.5 text-[11px] font-bold text-accent">
                Reusable components ({components.length})
              </p>
              <div className="flex flex-col gap-1">
                {components.map((comp) => (
                  <div
                    key={comp.id}
                    className="flex items-center justify-between gap-1 rounded bg-surface px-2 py-1 text-xs"
                  >
                    <button
                      type="button"
                      data-testid={`wf-insert-comp-${comp.id}`}
                      onClick={() => onInsertComponent(comp.id)}
                      className="min-w-0 flex-1 cursor-pointer truncate text-left font-bold text-ink hover:text-accent"
                    >
                      + {comp.name}
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete component ${comp.name}`}
                      onClick={() => onDeleteComponent(comp.id)}
                      className="cursor-pointer p-0.5 text-ink-muted hover:text-danger"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-ink-muted" aria-hidden="true" />
            <input
              type="search"
              data-testid="wf-library-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search blocks…"
              aria-label="Search wireframe blocks"
              className="min-h-9 w-full rounded-md border border-border bg-surface-muted/40 py-1.5 pr-2.5 pl-8 text-sm text-ink outline-none focus:border-accent"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {WIREFRAME_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={cn(
                  'cursor-pointer rounded-full border px-2 py-0.5 text-xs font-bold',
                  category === c.id
                    ? 'border-accent bg-accent text-on-accent'
                    : 'border-border bg-surface text-ink-muted hover:bg-surface-hover',
                )}
              >
                {c.label}
              </button>
            ))}
          </div>

          {(category === 'all' || category === 'frames') && !search.trim() ? (
            <div className="rounded-lg border border-border bg-surface-muted/40 p-2">
              {!customOpen ? (
                <button
                  type="button"
                  data-testid="wf-custom-frame-toggle"
                  onClick={() => setCustomOpen(true)}
                  className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-dashed border-accent/60 bg-surface py-1.5 text-xs font-bold text-accent hover:bg-accent-soft"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Custom frame size</span>
                </button>
              ) : (
                <div className="flex flex-col gap-1.5">
                  <input
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    aria-label="Custom frame name"
                    className="rounded border border-border bg-surface px-2 py-1 text-xs text-ink"
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="number"
                      min={120}
                      max={4000}
                      value={customW}
                      onChange={(e) => setCustomW(e.target.value)}
                      aria-label="Custom frame width"
                      placeholder="Width"
                      className="rounded border border-border bg-surface px-2 py-1 text-xs text-ink"
                    />
                    <input
                      type="number"
                      min={120}
                      max={4000}
                      value={customH}
                      onChange={(e) => setCustomH(e.target.value)}
                      aria-label="Custom frame height"
                      placeholder="Height"
                      className="rounded border border-border bg-surface px-2 py-1 text-xs text-ink"
                    />
                  </div>
                  <div className="flex gap-1.5">
                    <Button variant="primary" className="min-h-8 flex-1 px-2 text-xs" onClick={handleAddCustomFrame}>
                      Add frame
                    </Button>
                    <Button variant="secondary" className="min-h-8 px-2 text-xs" onClick={() => setCustomOpen(false)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ) : null}

          <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
            {filtered.length === 0 ? (
              <p className="py-4 text-center text-xs text-ink-muted">No matching blocks.</p>
            ) : (
              <div className="grid grid-cols-2 gap-1.5">
                {filtered.map((item) => (
                  <button
                    key={`${item.kind}-${item.label}`}
                    type="button"
                    draggable
                    data-testid={`wf-add-${item.kind}${item.devicePreset ? `-${item.devicePreset}` : ''}`}
                    onDragStart={(e) => {
                      e.dataTransfer.setData(
                        'application/x-sketora-wireframe',
                        JSON.stringify({
                          kind: item.kind,
                          devicePreset: item.devicePreset,
                          width: item.width,
                          height: item.height,
                          label: item.label,
                        }),
                      );
                      e.dataTransfer.effectAllowed = 'copy';
                    }}
                    onClick={() =>
                      onAddItem(item.kind, {
                        width: item.width,
                        height: item.height,
                        ...(item.devicePreset ? { devicePreset: item.devicePreset } : {}),
                        ...(item.devicePreset ? { text: item.label, name: item.label } : {}),
                      })
                    }
                    className="flex min-h-14 cursor-grab flex-col items-start justify-between rounded-lg border border-border bg-surface p-2 text-left transition-colors hover:border-accent hover:bg-accent-soft active:cursor-grabbing"
                  >
                    <span className="text-xs font-bold leading-tight text-ink">{item.label}</span>
                    <span className="text-[10px] text-ink-muted">
                      {item.width}×{item.height}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <p className="m-0 text-[11px] text-ink-muted">
            Tap or drag any block onto the canvas. Double-tap a label to edit it.
          </p>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {nodes.length === 0 && connectors.length === 0 ? (
            <p className="py-6 text-center text-xs text-ink-muted">
              Nothing on this board yet. Add a frame or block from Library.
            </p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {orderedLayers.frames.map((frame) => {
                const children = orderedLayers.childrenByFrame.get(frame.id) ?? [];
                return (
                  <li key={frame.id} className="flex flex-col gap-1">
                    <LayerRow
                      node={frame}
                      selected={selectedSet.has(frame.id)}
                      indent={false}
                      onSelect={(e) => onSelectNode(frame.id, e.shiftKey)}
                      onToggleHidden={() => onToggleHidden(frame.id)}
                      onToggleLock={() => onToggleLock(frame.id)}
                      onMoveUp={() => onMoveLayer(frame.id, 'up')}
                      onMoveDown={() => onMoveLayer(frame.id, 'down')}
                      onDelete={() => onDeleteNode(frame.id)}
                    />
                    {children.map((child) => (
                      <LayerRow
                        key={child.id}
                        node={child}
                        selected={selectedSet.has(child.id)}
                        indent
                        onSelect={(e) => onSelectNode(child.id, e.shiftKey)}
                        onToggleHidden={() => onToggleHidden(child.id)}
                        onToggleLock={() => onToggleLock(child.id)}
                        onMoveUp={() => onMoveLayer(child.id, 'up')}
                        onMoveDown={() => onMoveLayer(child.id, 'down')}
                        onDelete={() => onDeleteNode(child.id)}
                      />
                    ))}
                  </li>
                );
              })}
              {orderedLayers.loose.map((node) => (
                <li key={node.id}>
                  <LayerRow
                    node={node}
                    selected={selectedSet.has(node.id)}
                    indent={false}
                    onSelect={(e) => onSelectNode(node.id, e.shiftKey)}
                    onToggleHidden={() => onToggleHidden(node.id)}
                    onToggleLock={() => onToggleLock(node.id)}
                    onMoveUp={() => onMoveLayer(node.id, 'up')}
                    onMoveDown={() => onMoveLayer(node.id, 'down')}
                    onDelete={() => onDeleteNode(node.id)}
                  />
                </li>
              ))}
              {connectors.length > 0 ? (
                <li className="mt-2 border-t border-border pt-2">
                  <span className="px-1 text-[10px] font-bold uppercase tracking-wide text-ink-muted">
                    Connectors
                  </span>
                  <div className="mt-1 flex flex-col gap-1">
                    {connectors.map((conn, idx) => (
                      <div
                        key={conn.id}
                        className={cn(
                          'flex items-center justify-between gap-1 rounded-md border px-2 py-1 text-xs',
                          selectedConnectorId === conn.id
                            ? 'border-accent bg-accent-soft text-accent'
                            : 'border-transparent hover:bg-surface-hover',
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectConnector(conn.id)}
                          className="min-w-0 flex-1 cursor-pointer truncate text-left font-medium"
                        >
                          {conn.label || `Arrow ${idx + 1}`}
                        </button>
                        <button
                          type="button"
                          aria-label="Delete connector"
                          onClick={() => onDeleteConnector(conn.id)}
                          className="cursor-pointer rounded p-1 text-ink-muted hover:text-danger"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                </li>
              ) : null}
            </ul>
          )}
        </div>
      )}
    </aside>
  );
}

function LayerRow({
  node,
  selected,
  indent,
  onSelect,
  onToggleHidden,
  onToggleLock,
  onMoveUp,
  onMoveDown,
  onDelete,
}: {
  node: WireframeNode;
  selected: boolean;
  indent: boolean;
  onSelect: (e: React.MouseEvent) => void;
  onToggleHidden: () => void;
  onToggleLock: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDelete: () => void;
}) {
  return (
    <div
      className={cn(
        'flex items-center gap-0.5 rounded-md border px-1.5 py-1 text-xs',
        indent && 'ml-3',
        selected ? 'border-accent bg-accent-soft text-accent' : 'border-transparent hover:bg-surface-hover',
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        className="min-w-0 flex-1 cursor-pointer truncate text-left font-medium"
      >
        {node.text && node.kind !== 'frame' ? node.text : node.name}
      </button>
      <button type="button" aria-label={node.hidden ? 'Show layer' : 'Hide layer'} onClick={onToggleHidden} className="cursor-pointer p-0.5 text-ink-muted hover:text-ink">
        {node.hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
      </button>
      <button type="button" aria-label={node.locked ? 'Unlock layer' : 'Lock layer'} onClick={onToggleLock} className="cursor-pointer p-0.5 text-ink-muted hover:text-ink">
        {node.locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
      </button>
      <button type="button" aria-label="Move layer up" onClick={onMoveUp} className="cursor-pointer p-0.5 text-ink-muted hover:text-ink">
        <ArrowUp className="h-3 w-3" />
      </button>
      <button type="button" aria-label="Move layer down" onClick={onMoveDown} className="cursor-pointer p-0.5 text-ink-muted hover:text-ink">
        <ArrowDown className="h-3 w-3" />
      </button>
      <button type="button" aria-label="Delete layer" onClick={onDelete} className="cursor-pointer p-0.5 text-ink-muted hover:text-danger">
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
