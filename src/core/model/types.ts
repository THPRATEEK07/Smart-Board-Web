import { DEFAULT_BACKGROUND_COLOR } from '../../shared/tokens/palette';
import { createId } from '../../shared/utils/id';
import type { WireframeScene } from './wireframeTypes';

export const SCHEMA_VERSION = 2;
export const DEFAULT_SLIDE_WIDTH = 1920;
export const DEFAULT_SLIDE_HEIGHT = 1080;

/**
 * Single tolerance constant (in slide units) used for light stroke simplification.
 * Kept small so points and pressure remain accurate for the future partial eraser.
 */
export const STROKE_SIMPLIFICATION_TOLERANCE = 0.75;

export interface StrokePoint {
  x: number;
  y: number;
  pressure: number;
  tiltX?: number;
  tiltY?: number;
}

export type StrokeTool = 'pen' | 'pencil' | 'marker' | 'highlighter';

export type ShapeKind =
  // Lines
  | 'line'
  | 'dashed-line'
  | 'arrow'
  | 'double-arrow'
  | 'curve'
  // 2D (keep 'polygon' for backwards compatibility with earlier v1/P2.C boards)
  | 'square'
  | 'rectangle'
  | 'rounded-rectangle'
  | 'circle'
  | 'ellipse'
  | 'triangle'
  | 'right-triangle'
  | 'parallelogram'
  | 'trapezium'
  | 'rhombus'
  | 'pentagon'
  | 'hexagon'
  | 'polygon'
  | 'custom-polygon'
  | 'octagon'
  | 'star'
  // 3D (outline drawings)
  | 'cube'
  | 'cuboid'
  | 'cylinder'
  | 'cone'
  | 'sphere'
  | 'pyramid'
  // Maths
  | 'angle'
  | 'number-line'
  | 'axes'
  | 'quadrant-axes';

export interface BaseElement {
  id: string;
  x: number;
  y: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
  opacity: number;
  locked?: boolean;
  /** Optional group ID tying multiple elements together for selection & transforms. */
  groupId?: string;
}

export interface Stroke extends BaseElement {
  type: 'stroke';
  tool: StrokeTool;
  color: string;
  width: number;
  points: StrokePoint[];
}

export interface ShapeElement extends BaseElement {
  type: 'shape';
  shape: ShapeKind;
  width: number;
  height: number;
  color: string;
  strokeWidth: number;
  /** Optional fill hex colour for closed 2D/3D shapes. Undefined means "No fill". */
  fillColor?: string;
  /** Optional fill opacity [0..1] for closed 2D/3D shapes. */
  fillOpacity?: number;
  /** Flat local vertices [x0, y0, x1, y1, ...] for `custom-polygon`. */
  customPoints?: number[];
  /** Angle sweep in degrees [0..360] (used by `angle`). */
  angleDeg?: number;
  /** Direction of Arm 1 in math CCW degrees [0..360). Defaults to 0. */
  arm1AngleDeg?: number;
  /** Direction of Arm 2 in math CCW degrees [0..360). Defaults to angleDeg ?? 45. */
  arm2AngleDeg?: number;
}

export interface ImageCrop {
  /** Normalized [0..1] fraction from left edge of the original image. */
  x: number;
  /** Normalized [0..1] fraction from top edge of the original image. */
  y: number;
  /** Normalized (0..1] fraction of the original image width. */
  width: number;
  /** Normalized (0..1] fraction of the original image height. */
  height: number;
}

export interface BoardImageElement extends BaseElement {
  type: 'image';
  assetId: string;
  width: number;
  height: number;
  alt?: string;
  /** Optional non-destructive crop in normalized [0..1] original image coordinates. */
  crop?: ImageCrop;
  /** Preserved original image asset ID before background removal (for "Use original"). */
  originalAssetId?: string;
  /** Optional attribution metadata for images inserted from search. */
  credit?: string;
  sourceUrl?: string;
  author?: string;
  license?: string;
}

export type TextFontId =
  | 'atkinson'
  | 'poppins'
  | 'lora'
  | 'patrick-hand'
  | 'jetbrains-mono'
  | 'fredoka'
  | 'noto-sans-devanagari';

export interface TextElement extends BaseElement {
  type: 'text';
  text: string;
  width: number;
  height: number;
  fontSize: number;
  color: string;
  align?: 'left' | 'center' | 'right';
  fontFamily?: TextFontId;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
}

export interface BackupAsset {
  id: string;
  mimeType: string;
  dataUrl: string;
}

/**
 * Discriminated union of board elements.
 */
export type BoardElement = Stroke | ShapeElement | BoardImageElement | TextElement;

export type BackgroundPattern = 'none' | 'square' | 'dot' | 'isometric' | 'graph';

export interface Background {
  type: 'solid';
  color: string;
  pattern?: BackgroundPattern;
}

export interface Slide {
  id: string;
  width: number;
  height: number;
  background: Background;
  elements: BoardElement[];
  /** Optional scene used exclusively when `project.boardType === 'wireframe'`. */
  wireframe?: WireframeScene;
}

export type BoardType = 'pages' | 'canvas' | 'wireframe';

export interface Project {
  id: string;
  schemaVersion: number;
  name: string;
  /** Defaults to `'pages'` so all existing saved boards and backups open unchanged. */
  boardType?: BoardType;
  slideIds: string[];
  updatedAt: number;
}

export interface ProjectDocument {
  project: Project;
  slides: Slide[];
  assets?: BackupAsset[];
}

export function assertNever(value: never): never {
  throw new Error(`Unhandled board element type: ${JSON.stringify(value)}`);
}

export function createBlankSlide(overrides?: Partial<Omit<Slide, 'id'>>): Slide {
  return {
    id: createId(),
    width: overrides?.width ?? DEFAULT_SLIDE_WIDTH,
    height: overrides?.height ?? DEFAULT_SLIDE_HEIGHT,
    background: overrides?.background ?? {
      type: 'solid',
      color: DEFAULT_BACKGROUND_COLOR,
    },
    elements: overrides?.elements ?? [],
  };
}

export function createDefaultProject(
  name = 'Untitled lesson',
  boardType: BoardType = 'pages',
): ProjectDocument {
  const firstSlide = createBlankSlide();
  return {
    project: {
      id: createId(),
      schemaVersion: SCHEMA_VERSION,
      name,
      boardType,
      slideIds: [firstSlide.id],
      updatedAt: Date.now(),
    },
    slides: [firstSlide],
  };
}
