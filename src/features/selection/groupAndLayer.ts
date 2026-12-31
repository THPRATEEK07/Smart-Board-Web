import type { BoardElement } from '../../core/model';
import { createId } from '../../shared/utils/id';

export type LayerAction = 'front' | 'back' | 'forward' | 'backward';

/**
 * Expands a list of element IDs so that selecting any member of a group
 * automatically selects every member sharing that groupId.
 */
export function expandSelectionToGroups(
  elements: readonly BoardElement[],
  ids: readonly string[],
): string[] {
  const idSet = new Set(ids);
  const groupIds = new Set<string>();
  for (const el of elements) {
    if (idSet.has(el.id) && el.groupId) {
      groupIds.add(el.groupId);
    }
  }
  if (groupIds.size === 0) return [...ids];

  const expanded: string[] = [];
  for (const el of elements) {
    if (idSet.has(el.id) || (el.groupId && groupIds.has(el.groupId))) {
      expanded.push(el.id);
    }
  }
  return expanded;
}

/** True when 2+ selected elements all belong to the exact same group. */
export function areElementsSingleGroup(selected: readonly BoardElement[]): boolean {
  if (selected.length < 2) return false;
  const firstGroup = selected[0]?.groupId;
  if (!firstGroup) return false;
  return selected.every((el) => el.groupId === firstGroup);
}

/** True when at least one selected element is part of a group. */
export function hasGroupedElement(selected: readonly BoardElement[]): boolean {
  return selected.some((el) => Boolean(el.groupId));
}

export function groupElements(
  elements: readonly BoardElement[],
  ids: readonly string[],
  groupId: string = createId(),
): BoardElement[] {
  const idSet = new Set(ids);
  if (idSet.size < 2) return [...elements];
  return elements.map((el) => (idSet.has(el.id) ? { ...el, groupId } : el));
}

export function ungroupElements(
  elements: readonly BoardElement[],
  ids: readonly string[],
): BoardElement[] {
  const idSet = new Set(ids);
  return elements.map((el) => {
    if (!idSet.has(el.id) || !el.groupId) return el;
    const copy: BoardElement = { ...el };
    delete copy.groupId;
    return copy;
  });
}

export function setElementsLocked(
  elements: readonly BoardElement[],
  ids: readonly string[],
  locked: boolean,
): BoardElement[] {
  const idSet = new Set(ids);
  return elements.map((el) => {
    if (!idSet.has(el.id)) return el;
    if (locked) {
      return { ...el, locked: true };
    }
    const copy: BoardElement = { ...el };
    delete copy.locked;
    return copy;
  });
}

/**
 * Reorders selected elements in the layer stack (`slide.elements`).
 * Index 0 is the back (bottom); last index is the front (top).
 */
export function reorderElementsLayer(
  elements: readonly BoardElement[],
  ids: readonly string[],
  action: LayerAction,
): BoardElement[] {
  const idSet = new Set(ids);
  if (idSet.size === 0 || elements.length <= 1) return [...elements];

  const list = [...elements];

  if (action === 'front') {
    const rest = list.filter((el) => !idSet.has(el.id));
    const moved = list.filter((el) => idSet.has(el.id));
    return [...rest, ...moved];
  }

  if (action === 'back') {
    const moved = list.filter((el) => idSet.has(el.id));
    const rest = list.filter((el) => !idSet.has(el.id));
    return [...moved, ...rest];
  }

  if (action === 'forward') {
    for (let i = list.length - 2; i >= 0; i -= 1) {
      const curr = list[i];
      const next = list[i + 1];
      if (curr && next && idSet.has(curr.id) && !idSet.has(next.id)) {
        list[i] = next;
        list[i + 1] = curr;
      }
    }
    return list;
  }

  // backward
  for (let i = 1; i < list.length; i += 1) {
    const curr = list[i];
    const prev = list[i - 1];
    if (curr && prev && idSet.has(curr.id) && !idSet.has(prev.id)) {
      list[i] = prev;
      list[i - 1] = curr;
    }
  }
  return list;
}

/**
 * Inserts a new shape before the first stroke/text element so handwriting
 * stays visible above newly added filled shapes by default.
 */
export function insertShapeRespectingInk(
  draft: BoardElement[],
  shape: BoardElement,
): void {
  const firstWritingIdx = draft.findIndex(
    (el) => el.type === 'stroke' || el.type === 'text',
  );
  if (firstWritingIdx === -1) {
    draft.push(shape);
  } else {
    draft.splice(firstWritingIdx, 0, shape);
  }
}
