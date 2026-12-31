import {
  ChevronLeft,
  ChevronRight,
  Layers,
  MoveHorizontal,
  SlidersHorizontal,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { LayoutMode } from '../shared/hooks/useLayoutMode';
import { Button, Sheet } from '../shared/ui';
import { cn } from '../shared/utils/cn';

export type TabletDockSide = 'left' | 'right' | 'bottom';

export interface AppShellProps {
  layout: LayoutMode;
  topBarLeft?: ReactNode;
  topBarRight?: ReactNode;
  pagesPanel?: ReactNode;
  toolbar?: ReactNode;
  propertiesPanel?: ReactNode;
  board: ReactNode;
  statusBanner?: ReactNode;
  pagesSheetOpen?: boolean;
  onPagesSheetOpenChange?: (open: boolean) => void;
  propertiesSheetOpen?: boolean;
  onPropertiesSheetOpenChange?: (open: boolean) => void;
}

const NEXT_DOCK_SIDE: Record<TabletDockSide, TabletDockSide> = {
  left: 'right',
  right: 'bottom',
  bottom: 'left',
};

const DOCK_LABEL: Record<TabletDockSide, string> = {
  left: 'Move toolbar right',
  right: 'Move toolbar bottom',
  bottom: 'Move toolbar left',
};

export function AppShell({
  layout,
  topBarLeft,
  topBarRight,
  pagesPanel,
  toolbar,
  propertiesPanel,
  board,
  statusBanner,
  pagesSheetOpen: controlledPagesOpen,
  onPagesSheetOpenChange,
  propertiesSheetOpen: controlledPropsOpen,
  onPropertiesSheetOpenChange,
}: AppShellProps) {
  const [internalPagesOpen, setInternalPagesOpen] = useState(false);
  const [internalPropsOpen, setInternalPropsOpen] = useState(false);
  const [desktopPropsOpen, setDesktopPropsOpen] = useState(true);
  const [tabletDock, setTabletDock] = useState<TabletDockSide>('left');

  const pagesOpen = controlledPagesOpen ?? internalPagesOpen;
  const setPagesOpen = onPagesSheetOpenChange ?? setInternalPagesOpen;
  const propsOpen = controlledPropsOpen ?? internalPropsOpen;
  const setPropsOpen = onPropertiesSheetOpenChange ?? setInternalPropsOpen;

  return (
    <div
      data-layout={layout}
      className="flex h-dvh w-full flex-col overflow-hidden bg-canvas-surround text-ink"
    >
      <header
        className={cn(
          'flex min-h-14 shrink-0 items-center justify-between gap-2 border-b border-border bg-surface px-3',
          'pt-[env(safe-area-inset-top)]',
        )}
        style={{ zIndex: 'var(--sb-z-topbar)' }}
      >
        <div className="flex min-w-0 items-center gap-2">
          {layout !== 'desktop' && pagesPanel ? (
            <Button
              variant="ghost"
              aria-label="Pages"
              onClick={() => setPagesOpen(true)}
              className="px-3"
            >
              <Layers className="h-5 w-5" aria-hidden="true" />
              {layout === 'tablet' ? <span>Pages</span> : null}
            </Button>
          ) : null}
          {topBarLeft}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {topBarRight}
          {layout === 'tablet' && propertiesPanel ? (
            <Button
              variant="secondary"
              aria-expanded={propsOpen}
              onClick={() => setPropsOpen(!propsOpen)}
              className="px-3"
            >
              <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
              <span>Options</span>
            </Button>
          ) : null}
          {layout === 'phone' && propertiesPanel ? (
            <Button
              variant="ghost"
              aria-label="Options"
              onClick={() => setPropsOpen(true)}
              className="px-3"
            >
              <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
            </Button>
          ) : null}
          {layout === 'desktop' && propertiesPanel ? (
            <Button
              variant="ghost"
              aria-expanded={desktopPropsOpen}
              aria-label={
                desktopPropsOpen ? 'Hide options panel' : 'Show options panel'
              }
              onClick={() => setDesktopPropsOpen((open) => !open)}
              className="px-2"
            >
              {desktopPropsOpen ? (
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              ) : (
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              )}
              <span>Options</span>
            </Button>
          ) : null}
        </div>
      </header>

      {statusBanner}

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {layout === 'desktop' && pagesPanel ? (
          <aside
            aria-label="Pages"
            className="flex w-52 shrink-0 flex-col border-r border-border bg-surface p-3"
          >
            {pagesPanel}
          </aside>
        ) : null}

        {layout === 'desktop' && toolbar ? (
          <nav
            aria-label="Drawing tools"
            className="flex w-20 shrink-0 flex-col items-center gap-2 overflow-y-auto border-r border-border bg-surface p-2"
            style={{ zIndex: 'var(--sb-z-toolbar)' }}
          >
            {toolbar}
          </nav>
        ) : null}

        <main className="relative min-h-0 min-w-0 flex-1 overflow-hidden">
          {board}

          {layout === 'tablet' && toolbar ? (
            <nav
              aria-label="Drawing tools"
              data-dock={tabletDock}
              className={cn(
                'absolute flex gap-1 rounded-lg border border-border bg-surface p-2 shadow-md',
                tabletDock === 'left' && 'top-1/2 left-3 -translate-y-1/2 flex-col',
                tabletDock === 'right' && 'top-1/2 right-3 -translate-y-1/2 flex-col',
                tabletDock === 'bottom' &&
                  'bottom-3 left-1/2 -translate-x-1/2 flex-row items-center',
              )}
              style={{ zIndex: 'var(--sb-z-toolbar)' }}
            >
              {toolbar}
              <button
                type="button"
                aria-label={DOCK_LABEL[tabletDock]}
                title={DOCK_LABEL[tabletDock]}
                onClick={() => setTabletDock((side) => NEXT_DOCK_SIDE[side])}
                className={cn(
                  'inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-md',
                  'border border-transparent text-ink-muted hover:bg-surface-hover hover:text-ink',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
                )}
              >
                <MoveHorizontal className="h-5 w-5" aria-hidden="true" />
              </button>
            </nav>
          ) : null}

          {layout === 'tablet' && propertiesPanel && propsOpen ? (
            <section
              aria-label="Tool options"
              className="absolute top-3 right-3 max-h-[calc(100%-1.5rem)] w-72 overflow-y-auto rounded-lg border border-border bg-surface p-4 shadow-lg"
              style={{ zIndex: 'var(--sb-z-sheet)' }}
            >
              {propertiesPanel}
            </section>
          ) : null}
        </main>

        {layout === 'desktop' && propertiesPanel && desktopPropsOpen ? (
          <aside
            aria-label="Tool options"
            className="flex w-64 shrink-0 flex-col gap-4 overflow-y-auto border-l border-border bg-surface p-4"
          >
            {propertiesPanel}
          </aside>
        ) : null}
      </div>

      {layout === 'phone' && toolbar ? (
        <nav
          aria-label="Drawing tools"
          className={cn(
            'flex shrink-0 items-center justify-around gap-1 border-t border-border bg-surface px-2 py-1',
            'pb-[max(0.25rem,env(safe-area-inset-bottom))]',
          )}
          style={{ zIndex: 'var(--sb-z-toolbar)' }}
        >
          {toolbar}
        </nav>
      ) : null}

      {layout !== 'desktop' && pagesPanel ? (
        <Sheet
          open={pagesOpen}
          onOpenChange={setPagesOpen}
          title="Pages"
          side={layout === 'tablet' ? 'left' : 'bottom'}
        >
          {pagesPanel}
        </Sheet>
      ) : null}

      {layout === 'phone' && propertiesPanel ? (
        <Sheet
          open={propsOpen}
          onOpenChange={setPropsOpen}
          title="Options"
          side="bottom"
        >
          {propertiesPanel}
        </Sheet>
      ) : null}
    </div>
  );
}
