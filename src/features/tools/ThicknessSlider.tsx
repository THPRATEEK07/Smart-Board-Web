import { Minus, Plus } from 'lucide-react';
import {
  ERASER_PRESETS,
  MAX_STROKE_WIDTH,
  MIN_STROKE_WIDTH,
  SLIDER_MAX_POS,
  sliderPosToWidth,
  THICKNESS_PRESETS,
  widthToSliderPos,
  type ThicknessPreset,
} from '../../shared/tokens/palette';
import { cn } from '../../shared/utils/cn';

export interface ThicknessSliderProps {
  label?: string;
  value: number;
  min?: number;
  max?: number;
  color?: string;
  presets?: readonly ThicknessPreset[];
  isEraser?: boolean;
  disabled?: boolean;
  testIdPrefix?: string;
  onChange: (value: number) => void;
}

/**
 * Non-linear thickness slider with finer control at the thin end,
 * live preview dot, numeric value, −/+ buttons, and three quick presets.
 */
export function ThicknessSlider({
  label = 'Thickness',
  value,
  min = MIN_STROKE_WIDTH,
  max = MAX_STROKE_WIDTH,
  color = '#1B2028',
  presets,
  isEraser = false,
  disabled = false,
  testIdPrefix = 'thickness',
  onChange,
}: ThicknessSliderProps) {
  const activePresets = presets ?? (isEraser ? ERASER_PRESETS : THICKNESS_PRESETS);
  const pos = widthToSliderPos(value, min, max);
  const displayVal = Number.isInteger(value) ? String(value) : value.toFixed(1);
  // Keep preview dot visually clear from 3px up to 34px inside a fixed 40×40 box.
  const dotPx = Math.max(3, Math.min(34, Math.round(value * (isEraser ? 0.35 : 0.65) + 2)));

  const stepAmount = (dir: -1 | 1) => {
    const step = value < 6 || (dir === -1 && value <= 6) ? 0.5 : value < 15 ? 1 : 2;
    const next = Math.max(min, Math.min(max, Math.round((value + dir * step) * 2) / 2));
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-bold text-ink">{label}</span>
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-border bg-surface-muted"
          >
            <span
              data-testid={`${testIdPrefix}-preview-dot`}
              className={cn(
                'rounded-full transition-[width,height]',
                isEraser ? 'border-2 border-ink bg-surface' : 'border border-black/15',
              )}
              style={{
                width: dotPx,
                height: dotPx,
                backgroundColor: isEraser ? undefined : color,
              }}
            />
          </span>
          <span
            data-testid={`${testIdPrefix}-value`}
            className="min-w-9 text-right text-sm font-bold text-ink tabular-nums"
          >
            {displayVal}
          </span>
        </div>
      </div>

      {/* Large drag slider with minus / plus buttons */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          aria-label={`Decrease ${label.toLowerCase()}`}
          data-testid={`${testIdPrefix}-minus`}
          disabled={disabled || value <= min}
          onClick={() => stepAmount(-1)}
          className="inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border bg-surface text-ink hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-35"
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>

        <input
          type="range"
          aria-label={label}
          data-testid={`${testIdPrefix}-slider`}
          disabled={disabled}
          min={0}
          max={SLIDER_MAX_POS}
          step={1}
          value={pos}
          onChange={(e) => onChange(sliderPosToWidth(Number(e.target.value), min, max))}
          className="h-8 min-w-0 flex-1 cursor-pointer accent-accent disabled:opacity-40"
        />

        <button
          type="button"
          aria-label={`Increase ${label.toLowerCase()}`}
          data-testid={`${testIdPrefix}-plus`}
          disabled={disabled || value >= max}
          onClick={() => stepAmount(1)}
          className="inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border bg-surface text-ink hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-35"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Three quick presets */}
      <div className="grid grid-cols-3 gap-1.5">
        {activePresets.map((preset) => {
          const selected = Math.abs(value - preset.width) < 0.01;
          const pDot = Math.max(3, Math.min(18, Math.round(preset.width * (isEraser ? 0.25 : 0.7) + 2)));
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={selected}
              data-testid={`${testIdPrefix}-preset-${preset.width}`}
              disabled={disabled}
              onClick={() => onChange(preset.width)}
              className={cn(
                'flex min-h-11 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-md border-2 px-1 py-1 text-xs',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
                'disabled:cursor-not-allowed disabled:opacity-40',
                selected
                  ? 'border-accent bg-accent-soft font-bold text-accent'
                  : 'border-border bg-surface text-ink hover:bg-surface-hover',
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'rounded-full',
                  isEraser ? 'border border-current bg-transparent' : 'bg-current',
                )}
                style={{ width: pDot, height: pDot }}
              />
              <span>
                {preset.label} ({preset.width})
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
