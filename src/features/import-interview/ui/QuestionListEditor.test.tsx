import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { END_NODE_ID, type BuilderQuestion } from '../model/builder';
import { QuestionListEditor } from './QuestionListEditor';

const { bulkSrtSpy } = vi.hoisted(() => ({
  bulkSrtSpy: vi.fn(),
}));

vi.mock('../api/interview.client', () => ({
  generateQuestionAudioSrtClient: (...args: unknown[]) => bulkSrtSpy(...args),
}));

const SAMPLE_QUESTIONS: BuilderQuestion[] = [
  {
    id: 'p1',
    type: 'open',
    prompt: 'Bagaimana pengalaman Anda saat mendaftar?',
    helper: '',
    promptAudioUrl: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view',
    optional: false,
    maxAnswerSeconds: 90,
    next: 'p2',
  },
  {
    id: 'p2',
    type: 'binary',
    prompt: 'Apakah petugas klinik ramah membantu?',
    helper: '',
    promptAudioUrl: '',
    positiveLabel: 'Ya',
    positiveNext: 'p3',
    negativeLabel: 'Tidak',
    negativeNext: END_NODE_ID,
  },
  {
    id: 'p3',
    type: 'open',
    prompt: 'Saran perbaikan website klinik?',
    helper: '',
    promptAudioUrl: '',
    optional: true,
    maxAnswerSeconds: 60,
    next: END_NODE_ID,
  },
];

describe('QuestionListEditor', () => {
  it('filters questions, opens edit dialog modal without layout shift, and appends typed question', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <TooltipProvider>
        <QuestionListEditor
          questions={SAMPLE_QUESTIONS}
          defaultMaxAnswerSeconds={90}
          onChange={onChange}
        />
      </TooltipProvider>,
    );

    expect(screen.getByText('Bagaimana pengalaman Anda saat mendaftar?')).toBeInTheDocument();
    expect(screen.getByText('Saran perbaikan website klinik?')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    const searchInput = screen.getByRole('searchbox', { name: 'Cari pertanyaan wawancara' });
    await user.type(searchInput, 'website');

    expect(screen.queryByText('Bagaimana pengalaman Anda saat mendaftar?')).not.toBeInTheDocument();
    expect(screen.getByText('Saran perbaikan website klinik?')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Ubah pertanyaan' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText('Ubah Pertanyaan')).toBeInTheDocument();
    expect(dialog.querySelector('[data-slot="dialog-footer"]')).not.toHaveClass('-mx-4');
    expect(screen.getByLabelText('Teks Pertanyaan')).toHaveValue('Saran perbaikan website klinik?');

    await user.click(screen.getByRole('button', { name: 'Selesai' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Membutuhkan Suara' }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(searchInput).toHaveValue('');
  });

  it('runs sequential bulk SRT generation for questions with audio URLs', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    bulkSrtSpy.mockResolvedValue({
      srt: '1\n00:00:00,000 --> 00:00:02,000\nBagaimana pengalaman Anda saat mendaftar?',
      cueCount: 1,
      durationSec: 2,
      savedToDb: false,
      cacheKey: 'abcdef1234567890abcdef1234567890',
    });

    render(
      <TooltipProvider>
        <QuestionListEditor
          questions={SAMPLE_QUESTIONS}
          defaultMaxAnswerSeconds={90}
          onChange={onChange}
        />
      </TooltipProvider>,
    );

    await user.click(screen.getByRole('button', { name: /Buat SRT Massal \(1\)/i }));

    await waitFor(() => {
      expect(bulkSrtSpy).toHaveBeenCalledTimes(1);
    });
    expect(
      await screen.findByText('Selesai: 1 SRT audio berhasil dibuat berurutan.'),
    ).toBeInTheDocument();
    expect(onChange).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'p1',
          promptAudioSrt:
            '1\n00:00:00,000 --> 00:00:02,000\nBagaimana pengalaman Anda saat mendaftar?',
        }),
      ]),
    );
  });
});
