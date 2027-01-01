import { ArrowLeft, Check } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Button } from '../../shared/ui';
import { cn } from '../../shared/utils/cn';
import { joinSelectedSentences, splitSummarySentences } from './articleSentences';
import type { ArticleSummary } from './searchApi';

export interface ArticleSummaryViewProps {
  summary: ArticleSummary;
  onBack: () => void;
  onAddText: (text: string, credit: string) => void;
}

/**
 * Tall, scrollable Wikipedia article summary reader supporting:
 * - Tapping/clicking/pressing Enter or Space on individual sentences (incl. Hindi ।)
 * - Native drag-selecting of arbitrary words with mouse, finger, or stylus
 * - Pinned action buttons kept visible while scrolling
 */
export function ArticleSummaryView({
  summary,
  onBack,
  onAddText,
}: ArticleSummaryViewProps) {
  const summaryRef = useRef<HTMLDivElement | null>(null);
  const sentences = useMemo(() => splitSummarySentences(summary.extract), [summary.extract]);
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(() => new Set());
  const [draggedText, setDraggedText] = useState('');

  // Track native text selections inside the summary area continuously so touch/mouse
  // buttons never lose the highlighted text when tapped.
  useEffect(() => {
    const handleSelectionChange = () => {
      const container = summaryRef.current;
      const sel = window.getSelection();
      if (!container || !sel || sel.isCollapsed) {
        setDraggedText('');
        return;
      }
      const anchor = sel.anchorNode;
      const focus = sel.focusNode;
      if (anchor && focus && container.contains(anchor) && container.contains(focus)) {
        const text = sel.toString().trim();
        setDraggedText(text);
      } else {
        setDraggedText('');
      }
    };

    document.addEventListener('selectionchange', handleSelectionChange);
    return () => document.removeEventListener('selectionchange', handleSelectionChange);
  }, []);

  const toggleSentence = (idx: number) => {
    setSelectedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const handleSentenceClick = (idx: number) => {
    // If the user just dragged to select specific words, do not toggle the sentence.
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) {
      return;
    }
    toggleSentence(idx);
  };

  const handleSentenceKeyDown = (e: KeyboardEvent<HTMLSpanElement>, idx: number) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleSentence(idx);
    }
  };

  const tappedCount = selectedIndices.size;
  const hasSelection = tappedCount > 0 || draggedText.length > 0;

  const handleAddSelected = () => {
    // Prefer explicit dragged words if highlighted right now; otherwise join tapped sentences in order.
    const liveSel = window.getSelection()?.toString().trim() ?? '';
    const customText = liveSel || draggedText;
    if (customText && tappedCount === 0) {
      onAddText(customText, summary.credit);
      return;
    }
    if (tappedCount > 0) {
      const ordered = joinSelectedSentences(sentences, selectedIndices);
      if (ordered) {
        onAddText(ordered, summary.credit);
      }
      return;
    }
    if (customText) {
      onAddText(customText, summary.credit);
    }
  };

  const handleAddFull = () => {
    onAddText(`${summary.title}\n\n${summary.extract}`, summary.credit);
  };

  const handleClear = () => {
    setSelectedIndices(new Set());
    setDraggedText('');
    window.getSelection()?.removeAllRanges();
  };

  const addSelectedLabel =
    tappedCount > 0
      ? `Add selected (${tappedCount})`
      : draggedText.length > 0
        ? 'Add selected text'
        : 'Add selected';

  return (
    <div
      data-testid="article-summary-view"
      className="flex min-h-0 flex-1 flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="flex shrink-0 flex-col gap-1 border-b border-border px-4 py-3">
        <button
          type="button"
          data-testid="article-back-btn"
          onClick={onBack}
          className="inline-flex min-h-9 w-fit cursor-pointer items-center gap-1.5 rounded-md px-2 text-xs font-bold text-accent hover:bg-accent-soft"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to articles</span>
        </button>
        <h3 className="m-0 text-lg font-bold leading-snug text-ink">{summary.title}</h3>
        <p className="m-0 text-xs text-ink-muted">
          Tap any sentence to highlight it (tap again to remove), or drag to select words.
        </p>
      </div>

      {/* Tall scrollable summary area */}
      <div
        ref={summaryRef}
        data-testid="article-summary-text"
        style={{ userSelect: 'text', WebkitUserSelect: 'text', touchAction: 'pan-y' }}
        className="min-h-0 flex-1 overflow-y-auto px-4 py-4"
      >
        {sentences.length === 0 ? (
          <p className="m-0 text-base text-ink-muted">
            No short summary is available for this article.
          </p>
        ) : (
          <div className="flex flex-col gap-2 text-base leading-relaxed text-ink">
            {sentences.map((sentence, idx) => {
              const isSelected = selectedIndices.has(idx);
              return (
                <span
                  key={idx}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                  data-testid={`summary-sentence-${idx}`}
                  onClick={() => handleSentenceClick(idx)}
                  onKeyDown={(e) => handleSentenceKeyDown(e, idx)}
                  style={{ userSelect: 'text', WebkitUserSelect: 'text', touchAction: 'pan-y' }}
                  className={cn(
                    'block cursor-pointer rounded-md border px-2.5 py-2 transition-colors',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
                    isSelected
                      ? 'border-accent bg-accent-soft font-normal text-ink'
                      : 'border-transparent bg-surface-muted/45 hover:border-border hover:bg-surface-hover/70',
                  )}
                >
                  {isSelected ? (
                    <Check
                      className="mr-1.5 inline-block h-4 w-4 align-text-bottom text-accent"
                      aria-hidden="true"
                    />
                  ) : null}
                  {sentence}
                </span>
              );
            })}
          </div>
        )}
        <p className="m-0 mt-4 text-xs text-ink-muted">{summary.credit}</p>
      </div>

      {/* Pinned action bar — stays visible while the summary scrolls */}
      <div className="flex shrink-0 flex-col gap-2 border-t border-border bg-surface px-4 py-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Button
            variant="primary"
            disabled={!hasSelection}
            data-testid="add-article-selection-btn"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleAddSelected}
            className="min-h-11 w-full"
          >
            {addSelectedLabel}
          </Button>
          <Button
            variant="secondary"
            data-testid="add-article-summary-btn"
            onClick={handleAddFull}
            className="min-h-11 w-full"
          >
            Add full summary
          </Button>
        </div>
        <Button
          variant="ghost"
          disabled={!hasSelection}
          data-testid="clear-article-selection-btn"
          onMouseDown={(e) => e.preventDefault()}
          onClick={handleClear}
          className="min-h-10 w-full text-sm"
        >
          Clear selection
        </Button>
      </div>
    </div>
  );
}
