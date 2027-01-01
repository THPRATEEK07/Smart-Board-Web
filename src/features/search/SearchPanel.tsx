import {
  Camera,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Newspaper,
  Search,
  WifiOff,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Button, Sheet } from '../../shared/ui';
import { cn } from '../../shared/utils/cn';
import { CameraCaptureModal } from './CameraCaptureModal';
import {
  fetchImageAsFile,
  fetchWikipediaSummary,
  searchOpenverseImages,
  searchWikimediaImages,
  searchWikipediaArticles,
  type ArticleLang,
  type ArticleSummary,
  type ImageSearchSource,
  type SearchArticleHit,
  type SearchImageItem,
} from './searchApi';

export interface InsertedImageMeta {
  alt: string;
  credit: string;
  author: string;
  license: string;
  sourceUrl: string;
}

export interface SearchPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInsertImage: (file: File, meta: InsertedImageMeta) => Promise<void>;
  onInsertArticleText: (text: string, credit: string) => void;
}

export function SearchPanel({
  open,
  onOpenChange,
  onInsertImage,
  onInsertArticleText,
}: SearchPanelProps) {
  const [tab, setTab] = useState<'images' | 'articles'>('images');
  const [source, setSource] = useState<ImageSearchSource>('wikimedia');
  const [lang, setLang] = useState<ArticleLang>('en');
  const [query, setQuery] = useState('');
  const [imageResults, setImageResults] = useState<SearchImageItem[]>([]);
  const [articleHits, setArticleHits] = useState<SearchArticleHit[]>([]);
  const [activeSummary, setActiveSummary] = useState<ArticleSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [insertingId, setInsertingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [online, setOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
  );
  const [cameraFile, setCameraFile] = useState<File | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const summaryRef = useRef<HTMLParagraphElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const runSearch = async (overrideSource?: ImageSearchSource, overrideLang?: ArticleLang) => {
    const q = query.trim();
    if (!q) {
      setError('Type a word or topic to search.');
      return;
    }
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    setNotice(null);
    setActiveSummary(null);

    try {
      if (tab === 'images') {
        const useSource = overrideSource ?? source;
        const result =
          useSource === 'wikimedia'
            ? await searchWikimediaImages(q, controller.signal)
            : await searchOpenverseImages(q, controller.signal);
        if (controller.signal.aborted) return;
        if (!result.ok) {
          setImageResults([]);
          setError(result.error);
        } else {
          setImageResults(result.items);
          if (result.items.length === 0) {
            setNotice('No matching classroom-safe images found. Try another word or source.');
          } else if (result.cached) {
            setNotice('Showing saved search results.');
          }
        }
      } else {
        const useLang = overrideLang ?? lang;
        const result = await searchWikipediaArticles(q, useLang, controller.signal);
        if (controller.signal.aborted) return;
        if (!result.ok) {
          setArticleHits([]);
          setError(result.error);
        } else {
          setArticleHits(result.items);
          if (result.items.length === 0) {
            setNotice('No articles found. Try a simpler word.');
          }
        }
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runSearch();
  };

  const handleSelectImage = async (item: SearchImageItem) => {
    setInsertingId(item.id);
    setError(null);
    try {
      // Try full URL first; fall back to sized thumbnail if full host blocks CORS.
      let fetched = await fetchImageAsFile(item.fullUrl, item.title, item.mimeType);
      if (!fetched.ok && item.thumbnailUrl && item.thumbnailUrl !== item.fullUrl) {
        fetched = await fetchImageAsFile(item.thumbnailUrl, item.title, 'image/jpeg');
      }
      if (!fetched.ok) {
        setError(fetched.error);
        return;
      }
      await onInsertImage(fetched.file, {
        alt: item.title,
        credit: item.credit,
        author: item.author,
        license: item.license,
        sourceUrl: item.sourceUrl,
      });
      onOpenChange(false);
    } finally {
      setInsertingId(null);
    }
  };

  const handleOpenArticle = async (hit: SearchArticleHit) => {
    setLoading(true);
    setError(null);
    const res = await fetchWikipediaSummary(hit.title, hit.lang);
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setActiveSummary(res.summary);
  };

  const handleAddSelectedText = () => {
    if (!activeSummary) return;
    const selection = window.getSelection()?.toString().trim() ?? '';
    if (!selection) {
      setError('Highlight some words in the summary first, or tap Add summary.');
      return;
    }
    onInsertArticleText(selection, activeSummary.credit);
    onOpenChange(false);
  };

  const handleAddFullSummary = () => {
    if (!activeSummary) return;
    onInsertArticleText(
      `${activeSummary.title}\n\n${activeSummary.extract}`,
      activeSummary.credit,
    );
    onOpenChange(false);
  };

  const handleGoogleSearch = () => {
    const q = query.trim() || 'classroom diagram';
    const url =
      tab === 'images'
        ? `https://www.google.com/search?tbm=isch&safe=active&q=${encodeURIComponent(q)}`
        : `https://www.google.com/search?safe=active&q=${encodeURIComponent(q)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleCameraPick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) setCameraFile(file);
  };

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={onOpenChange}
        side="right"
        title="Search"
        className="w-screen max-w-none sm:w-[26rem] sm:max-w-[92vw]"
      >
        <div
          data-testid="search-panel"
          className="flex h-full flex-col gap-3 p-4 text-ink"
        >
          {/* Tabs */}
          <div
            role="tablist"
            aria-label="Search type"
            className="grid grid-cols-2 gap-1.5 rounded-lg bg-surface-muted p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'images'}
              data-testid="search-tab-images"
              onClick={() => {
                setTab('images');
                setError(null);
                setNotice(null);
              }}
              className={cn(
                'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md text-sm font-bold',
                tab === 'images'
                  ? 'bg-surface text-accent shadow-sm'
                  : 'text-ink-muted hover:text-ink',
              )}
            >
              <ImageIcon className="h-4 w-4" aria-hidden="true" />
              <span>Images</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'articles'}
              data-testid="search-tab-articles"
              onClick={() => {
                setTab('articles');
                setError(null);
                setNotice(null);
              }}
              className={cn(
                'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md text-sm font-bold',
                tab === 'articles'
                  ? 'bg-surface text-accent shadow-sm'
                  : 'text-ink-muted hover:text-ink',
              )}
            >
              <Newspaper className="h-4 w-4" aria-hidden="true" />
              <span>Articles</span>
            </button>
          </div>

          {/* Search box */}
          <form onSubmit={handleSubmit} className="flex gap-2">
            <input
              type="search"
              data-testid="search-query-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                tab === 'images'
                  ? 'Search photos & diagrams…'
                  : lang === 'hi'
                    ? 'लेख खोजें (उदा. प्रकाश संश्लेषण)…'
                    : 'Search Wikipedia topics…'
              }
              className="min-h-12 min-w-0 flex-1 rounded-lg border border-border bg-surface px-3.5 text-base text-ink focus:border-accent focus:outline-none"
            />
            <Button
              type="submit"
              variant="primary"
              disabled={loading}
              data-testid="search-submit-btn"
              className="shrink-0 px-4"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>Go</span>
            </Button>
          </form>

          {/* Source / Language selector */}
          {tab === 'images' ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                aria-pressed={source === 'wikimedia'}
                data-testid="search-source-wikimedia"
                onClick={() => {
                  setSource('wikimedia');
                  if (query.trim()) void runSearch('wikimedia');
                }}
                className={cn(
                  'min-h-9 cursor-pointer rounded-full border px-3 text-xs font-bold',
                  source === 'wikimedia'
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-border bg-surface text-ink-muted hover:text-ink',
                )}
              >
                Wikimedia Commons
              </button>
              <button
                type="button"
                aria-pressed={source === 'openverse'}
                data-testid="search-source-openverse"
                onClick={() => {
                  setSource('openverse');
                  if (query.trim()) void runSearch('openverse');
                }}
                className={cn(
                  'min-h-9 cursor-pointer rounded-full border px-3 text-xs font-bold',
                  source === 'openverse'
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-border bg-surface text-ink-muted hover:text-ink',
                )}
              >
                Openverse
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                aria-pressed={lang === 'en'}
                data-testid="search-lang-en"
                onClick={() => {
                  setLang('en');
                  if (query.trim()) void runSearch(undefined, 'en');
                }}
                className={cn(
                  'min-h-9 cursor-pointer rounded-full border px-3 text-xs font-bold',
                  lang === 'en'
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-border bg-surface text-ink-muted hover:text-ink',
                )}
              >
                English
              </button>
              <button
                type="button"
                aria-pressed={lang === 'hi'}
                data-testid="search-lang-hi"
                onClick={() => {
                  setLang('hi');
                  if (query.trim()) void runSearch(undefined, 'hi');
                }}
                className={cn(
                  'min-h-9 cursor-pointer rounded-full border px-3 text-xs font-bold',
                  lang === 'hi'
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-border bg-surface text-ink-muted hover:text-ink',
                )}
              >
                हिन्दी (Hindi)
              </button>
            </div>
          )}

          {/* Quick actions: Take photo + Search on Google */}
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="secondary"
              data-testid="search-take-photo-btn"
              onClick={() => cameraInputRef.current?.click()}
              className="min-h-11 px-2 text-xs sm:text-sm"
            >
              <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Take photo</span>
            </Button>
            <Button
              variant="secondary"
              data-testid="search-google-btn"
              onClick={handleGoogleSearch}
              className="min-h-11 px-2 text-xs sm:text-sm"
            >
              <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Search on Google</span>
            </Button>
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              aria-label="Take a photo of a book page"
              className="hidden"
              onChange={handleCameraPick}
            />
          </div>

          {!online ? (
            <div
              role="status"
              data-testid="search-offline-banner"
              className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning-soft px-3 py-2.5 text-xs font-bold text-warning"
            >
              <WifiOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                You are offline. Reconnect to search online, or use Take photo for a book page.
              </span>
            </div>
          ) : null}

          {error ? (
            <p
              role="alert"
              className="m-0 rounded-md bg-danger-soft px-3 py-2 text-xs font-bold text-danger"
            >
              {error}
            </p>
          ) : null}

          {notice ? (
            <p className="m-0 text-xs font-bold text-ink-muted">{notice}</p>
          ) : null}

          {/* Results area */}
          <div className="min-h-0 flex-1 overflow-y-auto pr-1">
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-10 text-sm text-ink-muted">
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                <span>Searching…</span>
              </div>
            ) : tab === 'images' ? (
              <div className="grid grid-cols-2 gap-2.5">
                {imageResults.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={insertingId !== null}
                    data-testid="search-image-result"
                    onClick={() => void handleSelectImage(item)}
                    className="group flex cursor-pointer flex-col overflow-hidden rounded-lg border border-border bg-surface text-left hover:border-accent disabled:opacity-60"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-muted">
                      <img
                        src={item.thumbnailUrl}
                        alt={item.title}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform group-hover:scale-[1.03]"
                      />
                      {insertingId === item.id ? (
                        <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-xs font-bold text-white">
                          Saving…
                        </span>
                      ) : null}
                    </div>
                    <div className="flex flex-col gap-0.5 p-2">
                      <span className="truncate text-xs font-bold text-ink">{item.title}</span>
                      <span className="truncate text-[11px] text-ink-muted">
                        {item.license} · {item.author}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            ) : activeSummary ? (
              <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="m-0 text-base font-bold text-ink">{activeSummary.title}</h3>
                  <button
                    type="button"
                    aria-label="Back to article list"
                    onClick={() => setActiveSummary(null)}
                    className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-ink-muted hover:bg-surface-hover"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <p
                  ref={summaryRef}
                  data-testid="article-summary-text"
                  className="m-0 select-text text-sm leading-relaxed text-ink"
                >
                  {activeSummary.extract || 'No short summary is available for this article.'}
                </p>
                <p className="m-0 text-[11px] text-ink-muted">{activeSummary.credit}</p>
                <div className="flex flex-col gap-2 border-t border-border pt-2.5">
                  <Button
                    variant="primary"
                    data-testid="add-article-summary-btn"
                    onClick={handleAddFullSummary}
                    className="w-full"
                  >
                    Add summary to page
                  </Button>
                  <Button
                    variant="secondary"
                    data-testid="add-article-selection-btn"
                    onClick={handleAddSelectedText}
                    className="w-full"
                  >
                    Add highlighted text
                  </Button>
                </div>
              </div>
            ) : (
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {articleHits.map((hit) => (
                  <li key={`${hit.lang}-${hit.pageId}`}>
                    <button
                      type="button"
                      data-testid="search-article-hit"
                      onClick={() => void handleOpenArticle(hit)}
                      className="flex w-full cursor-pointer flex-col gap-1 rounded-lg border border-border bg-surface p-3 text-left hover:border-accent hover:bg-accent-soft"
                    >
                      <span className="text-sm font-bold text-ink">{hit.title}</span>
                      <span className="line-clamp-2 text-xs text-ink-muted">{hit.snippet}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <p className="m-0 border-t border-border pt-2.5 text-[11px] leading-snug text-ink-muted">
            Privacy: only the words you search are sent to Wikimedia Commons, Openverse, or Wikipedia. Your boards stay on this device. Images are saved locally for offline use and exports.
            {tab === 'images' && source === 'wikimedia'
              ? ' Note: Wikimedia Commons uses basic safety filtering; please preview images before showing them to a class.'
              : ''}
          </p>
        </div>
      </Sheet>

      <CameraCaptureModal
        key={cameraFile ? `${cameraFile.name}-${cameraFile.lastModified}` : 'empty'}
        open={Boolean(cameraFile)}
        file={cameraFile}
        onClose={() => setCameraFile(null)}
        onInsert={(processedFile) => {
          setCameraFile(null);
          void onInsertImage(processedFile, {
            alt: 'Captured photo',
            credit: '',
            author: '',
            license: '',
            sourceUrl: '',
          }).then(() => onOpenChange(false));
        }}
      />
    </>
  );
}
