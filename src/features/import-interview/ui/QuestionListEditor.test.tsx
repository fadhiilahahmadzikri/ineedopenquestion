import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { END_NODE_ID, type BuilderQuestion } from '../model/builder';
import { QuestionListEditor } from './QuestionListEditor';

const SAMPLE_QUESTIONS: BuilderQuestion[] = [
  {
    id: 'p1',
    type: 'open',
    prompt: 'Bagaimana pengalaman Anda saat mendaftar?',
    helper: '',
    promptAudioUrl: '',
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
  it('filters questions by search query and expands only the clicked question', async () => {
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
    expect(screen.queryByLabelText('Teks Pertanyaan')).not.toBeInTheDocument();

    const searchInput = screen.getByRole('searchbox', { name: 'Cari pertanyaan wawancara' });
    await user.type(searchInput, 'website');

    expect(screen.queryByText('Bagaimana pengalaman Anda saat mendaftar?')).not.toBeInTheDocument();
    expect(screen.getByText('Saran perbaikan website klinik?')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Ubah pertanyaan' }));
    expect(screen.getByLabelText('Teks Pertanyaan')).toHaveValue('Saran perbaikan website klinik?');

    await user.click(screen.getByRole('button', { name: 'Pertanyaan Suara' }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(searchInput).toHaveValue('');
  });
});
