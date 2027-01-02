import { Check, Code2, Copy, Download, FileJson, FileText, Image as ImageIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { WireframeScene } from '../../core/model';
import { Button, Dialog } from '../../shared/ui';
import {
  downloadTextFile,
  exportWireframePdfFile,
  exportWireframePngFile,
  exportWireframeSvgFile,
  generateReactTailwindCode,
} from './wireframeExports';

export interface WireframeExportDialogProps {
  open: boolean;
  projectName: string;
  scene: WireframeScene;
  selectedFrameId: string | null;
  onOpenChange: (open: boolean) => void;
  onExportProjectJson: () => void;
}

export function WireframeExportDialog({
  open,
  projectName,
  scene,
  selectedFrameId,
  onOpenChange,
  onExportProjectJson,
}: WireframeExportDialogProps) {
  const frames = useMemo(
    () => scene.nodes.filter((n) => n.kind === 'frame' && !n.hidden),
    [scene.nodes],
  );
  const [tab, setTab] = useState<'files' | 'code'>('files');
  const [scope, setScope] = useState<string>(() => selectedFrameId ?? 'all');
  const [codeFrameId, setCodeFrameId] = useState<string>(
    () => selectedFrameId ?? frames[0]?.id ?? '',
  );
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const effectiveScopeFrame = scope === 'all' ? null : scope;
  const effectiveCodeFrame =
    frames.some((f) => f.id === codeFrameId) ? codeFrameId : (frames[0]?.id ?? '');

  const generatedCode = useMemo(
    () => (effectiveCodeFrame ? generateReactTailwindCode(scene, effectiveCodeFrame) : ''),
    [effectiveCodeFrame, scene],
  );

  const runExport = async (label: string, fn: () => Promise<void> | void) => {
    setBusy(true);
    setStatus(null);
    try {
      await fn();
      setStatus(`${label} downloaded.`);
    } catch {
      setStatus(`Could not export ${label}. Please try again.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setScope(selectedFrameId ?? 'all');
          setCodeFrameId(selectedFrameId ?? frames[0]?.id ?? '');
          setStatus(null);
          setCopied(false);
        }
        onOpenChange(next);
      }}
      title="Export & handoff"
      description="Download images, PDFs, a project file, or starter React + Tailwind code."
      className="max-w-2xl"
    >
      <div className="flex flex-col gap-3">
        <div className="flex gap-1 rounded-lg bg-surface-muted p-1" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'files'}
            data-testid="wf-export-tab-files"
            onClick={() => setTab('files')}
            className={`min-h-9 flex-1 cursor-pointer rounded-md text-sm font-bold ${
              tab === 'files' ? 'bg-surface text-accent shadow-xs' : 'text-ink-muted'
            }`}
          >
            Export files
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'code'}
            data-testid="wf-export-tab-code"
            onClick={() => setTab('code')}
            className={`inline-flex min-h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md text-sm font-bold ${
              tab === 'code' ? 'bg-surface text-accent shadow-xs' : 'text-ink-muted'
            }`}
          >
            <Code2 className="h-4 w-4" aria-hidden="true" />
            <span>React + Tailwind</span>
          </button>
        </div>

        {tab === 'files' ? (
          <div className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-xs font-bold text-ink-muted">
              What to export
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value)}
                className="rounded-md border border-border bg-surface px-2.5 py-2 text-sm text-ink"
              >
                <option value="all">All screens &amp; content</option>
                {frames.map((f) => (
                  <option key={f.id} value={f.id}>
                    Screen: {f.text || f.name} ({Math.round(f.width)}×{Math.round(f.height)})
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Button
                variant="secondary"
                disabled={busy}
                data-testid="wf-export-png"
                className="justify-start"
                onClick={() =>
                  void runExport('PNG', () =>
                    exportWireframePngFile(scene, projectName, effectiveScopeFrame),
                  )
                }
              >
                <ImageIcon className="h-4 w-4" aria-hidden="true" />
                <span>Download PNG image</span>
              </Button>
              <Button
                variant="secondary"
                disabled={busy}
                data-testid="wf-export-svg"
                className="justify-start"
                onClick={() =>
                  void runExport('SVG', () =>
                    exportWireframeSvgFile(scene, projectName, effectiveScopeFrame),
                  )
                }
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Download SVG vector</span>
              </Button>
              <Button
                variant="secondary"
                disabled={busy}
                data-testid="wf-export-pdf"
                className="justify-start"
                onClick={() =>
                  void runExport('PDF', () =>
                    exportWireframePdfFile(scene, projectName, effectiveScopeFrame),
                  )
                }
              >
                <FileText className="h-4 w-4" aria-hidden="true" />
                <span>Download PDF document</span>
              </Button>
              <Button
                variant="secondary"
                disabled={busy}
                data-testid="wf-export-json"
                className="justify-start"
                onClick={() =>
                  void runExport('Project file', () => onExportProjectJson())
                }
              >
                <FileJson className="h-4 w-4" aria-hidden="true" />
                <span>Download project file (.json)</span>
              </Button>
            </div>
            {status ? (
              <p role="status" className="m-0 text-xs font-bold text-accent">
                {status}
              </p>
            ) : null}
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            <div
              data-testid="wf-code-disclaimer"
              className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900"
            >
              Starting point only — review layout, accessibility, state, and responsive classes before shipping.
            </div>

            {frames.length === 0 ? (
              <p className="py-6 text-center text-sm text-ink-muted">
                Add a Phone, Tablet, or Laptop frame first to generate React + Tailwind starter code.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <select
                    aria-label="Choose frame for code"
                    value={effectiveCodeFrame}
                    onChange={(e) => setCodeFrameId(e.target.value)}
                    className="min-h-9 flex-1 rounded-md border border-border bg-surface px-2.5 text-sm text-ink"
                  >
                    {frames.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.text || f.name} ({Math.round(f.width)}×{Math.round(f.height)})
                      </option>
                    ))}
                  </select>
                  <Button
                    variant="secondary"
                    className="min-h-9 text-xs"
                    onClick={async () => {
                      await navigator.clipboard?.writeText(generatedCode);
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 1800);
                    }}
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy code'}</span>
                  </Button>
                  <Button
                    variant="primary"
                    className="min-h-9 text-xs"
                    onClick={() =>
                      downloadTextFile(generatedCode, `${projectName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'screen'}.tsx`)
                    }
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download .tsx</span>
                  </Button>
                </div>

                <pre
                  data-testid="wf-code-preview"
                  className="m-0 max-h-72 overflow-auto rounded-lg border border-border bg-slate-950 p-3 text-xs leading-relaxed text-slate-100"
                >
                  <code>{generatedCode}</code>
                </pre>
              </>
            )}
          </div>
        )}
      </div>
    </Dialog>
  );
}
