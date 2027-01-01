import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Copy,
  Download,
  FolderOpen,
  LayoutTemplate,
  MonitorPlay,
  Plus,
  Redo2,
  Search,
  Trash2,
  Undo2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RemoveBgModal } from '../features/bg-remove/RemoveBgModal';
import { ImageCropModal } from '../features/images/ImageCropModal';
import { processImageFile } from '../features/images/imageProcessor';
import { SearchPanel, type InsertedImageMeta } from '../features/search/SearchPanel';
import { saveImageAsset } from '../core/persistence/assets';
import { Button, Dialog } from '../shared/ui';
import { cn } from '../shared/utils/cn';
import { createId } from '../shared/utils/id';
import { resolveDeckSlides } from './layoutEngine';
import { LESSON_TEMPLATES } from './lessonTemplates';
import { MyPresentationsDialog } from './MyPresentationsDialog';
import { OpenInBoardDialog } from './OpenInBoardDialog';
import {
  loadPresentationDeck,
  savePresentationDeck,
} from './presentationsDb';
import {
  exportMakerDeckToPdf,
  exportMakerDeckToPptx,
  exportMakerSlideToPng,
} from './slideExports';
import { SlidePreviewSvg } from './SlidePreviewSvg';
import { StepContent } from './StepContent';
import { StepDesign } from './StepDesign';
import { StepExtras } from './StepExtras';
import { StepHeadline } from './StepHeadline';
import { createDefaultMakerSlide, createDefaultSlideDeck } from './themes';
import type {
  MakerSlide,
  MakerStep,
  MakerTextStyle,
  SlideDeck,
  SlideLogoConfig,
} from './types';

const STEPS: readonly { id: MakerStep; label: string }[] = [
  { id: 1, label: '1. Design' },
  { id: 2, label: '2. Headline' },
  { id: 3, label: '3. Content' },
  { id: 4, label: '4. Extras' },
];

const MAX_UNDO = 40;

type CropTarget =
  | { kind: 'content-image'; slideId: string; assetId: string; width: number; height: number }
  | {
      kind: 'extra-image';
      slideId: string;
      itemId: string;
      assetId: string;
      width: number;
      height: number;
    };

