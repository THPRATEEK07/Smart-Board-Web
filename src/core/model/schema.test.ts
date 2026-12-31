import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SLIDE_HEIGHT,
  DEFAULT_SLIDE_WIDTH,
  SCHEMA_VERSION,
  assertNever,
  createDefaultProject,
  parseProjectDocument,
  strokeSchema,
  type Stroke,
} from './index';

function makeValidStroke(overrides?: Partial<Stroke>): Stroke {
  return {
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
    width: 8,
    points: [
      { x: 10, y: 20, pressure: 0.5 },
      { x: 30, y: 40, pressure: 0.7, tiltX: 12, tiltY: -8 },
    ],
    ...overrides,
  };
}

describe('document model and Zod schemas', () => {
  it('creates a valid default project document in slide units', () => {
    const doc = createDefaultProject();
    expect(doc.project.schemaVersion).toBe(SCHEMA_VERSION);
    expect(doc.project.name).toBe('Untitled lesson');
    expect(doc.slides).toHaveLength(1);
    expect(doc.slides[0]?.width).toBe(DEFAULT_SLIDE_WIDTH);
    expect(doc.slides[0]?.height).toBe(DEFAULT_SLIDE_HEIGHT);

    const parsed = parseProjectDocument(doc);
    expect(parsed.ok).toBe(true);
  });

  it('accepts a valid stroke with pressure and optional tilt', () => {
    const result = strokeSchema.safeParse(makeValidStroke());
    expect(result.success).toBe(true);
  });

  it('rejects invalid strokes (bad colour, zero width, empty points, bad opacity)', () => {
    expect(strokeSchema.safeParse(makeValidStroke({ color: 'blue' })).success).toBe(
      false,
    );
    expect(strokeSchema.safeParse(makeValidStroke({ width: 0 })).success).toBe(false);
    expect(strokeSchema.safeParse(makeValidStroke({ points: [] })).success).toBe(false);
    expect(strokeSchema.safeParse(makeValidStroke({ opacity: 1.5 })).success).toBe(
      false,
    );
  });

  it('rejects non-object saved data and missing slide references', () => {
    expect(parseProjectDocument(null).ok).toBe(false);
    expect(parseProjectDocument('corrupted').ok).toBe(false);

    const doc = createDefaultProject();
    doc.project.slideIds.push('missing-slide-id');
    const result = parseProjectDocument(doc);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatch(/missing/i);
    }
  });

  it('rejects documents from a newer schema version', () => {
    const doc = createDefaultProject();
    doc.project.schemaVersion = SCHEMA_VERSION + 1;
    const result = parseProjectDocument(doc);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatch(/newer version/i);
    }
  });

  it('rejects unknown element types in discriminated union', () => {
    const doc = createDefaultProject();
    const withUnknown = {
      ...doc,
      slides: [
        {
          ...doc.slides[0],
          elements: [{ id: 'x', type: 'unknown' }],
        },
      ],
    };
    expect(parseProjectDocument(withUnknown).ok).toBe(false);
  });

  it('throws on assertNever fallback', () => {
    expect(() => assertNever({ type: 'weird' } as never)).toThrow(/Unhandled/);
  });
});
