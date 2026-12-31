import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ZoomControls } from './ZoomControls';
import { useViewportStore } from '../store';

describe('ZoomControls', () => {
  beforeEach(() => {
    useViewportStore.getState().setViewport({ scale: 1, offsetX: 0, offsetY: 0 });
  });

  it('displays current zoom percent and calls zoom/reset handlers', async () => {
    const user = userEvent.setup();
    const onZoomIn = vi.fn();
    const onZoomOut = vi.fn();
    const onResetScreen = vi.fn();

    render(
      <ZoomControls
        onZoomIn={onZoomIn}
        onZoomOut={onZoomOut}
        onResetScreen={onResetScreen}
      />,
    );

    expect(screen.getByTestId('zoom-percent')).toHaveTextContent('100%');
    await user.click(screen.getByRole('button', { name: 'Zoom in' }));
    await user.click(screen.getByRole('button', { name: 'Zoom out' }));
    await user.click(screen.getByRole('button', { name: 'Reset screen' }));

    expect(onZoomIn).toHaveBeenCalledTimes(1);
    expect(onZoomOut).toHaveBeenCalledTimes(1);
    expect(onResetScreen).toHaveBeenCalledTimes(1);
  });
});
