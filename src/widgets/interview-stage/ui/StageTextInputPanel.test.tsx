import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { StageTextInputPanel } from './StageTextInputPanel';

describe('StageTextInputPanel', () => {
  it('auto-focuses the typing textarea immediately on mount', async () => {
    render(
      <StageTextInputPanel
        locale="id-ID"
        value=""
        canSwitchToVoice
        onChange={vi.fn()}
        onSubmit={vi.fn()}
        onSwitchToVoice={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    const textarea = screen.getByPlaceholderText('Ketik jawabanmu dengan jelas...');
    await waitFor(() => {
      expect(textarea).toHaveFocus();
    });
  });
});
