/**
 * Splits a Wikipedia article summary into individual sentences for easy
 * tap-to-highlight selection on touch screens, tablets, styluses, and desktops.
 * Handles English (`.`, `!`, `?`), Hindi Devanagari danda (`।`, `॥`), and newlines,
 * while avoiding splits on common abbreviations (`Dr.`, `Mr.`, `e.g.`, etc.).
 */
const ABBREV_RE = /\b(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|e\.g|i\.e|No|Fig|Approx)\.$/i;

export function splitSummarySentences(rawText: string): string[] {
  const cleaned = rawText.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];

  const paragraphs = cleaned
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const sentences: string[] = [];

  for (const para of paragraphs) {
    // Split after sentence-ending punctuation followed by whitespace (including Hindi । and ॥).
    const parts = para.split(/(?<=[.!?।॥]["')\]»”’]*)\s+/);
    let buffer = '';

    for (const part of parts) {
      const piece = part.trim();
      if (!piece) continue;
      if (buffer) {
        buffer = `${buffer} ${piece}`;
      } else {
        buffer = piece;
      }
      if (!ABBREV_RE.test(buffer)) {
        sentences.push(buffer);
        buffer = '';
      }
    }
    if (buffer) {
      sentences.push(buffer);
    }
  }

  return sentences.length > 0 ? sentences : [cleaned];
}

/**
 * Joins tapped sentence indices strictly in their original article order.
 */
export function joinSelectedSentences(
  sentences: readonly string[],
  selectedIndices: ReadonlySet<number>,
): string {
  return Array.from(selectedIndices)
    .filter((idx) => idx >= 0 && idx < sentences.length)
    .sort((a, b) => a - b)
    .map((idx) => sentences[idx] ?? '')
    .filter(Boolean)
    .join(' ');
}
