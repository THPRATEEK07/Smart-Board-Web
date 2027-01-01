import { FolderPlus, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createDefaultProject } from '../core/model';
import {
  listAllProjectSummaries,
  loadProjectDocumentById,
  saveFullDocument,
  type ProjectSummary,
} from '../core/persistence/db';
import { Button, Dialog } from '../shared/ui';
import { convertResolvedSlidesToSmartboard } from './layoutEngine';
import type { ResolvedSlide } from './types';

export interface OpenInBoardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deckTitle: string;
  resolvedSlides: readonly ResolvedSlide[];
}

function goToBoard(projectId: string) {
  try {
    window.sessionStorage.setItem('sb_open_project_id', projectId);
  } catch {
    // Ignore storage limits
  }
  window.location.href = `${import.meta.env.BASE_URL}board/`;
}

async function appendSlidesToExistingProject(
  projectId: string,
  resolvedSlides: readonly ResolvedSlide[],
): Promise<boolean> {
  const loaded = await loadProjectDocumentById(projectId);
  if (loaded.status !== 'ok') return false;
  const addedSlides = convertResolvedSlidesToSmartboard(resolvedSlides);
  await saveFullDocument({
    project: {
      ...loaded.document.project,
      slideIds: [
        ...loaded.document.project.slideIds,
        ...addedSlides.map((s) => s.id),
      ],
      updatedAt: Date.now(),
    },
    slides: [...loaded.document.slides, ...addedSlides],
  });
  return true;
}

export function OpenInBoardDialog({
  open,
  onOpenChange,
  deckTitle,
  resolvedSlides,
}: OpenInBoardDialogProps) {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void listAllProjectSummaries()
      .then((list) => {
        if (active) setProjects(list);
      })
      .catch(() => {
        if (active) setProjects([]);
      });
    return () => {
      active = false;
    };
  }, [open]);

  const handleOpenAsNew = async () => {
    setBusy(true);
    setError(null);
    try {
      const smartSlides = convertResolvedSlidesToSmartboard(resolvedSlides);
      const doc = createDefaultProject(deckTitle.trim() || 'New slides');
      doc.slides = smartSlides;
      doc.project.slideIds = smartSlides.map((s) => s.id);
      await saveFullDocument(doc);
      goToBoard(doc.project.id);
    } catch {
      setError('Could not save the new board on this device. Please try again.');
      setBusy(false);
    }
  };

  const handleAppendToExisting = async (projectId: string) => {
    setBusy(true);
    setError(null);
    try {
      const ok = await appendSlidesToExistingProject(projectId, resolvedSlides);
      if (!ok) {
        setError('Could not open that board. Try opening it as a new board instead.');
        setBusy(false);
        return;
      }
      goToBoard(projectId);
    } catch {
      setError('Could not add slides to that board. Please try again.');
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Open in Smartboard"
      description={`Add all ${resolvedSlides.length} ${resolvedSlides.length === 1 ? 'slide' : 'slides'} as editable text, shapes, and images. Existing work is never overwritten.`}
      className="max-w-lg"
    >
      <div className="flex flex-col gap-4">
        <Button
          variant="primary"
          disabled={busy}
          data-testid="open-as-new-board-btn"
          onClick={() => void handleOpenAsNew()}
          className="min-h-14 w-full text-base"
        >
          <Plus className="h-5 w-5" aria-hidden="true" />
          <span>Open as a new board</span>
        </Button>

        {projects.length > 0 ? (
          <div className="flex flex-col gap-2 border-t border-border pt-3">
            <p className="m-0 text-sm font-bold text-ink">Or add to the end of an existing board</p>
            <ul className="m-0 flex max-h-56 list-none flex-col gap-1.5 overflow-y-auto p-0">
              {projects.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleAppendToExisting(p.id)}
                    className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3.5 text-left hover:border-accent hover:bg-accent-soft"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <FolderPlus className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                      <span className="truncate text-sm font-bold text-ink">{p.name}</span>
                    </span>
                    <span className="shrink-0 text-xs text-ink-muted">
                      {p.pageCount} {p.pageCount === 1 ? 'page' : 'pages'}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="m-0 rounded-md bg-danger-soft px-3 py-2 text-sm font-bold text-danger">
            {error}
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}
