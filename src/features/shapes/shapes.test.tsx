import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { createDefaultProject } from '../../core/model';
import { DARK_FALLBACK_INK, LIGHT_FALLBACK_INK } from '../../shared/tokens/contrast';
import { SlideThumbnail } from '../slides/SlideThumbnail';
import { createCenteredShape, SHAPE_CATALOG } from './shapeDefaults';
import { ShapesPopup } from './ShapesPopup';

describe('shapes feature', () => {
  it('places every shape centred in the visible viewport and inside page bounds', () => {
    const doc = createDefaultProject('Shapes test');
    const slide = doc.slides[0];
    if (!slide) throw new Error('Expected slide');
    const viewport = {
      scale: 0.5,
      offsetX: 100,
      offsetY: 50,
      containerWidth: 1160,
      containerHeight: 640,
    };

    for (const entry of SHAPE_CATALOG) {
      const shape = createCenteredShape(entry.kind, slide, viewport, '#1B2028', 12);
      expect(shape.type).toBe('shape');
      expect(shape.shape).toBe(entry.kind);
      expect(shape.x).toBeGreaterThanOrEqual(24);
      expect(shape.y).toBeGreaterThanOrEqual(24);
      expect(shape.x + shape.width).toBeLessThanOrEqual(slide.width - 24);
      expect(shape.y + shape.height).toBeLessThanOrEqual(slide.height - 24);
    }
  });

  it('keeps black shapes visible on black pages and white shapes on white pages in thumbnails', () => {
    const doc = createDefaultProject('Contrast test');
    const slide = doc.slides[0];
    if (!slide) throw new Error('Expected slide');
    const rectShape = createCenteredShape(
      'rectangle',
      slide,
      { scale: 1, offsetX: 0, offsetY: 0, containerWidth: 1920, containerHeight: 1080 },
      DARK_FALLBACK_INK,
      12,
    );

    const { container, rerender } = render(
      <SlideThumbnail
        slide={{
          ...slide,
          background: { type: 'solid', color: '#17191C' },
          elements: [rectShape],
        }}
      />,
    );
    expect(container.querySelector('rect')).toHaveAttribute('stroke', LIGHT_FALLBACK_INK);

    rerender(
      <SlideThumbnail
        slide={{
          ...slide,
          background: { type: 'solid', color: '#FFFFFF' },
          elements: [{ ...rectShape, color: '#FFFFFF' }],
        }}
      />,
    );
    expect(container.querySelector('rect')).toHaveAttribute('stroke', DARK_FALLBACK_INK);
  });

  it('ShapesPopup lets the teacher pick any of the 8 shapes and closes', async () => {
    const user = userEvent.setup();
    const onPickShape = vi.fn();
    const onClose = vi.fn();
    render(<ShapesPopup onPickShape={onPickShape} onClose={onClose} />);

    expect(screen.getAllByRole('button')).toHaveLength(8);
    await user.click(screen.getByRole('button', { name: 'Axes' }));
    expect(onPickShape).toHaveBeenCalledWith('axes');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
