import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { createDefaultProject } from '../core/model';
import { useDocumentStore } from '../core/store';
import { App } from './App';

describe('App', () => {
  beforeEach(() => {
    useDocumentStore.getState().loadDocument(createDefaultProject('Untitled lesson'));
  });

  it('renders the editable board name and updates the store', async () => {
    const user = userEvent.setup();
    render(<App />);

    const input = screen.getByLabelText('Board name');
    expect(input).toHaveValue('Untitled lesson');

    await user.clear(input);
    await user.type(input, 'Algebra week 1{Enter}');
    expect(useDocumentStore.getState().project.name).toBe('Algebra week 1');
  });
});
