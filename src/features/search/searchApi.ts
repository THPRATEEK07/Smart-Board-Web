export type ImageSearchSource = 'wikimedia' | 'openverse';
export type ArticleLang = 'en' | 'hi';

export interface SearchImageItem {
  id: string;
  title: string;
  thumbnailUrl: string;
  fullUrl: string;
  mimeType: string;
  width: number;
  height: number;
  source: ImageSearchSource;
  sourceLabel: string;
  sourceUrl: string;
  author: string;
  license: string;
  credit: string;
}

export interface SearchArticleHit {
  pageId: number;
  title: string;
  snippet: string;
  lang: ArticleLang;
}

export interface ArticleSummary {
  title: string;
  extract: string;
  url: string;
  lang: ArticleLang;
  credit: string;
}

export type SearchResult<T> =
  | { ok: true; items: T[]; cached?: boolean }
  | { ok: false; rateLimited?: boolean; offline?: boolean; error: string };

const SAFE_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml',
]);

// Client-side filter supplementing Openverse `mature=false` (Wikimedia Commons
// anonymous API does not provide a strict SafeSearch flag).
const BLOCKED_TERMS_RE =
  /\b(nsfw|porn|pornography|xxx|nude|nudity|naked|erotic|explicit|hentai|fetish|genital|sex\s+act|playboy|onlyfans|adult\s+only|18\+)\b/i;

const CACHE_TTL_MS = 10 * 60 * 1000;
const SESSION_PREFIX = 'sketora-search-cache-v1:';
const memoryCache = new Map<string, { expiresAt: number; items: unknown }>();
const rateLimitUntil = new Map<string, number>();

export function clearSearchCacheForTests(): void {
  memoryCache.clear();
  rateLimitUntil.clear();
  try {
    if (typeof sessionStorage !== 'undefined') {
      const toDelete: string[] = [];
      for (let i = 0; i < sessionStorage.length; i += 1) {
        const key = sessionStorage.key(i);
        if (key?.startsWith(SESSION_PREFIX)) toDelete.push(key);
      }
      for (const k of toDelete) sessionStorage.removeItem(k);
    }
  } catch {
    // Ignore restricted storage
  }
}

function readCache<T>(key: string): T | null {
  const now = Date.now();
  const mem = memoryCache.get(key);
  if (mem && mem.expiresAt > now) return mem.items as T;
  if (mem) memoryCache.delete(key);

  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(SESSION_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { expiresAt?: number; items?: unknown };
    if (typeof parsed.expiresAt === 'number' && parsed.expiresAt > now && parsed.items) {
      memoryCache.set(key, { expiresAt: parsed.expiresAt, items: parsed.items });
      return parsed.items as T;
    }
    sessionStorage.removeItem(SESSION_PREFIX + key);
  } catch {
    // Ignore corrupt/blocked storage
  }
  return null;
}

function writeCache<T>(key: string, items: T): void {
  const entry = { expiresAt: Date.now() + CACHE_TTL_MS, items };
  memoryCache.set(key, entry);
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(SESSION_PREFIX + key, JSON.stringify(entry));
    }
  } catch {
    // Ignore quota errors
  }
}

