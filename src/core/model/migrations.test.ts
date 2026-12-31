import { describe, expect, it } from 'vitest';
import { createDefaultProject, SCHEMA_VERSION } from './types';
import { migrateProjectDocument } from './migrations';
import { parseProjectDocument } from './schema';

describe('schema migrations', () => {
  it('upgrades existing v1 saved boards and backups to v2 cleanly', () => {
    const doc = createDefaultProject('Existing v1 lesson');
    doc.project.schemaVersion = 1;
    doc.slides[0]?.elements.push({
      id: 's1',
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
        { x: 10, y: 10, pressure: 0.5 },
        { x: 40, y: 20, pressure: 0.5 },
      ],
    });
    const migrated = migrateProjectDocument(doc);
    expect(migrated.ok).toBe(true);
    if (migrated.ok) {
      expect(migrated.migratedFrom).toBe(1);
    }

    const parsed = parseProjectDocument(doc);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.project.schemaVersion).toBe(2);
      expect(parsed.data.slides[0]?.elements).toHaveLength(1);
    }
  });

  it('rejects newer versions, missing project, and invalid version numbers', () => {
    const future = createDefaultProject('Future');
    future.project.schemaVersion = SCHEMA_VERSION + 1;
    expect(migrateProjectDocument(future).ok).toBe(false);
    expect(migrateProjectDocument({ slides: [] }).ok).toBe(false);
    expect(
      migrateProjectDocument({ project: { schemaVersion: 0 }, slides: [] }).ok,
    ).toBe(false);
  });
});
