import { create } from 'zustand';
import {
  clampScale,
  computeFitViewport,
  type Point2D,
  type ViewportState,
} from '../canvas/coordinates';

export interface ViewportStoreState extends ViewportState {
  setViewport: (viewport: ViewportState) => void;
  panBy: (dx: number, dy: number) => void;
  zoomAtPoint: (nextScale: number, anchor: Point2D) => void;
  fitToContainer: (
    containerWidth: number,
    containerHeight: number,
    slideWidth: number,
    slideHeight: number,
  ) => void;
  resetViewport: () => void;
}

const DEFAULT_VIEWPORT: ViewportState = {
  scale: 1,
  offsetX: 0,
  offsetY: 0,
};

export const useViewportStore = create<ViewportStoreState>((set) => ({
  ...DEFAULT_VIEWPORT,

  setViewport: (viewport) =>
    set({
      scale: clampScale(viewport.scale),
      offsetX: viewport.offsetX,
      offsetY: viewport.offsetY,
    }),

  panBy: (dx, dy) =>
    set((state) => ({
      offsetX: state.offsetX + dx,
      offsetY: state.offsetY + dy,
    })),

  zoomAtPoint: (nextScale, anchor) =>
    set((state) => {
      const clampedScale = clampScale(nextScale);
      const slideX = (anchor.x - state.offsetX) / state.scale;
      const slideY = (anchor.y - state.offsetY) / state.scale;
      return {
        scale: clampedScale,
        offsetX: anchor.x - slideX * clampedScale,
        offsetY: anchor.y - slideY * clampedScale,
      };
    }),

  fitToContainer: (containerWidth, containerHeight, slideWidth, slideHeight) =>
    set(computeFitViewport(containerWidth, containerHeight, slideWidth, slideHeight)),

  resetViewport: () => set(DEFAULT_VIEWPORT),
}));
