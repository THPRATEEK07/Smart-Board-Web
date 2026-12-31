import { describe, expect, it } from 'vitest';
import { buildPdfFromPageImages } from './exporters';

// Valid tiny 1x1 PNG byte array (decoded via Web API so tsconfig needs no Node globals).
const TINY_PNG_B64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const TINY_PNG = Uint8Array.from(atob(TINY_PNG_B64), (ch) => ch.charCodeAt(0));

describe('Phase 5 export', () => {
  it('builds a valid multi-page PDF including large 50-page deck', async () => {
    const pages = Array.from({ length: 50 }, () => ({
      bytes: new Uint8Array(TINY_PNG),
      format: 'png' as const,
      width: 960,
      height: 540,
    }));
    const bytes = await buildPdfFromPageImages(pages);
    expect(bytes.byteLength).toBeGreaterThan(500);
    const header = new TextDecoder().decode(bytes.slice(0, 5));
    expect(header).toBe('%PDF-');
  });

  it('respects cancellation via AbortSignal', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      buildPdfFromPageImages(
        [{ bytes: new Uint8Array(TINY_PNG), format: 'png', width: 960, height: 540 }],
        controller.signal,
      ),
    ).rejects.toThrow(/Cancelled/i);
  });
});
