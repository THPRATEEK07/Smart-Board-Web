import { Check, Layers } from 'lucide-react';
import { getReadableDefaultInk } from '../shared/tokens/contrast';
import { Button } from '../shared/ui';
import { cn } from '../shared/utils/cn';
import { BACKGROUND_SWATCHES, THEME_PRESETS } from './themes';
import type { MakerSlide } from './types';

export interface StepDesignProps {
  slide: MakerSlide;
  onUpdate: (patch: Partial<MakerSlide>) => void;
  onApplyToAll: () => void;
}

export function StepDesign({ slide, onUpdate, onApplyToAll }: StepDesignProps) {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="m-0 text-xl font-bold text-ink">1. Design</h2>
        <p className="m-0 mt-1 text-sm text-ink-muted">
          Pick a ready-made classroom theme, or choose any background colour. Text colour stays readable automatically.
        </p>
      </div>

      <section aria-label="Ready-made themes" className="flex flex-col gap-2">
        <h3 className="m-0 text-sm font-bold text-ink">Ready-made themes</h3>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {THEME_PRESETS.map((theme) => {
            const active = slide.design.themeId === theme.id;
            const ink = getReadableDefaultInk(theme.design.backgroundColor);
            return (
              <button
                key={theme.id}
                type="button"
                data-testid={`theme-${theme.id}`}
                aria-pressed={active}
                onClick={() =>
                  onUpdate({
                    design: { ...theme.design },
                    headline: { ...slide.headline, barColor: theme.defaultBarColor },
                  })
                }
                className={cn(
                  'relative flex min-h-20 cursor-pointer flex-col overflow-hidden rounded-lg border-2 text-left transition-transform hover:scale-[1.01]',
                  active ? 'border-accent ring-2 ring-accent/30' : 'border-border',
                )}
              >
                <div
                  className="h-4 w-full"
                  style={{ backgroundColor: theme.defaultBarColor }}
                />
                <div
                  className="flex flex-1 flex-col justify-between p-2.5"
                  style={{ backgroundColor: theme.design.backgroundColor, color: ink }}
                >
                  <span className="text-sm font-bold leading-tight">{theme.name}</span>
                  <span className="text-[11px] opacity-80">Aa Bb हिन्दी</span>
                </div>
                {active ? (
                  <span className="absolute right-1.5 bottom-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-accent text-on-accent">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </section>

      <section aria-label="Background colour" className="flex flex-col gap-2.5">
        <h3 className="m-0 text-sm font-bold text-ink">Or pick a background colour</h3>
        <div className="flex flex-wrap items-center gap-2.5">
          {BACKGROUND_SWATCHES.map((sw) => {
            const active =
              slide.design.backgroundColor.toLowerCase() === sw.hex.toLowerCase();
            return (
              <button
                key={sw.hex}
                type="button"
                aria-label={`Background ${sw.label}`}
                aria-pressed={active}
                onClick={() =>
                  onUpdate({
                    design: {
                      ...slide.design,
                      themeId: 'custom',
                      backgroundColor: sw.hex,
                    },
                  })
                }
                className={cn(
                  'h-12 w-12 cursor-pointer rounded-full border-2 transition-transform',
                  active
                    ? 'scale-110 border-accent ring-2 ring-accent/30'
                    : 'border-border-strong',
                )}
                style={{ backgroundColor: sw.hex }}
              />
            );
          })}

          <label className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-bold text-ink hover:bg-surface-hover">
            <span>Colour wheel</span>
            <input
              type="color"
              aria-label="Custom background colour"
              data-testid="design-bg-color-wheel"
              value={slide.design.backgroundColor}
              onChange={(e) =>
                onUpdate({
                  design: {
                    ...slide.design,
                    themeId: 'custom',
                    backgroundColor: e.target.value,
                  },
                })
              }
              className="h-7 w-7 cursor-pointer border-0 bg-transparent p-0"
            />
          </label>
        </div>
      </section>

      <div className="border-t border-border pt-3">
        <Button variant="secondary" onClick={onApplyToAll} className="w-full sm:w-auto">
          <Layers className="h-4 w-4" aria-hidden="true" />
          <span>Apply this design to all slides</span>
        </Button>
      </div>
    </div>
  );
}
