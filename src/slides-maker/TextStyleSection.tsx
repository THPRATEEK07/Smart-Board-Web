import { ChevronDown, ChevronUp, Layers, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import type { TextFontId } from '../core/model';
import {
  TextFormatToolbar,
  type TextStylePatch,
} from '../features/text/TextFormatToolbar';
import type { MakerTextStyle } from './types';

export interface TextStyleSectionProps {
  label: string;
  style: MakerTextStyle;
  fallbackFontFamily: TextFontId;
  fallbackFontSize: number;
  fallbackColor: string;
  fallbackBold?: boolean;
  fallbackAlign?: 'left' | 'center' | 'right';
  backgroundColor: string;
  testId?: string;
  onChange: (patch: Partial<MakerTextStyle>) => void;
  onApplyToAll?: () => void;
  onResetToTheme?: () => void;
}

export function TextStyleSection({
  label,
  style,
  fallbackFontFamily,
  fallbackFontSize,
  fallbackColor,
  fallbackBold = false,
  fallbackAlign = 'left',
  backgroundColor,
  testId,
  onChange,
  onApplyToAll,
  onResetToTheme,
}: TextStyleSectionProps) {
  const [open, setOpen] = useState(false);

  const handleToolbarChange = (patch: TextStylePatch) => {
    const next: Partial<MakerTextStyle> = { ...patch };
    // Typing/picking a size explicitly turns off Auto size so the teacher's exact choice is respected.
    if (patch.fontSize !== undefined) {
      next.autoSize = false;
    }
    onChange(next);
  };

  return (
    <div className="rounded-lg border border-border bg-surface-muted/40">
      <button
        type="button"
        aria-expanded={open}
        data-testid={testId}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-10 w-full cursor-pointer items-center justify-between px-3 text-xs font-bold text-ink hover:text-accent"
      >
        <span>{label} style</span>
        {open ? (
          <ChevronUp className="h-4 w-4" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-4 w-4" aria-hidden="true" />
        )}
      </button>

      {open ? (
        <div className="flex flex-col gap-2 border-t border-border p-2.5">
          <TextFormatToolbar
            fontSize={style.fontSize ?? fallbackFontSize}
            fontFamily={style.fontFamily ?? fallbackFontFamily}
            color={style.color ?? fallbackColor}
            bold={style.bold ?? fallbackBold}
            italic={Boolean(style.italic)}
            underline={Boolean(style.underline)}
            align={style.align ?? fallbackAlign}
            backgroundColor={backgroundColor}
            autoSize={style.autoSize}
            onToggleAutoSize={(next) => onChange({ autoSize: next })}
            warnLowContrast
            onChange={handleToolbarChange}
            className="border-0 bg-transparent p-0 shadow-none"
          />

          {onApplyToAll || onResetToTheme ? (
            <div className="flex flex-wrap gap-2 border-t border-border pt-2">
              {onApplyToAll ? (
                <button
                  type="button"
                  onClick={onApplyToAll}
                  className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs font-bold text-ink hover:border-accent hover:text-accent"
                >
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Apply to all slides</span>
                </button>
              ) : null}
              {onResetToTheme ? (
                <button
                  type="button"
                  onClick={onResetToTheme}
                  className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs font-bold text-ink-muted hover:bg-surface-hover hover:text-ink"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset to theme</span>
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
