import {
  Crop,
  ImagePlus,
  Layers,
  LineChart,
  Shapes,
  Sigma,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { lazy, Suspense, useRef, useState, type ChangeEvent } from 'react';
import type { ShapeKind } from '../core/model';
import { saveImageAsset } from '../core/persistence/assets';
import { processImageFile } from '../features/images/imageProcessor';
import { getReadableDefaultInk } from '../shared/tokens/contrast';
import { Button, Dialog } from '../shared/ui';
import { cn } from '../shared/utils/cn';
import { createId } from '../shared/utils/id';
import type { LogoCorner, MakerSlide, SlideExtraItem, SlideExtras, SlideLogoConfig } from './types';

const LazyGraphPanel = lazy(() =>
  import('../features/math/GraphPanel').then((m) => ({ default: m.GraphPanel })),
);
const LazyEquationPanel = lazy(() =>
  import('../features/math/EquationPanel').then((m) => ({ default: m.EquationPanel })),
);

export interface StepExtrasProps {
  slide: MakerSlide;
  onUpdate: (patch: Partial<MakerSlide>) => void;
  onApplyLogoToAll: (logo: SlideLogoConfig | null) => void;
  onApplyFooterToAll: (showPageNumbers: boolean, footerText: string) => void;
  onOpenCropExtra: (itemId: string) => void;
  onOpenRemoveBgExtra?: (itemId: string) => void;
}

const CORNERS: readonly { id: LogoCorner; label: string }[] = [
  { id: 'top-left', label: 'Top left' },
  { id: 'top-right', label: 'Top right' },
  { id: 'bottom-left', label: 'Bottom left' },
  { id: 'bottom-right', label: 'Bottom right' },
];

const QUICK_SHAPES: readonly { kind: ShapeKind; label: string }[] = [
  { kind: 'circle', label: 'Circle' },
  { kind: 'square', label: 'Square' },
  { kind: 'triangle', label: 'Triangle' },
  { kind: 'arrow', label: 'Arrow' },
  { kind: 'star', label: 'Star' },
  { kind: 'hexagon', label: 'Hexagon' },
  { kind: 'cube', label: 'Cube' },
  { kind: 'cylinder', label: 'Cylinder' },
];

function getExtras(slide: MakerSlide): SlideExtras {
  return (
    slide.extras ?? {
      logo: null,
      showPageNumbers: false,
      footerText: '',
      items: [],
    }
  );
}

export function StepExtras({
  slide,
  onUpdate,
  onApplyLogoToAll,
  onApplyFooterToAll,
  onOpenCropExtra,
  onOpenRemoveBgExtra,
}: StepExtrasProps) {
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const extraImgRef = useRef<HTMLInputElement | null>(null);
  const [graphOpen, setGraphOpen] = useState(false);
  const [equationOpen, setEquationOpen] = useState(false);
  const [shapesOpen, setShapesOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const extras = getExtras(slide);
  const setExtras = (next: SlideExtras) => onUpdate({ extras: next });

  const handleLogoPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const processed = await processImageFile(file);
      if (!processed.ok) {
        setError(processed.error);
        return;
      }
      const assetId = await saveImageAsset(processed.data.blob, processed.data.mimeType);
      setExtras({
        ...extras,
        logo: {
          assetId,
          width: processed.data.width,
          height: processed.data.height,
          corner: extras.logo?.corner ?? 'top-right',
        },
      });
    } catch {
      setError('Could not add that logo image.');
    } finally {
      setBusy(false);
    }
  };

  const handleExtraImgPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const processed = await processImageFile(file);
      if (!processed.ok) {
        setError(processed.error);
        return;
      }
      const assetId = await saveImageAsset(processed.data.blob, processed.data.mimeType);
      const item: SlideExtraItem = {
        id: createId(),
        kind: 'image',
        assetId,
        width: processed.data.width,
        height: processed.data.height,
        alt: processed.data.alt,
      };
      setExtras({ ...extras, items: [...extras.items, item] });
    } catch {
      setError('Could not add that image.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddGraph = async (blob: Blob, width: number, height: number, alt: string) => {
    const assetId = await saveImageAsset(blob, 'image/png');
    const item: SlideExtraItem = {
      id: createId(),
      kind: 'image',
      assetId,
      width,
      height,
      alt,
    };
    setExtras({ ...extras, items: [...extras.items, item] });
    setGraphOpen(false);
  };

  const handleAddEquation = (text: string) => {
    const item: SlideExtraItem = {
      id: createId(),
      kind: 'text',
      text,
      width: 500,
      height: 180,
      alt: 'Equation',
    };
    setExtras({ ...extras, items: [...extras.items, item] });
    setEquationOpen(false);
  };

  const handleAddShape = (kind: ShapeKind) => {
    const item: SlideExtraItem = {
      id: createId(),
      kind: 'shape',
      shape: kind,
      color: getReadableDefaultInk(slide.design.backgroundColor),
      width: 260,
      height: 260,
      alt: kind,
    };
    setExtras({ ...extras, items: [...extras.items, item] });
    setShapesOpen(false);
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="m-0 text-xl font-bold text-ink">4. Extras</h2>
        <p className="m-0 mt-1 text-sm text-ink-muted">
          Add your school logo, graphs, equations, shapes, cropped images, page numbers, or footer text. Content adjusts automatically so nothing overlaps.
        </p>
      </div>

      {error ? (
        <p role="alert" className="m-0 rounded-md bg-danger-soft px-3 py-2 text-sm font-bold text-danger">
          {error}
        </p>
      ) : null}

      {/* Logo section */}
      <section className="flex flex-col gap-2.5 rounded-lg border border-border bg-surface-muted/40 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="m-0 text-sm font-bold text-ink">Logo</h3>
          <div className="flex flex-wrap gap-1.5">
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => logoInputRef.current?.click()}
            >
              <ImagePlus className="h-4 w-4" aria-hidden="true" />
              <span>{extras.logo ? 'Change logo' : 'Add logo'}</span>
            </Button>
            {extras.logo ? (
              <>
                <Button variant="ghost" onClick={() => onApplyLogoToAll(extras.logo)}>
                  <Layers className="h-4 w-4" aria-hidden="true" />
                  <span>Apply to all slides</span>
                </Button>
                <Button variant="ghost" onClick={() => setExtras({ ...extras, logo: null })}>
                  Remove
                </Button>
              </>
            ) : null}
          </div>
          <input
            ref={logoInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
            className="hidden"
            onChange={(e) => void handleLogoPick(e)}
          />
        </div>

        {extras.logo ? (
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {CORNERS.map((c) => {
              const active = extras.logo?.corner === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    extras.logo &&
                    setExtras({ ...extras, logo: { ...extras.logo, corner: c.id } })
                  }
                  className={cn(
                    'min-h-10 cursor-pointer rounded-md border px-2 text-xs font-bold',
                    active
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-border bg-surface text-ink hover:bg-surface-hover',
                  )}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
        ) : null}
      </section>

      {/* Add visual items */}
      <section className="flex flex-col gap-2.5 rounded-lg border border-border bg-surface-muted/40 p-3">
        <h3 className="m-0 text-sm font-bold text-ink">Add to this slide</h3>
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => extraImgRef.current?.click()}
          >
            <ImagePlus className="h-4 w-4" aria-hidden="true" />
            <span>Image</span>
          </Button>
          <Button
            variant="secondary"
            data-testid="extras-graph-btn"
            onClick={() => setGraphOpen(true)}
          >
            <LineChart className="h-4 w-4" aria-hidden="true" />
            <span>Graph / Points</span>
          </Button>
          <Button
            variant="secondary"
            data-testid="extras-equation-btn"
            onClick={() => setEquationOpen(true)}
            className="px-2 text-xs sm:text-sm"
          >
            <Sigma className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Equation</span>
          </Button>
          <Button
            variant="secondary"
            data-testid="extras-shape-btn"
            onClick={() => setShapesOpen(true)}
          >
            <Shapes className="h-4 w-4" aria-hidden="true" />
            <span>Shape</span>
          </Button>
        </div>
        <input
          ref={extraImgRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
          className="hidden"
          onChange={(e) => void handleExtraImgPick(e)}
        />

        {extras.items.length > 0 ? (
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {extras.items.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-md border border-border bg-surface px-2.5 py-2 text-xs"
              >
                <span className="min-w-0 flex-1 truncate font-bold text-ink">
                  {item.alt || (item.kind === 'text' ? item.text?.slice(0, 32) : item.kind)}
                </span>
                <div className="flex items-center gap-1">
                  {item.kind === 'image' && item.assetId ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onOpenCropExtra(item.id)}
                        className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded border border-border px-2 font-bold text-ink hover:bg-surface-hover"
                      >
                        <Crop className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Crop</span>
                      </button>
                      {onOpenRemoveBgExtra ? (
                        <button
                          type="button"
                          onClick={() => onOpenRemoveBgExtra(item.id)}
                          className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded border border-border px-2 font-bold text-ink hover:bg-surface-hover"
                        >
                          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>BG</span>
                        </button>
                      ) : null}
                    </>
                  ) : null}
                  <button
                    type="button"
                    aria-label="Remove item"
                    onClick={() =>
                      setExtras({
                        ...extras,
                        items: extras.items.filter((x) => x.id !== item.id),
                      })
                    }
                    className="inline-flex min-h-8 min-w-8 cursor-pointer items-center justify-center rounded text-ink-muted hover:bg-danger-soft hover:text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      {/* Page numbers & footer */}
      <section className="flex flex-col gap-2.5 rounded-lg border border-border bg-surface-muted/40 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-bold text-ink">
            <input
              type="checkbox"
              data-testid="extras-page-numbers-toggle"
              checked={extras.showPageNumbers}
              onChange={(e) => setExtras({ ...extras, showPageNumbers: e.target.checked })}
            />
            <span>Show page numbers</span>
          </label>
          <button
            type="button"
            onClick={() => onApplyFooterToAll(extras.showPageNumbers, extras.footerText)}
            className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs font-bold text-ink hover:border-accent hover:text-accent"
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Apply to all slides</span>
          </button>
        </div>

        <label className="flex flex-col gap-1 text-xs font-bold text-ink-muted">
          <span>Footer text (optional)</span>
          <input
            type="text"
            data-testid="extras-footer-input"
            value={extras.footerText}
            onChange={(e) => setExtras({ ...extras, footerText: e.target.value })}
            placeholder="e.g. St. Mary’s School · Class 9 Science"
            className="min-h-10 rounded-md border border-border bg-surface px-3 text-sm font-normal text-ink"
          />
        </label>
      </section>

      {/* Lazy Graph dialog */}
      <Dialog
        open={graphOpen}
        onOpenChange={setGraphOpen}
        title="Add graph or point plot"
        description="Plot functions or points and add directly to this slide."
        className="max-h-[92dvh] max-w-2xl overflow-y-auto"
      >
        {graphOpen ? (
          <Suspense fallback={<p className="text-sm text-ink-muted">Loading graph tool…</p>}>
            <LazyGraphPanel onInsertGraph={handleAddGraph} />
          </Suspense>
        ) : null}
      </Dialog>

      {/* Lazy Equation dialog */}
      <Dialog
        open={equationOpen}
        onOpenChange={setEquationOpen}
        title="Add equation or solved formula"
        description="Pick a formula, fill in the numbers, and add it to this slide."
        className="max-h-[92dvh] max-w-2xl overflow-y-auto"
      >
        {equationOpen ? (
          <Suspense fallback={<p className="text-sm text-ink-muted">Loading formula solver…</p>}>
            <LazyEquationPanel onInsertEquation={handleAddEquation} />
          </Suspense>
        ) : null}
      </Dialog>

      {/* Quick shapes dialog */}
      <Dialog
        open={shapesOpen}
        onOpenChange={setShapesOpen}
        title="Add a shape"
        description="Pick a clear outline shape to place beside your content."
        className="max-w-md"
      >
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {QUICK_SHAPES.map((sh) => (
            <button
              key={sh.kind}
              type="button"
              onClick={() => handleAddShape(sh.kind)}
              className="min-h-12 cursor-pointer rounded-lg border border-border bg-surface text-sm font-bold text-ink hover:border-accent hover:bg-accent-soft hover:text-accent"
            >
              {sh.label}
            </button>
          ))}
        </div>
      </Dialog>
    </div>
  );
}
