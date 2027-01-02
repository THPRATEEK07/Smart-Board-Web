import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceAround,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceAround,
  ClipboardCopy,
  ClipboardPaste,
  Component,
  Grid2x2,
  LayoutGrid,
  Plus,
  RefreshCw,
  Trash2,
  Unlink,
} from 'lucide-react';
import type {
  WireframeAutoLayout,
  WireframeDevicePreset,
  WireframeNode,
  WireframeTextStyle,
} from '../../core/model';
import { Button } from '../../shared/ui';
import { DEVICE_FRAME_PRESETS } from './wireframeCatalog';
import type { AlignMode, DistributeMode, MatchSizeMode } from './wireframeLayoutOps';

export interface MultiSelectArrangeProps {
  count: number;
  onAlign: (mode: AlignMode) => void;
  onDistribute: (mode: DistributeMode) => void;
  onMatchSize: (mode: MatchSizeMode) => void;
  onTidyUp: () => void;
}

export function MultiSelectArrangeSection({
  count,
  onAlign,
  onDistribute,
  onMatchSize,
  onTidyUp,
}: MultiSelectArrangeProps) {
  return (
    <div className="flex flex-col gap-2 border-t border-border pt-2.5">
      <div>
        <span className="mb-1 block text-[11px] font-bold text-ink-muted">Align</span>
        <div className="grid grid-cols-6 gap-1">
          {(
            [
              ['left', AlignStartVertical, 'Align left'],
              ['center', AlignCenterVertical, 'Align center'],
              ['right', AlignEndVertical, 'Align right'],
              ['top', AlignStartHorizontal, 'Align top'],
              ['middle', AlignCenterHorizontal, 'Align middle'],
              ['bottom', AlignEndHorizontal, 'Align bottom'],
            ] as const
          ).map(([mode, Icon, label]) => (
            <button
              key={mode}
              type="button"
              title={label}
              aria-label={label}
              data-testid={`wf-align-${mode}`}
              onClick={() => onAlign(mode)}
              className="inline-flex min-h-8 cursor-pointer items-center justify-center rounded border border-border bg-surface text-ink hover:border-accent hover:bg-accent-soft"
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className="mb-1 block text-[11px] font-bold text-ink-muted">Space evenly</span>
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            disabled={count < 3}
            onClick={() => onDistribute('horizontal')}
            className="inline-flex min-h-8 cursor-pointer items-center justify-center gap-1 rounded border border-border bg-surface px-2 text-xs font-bold hover:bg-surface-hover disabled:opacity-40"
          >
            <AlignHorizontalSpaceAround className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Horizontal</span>
          </button>
          <button
            type="button"
            disabled={count < 3}
            onClick={() => onDistribute('vertical')}
            className="inline-flex min-h-8 cursor-pointer items-center justify-center gap-1 rounded border border-border bg-surface px-2 text-xs font-bold hover:bg-surface-hover disabled:opacity-40"
          >
            <AlignVerticalSpaceAround className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Vertical</span>
          </button>
        </div>
      </div>

      <div>
        <span className="mb-1 block text-[11px] font-bold text-ink-muted">Match sizes</span>
        <div className="grid grid-cols-3 gap-1">
          {(
            [
              ['width', 'Width'],
              ['height', 'Height'],
              ['both', 'Both'],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => onMatchSize(mode)}
              className="min-h-8 cursor-pointer rounded border border-border bg-surface text-xs font-bold hover:bg-surface-hover"
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <Button
        variant="secondary"
        data-testid="wf-tidy-up"
        className="min-h-8 text-xs"
        onClick={onTidyUp}
      >
        <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Tidy up</span>
      </Button>
    </div>
  );
}

export function FrameToolsSection({
  node,
  onSetAutoLayout,
  onAdaptFrame,
}: {
  node: WireframeNode;
  onSetAutoLayout: (layout: WireframeAutoLayout) => void;
  onAdaptFrame: (preset: Exclude<WireframeDevicePreset, 'custom'>) => void;
}) {
  const layout: WireframeAutoLayout = node.autoLayout ?? {
    enabled: false,
    direction: 'vertical',
    padding: 20,
    gap: 16,
    align: 'stretch',
  };

  return (
    <div className="flex flex-col gap-2.5 border-t border-border pt-2.5">
      <div>
        <span className="mb-1 block text-[11px] font-bold text-ink-muted">
          Adapt screen to device
        </span>
        <div className="grid grid-cols-3 gap-1">
          {(['phone', 'tablet', 'laptop'] as const).map((preset) => (
            <button
              key={preset}
              type="button"
              data-testid={`wf-adapt-${preset}`}
              onClick={() => onAdaptFrame(preset)}
              className={`min-h-8 cursor-pointer rounded border px-1 text-xs font-bold ${
                node.devicePreset === preset
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-border bg-surface text-ink hover:bg-surface-hover'
              }`}
            >
              {DEVICE_FRAME_PRESETS[preset].label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-1.5 rounded-lg border border-border bg-surface-muted/40 p-2">
        <label className="flex items-center gap-2 text-xs font-bold text-ink">
          <input
            type="checkbox"
            data-testid="wf-autolayout-toggle"
            checked={layout.enabled}
            onChange={(e) => onSetAutoLayout({ ...layout, enabled: e.target.checked })}
          />
          <span>Auto layout children</span>
        </label>
        {layout.enabled ? (
          <div className="flex flex-col gap-1.5 pt-1">
            <div className="grid grid-cols-2 gap-1">
              {(['vertical', 'horizontal'] as const).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() => onSetAutoLayout({ ...layout, direction: dir })}
                  className={`min-h-7 cursor-pointer rounded border text-[11px] font-bold capitalize ${
                    layout.direction === dir
                      ? 'border-accent bg-accent text-on-accent'
                      : 'border-border bg-surface'
                  }`}
                >
                  {dir}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <label className="flex flex-col gap-0.5 text-[10px] font-bold text-ink-muted">
                Padding
                <input
                  type="number"
                  min={0}
                  max={80}
                  value={layout.padding}
                  onChange={(e) =>
                    onSetAutoLayout({
                      ...layout,
                      padding: Math.max(0, Math.min(80, Number(e.target.value) || 0)),
                    })
                  }
                  className="rounded border border-border bg-surface px-1.5 py-0.5 text-xs text-ink"
                />
              </label>
              <label className="flex flex-col gap-0.5 text-[10px] font-bold text-ink-muted">
                Gap
                <input
                  type="number"
                  min={0}
                  max={80}
                  value={layout.gap}
                  onChange={(e) =>
                    onSetAutoLayout({
                      ...layout,
                      gap: Math.max(0, Math.min(80, Number(e.target.value) || 0)),
                    })
                  }
                  className="rounded border border-border bg-surface px-1.5 py-0.5 text-xs text-ink"
                />
              </label>
            </div>
            <select
              aria-label="Auto layout alignment"
              value={layout.align}
              onChange={(e) =>
                onSetAutoLayout({
                  ...layout,
                  align: e.target.value as WireframeAutoLayout['align'],
                })
              }
              className="rounded border border-border bg-surface px-1.5 py-1 text-xs text-ink"
            >
              <option value="stretch">Stretch to fit</option>
              <option value="start">Align start</option>
              <option value="center">Align center</option>
            </select>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function ReuseAndStyleSection({
  node,
  hasCopiedStyle,
  savedColors,
  savedTextStyles,
  onOpenRepeat,
  onCopyStyle,
  onPasteStyle,
  onSaveAsComponent,
  onUpdateAllComponentCopies,
  onDetachComponent,
  onSaveColor,
  onApplySavedColor,
  onSaveTextStyle,
  onApplyTextStyle,
  onDeleteTextStyle,
}: {
  node: WireframeNode;
  hasCopiedStyle: boolean;
  savedColors: readonly string[];
  savedTextStyles: readonly WireframeTextStyle[];
  onOpenRepeat: () => void;
  onCopyStyle: () => void;
  onPasteStyle: () => void;
  onSaveAsComponent: () => void;
  onUpdateAllComponentCopies: () => void;
  onDetachComponent: () => void;
  onSaveColor: (color: string) => void;
  onApplySavedColor: (color: string) => void;
  onSaveTextStyle: () => void;
  onApplyTextStyle: (style: WireframeTextStyle) => void;
  onDeleteTextStyle: (id: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2.5 border-t border-border pt-2.5">
      <div className="flex flex-wrap gap-1.5">
        <Button
          variant="secondary"
          data-testid="wf-open-repeat"
          className="min-h-8 px-2 text-xs"
          onClick={onOpenRepeat}
        >
          <Grid2x2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Repeat</span>
        </Button>
        <Button
          variant="secondary"
          className="min-h-8 px-2 text-xs"
          onClick={onCopyStyle}
        >
          <ClipboardCopy className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Copy style</span>
        </Button>
        {hasCopiedStyle ? (
          <Button
            variant="secondary"
            className="min-h-8 px-2 text-xs"
            onClick={onPasteStyle}
          >
            <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Paste style</span>
          </Button>
        ) : null}
      </div>

      {node.kind !== 'frame' ? (
        node.componentId ? (
          <div className="flex flex-col gap-1.5 rounded-lg border border-accent/40 bg-accent-soft/50 p-2">
            <span className="flex items-center gap-1 text-[11px] font-bold text-accent">
              <Component className="h-3.5 w-3.5" aria-hidden="true" />
              Linked component
            </span>
            <div className="flex gap-1.5">
              <Button
                variant="primary"
                data-testid="wf-sync-component"
                className="min-h-7 flex-1 px-2 text-[11px]"
                onClick={onUpdateAllComponentCopies}
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                <span>Update all copies</span>
              </Button>
              <Button
                variant="secondary"
                className="min-h-7 px-2 text-[11px]"
                onClick={onDetachComponent}
              >
                <Unlink className="h-3 w-3" aria-hidden="true" />
              </Button>
            </div>
          </div>
        ) : (
          <Button
            variant="secondary"
            data-testid="wf-save-component"
            className="min-h-8 text-xs"
            onClick={onSaveAsComponent}
          >
            <Component className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Save as reusable component</span>
          </Button>
        )
      ) : null}

      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-ink-muted">Saved colours</span>
          <button
            type="button"
            onClick={() => onSaveColor(node.fillColor !== 'transparent' ? node.fillColor : node.textColor)}
            className="inline-flex cursor-pointer items-center gap-0.5 text-[10px] font-bold text-accent hover:underline"
          >
            <Plus className="h-3 w-3" /> Save
          </button>
        </div>
        {savedColors.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {savedColors.map((col) => (
              <button
                key={col}
                type="button"
                aria-label={`Apply saved colour ${col}`}
                onClick={() => onApplySavedColor(col)}
                className="h-5 w-5 cursor-pointer rounded border border-border"
                style={{ backgroundColor: col }}
              />
            ))}
          </div>
        ) : (
          <span className="text-[10px] text-ink-muted">Save a colour to reuse across screens.</span>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-ink-muted">Saved text styles</span>
          <button
            type="button"
            onClick={onSaveTextStyle}
            className="inline-flex cursor-pointer items-center gap-0.5 text-[10px] font-bold text-accent hover:underline"
          >
            <Plus className="h-3 w-3" /> Save
          </button>
        </div>
        {savedTextStyles.length > 0 ? (
          <div className="flex flex-col gap-1">
            {savedTextStyles.map((st) => (
              <div
                key={st.id}
                className="flex items-center justify-between rounded border border-border bg-surface px-2 py-1"
              >
                <button
                  type="button"
                  onClick={() => onApplyTextStyle(st)}
                  className="min-w-0 flex-1 cursor-pointer truncate text-left text-[11px] font-bold text-ink hover:text-accent"
                >
                  {st.name} · {st.fontSize}px
                </button>
                <button
                  type="button"
                  aria-label={`Delete text style ${st.name}`}
                  onClick={() => onDeleteTextStyle(st.id)}
                  className="cursor-pointer p-0.5 text-ink-muted hover:text-danger"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <span className="text-[10px] text-ink-muted">Save font + size + colour to reuse.</span>
        )}
      </div>
    </div>
  );
}
