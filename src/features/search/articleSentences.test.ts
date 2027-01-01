import { describe, expect, it } from 'vitest';
import { joinSelectedSentences, splitSummarySentences } from './articleSentences';

describe('Article summary sentence splitting & ordering', () => {
  it('splits English sentences while preserving common abbreviations', () => {
    const text =
      'Dr. Vikram Sarabhai founded ISRO. He led India into space! Many students admire him?';
    const parts = splitSummarySentences(text);
    expect(parts).toEqual([
      'Dr. Vikram Sarabhai founded ISRO.',
      'He led India into space!',
      'Many students admire him?',
    ]);
  });

  it('splits Hindi Devanagari sentences ending in danda (।)', () => {
    const text =
      'जल चक्र पृथ्वी पर पानी की निरंतर गति है। सूर्य की गर्मी से पानी भाप बनता है। फिर वह बादल बनकर बरसता है।';
    const parts = splitSummarySentences(text);
    expect(parts).toHaveLength(3);
    expect(parts[0]).toBe('जल चक्र पृथ्वी पर पानी की निरंतर गति है।');
    expect(parts[2]).toBe('फिर वह बादल बनकर बरसता है।');
  });

  it('joins multiple tapped sentences in their original order regardless of tap order', () => {
    const sentences = ['First.', 'Second.', 'Third.', 'Fourth.'];
    const selected = new Set([3, 0, 2]);
    expect(joinSelectedSentences(sentences, selected)).toBe('First. Third. Fourth.');
  });
});
