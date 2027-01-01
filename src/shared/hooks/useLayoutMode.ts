import { useEffect, useState } from 'react';

export type LayoutMode = 'desktop' | 'tablet' | 'phone';

export interface ViewportLayout {
  mode: LayoutMode;
  isPhone: boolean;
  isLandscapePhone: boolean;
}

function detectCoarsePointer(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(pointer: coarse)').matches;
}

export function isLandscapePhoneViewport(
  width: number,
  height: number,
  isCoarsePointer = false,
): boolean {
  if (width <= height) return false;
  // Treat coarse-pointer devices shorter than 500px (and any ultra-short viewport < 460px)
  // as landscape phones. Real tablets (>= 768px tall) and desktops (>= 600px) stay unaffected.
  return (isCoarsePointer && height < 500) || height < 460;
}

export function getLayoutMode(
  width: number,
  height?: number,
  isCoarsePointer = false,
): LayoutMode {
  if (height !== undefined && isLandscapePhoneViewport(width, height, isCoarsePointer)) {
    return 'phone';
  }
  if (width >= 1200) return 'desktop';
  if (width >= 768) return 'tablet';
  return 'phone';
}

function readViewportLayout(): ViewportLayout {
  if (typeof window === 'undefined') {
    return { mode: 'desktop', isPhone: false, isLandscapePhone: false };
  }
  const width = window.innerWidth;
  const height = window.innerHeight;
  const coarse = detectCoarsePointer();
  const isLandscapePhone = isLandscapePhoneViewport(width, height, coarse);
  const mode = getLayoutMode(width, height, coarse);
  return { mode, isPhone: mode === 'phone', isLandscapePhone };
}

export function useViewportLayout(): ViewportLayout {
  const [layout, setLayout] = useState<ViewportLayout>(readViewportLayout);

  useEffect(() => {
    const update = () => {
      const next = readViewportLayout();
      setLayout((prev) =>
        prev.mode === next.mode &&
        prev.isPhone === next.isPhone &&
        prev.isLandscapePhone === next.isLandscapePhone
          ? prev
          : next,
      );
    };
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    const vv = window.visualViewport;
    vv?.addEventListener('resize', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      vv?.removeEventListener('resize', update);
    };
  }, []);

  return layout;
}

export function useLayoutMode(): LayoutMode {
  return useViewportLayout().mode;
}
