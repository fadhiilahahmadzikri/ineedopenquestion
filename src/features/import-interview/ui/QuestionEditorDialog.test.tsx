import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

const SAMPLE_BINARY_QUESTION: BuilderQuestion = {
  id: 'p2',
  type: 'binary',
  prompt: 'Apakah Anda puas?',
  helper: '',
  promptAudioUrl: '',
  positiveLabel: 'Ya',
  positiveNext: 'selesai',
  negativeLabel: 'Tidak',
  negativeNext: 'selesai',
};

describe('QuestionEditorDialog minimalist sections and Topper selectors', () => {
  it('renders concise subtitle, wrapped sections, Topper routing selector, and side-by-side record timeout row', async () => {
    const user = userEvent.setup();
    const onPatch = vi.fn();
    render(
      <TooltipProvider>
        <QuestionEditorDialog
          open
          onOpenChange={vi.fn()}
          question={SAMPLE_QUESTION}
          index={0}
          questions={[SAMPLE_QUESTION, SAMPLE_BINARY_QUESTION]}
          targetLabel={(id) => (id === 'p2' ? '#2: Apakah Anda puas?' : 'Selesai (Halaman Terima Kasih)')}
          onPatch={onPatch}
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

    await user.click(screen.getByLabelText('Setelah terjawab, lanjut ke'));
    const nextOptions = await screen.findByRole('radiogroup', { name: 'Langkah Berikutnya' });
    expect(nextOptions).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: '#2: Apakah Anda puas?' }));
    expect(onPatch).toHaveBeenCalledWith({ next: 'p2' });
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

  it('opens Gaya Pilihan Jawaban di Drawer via stacked Topper and updates binary labels', async () => {
    const user = userEvent.setup();
    const onPatch = vi.fn();

    render(
      <TooltipProvider>
        <QuestionEditorDialog
          open
          onOpenChange={vi.fn()}
          question={SAMPLE_BINARY_QUESTION}
          index={1}
          questions={[SAMPLE_QUESTION, SAMPLE_BINARY_QUESTION]}
          targetLabel={() => 'Selesai (Halaman Terima Kasih)'}
          onPatch={onPatch}
        />
      </TooltipProvider>,
    );

    await user.click(
      screen.getByRole('button', { name: 'Gaya Pilihan Jawaban di Drawer: Ya / Tidak' }),
    );

    const presetGroup = await screen.findByRole('radiogroup', { name: 'Gaya Pilihan Jawaban' });
    expect(presetGroup).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /Setuju \/ Tidak Setuju/i }));

    await waitFor(() => {
      expect(screen.queryByRole('radiogroup', { name: 'Gaya Pilihan Jawaban' })).not.toBeInTheDocument();
    });
    expect(onPatch).toHaveBeenCalledWith({
      positiveLabel: 'Setuju',
      negativeLabel: 'Tidak Setuju',
    });
  });
});
