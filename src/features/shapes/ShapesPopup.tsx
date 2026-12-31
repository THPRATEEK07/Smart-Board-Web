import {
  Axis3d,
  Circle,
  Compass,
  Hexagon,
  Minus,
  MoveRight,
  Square,
  Triangle,
} from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import type { ShapeKind } from '../../core/model';
import { cn } from '../../shared/utils/cn';
import { SHAPE_CATALOG } from './shapeDefaults';

export interface ShapesPopupProps {
  onPickShape: (kind: ShapeKind) => void;
  onClose: () => void;
}

const SHAPE_ICONS: Record<ShapeKind, ReactNode> = {
  line: <Minus className="h-5 w-5" />,
  arrow: <MoveRight className="h-5 w-5" />,
  rectangle: <Square className="h-5 w-5" />,
  circle: <Circle className="h-5 w-5" />,
  triangle: <Triangle className="h-5 w-5" />,
  polygon: <Hexagon className="h-5 w-5" />,
  angle: <Compass className="h-5 w-5" />,
  axes: <Axis3d className="h-5 w-5" />,
};

export function ShapesPopup({ onPickShape, onClose }: ShapesPopupProps) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && ref.current?.contains(target)) return;
      if (
        target instanceof Element &&
        target.closest('[data-testid="floating-control-bar"]')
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

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label="Shapes"
      data-testid="shapes-popup"
      className="w-80 max-w-[calc(100vw-1.5rem)] rounded-lg border border-border bg-surface p-3 shadow-lg"
      style={{ zIndex: 'var(--sb-z-sheet)' }}
    >
      <p className="m-0 mb-2 text-sm font-bold text-ink">Add a shape</p>
      <div className="grid grid-cols-4 gap-1.5">
        {SHAPE_CATALOG.map((item) => (
          <button
            key={item.kind}
            type="button"
            aria-label={item.label}
            onClick={() => {
              onPickShape(item.kind);
              onClose();
            }}
            className={cn(
              'flex min-h-14 cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-border bg-surface p-1 text-[0.75rem] leading-tight text-ink',
              'hover:border-accent hover:bg-accent-soft hover:text-accent',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
            )}
          >
            <span aria-hidden="true">{SHAPE_ICONS[item.kind]}</span>
            <span>{item.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
