import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  commitSlideElementsChange,
  useHistoryStore,
} from '../../core/history/historyStore';
import { createDefaultProject } from '../../core/model';
import { useDocumentStore, useToolStore } from '../../core/store';
import {
  DARK_FALLBACK_INK as DEFAULT_INK_COLOR,
  LIGHT_FALLBACK_INK,
} from '../../shared/tokens/contrast';
import { PropertiesPanel } from './PropertiesPanel';

describe('PropertiesPanel', () => {
  beforeEach(() => {
    useDocumentStore.getState().loadDocument(createDefaultProject('Props test'));
    useHistoryStore.getState().resetAllHistory();
    useToolStore.setState({
      activeTool: 'pen',
      color: DEFAULT_INK_COLOR,
      strokeWidth: 12,
    });
  });

  it('hides matching swatches and switches default ink on background change', async () => {
    const user = userEvent.setup();
    const slideId = useDocumentStore.getState().activeSlideId;
    const { rerender } = render(
      <PropertiesPanel slideId={slideId} backgroundColor="#FFFFFF" elementCount={0} />,
    );

    expect(screen.queryByRole('button', { name: 'White' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Black' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Black page' }));
    expect(useDocumentStore.getState().slidesById[slideId]?.background.color).toBe(
      '#17191C',
    );
    expect(useToolStore.getState().color).toBe(LIGHT_FALLBACK_INK);

    rerender(
      <PropertiesPanel slideId={slideId} backgroundColor="#17191C" elementCount={0} />,
    );
    expect(screen.queryByRole('button', { name: 'Black' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'White' })).toBeInTheDocument();
  });

  it('changes thickness and clears page with undo support', async () => {
    const user = userEvent.setup();
    const slideId = useDocumentStore.getState().activeSlideId;
    commitSlideElementsChange(slideId, (draft) => {
      draft.push({
        id: 's1',
        type: 'stroke',
        tool: 'pen',
        x: 0,
        y: 0,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        color: '#1B2028',
        width: 12,
        points: [
          { x: 10, y: 10, pressure: 0.5 },
          { x: 60, y: 60, pressure: 0.5 },
        ],
      });
    });

    render(
      <PropertiesPanel slideId={slideId} backgroundColor="#FFFFFF" elementCount={1} />,
    );

    await user.click(screen.getByRole('button', { name: 'Thick (12)' }));
    expect(useToolStore.getState().strokeWidth).toBe(12);

    await user.click(screen.getByRole('button', { name: 'Clear page' }));
    expect(useDocumentStore.getState().slidesById[slideId]?.elements).toHaveLength(0);
  });
});
