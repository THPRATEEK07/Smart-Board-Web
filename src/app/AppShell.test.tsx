import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { getLayoutMode, isLandscapePhoneViewport } from '../shared/hooks/useLayoutMode';
import { AppShell } from './AppShell';

describe('AppShell layouts', () => {
  it('picks desktop, tablet, and phone breakpoints accurately (incl. landscape phones)', () => {
    expect(getLayoutMode(1440)).toBe('desktop');
    expect(getLayoutMode(1200)).toBe('desktop');
    expect(getLayoutMode(820)).toBe('tablet');
    expect(getLayoutMode(768)).toBe('tablet');
    expect(getLayoutMode(390)).toBe('phone');

    // Landscape phones -> phone
    expect(getLayoutMode(800, 360, true)).toBe('phone');
    expect(getLayoutMode(915, 412, true)).toBe('phone');
    expect(isLandscapePhoneViewport(800, 360, true)).toBe(true);
    expect(isLandscapePhoneViewport(915, 412, true)).toBe(true);

    // Real tablets & desktops stay unaffected!
    expect(getLayoutMode(1024, 768, true)).toBe('tablet');
    expect(getLayoutMode(820, 1180, true)).toBe('tablet');
    expect(getLayoutMode(1440, 900, false)).toBe('desktop');
    expect(isLandscapePhoneViewport(1024, 768, true)).toBe(false);
    expect(isLandscapePhoneViewport(390, 844, true)).toBe(false);
  });

  it('shows persistent sidebars on desktop and allows hiding options', async () => {
    const user = userEvent.setup();
    render(
      <AppShell
        layout="desktop"
        pagesPanel={<p>Page list</p>}
        toolbar={<p>Tools</p>}
        propertiesPanel={<p>Ink settings</p>}
        board={<p>Board</p>}
      />,
    );

    expect(screen.getByText('Page list')).toBeVisible();
    expect(screen.getByText('Ink settings')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Hide options panel' }));
    expect(screen.queryByText('Ink settings')).not.toBeInTheDocument();
  });

  it('cycles tablet floating toolbar dock side and opens pages drawer', async () => {
    const user = userEvent.setup();
    render(
      <AppShell
        layout="tablet"
        pagesPanel={<p>Tablet pages</p>}
        toolbar={<p>Tablet tools</p>}
        propertiesPanel={<p>Tablet options</p>}
        board={<p>Board</p>}
      />,
    );

    const toolbar = screen.getByRole('navigation', { name: 'Drawing tools' });
    expect(toolbar).toHaveAttribute('data-dock', 'left');

    await user.click(screen.getByRole('button', { name: 'Move toolbar right' }));
    expect(toolbar).toHaveAttribute('data-dock', 'right');

    await user.click(screen.getByRole('button', { name: 'Move toolbar bottom' }));
    expect(toolbar).toHaveAttribute('data-dock', 'bottom');

    await user.click(screen.getByRole('button', { name: 'Pages' }));
    expect(screen.getByRole('dialog', { name: 'Pages' })).toBeInTheDocument();
  });

  it('renders phone bottom sheets for pages and options', async () => {
    const user = userEvent.setup();
    render(
      <AppShell
        layout="phone"
        pagesPanel={<p>Phone pages</p>}
        toolbar={<p>Phone tools</p>}
        propertiesPanel={<p>Phone options</p>}
        board={<p>Board</p>}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Options' }));
    const sheet = screen.getByRole('dialog', { name: 'Options' });
    expect(sheet).toHaveAttribute('data-side', 'bottom');
  });
});
