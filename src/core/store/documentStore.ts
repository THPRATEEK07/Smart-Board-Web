import { create } from 'zustand';
import {
  createBlankSlide,
  createDefaultProject,
  type BackgroundPattern,
  type BoardElement,
  type Project,
  type ProjectDocument,
  type Slide,
  type WireframeScene,
} from '../model';
import { createId } from '../../shared/utils/id';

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
  insertSlideAfter: (afterSlideId: string) => Slide;
  insertSlides: (slides: readonly Slide[], insertIndex?: number) => void;
  duplicateSlide: (slideId: string) => Slide | null;
  moveSlide: (slideId: string, toIndex: number) => void;
  deleteSlide: (slideId: string) => DeletedSlideInfo | null;
  restoreDeletedSlide: (info: DeletedSlideInfo) => void;
  clearSlide: (slideId: string) => void;
  setSlideBackground: (slideId: string, color: string) => void;
  setSlidePattern: (slideId: string, pattern: BackgroundPattern) => void;
  replaceSlideElements: (slideId: string, elements: BoardElement[]) => void;
  setSlideWireframe: (slideId: string, wireframe: WireframeScene) => void;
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

  insertSlideAfter: (afterSlideId) => {
    const state = get();
    const refSlide = state.slidesById[afterSlideId];
    const slide = createBlankSlide({
      background: refSlide
        ? { ...refSlide.background }
        : undefined,
    });
    const idx = state.project.slideIds.indexOf(afterSlideId);
    const nextSlideIds = [...state.project.slideIds];
    nextSlideIds.splice(idx === -1 ? nextSlideIds.length : idx + 1, 0, slide.id);
    set({
      project: { ...state.project, slideIds: nextSlideIds, updatedAt: Date.now() },
      slidesById: { ...state.slidesById, [slide.id]: slide },
      activeSlideId: slide.id,
      dirtySlideIds: addUnique(state.dirtySlideIds, slide.id),
      projectDirty: true,
    });
    return slide;
  },

  insertSlides: (slides, insertIndex) => {
    if (slides.length === 0) return;
    set((state) => {
      const nextIds = [...state.project.slideIds];
      const nextById = { ...state.slidesById };
      let nextDirty = [...state.dirtySlideIds];
      const at =
        insertIndex === undefined
          ? nextIds.length
          : Math.max(0, Math.min(nextIds.length, insertIndex));
      const addedIds: string[] = [];
      for (const s of slides) {
        nextById[s.id] = s;
        addedIds.push(s.id);
        nextDirty = addUnique(nextDirty, s.id);
      }
      nextIds.splice(at, 0, ...addedIds);
      return {
        project: { ...state.project, slideIds: nextIds, updatedAt: Date.now() },
        slidesById: nextById,
        activeSlideId: addedIds[0] ?? state.activeSlideId,
        dirtySlideIds: nextDirty,
        projectDirty: true,
      };
    });
  },

  duplicateSlide: (slideId) => {
    const state = get();
    const source = state.slidesById[slideId];
    if (!source) return null;
    const groupMap = new Map<string, string>();
    const mapGroup = (old?: string) => {
      if (!old) return undefined;
      const existing = groupMap.get(old);
      if (existing) return existing;
      const next = createId();
      groupMap.set(old, next);
      return next;
    };
    const clonedElements: BoardElement[] = source.elements.map((el) => {
      const nextGroup = mapGroup(el.groupId);
      const groupPatch = nextGroup ? { groupId: nextGroup } : {};
      if (el.type === 'stroke') {
        return {
          ...el,
          id: createId(),
          ...groupPatch,
          points: el.points.map((p) => ({ ...p })),
        };
      }
      if (el.type === 'image') {
        return {
          ...el,
          id: createId(),
          ...groupPatch,
          ...(el.crop ? { crop: { ...el.crop } } : {}),
        };
      }
      return { ...el, id: createId(), ...groupPatch };
    });
    const copy: Slide = {
      ...source,
      id: createId(),
      background: { ...source.background },
      elements: clonedElements,
    };
    const idx = state.project.slideIds.indexOf(slideId);
    const nextIds = [...state.project.slideIds];
    nextIds.splice(idx === -1 ? nextIds.length : idx + 1, 0, copy.id);
    set({
      project: { ...state.project, slideIds: nextIds, updatedAt: Date.now() },
      slidesById: { ...state.slidesById, [copy.id]: copy },
      activeSlideId: copy.id,
      dirtySlideIds: addUnique(state.dirtySlideIds, copy.id),
      projectDirty: true,
    });
    return copy;
  },

  moveSlide: (slideId, toIndex) => {
    set((state) => {
      const fromIndex = state.project.slideIds.indexOf(slideId);
      if (fromIndex === -1) return state;
      const clamped = Math.max(0, Math.min(state.project.slideIds.length - 1, toIndex));
      if (clamped === fromIndex) return state;
      const nextIds = [...state.project.slideIds];
      const [moved] = nextIds.splice(fromIndex, 1);
      if (!moved) return state;
      nextIds.splice(clamped, 0, moved);
      return {
        project: { ...state.project, slideIds: nextIds, updatedAt: Date.now() },
        projectDirty: true,
      };
    });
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
          [slideId]: { ...slide, background: { ...slide.background, color } },
        },
        dirtySlideIds: addUnique(state.dirtySlideIds, slideId),
        projectDirty: true,
      };
    });
  },

  setSlidePattern: (slideId, pattern) => {
    set((state) => {
      const slide = state.slidesById[slideId];
      if (!slide || (slide.background.pattern ?? 'none') === pattern) return state;
      return {
        project: { ...state.project, updatedAt: Date.now() },
        slidesById: {
          ...state.slidesById,
          [slideId]: {
            ...slide,
            background: {
              ...slide.background,
              pattern: pattern === 'none' ? undefined : pattern,
            },
          },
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

  setSlideWireframe: (slideId, wireframe) => {
    set((state) => {
      const slide = state.slidesById[slideId];
      if (!slide) return state;
      return {
        project: { ...state.project, updatedAt: Date.now() },
        slidesById: {
          ...state.slidesById,
          [slideId]: { ...slide, wireframe },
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
