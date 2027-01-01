import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Copy,
  MonitorPlay,
  Plus,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '../shared/ui';
import { cn } from '../shared/utils/cn';
import { createId } from '../shared/utils/id';
import { resolveDeckSlides } from './layoutEngine';
import { OpenInBoardDialog } from './OpenInBoardDialog';
import { SlidePreviewSvg } from './SlidePreviewSvg';
import { StepContent } from './StepContent';
import { StepDesign } from './StepDesign';
import { StepHeadline } from './StepHeadline';
import { createDefaultMakerSlide, createDefaultSlideDeck } from './themes';
import type { MakerSlide, MakerStep, MakerTextStyle, SlideDeck } from './types';

const STEPS: readonly { id: MakerStep; label: string }[] = [
  { id: 1, label: '1. Design' },
  { id: 2, label: '2. Headline' },
  { id: 3, label: '3. Content' },
];

export function SlideMakerApp() {
  const [deck, setDeck] = useState<SlideDeck>(() => createDefaultSlideDeck());
  const [activeIndex, setActiveIndex] = useState(0);
  const [step, setStep] = useState<MakerStep>(1);
  const [previewPartOffset, setPreviewPartOffset] = useState(0);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [openBoardModal, setOpenBoardModal] = useState(false);

  const safeIndex = Math.max(0, Math.min(deck.slides.length - 1, activeIndex));
  const activeSlide = deck.slides[safeIndex] ?? deck.slides[0];

  const resolvedAll = useMemo(() => resolveDeckSlides(deck), [deck]);
  const activeParts = useMemo(
    () =>
      activeSlide
        ? resolvedAll.filter((rs) => rs.sourceSlideId === activeSlide.id)
        : [],
    [activeSlide, resolvedAll],
  );
  const activePreview =
    activeParts[Math.min(previewPartOffset, Math.max(0, activeParts.length - 1))] ??
    activeParts[0];

  const updateActiveSlide = (patch: Partial<MakerSlide>) => {
    if (!activeSlide) return;
    setDeck((prev) => ({
      ...prev,
      slides: prev.slides.map((s) => (s.id === activeSlide.id ? { ...s, ...patch } : s)),
    }));
  };

  const applyDesignToAll = () => {
    if (!activeSlide) return;
    setDeck((prev) => ({
      ...prev,
      slides: prev.slides.map((s) => ({
        ...s,
        design: { ...activeSlide.design },
        headline: { ...s.headline, barColor: activeSlide.headline.barColor },
      })),
    }));
  };

  const applyTextStyleToAll = (
    region: 'heading' | 'subHeading' | 'content',
    style: MakerTextStyle,
  ) => {
    setDeck((prev) => ({
      ...prev,
      slides: prev.slides.map((s) => {
        const cur = s.textStyles ?? {
          heading: { autoSize: true },
          subHeading: { autoSize: true },
          content: { autoSize: true },
        };
        return {
          ...s,
          textStyles: {
            ...cur,
            [region]: { ...style },
          },
        };
      }),
    }));
  };

  const handleAddSlide = () => {
    const templateDesign = activeSlide?.design;
    const barColor = activeSlide?.headline.barColor ?? '#2563EB';
    const next = createDefaultMakerSlide({
      design: templateDesign ? { ...templateDesign } : undefined,
      headline: { showBar: true, barColor, text: `Slide ${deck.slides.length + 1}` },
    });
    setDeck((prev) => ({ ...prev, slides: [...prev.slides, next] }));
    setActiveIndex(deck.slides.length);
    setPreviewPartOffset(0);
    setStep(2);
  };

  const handleDuplicate = (idx: number) => {
    const src = deck.slides[idx];
    if (!src) return;
    const copy: MakerSlide = {
      ...src,
      id: createId(),
      design: { ...src.design },
      headline: { ...src.headline },
      points: [...src.points],
      table: {
        hasHeader: src.table.hasHeader,
        rows: src.table.rows.map((r) => [...r]),
      },
      image: src.image ? { ...src.image } : null,
    };
    setDeck((prev) => {
      const next = [...prev.slides];
      next.splice(idx + 1, 0, copy);
      return { ...prev, slides: next };
    });
    setActiveIndex(idx + 1);
    setPreviewPartOffset(0);
  };

  const handleMove = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= deck.slides.length) return;
    setDeck((prev) => {
      const next = [...prev.slides];
      const [item] = next.splice(idx, 1);
      if (item) next.splice(target, 0, item);
      return { ...prev, slides: next };
    });
    setActiveIndex(target);
  };

  const handleDelete = (id: string) => {
    if (deck.slides.length <= 1) return;
    setDeck((prev) => ({ ...prev, slides: prev.slides.filter((s) => s.id !== id) }));
    setActiveIndex((prev) => Math.max(0, prev - 1));
    setConfirmDeleteId(null);
    setPreviewPartOffset(0);
  };

  const base = import.meta.env.BASE_URL;

  return (
    <div className="flex min-h-dvh flex-col bg-canvas-surround text-ink">
      {/* Calm top bar */}
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <a
              href={base}
              title="Back to SKETORA home"
              className="inline-flex shrink-0 items-center gap-2 text-lg font-bold text-ink no-underline"
            >
              <img src={`${base}logo.png`} alt="SKETORA" className="h-9 w-9 rounded-md" />
              <span className="hidden sm:inline">SKETORA</span>
            </a>
            <span className="text-border-strong">/</span>
            <input
              type="text"
              aria-label="Presentation title"
              value={deck.title}
              onChange={(e) => setDeck((prev) => ({ ...prev, title: e.target.value }))}
              className="min-h-10 min-w-36 max-w-64 rounded-md border border-transparent bg-transparent px-2 text-base font-bold text-ink hover:border-border focus:border-accent focus:bg-surface focus:outline-none"
            />
          </div>

          <Button
            variant="primary"
            data-testid="open-in-smartboard-btn"
            onClick={() => setOpenBoardModal(true)}
            className="min-h-11 px-4 text-sm sm:text-base"
          >
            <MonitorPlay className="h-4 w-4" aria-hidden="true" />
            <span>Open in Smartboard</span>
          </Button>
        </div>
      </header>

      {/* Main layout: Preview + Editor side-by-side on desktop, stacked on phone/tablet */}
      <main className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-5 px-4 py-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        {/* Left: Large live preview + slide strip (sticky on desktop so preview stays visible while editing) */}
        <section className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-4 lg:self-start" aria-label="Live slide preview">
          <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-md">
            {activePreview ? (
              <SlidePreviewSvg slide={activePreview} className="block h-auto w-full" />
            ) : null}
          </div>

          {activeParts.length > 1 ? (
            <div
              data-testid="continuation-pager"
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent/40 bg-accent-soft px-3 py-2 text-sm"
            >
              <span className="font-bold text-accent">
                Auto-split into {activeParts.length} slides so nothing gets cut off
              </span>
              <div className="flex items-center gap-1.5">
                {activeParts.map((part, pIdx) => (
                  <button
                    key={pIdx}
                    type="button"
                    onClick={() => setPreviewPartOffset(pIdx)}
                    className={cn(
                      'min-h-8 cursor-pointer rounded-md px-2.5 text-xs font-bold',
                      Math.min(previewPartOffset, activeParts.length - 1) === pIdx
                        ? 'bg-accent text-on-accent'
                        : 'bg-surface text-ink hover:bg-surface-hover',
                    )}
                  >
                    {part.continuationIndex === 0 ? 'Part 1' : `Part ${part.continuationIndex + 1}`}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {/* Slide strip */}
          <div className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-ink">
                Your slides ({resolvedAll.length} total after auto-layout)
              </span>
              <Button
                variant="secondary"
                data-testid="maker-add-slide-btn"
                onClick={handleAddSlide}
                className="shrink-0 whitespace-nowrap"
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Add slide</span>
              </Button>
            </div>

            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              {deck.slides.map((s, idx) => {
                const isSelected = idx === safeIndex;
                const partCount = resolvedAll.filter((r) => r.sourceSlideId === s.id).length;
                const confirming = confirmDeleteId === s.id;
                return (
                  <li
                    key={s.id}
                    className={cn(
                      'flex flex-wrap items-center justify-between gap-2 rounded-lg border px-2.5 py-2',
                      isSelected ? 'border-accent bg-accent-soft' : 'border-border bg-surface',
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveIndex(idx);
                        setPreviewPartOffset(0);
                      }}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                    >
                      <span
                        className="h-5 w-7 shrink-0 rounded-sm border border-border-strong"
                        style={{ backgroundColor: s.design.backgroundColor }}
                        aria-hidden="true"
                      />
                      <span className="truncate text-sm font-bold text-ink">
                        {idx + 1}. {s.headline.text.trim() || 'Untitled slide'}
                      </span>
                      {partCount > 1 ? (
                        <span className="shrink-0 rounded-full bg-surface px-2 py-0.5 text-[11px] font-bold text-accent">
                          {partCount} slides
                        </span>
                      ) : null}
                    </button>

                    <div className="flex items-center gap-1">
                      {confirming ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDelete(s.id)}
                            className="min-h-8 cursor-pointer rounded-md bg-danger px-2.5 text-xs font-bold text-white"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-8 cursor-pointer rounded-md border border-border px-2 text-xs font-bold text-ink"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            aria-label={`Move slide ${idx + 1} up`}
                            disabled={idx === 0}
                            onClick={() => handleMove(idx, -1)}
                            className="inline-flex min-h-8 min-w-8 cursor-pointer items-center justify-center rounded text-ink-muted hover:bg-surface-hover disabled:opacity-30"
                          >
                            <ArrowUp className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Move slide ${idx + 1} down`}
                            disabled={idx === deck.slides.length - 1}
                            onClick={() => handleMove(idx, 1)}
                            className="inline-flex min-h-8 min-w-8 cursor-pointer items-center justify-center rounded text-ink-muted hover:bg-surface-hover disabled:opacity-30"
                          >
                            <ArrowDown className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Duplicate slide ${idx + 1}`}
                            onClick={() => handleDuplicate(idx)}
                            className="inline-flex min-h-8 min-w-8 cursor-pointer items-center justify-center rounded text-ink-muted hover:bg-surface-hover"
                          >
                            <Copy className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete slide ${idx + 1}`}
                            disabled={deck.slides.length <= 1}
                            onClick={() => setConfirmDeleteId(s.id)}
                            className="inline-flex min-h-8 min-w-8 cursor-pointer items-center justify-center rounded text-ink-muted hover:bg-danger-soft hover:text-danger disabled:opacity-30"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* Right: One clear step at a time with Back / Next */}
        <section className="flex min-w-0 flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-sm">
          <div role="tablist" aria-label="Slide creation steps" className="grid grid-cols-3 gap-1.5 rounded-lg bg-surface-muted p-1">
            {STEPS.map((item) => {
              const active = step === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStep(item.id)}
                  className={cn(
                    'min-h-11 cursor-pointer rounded-md text-sm font-bold',
                    active ? 'bg-surface text-accent shadow-sm' : 'text-ink-muted hover:text-ink',
                  )}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="flex-1">
            {activeSlide ? (
              step === 1 ? (
                <StepDesign
                  slide={activeSlide}
                  onUpdate={updateActiveSlide}
                  onApplyToAll={applyDesignToAll}
                />
              ) : step === 2 ? (
                <StepHeadline
                  slide={activeSlide}
                  onUpdate={updateActiveSlide}
                  onApplyTextStyleToAll={applyTextStyleToAll}
                />
              ) : (
                <StepContent
                  slide={activeSlide}
                  onUpdate={updateActiveSlide}
                  onApplyTextStyleToAll={applyTextStyleToAll}
                />
              )
            ) : null}
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
            <Button
              variant="secondary"
              disabled={step === 1}
              onClick={() => setStep((s) => (s > 1 ? ((s - 1) as MakerStep) : s))}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back</span>
            </Button>

            {step < 3 ? (
              <Button
                variant="primary"
                data-testid="wizard-next-btn"
                onClick={() => setStep((s) => (s < 3 ? ((s + 1) as MakerStep) : s))}
              >
                <span>Next</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            ) : (
              <Button
                variant="primary"
                onClick={() => setOpenBoardModal(true)}
              >
                <MonitorPlay className="h-4 w-4" aria-hidden="true" />
                <span>Open in Smartboard</span>
              </Button>
            )}
          </div>
        </section>
      </main>

      <OpenInBoardDialog
        open={openBoardModal}
        onOpenChange={setOpenBoardModal}
        deckTitle={deck.title}
        resolvedSlides={resolvedAll}
      />
    </div>
  );
}
