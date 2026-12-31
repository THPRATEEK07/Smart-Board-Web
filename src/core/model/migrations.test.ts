import { describe, expect, it } from 'vitest';
import { createDefaultProject, SCHEMA_VERSION } from './types';
import { migrateProjectDocument } from './migrations';
import { parseProjectDocument } from './schema';

describe('schema migrations', () => {
  it('keeps existing v1 saved boards and backups valid', () => {
    const doc = createDefaultProject('Existing v1 lesson');
    const migrated = migrateProjectDocument(doc);
    expect(migrated.ok).toBe(true);
    if (migrated.ok) {
      expect(migrated.migratedFrom).toBe(1);
    }

    const parsed = parseProjectDocument(doc);
    expect(parsed.ok).toBe(true);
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
