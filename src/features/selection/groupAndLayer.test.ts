import { describe, expect, it } from 'vitest';
import {
  createDefaultProject,
  parseProjectDocument,
  type BoardElement,
  type ShapeElement,
} from '../../core/model';
import { parseBackupAsNewCopy } from '../../core/persistence/backup';
import { cloneElementsWithOffset } from './clipboardStore';
import { createCustomPolygonShape } from '../shapes/shapeDefaults';
import {
  areElementsSingleGroup,
  expandSelectionToGroups,
  groupElements,
  insertShapeRespectingInk,
  reorderElementsLayer,
  setElementsLocked,
  ungroupElements,
} from './groupAndLayer';

function makeRect(id: string): ShapeElement {
  return {
    id,
    type: 'shape',
    shape: 'rectangle',
    x: 10,
    y: 10,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    opacity: 1,
    width: 100,
    height: 80,
    color: '#1B2028',
    strokeWidth: 8,
  };
}

describe('Phase 3: freeform polygon, groups, layer ordering, and locking', () => {
  it('builds valid custom-polygon shapes with optional fill and persists in backups', () => {
    const poly = createCustomPolygonShape(
      [
        { x: 100, y: 100 },
        { x: 260, y: 120 },
        { x: 220, y: 260 },
        { x: 90, y: 220 },
      ],
      '#1D5CD7',
      10,
      { color: '#1D5CD7', opacity: 0.3 },
    );
    expect(poly).not.toBeNull();
    if (!poly) return;
    expect(poly.shape).toBe('custom-polygon');
    expect(poly.customPoints).toHaveLength(8);
    expect(poly.fillColor).toBe('#1D5CD7');

    const doc = createDefaultProject('Poly');
    doc.slides[0]?.elements.push(poly);
    expect(parseProjectDocument(doc).ok).toBe(true);
    const cloned = parseBackupAsNewCopy(JSON.stringify(doc));
    expect(cloned.ok).toBe(true);
  });

  it('groups, expands selection, remaps group IDs on clone/backup, and ungroups', () => {
    const a = makeRect('a');
    const b = makeRect('b');
    const c = makeRect('c');

    const grouped = groupElements([a, b, c], ['a', 'b'], 'grp-1');
    expect(expandSelectionToGroups(grouped, ['a'])).toEqual(['a', 'b']);
    expect(areElementsSingleGroup(grouped.slice(0, 2))).toBe(true);
    expect(areElementsSingleGroup(grouped)).toBe(false);

    const cloned = cloneElementsWithOffset(grouped.slice(0, 2));
    expect(cloned[0]?.groupId).toBeDefined();
    expect(cloned[0]?.groupId).toBe(cloned[1]?.groupId);
    expect(cloned[0]?.groupId).not.toBe('grp-1');

    const doc = createDefaultProject('Grouped');
    doc.slides[0]?.elements.push(...grouped);
    const backup = parseBackupAsNewCopy(JSON.stringify(doc));
    expect(backup.ok).toBe(true);
    if (backup.ok) {
      const els = backup.data.slides[0]?.elements ?? [];
      expect(els[0]?.groupId).toBeDefined();
      expect(els[0]?.groupId).toBe(els[1]?.groupId);
      expect(els[0]?.groupId).not.toBe('grp-1');
    }

    const ungrouped = ungroupElements(grouped, ['a', 'b']);
    expect(ungrouped[0]?.groupId).toBeUndefined();
    expect(ungrouped[1]?.groupId).toBeUndefined();
  });

  it('reorders layers cleanly and keeps new shapes behind writing by default', () => {
    const a = makeRect('a');
    const b = makeRect('b');
    const c = makeRect('c');

    expect(reorderElementsLayer([a, b, c], ['a'], 'forward').map((x) => x.id)).toEqual([
      'b',
      'a',
      'c',
    ]);
    expect(reorderElementsLayer([a, b, c], ['c'], 'backward').map((x) => x.id)).toEqual([
      'a',
      'c',
      'b',
    ]);
    expect(reorderElementsLayer([a, b, c], ['a'], 'front').map((x) => x.id)).toEqual([
      'b',
      'c',
      'a',
    ]);
    expect(reorderElementsLayer([a, b, c], ['c'], 'back').map((x) => x.id)).toEqual([
      'c',
      'a',
      'b',
    ]);

    const list: BoardElement[] = [
      {
        id: 'stroke-1',
        type: 'stroke',
        tool: 'pen',
        x: 0,
        y: 0,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        color: '#1B2028',
        width: 12,
        points: [{ x: 0, y: 0, pressure: 0.5 }],
      },
    ];
    insertShapeRespectingInk(list, a);
    expect(list.map((x) => x.id)).toEqual(['a', 'stroke-1']);
  });

  it('toggles locked flag cleanly and unlocks clones on duplicate/paste', () => {
    const locked = setElementsLocked([makeRect('a')], ['a'], true);
    expect(locked[0]?.locked).toBe(true);
    const [pasted] = cloneElementsWithOffset(locked);
    expect(pasted?.locked).toBeUndefined();
    const unlocked = setElementsLocked(locked, ['a'], false);
    expect(unlocked[0]?.locked).toBeUndefined();
  });
});
