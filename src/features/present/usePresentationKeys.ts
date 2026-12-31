import { useEffect } from 'react';

export interface PresentationKeyOptions {
  isPresenting: boolean;
  onExit: () => void;
  onPrev: () => void;
  onNext: () => void;
}

/**
 * Handles presentation clicker keys (PageUp/PageDown/Arrows) and Escape to exit.
 */
export function usePresentationKeys({
  isPresenting,
  onExit,
  onPrev,
  onNext,
}: PresentationKeyOptions) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.target instanceof HTMLElement &&
        ['input', 'textarea'].includes(event.target.tagName.toLowerCase())
      ) {
        return;
      }
      if (event.key === 'Escape' && isPresenting) {
        onExit();
      } else if (event.key === 'PageDown' || (isPresenting && event.key === 'ArrowRight')) {
        event.preventDefault();
        onNext();
      } else if (event.key === 'PageUp' || (isPresenting && event.key === 'ArrowLeft')) {
        event.preventDefault();
        onPrev();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPresenting, onExit, onNext, onPrev]);
}
