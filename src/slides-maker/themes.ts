import { createId } from '../shared/utils/id';
import type { MakerSlide, SlideDeck, SlideDesign } from './types';

export interface ThemePreset {
  id: string;
  name: string;
  design: SlideDesign;
  defaultBarColor: string;
}

export const THEME_PRESETS: readonly ThemePreset[] = [
  {
    id: 'clean-white',
    name: 'Clean white',
    design: {
      themeId: 'clean-white',
      backgroundColor: '#FFFFFF',
      fontFamily: 'atkinson',
      accentColor: '#2563EB',
    },
    defaultBarColor: '#2563EB',
  },
  {
    id: 'soft-cream',
    name: 'Soft cream',
    design: {
      themeId: 'soft-cream',
      backgroundColor: '#FAF5EB',
      fontFamily: 'lora',
      accentColor: '#8C4A27',
    },
    defaultBarColor: '#8C4A27',
  },
  {
    id: 'sky-slate',
    name: 'Sky slate',
    design: {
      themeId: 'sky-slate',
      backgroundColor: '#EFF6FF',
      fontFamily: 'poppins',
      accentColor: '#1E40AF',
    },
    defaultBarColor: '#1E3A8A',
  },
  {
    id: 'chalkboard-green',
    name: 'Chalkboard green',
    design: {
      themeId: 'chalkboard-green',
      backgroundColor: '#1F4A36',
      fontFamily: 'patrick-hand',
      accentColor: '#FAD02C',
    },
    defaultBarColor: '#143325',
  },
  {
    id: 'midnight-navy',
    name: 'Midnight navy',
    design: {
      themeId: 'midnight-navy',
      backgroundColor: '#172554',
      fontFamily: 'atkinson',
      accentColor: '#60A5FA',
    },
    defaultBarColor: '#0F172A',
  },
  {
    id: 'warm-sage',
    name: 'Warm sage',
    design: {
      themeId: 'warm-sage',
      backgroundColor: '#F0F5F1',
      fontFamily: 'fredoka',
      accentColor: '#1E7A46',
    },
    defaultBarColor: '#1E7A46',
  },
] as const;

export const BACKGROUND_SWATCHES = [
  { label: 'White', hex: '#FFFFFF' },
  { label: 'Warm cream', hex: '#FAF5EB' },
  { label: 'Soft sky', hex: '#EFF6FF' },
  { label: 'Warm sage', hex: '#F0F5F1' },
  { label: 'Soft amber', hex: '#FEF3C7' },
  { label: 'Chalkboard green', hex: '#1F4A36' },
  { label: 'Midnight navy', hex: '#172554' },
  { label: 'Charcoal', hex: '#17191C' },
] as const;

export const BAR_COLOR_SWATCHES = [
  { label: 'Blue', hex: '#2563EB' },
  { label: 'Navy', hex: '#1E3A8A' },
  { label: 'Teal', hex: '#0F766E' },
  { label: 'Forest green', hex: '#1E7A46' },
  { label: 'Terracotta', hex: '#8C4A27' },
  { label: 'Plum', hex: '#6D28D9' },
  { label: 'Gold', hex: '#FAD02C' },
  { label: 'Charcoal', hex: '#1B2028' },
] as const;

export function createDefaultMakerSlide(
  overrides?: Partial<MakerSlide>,
): MakerSlide {
  const theme = THEME_PRESETS[0]?.design ?? {
    themeId: 'clean-white',
    backgroundColor: '#FFFFFF',
    fontFamily: 'atkinson' as const,
    accentColor: '#2563EB',
  };
  return {
    id: createId(),
    design: { ...theme },
    headline: {
      showBar: true,
      barColor: '#2563EB',
      text: 'Slide heading',
    },
    layout: 'points',
    titleSubtitle: 'Class, subject, or date',
    paragraph: '',
    pointsStyle: 'bullets',
    points: ['First key point', 'Second key point'],
    colLeftHeading: 'Column 1',
    colLeftBody: '',
    colRightHeading: 'Column 2',
    colRightBody: '',
    image: null,
    imageSide: 'left',
    imageText: '',
    table: {
      hasHeader: true,
      rows: [
        ['Item', 'Detail'],
        ['Row 1', 'Value 1'],
        ['Row 2', 'Value 2'],
      ],
    },
    ...overrides,
  };
}

export function createDefaultSlideDeck(): SlideDeck {
  return {
    id: createId(),
    title: 'New presentation',
    slides: [
      createDefaultMakerSlide({
        layout: 'title',
        headline: { showBar: false, barColor: '#2563EB', text: 'Lesson title' },
        titleSubtitle: 'Add your class, subject, or teacher name',
      }),
    ],
  };
}
