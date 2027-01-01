import { createDefaultMakerSlide } from './themes';
import type { MakerSlide, SlideDesign } from './types';

export interface LessonTemplate {
  id: string;
  name: string;
  description: string;
  build: (design: SlideDesign, barColor: string) => MakerSlide;
}

export const LESSON_TEMPLATES: readonly LessonTemplate[] = [
  {
    id: 'lesson-title',
    name: 'Lesson title',
    description: 'Clean opening slide with subject & date.',
    build: (design, barColor) =>
      createDefaultMakerSlide({
        design: { ...design },
        headline: { showBar: false, barColor, text: 'Lesson title', subHeading: '' },
        layout: 'title',
        titleSubtitle: 'Class, subject, date, or teacher name',
      }),
  },
  {
    id: 'objectives',
    name: 'Objectives',
    description: 'List what students will learn today.',
    build: (design, barColor) =>
      createDefaultMakerSlide({
        design: { ...design },
        headline: {
          showBar: true,
          barColor,
          text: 'Learning objectives',
          subHeading: 'By the end of this lesson, you will be able to:',
        },
        layout: 'points',
        pointsStyle: 'numbers',
        points: [
          'Explain the main idea in your own words.',
          'Solve simple examples step by step.',
          'Apply the concept to a real-life question.',
        ],
      }),
  },
  {
    id: 'explanation',
    name: 'Explanation',
    description: 'Headline, sub-heading, and clear paragraph.',
    build: (design, barColor) =>
      createDefaultMakerSlide({
        design: { ...design },
        headline: {
          showBar: true,
          barColor,
          text: 'Key concept',
          subHeading: 'Read carefully and note important words',
        },
        layout: 'paragraph',
        paragraph:
          'Write a short, clear explanation here. Use everyday words and simple sentences so every student can follow along easily.',
      }),
  },
  {
    id: 'example',
    name: 'Worked example',
    description: 'Step-by-step classroom example.',
    build: (design, barColor) =>
      createDefaultMakerSlide({
        design: { ...design },
        headline: {
          showBar: true,
          barColor,
          text: 'Worked example',
          subHeading: 'Follow each step carefully',
        },
        layout: 'points',
        pointsStyle: 'numbers',
        points: [
          'Write down the given values.',
          'Choose the right rule or formula.',
          'Calculate the result step by step.',
          'Check the answer with units.',
        ],
      }),
  },
  {
    id: 'quiz',
    name: 'Quick quiz',
    description: 'Two-column question & hints slide.',
    build: (design, barColor) =>
      createDefaultMakerSlide({
        design: { ...design },
        headline: {
          showBar: true,
          barColor,
          text: 'Quick quiz',
          subHeading: 'Try on your own before we check together',
        },
        layout: 'two-columns',
        colLeftHeading: 'Questions',
        colLeftBody: '1. Write your first question here.\n\n2. Write your second question here.',
        colRightHeading: 'Hints / Options',
        colRightBody: 'A. First option\nB. Second option\nC. Third option',
      }),
  },
  {
    id: 'summary',
    name: 'Summary',
    description: 'Recap key takeaways at the end of class.',
    build: (design, barColor) =>
      createDefaultMakerSlide({
        design: { ...design },
        headline: {
          showBar: true,
          barColor,
          text: 'Summary',
          subHeading: 'Key points to remember',
        },
        layout: 'points',
        pointsStyle: 'bullets',
        points: [
          'First takeaway from today’s lesson.',
          'Second important formula or rule.',
          'Practice homework or next class topic.',
        ],
      }),
  },
] as const;
