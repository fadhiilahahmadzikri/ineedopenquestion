import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';
import type { BuilderQuestion } from '../model/builder';
import { QuestionEditorDialog } from './QuestionEditorDialog';

const SAMPLE_QUESTION: BuilderQuestion = {
  id: 'p1',
  type: 'open',
  prompt: 'Apa saran Anda?',
  helper: '',
  promptAudioUrl: '',
  optional: false,
  maxAnswerSeconds: 90,
  next: 'end',
};

describe('QuestionEditorDialog minimalist sections and record layout', () => {
  it('renders concise subtitle, wrapped sections, fluid select, and side-by-side record timeout row below optional checkbox', () => {
    render(
      <TooltipProvider>
        <QuestionEditorDialog
          open
          onOpenChange={vi.fn()}
          question={SAMPLE_QUESTION}
          index={0}
          questions={[SAMPLE_QUESTION]}
          targetLabel={() => 'Selesai (Halaman Terima Kasih)'}
          onPatch={vi.fn()}
        />
      </TooltipProvider>,
    );

    expect(screen.getByRole('heading', { name: 'Ubah Pertanyaan' })).toBeInTheDocument();
    expect(screen.getByText('Atur detail pertanyaan ini.')).toBeInTheDocument();
    expect(screen.getByText('Pertanyaan & Audio')).toBeInTheDocument();
    expect(screen.getByText('Alur Pertanyaan')).toBeInTheDocument();
    expect(screen.getByText('Pengaturan Tambahan')).toBeInTheDocument();

    const maxSecInput = screen.getByRole('spinbutton', { name: 'Batas waktu rekam' });
    expect(maxSecInput).toHaveValue('90');
    expect(maxSecInput).toHaveAttribute('aria-valuenow', '90');
    expect(maxSecInput.closest('[data-slot="scrub-field"]')).toBeInTheDocument();
    expect(screen.queryByText(/perubahan belum disimpan/i)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('switch', { name: 'Aktifkan cek jawaban sebelumnya pada pertanyaan ini' }),
    ).not.toBeInTheDocument();
  });

  it('reveals per-question previous answer switch when global mode is per_question', () => {
    render(
      <TooltipProvider>
        <QuestionEditorDialog
          open
          onOpenChange={vi.fn()}
          skepticismMode="per_question"
          question={SAMPLE_QUESTION}
          index={0}
          questions={[SAMPLE_QUESTION]}
          targetLabel={() => 'Selesai (Halaman Terima Kasih)'}
          onPatch={vi.fn()}
        />
      </TooltipProvider>,
    );

    expect(
      screen.getByRole('switch', { name: 'Aktifkan cek jawaban sebelumnya pada pertanyaan ini' }),
    ).toBeInTheDocument();
  });
});
