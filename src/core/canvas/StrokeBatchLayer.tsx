import { memo, useMemo } from 'react';
import { Shape } from 'react-konva';
import { resolveVisibleStrokeColor } from '../../shared/tokens/contrast';
import type { Stroke } from '../model';
import {
  getCachedStrokeOutline,
  getCachedStrokePath2D,
  traceSmoothOutline,
} from './strokeGeometry';

export interface StrokeBatchShapeProps {
  strokes: readonly Stroke[];
  backgroundColor: string;
}

interface PreparedStroke {
  stroke: Stroke;
  color: string;
  alpha: number;
  path2d: Path2D | null;
  outline: number[][];
}

/**
 * Draws a contiguous run of strokes inside a single Konva Shape using cached
 * Path2D objects directly on the native Canvas 2D context. Eliminates thousands
 * of Konva Shape nodes and React component churn on Big canvas boards.
 */
export const StrokeBatchShape = memo(function StrokeBatchShape({
  strokes,
  backgroundColor,
}: StrokeBatchShapeProps) {
  const prepared = useMemo<PreparedStroke[]>(() => {
    const out: PreparedStroke[] = new Array(strokes.length);
    for (let i = 0; i < strokes.length; i += 1) {
      const stroke = strokes[i];
      if (!stroke) continue;
      const hasPressure = stroke.points.some((pt) => pt.pressure !== 0.5);
      const opts = {
        simulatePressure: !hasPressure,
        last: true,
        tool: stroke.tool,
      };
      const path2d = getCachedStrokePath2D(stroke.points, stroke.width, opts);
      out[i] = {
        stroke,
        color: resolveVisibleStrokeColor(stroke.color, backgroundColor),
        alpha: stroke.tool === 'pencil' ? Math.min(1, stroke.opacity * 0.78) : stroke.opacity,
        path2d,
        outline: path2d ? [] : getCachedStrokeOutline(stroke.points, stroke.width, opts),
      };
    }
    return out;
  }, [backgroundColor, strokes]);

  return (
    <Shape
      listening={false}
      perfectDrawEnabled={false}
      sceneFunc={(ctx) => {
        const native = ctx._context;
        if (!native) return;
        let lastColor = '';
        let lastAlpha = -1;
        const baseAlpha = native.globalAlpha;
        // Estimate current screen scale from the Canvas 2D transform matrix so we
        // can use a super-fast simplified LOD stroke for tiny far-zoomed strokes.
        const matrix =
          typeof native.getTransform === 'function' ? native.getTransform() : null;
        const dpr =
          typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
        const approxScreenScale = matrix
          ? Math.hypot(matrix.a, matrix.b) / Math.max(1, dpr)
          : 1;
        let lastStrokeColor = '';
        let lastLineWidth = -1;
        for (let i = 0; i < prepared.length; i += 1) {
          const item = prepared[i];
          if (!item) continue;
          const { stroke, color, alpha, path2d, outline } = item;
          const effectiveAlpha = baseAlpha * alpha;
          const needsTransform =
            stroke.x !== 0 ||
            stroke.y !== 0 ||
            stroke.rotation !== 0 ||
            stroke.scaleX !== 1 ||
            stroke.scaleY !== 1;
          if (needsTransform) {
            native.save();
            if (stroke.x !== 0 || stroke.y !== 0) {
              native.translate(stroke.x, stroke.y);
            }
            if (stroke.rotation !== 0) {
              native.rotate((stroke.rotation * Math.PI) / 180);
            }
            if (stroke.scaleX !== 1 || stroke.scaleY !== 1) {
              native.scale(stroke.scaleX, stroke.scaleY);
            }
          }
          if (effectiveAlpha !== lastAlpha) {
            native.globalAlpha = effectiveAlpha;
            lastAlpha = effectiveAlpha;
          }
          const screenWidth = stroke.width * approxScreenScale * Math.max(stroke.scaleX, stroke.scaleY);
          const pts = stroke.points;
          if (screenWidth < 1.35 && pts.length >= 2) {
            if (color !== lastStrokeColor) {
              native.strokeStyle = color;
              lastStrokeColor = color;
            }
            const lw = Math.max(1 / Math.max(0.05, approxScreenScale), stroke.width);
            if (lw !== lastLineWidth) {
              native.lineWidth = lw;
              native.lineCap = 'round';
              native.lineJoin = 'round';
              lastLineWidth = lw;
            }
            native.beginPath();
            const p0 = pts[0];
            if (p0) native.moveTo(p0.x, p0.y);
            const stride = screenWidth < 0.7 && pts.length > 8 ? 2 : 1;
            for (let k = stride; k < pts.length; k += stride) {
              const pk = pts[k];
              if (pk) native.lineTo(pk.x, pk.y);
            }
            const pLast = pts[pts.length - 1];
            if (pLast && stride > 1) native.lineTo(pLast.x, pLast.y);
            native.stroke();
          } else {
            if (color !== lastColor) {
              native.fillStyle = color;
              lastColor = color;
            }
            if (path2d) {
              native.fill(path2d);
            } else {
              traceSmoothOutline(native, outline);
              native.fill();
            }
          }
          if (needsTransform) {
            native.restore();
            // restore() resets fillStyle/strokeStyle/globalAlpha on the native context.
            lastColor = '';
            lastStrokeColor = '';
            lastLineWidth = -1;
            lastAlpha = -1;
          }
        }
        if (lastAlpha !== baseAlpha) {
          native.globalAlpha = baseAlpha;
        }
      }}
    />
  );
});
