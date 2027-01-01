import { Eraser, Paintbrush, RotateCcw, Sparkles, Undo2, Wand2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { getAssetUrl, saveImageAsset } from '../../core/persistence/assets';
import { Button, Dialog } from '../../shared/ui';
import { cn } from '../../shared/utils/cn';
import { applyAlphaMask, computeSimpleMask, paintMaskCircle } from './simpleBgRemove';
import { runSmartBgMask, type SmartProgress } from './smartBgRemove';

export interface RemoveBgResult {
  assetId: string;
  originalAssetId: string;
  width: number;
  height: number;
}

export interface RemoveBgModalProps {
  open: boolean;
  assetId: string;
  originalAssetId?: string;
  onClose: () => void;
  onApply: (result: RemoveBgResult) => void;
  onUseOriginal?: (originalAssetId: string) => void;
}

const MAX_EDIT_DIM = 960;
const CHECKER_STYLE = {
  backgroundImage:
    'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
  backgroundSize: '18px 18px',
  backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0px',
  backgroundColor: '#f8fafc',
};

export function RemoveBgModal({
  open,
  assetId,
  originalAssetId,
  onClose,
  onApply,
  onUseOriginal,
}: RemoveBgModalProps) {
  const sourceAssetId = originalAssetId ?? assetId;
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sourceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sourceRgbaRef = useRef<Uint8ClampedArray | null>(null);
  const maskRef = useRef<Uint8Array | null>(null);
  const undoStackRef = useRef<Uint8Array[]>([]);
  const dimsRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const paintingRef = useRef(false);

  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<'simple' | 'smart'>('simple');
  const [strength, setStrength] = useState(28);
  const [brushMode, setBrushMode] = useState<'none' | 'erase' | 'restore'>('none');
  const [brushSize, setBrushSize] = useState(28);
  const [showOriginal, setShowOriginal] = useState(false);
  const [undoCount, setUndoCount] = useState(0);
  const [smartProgress, setSmartProgress] = useState<SmartProgress | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const renderPreview = useCallback((showBefore: boolean) => {
    const canvas = previewCanvasRef.current;
    const srcRgba = sourceRgbaRef.current;
    const mask = maskRef.current;
    const { w, h } = dimsRef.current;
    if (!canvas || !srcRgba || !mask || w === 0 || h === 0) return;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rgba = showBefore ? srcRgba : applyAlphaMask(srcRgba, mask);
    const out = new Uint8ClampedArray(rgba.length);
    out.set(rgba);
    ctx.putImageData(new ImageData(out, w, h), 0, 0);
  }, []);

  const pushUndo = useCallback(() => {
    if (!maskRef.current) return;
    undoStackRef.current.push(new Uint8Array(maskRef.current));
    if (undoStackRef.current.length > 20) undoStackRef.current.shift();
    setUndoCount(undoStackRef.current.length);
  }, []);

  useEffect(() => {
    if (!open) return;
    let active = true;

    void (async () => {
      try {
        const url = await getAssetUrl(sourceAssetId);
        if (!url || !active) return;
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new window.Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('Could not load image.'));
          el.src = url;
        });
        if (!active) return;

        const scale = Math.min(1, MAX_EDIT_DIM / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const srcCanvas = document.createElement('canvas');
        srcCanvas.width = w;
        srcCanvas.height = h;
        const sctx = srcCanvas.getContext('2d');
        if (!sctx) throw new Error('Could not read image pixels.');
        sctx.drawImage(img, 0, 0, w, h);
        const rgba = sctx.getImageData(0, 0, w, h).data;

        sourceCanvasRef.current = srcCanvas;
        sourceRgbaRef.current = rgba;
        dimsRef.current = { w, h };
        maskRef.current = computeSimpleMask(rgba, w, h, 28);
        undoStackRef.current = [];
        setUndoCount(0);
        setReady(true);
        setShowOriginal(false);
        renderPreview(false);
      } catch {
        if (active) setError('Could not load this image for background removal.');
      }
    })();

    return () => {
      active = false;
    };
  }, [open, renderPreview, sourceAssetId]);

  useEffect(() => {
    if (ready) renderPreview(showOriginal);
  }, [ready, renderPreview, showOriginal]);

  const handleStrengthChange = (next: number) => {
    setStrength(next);
    if (mode !== 'simple' || !sourceRgbaRef.current) return;
    pushUndo();
    maskRef.current = computeSimpleMask(
      sourceRgbaRef.current,
      dimsRef.current.w,
      dimsRef.current.h,
      next,
    );
    renderPreview(showOriginal);
  };

  const handleRunSmart = async () => {
    if (!sourceCanvasRef.current) return;
    setBusy(true);
    setError(null);
    pushUndo();
    try {
      const nextMask = await runSmartBgMask(
        sourceCanvasRef.current,
        dimsRef.current.w,
        dimsRef.current.h,
        setSmartProgress,
      );
      maskRef.current = nextMask;
      setShowOriginal(false);
      renderPreview(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Smart removal could not run on this device. Try Simple mode instead.',
      );
    } finally {
      setBusy(false);
      setSmartProgress(null);
    }
  };

  const handleUndo = () => {
    const prev = undoStackRef.current.pop();
    if (!prev) return;
    maskRef.current = prev;
    setUndoCount(undoStackRef.current.length);
    renderPreview(showOriginal);
  };

  const paintAtEvent = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = previewCanvasRef.current;
    const mask = maskRef.current;
    if (!canvas || !mask || brushMode === 'none') return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * dimsRef.current.w;
    const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * dimsRef.current.h;
    paintMaskCircle(
      mask,
      dimsRef.current.w,
      dimsRef.current.h,
      x,
      y,
      brushSize,
      brushMode,
    );
    renderPreview(false);
  };

  const handleApply = async () => {
    if (!sourceRgbaRef.current || !maskRef.current) return;
    setBusy(true);
    setError(null);
    try {
      const { w, h } = dimsRef.current;
      const outCanvas = document.createElement('canvas');
      outCanvas.width = w;
      outCanvas.height = h;
      const ctx = outCanvas.getContext('2d');
      if (!ctx) throw new Error('Could not save transparent image.');
      const rgba = applyAlphaMask(sourceRgbaRef.current, maskRef.current);
      const imgBytes = new Uint8ClampedArray(rgba.length);
      imgBytes.set(rgba);
      ctx.putImageData(new ImageData(imgBytes, w, h), 0, 0);

      const blob = await new Promise<Blob | null>((resolve) =>
        outCanvas.toBlob(resolve, 'image/png'),
      );
      if (!blob) throw new Error('Could not encode PNG image.');
      const newAssetId = await saveImageAsset(blob, 'image/png');
      onApply({
        assetId: newAssetId,
        originalAssetId: sourceAssetId,
        width: w,
        height: h,
      });
      onClose();
    } catch {
      setError('Could not save the edited image. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !busy) onClose();
      }}
      title="Remove background"
      description="Remove a plain background instantly, or use Smart mode on this device. Your original image is always kept."
      className="max-h-[94dvh] max-w-2xl overflow-y-auto"
    >
      <div data-testid="remove-bg-modal" className="flex flex-col gap-3">
        {/* Mode switch */}
        <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-surface-muted p-1">
          <button
            type="button"
            data-testid="bg-mode-simple"
            aria-pressed={mode === 'simple'}
            onClick={() => setMode('simple')}
            className={cn(
              'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md text-sm font-bold',
              mode === 'simple'
                ? 'bg-surface text-accent shadow-sm'
                : 'text-ink-muted hover:text-ink',
            )}
          >
            <Wand2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Simple</span>
          </button>
          <button
            type="button"
            data-testid="bg-mode-smart"
            aria-pressed={mode === 'smart'}
            onClick={() => setMode('smart')}
            className={cn(
              'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md text-sm font-bold',
              mode === 'smart'
                ? 'bg-surface text-accent shadow-sm'
                : 'text-ink-muted hover:text-ink',
            )}
          >
            <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Smart</span>
          </button>
        </div>

        {/* Before / After checkerboard preview */}
        <div
          className="relative flex min-h-56 items-center justify-center overflow-hidden rounded-lg border border-border p-2"
          style={CHECKER_STYLE}
        >
          <canvas
            ref={previewCanvasRef}
            data-testid="remove-bg-canvas"
            onPointerDown={(e) => {
              if (brushMode === 'none' || showOriginal || !ready) return;
              pushUndo();
              paintingRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              paintAtEvent(e);
            }}
            onPointerMove={(e) => {
              if (!paintingRef.current) return;
              paintAtEvent(e);
            }}
            onPointerUp={() => {
              paintingRef.current = false;
            }}
            className={cn(
              'max-h-[42dvh] max-w-full rounded touch-none',
              brushMode !== 'none' && !showOriginal && 'cursor-crosshair',
            )}
          />
          {!ready ? (
            <span className="absolute text-sm font-bold text-ink-muted">Loading image…</span>
          ) : null}
          <button
            type="button"
            data-testid="bg-before-after-toggle"
            onClick={() => setShowOriginal((v) => !v)}
            className="absolute right-2.5 top-2.5 min-h-9 cursor-pointer rounded-full border border-border bg-surface/95 px-3 text-xs font-bold text-ink shadow-sm hover:bg-surface"
          >
            {showOriginal ? 'Showing: Before' : 'Showing: After'}
          </button>
        </div>

        {/* Mode controls */}
        {mode === 'simple' ? (
          <label className="flex flex-col gap-1 text-sm font-bold text-ink">
            <span>Strength: {strength}%</span>
            <input
              type="range"
              data-testid="bg-strength-slider"
              min={0}
              max={100}
              value={strength}
              onChange={(e) => handleStrengthChange(Number(e.target.value))}
              className="w-full accent-accent"
            />
          </label>
        ) : (
          <div className="flex flex-col gap-2 rounded-lg border border-border bg-surface-muted/50 p-3">
            <p className="m-0 text-xs text-ink-muted">
              Runs privately on this device using the Apache-2.0 <strong>u2netp</strong> model (4.6 MB) and MIT ONNX Runtime. Downloaded only once, then works offline.
            </p>
            <Button
              variant="secondary"
              disabled={busy || !ready}
              data-testid="bg-run-smart-btn"
              onClick={() => void handleRunSmart()}
              className="w-full"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>{smartProgress ? smartProgress.label : 'Run smart removal'}</span>
            </Button>
            {smartProgress ? (
              <div className="h-2 w-full overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full bg-accent transition-all"
                  style={{ width: `${smartProgress.percent}%` }}
                />
              </div>
            ) : null}
          </div>
        )}

        {/* Touch-up brushes + Undo */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              aria-pressed={brushMode === 'erase'}
              data-testid="bg-brush-erase"
              onClick={() => {
                setShowOriginal(false);
                setBrushMode((m) => (m === 'erase' ? 'none' : 'erase'));
              }}
              className={cn(
                'inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-xs font-bold',
                brushMode === 'erase'
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-border bg-surface text-ink',
              )}
            >
              <Eraser className="h-4 w-4" aria-hidden="true" />
              <span>Erase</span>
            </button>
            <button
              type="button"
              aria-pressed={brushMode === 'restore'}
              data-testid="bg-brush-restore"
              onClick={() => {
                setShowOriginal(false);
                setBrushMode((m) => (m === 'restore' ? 'none' : 'restore'));
              }}
              className={cn(
                'inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-xs font-bold',
                brushMode === 'restore'
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-border bg-surface text-ink',
              )}
            >
              <Paintbrush className="h-4 w-4" aria-hidden="true" />
              <span>Restore</span>
            </button>
            {brushMode !== 'none' ? (
              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-muted">
                <span>Size</span>
                <input
                  type="range"
                  min={8}
                  max={80}
                  value={brushSize}
                  onChange={(e) => setBrushSize(Number(e.target.value))}
                  className="w-20 accent-accent"
                />
              </label>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={undoCount === 0}
              data-testid="bg-undo-btn"
              onClick={handleUndo}
              className="inline-flex min-h-10 cursor-pointer items-center gap-1 rounded-md border border-border bg-surface px-2.5 text-xs font-bold text-ink disabled:opacity-35"
            >
              <Undo2 className="h-4 w-4" aria-hidden="true" />
              <span>Undo</span>
            </button>
            {originalAssetId && onUseOriginal ? (
              <button
                type="button"
                data-testid="bg-use-original-btn"
                onClick={() => {
                  onUseOriginal(originalAssetId);
                  onClose();
                }}
                className="inline-flex min-h-10 cursor-pointer items-center gap-1 rounded-md border border-border bg-surface px-2.5 text-xs font-bold text-ink hover:bg-surface-hover"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Use original</span>
              </button>
            ) : null}
          </div>
        </div>

        {error ? (
          <p role="alert" className="m-0 rounded-md bg-danger-soft px-3 py-2 text-xs font-bold text-danger">
            {error}
          </p>
        ) : null}

        <div className="flex items-center justify-end gap-2 border-t border-border pt-3">
          <Button variant="ghost" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={busy || !ready}
            data-testid="bg-apply-btn"
            onClick={() => void handleApply()}
          >
            {busy ? 'Saving…' : 'Done'}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
