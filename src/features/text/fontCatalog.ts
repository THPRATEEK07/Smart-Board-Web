import type { TextElement, TextFontId } from '../../core/model';

export const TEXT_SIZE_PRESETS = [
  12, 16, 20, 24, 28, 32, 40, 48, 64, 72, 96,
] as const;

export interface TextFontOption {
  id: TextFontId;
  label: string;
  cssFamily: string;
  load?: () => Promise<unknown>;
}

const DEVANAGARI_FALLBACK =
  "'Noto Sans Devanagari', 'Nirmala UI', 'Kohinoor Devanagari'";

export const TEXT_FONTS: readonly TextFontOption[] = [
  {
    id: 'atkinson',
    label: 'Atkinson Hyperlegible (Plain)',
    cssFamily: `'Atkinson Hyperlegible', ${DEVANAGARI_FALLBACK}, system-ui, sans-serif`,
  },
  {
    id: 'poppins',
    label: 'Poppins (Clean)',
    cssFamily: `'Poppins', ${DEVANAGARI_FALLBACK}, system-ui, sans-serif`,
    load: () =>
      Promise.all([
        import('@fontsource/poppins/400.css'),
        import('@fontsource/poppins/700.css'),
        import('@fontsource/poppins/400-italic.css'),
        import('@fontsource/poppins/700-italic.css'),
      ]),
  },
  {
    id: 'lora',
    label: 'Lora (Serif)',
    cssFamily: `'Lora', ${DEVANAGARI_FALLBACK}, Georgia, serif`,
    load: () =>
      Promise.all([
        import('@fontsource/lora/400.css'),
        import('@fontsource/lora/700.css'),
        import('@fontsource/lora/400-italic.css'),
        import('@fontsource/lora/700-italic.css'),
      ]),
  },
  {
    id: 'patrick-hand',
    label: 'Patrick Hand (Handwriting)',
    cssFamily: `'Patrick Hand', ${DEVANAGARI_FALLBACK}, cursive, sans-serif`,
    load: () => import('@fontsource/patrick-hand/400.css'),
  },
  {
    id: 'jetbrains-mono',
    label: 'JetBrains Mono (Code)',
    cssFamily: `'JetBrains Mono', ${DEVANAGARI_FALLBACK}, ui-monospace, monospace`,
    load: () =>
      Promise.all([
        import('@fontsource/jetbrains-mono/400.css'),
        import('@fontsource/jetbrains-mono/700.css'),
        import('@fontsource/jetbrains-mono/400-italic.css'),
        import('@fontsource/jetbrains-mono/700-italic.css'),
      ]),
  },
  {
    id: 'fredoka',
    label: 'Fredoka (Rounded)',
    cssFamily: `'Fredoka', ${DEVANAGARI_FALLBACK}, system-ui, sans-serif`,
    load: () =>
      Promise.all([
        import('@fontsource/fredoka/400.css'),
        import('@fontsource/fredoka/700.css'),
      ]),
  },
  {
    id: 'noto-sans-devanagari',
    label: 'Noto Sans Devanagari (हिन्दी)',
    cssFamily: `'Noto Sans Devanagari', 'Atkinson Hyperlegible', 'Nirmala UI', 'Kohinoor Devanagari', sans-serif`,
    load: () =>
      Promise.all([
        import('@fontsource/noto-sans-devanagari/400.css'),
        import('@fontsource/noto-sans-devanagari/700.css'),
      ]),
  },
] as const;

export const DEFAULT_FONT_FAMILY_CSS = TEXT_FONTS[0]?.cssFamily ?? 'sans-serif';

const loadedFonts = new Map<TextFontId, Promise<void>>();

export function hasDevanagari(text: string): boolean {
  return /[\u0900-\u097F]/.test(text);
}

export function resolveFontFamilyCss(fontId?: TextFontId): string {
  if (!fontId) return DEFAULT_FONT_FAMILY_CSS;
  return TEXT_FONTS.find((f) => f.id === fontId)?.cssFamily ?? DEFAULT_FONT_FAMILY_CSS;
}

export function resolveFontStyleString(
  bold?: boolean,
  italic?: boolean,
): 'normal' | 'bold' | 'italic' | 'bold italic' {
  if (bold && italic) return 'bold italic';
  if (bold) return 'bold';
  if (italic) return 'italic';
  return 'normal';
}

export function resolveCanvasFontString(element: Pick<TextElement, 'fontSize' | 'fontFamily' | 'bold' | 'italic'>): string {
  const parts: string[] = [];
  if (element.italic) parts.push('italic');
  if (element.bold) parts.push('bold');
  parts.push(`${element.fontSize}px`);
  parts.push(resolveFontFamilyCss(element.fontFamily));
  return parts.join(' ');
}

export function ensureFontLoaded(fontId?: TextFontId): Promise<void> {
  if (!fontId || fontId === 'atkinson') {
    return typeof document !== 'undefined' && document.fonts?.ready
      ? document.fonts.ready.then(() => undefined).catch(() => undefined)
      : Promise.resolve();
  }
  const existing = loadedFonts.get(fontId);
  if (existing) return existing;

  const entry = TEXT_FONTS.find((f) => f.id === fontId);
  if (!entry?.load) return Promise.resolve();

  const promise = entry
    .load()
    .then(async () => {
      if (typeof document !== 'undefined' && document.fonts?.ready) {
        const primary = entry.cssFamily.split(',')[0]?.trim() ?? '';
        if (primary && document.fonts.load) {
          await document.fonts.load(`400 24px ${primary}`).catch(() => undefined);
          await document.fonts.load(`700 24px ${primary}`).catch(() => undefined);
        }
        await document.fonts.ready.catch(() => undefined);
      }
    })
    .catch(() => undefined);

  loadedFonts.set(fontId, promise);
  return promise;
}

export async function ensureFontsForTextElement(
  element: Pick<TextElement, 'fontFamily' | 'text'>,
): Promise<void> {
  const tasks: Promise<void>[] = [];
  if (element.fontFamily && element.fontFamily !== 'atkinson') {
    tasks.push(ensureFontLoaded(element.fontFamily));
  }
  if (hasDevanagari(element.text)) {
    tasks.push(ensureFontLoaded('noto-sans-devanagari'));
  }
  await Promise.all(tasks);
}

export function ensureAllPreviewFontsLoaded(): Promise<void> {
  return Promise.all(TEXT_FONTS.map((f) => ensureFontLoaded(f.id))).then(() => undefined);
}
