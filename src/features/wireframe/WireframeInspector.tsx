import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Copy,
  Group,
  Lock,
  Trash2,
  Ungroup,
  Unlock,
} from 'lucide-react';
import type {
  TextFontId,
  WireframeAutoLayout,
  WireframeConnector,
  WireframeConnectorStyle,
  WireframeDevicePreset,
  WireframeNode,
  WireframeTextStyle,
} from '../../core/model';
import { Button } from '../../shared/ui';
import { TEXT_FONTS } from '../text/fontCatalog';
import { WIREFRAME_SWATCHES } from './wireframeCatalog';
import { WIREFRAME_ICONS } from './WireframeIcons';
import {
  FrameToolsSection,
  MultiSelectArrangeSection,
  ReuseAndStyleSection,
} from './WireframeInspectorStage2';
import type { AlignMode, DistributeMode, MatchSizeMode } from './wireframeLayoutOps';

export interface WireframeInspectorProps {
  allFrames: readonly WireframeNode[];
  selectedNodes: readonly WireframeNode[];
  selectedConnector: WireframeConnector | null;
  snapToGrid: boolean;
  gridSize: number;
  hasCopiedStyle: boolean;
  savedColors: readonly string[];
  savedTextStyles: readonly WireframeTextStyle[];
  onUpdateNodes: (ids: readonly string[], patch: Partial<WireframeNode>) => void;
  onUpdateConnector: (id: string, patch: Partial<WireframeConnector>) => void;
  onDeleteSelected: () => void;
  onDuplicateSelected: () => void;
  onGroupSelected: () => void;
  onUngroupSelected: () => void;
  onToggleLockSelected: () => void;
  onSetGridOptions: (snapToGrid: boolean, gridSize: number) => void;
  onAlign: (mode: AlignMode) => void;
  onDistribute: (mode: DistributeMode) => void;
  onMatchSize: (mode: MatchSizeMode) => void;
  onTidyUp: () => void;
  onOpenRepeat: () => void;
  onCopyStyle: () => void;
  onPasteStyle: () => void;
  onSaveAsComponent: () => void;
  onUpdateAllComponentCopies: () => void;
  onDetachComponent: () => void;
  onSaveColor: (color: string) => void;
  onSaveTextStyle: () => void;
  onApplyTextStyle: (style: WireframeTextStyle) => void;
  onDeleteTextStyle: (id: string) => void;
  onSetAutoLayout: (frameId: string, layout: WireframeAutoLayout) => void;
  onAdaptFrame: (frameId: string, preset: Exclude<WireframeDevicePreset, 'custom'>) => void;
  onOpenPreview: () => void;
}

