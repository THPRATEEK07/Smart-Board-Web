import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useToolStore } from '../../core/store';
import { PresentationBar } from './PresentationBar';

describe('PresentationBar', () => {
  it('shows page counter, navigates, switches tools, and exits', async () => {
    const user = userEvent.setup();
    const onPrev = vi.fn();
    const onNext = vi.fn();
    const onExit = vi.fn();
    useToolStore.setState({ activeTool: 'pen' });

    render(
      <PresentationBar
        currentIndex={0}
        totalPages={2}
        onPrev={onPrev}
        onNext={onNext}
        onExit={onExit}
      />,
    );

    expect(screen.getByTestId('present-page-count')).toHaveTextContent('1 / 2');
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Next page' }));
    expect(onNext).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Eraser' }));
    expect(useToolStore.getState().activeTool).toBe('eraser');

    await user.click(screen.getByRole('button', { name: 'Exit presentation' }));
    expect(onExit).toHaveBeenCalledTimes(1);
  });
});
