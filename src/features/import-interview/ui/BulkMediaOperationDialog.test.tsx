import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { createEmptyBuilderDraft } from '../model/builder';
import { BulkMediaOperationDialog } from './BulkMediaOperationDialog';

describe('BulkMediaOperationDialog', () => {
  it('applies a single Google Drive link or batch `id | link` list cleanly across questions without server uploads', async () => {
    const user = userEvent.setup();
    const draft = createEmptyBuilderDraft();
    const onApplyQuestions = vi.fn();
    const onOpenChange = vi.fn();

    const { rerender } = render(
      <BulkMediaOperationDialog
        open
        onOpenChange={onOpenChange}
        questions={draft.questions}
        selectedQuestionIds={['p1']}
        onApplyQuestions={onApplyQuestions}
      />,
    );

    await user.type(
      screen.getByLabelText('Tautan Google Drive / Media'),
      'https://drive.google.com/file/d/1SingleDriveFile12345/view',
    );
    await user.click(screen.getByRole('button', { name: 'Terapkan Link Media' }));

    expect(onApplyQuestions).toHaveBeenCalledTimes(1);
    const updatedAll = onApplyQuestions.mock.calls[0]![0];
    expect(updatedAll[0].promptMedia?.url).toBe(
      'https://drive.google.com/file/d/1SingleDriveFile12345/view',
    );
    expect(updatedAll[1].promptMedia?.url).toBe(
      'https://drive.google.com/file/d/1SingleDriveFile12345/view',
    );

    rerender(
      <BulkMediaOperationDialog
        open={false}
        initialScope="selected"
        onOpenChange={onOpenChange}
        questions={updatedAll}
        selectedQuestionIds={['p1']}
        onApplyQuestions={onApplyQuestions}
      />,
    );
    rerender(
      <BulkMediaOperationDialog
        open
        initialScope="selected"
        onOpenChange={onOpenChange}
        questions={updatedAll}
        selectedQuestionIds={['p1']}
        onApplyQuestions={onApplyQuestions}
      />,
    );

    await user.click(screen.getByRole('tab', { name: 'Hapus Media' }));
    await user.click(screen.getByRole('button', { name: 'Hapus Media Target' }));

    expect(onApplyQuestions).toHaveBeenCalledTimes(2);
    const clearedSelected = onApplyQuestions.mock.calls[1]![0];
    expect(clearedSelected[0].promptMedia).toBeUndefined();
    expect(clearedSelected[1].promptMedia?.url).toBe(
      'https://drive.google.com/file/d/1SingleDriveFile12345/view',
    );
  });

  it('shows validation error when a malformed Google Drive folder URL is entered in batch tab', async () => {
    const user = userEvent.setup();
    const draft = createEmptyBuilderDraft();
    const onApplyQuestions = vi.fn();

    render(
      <BulkMediaOperationDialog
        open
        onOpenChange={vi.fn()}
        questions={draft.questions}
        selectedQuestionIds={[]}
        onApplyQuestions={onApplyQuestions}
      />,
    );

    await user.click(screen.getByRole('tab', { name: 'Banyak Baris' }));
    await user.type(
      screen.getByLabelText(/Daftar Link/i),
      'p1 | https://drive.google.com/drive/folders/abc123def456',
    );
    await user.click(screen.getByRole('button', { name: 'Terapkan Link Media' }));

    expect(onApplyQuestions).not.toHaveBeenCalled();
    expect(screen.getByText(/Link Google Drive harus menunjuk langsung/i)).toBeInTheDocument();
  });
});
