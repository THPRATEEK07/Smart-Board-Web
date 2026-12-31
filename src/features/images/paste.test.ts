import { describe, expect, it } from 'vitest';
import { buildClipboardMarker } from '../selection/clipboardStore';
import { resolveClipboardPasteAction } from './useImageDropAndPaste';

function makeFakeClipboard(
  text: string,
  file?: File,
): DataTransfer {
  const items = file
    ? [{ kind: 'file', type: file.type, getAsFile: () => file }]
    : [];
  return {
    getData: (type: string) => (type === 'text/plain' ? text : ''),
    items,
    files: file ? [file] : [],
  } as unknown as DataTransfer;
}

describe('resolveClipboardPasteAction', () => {
  const pngFile = new File(['abc'], 'shot.png', { type: 'image/png' });

  it('pastes board item when clipboard marker matches latest internal copy', () => {
    const marker = buildClipboardMarker('tok-1');
    const action = resolveClipboardPasteAction(
      makeFakeClipboard(marker, pngFile),
      'tok-1',
      true,
    );
    expect(action).toEqual({ kind: 'board-items' });
  });

  it('pastes external image when copied more recently than board item', () => {
    const action = resolveClipboardPasteAction(
      makeFakeClipboard('', pngFile),
      'tok-1',
      true,
    );
    expect(action.kind).toBe('image');
    if (action.kind === 'image') {
      expect(action.file.name).toBe('shot.png');
    }
  });

  it('falls back to board items when clipboard has no image and no marker', () => {
    const action = resolveClipboardPasteAction(makeFakeClipboard(''), 'tok-1', true);
    expect(action).toEqual({ kind: 'board-items' });
  });

  it('returns none when both clipboard image and board clipboard are empty', () => {
    const action = resolveClipboardPasteAction(makeFakeClipboard(''), null, false);
    expect(action).toEqual({ kind: 'none' });
  });
});
