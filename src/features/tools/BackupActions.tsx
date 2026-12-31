import { Download, FolderOpen } from 'lucide-react';
import { useRef, type ChangeEvent } from 'react';
import { Button } from '../../shared/ui';

export interface BackupActionsProps {
  readOnly?: boolean;
  onSaveCopy: () => void;
  onOpenCopyFile: (file: File) => void;
}

export function BackupActions({
  readOnly = false,
  onSaveCopy,
  onOpenCopyFile,
}: BackupActionsProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Reset so selecting the same file twice still fires onChange.
    event.target.value = '';
    if (file) {
      onOpenCopyFile(file);
    }
  };

  return (
    <section
      aria-label="Board backup"
      className="flex flex-col gap-2 border-t border-border pt-4"
    >
      <h2 className="m-0 text-base font-bold text-ink">Backup copy</h2>
      <Button variant="secondary" onClick={onSaveCopy} className="w-full">
        <Download className="h-5 w-5" aria-hidden="true" />
        <span>Save a copy</span>
      </Button>
      <Button
        variant="secondary"
        disabled={readOnly}
        onClick={() => inputRef.current?.click()}
        className="w-full"
      >
        <FolderOpen className="h-5 w-5" aria-hidden="true" />
        <span>Open a copy</span>
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept=".json,application/json"
        aria-label="Open backup file"
        data-testid="backup-file-input"
        onChange={handleFileChange}
        className="hidden"
      />
    </section>
  );
}
