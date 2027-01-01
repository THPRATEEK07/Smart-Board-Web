import type { BoardElement, TextElement } from '../../core/model';

/**
 * Returns the colour immediately behind a text element so the contrast
 * safeguard checks text against a filled headline bar or table cell rather
 * than flipping white text on a dark bar back to black on a white slide.
 */
export function resolveTextBackdropColor(
  element: TextElement,
  elements: readonly BoardElement[],
  slideBackgroundColor: string,
): string {
  const cx = element.x + (element.width * element.scaleX) / 2;
  const cy = element.y + (element.height * element.scaleY) / 2;
  const textIndex = elements.indexOf(element);
  const limit = textIndex >= 0 ? textIndex : elements.length;

  for (let i = limit - 1; i >= 0; i -= 1) {
    const candidate = elements[i];
    if (!candidate || candidate.type !== 'shape') continue;
    if (!candidate.fillColor || (candidate.fillOpacity ?? 0.35) < 0.8) continue;
    if (
      candidate.shape !== 'rectangle' &&
      candidate.shape !== 'square' &&
      candidate.shape !== 'rounded-rectangle'
    ) {
      continue;
    }
    const w = candidate.width * candidate.scaleX;
    const h = candidate.height * candidate.scaleY;
    if (
      cx >= candidate.x &&
      cx <= candidate.x + w &&
      cy >= candidate.y &&
      cy <= candidate.y + h
    ) {
      return candidate.fillColor;
    }
  }

  return slideBackgroundColor;
}
