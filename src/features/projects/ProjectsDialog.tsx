import { Copy, FolderOpen, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { BoardType } from '../../core/model';
import { listAllProjectSummaries, type ProjectSummary } from '../../core/persistence/db';
import { Button, Dialog } from '../../shared/ui';
import { cn } from '../../shared/utils/cn';
import { BoardTypePickerDialog } from './BoardTypePickerDialog';

export interface ProjectsDialogProps {
  open: boolean;
  currentProjectId: string;
  readOnly?: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectProject: (projectId: string) => Promise<void>;
  onCreateNew: (boardType: BoardType) => Promise<void>;
  onDuplicateCurrent: () => Promise<void>;
  onDeleteProject: (projectId: string) => Promise<void>;
}

function formatUpdated(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function ProjectsDialog({
  open,
  currentProjectId,
  readOnly = false,
  onOpenChange,
  onSelectProject,
  onCreateNew,
  onDuplicateCurrent,
  onDeleteProject,
}: ProjectsDialogProps) {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const refresh = async () => {
    setLoading(true);
    try {
      const list = await listAllProjectSummaries();
      setProjects(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    let active = true;
    void listAllProjectSummaries().then((list) => {
      if (active) setProjects(list);
    });
    return () => {
      active = false;
    };
  }, [open]);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setConfirmDeleteId(null);
        onOpenChange(next);
      }}
      title="Your boards"
      description="All boards are saved on this device."
      className="max-w-xl"
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            disabled={readOnly}
            onClick={() => setPickerOpen(true)}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New board</span>
          </Button>
          <Button
            variant="secondary"
            disabled={readOnly}
            onClick={async () => {
              await onDuplicateCurrent();
              await refresh();
            }}
          >
            <Copy className="h-4 w-4" aria-hidden="true" />
            <span>Duplicate current</span>
          </Button>
        </div>

        <div className="max-h-80 overflow-y-auto pr-1">
          {loading && projects.length === 0 ? (
            <p className="py-4 text-sm text-ink-muted">Loading boards…</p>
          ) : projects.length === 0 ? (
            <p className="py-4 text-sm text-ink-muted">No saved boards yet.</p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {projects.map((proj) => {
                const isCurrent = proj.id === currentProjectId;
                const confirming = confirmDeleteId === proj.id;
                return (
                  <li
                    key={proj.id}
                    className={cn(
                      'flex flex-wrap items-center justify-between gap-2 rounded-md border p-3',
                      isCurrent
                        ? 'border-accent bg-accent-soft/60'
                        : 'border-border bg-surface',
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="m-0 flex items-center gap-2 text-base font-bold text-ink">
                        <span className="truncate">{proj.name}</span>
                        {isCurrent ? (
                          <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-xs text-on-accent">
                            Open
                          </span>
                        ) : null}
                      </p>
                      <p className="m-0 text-xs text-ink-muted">
                        {proj.pageCount} {proj.pageCount === 1 ? 'page' : 'pages'} ·{' '}
                        {formatUpdated(proj.updatedAt)}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {confirming ? (
                        <>
                          <Button
                            variant="danger"
                            onClick={async () => {
                              await onDeleteProject(proj.id);
                              setConfirmDeleteId(null);
                              await refresh();
                            }}
                          >
                            Confirm delete
                          </Button>
                          <Button
                            variant="secondary"
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Cancel
                          </Button>
                        </>
                      ) : (
                        <>
                          {!isCurrent ? (
                            <Button
                              variant="secondary"
                              onClick={async () => {
                                await onSelectProject(proj.id);
                                onOpenChange(false);
                              }}
                            >
                              <FolderOpen className="h-4 w-4" aria-hidden="true" />
                              <span>Open</span>
                            </Button>
                          ) : null}
                          <button
                            type="button"
                            aria-label={`Delete board ${proj.name}`}
                            disabled={readOnly || projects.length <= 1}
                            onClick={() => setConfirmDeleteId(proj.id)}
                            className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-md text-ink-muted hover:bg-danger-soft hover:text-danger disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
      <BoardTypePickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onSelect={async (bt) => {
          setPickerOpen(false);
          await onCreateNew(bt);
          onOpenChange(false);
        }}
      />
    </Dialog>
  );
}
