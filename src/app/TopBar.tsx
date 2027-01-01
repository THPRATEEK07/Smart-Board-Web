import { Calculator, Download, FolderOpen, HelpCircle, Menu, Play, Search } from 'lucide-react';
import { SaveStatusIndicator } from '../core/persistence/SaveStatus';
import type { SaveStatus } from '../core/persistence/useAutosave';
import { UndoRedoButtons } from '../features/tools/UndoRedoButtons';
import { Button } from '../shared/ui';
import { ProjectTitleInput } from './ProjectTitleInput';

export interface TopBarProps {
  isPhone: boolean;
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
  return (
    <header
      className="flex min-h-14 shrink-0 items-center justify-between gap-2 border-b border-border bg-surface px-3 pt-[env(safe-area-inset-top)]"
      style={{ zIndex: 'var(--sb-z-topbar)' }}
    >
      <div className="flex min-w-0 items-center gap-2">
        {isPhone ? (
          <>
            <Button
              variant="ghost"
              aria-label="Pages"
              onClick={onOpenPages}
              className="px-3"
            >
              <span>Pages</span>
            </Button>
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
