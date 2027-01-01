import {
  AlignLeft,
  Columns2,
  Crop,
  Heading1,
  ImagePlus,
  List,
  ListOrdered,
  Plus,
  Search,
  Sparkles,
  Table2,
  Trash2,
} from 'lucide-react';
import { useRef, useState, type ChangeEvent } from 'react';
import { saveImageAsset } from '../core/persistence/assets';
import { processImageFile } from '../features/images/imageProcessor';
import { getReadableDefaultInk } from '../shared/tokens/contrast';
import { Button } from '../shared/ui';
import { cn } from '../shared/utils/cn';
import { getSlideTextStyles } from './layoutEngine';
import { TextStyleSection } from './TextStyleSection';
import type { ContentLayoutType, MakerSlide, MakerTextStyle } from './types';

export interface StepContentProps {
  slide: MakerSlide;
  onUpdate: (patch: Partial<MakerSlide>) => void;
  onApplyTextStyleToAll: (region: 'content', style: MakerTextStyle) => void;
  onOpenCropImage?: () => void;
  onOpenRemoveBg?: () => void;
  onOpenSearch?: () => void;
}

const LAYOUT_OPTIONS: readonly {
  id: ContentLayoutType;
  label: string;
  Icon: typeof AlignLeft;
}[] = [
  { id: 'title', label: 'Title slide', Icon: Heading1 },
  { id: 'paragraph', label: 'Paragraph', Icon: AlignLeft },
  { id: 'points', label: 'Points', Icon: List },
  { id: 'two-columns', label: 'Two columns', Icon: Columns2 },
  { id: 'image-text', label: 'Image with text', Icon: ImagePlus },
  { id: 'table', label: 'Table', Icon: Table2 },
];

