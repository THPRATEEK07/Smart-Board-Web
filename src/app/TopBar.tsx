import {
  Calculator,
  ChevronLeft,
  ChevronRight,
  Download,
  FolderOpen,
  HelpCircle,
  Home,
  Menu,
  Play,
  Search,
} from 'lucide-react';
import { SaveStatusIndicator } from '../core/persistence/SaveStatus';
import type { SaveStatus } from '../core/persistence/useAutosave';
import { UndoRedoButtons } from '../features/tools/UndoRedoButtons';
import { Button } from '../shared/ui';
import { ProjectTitleInput } from './ProjectTitleInput';

export interface TopBarProps {
  isPhone: boolean;
  isLandscapePhone?: boolean;
  isCanvas?: boolean;
  currentIndex?: number;
  totalPages?: number;
  onPrevPage?: () => void;
  onNextPage?: () => void;
  activeSlideId: string;
  readOnly: boolean;
  saveStatus: SaveStatus;
  onDownloadBackup: () => void;
  onOpenProjects?: () => void;
  onOpenSearch?: () => void;
  onOpenMaths?: () => void;
  onOpenExport?: () => void;
  onOpenHelp?: () => void;
  onOpenPages: () => void;
  onOpenOptions: () => void;
  onEnterPresent: () => void;
}

export function TopBar({
  isPhone,
  isLandscapePhone = false,
  isCanvas = false,
  currentIndex = 0,
  totalPages = 1,
  onPrevPage,
  onNextPage,
  activeSlideId,
  readOnly,
  saveStatus,
  onDownloadBackup,
  onOpenProjects,
  onOpenSearch,
  onOpenMaths,
  onOpenExport,
  onOpenHelp,
  onOpenPages,
  onOpenOptions,
  onEnterPresent,
}: TopBarProps) {
  if (isLandscapePhone) {
    const iconBtn =
      'inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-ink hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-focus';
    return (
      <header
        data-testid="landscape-topbar"
        className="flex min-h-11 shrink-0 items-center justify-between gap-1 border-b border-border bg-surface pl-[max(0.375rem,env(safe-area-inset-left))] pr-[max(0.375rem,env(safe-area-inset-right))] pt-[env(safe-area-inset-top)]"
        style={{ zIndex: 'var(--sb-z-topbar)' }}
      >
        <div className="flex min-w-0 items-center gap-0.5">
          <a
            href={import.meta.env.BASE_URL}
            aria-label="Home"
            title="SKETORA home"
            className={iconBtn}
          >
            <Home className="h-5 w-5" aria-hidden="true" />
          </a>
          <UndoRedoButtons slideId={activeSlideId} compact readOnly={readOnly} />
        </div>

        {!isCanvas ? (
          <div
            role="group"
            aria-label="Page navigation"
            className="flex items-center gap-0.5"
          >
            <button
              type="button"
              aria-label="Previous page"
              disabled={currentIndex <= 0}
              onClick={onPrevPage}
              className={iconBtn}
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Pages"
              onClick={onOpenPages}
              data-testid="page-count"
              className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-md px-2 text-xs font-bold text-ink hover:bg-surface-hover"
            >
              {currentIndex + 1}/{totalPages}
            </button>
            <button
              type="button"
              aria-label="Next page"
              disabled={currentIndex >= totalPages - 1}
              onClick={onNextPage}
              className={iconBtn}
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <span className="text-xs font-bold text-ink-muted">Big canvas</span>
        )}

        <div className="flex shrink-0 items-center gap-1">
          <SaveStatusIndicator
            status={saveStatus}
            compact
            onDownloadBackup={onDownloadBackup}
          />
          <button
            type="button"
            aria-label="Present"
            onClick={onEnterPresent}
            className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1 rounded-md bg-accent px-2.5 text-xs font-bold text-on-accent hover:bg-accent-hover"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>Present</span>
          </button>
          <button
            type="button"
            aria-label="Menu"
            data-testid="landscape-menu-btn"
            onClick={onOpenOptions}
            className={iconBtn}
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </header>
    );
  }

  return (
    <header
      className="flex min-h-14 shrink-0 items-center justify-between gap-2 border-b border-border bg-surface px-3 pt-[env(safe-area-inset-top)]"
      style={{ zIndex: 'var(--sb-z-topbar)' }}
    >
      <div className="flex min-w-0 items-center gap-2">
        {isPhone ? (
          <>
            {!isCanvas ? (
              <Button
                variant="ghost"
                aria-label="Pages"
                onClick={onOpenPages}
                className="px-3"
              >
                <span>Pages</span>
              </Button>
            ) : (
              <a
                href={import.meta.env.BASE_URL}
                aria-label="SKETORA home"
                className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-md px-1.5 text-sm font-bold text-ink no-underline"
              >
                <img
                  src={`${import.meta.env.BASE_URL}favicon-32.png`}
                  alt="SKETORA"
                  className="h-7 w-7 rounded-sm"
                />
              </a>
            )}
            <UndoRedoButtons slideId={activeSlideId} compact readOnly={readOnly} />
          </>
        ) : (
          <>
            <a
              href={import.meta.env.BASE_URL}
              aria-label="SKETORA home"
              className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-md px-1.5 text-sm font-bold text-ink no-underline hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              <img
                src={`${import.meta.env.BASE_URL}favicon-32.png`}
                alt="SKETORA"
                className="h-7 w-7 rounded-sm"
              />
              <span className="hidden min-[900px]:inline">SKETORA</span>
            </a>
            {onOpenProjects ? (
              <Button
                variant="ghost"
                aria-label="Boards"
                onClick={onOpenProjects}
                className="px-2.5"
              >
                <FolderOpen className="h-5 w-5" aria-hidden="true" />
                <span>Boards</span>
              </Button>
            ) : null}
            <ProjectTitleInput readOnly={readOnly} />
          </>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <SaveStatusIndicator
          status={saveStatus}
          compact={isPhone}
          onDownloadBackup={onDownloadBackup}
        />
        {!isPhone && onOpenSearch ? (
          <Button
            variant="ghost"
            aria-label="Search"
            data-testid="topbar-search-btn"
            onClick={onOpenSearch}
            className="px-2.5"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>Search</span>
          </Button>
        ) : null}
        {!isPhone && onOpenMaths ? (
          <Button
            variant="ghost"
            aria-label="Maths"
            onClick={onOpenMaths}
            className="px-2.5"
          >
            <Calculator className="h-4 w-4" aria-hidden="true" />
            <span>Maths</span>
          </Button>
        ) : null}
        {!isPhone && onOpenExport ? (
          <Button
            variant="secondary"
            aria-label="Export"
            onClick={onOpenExport}
            className="px-3"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export</span>
          </Button>
        ) : null}
        {!isPhone && onOpenHelp ? (
          <Button
            variant="ghost"
            aria-label="Help"
            title="Help & shortcuts"
            onClick={onOpenHelp}
            className="min-w-12 px-2.5"
          >
            <HelpCircle className="h-5 w-5" aria-hidden="true" />
          </Button>
        ) : null}
        <Button
          variant="primary"
          aria-label="Present"
          onClick={onEnterPresent}
          className="px-3"
        >
          <Play className="h-5 w-5" aria-hidden="true" />
          {isPhone ? null : <span>Present</span>}
        </Button>
        {!isPhone ? (
          <Button
            variant="ghost"
            aria-label="Options"
            onClick={onOpenOptions}
            className="px-3"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
            <span>Options</span>
          </Button>
        ) : null}
      </div>
    </header>
  );
}