function stripHtml(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isProbablySafeText(text: string): boolean {
  const normalized = text.replace(/[_-]+/g, ' ');
  return !BLOCKED_TERMS_RE.test(normalized);
}

export function buildCreditLine(author: string, license: string, sourceLabel: string): string {
  const parts = [author.trim(), license.trim(), sourceLabel.trim()].filter(Boolean);
  return parts.join(' · ').slice(0, 380);
}

function checkRateLimit(bucket: string): string | null {
  const until = rateLimitUntil.get(bucket) ?? 0;
  const remainingMs = until - Date.now();
  if (remainingMs > 0) {
    const secs = Math.max(5, Math.ceil(remainingMs / 1000));
    return `Too many searches right now. Please wait about ${secs} seconds and try again.`;
  }
  return null;
}

function recordRateLimit(bucket: string, retryAfterHeader: string | null): void {
  const parsedSec = retryAfterHeader ? Number.parseInt(retryAfterHeader, 10) : Number.NaN;
  const waitSec = Number.isFinite(parsedSec) && parsedSec > 0 ? Math.min(parsedSec, 300) : 60;
  rateLimitUntil.set(bucket, Date.now() + waitSec * 1000);
}

function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

interface WikimediaResponse {
  query?: {
    pages?: Record<
      string,
      {
        pageid?: number;
        title?: string;
        imageinfo?: Array<{
          url?: string;
          thumburl?: string;
          width?: number;
          height?: number;
          mime?: string;
          descriptionurl?: string;
          extmetadata?: {
            Artist?: { value?: string };
            LicenseShortName?: { value?: string };
            Categories?: { value?: string };
            ImageDescription?: { value?: string };
          };
        }>;
      }
    >;
  };
}

export async function searchWikimediaImages(
  rawQuery: string,
  signal?: AbortSignal,
): Promise<SearchResult<SearchImageItem>> {
  const query = rawQuery.trim();
  if (!query) return { ok: true, items: [] };
  const cacheKey = `wm:${query.toLowerCase()}`;
  const cached = readCache<SearchImageItem[]>(cacheKey);
  if (cached) return { ok: true, items: cached, cached: true };

  if (isBrowserOffline()) {
    return {
      ok: false,
      offline: true,
      error: 'You are offline. Reconnect to search images, or use Take photo.',
    };
  }
  const waitMsg = checkRateLimit('wikimedia');
  if (waitMsg) return { ok: false, rateLimited: true, error: waitMsg };

  // Note: Do NOT set a custom User-Agent header in browsers — Wikimedia CORS preflight blocks it.
  // Use `origin=*` per MediaWiki Action API browser guidelines.
  const url =
    'https://commons.wikimedia.org/w/api.php?' +
    new URLSearchParams({
      action: 'query',
      generator: 'search',
      gsrnamespace: '6',
      gsrlimit: '18',
      gsrsearch: `${query} filetype:bitmap|drawing`,
      prop: 'imageinfo',
      iiprop: 'url|size|mime|extmetadata',
      iiurlwidth: '640',
      format: 'json',
      origin: '*',
    }).toString();

  try {
    const res = await fetch(url, { signal });
    if (res.status === 429) {
      recordRateLimit('wikimedia', res.headers.get('retry-after'));
      return {
        ok: false,
        rateLimited: true,
        error: 'Wikimedia Commons limit reached. Please wait a minute and try again.',
      };
    }
    if (!res.ok) {
      return {
        ok: false,
        error: 'Could not reach Wikimedia Commons right now. Please try Openverse or try again.',
      };
    }

    const data = (await res.json()) as WikimediaResponse;
    const pages = Object.values(data.query?.pages ?? {});
    const items: SearchImageItem[] = [];

    for (const page of pages) {
      const info = page.imageinfo?.[0];
      if (!info?.url || !info.mime || !SAFE_IMAGE_MIMES.has(info.mime)) continue;
      const cleanTitle = (page.title ?? '').replace(/^File:/i, '').replace(/\.[^.]+$/, '');
      const cats = info.extmetadata?.Categories?.value ?? '';
      const desc = stripHtml(info.extmetadata?.ImageDescription?.value ?? '');
      if (!isProbablySafeText(`${cleanTitle} ${cats} ${desc}`)) continue;

      const author = stripHtml(info.extmetadata?.Artist?.value ?? '') || 'Wikimedia contributor';
      const license = stripHtml(info.extmetadata?.LicenseShortName?.value ?? '') || 'Commons licence';
      const sourceUrl = info.descriptionurl ?? info.url;
      items.push({
        id: `wm-${page.pageid ?? cleanTitle}`,
        title: cleanTitle || 'Classroom image',
        thumbnailUrl: info.thumburl ?? info.url,
        fullUrl: info.url,
        mimeType: info.mime,
        width: info.width ?? 800,
        height: info.height ?? 600,
        source: 'wikimedia',
        sourceLabel: 'Wikimedia Commons',
        sourceUrl,
        author: author.slice(0, 120),
        license: license.slice(0, 80),
        credit: buildCreditLine(author.slice(0, 90), license.slice(0, 60), 'Wikimedia Commons'),
      });
    }

    writeCache(cacheKey, items);
    return { ok: true, items };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { ok: false, error: 'Search cancelled.' };
    }
    return {
      ok: false,
      error: 'Could not search Wikimedia Commons. Check your connection and try again.',
    };
  }
}

