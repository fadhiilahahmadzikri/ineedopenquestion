import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';
import type { BuilderQuestion } from '../model/builder';
import { QuestionEditorDialog } from './QuestionEditorDialog';

const { generateSrtSpy } = vi.hoisted(() => ({
  generateSrtSpy: vi.fn(),
}));

vi.mock('../api/interview.client', async () => {
  const actual = await vi.importActual<typeof import('../api/interview.client')>(
    '../api/interview.client',
  );
  return {
    ...actual,
    generateQuestionAudioSrtClient: (...args: unknown[]) => generateSrtSpy(...args),
  };
});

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
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    generateSrtSpy.mockReset();
  });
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

  it('syncs question prompt via onPatch when user accepts transcript replacement after SRT generation', async () => {
    const user = userEvent.setup();
    const onPatch = vi.fn();

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, status: 206, json: async () => ({}) })),
    );
    class MockReadyAudio {
      preload = 'auto';
      readyState = 1;
      addEventListener() {}
      removeEventListener() {}
      pause() {}
      removeAttribute() {}
    }
    vi.stubGlobal('Audio', MockReadyAudio);

    generateSrtSpy.mockResolvedValue({
      srt: '1\n00:00:00,000 --> 00:00:02,000\nCeritakan kendala utama saat mendaftar online?',
      cueCount: 1,
      durationSec: 2,
      savedToDb: false,
      cacheKey: 'abcd1234abcd1234abcd1234abcd1234',
      cacheHit: false,
      model: 'whisper-large-v3',
    });

    render(
      <TooltipProvider>
        <QuestionEditorDialog
          open
          onOpenChange={vi.fn()}
          question={{
            ...SAMPLE_QUESTION,
            prompt: 'Pertanyaan awal',
            promptAudioUrl: 'https://cdn.example.com/audio/q1.mp3',
          }}
          index={0}
          questions={[SAMPLE_QUESTION]}
          targetLabel={() => 'Selesai (Halaman Terima Kasih)'}
          onPatch={onPatch}
        />
      </TooltipProvider>,
    );

    await user.click(await screen.findByRole('button', { name: 'Buat teks SRT AI dari audio' }));
    expect(
      await screen.findByRole('heading', { name: 'Ganti teks pertanyaan dengan transkrip audio?' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Ya, Ganti' }));
    expect(onPatch).toHaveBeenCalledWith({
      prompt: 'Ceritakan kendala utama saat mendaftar online?',
    });
  });

  it('offers inline Ambil dari transkrip audio button opposite Teks Pertanyaan label with manual vs transcript choice', async () => {
    const user = userEvent.setup();
    const onPatch = vi.fn();

    render(
      <TooltipProvider>
        <QuestionEditorDialog
          open
          onOpenChange={vi.fn()}
          question={{
            ...SAMPLE_QUESTION,
            prompt: 'Pertanyaan manual yang masih berbeda',
            promptAudioUrl: 'https://cdn.example.com/audio/q1.mp3',
            promptAudioSrt: '1\n00:00:00,000 --> 00:00:02,000\nTranskrip suara asli untuk pertanyaan ini.',
          }}
          index={0}
          questions={[SAMPLE_QUESTION]}
          targetLabel={() => 'Selesai (Halaman Terima Kasih)'}
          onPatch={onPatch}
        />
      </TooltipProvider>,
    );

    const offerBtn = screen.getByRole('button', { name: 'Ambil dari transkrip audio' });
    await user.click(offerBtn);

    const syncHeading = await screen.findByRole('heading', {
      name: 'Sinkronkan teks pertanyaan dari transkrip audio?',
    });
    const syncDialog = syncHeading.closest('[role="dialog"]') as HTMLElement;
    expect(syncDialog).toBeInTheDocument();
    expect(syncDialog).toHaveTextContent('Pertanyaan manual yang masih berbeda');
    expect(syncDialog).toHaveTextContent('Transkrip suara asli untuk pertanyaan ini.');

    await user.click(screen.getByRole('button', { name: 'Pertahankan / Input Manual' }));
    expect(onPatch).not.toHaveBeenCalled();

    await user.click(offerBtn);
    await user.click(await screen.findByRole('button', { name: 'Ganti dengan Transkrip Audio' }));
    expect(onPatch).toHaveBeenCalledWith({
      prompt: 'Transkrip suara asli untuk pertanyaan ini.',
    });
  });

  it('reveals conditional post-media closing audio toggle only when media URL is attached', async () => {
    const user = userEvent.setup();
    const onPatch = vi.fn();

    const { rerender } = render(
      <TooltipProvider>
        <QuestionEditorDialog
          open
          onOpenChange={vi.fn()}
          question={SAMPLE_QUESTION}
          index={0}
          questions={[SAMPLE_QUESTION]}
          targetLabel={() => 'Selesai (Halaman Terima Kasih)'}
          onPatch={onPatch}
        />
      </TooltipProvider>,
    );

    expect(
      screen.queryByRole('switch', {
        name: 'Tambahkan audio atau rekaman penutup setelah media selesai',
      }),
    ).not.toBeInTheDocument();

    rerender(
      <TooltipProvider>
        <QuestionEditorDialog
          open
          onOpenChange={vi.fn()}
          question={{
            ...SAMPLE_QUESTION,
            promptMedia: {
              url: 'https://cdn.example.com/demo.png',
              kind: 'image',
            },
          }}
          index={0}
          questions={[SAMPLE_QUESTION]}
          targetLabel={() => 'Selesai (Halaman Terima Kasih)'}
          onPatch={onPatch}
        />
      </TooltipProvider>,
    );

    const toggle = screen.getByRole('switch', {
      name: 'Tambahkan audio atau rekaman penutup setelah media selesai',
    });
    expect(toggle).toHaveAttribute('aria-checked', 'false');

    await user.click(toggle);
    expect(screen.getByLabelText('Audio / Recording Penutup Setelah Media')).toBeInTheDocument();
    expect(
      screen.getByRole('switch', {
        name: 'Munculkan teks pertanyaan setelah media dan audio penutup selesai',
      }),
    ).toHaveAttribute('aria-checked', 'true');
  });
});
