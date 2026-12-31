import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { BoardImageElement, ImageCrop } from '../../core/model';
import { getAssetUrl } from '../../core/persistence/assets';
import { Button, Dialog } from '../../shared/ui';
import { cn } from '../../shared/utils/cn';
import {
  applyCropHandleDrag,
  clampCrop,
  DEFAULT_IMAGE_CROP,
  isFullCrop,
  type CropHandle,
} from './cropGeometry';

export interface ImageCropModalProps {
  element: BoardImageElement;
  onApply: (crop: ImageCrop) => void;
  onClose: () => void;
}

const HANDLES: {
  id: CropHandle;
  label: string;
  positionClass: string;
  visualClass: string;
  cursorClass: string;
}[] = [
  {
    id: 'nw',
    label: 'Drag top left corner to crop',
    positionClass: 'top-0 left-0 -translate-x-1/2 -translate-y-1/2',
    visualClass: 'h-4 w-4 rounded-sm border-2 border-accent bg-white',
    cursorClass: 'cursor-nwse-resize',
  },
  {
    id: 'n',
    label: 'Drag top edge to crop',
    positionClass: 'top-0 left-1/2 -translate-x-1/2 -translate-y-1/2',
    visualClass: 'h-2.5 w-8 rounded-full border border-accent bg-white',
    cursorClass: 'cursor-ns-resize',
  },
  {
    id: 'ne',
    label: 'Drag top right corner to crop',
    positionClass: 'top-0 right-0 translate-x-1/2 -translate-y-1/2',
    visualClass: 'h-4 w-4 rounded-sm border-2 border-accent bg-white',
    cursorClass: 'cursor-nesw-resize',
  },
  {
    id: 'e',
    label: 'Drag right edge to crop',
    positionClass: 'top-1/2 right-0 translate-x-1/2 -translate-y-1/2',
    visualClass: 'h-8 w-2.5 rounded-full border border-accent bg-white',
    cursorClass: 'cursor-ew-resize',
  },
  {
    id: 'se',
    label: 'Drag bottom right corner to crop',
    positionClass: 'right-0 bottom-0 translate-x-1/2 translate-y-1/2',
    visualClass: 'h-4 w-4 rounded-sm border-2 border-accent bg-white',
    cursorClass: 'cursor-nwse-resize',
  },
  {
    id: 's',
    label: 'Drag bottom edge to crop',
    positionClass: 'bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2',
    visualClass: 'h-2.5 w-8 rounded-full border border-accent bg-white',
    cursorClass: 'cursor-ns-resize',
  },
  {
    id: 'sw',
    label: 'Drag bottom left corner to crop',
    positionClass: 'bottom-0 left-0 -translate-x-1/2 translate-y-1/2',
    visualClass: 'h-4 w-4 rounded-sm border-2 border-accent bg-white',
    cursorClass: 'cursor-nesw-resize',
  },
  {
    id: 'w',
    label: 'Drag left edge to crop',
    positionClass: 'top-1/2 left-0 -translate-x-1/2 -translate-y-1/2',
    visualClass: 'h-8 w-2.5 rounded-full border border-accent bg-white',
    cursorClass: 'cursor-ew-resize',
  },
];

function applyBoxStyle(node: HTMLDivElement | null, crop: ImageCrop) {
  if (!node) return;
  node.style.left = `${crop.x * 100}%`;
  node.style.top = `${crop.y * 100}%`;
  node.style.width = `${crop.width * 100}%`;
  node.style.height = `${crop.height * 100}%`;
}

