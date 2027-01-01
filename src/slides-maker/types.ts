import type { TextFontId } from '../core/model';

export type MakerStep = 1 | 2 | 3;

export type ContentLayoutType =
  | 'title'
  | 'paragraph'
  | 'points'
  | 'two-columns'
  | 'image-text'
  | 'table';

export type PointsStyle = 'bullets' | 'numbers';

export interface SlideDesign {
  themeId: string;
  backgroundColor: string;
  fontFamily: TextFontId;
  accentColor: string;
}

export interface SlideHeadline {
  showBar: boolean;
  barColor: string;
  text: string;
}

export interface SlideImageRef {
  assetId: string;
  width: number;
  height: number;
  alt: string;
}

export interface TableContent {
  rows: string[][];
  hasHeader: boolean;
}

export interface MakerSlide {
  id: string;
  design: SlideDesign;
  headline: SlideHeadline;
  layout: ContentLayoutType;
  // Content fields (preserved when switching layout so teachers never lose typed text)
  titleSubtitle: string;
  paragraph: string;
  pointsStyle: PointsStyle;
  points: string[];
  colLeftHeading: string;
  colLeftBody: string;
  colRightHeading: string;
  colRightBody: string;
  image: SlideImageRef | null;
  imageSide: 'left' | 'right';
  imageText: string;
  table: TableContent;
}

export interface SlideDeck {
  id: string;
  title: string;
  slides: MakerSlide[];
}

export interface ResolvedTextBlock {
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  fontSize: number;
  color: string;
  fontFamily: TextFontId;
  bold?: boolean;
  align?: 'left' | 'center' | 'right';
}

export interface ResolvedRectBlock {
  x: number;
  y: number;
  width: number;
  height: number;
  fillColor: string;
  strokeColor?: string;
  strokeWidth?: number;
}

export interface ResolvedImageBlock {
  x: number;
  y: number;
  width: number;
  height: number;
  assetId: string;
  alt: string;
}

/**
 * Fully resolved 1920×1080 slide produced by the automatic layout engine.
 * Used identically for the live preview AND for converting to editable Smartboard elements.
 */
export interface ResolvedSlide {
  sourceSlideId: string;
  continuationIndex: number; // 0 = first slide, 1+ = "(continued)"
  totalParts: number;
  backgroundColor: string;
  rects: ResolvedRectBlock[];
  texts: ResolvedTextBlock[];
  images: ResolvedImageBlock[];
}