export function StepContent({
  slide,
  onUpdate,
  onApplyTextStyleToAll,
  onOpenCropImage,
  onOpenRemoveBg,
  onOpenSearch,
}: StepContentProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const styles = getSlideTextStyles(slide);

  const handleImagePick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setUploading(true);
    setImageError(null);
    try {
      const processed = await processImageFile(file);
      if (!processed.ok) {
        setImageError(processed.error);
        return;
      }
      const assetId = await saveImageAsset(processed.data.blob, processed.data.mimeType);
      onUpdate({
        image: {
          assetId,
          width: processed.data.width,
          height: processed.data.height,
          alt: processed.data.alt,
        },
      });
    } catch {
      setImageError('Could not add that image. Please try another PNG, JPG, or WebP file.');
    } finally {
      setUploading(false);
    }
  };

  const updateCell = (rIdx: number, cIdx: number, value: string) => {
    const rows = slide.table.rows.map((row, ri) =>
      ri === rIdx ? row.map((cell, ci) => (ci === cIdx ? value : cell)) : row,
    );
    onUpdate({ table: { ...slide.table, rows } });
  };

  const addRow = () => {
    const colCount = Math.max(1, slide.table.rows[0]?.length ?? 2);
    onUpdate({
      table: {
        ...slide.table,
        rows: [...slide.table.rows, Array.from({ length: colCount }, () => '')],
      },
    });
  };

  const removeRow = (rIdx: number) => {
    if (slide.table.rows.length <= 1) return;
    onUpdate({
      table: {
        ...slide.table,
        rows: slide.table.rows.filter((_, idx) => idx !== rIdx),
      },
    });
  };

  const addColumn = () => {
    const rows = slide.table.rows.map((row) => [...row, '']);
    onUpdate({ table: { ...slide.table, rows } });
  };

  const removeColumn = () => {
    const colCount = slide.table.rows[0]?.length ?? 1;
    if (colCount <= 1) return;
    const rows = slide.table.rows.map((row) => row.slice(0, -1));
    onUpdate({ table: { ...slide.table, rows } });
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="m-0 text-xl font-bold text-ink">3. Content</h2>
        <p className="m-0 mt-1 text-sm text-ink-muted">
          Choose a layout and type or paste your content. If a slide gets full, SKETORA continues neatly on a new slide automatically.
        </p>
      </div>

      {/* Layout picker */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label="Slide layout">
        {LAYOUT_OPTIONS.map(({ id, label, Icon }) => {
          const active = slide.layout === id;
          return (
            <button
              key={id}
              type="button"
              data-testid={`layout-${id}`}
              aria-pressed={active}
              onClick={() => onUpdate({ layout: id })}
              className={cn(
                'flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-lg border-2 px-3 text-sm font-bold',
                active
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-border bg-surface text-ink hover:bg-surface-hover',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* TITLE SLIDE */}
      {slide.layout === 'title' ? (
        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-sm font-bold text-ink">
            <span>Title</span>
            <input
              type="text"
              value={slide.headline.text}
              onChange={(e) =>
                onUpdate({ headline: { ...slide.headline, text: e.target.value } })
              }
              className="min-h-12 rounded-lg border border-border bg-surface px-3 text-base font-normal text-ink"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-bold text-ink">
            <span>Subtitle</span>
            <input
              type="text"
              value={slide.titleSubtitle}
              onChange={(e) => onUpdate({ titleSubtitle: e.target.value })}
              placeholder="Class, subject, date, or teacher name"
              className="min-h-12 rounded-lg border border-border bg-surface px-3 text-base font-normal text-ink"
            />
          </label>
        </div>
      ) : null}

      {/* PARAGRAPH */}
      {slide.layout === 'paragraph' ? (
        <label className="flex flex-col gap-1.5 text-sm font-bold text-ink">
          <span>Paragraph text</span>
          <textarea
            rows={7}
            data-testid="content-paragraph-input"
            value={slide.paragraph}
            onChange={(e) => onUpdate({ paragraph: e.target.value })}
            placeholder="Type or paste your explanation here (English, हिन्दी, or any language)…"
            className="rounded-lg border border-border bg-surface p-3 text-base font-normal text-ink focus:border-accent focus:outline-none"
          />
        </label>
      ) : null}

      {/* POINTS */}
      {slide.layout === 'points' ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5">
              <button
                type="button"
                aria-pressed={slide.pointsStyle === 'bullets'}
                onClick={() => onUpdate({ pointsStyle: 'bullets' })}
                className={cn(
                  'inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-md border px-3 text-sm font-bold',
                  slide.pointsStyle === 'bullets'
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-border bg-surface text-ink',
                )}
              >
                <List className="h-4 w-4" aria-hidden="true" />
                <span>Bullets</span>
              </button>
              <button
                type="button"
                aria-pressed={slide.pointsStyle === 'numbers'}
                onClick={() => onUpdate({ pointsStyle: 'numbers' })}
                className={cn(
                  'inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-md border px-3 text-sm font-bold',
                  slide.pointsStyle === 'numbers'
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-border bg-surface text-ink',
                )}
              >
                <ListOrdered className="h-4 w-4" aria-hidden="true" />
                <span>Numbers</span>
              </button>
            </div>
            <Button
              variant="primary"
              data-testid="add-point-btn"
              onClick={() => onUpdate({ points: [...slide.points, ''] })}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add point</span>
            </Button>
          </div>

          <div className="flex flex-col gap-2">
            {slide.points.map((pt, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <span className="w-7 shrink-0 text-right text-sm font-bold text-ink-muted">
                  {slide.pointsStyle === 'numbers' ? `${idx + 1}.` : '•'}
                </span>
                <input
                  type="text"
                  aria-label={`Point ${idx + 1}`}
                  data-testid={`point-input-${idx}`}
                  value={pt}
                  onChange={(e) => {
                    const next = slide.points.map((item, i) =>
                      i === idx ? e.target.value : item,
                    );
                    onUpdate({ points: next });
                  }}
                  placeholder={`Point ${idx + 1}`}
                  className="min-h-11 flex-1 rounded-md border border-border bg-surface px-3 text-base font-normal text-ink focus:border-accent focus:outline-none"
                />
                <button
                  type="button"
                  aria-label={`Delete point ${idx + 1}`}
                  disabled={slide.points.length <= 1}
                  onClick={() =>
                    onUpdate({ points: slide.points.filter((_, i) => i !== idx) })
                  }
                  className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-md text-ink-muted hover:bg-danger-soft hover:text-danger disabled:opacity-30"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* TWO COLUMNS */}
      {slide.layout === 'two-columns' ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <input
              type="text"
              aria-label="Left column heading"
              value={slide.colLeftHeading}
              onChange={(e) => onUpdate({ colLeftHeading: e.target.value })}
              placeholder="Left heading"
              className="min-h-11 rounded-md border border-border bg-surface px-3 text-sm font-bold text-ink"
            />
            <textarea
              rows={5}
              aria-label="Left column text"
              value={slide.colLeftBody}
              onChange={(e) => onUpdate({ colLeftBody: e.target.value })}
              placeholder="Left side text…"
              className="rounded-md border border-border bg-surface p-3 text-base font-normal text-ink"
            />
          </div>
          <div className="flex flex-col gap-2">
            <input
              type="text"
              aria-label="Right column heading"
              value={slide.colRightHeading}
              onChange={(e) => onUpdate({ colRightHeading: e.target.value })}
              placeholder="Right heading"
              className="min-h-11 rounded-md border border-border bg-surface px-3 text-sm font-bold text-ink"
            />
            <textarea
              rows={5}
              aria-label="Right column text"
              value={slide.colRightBody}
              onChange={(e) => onUpdate({ colRightBody: e.target.value })}
              placeholder="Right side text…"
              className="rounded-md border border-border bg-surface p-3 text-base font-normal text-ink"
            />
          </div>
        </div>
      ) : null}

      {/* IMAGE WITH TEXT */}
      {slide.layout === 'image-text' ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
            >
              <ImagePlus className="h-4 w-4" aria-hidden="true" />
              <span>{uploading ? 'Adding image…' : slide.image ? 'Change image' : 'Choose image'}</span>
            </Button>
            {onOpenSearch ? (
              <Button variant="secondary" onClick={onOpenSearch}>
                <Search className="h-4 w-4" aria-hidden="true" />
                <span>Search</span>
              </Button>
            ) : null}
            {slide.image ? (
              <>
                {onOpenCropImage ? (
                  <Button variant="secondary" onClick={onOpenCropImage}>
                    <Crop className="h-4 w-4" aria-hidden="true" />
                    <span>Crop</span>
                  </Button>
                ) : null}
                {onOpenRemoveBg ? (
                  <Button
                    variant="secondary"
                    data-testid="maker-remove-bg-btn"
                    onClick={onOpenRemoveBg}
                  >
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>Remove bg</span>
                  </Button>
                ) : null}
                <Button variant="ghost" onClick={() => onUpdate({ image: null })}>
                  Remove image
                </Button>
              </>
            ) : null}
            <div className="ml-auto flex gap-1">
              {(['left', 'right'] as const).map((side) => (
                <button
                  key={side}
                  type="button"
                  aria-pressed={slide.imageSide === side}
                  onClick={() => onUpdate({ imageSide: side })}
                  className={cn(
                    'min-h-10 cursor-pointer rounded-md border px-3 text-xs font-bold capitalize',
                    slide.imageSide === side
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-border bg-surface text-ink',
                  )}
                >
                  Image {side}
                </button>
              ))}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
              className="hidden"
              onChange={(e) => void handleImagePick(e)}
            />
          </div>
          {imageError ? (
            <p role="alert" className="m-0 text-sm font-bold text-danger">
              {imageError}
            </p>
          ) : null}
          <label className="flex flex-col gap-1 text-sm font-bold text-ink">
            <span>Text beside the image</span>
            <textarea
              rows={5}
              value={slide.imageText}
              onChange={(e) => onUpdate({ imageText: e.target.value })}
              placeholder="Explain what students should notice in the image…"
              className="rounded-lg border border-border bg-surface p-3 text-base font-normal text-ink"
            />
          </label>
        </div>
      ) : null}

      {/* TABLE */}
      {slide.layout === 'table' ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" data-testid="table-add-row" onClick={addRow}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add row</span>
            </Button>
            <Button variant="secondary" onClick={addColumn}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add column</span>
            </Button>
            <Button
              variant="ghost"
              disabled={(slide.table.rows[0]?.length ?? 1) <= 1}
              onClick={removeColumn}
            >
              Remove last column
            </Button>
            <label className="ml-auto inline-flex cursor-pointer items-center gap-1.5 text-sm font-bold text-ink">
              <input
                type="checkbox"
                checked={slide.table.hasHeader}
                onChange={(e) =>
                  onUpdate({ table: { ...slide.table, hasHeader: e.target.checked } })
                }
              />
              <span>Header row</span>
            </label>
          </div>

          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full border-collapse">
              <tbody>
                {slide.table.rows.map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    className={
                      slide.table.hasHeader && rIdx === 0 ? 'bg-accent-soft' : 'bg-surface'
                    }
                  >
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="border border-border p-1">
                        <input
                          type="text"
                          aria-label={`Row ${rIdx + 1} column ${cIdx + 1}`}
                          value={cell}
                          onChange={(e) => updateCell(rIdx, cIdx, e.target.value)}
                          className={cn(
                            'min-h-10 w-full min-w-24 rounded-sm bg-transparent px-2 text-sm text-ink focus:bg-surface focus:outline-1 focus:outline-accent',
                            slide.table.hasHeader && rIdx === 0 && 'font-bold',
                          )}
                        />
                      </td>
                    ))}
                    <td className="w-10 border border-border p-1 text-center">
                      <button
                        type="button"
                        aria-label={`Delete row ${rIdx + 1}`}
                        disabled={slide.table.rows.length <= 1}
                        onClick={() => removeRow(rIdx)}
                        className="inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center rounded text-ink-muted hover:bg-danger-soft hover:text-danger disabled:opacity-30"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {slide.layout !== 'title' ? (
        <TextStyleSection
          label="Content"
          testId="style-toggle-content"
          style={styles.content}
          fallbackFontFamily={slide.design.fontFamily}
          fallbackFontSize={slide.layout === 'table' ? 30 : 44}
          fallbackColor={getReadableDefaultInk(slide.design.backgroundColor)}
          fallbackAlign="left"
          backgroundColor={slide.design.backgroundColor}
          onChange={(patch) =>
            onUpdate({ textStyles: { ...styles, content: { ...styles.content, ...patch } } })
          }
          onApplyToAll={() => onApplyTextStyleToAll('content', styles.content)}
          onResetToTheme={() =>
            onUpdate({ textStyles: { ...styles, content: { autoSize: true } } })
          }
        />
      ) : null}
    </div>
  );
}