function ColorRow({
  label,
  value,
  allowTransparent = false,
  onChange,
}: {
  label: string;
  value: string;
  allowTransparent?: boolean;
  onChange: (next: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-ink-muted">{label}</span>
        <div className="flex items-center gap-1.5">
          {allowTransparent ? (
            <button
              type="button"
              onClick={() => onChange('transparent')}
              className="cursor-pointer rounded border border-border px-1.5 py-0.5 text-[10px] text-ink-muted hover:bg-surface-hover"
            >
              None
            </button>
          ) : null}
          <input
            type="color"
            aria-label={`${label} colour`}
            value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#1D5CD7'}
            onChange={(e) => onChange(e.target.value)}
            className="h-6 w-7 cursor-pointer rounded border border-border bg-transparent p-0"
          />
        </div>
      </div>
      <div className="flex flex-wrap gap-1">
        {WIREFRAME_SWATCHES.slice(0, 12).map((swatch) => (
          <button
            key={swatch}
            type="button"
            aria-label={`${label} ${swatch}`}
            onClick={() => onChange(swatch)}
            className={`h-5 w-5 cursor-pointer rounded border ${
              value.toLowerCase() === swatch.toLowerCase()
                ? 'border-2 border-accent'
                : 'border-border'
            }`}
            style={{ backgroundColor: swatch }}
          />
        ))}
      </div>
    </div>
  );
}

export function WireframeInspector({
  allFrames,
  selectedNodes,
  selectedConnector,
  snapToGrid,
  gridSize,
  hasCopiedStyle,
  savedColors,
  savedTextStyles,
  onUpdateNodes,
  onUpdateConnector,
  onDeleteSelected,
  onDuplicateSelected,
  onGroupSelected,
  onUngroupSelected,
  onToggleLockSelected,
  onSetGridOptions,
  onAlign,
  onDistribute,
  onMatchSize,
  onTidyUp,
  onOpenRepeat,
  onCopyStyle,
  onPasteStyle,
  onSaveAsComponent,
  onUpdateAllComponentCopies,
  onDetachComponent,
  onSaveColor,
  onSaveTextStyle,
  onApplyTextStyle,
  onDeleteTextStyle,
  onSetAutoLayout,
  onAdaptFrame,
  onOpenPreview,
}: WireframeInspectorProps) {
  const single = selectedNodes.length === 1 ? selectedNodes[0] ?? null : null;
  const ids = selectedNodes.map((n) => n.id);
  const anyLocked = selectedNodes.some((n) => Boolean(n.locked));
  const hasGroup = selectedNodes.some((n) => Boolean(n.groupId));

  return (
    <aside
      aria-label="Design properties"
      className="flex h-full w-64 shrink-0 flex-col border-l border-border bg-surface"
    >
      <div className="border-b border-border px-3 py-2.5">
        <h2 className="m-0 text-sm font-bold text-ink">
          {selectedConnector
            ? 'Connector'
            : single
              ? single.name
              : selectedNodes.length > 1
                ? `${selectedNodes.length} items selected`
                : 'Canvas settings'}
        </h2>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 text-xs">
        {selectedConnector ? (
          <>
            <label className="flex flex-col gap-1">
              <span className="font-bold text-ink-muted">Label</span>
              <input
                type="text"
                value={selectedConnector.label ?? ''}
                onChange={(e) =>
                  onUpdateConnector(selectedConnector.id, { label: e.target.value })
                }
                placeholder="e.g. Tap Submit"
                className="rounded-md border border-border bg-surface px-2 py-1.5 text-sm text-ink"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-bold text-ink-muted">Line style</span>
              <select
                value={selectedConnector.style}
                onChange={(e) =>
                  onUpdateConnector(selectedConnector.id, {
                    style: e.target.value as WireframeConnectorStyle,
                  })
                }
                className="rounded-md border border-border bg-surface px-2 py-1.5 text-sm text-ink"
              >
                <option value="orthogonal">Right angles</option>
                <option value="curved">Curved</option>
                <option value="straight">Straight</option>
              </select>
            </label>

            <label className="flex items-center gap-2 font-bold text-ink">
              <input
                type="checkbox"
                checked={selectedConnector.arrowEnd}
                onChange={(e) =>
                  onUpdateConnector(selectedConnector.id, { arrowEnd: e.target.checked })
                }
              />
              <span>Show arrowhead</span>
            </label>

            <ColorRow
              label="Line"
              value={selectedConnector.color}
              onChange={(color) => onUpdateConnector(selectedConnector.id, { color })}
            />

            <label className="flex flex-col gap-1">
              <span className="font-bold text-ink-muted">
                Thickness ({selectedConnector.strokeWidth}px)
              </span>
              <input
                type="range"
                min={1}
                max={8}
                step={0.5}
                value={selectedConnector.strokeWidth}
                onChange={(e) =>
                  onUpdateConnector(selectedConnector.id, {
                    strokeWidth: Number(e.target.value),
                  })
                }
              />
            </label>

            <Button variant="danger" onClick={onDeleteSelected}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Delete arrow</span>
            </Button>
          </>
        ) : single ? (
          <>
            <div className="flex flex-wrap gap-1.5">
              <Button variant="secondary" className="min-h-8 px-2 text-xs" onClick={onDuplicateSelected}>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy</span>
              </Button>
              <Button variant="secondary" className="min-h-8 px-2 text-xs" onClick={onToggleLockSelected}>
                {anyLocked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                <span>{anyLocked ? 'Unlock' : 'Lock'}</span>
              </Button>
              <Button variant="danger" className="min-h-8 px-2 text-xs" onClick={onDeleteSelected}>
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Delete</span>
              </Button>
            </div>

            {single.kind !== 'icon' ? (
              <label className="flex flex-col gap-1">
                <span className="font-bold text-ink-muted">
                  {single.kind === 'table'
                    ? 'Columns (use | between)'
                    : single.kind === 'tabs' || single.kind === 'bottom-nav'
                      ? 'Tabs (one per line)'
                      : 'Label'}
                </span>
                <textarea
                  rows={single.kind === 'sticky' || single.kind === 'text-block' || single.kind === 'tabs' ? 3 : 2}
                  value={single.text}
                  onChange={(e) => onUpdateNodes(ids, { text: e.target.value })}
                  className="rounded-md border border-border bg-surface px-2 py-1.5 text-sm text-ink"
                />
              </label>
            ) : (
              <label className="flex flex-col gap-1">
                <span className="font-bold text-ink-muted">Icon</span>
                <select
                  value={single.iconName ?? 'home'}
                  onChange={(e) => onUpdateNodes(ids, { iconName: e.target.value })}
                  className="rounded-md border border-border bg-surface px-2 py-1.5 text-sm text-ink"
                >
                  {WIREFRAME_ICONS.map((ic) => (
                    <option key={ic.id} value={ic.id}>
                      {ic.label}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {single.secondaryText !== undefined ? (
              <label className="flex flex-col gap-1">
                <span className="font-bold text-ink-muted">
                  {single.kind === 'bar-chart' ||
                  single.kind === 'line-chart' ||
                  single.kind === 'pie-chart'
                    ? 'Values (comma-separated)'
                    : single.kind === 'table'
                      ? 'Rows (one per line, | between)'
                      : single.kind === 'list' || single.kind === 'sidebar' || single.kind === 'dropdown'
                        ? 'Items (one per line)'
                        : 'Extra text'}
                </span>
                <textarea
                  rows={3}
                  value={single.secondaryText}
                  onChange={(e) => onUpdateNodes(ids, { secondaryText: e.target.value })}
                  className="rounded-md border border-border bg-surface px-2 py-1.5 text-xs text-ink"
                />
              </label>
            ) : null}

            {single.kind === 'checkbox' || single.kind === 'toggle' || single.kind === 'radio' ? (
              <label className="flex items-center gap-2 font-bold text-ink">
                <input
                  type="checkbox"
                  checked={Boolean(single.checked)}
                  onChange={(e) => onUpdateNodes(ids, { checked: e.target.checked })}
                />
                <span>Checked / On</span>
              </label>
            ) : null}

            <div className="grid grid-cols-2 gap-2 border-t border-border pt-2.5">
              {(
                [
                  ['X', 'x', single.x],
                  ['Y', 'y', single.y],
                  ['W', 'width', single.width],
                  ['H', 'height', single.height],
                ] as const
              ).map(([label, key, val]) => (
                <label key={key} className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-bold text-ink-muted">{label}</span>
                  <input
                    type="number"
                    data-testid={`wf-prop-${key}`}
                    value={Math.round(val)}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      if (!Number.isFinite(n)) return;
                      onUpdateNodes(ids, {
                        [key]: key === 'width' || key === 'height' ? Math.max(24, n) : n,
                      });
                    }}
                    className="rounded border border-border bg-surface px-2 py-1 text-xs text-ink"
                  />
                </label>
              ))}
            </div>

            <div className="flex flex-col gap-2.5 border-t border-border pt-2.5">
              <ColorRow
                label="Fill"
                value={single.fillColor}
                allowTransparent
                onChange={(fillColor) => onUpdateNodes(ids, { fillColor })}
              />
              <ColorRow
                label="Text"
                value={single.textColor}
                onChange={(textColor) => onUpdateNodes(ids, { textColor })}
              />
              <ColorRow
                label="Border"
                value={single.borderColor}
                onChange={(borderColor) => onUpdateNodes(ids, { borderColor })}
              />
            </div>

            <div className="grid grid-cols-2 gap-2 border-t border-border pt-2.5">
              <label className="flex flex-col gap-0.5">
                <span className="text-[11px] font-bold text-ink-muted">Border width</span>
                <input
                  type="number"
                  min={0}
                  max={12}
                  step={0.5}
                  value={single.borderWidth}
                  onChange={(e) =>
                    onUpdateNodes(ids, { borderWidth: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="rounded border border-border bg-surface px-2 py-1 text-xs text-ink"
                />
              </label>
              <label className="flex flex-col gap-0.5">
                <span className="text-[11px] font-bold text-ink-muted">Border style</span>
                <select
                  value={single.borderStyle}
                  onChange={(e) =>
                    onUpdateNodes(ids, { borderStyle: e.target.value as 'solid' | 'dashed' })
                  }
                  className="rounded border border-border bg-surface px-2 py-1 text-xs text-ink"
                >
                  <option value="solid">Solid</option>
                  <option value="dashed">Dashed</option>
                </select>
              </label>
            </div>

            <label className="flex flex-col gap-0.5">
              <span className="text-[11px] font-bold text-ink-muted">
                Corner radius ({single.borderRadius}px)
              </span>
              <input
                type="range"
                min={0}
                max={48}
                value={Math.min(48, single.borderRadius)}
                onChange={(e) => onUpdateNodes(ids, { borderRadius: Number(e.target.value) })}
              />
            </label>

            <div className="flex flex-col gap-2 border-t border-border pt-2.5">
              <label className="flex flex-col gap-0.5">
                <span className="text-[11px] font-bold text-ink-muted">Font</span>
                <select
                  value={single.fontFamily}
                  onChange={(e) =>
                    onUpdateNodes(ids, { fontFamily: e.target.value as TextFontId })
                  }
                  className="rounded border border-border bg-surface px-2 py-1 text-xs text-ink"
                >
                  {TEXT_FONTS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={8}
                  max={96}
                  aria-label="Font size"
                  value={single.fontSize}
                  onChange={(e) =>
                    onUpdateNodes(ids, {
                      fontSize: Math.max(8, Math.min(96, Number(e.target.value) || 14)),
                    })
                  }
                  className="w-16 rounded border border-border bg-surface px-2 py-1 text-xs text-ink"
                />
                <button
                  type="button"
                  aria-label="Bold"
                  onClick={() =>
                    onUpdateNodes(ids, {
                      fontWeight: single.fontWeight === 'bold' ? 'normal' : 'bold',
                    })
                  }
                  className={`min-h-8 min-w-8 cursor-pointer rounded border font-bold ${
                    single.fontWeight === 'bold'
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-border'
                  }`}
                >
                  B
                </button>
                {(
                  [
                    ['left', AlignLeft],
                    ['center', AlignCenter],
                    ['right', AlignRight],
                  ] as const
                ).map(([align, Icon]) => (
                  <button
                    key={align}
                    type="button"
                    aria-label={`Align ${align}`}
                    onClick={() => onUpdateNodes(ids, { textAlign: align })}
                    className={`inline-flex min-h-8 min-w-8 cursor-pointer items-center justify-center rounded border ${
                      single.textAlign === align
                        ? 'border-accent bg-accent-soft text-accent'
                        : 'border-border'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 border-t border-border pt-2.5">
              <label className="flex flex-col gap-0.5">
                <span className="text-[11px] font-bold text-ink-muted">Padding</span>
                <input
                  type="number"
                  min={0}
                  max={64}
                  value={single.padding}
                  onChange={(e) =>
                    onUpdateNodes(ids, {
                      padding: Math.max(0, Math.min(64, Number(e.target.value) || 0)),
                    })
                  }
                  className="rounded border border-border bg-surface px-2 py-1 text-xs text-ink"
                />
              </label>
              <label className="flex flex-col gap-0.5">
                <span className="text-[11px] font-bold text-ink-muted">Spacing</span>
                <input
                  type="number"
                  min={0}
                  max={64}
                  value={single.gap}
                  onChange={(e) =>
                    onUpdateNodes(ids, {
                      gap: Math.max(0, Math.min(64, Number(e.target.value) || 0)),
                    })
                  }
                  className="rounded border border-border bg-surface px-2 py-1 text-xs text-ink"
                />
              </label>
            </div>

            {single.kind === 'frame' ? (
              <FrameToolsSection
                node={single}
                onSetAutoLayout={(layout) => onSetAutoLayout(single.id, layout)}
                onAdaptFrame={(preset) => onAdaptFrame(single.id, preset)}
              />
            ) : allFrames.length > 0 ? (
              <div className="flex flex-col gap-1 border-t border-border pt-2.5">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-bold text-ink-muted">
                    Link to screen (Prototype)
                  </span>
                  <select
                    data-testid="wf-link-target"
                    value={single.linkToFrameId ?? ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      onUpdateNodes(ids, { linkToFrameId: val || undefined });
                    }}
                    className="rounded-md border border-border bg-surface px-2 py-1.5 text-xs text-ink"
                  >
                    <option value="">No link</option>
                    {allFrames.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.text || f.name}
                      </option>
                    ))}
                  </select>
                </label>
                {single.linkToFrameId ? (
                  <button
                    type="button"
                    onClick={onOpenPreview}
                    className="cursor-pointer self-start text-[11px] font-bold text-accent hover:underline"
                  >
                    Test in preview →
                  </button>
                ) : null}
              </div>
            ) : null}

            <ReuseAndStyleSection
              node={single}
              hasCopiedStyle={hasCopiedStyle}
              savedColors={savedColors}
              savedTextStyles={savedTextStyles}
              onOpenRepeat={onOpenRepeat}
              onCopyStyle={onCopyStyle}
              onPasteStyle={onPasteStyle}
              onSaveAsComponent={onSaveAsComponent}
              onUpdateAllComponentCopies={onUpdateAllComponentCopies}
              onDetachComponent={onDetachComponent}
              onSaveColor={onSaveColor}
              onApplySavedColor={(col) => onUpdateNodes(ids, { fillColor: col })}
              onSaveTextStyle={onSaveTextStyle}
              onApplyTextStyle={onApplyTextStyle}
              onDeleteTextStyle={onDeleteTextStyle}
            />
          </>
        ) : selectedNodes.length > 1 ? (
          <>
            <div className="flex flex-wrap gap-1.5">
              <Button variant="secondary" className="min-h-8 px-2 text-xs" onClick={onGroupSelected}>
                <Group className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Group</span>
              </Button>
              {hasGroup ? (
                <Button variant="secondary" className="min-h-8 px-2 text-xs" onClick={onUngroupSelected}>
                  <Ungroup className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ungroup</span>
                </Button>
              ) : null}
              <Button variant="secondary" className="min-h-8 px-2 text-xs" onClick={onToggleLockSelected}>
                {anyLocked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                <span>{anyLocked ? 'Unlock' : 'Lock'}</span>
              </Button>
              <Button variant="secondary" className="min-h-8 px-2 text-xs" onClick={onDuplicateSelected}>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Duplicate</span>
              </Button>
              <Button variant="danger" className="min-h-8 px-2 text-xs" onClick={onDeleteSelected}>
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Delete</span>
              </Button>
            </div>
            <MultiSelectArrangeSection
              count={selectedNodes.length}
              onAlign={onAlign}
              onDistribute={onDistribute}
              onMatchSize={onMatchSize}
              onTidyUp={onTidyUp}
            />
            <p className="m-0 text-xs text-ink-muted">
              Drag any selected item to move them together.
            </p>
          </>
        ) : null}

        <div className="mt-auto flex flex-col gap-2 border-t border-border pt-3">
          <label className="flex items-center gap-2 font-bold text-ink">
            <input
              type="checkbox"
              data-testid="wf-snap-toggle"
              checked={snapToGrid}
              onChange={(e) => onSetGridOptions(e.target.checked, gridSize)}
            />
            <span>Snap to grid</span>
          </label>
          <label className="flex items-center justify-between gap-2">
            <span className="font-bold text-ink-muted">Grid step</span>
            <select
              value={gridSize}
              onChange={(e) => onSetGridOptions(snapToGrid, Number(e.target.value))}
              className="rounded border border-border bg-surface px-2 py-1 text-xs text-ink"
            >
              <option value={4}>4 px</option>
              <option value={8}>8 px</option>
              <option value={16}>16 px</option>
              <option value={32}>32 px</option>
            </select>
          </label>
          <p className="m-0 text-[11px] leading-snug text-ink-muted">
            Tip: drag from any blue dot on a block to attach a connector arrow. Double-tap a label to edit it.
          </p>
        </div>
      </div>
    </aside>
  );
}