export function SlideMakerApp() {
  const [deck, setDeck] = useState<SlideDeck>(() => createDefaultSlideDeck());
  const [past, setPast] = useState<SlideDeck[]>([]);
  const [future, setFuture] = useState<SlideDeck[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [step, setStep] = useState<MakerStep>(1);
  const [previewPartOffset, setPreviewPartOffset] = useState(0);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [openBoardModal, setOpenBoardModal] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [myDecksOpen, setMyDecksOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [cropTarget, setCropTarget] = useState<CropTarget | null>(null);
  const [bgRemoveTarget, setBgRemoveTarget] = useState<
    | { kind: 'content-image'; slideId: string; assetId: string; originalAssetId?: string }
    | { kind: 'extra-image'; slideId: string; itemId: string; assetId: string; originalAssetId?: string }
    | null
  >(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const dirtyRef = useRef(false);

  const commitDeck = useCallback((updater: (prev: SlideDeck) => SlideDeck) => {
    dirtyRef.current = true;
    setSaveState('saving');
    setDeck((prev) => {
      const next = updater(prev);
      setPast((h) => [...h.slice(-(MAX_UNDO - 1)), prev]);
      setFuture([]);
      return next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const previous = prevPast[prevPast.length - 1];
      if (!previous) return prevPast;
      dirtyRef.current = true;
      setDeck((cur) => {
        setFuture((f) => [cur, ...f.slice(0, MAX_UNDO - 1)]);
        return previous;
      });
      return prevPast.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const next = prevFuture[0];
      if (!next) return prevFuture;
      dirtyRef.current = true;
      setDeck((cur) => {
        setPast((p) => [...p.slice(-(MAX_UNDO - 1)), cur]);
        return next;
      });
      return prevFuture.slice(1);
    });
  }, []);

  // Keyboard shortcuts: Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z (skip while typing in inputs).
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z') return;
      e.preventDefault();
      if (e.shiftKey) handleRedo();
      else handleUndo();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleRedo, handleUndo]);

  // Debounced autosave to `sketora-presentations` IndexedDB.
  useEffect(() => {
    if (!dirtyRef.current) return;
    const timer = window.setTimeout(() => {
      void savePresentationDeck(deck)
        .then(() => {
          dirtyRef.current = false;
          setSaveState('saved');
        })
        .catch(() => setSaveState('idle'));
    }, 600);
    return () => window.clearTimeout(timer);
  }, [deck]);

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
    commitDeck((prev) => ({
      ...prev,
      slides: prev.slides.map((s) => (s.id === activeSlide.id ? { ...s, ...patch } : s)),
    }));
  };

  const applyDesignToAll = () => {
    if (!activeSlide) return;
    commitDeck((prev) => ({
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
    commitDeck((prev) => ({
      ...prev,
      slides: prev.slides.map((s) => {
        const cur = s.textStyles ?? {
          heading: { autoSize: true },
          subHeading: { autoSize: true },
          content: { autoSize: true },
        };
        return { ...s, textStyles: { ...cur, [region]: { ...style } } };
      }),
    }));
  };

  const applyLogoToAll = (logo: SlideLogoConfig | null) => {
    commitDeck((prev) => ({
      ...prev,
      slides: prev.slides.map((s) => ({
        ...s,
        extras: {
          logo: logo ? { ...logo } : null,
          showPageNumbers: s.extras?.showPageNumbers ?? false,
          footerText: s.extras?.footerText ?? '',
          items: s.extras?.items ?? [],
        },
      })),
    }));
  };

  const applyFooterToAll = (showPageNumbers: boolean, footerText: string) => {
    commitDeck((prev) => ({
      ...prev,
      slides: prev.slides.map((s) => ({
        ...s,
        extras: {
          logo: s.extras?.logo ?? null,
          showPageNumbers,
          footerText,
          items: s.extras?.items ?? [],
        },
      })),
    }));
  };

  const handleAddSlide = () => {
    const templateDesign = activeSlide?.design;
    const barColor = activeSlide?.headline.barColor ?? '#2563EB';
    const next = createDefaultMakerSlide({
      design: templateDesign ? { ...templateDesign } : undefined,
      headline: { showBar: true, barColor, text: `Slide ${deck.slides.length + 1}` },
    });
    commitDeck((prev) => ({ ...prev, slides: [...prev.slides, next] }));
    setActiveIndex(deck.slides.length);
    setPreviewPartOffset(0);
    setStep(2);
  };

  const handleAddTemplate = (templateId: string) => {
    const tpl = LESSON_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl || !activeSlide) return;
    const built = tpl.build(activeSlide.design, activeSlide.headline.barColor);
    commitDeck((prev) => ({ ...prev, slides: [...prev.slides, built] }));
    setActiveIndex(deck.slides.length);
    setPreviewPartOffset(0);
    setTemplatesOpen(false);
    setStep(3);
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
      extras: src.extras
        ? {
            ...src.extras,
            logo: src.extras.logo ? { ...src.extras.logo } : null,
            items: src.extras.items.map((it) => ({ ...it, id: createId() })),
          }
        : undefined,
    };
    commitDeck((prev) => {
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
    commitDeck((prev) => {
      const next = [...prev.slides];
      const [item] = next.splice(idx, 1);
      if (item) next.splice(target, 0, item);
      return { ...prev, slides: next };
    });
    setActiveIndex(target);
  };

  const handleDelete = (id: string) => {
    if (deck.slides.length <= 1) return;
    commitDeck((prev) => ({ ...prev, slides: prev.slides.filter((s) => s.id !== id) }));
    setActiveIndex((prev) => Math.max(0, prev - 1));
    setConfirmDeleteId(null);
    setPreviewPartOffset(0);
  };

  const handleOpenSavedDeck = async (id: string) => {
    const loaded = await loadPresentationDeck(id);
    if (!loaded) return;
    dirtyRef.current = false;
    setDeck(loaded);
    setPast([]);
    setFuture([]);
    setActiveIndex(0);
    setPreviewPartOffset(0);
    setSaveState('saved');
  };

  const handleInsertMakerSearchImage = async (file: File, meta: InsertedImageMeta) => {
    if (!activeSlide) return;
    const processed = await processImageFile(file);
    if (!processed.ok) return;
    const assetId = await saveImageAsset(processed.data.blob, processed.data.mimeType);
    const creditLabel = meta.credit ? ` (${meta.credit})` : '';
    if (activeSlide.layout === 'image-text' || step === 3) {
      const extras = activeSlide.extras ?? {
        logo: null,
        showPageNumbers: false,
        footerText: '',
        items: [],
      };
      updateActiveSlide({
        layout: 'image-text',
        image: {
          assetId,
          width: processed.data.width,
          height: processed.data.height,
          alt: `${meta.alt}${creditLabel}`.slice(0, 200),
        },
        ...(meta.credit && !extras.footerText.trim()
          ? { extras: { ...extras, footerText: `Credit: ${meta.credit}` } }
          : {}),
      });
    } else {
      const extras = activeSlide.extras ?? {
        logo: null,
        showPageNumbers: false,
        footerText: '',
        items: [],
      };
      updateActiveSlide({
        extras: {
          ...extras,
          items: [
            ...extras.items,
            {
              id: createId(),
              kind: 'image',
              assetId,
              width: processed.data.width,
              height: processed.data.height,
              alt: `${meta.alt}${creditLabel}`.slice(0, 200),
            },
          ],
          footerText: extras.footerText.trim() || meta.credit,
        },
      });
    }
  };

  const handleInsertMakerArticleText = (text: string, credit: string) => {
    if (!activeSlide) return;
    const full = credit ? `${text}\n\n— ${credit}` : text;
    if (activeSlide.layout === 'points') {
      const lines = text
        .split(/(?<=[.!?।])\s+|\n+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 6);
      updateActiveSlide({
        points: [...activeSlide.points.filter((p) => p.trim()), ...lines],
        extras: {
          logo: activeSlide.extras?.logo ?? null,
          showPageNumbers: activeSlide.extras?.showPageNumbers ?? false,
          footerText: activeSlide.extras?.footerText.trim() || credit,
          items: activeSlide.extras?.items ?? [],
        },
      });
    } else {
      updateActiveSlide({
        layout: 'paragraph',
        paragraph: activeSlide.paragraph.trim()
          ? `${activeSlide.paragraph.trim()}\n\n${full}`
          : full,
      });
      setStep(3);
    }
  };

  const runExport = async (kind: 'png' | 'pdf' | 'pptx') => {
    setExportBusy(kind);
    setExportError(null);
    try {
      if (kind === 'png' && activePreview) {
        await exportMakerSlideToPng(activePreview, deck.title);
      } else if (kind === 'pdf') {
        await exportMakerDeckToPdf(resolvedAll, deck.title);
      } else if (kind === 'pptx') {
        await exportMakerDeckToPptx(resolvedAll, deck.title);
      }
      setExportOpen(false);
    } catch {
      setExportError('Could not finish exporting. Please try again.');
    } finally {
      setExportBusy(null);
    }
  };

  const base = import.meta.env.BASE_URL;

  return (
    <div className="flex min-h-dvh flex-col bg-canvas-surround text-ink">
      {/* Calm top bar */}
      <header className="border-b border-border bg-surface pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 [@media(max-height:500px)]:py-1">
          <div className="flex min-w-0 items-center gap-2">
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
              onChange={(e) => commitDeck((prev) => ({ ...prev, title: e.target.value }))}
              className="min-h-10 min-w-32 max-w-52 rounded-md border border-transparent bg-transparent px-2 text-base font-bold text-ink hover:border-border focus:border-accent focus:bg-surface focus:outline-none"
            />
            {saveState !== 'idle' ? (
              <span className="hidden text-xs font-bold text-ink-muted md:inline">
                {saveState === 'saving' ? 'Saving…' : 'Saved'}
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              aria-label="Undo"
              disabled={past.length === 0}
              onClick={handleUndo}
              className="inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center rounded-md border border-border bg-surface text-ink hover:bg-surface-hover disabled:opacity-35"
            >
              <Undo2 className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Redo"
              disabled={future.length === 0}
              onClick={handleRedo}
              className="inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center rounded-md border border-border bg-surface text-ink hover:bg-surface-hover disabled:opacity-35"
            >
              <Redo2 className="h-4 w-4" aria-hidden="true" />
            </button>
            <Button
              variant="secondary"
              data-testid="maker-search-btn"
              onClick={() => setSearchOpen(true)}
              className="min-h-10 px-3 text-sm"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Search</span>
            </Button>
            <Button
              variant="secondary"
              data-testid="my-presentations-btn"
              onClick={() => setMyDecksOpen(true)}
              className="min-h-10 px-3 text-sm"
            >
              <FolderOpen className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">My presentations</span>
            </Button>
            <Button
              variant="secondary"
              data-testid="slides-export-btn"
              onClick={() => setExportOpen(true)}
              className="min-h-10 px-3 text-sm"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Download</span>
            </Button>
            <Button
              variant="primary"
              data-testid="open-in-smartboard-btn"
              onClick={() => setOpenBoardModal(true)}
              className="min-h-10 px-3.5 text-sm"
            >
              <MonitorPlay className="h-4 w-4" aria-hidden="true" />
              <span>Open in Smartboard</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Main layout */}
      <main className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-5 px-4 py-5 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] [@media(max-height:500px)]:gap-3 [@media(max-height:500px)]:py-2">
        {/* Left: Sticky live preview + slide strip */}
        <section
          className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-4 lg:self-start"
          aria-label="Live slide preview"
        >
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

          <div className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-bold text-ink">
                Your slides ({resolvedAll.length} total after auto-layout)
              </span>
              <div className="flex gap-1.5">
                <Button
                  variant="ghost"
                  data-testid="maker-templates-btn"
                  onClick={() => setTemplatesOpen(true)}
                  className="shrink-0 whitespace-nowrap border border-border px-2.5 text-xs"
                >
                  <LayoutTemplate className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Templates</span>
                </Button>
                <Button
                  variant="secondary"
                  data-testid="maker-add-slide-btn"
                  onClick={handleAddSlide}
                  className="shrink-0 whitespace-nowrap px-3 text-xs"
                >
                  <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Add slide</span>
                </Button>
              </div>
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

        {/* Right: 4-step wizard */}
        <section className="flex min-w-0 flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-sm">
          <div
            role="tablist"
            aria-label="Slide creation steps"
            className="grid grid-cols-2 gap-1.5 rounded-lg bg-surface-muted p-1 sm:grid-cols-4"
          >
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
                    'min-h-11 cursor-pointer rounded-md px-1 text-xs font-bold sm:text-sm',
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
              ) : step === 3 ? (
                <StepContent
                  slide={activeSlide}
                  onUpdate={updateActiveSlide}
                  onApplyTextStyleToAll={applyTextStyleToAll}
                  onOpenSearch={() => setSearchOpen(true)}
                  onOpenCropImage={
                    activeSlide.image
                      ? () =>
                          activeSlide.image &&
                          setCropTarget({
                            kind: 'content-image',
                            slideId: activeSlide.id,
                            assetId: activeSlide.image.assetId,
                            width: activeSlide.image.width,
                            height: activeSlide.image.height,
                          })
                      : undefined
                  }
                  onOpenRemoveBg={
                    activeSlide.image
                      ? () =>
                          activeSlide.image &&
                          setBgRemoveTarget({
                            kind: 'content-image',
                            slideId: activeSlide.id,
                            assetId: activeSlide.image.assetId,
                            originalAssetId: activeSlide.image.originalAssetId,
                          })
                      : undefined
                  }
                />
              ) : (
                <StepExtras
                  slide={activeSlide}
                  onUpdate={updateActiveSlide}
                  onApplyLogoToAll={applyLogoToAll}
                  onApplyFooterToAll={applyFooterToAll}
                  onOpenCropExtra={(itemId) => {
                    const item = activeSlide.extras?.items.find((x) => x.id === itemId);
                    if (item?.assetId) {
                      setCropTarget({
                        kind: 'extra-image',
                        slideId: activeSlide.id,
                        itemId,
                        assetId: item.assetId,
                        width: item.width,
                        height: item.height,
                      });
                    }
                  }}
                  onOpenRemoveBgExtra={(itemId) => {
                    const item = activeSlide.extras?.items.find((x) => x.id === itemId);
                    if (item?.assetId) {
                      setBgRemoveTarget({
                        kind: 'extra-image',
                        slideId: activeSlide.id,
                        itemId,
                        assetId: item.assetId,
                        originalAssetId: item.originalAssetId,
                      });
                    }
                  }}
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

            {step < 4 ? (
              <Button
                variant="primary"
                data-testid="wizard-next-btn"
                onClick={() => setStep((s) => (s < 4 ? ((s + 1) as MakerStep) : s))}
              >
                <span>Next</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            ) : (
              <Button variant="primary" onClick={() => setOpenBoardModal(true)}>
                <MonitorPlay className="h-4 w-4" aria-hidden="true" />
                <span>Open in Smartboard</span>
              </Button>
            )}
          </div>
        </section>
      </main>

      {/* Modals */}
      <OpenInBoardDialog
        open={openBoardModal}
        onOpenChange={setOpenBoardModal}
        deckTitle={deck.title}
        resolvedSlides={resolvedAll}
      />

      <SearchPanel
        open={searchOpen}
        onOpenChange={setSearchOpen}
        onInsertImage={handleInsertMakerSearchImage}
        onInsertArticleText={handleInsertMakerArticleText}
      />

      <MyPresentationsDialog
        open={myDecksOpen}
        currentDeckId={deck.id}
        onOpenChange={setMyDecksOpen}
        onOpenDeck={(id) => void handleOpenSavedDeck(id)}
        onNewDeck={() => {
          dirtyRef.current = false;
          setDeck(createDefaultSlideDeck());
          setPast([]);
          setFuture([]);
          setActiveIndex(0);
          setPreviewPartOffset(0);
          setSaveState('idle');
        }}
      />

      <Dialog
        open={templatesOpen}
        onOpenChange={setTemplatesOpen}
        title="Add a lesson template"
        description="Start a new slide from a ready-made classroom structure."
        className="max-w-xl"
      >
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {LESSON_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              data-testid={`template-${tpl.id}`}
              onClick={() => handleAddTemplate(tpl.id)}
              className="flex min-h-20 cursor-pointer flex-col justify-center rounded-lg border border-border bg-surface p-3.5 text-left hover:border-accent hover:bg-accent-soft"
            >
              <span className="text-base font-bold text-ink">{tpl.name}</span>
              <span className="mt-0.5 text-xs text-ink-muted">{tpl.description}</span>
            </button>
          ))}
        </div>
      </Dialog>

      <Dialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        title="Download presentation"
        description="Export right in your browser — works offline, including Hindi text."
        className="max-w-md"
      >
        <div className="flex flex-col gap-2.5">
          <Button
            variant="primary"
            disabled={exportBusy !== null}
            data-testid="export-slides-pdf"
            onClick={() => void runExport('pdf')}
            className="min-h-12 w-full"
          >
            {exportBusy === 'pdf' ? 'Building PDF…' : 'Download all slides as PDF'}
          </Button>
          <Button
            variant="secondary"
            disabled={exportBusy !== null}
            data-testid="export-slides-pptx"
            onClick={() => void runExport('pptx')}
            className="min-h-12 w-full"
          >
            {exportBusy === 'pptx'
              ? 'Building PowerPoint…'
              : 'Download editable PowerPoint (.pptx)'}
          </Button>
          <Button
            variant="secondary"
            disabled={exportBusy !== null}
            data-testid="export-slides-png"
            onClick={() => void runExport('png')}
            className="min-h-12 w-full"
          >
            {exportBusy === 'png'
              ? 'Saving PNG…'
              : 'Download current slide as PNG'}
          </Button>
          {exportError ? (
            <p role="alert" className="m-0 rounded-md bg-danger-soft px-3 py-2 text-xs font-bold text-danger">
              {exportError}
            </p>
          ) : null}
        </div>
      </Dialog>

      {bgRemoveTarget ? (
        <RemoveBgModal
          open
          assetId={bgRemoveTarget.assetId}
          originalAssetId={bgRemoveTarget.originalAssetId}
          onClose={() => setBgRemoveTarget(null)}
          onApply={(res) => {
            if (bgRemoveTarget.kind === 'content-image') {
              commitDeck((prev) => ({
                ...prev,
                slides: prev.slides.map((s) =>
                  s.id === bgRemoveTarget.slideId && s.image
                    ? {
                        ...s,
                        image: {
                          ...s.image,
                          assetId: res.assetId,
                          originalAssetId: res.originalAssetId,
                        },
                      }
                    : s,
                ),
              }));
            } else {
              commitDeck((prev) => ({
                ...prev,
                slides: prev.slides.map((s) =>
                  s.id === bgRemoveTarget.slideId && s.extras
                    ? {
                        ...s,
                        extras: {
                          ...s.extras,
                          items: s.extras.items.map((it) =>
                            it.id === bgRemoveTarget.itemId
                              ? { ...it, assetId: res.assetId, originalAssetId: res.originalAssetId }
                              : it,
                          ),
                        },
                      }
                    : s,
                ),
              }));
            }
          }}
          onUseOriginal={(origId) => {
            if (bgRemoveTarget.kind === 'content-image') {
              commitDeck((prev) => ({
                ...prev,
                slides: prev.slides.map((s) =>
                  s.id === bgRemoveTarget.slideId && s.image
                    ? { ...s, image: { ...s.image, assetId: origId, originalAssetId: undefined } }
                    : s,
                ),
              }));
            } else {
              commitDeck((prev) => ({
                ...prev,
                slides: prev.slides.map((s) =>
                  s.id === bgRemoveTarget.slideId && s.extras
                    ? {
                        ...s,
                        extras: {
                          ...s.extras,
                          items: s.extras.items.map((it) =>
                            it.id === bgRemoveTarget.itemId
                              ? { ...it, assetId: origId, originalAssetId: undefined }
                              : it,
                          ),
                        },
                      }
                    : s,
                ),
              }));
            }
          }}
        />
      ) : null}

      {cropTarget ? (
        <ImageCropModal
          element={{
            id: cropTarget.kind === 'extra-image' ? cropTarget.itemId : cropTarget.slideId,
            type: 'image',
            assetId: cropTarget.assetId,
            x: 0,
            y: 0,
            width: cropTarget.width,
            height: cropTarget.height,
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            opacity: 1,
            crop:
              cropTarget.kind === 'content-image'
                ? deck.slides.find((s) => s.id === cropTarget.slideId)?.image?.crop
                : deck.slides
                    .find((s) => s.id === cropTarget.slideId)
                    ?.extras?.items.find((x) => x.id === cropTarget.itemId)?.crop,
          }}
          onApply={(crop) => {
            if (cropTarget.kind === 'content-image') {
              commitDeck((prev) => ({
                ...prev,
                slides: prev.slides.map((s) =>
                  s.id === cropTarget.slideId && s.image
                    ? { ...s, image: { ...s.image, crop } }
                    : s,
                ),
              }));
            } else {
              commitDeck((prev) => ({
                ...prev,
                slides: prev.slides.map((s) =>
                  s.id === cropTarget.slideId && s.extras
                    ? {
                        ...s,
                        extras: {
                          ...s.extras,
                          items: s.extras.items.map((it) =>
                            it.id === cropTarget.itemId ? { ...it, crop } : it,
                          ),
                        },
                      }
                    : s,
                ),
              }));
            }
            setCropTarget(null);
          }}
          onClose={() => setCropTarget(null)}
        />
      ) : null}
    </div>
  );
}
