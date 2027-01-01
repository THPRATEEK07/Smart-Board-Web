import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Italic,
  Minus,
  Plus,
  Underline,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { TextFontId } from '../../core/model';
import {
  getContrastRatio,
  getVisibleInkSwatches,
} from '../../shared/tokens/contrast';
import { INK_SWATCHES } from '../../shared/tokens/palette';
import { cn } from '../../shared/utils/cn';
import {
  ensureAllPreviewFontsLoaded,
  ensureFontLoaded,
  TEXT_FONTS,
  TEXT_SIZE_PRESETS,
} from './fontCatalog';

export interface TextStylePatch {
  fontSize?: number;
  fontFamily?: TextFontId;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  align?: 'left' | 'center' | 'right';
}

export interface TextFormatToolbarProps {
  fontSize: number;
  fontFamily: TextFontId;
  color: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  align: 'left' | 'center' | 'right';
  backgroundColor: string;
  onChange: (patch: TextStylePatch) => void;
  /** Optional: show Auto size toggle (used by Create slides). */
  autoSize?: boolean;
  onToggleAutoSize?: (next: boolean) => void;
  /** Optional: show all swatches + warn clearly if chosen colour has low contrast. */
  warnLowContrast?: boolean;
  className?: string;
}

const READABILITY_WARNING_RATIO = 3.0;

