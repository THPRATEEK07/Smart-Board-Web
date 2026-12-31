import { useLayoutMode } from '../shared/hooks/useLayoutMode';
import { AppShell } from './AppShell';
import { ProjectTitleInput } from './ProjectTitleInput';

export function App() {
  const layout = useLayoutMode();

  return (
    <AppShell
      layout={layout}
      topBarLeft={<ProjectTitleInput compact={layout === 'phone'} />}
      board={
        <div className="flex h-full w-full items-center justify-center p-6">
          <div className="flex aspect-video w-full max-w-4xl items-center justify-center rounded-md border border-border bg-surface p-6 text-center shadow-sm">
            <p className="m-0 text-lg text-ink-muted">This page is ready.</p>
          </div>
        </div>
      }
    />
  );
}
