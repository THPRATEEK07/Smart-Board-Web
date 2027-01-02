import {
  ArrowRight,
  Copy,
  FileUp,
  FolderOpen,
  Pencil,
  Plus,
  Presentation,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { createDefaultProject, type BoardType } from '../core/model';
import { BoardTypePickerDialog } from '../features/projects/BoardTypePickerDialog';
import { dataUrlToBlob, saveImageAsset } from '../core/persistence/assets';
import { cloneAsNewProjectCopy, readBackupFile } from '../core/persistence/backup';
import {
  deleteProjectById,
  listAllProjectSummaries,
  loadProjectDocumentById,
  saveFullDocument,
  type ProjectSummary,
} from '../core/persistence/db';
import { Button } from '../shared/ui';
import { InstallButton } from '../shared/ui/InstallButton';

const BOARD_URL = `${import.meta.env.BASE_URL}board/`;

function openBoardWithId(projectId?: string) {
  try {
    if (projectId) {
      window.sessionStorage.setItem('sb_open_project_id', projectId);
    } else {
      window.sessionStorage.removeItem('sb_open_project_id');
    }
  } catch {
    // Ignore storage errors
  }
  window.location.href = BOARD_URL;
}

function formatDate(ts: number): string {
  try {
    return new Date(ts).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

async function renameStoredProject(projectId: string, trimmed: string) {
  const loaded = await loadProjectDocumentById(projectId);
  if (loaded.status === 'ok') {
    await saveFullDocument({
      project: { ...loaded.document.project, name: trimmed, updatedAt: Date.now() },
      slides: loaded.document.slides,
    });
  }
}

export function HomeLauncher() {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [statusMessage, setStatusMessage] = useState<{
    text: string;
    tone: 'info' | 'danger';
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);

  const refresh = async () => {
    try {
      setProjects(await listAllProjectSummaries());
    } catch {
      setProjects([]);
    }
  };

  useEffect(() => {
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
  }, []);

  const handleCreateNew = async (boardType: BoardType) => {
    setPickerOpen(false);
    setBusy(true);
    try {
      const title =
        boardType === 'wireframe'
          ? 'Untitled wireframe'
          : boardType === 'canvas'
            ? 'Untitled canvas'
            : 'Untitled lesson';
      const doc = createDefaultProject(title, boardType);
      await saveFullDocument(doc);
      openBoardWithId(doc.project.id);
    } finally {
      setBusy(false);
    }
  };

  const handleOpenBackup = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    setStatusMessage(null);
    try {
      const parsed = await readBackupFile(file);
      if (!parsed.ok) {
        setStatusMessage({ text: parsed.error, tone: 'danger' });
        return;
      }
      if (parsed.data.assets && parsed.data.assets.length > 0) {
        for (const asset of parsed.data.assets) {
          const blob = await dataUrlToBlob(asset.dataUrl);
          await saveImageAsset(blob, asset.mimeType, asset.id);
        }
      }
      await saveFullDocument({ project: parsed.data.project, slides: parsed.data.slides });
      openBoardWithId(parsed.data.project.id);
    } catch {
      setStatusMessage({
        text: 'Could not open that backup file. Please try again.',
        tone: 'danger',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleImportPdf = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    setStatusMessage({ text: 'Reading your PDF pages…', tone: 'info' });
    try {
      // Lazy-loaded ONLY when user actually imports a PDF from the home page.
      const { importPdfToSlides } = await import('../features/pdf/pdfImporter');
      const res = await importPdfToSlides(file, {
        onProgress: (p) =>
          setStatusMessage({
            text: `Importing PDF page ${p.currentPage} of ${p.totalPages}…`,
            tone: 'info',
          }),
      });
      if (!res.ok) {
        setStatusMessage({ text: res.error, tone: 'danger' });
        return;
      }
      const doc = createDefaultProject(file.name.replace(/\.pdf$/i, '') || 'PDF lesson');
      doc.slides = res.slides;
      doc.project.slideIds = res.slides.map((s) => s.id);
      await saveFullDocument(doc);
      openBoardWithId(doc.project.id);
    } catch {
      setStatusMessage({
        text: 'Could not import that PDF file. Please try again.',
        tone: 'danger',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRename = async (projectId: string) => {
    const trimmed = renameText.trim();
    if (!trimmed) {
      setRenamingId(null);
      return;
    }
    await renameStoredProject(projectId, trimmed);
    await refresh();
    setRenamingId(null);
  };

  const handleDuplicate = async (projectId: string) => {
    const loaded = await loadProjectDocumentById(projectId);
    if (loaded.status === 'ok') {
      const cloned = cloneAsNewProjectCopy(loaded.document);
      await saveFullDocument(cloned);
      await refresh();
    }
  };

  const handleDelete = async (projectId: string) => {
    await deleteProjectById(projectId);
    setConfirmDeleteId(null);
    await refresh();
  };

  const latest = projects[0] ?? null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button
          variant="primary"
          disabled={busy}
          onClick={() => setPickerOpen(true)}
          className="min-h-14 px-6 text-lg"
        >
          <Plus className="h-5 w-5" aria-hidden="true" />
          <span>Create new board</span>
        </Button>

        <Button
          variant="secondary"
          disabled={busy}
          data-testid="home-create-slides-btn"
          onClick={() => {
            window.location.href = `${import.meta.env.BASE_URL}slides/`;
          }}
          className="min-h-14 px-6 text-lg"
        >
          <Presentation className="h-5 w-5" aria-hidden="true" />
          <span>Create slides</span>
        </Button>

        {latest ? (
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => openBoardWithId(latest.id)}
            className="min-h-14 px-6 text-lg"
          >
            <span>Continue last board</span>
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </Button>
        ) : null}

        <InstallButton variant="secondary" className="min-h-14 px-5 text-base" />
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5">
        <Button
          variant="ghost"
          disabled={busy}
          onClick={() => pdfInputRef.current?.click()}
          className="border border-border bg-surface px-4"
        >
          <FileUp className="h-4 w-4" aria-hidden="true" />
          <span>Import PDF</span>
        </Button>
        <Button
          variant="ghost"
          disabled={busy}
          onClick={() => backupInputRef.current?.click()}
          className="border border-border bg-surface px-4"
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          <span>Open a backup</span>
        </Button>
        <input
          ref={pdfInputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => void handleImportPdf(e)}
        />
        <input
          ref={backupInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => void handleOpenBackup(e)}
        />
      </div>

      {statusMessage ? (
        <p
          role={statusMessage.tone === 'danger' ? 'alert' : 'status'}
          className={`mx-auto m-0 max-w-lg rounded-md border px-4 py-2 text-center text-sm font-bold ${
            statusMessage.tone === 'danger'
              ? 'border-danger/40 bg-danger-soft text-danger'
              : 'border-accent/30 bg-accent-soft text-accent'
          }`}
        >
          {statusMessage.text}
        </p>
      ) : null}

      <section
        id="my-boards"
        aria-label="My boards"
        className="mx-auto w-full max-w-3xl rounded-xl border border-border bg-surface p-5 text-left shadow-sm"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="m-0 text-xl font-bold text-ink">My boards</h2>
          <span className="text-sm text-ink-muted">
            {projects.length} {projects.length === 1 ? 'board' : 'boards'} on this device
          </span>
        </div>

        {projects.length === 0 ? (
          <p className="m-0 text-base text-ink-muted">
            No saved boards yet. Tap <strong>Create new board</strong> above to start
            teaching right away.
          </p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
            {projects.map((proj) => {
              const renaming = renamingId === proj.id;
              const confirming = confirmDeleteId === proj.id;
              return (
                <li
                  key={proj.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface-muted/60 p-3.5"
                >
                  <div className="min-w-0 flex-1">
                    {renaming ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          aria-label="New board name"
                          value={renameText}
                          onChange={(e) => setRenameText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void handleSaveRename(proj.id);
                            if (e.key === 'Escape') setRenamingId(null);
                          }}
                          className="min-h-10 min-w-44 flex-1 rounded-md border border-accent bg-surface px-2.5 text-base text-ink"
                        />
                        <Button
                          variant="primary"
                          onClick={() => void handleSaveRename(proj.id)}
                        >
                          Save
                        </Button>
                        <Button variant="secondary" onClick={() => setRenamingId(null)}>
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <>
                        <p className="m-0 truncate text-base font-bold text-ink">
                          {proj.name}
                        </p>
                        <p className="m-0 text-sm text-ink-muted">
                          {proj.pageCount} {proj.pageCount === 1 ? 'page' : 'pages'} ·{' '}
                          {formatDate(proj.updatedAt)}
                        </p>
                      </>
                    )}
                  </div>

                  {!renaming ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {confirming ? (
                        <>
                          <Button
                            variant="danger"
                            onClick={() => void handleDelete(proj.id)}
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
                          <Button
                            variant="primary"
                            onClick={() => openBoardWithId(proj.id)}
                          >
                            <FolderOpen className="h-4 w-4" aria-hidden="true" />
                            <span>Open</span>
                          </Button>
                          <button
                            type="button"
                            aria-label={`Rename ${proj.name}`}
                            title="Rename"
                            onClick={() => {
                              setRenamingId(proj.id);
                              setRenameText(proj.name);
                            }}
                            className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-md border border-border bg-surface text-ink hover:bg-surface-hover"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Duplicate ${proj.name}`}
                            title="Duplicate"
                            onClick={() => void handleDuplicate(proj.id)}
                            className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-md border border-border bg-surface text-ink hover:bg-surface-hover"
                          >
                            <Copy className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${proj.name}`}
                            title="Delete"
                            onClick={() => setConfirmDeleteId(proj.id)}
                            className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-md border border-border bg-surface text-ink-muted hover:bg-danger-soft hover:text-danger"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <BoardTypePickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onSelect={(bt) => void handleCreateNew(bt)}
      />
    </div>
  );
}