interface OpenverseResponse {
  results?: Array<{
    id?: string;
    title?: string;
    thumbnail?: string;
    url?: string;
    width?: number;
    height?: number;
    creator?: string;
    license?: string;
    license_version?: string;
    foreign_landing_url?: string;
    mature?: boolean;
  }>;
}

export async function searchOpenverseImages(
  rawQuery: string,
  signal?: AbortSignal,
): Promise<SearchResult<SearchImageItem>> {
  const query = rawQuery.trim();
  if (!query) return { ok: true, items: [] };
  const cacheKey = `ov:${query.toLowerCase()}`;
  const cached = readCache<SearchImageItem[]>(cacheKey);
  if (cached) return { ok: true, items: cached, cached: true };

  if (isBrowserOffline()) {
    return {
      ok: false,
      offline: true,
      error: 'You are offline. Reconnect to search images, or use Take photo.',
    };
  }
  const waitMsg = checkRateLimit('openverse');
  if (waitMsg) return { ok: false, rateLimited: true, error: waitMsg };

  const url =
    'https://api.openverse.org/v1/images/?' +
    new URLSearchParams({
      q: query,
      page_size: '20',
      mature: 'false',
    }).toString();

  try {
    const res = await fetch(url, { signal });
    if (res.status === 429) {
      recordRateLimit('openverse', res.headers.get('retry-after'));
      return {
        ok: false,
        rateLimited: true,
        error:
          'Openverse daily or per-minute limit reached. Switch to Wikimedia Commons or try again later.',
      };
    }
    if (!res.ok) {
      return {
        ok: false,
        error: 'Could not reach Openverse right now. Please try Wikimedia Commons.',
      };
    }

    const data = (await res.json()) as OpenverseResponse;
    const items: SearchImageItem[] = [];
    for (const r of data.results ?? []) {
      if (r.mature === true) continue;
      const fullUrl = r.url;
      if (!fullUrl) continue;
      const title = (r.title ?? 'Openverse image').trim();
      if (!isProbablySafeText(title)) continue;
      const author = (r.creator ?? 'Openverse creator').trim();
      const licCode = (r.license ?? 'CC').toUpperCase();
      const licVer = r.license_version ? ` ${r.license_version}` : '';
      const license = `CC ${licCode}${licVer}`.replace(/^CC CC /i, 'CC ');
      items.push({
        id: `ov-${r.id ?? fullUrl}`,
        title,
        thumbnailUrl: r.thumbnail ?? fullUrl,
        fullUrl,
        mimeType: 'image/jpeg',
        width: r.width ?? 800,
        height: r.height ?? 600,
        source: 'openverse',
        sourceLabel: 'Openverse',
        sourceUrl: r.foreign_landing_url ?? fullUrl,
        author: author.slice(0, 120),
        license: license.slice(0, 80),
        credit: buildCreditLine(author.slice(0, 90), license.slice(0, 60), 'Openverse'),
      });
    }

    writeCache(cacheKey, items);
    return { ok: true, items };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { ok: false, error: 'Search cancelled.' };
    }
    return {
      ok: false,
      error: 'Could not search Openverse. Check your connection and try again.',
    };
  }
}

interface WikiSearchResponse {
  query?: {
    search?: Array<{ pageid: number; title: string; snippet?: string }>;
  };
}

