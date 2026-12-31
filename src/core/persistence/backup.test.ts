import { describe, expect, it } from 'vitest';
import { createDefaultProject, SCHEMA_VERSION } from '../model';
import { parseBackupAsNewCopy } from './backup';

describe('backup save/open helpers', () => {
  it('opens a valid backup as a fresh copy with new project, page, and stroke IDs', () => {
    const doc = createDefaultProject('Geometry lesson');
    const slide = doc.slides[0];
    if (!slide) throw new Error('Expected initial slide');
    slide.elements.push({
      id: 'stroke-orig',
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
      points: [
        { x: 10, y: 20, pressure: 0.5 },
        { x: 60, y: 80, pressure: 0.5 },
      ],
    });

    const parsed = parseBackupAsNewCopy(JSON.stringify(doc));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.data.project.id).not.toBe(doc.project.id);
    expect(parsed.data.project.name).toBe('Geometry lesson (copy)');
    expect(parsed.data.slides[0]?.id).not.toBe(slide.id);
    expect(parsed.data.project.slideIds[0]).toBe(parsed.data.slides[0]?.id);
    expect(parsed.data.slides[0]?.elements[0]?.id).not.toBe('stroke-orig');
    expect(parsed.data.slides[0]?.elements).toHaveLength(1);
  });

  it('rejects empty, damaged, invalid, and newer-version files with plain messages', () => {
    const empty = parseBackupAsNewCopy('   ');
    expect(empty.ok).toBe(false);

    const damaged = parseBackupAsNewCopy('{not valid json');
    expect(damaged.ok).toBe(false);
    if (!damaged.ok) {
      expect(damaged.error).toMatch(/damaged/i);
    }

    const wrongShape = parseBackupAsNewCopy(JSON.stringify({ hello: 'world' }));
    expect(wrongShape.ok).toBe(false);
    if (!wrongShape.ok) {
      expect(wrongShape.error).toMatch(/safe/i);
    }

    const newer = createDefaultProject('Future board');
    newer.project.schemaVersion = SCHEMA_VERSION + 2;
    const futureResult = parseBackupAsNewCopy(JSON.stringify(newer));
    expect(futureResult.ok).toBe(false);
    if (!futureResult.ok) {
      expect(futureResult.error).toMatch(/newer version/i);
    }
  });
});
