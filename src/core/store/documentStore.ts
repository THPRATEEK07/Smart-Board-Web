import { create } from 'zustand';
import {
  createBlankSlide,
  createDefaultProject,
  type BoardElement,
  type Project,
  type ProjectDocument,
  type Slide,
} from '../model';

export interface DeletedSlideInfo {
  slide: Slide;
  index: number;
  wasActive: boolean;
}

export interface DocumentState {
  project: Project;
  slidesById: Record<string, Slide>;
  activeSlideId: string;
  dirtySlideIds: string[];
  projectDirty: boolean;

  loadDocument: (doc: ProjectDocument) => void;
  renameProject: (name: string) => void;
  setActiveSlide: (slideId: string) => void;
  addSlide: () => Slide;
  deleteSlide: (slideId: string) => DeletedSlideInfo | null;
  restoreDeletedSlide: (info: DeletedSlideInfo) => void;
  clearSlide: (slideId: string) => void;
  setSlideBackground: (slideId: string, color: string) => void;
  replaceSlideElements: (slideId: string, elements: BoardElement[]) => void;
  addElement: (slideId: string, element: BoardElement) => void;
  removeElement: (slideId: string, elementId: string) => void;
  markSaved: (savedSlideIds: readonly string[], savedProject: boolean) => void;
}

function buildInitialState(doc: ProjectDocument) {
  const slidesById: Record<string, Slide> = {};
  for (const slide of doc.slides) {
    slidesById[slide.id] = slide;
  }
  const activeSlideId = doc.project.slideIds[0] ?? '';
  return {
    project: doc.project,
    slidesById,
    activeSlideId,
    dirtySlideIds: [] as string[],
    projectDirty: false,
  };
}

function addUnique(list: readonly string[], id: string): string[] {
  return list.includes(id) ? [...list] : [...list, id];
}

export const useDocumentStore = create<DocumentState>((set, get) => ({
  ...buildInitialState(createDefaultProject()),

  loadDocument: (doc) => {
    set(buildInitialState(doc));
  },

  renameProject: (name) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    set((state) => ({
      project: { ...state.project, name: trimmed, updatedAt: Date.now() },
      projectDirty: true,
    }));
  },

  setActiveSlide: (slideId) => {
    if (!get().slidesById[slideId]) return;
    set({ activeSlideId: slideId });
  },

  addSlide: () => {
    const slide = createBlankSlide();
    set((state) => ({
      project: {
        ...state.project,
        slideIds: [...state.project.slideIds, slide.id],
        updatedAt: Date.now(),
      },
      slidesById: { ...state.slidesById, [slide.id]: slide },
      activeSlideId: slide.id,
      dirtySlideIds: addUnique(state.dirtySlideIds, slide.id),
      projectDirty: true,
    }));
    return slide;
  },

  deleteSlide: (slideId) => {
    const state = get();
    // Decision #9: the last remaining page cannot be deleted, only cleared.
    if (state.project.slideIds.length <= 1) return null;

    const index = state.project.slideIds.indexOf(slideId);
    const slide = state.slidesById[slideId];
    if (index === -1 || !slide) return null;

    const nextSlideIds = state.project.slideIds.filter((id) => id !== slideId);
    const nextSlidesById = Object.fromEntries(
      Object.entries(state.slidesById).filter(([id]) => id !== slideId),
    );

    const wasActive = state.activeSlideId === slideId;
    const fallbackIndex = Math.min(index, nextSlideIds.length - 1);
    const nextActiveId = wasActive
      ? (nextSlideIds[fallbackIndex] ?? state.activeSlideId)
      : state.activeSlideId;

    set({
      project: { ...state.project, slideIds: nextSlideIds, updatedAt: Date.now() },
      slidesById: nextSlidesById,
      activeSlideId: nextActiveId,
      dirtySlideIds: state.dirtySlideIds.filter((id) => id !== slideId),
      projectDirty: true,
    });

    return { slide, index, wasActive };
  },

  restoreDeletedSlide: (info) => {
    set((state) => {
      if (state.project.slideIds.includes(info.slide.id)) return state;
      const clampedIndex = Math.max(
        0,
        Math.min(info.index, state.project.slideIds.length),
      );
      const nextSlideIds = [...state.project.slideIds];
      nextSlideIds.splice(clampedIndex, 0, info.slide.id);

      return {
        project: { ...state.project, slideIds: nextSlideIds, updatedAt: Date.now() },
        slidesById: { ...state.slidesById, [info.slide.id]: info.slide },
        activeSlideId: info.wasActive ? info.slide.id : state.activeSlideId,
        dirtySlideIds: addUnique(state.dirtySlideIds, info.slide.id),
        projectDirty: true,
      };
    });
  },

  clearSlide: (slideId) => {
    set((state) => {
      const slide = state.slidesById[slideId];
      if (!slide || slide.elements.length === 0) return state;
      return {
        project: { ...state.project, updatedAt: Date.now() },
        slidesById: {
          ...state.slidesById,
          [slideId]: { ...slide, elements: [] },
        },
        dirtySlideIds: addUnique(state.dirtySlideIds, slideId),
        projectDirty: true,
      };
    });
  },

  setSlideBackground: (slideId, color) => {
    set((state) => {
      const slide = state.slidesById[slideId];
      if (!slide || slide.background.color === color) return state;
      return {
        project: { ...state.project, updatedAt: Date.now() },
        slidesById: {
          ...state.slidesById,
          [slideId]: { ...slide, background: { type: 'solid', color } },
        },
        dirtySlideIds: addUnique(state.dirtySlideIds, slideId),
        projectDirty: true,
      };
    });
  },

  replaceSlideElements: (slideId, elements) => {
    set((state) => {
      const slide = state.slidesById[slideId];
      if (!slide) return state;
      return {
        project: { ...state.project, updatedAt: Date.now() },
        slidesById: {
          ...state.slidesById,
          [slideId]: { ...slide, elements },
        },
        dirtySlideIds: addUnique(state.dirtySlideIds, slideId),
        projectDirty: true,
      };
    });
  },

  addElement: (slideId, element) => {
    set((state) => {
      const slide = state.slidesById[slideId];
      if (!slide) return state;
      return {
        project: { ...state.project, updatedAt: Date.now() },
        slidesById: {
          ...state.slidesById,
          [slideId]: { ...slide, elements: [...slide.elements, element] },
        },
        dirtySlideIds: addUnique(state.dirtySlideIds, slideId),
        projectDirty: true,
      };
    });
  },

  removeElement: (slideId, elementId) => {
    set((state) => {
      const slide = state.slidesById[slideId];
      if (!slide) return state;
      const nextElements = slide.elements.filter((el) => el.id !== elementId);
      if (nextElements.length === slide.elements.length) return state;
      return {
        project: { ...state.project, updatedAt: Date.now() },
        slidesById: {
          ...state.slidesById,
          [slideId]: { ...slide, elements: nextElements },
        },
        dirtySlideIds: addUnique(state.dirtySlideIds, slideId),
        projectDirty: true,
      };
    });
  },

  markSaved: (savedSlideIds, savedProject) => {
    const savedSet = new Set(savedSlideIds);
    set((state) => ({
      dirtySlideIds: state.dirtySlideIds.filter((id) => !savedSet.has(id)),
      projectDirty: savedProject ? false : state.projectDirty,
    }));
  },
}));
