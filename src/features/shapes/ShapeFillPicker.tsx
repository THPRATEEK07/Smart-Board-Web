import { Ban } from 'lucide-react';
import { INK_SWATCHES } from '../../shared/tokens/palette';
import { cn } from '../../shared/utils/cn';

export interface ShapeFillPickerProps {
  fillColor: string | null;
  fillOpacity: number;
  onChangeColor: (color: string | null) => void;
  onChangeOpacity: (opacity: number) => void;
  compact?: boolean;
}

const OPACITY_PRESETS = [
  { label: '25%', value: 0.25 },
  { label: '50%', value: 0.5 },
  { label: '75%', value: 0.75 },
  { label: '100%', value: 1 },
] as const;

export function ShapeFillPicker({
  fillColor,
  fillOpacity,
  onChangeColor,
  onChangeOpacity,
  compact = false,
}: ShapeFillPickerProps) {
  const pct = Math.round(fillOpacity * 100);

  return (
    <div className={cn('flex flex-col gap-2', !compact && 'border-t border-border pt-2.5')}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-ink-muted">Fill</span>
        <span className="text-xs text-ink-muted">
          {fillColor ? `${pct}%` : 'No fill'}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Shape fill colour">
        <button
          type="button"
          aria-label="No fill"
          title="No fill"
          aria-pressed={fillColor === null}
          onClick={() => onChangeColor(null)}
          className={cn(
            'inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 bg-surface text-ink-muted',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
            fillColor === null ? 'border-accent text-accent ring-2 ring-accent/25' : 'border-border-strong',
          )}
        >
          <Ban className="h-4 w-4" aria-hidden="true" />
        </button>

        {INK_SWATCHES.map((swatch) => {
          const active = fillColor?.toLowerCase() === swatch.hex.toLowerCase();
          return (
            <button
              key={swatch.id}
              type="button"
              aria-label={`Fill ${swatch.label}`}
              title={`Fill ${swatch.label}`}
              aria-pressed={active}
              onClick={() => onChangeColor(swatch.hex)}
              className={cn(
                'h-8 w-8 cursor-pointer rounded-full border-2',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
                active
                  ? 'border-accent ring-2 ring-accent/35'
                  : 'border-border-strong hover:border-ink',
              )}
              style={{ backgroundColor: swatch.hex }}
            />
          );
        })}
      </div>

      {fillColor ? (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-1" role="group" aria-label="Fill opacity presets">
            {OPACITY_PRESETS.map((preset) => {
              const active = Math.abs(fillOpacity - preset.value) < 0.03;
              return (
                <button
                  key={preset.label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeOpacity(preset.value)}
                  className={cn(
                    'min-h-8 flex-1 cursor-pointer rounded-sm border px-1 text-xs font-bold',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
                    active
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-border bg-surface text-ink hover:bg-surface-hover',
                  )}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
          <label className="flex items-center gap-2 text-xs text-ink-muted">
            <span className="shrink-0">See-through</span>
            <input
              type="range"
              aria-label="Fill opacity"
              min={10}
              max={100}
              step={5}
              value={pct}
              onChange={(e) => onChangeOpacity(Number(e.target.value) / 100)}
              className="h-2 flex-1 cursor-pointer accent-accent"
            />
          </label>
        </div>
      ) : null}
    </div>
  );
}
