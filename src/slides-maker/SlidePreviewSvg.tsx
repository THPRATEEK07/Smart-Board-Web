import { useEffect, useState } from 'react';
import { getAssetUrl } from '../core/persistence/assets';
import { ShapeSvgThumbnail } from '../features/shapes/ShapeSvgThumbnail';
import {
  ensureFontsForTextElement,
  resolveFontFamilyCss,
} from '../features/text/fontCatalog';
import { wrapTextLines } from '../features/text/measureTextBounds';
import type { ResolvedSlide } from './types';

export interface SlidePreviewSvgProps {
  slide: ResolvedSlide;
  className?: string;
}

export function SlidePreviewSvg({ slide, className }: SlidePreviewSvgProps) {
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    const ids = Array.from(new Set(slide.images.map((i) => i.assetId)));
    if (ids.length === 0) return;
    void Promise.all(
      ids.map(async (id) => ({ id, url: await getAssetUrl(id) })),
    ).then((pairs) => {
      if (!active) return;
      const next: Record<string, string> = {};
      for (const p of pairs) {
        if (p.url) next[p.id] = p.url;
      }
      setImageUrls(next);
    });
    return () => {
      active = false;
    };
  }, [slide.images]);

  useEffect(() => {
    for (const t of slide.texts) {
      void ensureFontsForTextElement({ fontFamily: t.fontFamily, text: t.text });
    }
  }, [slide.texts]);

  return (
    <svg
      viewBox="0 0 1920 1080"
      className={className}
      role="img"
      aria-label={slide.texts[0]?.text ? `Slide preview: ${slide.texts[0].text}` : 'Slide preview'}
    >
      <rect x={0} y={0} width={1920} height={1080} fill={slide.backgroundColor} />

      {slide.rects.map((r, idx) => (
        <rect
          key={`r-${idx}`}
          x={r.x}
          y={r.y}
          width={r.width}
          height={r.height}
          fill={r.fillColor}
          stroke={r.strokeColor}
          strokeWidth={r.strokeWidth}
        />
      ))}

      {slide.shapes.map((s, idx) => (
        <ShapeSvgThumbnail
          key={`s-${idx}`}
          backgroundColor={slide.backgroundColor}
          element={{
            id: `preview-shape-${idx}`,
            type: 'shape',
            shape: s.shape,
            x: s.x,
            y: s.y,
            width: s.width,
            height: s.height,
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            opacity: 1,
            color: s.color,
            strokeWidth: s.strokeWidth,
          }}
        />
      ))}

      {slide.images.map((img, idx) => {
        const href = imageUrls[img.assetId];
        if (!href) return null;
        if (img.crop) {
          const c = img.crop;
          const fullW = img.width / Math.max(0.01, c.width);
          const fullH = img.height / Math.max(0.01, c.height);
          return (
            <svg
              key={`i-${idx}`}
              x={img.x}
              y={img.y}
              width={img.width}
              height={img.height}
              viewBox={`0 0 ${img.width} ${img.height}`}
              overflow="hidden"
            >
              <image
                href={href}
                x={-c.x * fullW}
                y={-c.y * fullH}
                width={fullW}
                height={fullH}
                preserveAspectRatio="none"
              />
            </svg>
          );
        }
        return (
          <image
            key={`i-${idx}`}
            href={href}
            x={img.x}
            y={img.y}
            width={img.width}
            height={img.height}
            preserveAspectRatio="xMidYMid meet"
          />
        );
      })}

      {slide.texts.map((t, idx) => {
        const lines = wrapTextLines(t.text, t.width, t.fontSize, t.fontFamily, t.bold);
        const lineH = t.fontSize * 1.35;
        const anchor =
          t.align === 'center' ? 'middle' : t.align === 'right' ? 'end' : 'start';
        const tx =
          t.align === 'center'
            ? t.x + t.width / 2
            : t.align === 'right'
              ? t.x + t.width
              : t.x;
        return (
          <text
            key={`t-${idx}`}
            x={tx}
            y={t.y + t.fontSize * 0.9}
            fill={t.color}
            fontSize={t.fontSize}
            fontWeight={t.bold ? 'bold' : 'normal'}
            fontStyle={t.italic ? 'italic' : 'normal'}
            textDecoration={t.underline ? 'underline' : undefined}
            fontFamily={resolveFontFamilyCss(t.fontFamily)}
            textAnchor={anchor}
          >
            {lines.map((line, lIdx) => (
              <tspan key={lIdx} x={tx} dy={lIdx === 0 ? 0 : lineH}>
                {line || ' '}
              </tspan>
            ))}
          </text>
        );
      })}
    </svg>
  );
}
