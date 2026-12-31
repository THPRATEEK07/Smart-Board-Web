import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { createDefaultProject, parseProjectDocument } from '../../core/model';
import { parseBackupAsNewCopy } from '../../core/persistence/backup';
import { useToolStore } from '../../core/store';
import { DARK_FALLBACK_INK, LIGHT_FALLBACK_INK } from '../../shared/tokens/contrast';
import { SlideThumbnail } from '../slides/SlideThumbnail';
import { createCenteredShape, SHAPE_CATALOG } from './shapeDefaults';
import { isFillableShape } from './shapePaths';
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

  it('supports legacy polygon shapes in thumbnails', () => {
    const doc = createDefaultProject('Legacy polygon');
    const slide = doc.slides[0];
    if (!slide) throw new Error('Expected slide');
    const legacy = createCenteredShape(
      'polygon',
      slide,
      { scale: 1, offsetX: 0, offsetY: 0, containerWidth: 1920, containerHeight: 1080 },
      '#1B2028',
      12,
    );
    const { container } = render(
      <SlideThumbnail slide={{ ...slide, elements: [legacy] }} />,
    );
    expect(container.querySelector('polygon')).toBeInTheDocument();
  });

  it('ShapesPopup switches between Lines, 2D, 3D, and Maths tabs and closes on pick', async () => {
    const user = userEvent.setup();
    const onPickShape = vi.fn();
    const onClose = vi.fn();
    render(<ShapesPopup onPickShape={onPickShape} onClose={onClose} />);

    // Default tab: 2D (14 shapes)
    expect(screen.getByRole('tab', { name: '2D' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('button', { name: 'Star' })).toBeInTheDocument();

    // Lines tab (5 shapes)
    await user.click(screen.getByRole('tab', { name: 'Lines' }));
    expect(screen.getByRole('button', { name: 'Double arrow' })).toBeInTheDocument();

    // 3D tab (6 shapes)
    await user.click(screen.getByRole('tab', { name: '3D' }));
    expect(screen.getByRole('button', { name: 'Cylinder' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pyramid' })).toBeInTheDocument();

    // Maths tab (4 shapes)
    await user.click(screen.getByRole('tab', { name: 'Maths' }));
    expect(screen.getByRole('button', { name: 'Number line' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Shape fill colour' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Axes' }));
    expect(onPickShape).toHaveBeenCalledWith('axes');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('supports No fill by default and fill colour + opacity on closed 2D/3D shapes only', () => {
    useToolStore.getState().setShapeFillColor(null);
    const doc = createDefaultProject('Fill test');
    const slide = doc.slides[0];
    if (!slide) throw new Error('Expected slide');
    const vp = { scale: 1, offsetX: 0, offsetY: 0, containerWidth: 1920, containerHeight: 1080 };

    expect(isFillableShape('rectangle')).toBe(true);
    expect(isFillableShape('cube')).toBe(true);
    expect(isFillableShape('cylinder')).toBe(true);
    expect(isFillableShape('line')).toBe(false);
    expect(isFillableShape('arrow')).toBe(false);
    expect(isFillableShape('angle')).toBe(false);
    expect(isFillableShape('axes')).toBe(false);

    const noFillRect = createCenteredShape('rectangle', slide, vp, '#1B2028', 12);
    expect(noFillRect.fillColor).toBeUndefined();

    const filledRect = createCenteredShape('rectangle', slide, vp, '#1B2028', 12, {
      color: '#1D5CD7',
      opacity: 0.5,
    });
    expect(filledRect.fillColor).toBe('#1D5CD7');
    expect(filledRect.fillOpacity).toBe(0.5);

    const filledCube = createCenteredShape('cube', slide, vp, '#1B2028', 12, {
      color: '#1D5CD7',
      opacity: 0.4,
    });
    expect(filledCube.fillColor).toBe('#1D5CD7');

    const line = createCenteredShape('arrow', slide, vp, '#1B2028', 12, {
      color: '#1D5CD7',
      opacity: 0.5,
    });
    expect(line.fillColor).toBeUndefined();

    const { container } = render(
      <SlideThumbnail slide={{ ...slide, elements: [filledRect, filledCube] }} />,
    );
    expect(container.querySelector('rect')?.getAttribute('fill')).toBe('rgba(29, 92, 215, 0.5)');
    expect(container.querySelector('path')?.getAttribute('fill')).toBe('rgba(29, 92, 215, 0.4)');

    // Schema & backup preserve fill
    slide.elements.push(filledRect, filledCube);
    expect(parseProjectDocument(doc).ok).toBe(true);
    const cloned = parseBackupAsNewCopy(JSON.stringify(doc));
    expect(cloned.ok).toBe(true);
    if (cloned.ok) {
      const first = cloned.data.slides[0]?.elements[0];
      expect(first?.type).toBe('shape');
      if (first?.type === 'shape') {
        expect(first.fillColor).toBe('#1D5CD7');
        expect(first.fillOpacity).toBe(0.5);
      }
    }
  });
});
