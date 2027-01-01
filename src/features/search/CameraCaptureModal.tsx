import { RotateCcw, RotateCw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Button, Dialog } from '../../shared/ui';

export interface CameraCaptureModalProps {
  open: boolean;
  file: File | null;
  onClose: () => void;
  onInsert: (file: File) => void;
}

/**
 * Lets teachers rotate a photographed book page (90° left/right) and apply
 * a simple edge trim before inserting it into the board or slides.
 * Pass a `key` based on the file so rotation/crop reset cleanly for each photo.
 */
export function CameraCaptureModal({
  open,
  file,
  onClose,
  onInsert,
}: CameraCaptureModalProps) {
  const [rotationDeg, setRotationDeg] = useState(0);
  const [cropMargin, setCropMargin] = useState({ left: 0, right: 0, top: 0, bottom: 0 });
  const [busy, setBusy] = useState(false);

  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);

  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const handleConfirm = async () => {
    if (!file || !previewUrl) return;
    setBusy(true);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new window.Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Could not load photo'));
        el.src = previewUrl;
      });

      const normRot = ((rotationDeg % 360) + 360) % 360;
      const swap = normRot === 90 || normRot === 270;
      const rotW = swap ? img.naturalHeight : img.naturalWidth;
      const rotH = swap ? img.naturalWidth : img.naturalHeight;

      const rotCanvas = document.createElement('canvas');
      rotCanvas.width = rotW;
      rotCanvas.height = rotH;
      const rctx = rotCanvas.getContext('2d');
      if (!rctx) {
        onInsert(file);
        return;
      }
      rctx.translate(rotW / 2, rotH / 2);
      rctx.rotate((normRot * Math.PI) / 180);
      rctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);

      const sx = Math.round((rotW * cropMargin.left) / 100);
      const sy = Math.round((rotH * cropMargin.top) / 100);
      const sw = Math.max(20, Math.round(rotW * (1 - (cropMargin.left + cropMargin.right) / 100)));
      const sh = Math.max(20, Math.round(rotH * (1 - (cropMargin.top + cropMargin.bottom) / 100)));

      const outCanvas = document.createElement('canvas');
      outCanvas.width = sw;
      outCanvas.height = sh;
      const octx = outCanvas.getContext('2d');
      if (!octx) {
        onInsert(file);
        return;
      }
      octx.drawImage(rotCanvas, sx, sy, sw, sh, 0, 0, sw, sh);

      const blob = await new Promise<Blob | null>((resolve) =>
        outCanvas.toBlob(resolve, 'image/jpeg', 0.9),
      );
      if (blob) {
        onInsert(new File([blob], 'book-page-photo.jpg', { type: 'image/jpeg' }));
      } else {
        onInsert(file);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open && Boolean(file)}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title="Prepare your photo"
      description="Rotate or trim the edges before adding this photo to the page."
      className="max-h-[92dvh] max-w-xl overflow-y-auto"
    >
      <div className="flex flex-col gap-3">
        <div className="relative flex min-h-56 items-center justify-center overflow-hidden rounded-lg border border-border bg-canvas-surround p-3">
          {previewUrl ? (
            <div className="relative max-h-72 overflow-hidden">
              <img
                src={previewUrl}
                alt="Captured book page"
                className="max-h-72 max-w-full rounded transition-transform"
                style={{
                  transform: `rotate(${rotationDeg}deg)`,
                  clipPath: `inset(${cropMargin.top}% ${cropMargin.right}% ${cropMargin.bottom}% ${cropMargin.left}%)`,
                }}
              />
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button
            variant="secondary"
            onClick={() => setRotationDeg((d) => d - 90)}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Rotate left</span>
          </Button>
          <Button
            variant="secondary"
            onClick={() => setRotationDeg((d) => d + 90)}
          >
            <RotateCw className="h-4 w-4" aria-hidden="true" />
            <span>Rotate right</span>
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs font-bold text-ink-muted">
          <label className="flex flex-col gap-1">
            <span>Trim top ({cropMargin.top}%)</span>
            <input
              type="range"
              min={0}
              max={40}
              value={cropMargin.top}
              onChange={(e) => setCropMargin((c) => ({ ...c, top: Number(e.target.value) }))}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span>Trim bottom ({cropMargin.bottom}%)</span>
            <input
              type="range"
              min={0}
              max={40}
              value={cropMargin.bottom}
              onChange={(e) => setCropMargin((c) => ({ ...c, bottom: Number(e.target.value) }))}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span>Trim left ({cropMargin.left}%)</span>
            <input
              type="range"
              min={0}
              max={40}
              value={cropMargin.left}
              onChange={(e) => setCropMargin((c) => ({ ...c, left: Number(e.target.value) }))}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span>Trim right ({cropMargin.right}%)</span>
            <input
              type="range"
              min={0}
              max={40}
              value={cropMargin.right}
              onChange={(e) => setCropMargin((c) => ({ ...c, right: Number(e.target.value) }))}
            />
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border pt-3">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={busy}
            data-testid="camera-insert-btn"
            onClick={() => void handleConfirm()}
          >
            {busy ? 'Preparing…' : 'Add photo'}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
