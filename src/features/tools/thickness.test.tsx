import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getStrokeOutline, getToolOutlineParams } from '../../core/canvas/strokeGeometry';
import { useToolStore } from '../../core/store/toolStore';
import {
  sliderPosToWidth,
  THICKNESS_PRESETS,
  widthToSliderPos,
} from '../../shared/tokens/palette';
import { ThicknessSlider } from './ThicknessSlider';

describe('Pen thickness slider & per-tool memory', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useToolStore.setState({
      writingTool: 'pen',
      strokeWidth: 5,
      eraserSize: 28,
      toolWidths: { pen: 5, pencil: 4, marker: 12, highlighter: 16, eraser: 28 },
    });
  });

  it('uses lighter quick presets (2, 5, 12) and finer control at the thin end', () => {
    expect(THICKNESS_PRESETS.map((p) => p.width)).toEqual([2, 5, 12]);
    // Midpoint (500/1000) maps around ~16, leaving half the slider for 1..16 fine ink!
    const mid = sliderPosToWidth(500);
    expect(mid).toBeGreaterThanOrEqual(14);
    expect(mid).toBeLessThanOrEqual(18);
    expect(sliderPosToWidth(widthToSliderPos(2))).toBe(2);
    expect(sliderPosToWidth(widthToSliderPos(5))).toBe(5);
    expect(sliderPosToWidth(widthToSliderPos(12))).toBe(12);
    expect(sliderPosToWidth(widthToSliderPos(60))).toBe(60);
  });

  it('remembers separate thickness for pen, pencil, marker, highlighter, and eraser', () => {
    const store = useToolStore.getState();
    store.setWritingTool('pen');
    store.setStrokeWidth(2);
    store.setWritingTool('pencil');
    store.setStrokeWidth(3.5);
    store.setWritingTool('marker');
    store.setStrokeWidth(18);
    store.setWritingTool('highlighter');
    store.setStrokeWidth(26);
    store.setEraserSize(44);

    store.setWritingTool('pen');
    expect(useToolStore.getState().strokeWidth).toBe(2);
    store.setWritingTool('pencil');
    expect(useToolStore.getState().strokeWidth).toBe(3.5);
    store.setWritingTool('marker');
    expect(useToolStore.getState().strokeWidth).toBe(18);
    store.setWritingTool('highlighter');
    expect(useToolStore.getState().strokeWidth).toBe(26);
    expect(useToolStore.getState().eraserSize).toBe(44);
  });

  it('keeps very thin strokes smooth and visible (size >= 1.5)', () => {
    expect(getToolOutlineParams('pen', 1).size).toBeGreaterThanOrEqual(1.5);
    expect(getToolOutlineParams('pencil', 1).size).toBeGreaterThanOrEqual(1.5);
    const pts = [
      { x: 10, y: 10, pressure: 0.5 },
      { x: 50, y: 12, pressure: 0.5 },
      { x: 100, y: 15, pressure: 0.5 },
    ];
    const outline = getStrokeOutline(pts, 1, { tool: 'pen' });
    expect(outline.length).toBeGreaterThan(4);
  });

  it('renders live preview dot, number, minus/plus buttons, and quick presets', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ThicknessSlider value={5} color="#1D5CD7" onChange={onChange} />);

    expect(screen.getByTestId('thickness-value')).toHaveTextContent('5');
    expect(screen.getByTestId('thickness-preview-dot')).toBeVisible();

    await user.click(screen.getByTestId('thickness-minus'));
    expect(onChange).toHaveBeenLastCalledWith(4.5);

    await user.click(screen.getByTestId('thickness-plus'));
    expect(onChange).toHaveBeenLastCalledWith(5.5);

    await user.click(screen.getByTestId('thickness-preset-12'));
    expect(onChange).toHaveBeenLastCalledWith(12);
  });
});
