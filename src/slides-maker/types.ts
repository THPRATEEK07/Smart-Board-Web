import type { ImageCrop, ShapeKind, TextFontId } from '../core/model';

export type MakerStep = 1 | 2 | 3 | 4;

export type ContentLayoutType =
  | 'title'
  | 'paragraph'
  | 'points'
  | 'two-columns'
  | 'image-text'
  | 'table';

export type PointsStyle = 'bullets' | 'numbers';

export type LogoCorner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export interface MakerTextStyle {
  fontFamily?: TextFontId;
  fontSize?: number;
  autoSize: boolean;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  align?: 'left' | 'center' | 'right';
}

export interface SlideTextStyles {
  heading: MakerTextStyle;
  subHeading: MakerTextStyle;
  content: MakerTextStyle;
}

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
  subHeading?: string;
}

export interface SlideImageRef {
  assetId: string;
  originalAssetId?: string;
  width: number;
  height: number;
  alt: string;
  crop?: ImageCrop;
}

export interface TableContent {
  rows: string[][];
  hasHeader: boolean;
}

export interface SlideLogoConfig {
  assetId: string;
  width: number;
  height: number;
  corner: LogoCorner;
}

export interface SlideExtraItem {
  id: string;
  kind: 'image' | 'text' | 'shape';
  assetId?: string;
  originalAssetId?: string;
  width: number;
  height: number;
  alt?: string;
  crop?: ImageCrop;
  text?: string;
  shape?: ShapeKind;
  color?: string;
}

export interface SlideExtras {
  logo: SlideLogoConfig | null;
  showPageNumbers: boolean;
  footerText: string;
  items: SlideExtraItem[];
}

export interface MakerSlide {
  id: string;
  design: SlideDesign;
  headline: SlideHeadline;
  layout: ContentLayoutType;
  textStyles?: SlideTextStyles;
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
  extras?: SlideExtras;
}

export interface SlideDeck {
  id: string;
  title: string;
  slides: MakerSlide[];
  updatedAt?: number;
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
  italic?: boolean;
  underline?: boolean;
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

export interface ResolvedShapeBlock {
  x: number;
  y: number;
  width: number;
  height: number;
  shape: ShapeKind;
  color: string;
  strokeWidth: number;
}

export interface ResolvedImageBlock {
  x: number;
  y: number;
  width: number;
  height: number;
  assetId: string;
  alt: string;
  crop?: ImageCrop;
}

/**
 * Fully resolved 1920×1080 slide produced by the automatic layout engine.
 * Used identically for the live preview, Smartboard conversion, and exports.
 */
export interface ResolvedSlide {
  sourceSlideId: string;
  continuationIndex: number; // 0 = first slide, 1+ = "(continued)"
  totalParts: number;
  pageNumber: number;
  totalDeckPages: number;
  backgroundColor: string;
  rects: ResolvedRectBlock[];
  shapes: ResolvedShapeBlock[];
  texts: ResolvedTextBlock[];
  images: ResolvedImageBlock[];
}
