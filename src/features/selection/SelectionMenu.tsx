import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Ban,
  ClipboardPaste,
  Copy,
  CopyPlus,
  Crop,
  Group,
  Layers,
  Lock,
  Minus,
  Pencil,
  Sparkles,
  Trash2,
  Type,
  Ungroup,
  Unlock,
} from 'lucide-react';
import { useState } from 'react';
import { slideToScreen, type ViewportState } from '../../core/canvas/coordinates';
import type { TextFontId } from '../../core/model';
import { cn } from '../../shared/utils/cn';
import { ShapeFillPicker } from '../shapes/ShapeFillPicker';
import { TextFormatToolbar, type TextStylePatch } from '../text/TextFormatToolbar';
import { ThicknessSlider } from '../tools/ThicknessSlider';
import type { LayerAction } from './groupAndLayer';
import type { RectBox } from './selectionGeometry';

export interface SelectionFillProps {
  fillColor: string | null;
  fillOpacity: number;
  onChangeColor: (color: string | null) => void;
  onChangeOpacity: (opacity: number) => void;
}

export interface SelectionArrangeProps {
  isLocked: boolean;
  canGroup: boolean;
  canUngroup: boolean;
  onGroup: () => void;
  onUngroup: () => void;
  onToggleLock: () => void;
  onReorderLayer: (action: LayerAction) => void;
}

export interface SelectionTextStyleProps {
  fontSize: number;
  fontFamily: TextFontId;
  color: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  align: 'left' | 'center' | 'right';
  backgroundColor: string;
  onChange: (patch: TextStylePatch) => void;
}

export interface SelectionStrokeWidthProps {
  width: number;
  color: string;
  onChange: (width: number) => void;
}

export interface SelectionMenuProps {
  bounds: RectBox;
  viewport: ViewportState;
  hasClipboard: boolean;
  readOnly?: boolean;
  onCopy: () => void;
  onPaste: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onCrop?: () => void;
  onRemoveBg?: () => void;
  onEditText?: () => void;
  textStyleProps?: SelectionTextStyleProps;
  strokeWidthProps?: SelectionStrokeWidthProps;
  fillProps?: SelectionFillProps;
  arrangeProps?: SelectionArrangeProps;
}

