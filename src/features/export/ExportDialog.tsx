import { Download, FileImage, FileText } from 'lucide-react';
import { useRef, useState } from 'react';
import type { WorldRect } from '../../core/canvas/viewportCulling';
import type { Slide } from '../../core/model';
import { Button, Dialog } from '../../shared/ui';
import { cn } from '../../shared/utils/cn';
import { exportBigCanvas } from './canvasAreaExport';
import {
  exportSlideAsPng,
  exportSlidesAsPdf,
  type ExportProgress,
} from './exporters';

export interface ExportDialogProps {
  open: boolean;
  projectName: string;
  isCanvas?: boolean;
  selectionBounds?: WorldRect | null;
  slides: readonly Slide[];
  activeSlideId: string;
  onOpenChange: (open: boolean) => void;
  onMessage: (message: string, tone: 'success' | 'info' | 'danger') => void;
}

export function ExportDialog({
  open,
  projectName,
  isCanvas = false,
  selectionBounds = null,
  slides,
  activeSlideId,
  onOpenChange,
  onMessage,
}: ExportDialogProps) {
  const [format, setFormat] = useState<'pdf' | 'png'>('pdf');
  const [quality, setQuality] = useState<'standard' | 'high'>('standard');
  const [canvasScope, setCanvasScope] = useState<'all' | 'selection'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>(() => slides.map((s) => s.id));
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const effectiveSelected =
    selectedIds.length === 0 ? slides.map((s) => s.id) : selectedIds.filter((id) => slides.some((s) => s.id === id));
  const activeIdx = Math.max(0, slides.findIndex((s) => s.id === activeSlideId));

  const toggleId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleExport = async () => {
    if (isCanvas) {
      const current = slides[activeIdx];
      if (!current) return;
      setProgress({ currentPage: 1, totalPages: 1 });
      const res = await exportBigCanvas(current, projectName, {
        format,
        quality,
        areaBounds: canvasScope === 'selection' && selectionBounds ? selectionBounds : null,
      });
      setProgress(null);
      if (res.ok) {
        onMessage(`Saved canvas as ${format.toUpperCase()}.`, 'success');
        onOpenChange(false);
      } else {
        onMessage(res.error, 'danger');
      }
      return;
    }

    if (format === 'png') {
      const current = slides[activeIdx];
      if (!current) return;
      setProgress({ currentPage: 1, totalPages: 1 });
      const res = await exportSlideAsPng(
        current,
        projectName,
        activeIdx + 1,
        quality === 'high' ? 2 : 1,
      );
      setProgress(null);
      if (res.ok) {
        onMessage(`Saved page ${activeIdx + 1} as PNG.`, 'success');
        onOpenChange(false);
      } else {
        onMessage(res.error, 'danger');
      }
      return;
    }

    const chosen = slides.filter((s) => effectiveSelected.includes(s.id));
    if (chosen.length === 0) {
      onMessage('Please pick at least one page.', 'danger');
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setProgress({ currentPage: 1, totalPages: chosen.length });
    const res = await exportSlidesAsPdf(chosen, projectName, {
      pixelScale: quality === 'high' ? 1.5 : 1,
      signal: controller.signal,
      onProgress: setProgress,
    });
    abortRef.current = null;
    setProgress(null);

    if (res.ok) {
      onMessage(`Exported ${chosen.length} ${chosen.length === 1 ? 'page' : 'pages'} as PDF.`, 'success');
      onOpenChange(false);
    } else {
      onMessage(res.error, res.cancelled ? 'info' : 'danger');
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && progress) {
          abortRef.current?.abort();
          return;
        }
        if (next) {
          setSelectedIds(slides.map((s) => s.id));
        }
        onOpenChange(next);
      }}
      title="Export"
      description="Download your pages to share or print. Hindi and other languages export exactly as shown."
      className="max-w-lg"
    >
      {progress ? (
        <div className="flex flex-col gap-3">
          <p className="m-0 text-sm font-bold text-ink">
            Preparing page {progress.currentPage} of {progress.totalPages}…
          </p>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-muted">
            <div
              className="h-full rounded-full bg-accent transition-all"
              style={{
                width: `${Math.round((progress.currentPage / Math.max(1, progress.totalPages)) * 100)}%`,
              }}
            />
          </div>
          <div className="flex justify-end">
            <Button variant="secondary" onClick={() => abortRef.current?.abort()}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Export format">
            <button
              type="button"
              aria-pressed={format === 'pdf'}
              onClick={() => setFormat('pdf')}
              className={cn(
                'flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-md border-2 text-sm font-bold',
                format === 'pdf'
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-border bg-surface text-ink hover:bg-surface-hover',
              )}
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              <span>PDF</span>
            </button>
            <button
              type="button"
              aria-pressed={format === 'png'}
              onClick={() => setFormat('png')}
              className={cn(
                'flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-md border-2 text-sm font-bold',
                format === 'png'
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-border bg-surface text-ink hover:bg-surface-hover',
              )}
            >
              <FileImage className="h-4 w-4" aria-hidden="true" />
              <span>PNG (page {activeIdx + 1})</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-ink">Quality</span>
            <div className="flex gap-1.5" role="group" aria-label="Export quality">
              <button
                type="button"
                aria-pressed={quality === 'standard'}
                onClick={() => setQuality('standard')}
                className={cn(
                  'min-h-10 cursor-pointer rounded-md border px-3 text-xs font-bold',
                  quality === 'standard'
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-border bg-surface text-ink',
                )}
              >
                Standard
              </button>
              <button
                type="button"
                aria-pressed={quality === 'high'}
                onClick={() => setQuality('high')}
                className={cn(
                  'min-h-10 cursor-pointer rounded-md border px-3 text-xs font-bold',
                  quality === 'high'
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-border bg-surface text-ink',
                )}
              >
                High
              </button>
            </div>
          </div>

          {isCanvas ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-ink">Area</span>
                <div className="flex gap-1.5" role="group" aria-label="Export area">
                  <button
                    type="button"
                    aria-pressed={canvasScope === 'all'}
                    data-testid="export-canvas-all"
                    onClick={() => setCanvasScope('all')}
                    className={cn(
                      'min-h-10 cursor-pointer rounded-md border px-3 text-xs font-bold',
                      canvasScope === 'all'
                        ? 'border-accent bg-accent-soft text-accent'
                        : 'border-border bg-surface text-ink',
                    )}
                  >
                    All content
                  </button>
                  <button
                    type="button"
                    disabled={!selectionBounds}
                    aria-pressed={canvasScope === 'selection'}
                    data-testid="export-canvas-selection"
                    onClick={() => setCanvasScope('selection')}
                    className={cn(
                      'min-h-10 cursor-pointer rounded-md border px-3 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-40',
                      canvasScope === 'selection'
                        ? 'border-accent bg-accent-soft text-accent'
                        : 'border-border bg-surface text-ink',
                    )}
                  >
                    Selected area
                  </button>
                </div>
              </div>
              <p className="m-0 text-xs text-ink-muted">
                Very large canvases are automatically scaled down to stay within a safe size (4096 px max).
              </p>
            </div>
          ) : format === 'pdf' && slides.length > 1 ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-ink">Pages</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedIds(slides.map((s) => s.id))}
                    className="cursor-pointer border-0 bg-transparent p-0 text-xs font-bold text-accent hover:underline"
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedIds([activeSlideId])}
                    className="cursor-pointer border-0 bg-transparent p-0 text-xs font-bold text-accent hover:underline"
                  >
                    Current only
                  </button>
                </div>
              </div>
              <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto rounded-md border border-border p-2">
                {slides.map((s, idx) => {
                  const checked = effectiveSelected.includes(s.id);
                  return (
                    <label
                      key={s.id}
                      className={cn(
                        'inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-sm border px-2 text-xs font-bold',
                        checked
                          ? 'border-accent bg-accent-soft text-accent'
                          : 'border-border bg-surface text-ink-muted',
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleId(s.id)}
                        className="accent-accent"
                      />
                      <span>Page {idx + 1}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => void handleExport()}>
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{format === 'png' ? 'Download PNG' : 'Download PDF'}</span>
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