export async function searchWikipediaArticles(
  rawQuery: string,
  lang: ArticleLang,
  signal?: AbortSignal,
): Promise<SearchResult<SearchArticleHit>> {
  const query = rawQuery.trim();
  if (!query) return { ok: true, items: [] };
  const cacheKey = `wiki:${lang}:${query.toLowerCase()}`;
  const cached = readCache<SearchArticleHit[]>(cacheKey);
  if (cached) return { ok: true, items: cached, cached: true };

  if (isBrowserOffline()) {
    return {
      ok: false,
      offline: true,
      error: 'You are offline. Reconnect to search Wikipedia articles.',
    };
  }
  const waitMsg = checkRateLimit(`wiki-${lang}`);
  if (waitMsg) return { ok: false, rateLimited: true, error: waitMsg };

  const url =
    `https://${lang}.wikipedia.org/w/api.php?` +
    new URLSearchParams({
      action: 'query',
      list: 'search',
      srsearch: query,
      srlimit: '10',
      format: 'json',
      origin: '*',
    }).toString();

  try {
    const res = await fetch(url, { signal });
    if (res.status === 429) {
      recordRateLimit(`wiki-${lang}`, res.headers.get('retry-after'));
      return {
        ok: false,
        rateLimited: true,
        error: 'Wikipedia limit reached. Please wait a minute and try again.',
      };
    }
    if (!res.ok) {
      return { ok: false, error: 'Could not search Wikipedia right now.' };
    }

    const data = (await res.json()) as WikiSearchResponse;
    const items: SearchArticleHit[] = (data.query?.search ?? []).map((hit) => ({
      pageId: hit.pageid,
      title: hit.title,
      snippet: stripHtml(hit.snippet ?? ''),
      lang,
    }));
    writeCache(cacheKey, items);
    return { ok: true, items };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { ok: false, error: 'Search cancelled.' };
    }
    return { ok: false, error: 'Could not search Wikipedia. Check your connection.' };
  }
}

interface WikiSummaryResponse {
  title?: string;
  extract?: string;
  content_urls?: { desktop?: { page?: string } };
}

export async function fetchWikipediaSummary(
  title: string,
  lang: ArticleLang,
  signal?: AbortSignal,
): Promise<{ ok: true; summary: ArticleSummary } | { ok: false; error: string }> {
  const cacheKey = `wikisum:${lang}:${title}`;
  const cached = readCache<ArticleSummary>(cacheKey);
  if (cached) return { ok: true, summary: cached };

  if (isBrowserOffline()) {
    return { ok: false, error: 'You are offline. Reconnect to load this summary.' };
  }

  const url = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`;
  try {
    const res = await fetch(url, { signal });
    if (res.status === 429) {
      recordRateLimit(`wiki-${lang}`, res.headers.get('retry-after'));
      return { ok: false, error: 'Wikipedia limit reached. Please wait a minute.' };
    }
    if (!res.ok) {
      return { ok: false, error: 'Could not load that article summary.' };
    }
    const data = (await res.json()) as WikiSummaryResponse;
    const pageTitle = data.title ?? title;
    const pageUrl =
      data.content_urls?.desktop?.page ??
      `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(pageTitle.replace(/ /g, '_'))}`;
    const langLabel = lang === 'hi' ? 'Hindi Wikipedia' : 'Wikipedia';
    const summary: ArticleSummary = {
      title: pageTitle,
      extract: (data.extract ?? '').trim(),
      url: pageUrl,
      lang,
      credit: `Source: ${langLabel} — ${pageTitle} (CC BY-SA 4.0)`,
    };
    writeCache(cacheKey, summary);
    return { ok: true, summary };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { ok: false, error: 'Cancelled.' };
    }
    return { ok: false, error: 'Could not load that article summary.' };
  }
}

export async function fetchImageAsFile(
  imageUrl: string,
  fallbackTitle: string,
  preferredMime = 'image/jpeg',
): Promise<{ ok: true; file: File } | { ok: false; error: string }> {
  try {
    const res = await fetch(imageUrl);
    if (!res.ok) {
      return {
        ok: false,
        error:
          'This website did not allow direct download. Try "Search on Google", copy the image, and paste it here.',
      };
    }
    const blob = await res.blob();
    const mime = blob.type && blob.type.startsWith('image/') ? blob.type : preferredMime;
    const ext = mime.includes('png')
      ? 'png'
      : mime.includes('webp')
        ? 'webp'
        : mime.includes('svg')
          ? 'svg'
          : mime.includes('gif')
            ? 'gif'
            : 'jpg';
    const safeName =
      fallbackTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40) || 'search-image';
    return { ok: true, file: new File([blob], `${safeName}.${ext}`, { type: mime }) };
  } catch {
    return {
      ok: false,
      error:
        'Could not save a local copy from that website. Try another result, or use "Search on Google", copy, and paste.',
    };
  }
}
