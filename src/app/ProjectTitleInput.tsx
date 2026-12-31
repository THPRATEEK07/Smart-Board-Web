import { useState, type FormEvent } from 'react';
import { useDocumentStore } from '../core/store';
import { cn } from '../shared/utils/cn';

export interface ProjectTitleInputProps {
  compact?: boolean;
  readOnly?: boolean;
}

export function ProjectTitleInput({
  compact = false,
  readOnly = false,
}: ProjectTitleInputProps) {
  const projectName = useDocumentStore((state) => state.project.name);
  const renameProject = useDocumentStore((state) => state.renameProject);
  const [editingValue, setEditingValue] = useState<string | null>(null);

  const commit = () => {
    if (editingValue === null) return;
    const trimmed = editingValue.trim();
    setEditingValue(null);
    if (trimmed && trimmed !== projectName) {
      renameProject(trimmed);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    commit();
  };

  return (
    <form onSubmit={handleSubmit} className="min-w-0">
      <label htmlFor="project-title-input" className="sr-only">
        Board name
      </label>
      <input
        id="project-title-input"
        type="text"
        value={editingValue ?? projectName}
        readOnly={readOnly}
        maxLength={120}
        onFocus={() => {
          if (!readOnly) setEditingValue(projectName);
        }}
        onChange={(event) => {
          if (!readOnly) setEditingValue(event.target.value);
        }}
        onBlur={commit}
        className={cn(
          'min-h-12 w-full min-w-0 rounded-md border border-transparent bg-transparent px-2 font-bold text-ink',
          'hover:border-border focus:border-accent focus:bg-surface',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
          readOnly ? 'cursor-default' : 'cursor-text',
          compact ? 'max-w-[10rem] text-base' : 'max-w-[20rem] text-lg',
        )}
      />
    </form>
  );
}
