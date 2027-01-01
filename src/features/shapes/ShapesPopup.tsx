import { Pentagon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ShapeKind } from '../../core/model';
import { useToolStore } from '../../core/store';
import { cn } from '../../shared/utils/cn';
import {
  SHAPE_CATALOG,
  SHAPE_CATEGORIES,
  type ShapeCategory,
} from './shapeDefaults';
import { ShapeFillPicker } from './ShapeFillPicker';
import { hexToRgba } from './shapePaths';
import { ShapeSvgPreview } from './ShapeSvgThumbnail';

export interface ShapesPopupProps {
  onPickShape: (kind: ShapeKind) => void;
  onStartPolygon?: () => void;
  onClose: () => void;
}

export function ShapesPopup({
  onPickShape,
  onStartPolygon,
  onClose,
}: ShapesPopupProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [category, setCategory] = useState<ShapeCategory>('2d');
  const fillColor = useToolStore((state) => state.shapeFillColor);
  const fillOpacity = useToolStore((state) => state.shapeFillOpacity);
  const setFillColor = useToolStore((state) => state.setShapeFillColor);
  const setFillOpacity = useToolStore((state) => state.setShapeFillOpacity);

  useEffect(() => {
    const handleOutside = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && ref.current?.contains(target)) return;
      if (
        target instanceof Element &&
        target.closest('[data-testid="floating-control-bar"], [data-testid="landscape-tool-strip"]')
      ) {
        return;
      }
      onClose();
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('pointerdown', handleOutside, true);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', handleOutside, true);
      document.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  const items = SHAPE_CATALOG.filter((item) => item.category === category);
  const supportsFill = category === '2d' || category === '3d';
  const previewFill = fillColor ? hexToRgba(fillColor, fillOpacity) : undefined;

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label="Shapes"
      data-testid="shapes-popup"
      className="flex max-h-[calc(100dvh-3.75rem)] w-[24rem] max-w-[calc(100vw-4.5rem)] flex-col overflow-hidden rounded-lg border border-border bg-surface p-3 shadow-lg"
      style={{ zIndex: 'var(--sb-z-sheet)' }}
    >
      <div
        role="tablist"
        aria-label="Shape categories"
        className="mb-2.5 grid grid-cols-4 gap-1 rounded-md bg-surface-muted p-1"
      >
        {SHAPE_CATEGORIES.map((tab) => {
          const active = tab.id === category;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setCategory(tab.id)}
              className={cn(
                'min-h-10 cursor-pointer rounded-sm text-sm font-bold transition-colors',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
                active
                  ? 'bg-surface text-accent shadow-sm'
                  : 'text-ink-muted hover:text-ink',
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="grid min-h-0 max-h-72 flex-1 grid-cols-3 gap-2 overflow-y-auto pr-0.5">
        {items.map((item) => {
          const pad = 36;
          return (
            <button
              key={item.kind}
              type="button"
              aria-label={item.label}
              onClick={() => {
                onPickShape(item.kind);
                onClose();
              }}
              className={cn(
                'flex min-h-20 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md border border-border bg-surface p-2 text-xs leading-tight text-ink',
                'hover:border-accent hover:bg-accent-soft hover:text-accent',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
              )}
            >
              <svg
                viewBox={`${-pad} ${-pad} ${item.defaultWidth + pad * 2} ${item.defaultHeight + pad * 2}`}
                className="h-11 w-full"
                aria-hidden="true"
                preserveAspectRatio="xMidYMid meet"
              >
                <ShapeSvgPreview
                  kind={item.kind}
                  width={item.defaultWidth}
                  height={item.defaultHeight}
                  color="currentColor"
                  strokeWidth={14}
                  fill={supportsFill ? previewFill : undefined}
                />
              </svg>
              <span className="text-center">{item.label}</span>
            </button>
          );
        })}
      </div>

      {category === '2d' && onStartPolygon ? (
        <button
          type="button"
          onClick={() => {
            onStartPolygon();
            onClose();
          }}
          className={cn(
            'mt-2 flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-md border-2 border-dashed border-accent bg-accent-soft/60 px-3 text-sm font-bold text-accent',
            'hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
          )}
        >
          <Pentagon className="h-4 w-4" aria-hidden="true" />
          <span>Draw custom polygon</span>
        </button>
      ) : null}

      {supportsFill ? (
        <div className="mt-2.5">
          <ShapeFillPicker
            fillColor={fillColor}
            fillOpacity={fillOpacity}
            onChangeColor={setFillColor}
            onChangeOpacity={setFillOpacity}
          />
        </div>
      ) : null}
    </div>
  );
}
