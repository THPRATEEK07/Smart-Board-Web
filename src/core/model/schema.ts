import { z } from 'zod';
import { migrateProjectDocument } from './migrations';
import { type ProjectDocument } from './types';

export const strokePointSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  pressure: z.number().finite().min(0).max(1),
  tiltX: z.number().finite().min(-90).max(90).optional(),
  tiltY: z.number().finite().min(-90).max(90).optional(),
});

export const baseElementSchema = z.object({
  id: z.string().min(1),
  x: z.number().finite(),
  y: z.number().finite(),
  rotation: z.number().finite(),
  scaleX: z.number().finite().positive(),
  scaleY: z.number().finite().positive(),
  opacity: z.number().finite().min(0).max(1),
  locked: z.boolean().optional(),
  groupId: z.string().min(1).optional(),
});

export const strokeSchema = baseElementSchema.extend({
  type: z.literal('stroke'),
  tool: z.enum(['pen', 'pencil', 'marker', 'highlighter']),
  color: z.string().regex(/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/, 'Invalid hex colour'),
  width: z.number().finite().positive().max(800),
  points: z.array(strokePointSchema).min(1),
});

export const shapeKindSchema = z.enum([
  'line',
  'dashed-line',
  'arrow',
  'double-arrow',
  'curve',
  'square',
  'rectangle',
  'rounded-rectangle',
  'circle',
  'ellipse',
  'triangle',
  'right-triangle',
  'parallelogram',
  'trapezium',
  'rhombus',
  'pentagon',
  'hexagon',
  'polygon',
  'custom-polygon',
  'octagon',
  'star',
  'cube',
  'cuboid',
  'cylinder',
  'cone',
  'sphere',
  'pyramid',
  'angle',
  'number-line',
  'axes',
  'quadrant-axes',
]);

export const shapeSchema = baseElementSchema.extend({
  type: z.literal('shape'),
  shape: shapeKindSchema,
  width: z.number().finite().positive().max(50000),
  height: z.number().finite().positive().max(50000),
  color: z.string().regex(/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/, 'Invalid hex colour'),
  strokeWidth: z.number().finite().positive().max(600),
  fillColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/, 'Invalid hex colour')
    .optional(),
  fillOpacity: z.number().finite().min(0).max(1).optional(),
  customPoints: z.array(z.number().finite()).min(6).max(400).optional(),
  angleDeg: z.number().finite().min(0).max(360).optional(),
  arm1AngleDeg: z.number().finite().min(0).max(360).optional(),
  arm2AngleDeg: z.number().finite().min(0).max(360).optional(),
});

export const imageCropSchema = z
  .object({
    x: z.number().finite().min(0).max(1),
    y: z.number().finite().min(0).max(1),
    width: z.number().finite().positive().max(1),
    height: z.number().finite().positive().max(1),
  })
  .refine((c) => c.x + c.width <= 1.001 && c.y + c.height <= 1.001, {
    message: 'Crop bounds exceed image size',
  });

export const imageElementSchema = baseElementSchema.extend({
  type: z.literal('image'),
  assetId: z.string().min(1),
  width: z.number().finite().positive().max(10000),
  height: z.number().finite().positive().max(10000),
  alt: z.string().max(200).optional(),
  crop: imageCropSchema.optional(),
  originalAssetId: z.string().min(1).optional(),
  credit: z.string().max(400).optional(),
  sourceUrl: z.string().max(1000).optional(),
  author: z.string().max(200).optional(),
  license: z.string().max(120).optional(),
});

export const textFontIdSchema = z.enum([
  'atkinson',
  'poppins',
  'lora',
  'patrick-hand',
  'jetbrains-mono',
  'fredoka',
  'noto-sans-devanagari',
]);

export const textElementSchema = baseElementSchema.extend({
  type: z.literal('text'),
  text: z.string().max(10000),
  width: z.number().finite().positive().max(50000),
  height: z.number().finite().positive().max(50000),
  fontSize: z.number().finite().min(2).max(1200),
  color: z.string().regex(/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/, 'Invalid hex colour'),
  align: z.enum(['left', 'center', 'right']).optional(),
  fontFamily: textFontIdSchema.optional(),
  bold: z.boolean().optional(),
  italic: z.boolean().optional(),
  underline: z.boolean().optional(),
});

export const backupAssetSchema = z.object({
  id: z.string().min(1),
  mimeType: z.string().min(1).max(100),
  dataUrl: z.string().startsWith('data:image/'),
});

/**
 * Discriminated union schema matching BoardElement.
 */
export const boardElementSchema = z.discriminatedUnion('type', [
  strokeSchema,
  shapeSchema,
  imageElementSchema,
  textElementSchema,
]);

export const backgroundPatternSchema = z.enum([
  'none',
  'square',
  'dot',
  'isometric',
  'graph',
]);

export const backgroundSchema = z.object({
  type: z.literal('solid'),
  color: z.string().regex(/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/, 'Invalid hex colour'),
  pattern: backgroundPatternSchema.optional(),
});

export const slideSchema = z.object({
  id: z.string().min(1),
  width: z.number().finite().positive(),
  height: z.number().finite().positive(),
  background: backgroundSchema,
  elements: z.array(boardElementSchema),
});

export const boardTypeSchema = z.enum(['pages', 'canvas']);

export const projectSchema = z.object({
  id: z.string().min(1),
  schemaVersion: z.number().int().positive(),
  name: z.string().min(1).max(200),
  boardType: boardTypeSchema.optional(),
  slideIds: z.array(z.string().min(1)).min(1),
  updatedAt: z.number().finite().nonnegative(),
});

export const projectDocumentSchema = z.object({
  project: projectSchema,
  slides: z.array(slideSchema).min(1),
  assets: z.array(backupAssetSchema).optional(),
});

export type ParseResult<T> = { ok: true; data: T } | { ok: false; error: string };

/**
 * Validates and checks cross-references (every slideId exists in slides).
 * Schema migrations will run here before validation when schemaVersion > 1.
 */
export function parseProjectDocument(raw: unknown): ParseResult<ProjectDocument> {
  const migrated = migrateProjectDocument(raw);
  if (!migrated.ok) {
    return migrated;
  }

  const parsed = projectDocumentSchema.safeParse(migrated.data);
  if (!parsed.success) {
    return { ok: false, error: 'Saved data does not match the expected format.' };
  }

  const slideIdSet = new Set(parsed.data.slides.map((slide) => slide.id));
  const allReferencedExist = parsed.data.project.slideIds.every((id) =>
    slideIdSet.has(id),
  );
  if (!allReferencedExist) {
    return { ok: false, error: 'Some pages referenced by this project are missing.' };
  }

  return { ok: true, data: parsed.data };
}
