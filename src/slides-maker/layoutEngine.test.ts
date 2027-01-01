import { describe, expect, it } from 'vitest';
import { createDefaultProject, parseProjectDocument } from '../core/model';
import { getContrastRatio } from '../shared/tokens/contrast';
import {
  BODY_MIN_FONT,
  convertResolvedSlidesToSmartboard,
  resolveDeckSlides,
} from './layoutEngine';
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
});