export function TextFormatToolbar({
  fontSize,
  fontFamily,
  color,
  bold,
  italic,
  underline,
  align,
  backgroundColor,
  onChange,
  autoSize,
  onToggleAutoSize,
  warnLowContrast = false,
  className,
}: TextFormatToolbarProps) {
  const [fontOpen, setFontOpen] = useState(false);
  const [draftSize, setDraftSize] = useState<string | null>(null);
  const sizeText = draftSize ?? String(Math.round(fontSize));
  const swatches = warnLowContrast ? INK_SWATCHES : getVisibleInkSwatches(backgroundColor);
  const contrastRatio = getContrastRatio(color, backgroundColor);
  const isHardToRead = warnLowContrast && contrastRatio < READABILITY_WARNING_RATIO;

  useEffect(() => {
    if (fontOpen) {
      void ensureAllPreviewFontsLoaded();
    }
  }, [fontOpen]);

  const currentFont = TEXT_FONTS.find((f) => f.id === fontFamily) ?? TEXT_FONTS[0];

  const applySize = (next: number) => {
    const clamped = Math.min(400, Math.max(8, Math.round(next)));
    setDraftSize(null);
    onChange({ fontSize: clamped });
  };

  const keepFocus = (e: React.MouseEvent) => e.preventDefault();

  const iconBtn = (active: boolean) =>
    cn(
      'inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center rounded-md border text-sm font-bold',
      active
        ? 'border-accent bg-accent-soft text-accent'
        : 'border-border bg-surface text-ink hover:bg-surface-hover',
    );

  return (
    <div
      data-testid="text-format-toolbar"
      role="toolbar"
      aria-label="Text formatting"
      className={cn(
        'flex flex-col gap-2 rounded-lg border border-border bg-surface p-2.5 text-ink shadow-lg',
        className,
      )}
    >
      {/* Row 1: Font picker + Size controls */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-44 flex-1">
          <button
            type="button"
            aria-label="Choose font"
            aria-expanded={fontOpen}
            data-testid="text-font-trigger"
            onMouseDown={keepFocus}
            onClick={() => setFontOpen((open) => !open)}
            className="flex min-h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-md border border-border bg-surface px-2.5 text-left text-sm text-ink hover:border-accent"
            style={{ fontFamily: currentFont?.cssFamily }}
          >
            <span className="truncate">{currentFont?.label ?? 'Plain'}</span>
            <span className="text-xs text-ink-muted" aria-hidden="true">▾</span>
          </button>

          {fontOpen ? (
            <div
              role="listbox"
              aria-label="Fonts"
              data-testid="text-font-list"
              className="absolute top-full left-0 z-50 mt-1 flex max-h-60 w-full min-w-56 flex-col overflow-y-auto rounded-md border border-border bg-surface p-1 shadow-xl"
            >
              {TEXT_FONTS.map((font) => {
                const active = font.id === fontFamily;
                return (
                  <button
                    key={font.id}
                    type="button"
                    role="option"
                    aria-selected={active}
                    data-testid={`text-font-${font.id}`}
                    onMouseDown={keepFocus}
                    onClick={() => {
                      void ensureFontLoaded(font.id);
                      onChange({ fontFamily: font.id });
                      setFontOpen(false);
                    }}
                    className={cn(
                      'min-h-10 w-full cursor-pointer rounded-sm px-2.5 py-1.5 text-left text-base',
                      active
                        ? 'bg-accent-soft font-bold text-accent'
                        : 'text-ink hover:bg-surface-hover',
                    )}
                    style={{ fontFamily: font.cssFamily }}
                  >
                    {font.label}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        {/* Size: minus, preset dropdown, custom input, plus */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Decrease text size"
            data-testid="text-size-minus"
            onMouseDown={keepFocus}
            onClick={() => applySize(fontSize - 2)}
            className={iconBtn(false)}
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>

          <select
            aria-label="Text size preset"
            data-testid="text-size-select"
            value={TEXT_SIZE_PRESETS.includes(Math.round(fontSize) as (typeof TEXT_SIZE_PRESETS)[number]) ? String(Math.round(fontSize)) : ''}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (Number.isFinite(n) && n >= 8) applySize(n);
            }}
            className="min-h-10 cursor-pointer rounded-md border border-border bg-surface px-1.5 text-sm font-bold text-ink"
          >
            <option value="" disabled>
              Size
            </option>
            {TEXT_SIZE_PRESETS.map((sz) => (
              <option key={sz} value={String(sz)}>
                {sz}
              </option>
            ))}
          </select>

          <input
            type="number"
            min={8}
            max={400}
            aria-label="Custom text size"
            data-testid="text-size-input"
            value={sizeText}
            onChange={(e) => {
              setDraftSize(e.target.value);
              const n = Number(e.target.value);
              if (Number.isFinite(n) && n >= 8 && n <= 400) {
                onChange({ fontSize: Math.round(n) });
              }
            }}
            onBlur={() => {
              const n = Number(sizeText);
              if (Number.isFinite(n)) applySize(n);
              else setDraftSize(null);
            }}
            className="min-h-10 w-16 rounded-md border border-border bg-surface px-2 text-center text-sm font-bold text-ink"
          />

          <button
            type="button"
            aria-label="Increase text size"
            data-testid="text-size-plus"
            onMouseDown={keepFocus}
            onClick={() => applySize(fontSize + 2)}
            className={iconBtn(false)}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Row 2: Bold / Italic / Underline + Alignment */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Bold"
            aria-pressed={bold}
            data-testid="text-bold-btn"
            onMouseDown={keepFocus}
            onClick={() => onChange({ bold: !bold })}
            className={iconBtn(bold)}
          >
            <Bold className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Italic"
            aria-pressed={italic}
            data-testid="text-italic-btn"
            onMouseDown={keepFocus}
            onClick={() => onChange({ italic: !italic })}
            className={iconBtn(italic)}
          >
            <Italic className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Underline"
            aria-pressed={underline}
            data-testid="text-underline-btn"
            onMouseDown={keepFocus}
            onClick={() => onChange({ underline: !underline })}
            className={iconBtn(underline)}
          >
            <Underline className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center gap-1" role="group" aria-label="Text alignment">
          {(
            [
              ['left', 'Align left', AlignLeft],
              ['center', 'Align center', AlignCenter],
              ['right', 'Align right', AlignRight],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              aria-label={label}
              aria-pressed={align === id}
              data-testid={`text-align-${id}`}
              onMouseDown={keepFocus}
              onClick={() => onChange({ align: id })}
              className={iconBtn(align === id)}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>

      {/* Row 3: Contrast-safe large colour swatches + custom colour */}
      <div className="flex flex-wrap items-center gap-1.5 border-t border-border pt-2">
        {swatches.map((swatch) => {
          const active = swatch.hex.toLowerCase() === color.toLowerCase();
          return (
            <button
              key={swatch.hex}
              type="button"
              aria-label={`Text colour ${swatch.label}`}
              aria-pressed={active}
              onMouseDown={keepFocus}
              onClick={() => onChange({ color: swatch.hex })}
              className={cn(
                'h-9 w-9 cursor-pointer rounded-full border-2 transition-transform',
                active ? 'scale-110 border-accent ring-2 ring-accent/30' : 'border-border-strong',
              )}
              style={{ backgroundColor: swatch.hex }}
            />
          );
        })}
        <label
          title="Custom text colour"
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 text-xs font-bold text-ink hover:bg-surface-hover"
        >
          <span>Custom</span>
          <input
            type="color"
            aria-label="Custom text colour"
            data-testid="text-color-custom"
            value={/^#[0-9a-fA-F]{6}$/.test(color) ? color : '#1B2028'}
            onChange={(e) => onChange({ color: e.target.value })}
            className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0"
          />
        </label>

        {onToggleAutoSize ? (
          <label className="ml-auto inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-surface-muted px-2.5 text-xs font-bold text-ink">
            <input
              type="checkbox"
              data-testid="text-auto-size-toggle"
              checked={Boolean(autoSize)}
              onChange={(e) => onToggleAutoSize(e.target.checked)}
            />
            <span>Auto size</span>
          </label>
        ) : null}
      </div>

      {isHardToRead ? (
        <p
          role="alert"
          data-testid="text-contrast-warning"
          className="m-0 rounded-md border border-warning/40 bg-warning-soft px-2.5 py-1.5 text-xs font-bold text-warning"
        >
          This colour is hard to read on the background. Try a darker or lighter colour.
        </p>
      ) : null}
    </div>
  );
}
