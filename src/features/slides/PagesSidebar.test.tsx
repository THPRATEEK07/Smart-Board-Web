import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultProject, type Slide } from '../../core/model';
import { useDocumentStore } from '../../core/store';
import { DARK_FALLBACK_INK, LIGHT_FALLBACK_INK } from '../../shared/tokens/contrast';
import { PagesSidebar } from './PagesSidebar';
import { SlideThumbnail } from './SlideThumbnail';

describe('PagesSidebar and SlideThumbnail', () => {
  beforeEach(() => {
    useDocumentStore.getState().loadDocument(createDefaultProject('Pages test'));
  });

  it('adds pages, disables deleting the last page, and triggers delete callback', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    render(<PagesSidebar onDeleteSlide={onDelete} />);

    expect(screen.getByRole('button', { name: 'Delete page 1' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Add page' }));
    expect(useDocumentStore.getState().project.slideIds).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Open page 2' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    const deletePage2 = screen.getByRole('button', { name: 'Delete page 2' });
    expect(deletePage2).not.toBeDisabled();
    await user.click(deletePage2);
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('renders high-contrast strokes in thumbnails when ink matches page background', () => {
    const blackOnBlack: Slide = {
      id: 's-black',
      width: 1920,
      height: 1080,
      background: { type: 'solid', color: '#17191C' },
      elements: [
        {
          id: 'st-1',
          type: 'stroke',
          tool: 'pen',
          x: 0,
          y: 0,
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          opacity: 1,
          color: '#1B2028',
          width: 12,
          points: [
            { x: 100, y: 100, pressure: 0.5 },
            { x: 300, y: 200, pressure: 0.5 },
          ],
        },
      ],
    };

    const { container, rerender } = render(<SlideThumbnail slide={blackOnBlack} />);
    expect(container.querySelector('path')).toHaveAttribute('fill', LIGHT_FALLBACK_INK);

    const firstElement = blackOnBlack.elements[0];
    if (!firstElement || firstElement.type !== 'stroke') {
      throw new Error('Expected sample stroke');
    }
    const whiteOnWhite: Slide = {
      ...blackOnBlack,
      id: 's-white',
      background: { type: 'solid', color: '#FFFFFF' },
      elements: [{ ...firstElement, color: '#FFFFFF' }],
    };
    rerender(<SlideThumbnail slide={whiteOnWhite} />);
    expect(container.querySelector('path')).toHaveAttribute('fill', DARK_FALLBACK_INK);
  });
});
