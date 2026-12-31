import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Pen } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { Sheet } from './Sheet';
import { Toast } from './Toast';
import { ToolButton } from './ToolButton';

describe('Base UI components', () => {
  it('Button handles clicks and respects disabled state', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const { rerender } = render(
      <Button variant="primary" onClick={onClick}>
        Add page
      </Button>,
    );

    const button = screen.getByRole('button', { name: 'Add page' });
    await user.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <Button variant="primary" onClick={onClick} disabled>
        Add page
      </Button>,
    );
    expect(button).toBeDisabled();
    await user.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('Button supports asChild rendering', () => {
    render(
      <Button asChild>
        <a href="#board">Go to board</a>
      </Button>,
    );
    expect(screen.getByRole('link', { name: 'Go to board' })).toBeInTheDocument();
  });

  it('ToolButton shows label and unmistakable pressed state', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const { rerender } = render(
      <ToolButton icon={<Pen />} label="Pen" active={false} onClick={onClick} />,
    );

    const tool = screen.getByRole('button', { name: 'Pen' });
    expect(tool).toHaveAttribute('aria-pressed', 'false');
    expect(tool).toHaveAttribute('data-active', 'false');

    await user.click(tool);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(<ToolButton icon={<Pen />} label="Pen" active onClick={onClick} />);
    expect(tool).toHaveAttribute('aria-pressed', 'true');
    expect(tool).toHaveAttribute('data-active', 'true');
  });

  it('Dialog opens, shows title and description, and closes via button or Escape', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <Dialog
        open
        onOpenChange={onOpenChange}
        title="Delete project?"
        description="This cannot be undone."
      >
        <p>Confirm details</p>
      </Dialog>,
    );

    expect(screen.getByRole('dialog', { name: 'Delete project?' })).toBeInTheDocument();
    expect(screen.getByText('This cannot be undone.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);

    await user.keyboard('{Escape}');
    expect(onOpenChange).toHaveBeenCalledTimes(2);
  });

  it('Sheet renders with chosen side and closes cleanly', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <Sheet open onOpenChange={onOpenChange} title="Pages" side="bottom">
        <p>Page list</p>
      </Sheet>,
    );

    const dialog = screen.getByRole('dialog', { name: 'Pages' });
    expect(dialog).toHaveAttribute('data-side', 'bottom');

    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('Toast announces message and calls action and dismiss callbacks', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    const onDismiss = vi.fn();
    render(
      <Toast
        message="Page deleted."
        actionLabel="Undo"
        onAction={onAction}
        onDismiss={onDismiss}
      />,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Page deleted.');
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onAction).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Dismiss message' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