export function ImageCropModal({ element, onApply, onClose }: ImageCropModalProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [draftCrop, setDraftCrop] = useState<ImageCrop>(() =>
    element.crop ? clampCrop(element.crop) : DEFAULT_IMAGE_CROP,
  );

  const stageRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const draftRef = useRef<ImageCrop>(draftCrop);
  const dragRef = useRef<{
    pointerId: number;
    handle: CropHandle;
    startX: number;
    startY: number;
    startCrop: ImageCrop;
    frameW: number;
    frameH: number;
  } | null>(null);

  useEffect(() => {
    draftRef.current = draftCrop;
    applyBoxStyle(boxRef.current, draftCrop);
  }, [draftCrop]);

  useEffect(() => {
    let active = true;
    void getAssetUrl(element.assetId).then((resolved) => {
      if (active) setUrl(resolved);
    });
    return () => {
      active = false;
    };
  }, [element.assetId]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      setStageSize({ w: el.clientWidth, h: el.clientHeight });
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Compute exact fitted image box so the crop handles stay pinned to the image.
  const pad = 20;
  let frameW = 0;
  let frameH = 0;
  if (naturalSize && stageSize.w > pad * 2 && stageSize.h > pad * 2) {
    const availW = stageSize.w - pad * 2;
    const availH = stageSize.h - pad * 2;
    const fitScale = Math.min(availW / naturalSize.w, availH / naturalSize.h);
    frameW = Math.max(40, naturalSize.w * fitScale);
    frameH = Math.max(40, naturalSize.h * fitScale);
  }

  const handlePointerDown = (
    handle: CropHandle,
    event: ReactPointerEvent<HTMLButtonElement>,
  ) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const frameRect = frameRef.current?.getBoundingClientRect();
    if (!frameRect || frameRect.width < 1 || frameRect.height < 1) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      handle,
      startX: event.clientX,
      startY: event.clientY,
      startCrop: draftRef.current,
      frameW: frameRect.width,
      frameH: frameRect.height,
    };
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    event.preventDefault();
    const dx = (event.clientX - drag.startX) / drag.frameW;
    const dy = (event.clientY - drag.startY) / drag.frameH;
    const next = applyCropHandleDrag(drag.startCrop, drag.handle, dx, dy);
    draftRef.current = next;
    applyBoxStyle(boxRef.current, next);
  };

  const handlePointerEnd = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    dragRef.current = null;
    setDraftCrop(draftRef.current);
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Crop image"
      description="Drag the edges or corners. Your original image is kept safe."
      className="max-w-3xl p-4 sm:p-6"
    >
      <div
        ref={stageRef}
        data-testid="image-crop-stage"
        className="relative flex h-[min(56dvh,460px)] w-full touch-none items-center justify-center overflow-hidden rounded-md bg-[#111827] select-none"
      >
        {url ? (
          <div
            ref={frameRef}
            data-testid="image-crop-frame"
            className="relative shrink-0"
            style={
              frameW > 0 && frameH > 0
                ? { width: frameW, height: frameH }
                : { visibility: 'hidden', width: 1, height: 1 }
            }
          >
            <img
              src={url}
              alt={element.alt ?? 'Image to crop'}
              draggable={false}
              onLoad={(e) => {
                const img = e.currentTarget;
                if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                  setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
                }
              }}
              className="pointer-events-none block h-full w-full"
            />
            {frameW > 0 && frameH > 0 ? (
              <div
                ref={boxRef}
                data-testid="image-crop-box"
                className="pointer-events-none absolute border-2 border-white"
                style={{
                  left: `${draftCrop.x * 100}%`,
                  top: `${draftCrop.y * 100}%`,
                  width: `${draftCrop.width * 100}%`,
                  height: `${draftCrop.height * 100}%`,
                  boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.56)',
                }}
              >
                {/* Faint rule-of-thirds guides */}
                <div className="pointer-events-none absolute inset-y-0 left-1/3 w-px bg-white/40" />
                <div className="pointer-events-none absolute inset-y-0 left-2/3 w-px bg-white/40" />
                <div className="pointer-events-none absolute inset-x-0 top-1/3 h-px bg-white/40" />
                <div className="pointer-events-none absolute inset-x-0 top-2/3 h-px bg-white/40" />

                {HANDLES.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    aria-label={h.label}
                    data-testid={`crop-handle-${h.id}`}
                    onPointerDown={(e) => handlePointerDown(h.id, e)}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerEnd}
                    onPointerCancel={handlePointerEnd}
                    className={cn(
                      'pointer-events-auto absolute flex h-10 w-10 touch-none items-center justify-center rounded-full bg-transparent',
                      'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white',
                      h.positionClass,
                      h.cursorClass,
                    )}
                  >
                    <span className={cn('shadow-sm', h.visualClass)} aria-hidden="true" />
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : (
          <p className="text-base text-white/80">Loading image…</p>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <Button
          variant="secondary"
          disabled={isFullCrop(draftCrop)}
          onClick={() => setDraftCrop(DEFAULT_IMAGE_CROP)}
        >
          Reset crop
        </Button>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={!url || frameW === 0}
            onClick={() => {
              onApply(draftRef.current);
            }}
          >
            Done
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
