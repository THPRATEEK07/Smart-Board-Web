import { useEffect, useState } from 'react';

export type LayoutMode = 'desktop' | 'tablet' | 'phone';

export function getLayoutMode(width: number): LayoutMode {
  if (width >= 1200) return 'desktop';
  if (width >= 768) return 'tablet';
  return 'phone';
}

export function useLayoutMode(): LayoutMode {
  const [mode, setMode] = useState<LayoutMode>(() => {
    if (typeof window === 'undefined') return 'desktop';
    return getLayoutMode(window.innerWidth);
  });

  useEffect(() => {
    const handleResize = () => {
      setMode(getLayoutMode(window.innerWidth));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return mode;
}
