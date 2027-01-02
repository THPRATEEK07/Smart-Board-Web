import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultProject } from '../../core/model';
import { useDocumentStore, useToolStore } from '../../core/store';
import { FloatingControlBar } from './FloatingControlBar';

describe('FloatingControlBar', () => {
  beforeEach(() => {
    useDocumentStore.getState().loadDocument(createDefaultProject('Bar test'));
    useToolStore.setState({ activeTool: 'pen', color: '#1B2028', strokeWidth: 12 });
  });

  it('opens Pen popup, closes when picking an option, docks left/right, and hides/shows', async () => {
    const user = userEvent.setup();
    const slideId = useDocumentStore.getState().activeSlideId;
    render(
      <FloatingControlBar
        slideId={slideId}
        backgroundColor="#FFFFFF"
        elementCount={0}
        currentIndex={0}
        totalPages={1}
        isPhone={false}
        isPresenting={false}
        onOpenPages={vi.fn()}
        onPrevPage={vi.fn()}
        onNextPage={vi.fn()}
      />,
    );

    // Open Pen popup by tapping active Pen button, pick Thick (12) preset, then pick a colour -> closes popup!
    await user.click(screen.getByRole('button', { name: 'Pen' }));
    expect(screen.getByTestId('tool-options-popup')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Thick (12)' }));
    expect(useToolStore.getState().strokeWidth).toBe(12);
    await user.click(screen.getByRole('button', { name: 'Blue' }));
    expect(screen.queryByTestId('tool-options-popup')).not.toBeInTheDocument();

    // Dock left / right
    const wrapper = screen.getByTestId('floating-control-bar').parentElement;
    await user.click(screen.getByRole('button', { name: 'Move bar left' }));
    expect(wrapper).toHaveAttribute('data-dock', 'left');
    await user.click(screen.getByRole('button', { name: 'Move bar right' }));
    expect(wrapper).toHaveAttribute('data-dock', 'center');

    // Hide & show handle
    await user.click(screen.getByRole('button', { name: 'Hide toolbar' }));
    expect(screen.queryByTestId('floating-control-bar')).not.toBeInTheDocument();
    await user.click(screen.getByTestId('show-toolbar-handle'));
    expect(screen.getByTestId('floating-control-bar')).toBeInTheDocument();
  });

  it('shows 5 main items on phone including More', async () => {
    const user = userEvent.setup();
    const onOpenMore = vi.fn();
    render(
      <FloatingControlBar
        slideId={useDocumentStore.getState().activeSlideId}
        backgroundColor="#FFFFFF"
        elementCount={0}
        currentIndex={0}
        totalPages={1}
        isPhone
        isPresenting={false}
        onOpenPages={vi.fn()}
        onPrevPage={vi.fn()}
        onNextPage={vi.fn()}
        onAddShape={vi.fn()}
        onOpenMore={onOpenMore}
      />,
    );

    const buttons = screen.getByTestId('floating-control-bar').querySelectorAll('button');
    expect(buttons).toHaveLength(5);
    await user.click(screen.getByRole('button', { name: 'More' }));
    expect(onOpenMore).toHaveBeenCalledTimes(1);
  });
});
