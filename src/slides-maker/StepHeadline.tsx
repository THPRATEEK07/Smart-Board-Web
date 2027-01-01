import { getReadableDefaultInk } from '../shared/tokens/contrast';
import { cn } from '../shared/utils/cn';
import { getSlideTextStyles } from './layoutEngine';
import { TextStyleSection } from './TextStyleSection';
import { BAR_COLOR_SWATCHES } from './themes';
import type { MakerSlide, MakerTextStyle } from './types';

export interface StepHeadlineProps {
  slide: MakerSlide;
  onUpdate: (patch: Partial<MakerSlide>) => void;
  onApplyTextStyleToAll: (region: 'heading' | 'subHeading', style: MakerTextStyle) => void;
}

export function StepHeadline({
  slide,
  onUpdate,
  onApplyTextStyleToAll,
}: StepHeadlineProps) {
  const { headline } = slide;
  const styles = getSlideTextStyles(slide);
  const headingBg = headline.showBar && slide.layout !== 'title'
    ? headline.barColor
    : slide.design.backgroundColor;

  const updateRegion = (
    region: 'heading' | 'subHeading',
    patch: Partial<MakerTextStyle>,
  ) => {
    const nextStyles = {
      ...styles,
      [region]: { ...styles[region], ...patch },
    };
    onUpdate({ textStyles: nextStyles });
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="m-0 text-xl font-bold text-ink">2. Headline</h2>
        <p className="m-0 mt-1 text-sm text-ink-muted">
          Choose whether to show a coloured headline bar at the top, and add a heading and optional sub-heading.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-bold text-ink">Add a headline bar?</span>
        <div className="grid grid-cols-2 gap-2.5 sm:max-w-xs">
          <button
            type="button"
            data-testid="headline-bar-yes"
            aria-pressed={headline.showBar}
            onClick={() => onUpdate({ headline: { ...headline, showBar: true } })}
            className={cn(
              'min-h-12 cursor-pointer rounded-lg border-2 text-base font-bold',
              headline.showBar
                ? 'border-accent bg-accent-soft text-accent'
                : 'border-border bg-surface text-ink hover:bg-surface-hover',
            )}
          >
            Yes
          </button>
          <button
            type="button"
            data-testid="headline-bar-no"
            aria-pressed={!headline.showBar}
            onClick={() => onUpdate({ headline: { ...headline, showBar: false } })}
            className={cn(
              'min-h-12 cursor-pointer rounded-lg border-2 text-base font-bold',
              !headline.showBar
                ? 'border-accent bg-accent-soft text-accent'
                : 'border-border bg-surface text-ink hover:bg-surface-hover',
            )}
          >
            No
          </button>
        </div>
      </div>

      {headline.showBar ? (
        <section aria-label="Headline bar colour" className="flex flex-col gap-2">
          <h3 className="m-0 text-sm font-bold text-ink">Bar colour</h3>
          <div className="flex flex-wrap items-center gap-2">
            {BAR_COLOR_SWATCHES.map((sw) => {
              const active = headline.barColor.toLowerCase() === sw.hex.toLowerCase();
              return (
                <button
                  key={sw.hex}
                  type="button"
                  aria-label={`Bar colour ${sw.label}`}
                  aria-pressed={active}
                  onClick={() => onUpdate({ headline: { ...headline, barColor: sw.hex } })}
                  className={cn(
                    'h-11 w-11 cursor-pointer rounded-full border-2 transition-transform',
                    active
                      ? 'scale-110 border-accent ring-2 ring-accent/30'
                      : 'border-border-strong',
                  )}
                  style={{ backgroundColor: sw.hex }}
                />
              );
            })}

            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-border bg-surface px-3.5 text-sm font-bold text-ink hover:bg-surface-hover">
              <span>Colour wheel</span>
              <input
                type="color"
                aria-label="Custom headline bar colour"
                data-testid="headline-bar-color-wheel"
                value={headline.barColor}
                onChange={(e) =>
                  onUpdate({ headline: { ...headline, barColor: e.target.value } })
                }
                className="h-6 w-6 cursor-pointer border-0 bg-transparent p-0"
              />
            </label>
          </div>
        </section>
      ) : null}

      <div className="flex flex-col gap-2">
        <label className="flex flex-col gap-1 text-sm font-bold text-ink">
          <span>{slide.layout === 'title' ? 'Main title' : 'Slide heading'}</span>
          <input
            type="text"
            data-testid="headline-text-input"
            value={headline.text}
            onChange={(e) => onUpdate({ headline: { ...headline, text: e.target.value } })}
            placeholder="e.g. Photosynthesis or पाठ 1: प्रकाश संश्लेषण"
            className="min-h-12 rounded-lg border border-border bg-surface px-3.5 text-base font-normal text-ink focus:border-accent focus:outline-none"
          />
        </label>
        <TextStyleSection
          label="Heading"
          testId="style-toggle-heading"
          style={styles.heading}
          fallbackFontFamily={slide.design.fontFamily}
          fallbackFontSize={slide.layout === 'title' ? 84 : 54}
          fallbackColor={getReadableDefaultInk(headingBg)}
          fallbackBold
          fallbackAlign={slide.layout === 'title' ? 'center' : 'left'}
          backgroundColor={headingBg}
          onChange={(patch) => updateRegion('heading', patch)}
          onApplyToAll={() => onApplyTextStyleToAll('heading', styles.heading)}
          onResetToTheme={() =>
            onUpdate({ textStyles: { ...styles, heading: { autoSize: true } } })
          }
        />
      </div>

      <div className="flex flex-col gap-2">
        <label className="flex flex-col gap-1 text-sm font-bold text-ink">
          <span>Sub-heading <span className="font-normal text-ink-muted">(optional)</span></span>
          <input
            type="text"
            data-testid="subheading-text-input"
            value={headline.subHeading ?? ''}
            onChange={(e) =>
              onUpdate({ headline: { ...headline, subHeading: e.target.value } })
            }
            placeholder="Short subtitle shown below the heading (kept on continued slides)"
            className="min-h-11 rounded-lg border border-border bg-surface px-3.5 text-base font-normal text-ink focus:border-accent focus:outline-none"
          />
        </label>
        <TextStyleSection
          label="Sub-heading"
          testId="style-toggle-subheading"
          style={styles.subHeading}
          fallbackFontFamily={slide.design.fontFamily}
          fallbackFontSize={32}
          fallbackColor={getReadableDefaultInk(slide.design.backgroundColor)}
          fallbackAlign={slide.layout === 'title' ? 'center' : 'left'}
          backgroundColor={slide.design.backgroundColor}
          onChange={(patch) => updateRegion('subHeading', patch)}
          onApplyToAll={() => onApplyTextStyleToAll('subHeading', styles.subHeading)}
          onResetToTheme={() =>
            onUpdate({ textStyles: { ...styles, subHeading: { autoSize: true } } })
          }
        />
      </div>
    </div>
  );
}
