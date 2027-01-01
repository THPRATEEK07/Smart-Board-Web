import { useEffect, useState } from 'react';
import { getAssetUrl } from '../core/persistence/assets';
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
    const ids = slide.images.map((i) => i.assetId);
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

      {slide.images.map((img, idx) => {
        const href = imageUrls[img.assetId];
        if (!href) return null;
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
