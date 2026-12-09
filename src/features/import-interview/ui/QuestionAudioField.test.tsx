import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { QuestionAudioField } from './QuestionAudioField';

const { generateSrtSpy } = vi.hoisted(() => ({
  generateSrtSpy: vi.fn(),
}));

vi.mock('../api/interview.client', () => ({
  generateQuestionAudioSrtClient: (...args: unknown[]) => generateSrtSpy(...args),
}));

describe('QuestionAudioField', () => {
  it('hides audio playback, AI SRT, SRT viewer, and Preview buttons when URL is empty, and shows them when populated', async () => {
    const user = userEvent.setup();
    const onSrtGenerated = vi.fn();

    const { rerender } = render(
      <TooltipProvider>
        <QuestionAudioField
          questionId="p1"
          questionPrompt="Nama kamu siapa?"
          value=""
          onChange={vi.fn()}
          onSrtGenerated={onSrtGenerated}
        />
      </TooltipProvider>,
    );

    expect(
      screen.queryByRole('button', { name: 'Uji putar audio' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Buat teks SRT AI dari audio' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Buka teks SRT' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Pratinjau maskot dan bubble chat' }),
    ).not.toBeInTheDocument();

    generateSrtSpy.mockResolvedValue({
      srt: '1\n00:00:00,000 --> 00:00:01,800\nNama kamu siapa?',
      cueCount: 1,
      durationSec: 1.8,
      savedToDb: true,
      cacheKey: '0123456789abcdef0123456789abcdef',
      cacheHit: false,
      model: 'whisper-large-v3',
    });

    rerender(
      <TooltipProvider>
        <QuestionAudioField
          interviewId="11111111-1111-4111-8111-111111111111"
          locale="id-ID"
          questionId="p1"
          questionPrompt="Nama kamu siapa?"
          value="https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view"
          cacheKeyValue="0123456789abcdef0123456789abcdef"
          onChange={vi.fn()}
          onSrtGenerated={onSrtGenerated}
        />
      </TooltipProvider>,
    );

    expect(screen.getByRole('button', { name: 'Uji putar audio' })).toBeInTheDocument();
    const aiBtn = screen.getByRole('button', { name: 'Buat teks SRT AI dari audio' });
    const srtBtn = screen.getByRole('button', { name: 'Buka teks SRT' });
    const previewBtn = screen.getByRole('button', { name: 'Pratinjau maskot dan bubble chat' });
    expect(aiBtn).toBeInTheDocument();
    expect(srtBtn).toBeInTheDocument();
    expect(previewBtn).toBeInTheDocument();

    await user.click(aiBtn);

    await waitFor(() => {
      expect(generateSrtSpy).toHaveBeenCalledWith({
        promptAudioUrl: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view',
        locale: 'id-ID',
        promptHint: 'Nama kamu siapa?',
        interviewId: '11111111-1111-4111-8111-111111111111',
        questionId: 'p1',
      });
    });
    expect(onSrtGenerated).toHaveBeenCalledWith({
      srt: '1\n00:00:00,000 --> 00:00:01,800\nNama kamu siapa?',
      cacheKey: '0123456789abcdef0123456789abcdef',
    });
    expect(
      await screen.findByText('SRT AI siap via whisper-large-v3 dan tersimpan.'),
    ).toBeInTheDocument();

    expect(screen.queryByText(/Teks SRT aktif/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'SRT 2x42' })).not.toBeInTheDocument();

    const urlInput = screen.getByLabelText(/Audio Suara Pertanyaan/i);
    fireEvent.paste(urlInput, {
      clipboardData: {
        getData: () => 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view',
      },
    });
    expect(
      await screen.findByText(/setel akses berbagi ke “Siapa saja yang memiliki link”/i),
    ).toBeInTheDocument();

    await user.click(srtBtn);
    expect(await screen.findByRole('heading', { name: 'Teks SRT Audio' })).toBeInTheDocument();
    expect(screen.queryByText(/\(\d+ baris\)/)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Unduh format teks SRT' }));
    expect(await screen.findByRole('menuitem', { name: 'SRT Standar (2x42)' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'WebVTT (.vtt)' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tutup' }));

    await user.click(previewBtn);
    expect(await screen.findByText('Pratinjau Maskot Pertanyaan')).toBeInTheDocument();
  });
});
