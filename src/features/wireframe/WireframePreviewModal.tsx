import { ArrowLeft, MousePointerClick, RotateCcw, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { WireframeScene } from '../../core/model';
import { WireframeNodeContent } from './WireframeNodeContent';

export interface WireframePreviewModalProps {
  open: boolean;
  scene: WireframeScene;
  initialFrameId: string | null;
  onClose: () => void;
}

export function WireframePreviewModal({
  open,
  scene,
  initialFrameId,
  onClose,
}: WireframePreviewModalProps) {
  const frames = useMemo(
    () => scene.nodes.filter((n) => n.kind === 'frame' && !n.hidden),
    [scene.nodes],
  );
  const startId =
    (initialFrameId && frames.some((f) => f.id === initialFrameId)
      ? initialFrameId
      : frames[0]?.id) ?? null;

  const [history, setHistory] = useState<string[]>(() => (startId ? [startId] : []));
  const [highlightLinks, setHighlightLinks] = useState(true);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, open]);

  if (!open) return null;

  const currentFrameId = history[history.length - 1] ?? startId;
  const activeFrame = frames.find((f) => f.id === currentFrameId) ?? frames[0] ?? null;

  const children = activeFrame
    ? scene.nodes.filter((n) => n.parentId === activeFrame.id && !n.hidden)
    : [];

  const maxW = typeof window !== 'undefined' ? Math.max(320, window.innerWidth - 64) : 1100;
  const maxH = typeof window !== 'undefined' ? Math.max(320, window.innerHeight - 120) : 700;
  const previewScale = activeFrame
    ? Math.min(1, maxW / activeFrame.width, maxH / activeFrame.height)
    : 1;

  const navigateTo = (targetId: string) => {
    if (!frames.some((f) => f.id === targetId)) return;
    setHistory((prev) => [...prev, targetId]);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Prototype preview"
      data-testid="wf-preview-modal"
      className="fixed inset-0 z-50 flex flex-col bg-slate-900/95 text-white"
    >
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-white/10 px-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={history.length <= 1}
            aria-label="Previous screen"
            data-testid="wf-preview-back"
            onClick={() => setHistory((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev))}
            className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-md border border-white/20 px-2.5 text-xs font-bold hover:bg-white/10 disabled:opacity-35"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back</span>
          </button>
          <button
            type="button"
            aria-label="Restart prototype"
            onClick={() => setHistory(startId ? [startId] : [])}
            className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-md border border-white/20 px-2.5 text-xs font-bold hover:bg-white/10"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Restart</span>
          </button>
          {frames.length > 0 ? (
            <select
              aria-label="Jump to screen"
              value={activeFrame?.id ?? ''}
              onChange={(e) => navigateTo(e.target.value)}
              className="min-h-9 rounded-md border border-white/20 bg-slate-800 px-2.5 text-xs font-bold text-white"
            >
              {frames.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.text || f.name}
                </option>
              ))}
            </select>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-pressed={highlightLinks}
            onClick={() => setHighlightLinks((h) => !h)}
            className={`inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-md border px-2.5 text-xs font-bold ${
              highlightLinks
                ? 'border-blue-400 bg-blue-500/20 text-blue-200'
                : 'border-white/20 text-white/80 hover:bg-white/10'
            }`}
          >
            <MousePointerClick className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Show links</span>
          </button>
          <button
            type="button"
            aria-label="Close preview"
            data-testid="wf-preview-close"
            onClick={onClose}
            className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-md bg-white px-3 text-xs font-bold text-slate-900 hover:bg-slate-200"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            <span>Close</span>
          </button>
        </div>
      </header>

      <main className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-6">
        {!activeFrame ? (
          <p className="text-base text-white/80">
            Add a Phone, Tablet, or Laptop frame to preview a clickable prototype.
          </p>
        ) : (
          <div
            data-testid="wf-preview-screen"
            data-screen-name={activeFrame.text || activeFrame.name}
            className="relative overflow-hidden shadow-2xl"
            style={{
              width: activeFrame.width * previewScale,
              height: activeFrame.height * previewScale,
              borderRadius: activeFrame.borderRadius * previewScale,
              backgroundColor: activeFrame.fillColor,
            }}
          >
            <div
              className="relative origin-top-left"
              style={{
                width: activeFrame.width,
                height: activeFrame.height,
                transform: `scale(${previewScale})`,
              }}
            >
              <WireframeNodeContent node={activeFrame} editing={false} />
              {children.map((child) => {
                const targetExists =
                  Boolean(child.linkToFrameId) &&
                  frames.some((f) => f.id === child.linkToFrameId);
                return (
                  <div
                    key={child.id}
                    data-testid={targetExists ? `wf-preview-link-${child.id}` : undefined}
                    onClick={() => {
                      if (child.linkToFrameId && targetExists) {
                        navigateTo(child.linkToFrameId);
                      }
                    }}
                    role={targetExists ? 'button' : undefined}
                    tabIndex={targetExists ? 0 : undefined}
                    onKeyDown={(e) => {
                      if (targetExists && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        if (child.linkToFrameId) navigateTo(child.linkToFrameId);
                      }
                    }}
                    className={`absolute ${
                      targetExists
                        ? 'cursor-pointer transition-shadow hover:ring-2 hover:ring-blue-400'
                        : ''
                    } ${targetExists && highlightLinks ? 'ring-2 ring-blue-400/70' : ''}`}
                    style={{
                      left: child.x - activeFrame.x,
                      top: child.y - activeFrame.y,
                      width: child.width,
                      height: child.height,
                      borderRadius: child.borderRadius,
                    }}
                  >
                    <WireframeNodeContent node={child} editing={false} />
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
