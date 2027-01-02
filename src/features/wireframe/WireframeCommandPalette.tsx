import { Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Dialog } from '../../shared/ui';

export interface WireframeCommand {
  id: string;
  label: string;
  group: string;
  keywords?: string;
  run: () => void;
}

export interface WireframeCommandPaletteProps {
  open: boolean;
  commands: readonly WireframeCommand[];
  onOpenChange: (open: boolean) => void;
}

export function WireframeCommandPalette({
  open,
  commands,
  onOpenChange,
}: WireframeCommandPaletteProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    window.requestAnimationFrame(() => inputRef.current?.focus());
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands.slice(0, 32);
    return commands.filter((c) =>
      `${c.label} ${c.group} ${c.keywords ?? ''}`.toLowerCase().includes(q),
    );
  }, [commands, query]);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setQuery('');
        onOpenChange(next);
      }}
      title="Quick command search"
      description="Type to find any screen, block, alignment tool, or shortcut."
      className="max-w-lg"
    >
      <div className="flex flex-col gap-2.5">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-ink-muted"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="search"
            data-testid="wf-cmd-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && filtered[0]) {
                e.preventDefault();
                filtered[0].run();
                setQuery('');
                onOpenChange(false);
              }
            }}
            placeholder="e.g. login screen, repeat, align left, find…"
            className="min-h-10 w-full rounded-lg border border-border bg-surface-muted/40 py-2 pr-3 pl-9 text-sm text-ink outline-none focus:border-accent"
          />
        </div>

        <ul className="m-0 flex max-h-72 list-none flex-col gap-1 overflow-y-auto p-0 pr-1">
          {filtered.length === 0 ? (
            <li className="py-6 text-center text-sm text-ink-muted">
              No matching commands.
            </li>
          ) : (
            filtered.map((cmd) => (
              <li key={cmd.id}>
                <button
                  type="button"
                  data-testid={`wf-cmd-${cmd.id}`}
                  onClick={() => {
                    cmd.run();
                    setQuery('');
                    onOpenChange(false);
                  }}
                  className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm text-ink hover:bg-accent-soft hover:text-accent"
                >
                  <span className="font-bold">{cmd.label}</span>
                  <span className="shrink-0 rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-bold text-ink-muted">
                    {cmd.group}
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </Dialog>
  );
}
