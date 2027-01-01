import { describe, expect, it } from 'vitest';
import { createDefaultProject, parseProjectDocument, type ShapeElement, type TextElement } from '../core/model';
import { resolveTextBackdropColor } from '../features/text/textBackdrop';
import { getContrastRatio } from '../shared/tokens/contrast';
import {
  BODY_MIN_FONT,
  convertResolvedSlidesToSmartboard,
  resolveDeckSlides,
} from './layoutEngine';
import { LESSON_TEMPLATES } from './lessonTemplates';
import { createDefaultMakerSlide, createDefaultSlideDeck } from './themes';

describe('Create slides automatic layout engine', () => {
  it('splits overflowing bullet points onto "(continued)" slides without losing words and reflows on delete', () => {
    const deck = createDefaultSlideDeck();
    const manyPoints = Array.from(
      { length: 18 },
      (_, i) => `Point number ${i + 1}: clear classroom explanation sentence with enough detail to wrap naturally.`,
    );
    deck.slides = [
      createDefaultMakerSlide({
        layout: 'points',
        pointsStyle: 'bullets',
        headline: { showBar: true, barColor: '#2563EB', text: 'Photosynthesis' },
        points: manyPoints,
      }),
    ];

    const resolved = resolveDeckSlides(deck);
    expect(resolved.length).toBeGreaterThan(1);
    expect(resolved[0]?.texts[0]?.text).toBe('Photosynthesis');
    expect(resolved[1]?.texts[0]?.text).toBe('Photosynthesis (continued)');

    // Every single point must appear intact across the generated slides
    const combinedText = resolved.map((s) => s.texts.map((t) => t.text).join('\n')).join('\n');
    for (const pt of manyPoints) {
      expect(combinedText).toContain(pt);
    }

    // Readable minimum font size respected
    for (const slide of resolved) {
      for (const t of slide.texts) {
        expect(t.fontSize).toBeGreaterThanOrEqual(BODY_MIN_FONT);
      }
    }

    // Editing / deleting content reflows back to 1 slide!
    const first = deck.slides[0];
    if (!first) throw new Error('Expected slide');
    first.points = manyPoints.slice(0, 3);
    const reflowed = resolveDeckSlides(deck);
    expect(reflowed).toHaveLength(1);
  });

  it('splits long paragraphs between sentences (never mid-word) including Hindi Devanagari text', () => {
    const sentence = 'प्रकाश संश्लेषण वह प्रक्रिया है जिसमें पौधे सूर्य के प्रकाश से भोजन बनाते हैं।';
    const deck = createDefaultSlideDeck();
    deck.slides = [
      createDefaultMakerSlide({
        layout: 'paragraph',
        headline: { showBar: true, barColor: '#1E7A46', text: 'विज्ञान पाठ' },
        paragraph: Array.from({ length: 45 }, () => sentence).join(' '),
      }),
    ];

    const resolved = resolveDeckSlides(deck);
    expect(resolved.length).toBeGreaterThan(1);
    expect(resolved[1]?.texts[0]?.text).toContain('(continued)');
    const combined = resolved.map((s) => s.texts.map((t) => t.text).join(' ')).join(' ');
    expect(combined).toContain('प्रकाश संश्लेषण');
    expect(combined.split('प्रकाश संश्लेषण').length - 1).toBe(45);
  });

  it('splits large tables between rows and repeats the header row on continuation slides', () => {
    const rows = [
      ['Country', 'Capital'],
      ...Array.from({ length: 20 }, (_, i) => [`Country ${i + 1}`, `Capital city ${i + 1}`]),
    ];
    const deck = createDefaultSlideDeck();
    deck.slides = [
      createDefaultMakerSlide({
        layout: 'table',
        headline: { showBar: true, barColor: '#1E3A8A', text: 'Geography table' },
        table: { hasHeader: true, rows },
      }),
    ];

    const resolved = resolveDeckSlides(deck);
    expect(resolved.length).toBeGreaterThan(1);
    // Header repeated on every continuation slide
    for (const s of resolved) {
      const texts = s.texts.map((t) => t.text);
      expect(texts).toContain('Country');
      expect(texts).toContain('Capital');
    }
    const allTexts = resolved.flatMap((s) => s.texts.map((t) => t.text));
    expect(allTexts).toContain('Country 1');
    expect(allTexts).toContain('Country 20');
  });

  it('keeps text readable on dark, green, and light themes and converts to valid Smartboard documents', () => {
    const deck = createDefaultSlideDeck();
    deck.slides = [
      createDefaultMakerSlide({
        layout: 'title',
        design: { themeId: 'dark', backgroundColor: '#172554', fontFamily: 'atkinson', accentColor: '#60A5FA' },
        headline: { showBar: true, barColor: '#FAD02C', text: 'Dark theme title' },
        titleSubtitle: 'Readable subtitle',
      }),
      createDefaultMakerSlide({
        layout: 'points',
        design: { themeId: 'green', backgroundColor: '#1F4A36', fontFamily: 'patrick-hand', accentColor: '#FAD02C' },
        headline: { showBar: true, barColor: '#FAD02C', text: 'Green board' },
        points: ['Alpha', 'Beta'],
      }),
    ];

    const resolved = resolveDeckSlides(deck);
    for (const s of resolved) {
      for (const t of s.texts) {
        // Every body text has clear contrast against its background or bar
        if (s.rects.length === 0 || t.y > 160) {
          expect(getContrastRatio(t.color, s.backgroundColor)).toBeGreaterThanOrEqual(4.5);
        }
      }
    }

    const smartSlides = convertResolvedSlidesToSmartboard(resolved);
    const project = createDefaultProject('From slides');
    project.slides = smartSlides;
    project.project.slideIds = smartSlides.map((s) => s.id);
    const parsed = parseProjectDocument(project);
    expect(parsed.ok).toBe(true);
  });

  it('keeps long wrapping heading & sub-heading clear of content and repeats sub-heading on (continued) slides', () => {
    const deck = createDefaultSlideDeck();
    deck.slides = [
      createDefaultMakerSlide({
        layout: 'points',
        headline: {
          showBar: true,
          barColor: '#2563EB',
          text: 'Very long lesson heading that definitely wraps onto two lines for classroom visibility',
          subHeading: 'Class 9 Science — Chapter 6: Tissues and Organ Systems',
        },
        points: Array.from(
          { length: 20 },
          (_, i) => `Point ${i + 1}: important classroom note about cells and tissues.`,
        ),
      }),
    ];

    const resolved = resolveDeckSlides(deck);
    expect(resolved.length).toBeGreaterThan(1);
    for (const slide of resolved) {
      const heading = slide.texts[0];
      const sub = slide.texts[1];
      const body = slide.texts[2];
      expect(sub?.text).toBe('Class 9 Science — Chapter 6: Tissues and Organ Systems');
      // Zero overlap between heading, sub-heading, and body!
      if (heading && sub) {
        expect(sub.y).toBeGreaterThanOrEqual(heading.y + heading.height - 4);
      }
      if (sub && body) {
        expect(body.y).toBeGreaterThanOrEqual(sub.y + sub.height - 4);
      }
    }
  });

  it('respects fixed manual font size (autoSize: false) and splits instead of shrinking', () => {
    const deck = createDefaultSlideDeck();
    deck.slides = [
      createDefaultMakerSlide({
        layout: 'points',
        headline: { showBar: true, barColor: '#1E7A46', text: 'Fixed size test' },
        textStyles: {
          heading: { autoSize: true },
          subHeading: { autoSize: true },
          content: {
            autoSize: false,
            fontSize: 64,
            fontFamily: 'lora',
            bold: true,
            italic: true,
            underline: true,
            align: 'center',
            color: '#1D5CD7',
          },
        },
        points: [
          'First big point',
          'Second big point',
          'Third big point',
          'Fourth big point',
          'Fifth big point',
          'Sixth big point',
          'Seventh big point',
        ],
      }),
    ];

    const resolved = resolveDeckSlides(deck);
    expect(resolved.length).toBeGreaterThan(1);
    for (const s of resolved) {
      const body = s.texts.find((t) => t.text.includes('•'));
      expect(body?.fontSize).toBe(64);
      expect(body?.fontFamily).toBe('lora');
      expect(body?.bold).toBe(true);
      expect(body?.italic).toBe(true);
      expect(body?.underline).toBe(true);
      expect(body?.align).toBe('center');
      expect(body?.color).toBe('#1D5CD7');
    }

    const smart = convertResolvedSlidesToSmartboard(resolved);
    const firstBody = smart[0]?.elements.find((e) => e.type === 'text' && e.text.includes('•'));
    expect(firstBody?.type === 'text' && firstBody.fontSize).toBe(64);
    expect(firstBody?.type === 'text' && firstBody.fontFamily).toBe('lora');
    expect(firstBody?.type === 'text' && firstBody.italic).toBe(true);
    expect(firstBody?.type === 'text' && firstBody.underline).toBe(true);
  });

  it('builds valid slides from all 6 lesson templates', () => {
    expect(LESSON_TEMPLATES).toHaveLength(6);
    const deck = createDefaultSlideDeck();
    deck.slides = LESSON_TEMPLATES.map((tpl) =>
      tpl.build(
        {
          themeId: 'classroom-light',
          backgroundColor: '#FFFFFF',
          fontFamily: 'atkinson',
          accentColor: '#2563EB',
        },
        '#2563EB',
      ),
    );
    const resolved = resolveDeckSlides(deck);
    expect(resolved.length).toBeGreaterThanOrEqual(6);

    const smartSlides = convertResolvedSlidesToSmartboard(resolved);
    const project = createDefaultProject('Lesson deck');
    project.slides = smartSlides;
    project.project.slideIds = smartSlides.map((s) => s.id);
    expect(parseProjectDocument(project).ok).toBe(true);
  });

  it('reserves space for logos, footers, and page numbers without overlapping headings or body', () => {
    const deck = createDefaultSlideDeck();
    deck.slides = [
      createDefaultMakerSlide({
        layout: 'points',
        headline: { showBar: true, barColor: '#2563EB', text: 'Solar System' },
        points: ['Sun', 'Earth', 'Mars'],
        extras: {
          logo: { assetId: 'logo-1', width: 200, height: 100, corner: 'top-left' },
          showPageNumbers: true,
          footerText: 'Class 6 Science',
          items: [],
        },
      }),
      createDefaultMakerSlide({
        layout: 'paragraph',
        headline: { showBar: false, barColor: '#2563EB', text: 'Summary' },
        paragraph: 'Planets orbit the Sun.',
        extras: {
          logo: { assetId: 'logo-1', width: 200, height: 100, corner: 'bottom-right' },
          showPageNumbers: true,
          footerText: 'Class 6 Science',
          items: [],
        },
      }),
    ];

    const resolved = resolveDeckSlides(deck);
    expect(resolved).toHaveLength(2);

    const s1 = resolved[0];
    const topLogo = s1?.images[0];
    const s1Heading = s1?.texts[0];
    if (!s1 || !topLogo || !s1Heading) throw new Error('Expected slide 1 with logo and heading');
    expect(s1Heading.x).toBeGreaterThanOrEqual(topLogo.x + topLogo.width);
    expect(s1.texts.some((t) => t.text === '1 / 2')).toBe(true);
    expect(s1.texts.some((t) => t.text === 'Class 6 Science')).toBe(true);

    const s2 = resolved[1];
    const bottomLogo = s2?.images[0];
    const pageNum = s2?.texts.find((t) => t.text === '2 / 2');
    if (!s2 || !bottomLogo || !pageNum) throw new Error('Expected slide 2 with bottom logo and page number');
    expect(pageNum.x + pageNum.width).toBeLessThanOrEqual(bottomLogo.x);
  });

  it('preserves cropped image aspect ratios, extra shapes, and headline bar backdrop contrast', () => {
    const deck = createDefaultSlideDeck();
    deck.slides = [
      createDefaultMakerSlide({
        layout: 'image-text',
        headline: { showBar: true, barColor: '#1E3A8A', text: 'Geometry' },
        image: {
          assetId: 'img-1',
          width: 1000,
          height: 500,
          alt: 'Cropped photo',
          crop: { x: 0.25, y: 0, width: 0.25, height: 1 }, // visible 250x500 => 1:2 portrait!
        },
        imageText: 'Observe the shape beside the photo.',
        extras: {
          logo: null,
          showPageNumbers: false,
          footerText: '',
          items: [
            {
              id: 'shape-1',
              kind: 'shape',
              shape: 'triangle',
              color: '#1E3A8A',
              width: 260,
              height: 260,
              alt: 'triangle',
            },
          ],
        },
      }),
    ];

    const resolved = resolveDeckSlides(deck);
    const imgBlock = resolved[0]?.images[0];
    expect(imgBlock).toBeTruthy();
    if (imgBlock) {
      expect(imgBlock.height).toBeGreaterThan(imgBlock.width);
    }
    expect(resolved[0]?.shapes).toHaveLength(1);

    const smart = convertResolvedSlidesToSmartboard(resolved);
    const slide = smart[0];
    const bar = slide?.elements.find((e): e is ShapeElement => e.type === 'shape' && e.shape === 'rectangle');
    const heading = slide?.elements.find((e): e is TextElement => e.type === 'text' && e.text === 'Geometry');
    if (!slide || !bar || !heading) throw new Error('Expected Smartboard bar and heading');
    expect(resolveTextBackdropColor(heading, slide.elements, '#FFFFFF')).toBe(bar.fillColor);

    const project = createDefaultProject('Extras check');
    project.slides = smart;
    project.project.slideIds = smart.map((s) => s.id);
    expect(parseProjectDocument(project).ok).toBe(true);
  });
});