export function SelectionMenu({
  bounds,
  viewport,
  hasClipboard,
  readOnly = false,
  onCopy,
  onPaste,
  onDuplicate,
  onDelete,
  onCrop,
  onRemoveBg,
  onEditText,
  textStyleProps,
  strokeWidthProps,
  fillProps,
  arrangeProps,
}: SelectionMenuProps) {
  const [fillOpen, setFillOpen] = useState(false);
  const [arrangeOpen, setArrangeOpen] = useState(false);
  const [textStyleOpen, setTextStyleOpen] = useState(false);
  const [strokeSizeOpen, setStrokeSizeOpen] = useState(false);
  const isLocked = Boolean(arrangeProps?.isLocked);

  const rightTop = slideToScreen(
    { x: bounds.x + bounds.width, y: bounds.y },
    viewport,
  );
  const topCenter = slideToScreen(
    { x: bounds.x + bounds.width / 2, y: bounds.y },
    viewport,
  );
  const bottomCenter = slideToScreen(
    { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height },
    viewport,
  );

  const maxW = typeof window !== 'undefined' ? window.innerWidth - 16 : 1200;
  const menuW = Math.min(maxW, 420);
  const maxH = typeof window !== 'undefined' ? window.innerHeight - 160 : 720;

  let left = rightTop.x + 16;
  let top = rightTop.y;
  if (left + menuW > maxW) {
    left = Math.max(8, Math.min(maxW - menuW, bottomCenter.x - menuW / 2));
    top = topCenter.y > 170 ? topCenter.y - 108 : bottomCenter.y + 32;
  }
  top = Math.max(64, Math.min(maxH, top));

  const btn = cn(
    'inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-md px-2 text-sm font-bold',
    'text-ink hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-40',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
  );

  return (
    <div
      className="fixed flex max-w-[calc(100vw-1rem)] flex-col items-start gap-1.5"
      style={{ left, top, zIndex: 15 }}
    >
      <div
        role="toolbar"
        aria-label="Selection actions"
        data-testid="selection-menu"
        className="flex flex-wrap items-center justify-center gap-0.5 rounded-lg border border-border bg-surface p-1 shadow-lg"
      >
        {strokeWidthProps ? (
          <button
            type="button"
            aria-label="Stroke thickness"
            aria-expanded={strokeSizeOpen}
            data-testid="selection-stroke-size-btn"
            disabled={readOnly || isLocked}
            onClick={() => {
              setFillOpen(false);
              setArrangeOpen(false);
              setTextStyleOpen(false);
              setStrokeSizeOpen((open) => !open);
            }}
            className={cn(btn, strokeSizeOpen && 'bg-accent-soft text-accent')}
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
            <span>Size</span>
          </button>
        ) : null}
        {fillProps ? (
          <button
            type="button"
            aria-label="Fill"
            aria-expanded={fillOpen}
            disabled={readOnly || isLocked}
            onClick={() => {
              setArrangeOpen(false);
              setFillOpen((open) => !open);
            }}
            className={cn(btn, fillOpen && 'bg-accent-soft text-accent')}
          >
            {fillProps.fillColor ? (
              <span
                className="h-4 w-4 rounded-full border border-border-strong"
                style={{
                  backgroundColor: fillProps.fillColor,
                  opacity: Math.max(0.25, fillProps.fillOpacity),
                }}
                aria-hidden="true"
              />
            ) : (
              <Ban className="h-4 w-4 text-ink-muted" aria-hidden="true" />
            )}
            <span>Fill</span>
          </button>
        ) : null}
        {onEditText ? (
          <button
            type="button"
            aria-label="Edit text"
            disabled={readOnly || isLocked}
            onClick={onEditText}
            className={btn}
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
            <span>Edit</span>
          </button>
        ) : null}
        {textStyleProps ? (
          <button
            type="button"
            aria-label="Text style"
            aria-expanded={textStyleOpen}
            disabled={readOnly || isLocked}
            onClick={() => {
              setFillOpen(false);
              setArrangeOpen(false);
              setTextStyleOpen((open) => !open);
            }}
            className={cn(btn, textStyleOpen && 'bg-accent-soft text-accent')}
          >
            <Type className="h-4 w-4" aria-hidden="true" />
            <span>Style</span>
          </button>
        ) : null}
        {onCrop ? (
          <button
            type="button"
            aria-label="Crop"
            disabled={readOnly || isLocked}
            onClick={onCrop}
            className={btn}
          >
            <Crop className="h-4 w-4" aria-hidden="true" />
            <span>Crop</span>
          </button>
        ) : null}
        {onRemoveBg ? (
          <button
            type="button"
            aria-label="Remove background"
            data-testid="selection-remove-bg-btn"
            disabled={readOnly || isLocked}
            onClick={onRemoveBg}
            className={btn}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>Remove bg</span>
          </button>
        ) : null}
        <button type="button" aria-label="Copy" onClick={onCopy} className={btn}>
          <Copy className="h-4 w-4" aria-hidden="true" />
          <span>Copy</span>
        </button>
        <button
          type="button"
          aria-label="Paste"
          disabled={readOnly || !hasClipboard}
          onClick={onPaste}
          className={btn}
        >
          <ClipboardPaste className="h-4 w-4" aria-hidden="true" />
          <span>Paste</span>
        </button>
        <button
          type="button"
          aria-label="Duplicate"
          disabled={readOnly || isLocked}
          onClick={onDuplicate}
          className={btn}
        >
          <CopyPlus className="h-4 w-4" aria-hidden="true" />
          <span>Duplicate</span>
        </button>
        {arrangeProps ? (
          <button
            type="button"
            aria-label="Arrange"
            aria-expanded={arrangeOpen}
            disabled={readOnly}
            onClick={() => {
              setFillOpen(false);
              setArrangeOpen((open) => !open);
            }}
            className={cn(
              btn,
              (arrangeOpen || isLocked) && 'bg-accent-soft text-accent',
            )}
          >
            {isLocked ? (
              <Lock className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Layers className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{isLocked ? 'Locked' : 'Arrange'}</span>
          </button>
        ) : null}
        <button
          type="button"
          aria-label="Delete"
          disabled={readOnly || isLocked}
          onClick={onDelete}
          className={cn(btn, 'text-danger hover:bg-danger-soft')}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          <span>Delete</span>
        </button>
      </div>

      {strokeWidthProps && strokeSizeOpen && !readOnly && !isLocked ? (
        <div
          role="dialog"
          aria-label="Stroke thickness options"
          data-testid="selection-stroke-size-popover"
          className="w-[min(20rem,calc(100vw-1rem))] rounded-lg border border-border bg-surface p-3 shadow-lg"
        >
          <ThicknessSlider
            label="Stroke thickness"
            value={strokeWidthProps.width}
            color={strokeWidthProps.color}
            testIdPrefix="selection-thickness"
            onChange={strokeWidthProps.onChange}
          />
        </div>
      ) : null}

      {textStyleProps && textStyleOpen && !readOnly && !isLocked ? (
        <div
          role="dialog"
          aria-label="Text style options"
          data-testid="selection-text-style-popover"
          className="w-[min(34rem,calc(100vw-1rem))]"
        >
          <TextFormatToolbar
            fontSize={textStyleProps.fontSize}
            fontFamily={textStyleProps.fontFamily}
            color={textStyleProps.color}
            bold={textStyleProps.bold}
            italic={textStyleProps.italic}
            underline={textStyleProps.underline}
            align={textStyleProps.align}
            backgroundColor={textStyleProps.backgroundColor}
            onChange={textStyleProps.onChange}
          />
        </div>
      ) : null}

      {fillProps && fillOpen && !readOnly && !isLocked ? (
        <div
          role="dialog"
          aria-label="Shape fill options"
          data-testid="selection-fill-popover"
          className="w-[min(22rem,calc(100vw-1rem))] rounded-lg border border-border bg-surface p-3 shadow-lg"
        >
          <ShapeFillPicker
            compact
            fillColor={fillProps.fillColor}
            fillOpacity={fillProps.fillOpacity}
            onChangeColor={fillProps.onChangeColor}
            onChangeOpacity={fillProps.onChangeOpacity}
          />
        </div>
      ) : null}

      {arrangeProps && arrangeOpen && !readOnly ? (
        <div
          role="dialog"
          aria-label="Arrange options"
          data-testid="selection-arrange-popover"
          className="flex w-[min(19rem,calc(100vw-1rem))] flex-col gap-2 rounded-lg border border-border bg-surface p-2.5 shadow-lg"
        >
          <div className="grid grid-cols-2 gap-1.5">
            {arrangeProps.canGroup ? (
              <button
                type="button"
                aria-label="Group"
                disabled={isLocked}
                onClick={arrangeProps.onGroup}
                className="flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-border bg-surface px-2 text-sm font-bold text-ink hover:bg-surface-hover disabled:opacity-40"
              >
                <Group className="h-4 w-4" aria-hidden="true" />
                <span>Group</span>
              </button>
            ) : arrangeProps.canUngroup ? (
              <button
                type="button"
                aria-label="Ungroup"
                disabled={isLocked}
                onClick={arrangeProps.onUngroup}
                className="flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-border bg-surface px-2 text-sm font-bold text-ink hover:bg-surface-hover disabled:opacity-40"
              >
                <Ungroup className="h-4 w-4" aria-hidden="true" />
                <span>Ungroup</span>
              </button>
            ) : null}
            <button
              type="button"
              aria-label={isLocked ? 'Unlock' : 'Lock'}
              onClick={arrangeProps.onToggleLock}
              className={cn(
                'flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-md border px-2 text-sm font-bold',
                !arrangeProps.canGroup && !arrangeProps.canUngroup && 'col-span-2',
                isLocked
                  ? 'border-warning bg-warning-soft text-warning'
                  : 'border-border bg-surface text-ink hover:bg-surface-hover',
              )}
            >
              {isLocked ? (
                <Unlock className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Lock className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{isLocked ? 'Unlock' : 'Lock'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5 border-t border-border pt-2">
            <button
              type="button"
              aria-label="Bring to front"
              disabled={isLocked}
              onClick={() => arrangeProps.onReorderLayer('front')}
              className="flex min-h-10 cursor-pointer items-center justify-center gap-1 rounded-md border border-border bg-surface px-2 text-xs font-bold text-ink hover:bg-surface-hover disabled:opacity-40"
            >
              <ArrowUpToLine className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Front</span>
            </button>
            <button
              type="button"
              aria-label="Send to back"
              disabled={isLocked}
              onClick={() => arrangeProps.onReorderLayer('back')}
              className="flex min-h-10 cursor-pointer items-center justify-center gap-1 rounded-md border border-border bg-surface px-2 text-xs font-bold text-ink hover:bg-surface-hover disabled:opacity-40"
            >
              <ArrowDownToLine className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back</span>
            </button>
            <button
              type="button"
              aria-label="Bring forward"
              disabled={isLocked}
              onClick={() => arrangeProps.onReorderLayer('forward')}
              className="flex min-h-10 cursor-pointer items-center justify-center gap-1 rounded-md border border-border bg-surface px-2 text-xs font-bold text-ink hover:bg-surface-hover disabled:opacity-40"
            >
              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Forward</span>
            </button>
            <button
              type="button"
              aria-label="Send backward"
              disabled={isLocked}
              onClick={() => arrangeProps.onReorderLayer('backward')}
              className="flex min-h-10 cursor-pointer items-center justify-center gap-1 rounded-md border border-border bg-surface px-2 text-xs font-bold text-ink hover:bg-surface-hover disabled:opacity-40"
            >
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Backward</span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

