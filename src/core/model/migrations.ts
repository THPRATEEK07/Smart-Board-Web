import { SCHEMA_VERSION } from './types';

export type MigrationFn = (raw: Record<string, unknown>) => Record<string, unknown>;

/**
 * Sequential schema migrations keyed by source version.
 * Example when bumping to v2: `1: (raw) => ({ ...raw, project: { ...raw.project, schemaVersion: 2 } })`.
 */
const MIGRATIONS: Record<number, MigrationFn> = {};

export interface MigrationResult {
  ok: true;
  data: unknown;
  migratedFrom: number;
}

export interface MigrationError {
  ok: false;
  error: string;
}

/**
 * Migrates raw saved/backup project data up to SCHEMA_VERSION before Zod validation.
 * Preserves existing v1 boards unchanged and rejects files from newer app versions.
 */
export function migrateProjectDocument(
  raw: unknown,
): MigrationResult | MigrationError {
  if (typeof raw !== 'object' || raw === null) {
    return { ok: false, error: 'Saved data is not an object.' };
  }

  const root = raw as Record<string, unknown>;
  const project = root.project;
  if (typeof project !== 'object' || project === null) {
    return { ok: false, error: 'Saved data is missing project details.' };
  }

  const rawVersion = (project as Record<string, unknown>).schemaVersion;
  if (typeof rawVersion !== 'number' || !Number.isInteger(rawVersion) || rawVersion < 1) {
    return { ok: false, error: 'Saved data has an invalid version number.' };
  }

  if (rawVersion > SCHEMA_VERSION) {
    return {
      ok: false,
      error: 'This file was made by a newer version of the app.',
    };
  }

  let current: Record<string, unknown> = root;
  let version = rawVersion;
  while (version < SCHEMA_VERSION) {
    const step = MIGRATIONS[version];
    if (!step) {
      return { ok: false, error: 'This saved file version cannot be upgraded safely.' };
    }
    current = step(current);
    version += 1;
  }

  return { ok: true, data: current, migratedFrom: rawVersion };
}
