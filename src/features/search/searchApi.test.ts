import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildCreditLine,
  clearSearchCacheForTests,
  fetchWikipediaSummary,
  searchOpenverseImages,
  searchWikimediaImages,
  searchWikipediaArticles,
} from './searchApi';

describe('Search API client', () => {
  beforeEach(() => {
    clearSearchCacheForTests();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('builds concise credit lines and filters unsafe Wikimedia images', async () => {
    expect(buildCreditLine('Jane Doe', 'CC BY 4.0', 'Wikimedia Commons')).toBe(
      'Jane Doe · CC BY 4.0 · Wikimedia Commons',
    );

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        query: {
          pages: {
            1: {
              pageid: 1,
              title: 'File:Solar_diagram.png',
              imageinfo: [
                {
                  url: 'https://upload.wikimedia.org/solar.png',
                  thumburl: 'https://upload.wikimedia.org/solar-thumb.png',
                  width: 800,
                  height: 600,
                  mime: 'image/png',
                  descriptionurl: 'https://commons.wikimedia.org/wiki/File:Solar_diagram.png',
                  extmetadata: {
                    Artist: { value: '<a>Science Author</a>' },
                    LicenseShortName: { value: 'CC BY-SA 4.0' },
                    Categories: { value: 'Astronomy' },
                  },
                },
              ],
            },
            2: {
              pageid: 2,
              title: 'File:Explicit_nsfw_item.jpg',
              imageinfo: [
                {
                  url: 'https://upload.wikimedia.org/bad.jpg',
                  width: 500,
                  height: 500,
                  mime: 'image/jpeg',
                },
              ],
            },
          },
        },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await searchWikimediaImages('solar system');
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.items).toHaveLength(1);
    expect(res.items[0]?.author).toBe('Science Author');
    expect(res.items[0]?.license).toBe('CC BY-SA 4.0');
    expect(res.items[0]?.credit).toContain('Wikimedia Commons');

    // Second call must hit cache without hitting fetch again!
    const cached = await searchWikimediaImages('solar system');
    expect(cached.ok && cached.cached).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('requests mature=false on Openverse and shows a plain message on HTTP 429', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      headers: new Headers({ 'retry-after': '45' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await searchOpenverseImages('volcano');
    expect(fetchMock.mock.calls[0]?.[0]).toContain('mature=false');
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.rateLimited).toBe(true);
    expect(res.error.toLowerCase()).toContain('limit');
  });

  it('searches English and Hindi Wikipedia articles and fetches summaries', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          query: {
            search: [{ pageid: 101, title: 'प्रकाश संश्लेषण', snippet: 'पौधे भोजन बनाते हैं' }],
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          title: 'प्रकाश संश्लेषण',
          extract: 'प्रकाश संश्लेषण वह क्रिया है जिसमें पौधे सूर्य के प्रकाश से भोजन बनाते हैं।',
          content_urls: { desktop: { page: 'https://hi.wikipedia.org/wiki/प्रकाश_संश्लेषण' } },
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const hits = await searchWikipediaArticles('प्रकाश संश्लेषण', 'hi');
    expect(hits.ok).toBe(true);
    if (!hits.ok) return;
    expect(hits.items[0]?.title).toBe('प्रकाश संश्लेषण');

    const sum = await fetchWikipediaSummary('प्रकाश संश्लेषण', 'hi');
    expect(sum.ok).toBe(true);
    if (!sum.ok) return;
    expect(sum.summary.credit).toContain('Hindi Wikipedia');
    expect(sum.summary.extract).toContain('सूर्य');
  });
});
