import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QUESTION_AUDIO_CONFIG } from '@/shared/config';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { QuestionAudioField } from './QuestionAudioField';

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

interface ProbeStubOptions {
  fetchOk?: boolean;
  fetchStatus?: number;
  errorMessage?: string;
  audioOutcome?: 'loadedmetadata' | 'canplay' | 'error' | 'pending';
}

function stubAudioVerificationProbe(options: ProbeStubOptions = {}) {
  const {
    fetchOk = true,
    fetchStatus = 206,
    errorMessage = 'File Drive belum publik.',
    audioOutcome = 'loadedmetadata',
  } = options;

  const fetchMock = vi.fn(async () => ({
    ok: fetchOk,
    status: fetchStatus,
    json: async () => ({ error: { message: errorMessage } }),
  }));
  vi.stubGlobal('fetch', fetchMock);

  const triggers: Array<() => void> = [];
  class MockAudio {
    preload = 'auto';
    readyState = 0;
    currentTime = 0;
    crossOrigin: string | null = null;
    play = vi.fn().mockResolvedValue(undefined);
    private listeners = new Map<string, Set<() => void>>();

    constructor() {
      if (audioOutcome !== 'pending') {
        queueMicrotask(() => {
          if (audioOutcome === 'loadedmetadata' || audioOutcome === 'canplay') {
            this.readyState = 1;
          }
          this.dispatch(audioOutcome);
        });
      }
      triggers.push(() => {
        this.readyState = 1;
        this.dispatch('loadedmetadata');
      });
    }

    addEventListener(type: string, cb: () => void) {
      const set = this.listeners.get(type) ?? new Set<() => void>();
      set.add(cb);
      this.listeners.set(type, set);
    }

    removeEventListener(type: string, cb: () => void) {
      this.listeners.get(type)?.delete(cb);
    }

    dispatch(type: string) {
      for (const cb of Array.from(this.listeners.get(type) ?? [])) {
        cb();
      }
    }

    pause() {}
    removeAttribute() {}
  }
  vi.stubGlobal('Audio', MockAudio);

  return { fetchMock, triggers };
}

describe('QuestionAudioField', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    generateSrtSpy.mockReset();
  });

  it('hides audio actions until audio is verified playable, then reveals actions, SRT viewer, and Mascot preview', async () => {
    stubAudioVerificationProbe();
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

    expect(screen.queryByRole('button', { name: 'Uji putar audio' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Buat teks SRT AI dari audio' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Buka teks SRT' })).not.toBeInTheDocument();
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

    expect(await screen.findByRole('button', { name: 'Uji putar audio' })).toBeInTheDocument();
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

    // Normalized transcript matches "Nama kamu siapa?", so transcript sync prompt stays closed
    expect(
      screen.queryByRole('heading', { name: 'Ganti teks pertanyaan dengan transkrip audio?' }),
    ).not.toBeInTheDocument();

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

  it('hides all action buttons and closes open SRT/Mascot dialogs when replacing URL until new audio verifies', async () => {
    const user = userEvent.setup();
    const probe = stubAudioVerificationProbe();

    function ControlledReplaceHarness() {
      const [val, setVal] = React.useState('https://cdn.example.com/audio/old.mp3');
      const [srt, setSrt] = React.useState('1\n00:00:00,000 --> 00:00:01,500\nPertanyaan lama');
      return (
        <TooltipProvider>
          <QuestionAudioField
            questionId="p1"
            questionPrompt="Pertanyaan lama"
            value={val}
            srtValue={srt}
            onChange={(nextUrl) => {
              setVal(nextUrl);
              setSrt('');
            }}
            onSrtGenerated={(res) => setSrt(res.srt)}
          />
        </TooltipProvider>
      );
    }

    render(<ControlledReplaceHarness />);

    const srtBtn = await screen.findByRole('button', { name: 'Buka teks SRT' });
    await user.click(srtBtn);
    expect(await screen.findByRole('heading', { name: 'Teks SRT Audio' })).toBeInTheDocument();

    // Next probe stays pending while replacing URL
    stubAudioVerificationProbe({ audioOutcome: 'pending' });
    const pendingProbe = stubAudioVerificationProbe({ audioOutcome: 'pending' });

    const urlInput = screen.getByLabelText(/Audio Suara Pertanyaan/i);
    fireEvent.change(urlInput, { target: { value: 'https://cdn.example.com/audio/new.mp3' } });
    fireEvent.blur(urlInput);

    // Open SRT dialog and all 4 action buttons vanish immediately, leaving only URL input
    expect(screen.queryByRole('heading', { name: 'Teks SRT Audio' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Uji putar audio' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Buat teks SRT AI dari audio' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Buka teks SRT' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Pratinjau maskot dan bubble chat' }),
    ).not.toBeInTheDocument();
    expect(await screen.findByText(/Memverifikasi kesiapan putar audio/i)).toBeInTheDocument();

    // Complete pending audio metadata probe -> actions & SRT prompt unlock
    await waitFor(() => expect(pendingProbe.triggers.length).toBeGreaterThan(0));
    pendingProbe.triggers[pendingProbe.triggers.length - 1]!();

    expect(
      await screen.findByRole('heading', { name: 'Buat subtitle (SRT) sekarang?' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tidak' }));
    expect(await screen.findByRole('button', { name: 'Uji putar audio' })).toBeInTheDocument();
    expect(probe.fetchMock).toBeDefined();
  });

  it('keeps actions hidden on broken or unplayable URLs and skips SRT offer on invalid input', async () => {
    const user = userEvent.setup();
    const onSrtGenerated = vi.fn();

    function ControlledAudioHarness({ initialValue = '' }: { initialValue?: string }) {
      const [val, setVal] = React.useState(initialValue);
      return (
        <TooltipProvider>
          <QuestionAudioField
            interviewId="11111111-1111-4111-8111-111111111111"
            locale="id-ID"
            questionId="p1"
            questionPrompt="Bagaimana kabar Anda?"
            value={val}
            onChange={setVal}
            onSrtGenerated={onSrtGenerated}
          />
        </TooltipProvider>
      );
    }

    render(<ControlledAudioHarness />);

    const urlInput = screen.getByLabelText(/Audio Suara Pertanyaan/i);

    await user.type(urlInput, 'http://localhost/evil.mp3');
    expect(screen.queryByRole('button', { name: 'Uji putar audio' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Buat subtitle (SRT) sekarang?' }),
    ).not.toBeInTheDocument();

    fireEvent.blur(urlInput);
    expect(await screen.findByText(/wajib memakai HTTPS/i)).toBeInTheDocument();

    // Failed upstream check keeps buttons locked and skips SRT dialog
    stubAudioVerificationProbe({
      fetchOk: false,
      fetchStatus: 403,
      errorMessage: 'Akses Google Drive masih privat.',
    });
    await user.clear(urlInput);
    const blockedUrl = 'https://drive.google.com/file/d/PrivateFileId123456789/view';
    fireEvent.paste(urlInput, { clipboardData: { getData: () => blockedUrl } });
    fireEvent.change(urlInput, { target: { value: blockedUrl } });

    expect(await screen.findByText('Akses Google Drive masih privat.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Uji putar audio' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Buat subtitle (SRT) sekarang?' }),
    ).not.toBeInTheDocument();

    // Valid & playable Google Drive link unlocks actions and opens SRT AlertDialog
    stubAudioVerificationProbe();
    await user.clear(urlInput);
    const validDriveUrl = 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view';
    fireEvent.paste(urlInput, { clipboardData: { getData: () => validDriveUrl } });
    fireEvent.change(urlInput, { target: { value: validDriveUrl } });

    expect(
      await screen.findByRole('heading', { name: 'Buat subtitle (SRT) sekarang?' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tidak' }));
    expect(generateSrtSpy).not.toHaveBeenCalled();
    expect(await screen.findByRole('button', { name: 'Uji putar audio' })).toBeInTheDocument();

    generateSrtSpy.mockResolvedValueOnce({
      srt: '1\n00:00:00,000 --> 00:00:01,500\nBagaimana kabar Anda?',
      cueCount: 1,
      durationSec: 1.5,
      savedToDb: true,
      cacheKey: 'abcdef0123456789abcdef0123456789',
      cacheHit: false,
      model: 'whisper-large-v3',
    });

    const validHttpsUrl = 'https://cdn.example.com/audio/q2.mp3';
    await user.clear(urlInput);
    await user.type(urlInput, validHttpsUrl);
    fireEvent.blur(urlInput);

    expect(
      await screen.findByRole('heading', { name: 'Buat subtitle (SRT) sekarang?' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ya, Buat' }));

    await waitFor(() => {
      expect(generateSrtSpy).toHaveBeenCalledWith(
        expect.objectContaining({ promptAudioUrl: validHttpsUrl }),
      );
      expect(onSrtGenerated).toHaveBeenCalled();
    });
  });

  it('offers to replace differing question prompt after SRT generation and calls onSyncQuestionPrompt when confirmed', async () => {
    stubAudioVerificationProbe();
    const user = userEvent.setup();
    const onSyncQuestionPrompt = vi.fn();

    generateSrtSpy.mockResolvedValue({
      srt: '1\n00:00:00,000 --> 00:00:02,100\nBoleh sebutkan nama lengkap Anda saat ini?',
      cueCount: 1,
      durationSec: 2.1,
      savedToDb: false,
      cacheKey: 'feedface1234567890abcdef12345678',
      cacheHit: false,
      model: 'whisper-large-v3',
    });

    render(
      <TooltipProvider>
        <QuestionAudioField
          questionId="p1"
          questionPrompt="Siapa nama Anda?"
          value="https://cdn.example.com/audio/nama.mp3"
          onChange={vi.fn()}
          onSrtGenerated={vi.fn()}
          onSyncQuestionPrompt={onSyncQuestionPrompt}
        />
      </TooltipProvider>,
    );

    const aiBtn = await screen.findByRole('button', { name: 'Buat teks SRT AI dari audio' });
    await user.click(aiBtn);

    expect(
      await screen.findByRole('heading', {
        name: 'Ganti teks pertanyaan dengan transkrip audio?',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Boleh sebutkan nama lengkap Anda saat ini?')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Ya, Ganti' }));
    expect(onSyncQuestionPrompt).toHaveBeenCalledWith(
      'Boleh sebutkan nama lengkap Anda saat ini?',
    );
  });

  it('toggles lazy inline Google TTS iframe panel directly in QuestionAudioField without modals and copies prompt text', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    const originalClipboard = Object.getOwnPropertyDescriptor(window.navigator, 'clipboard');
    Object.defineProperty(window.navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    try {
      const { rerender } = render(
        <TooltipProvider>
          <QuestionAudioField
            questionId="p_tts"
            questionPrompt="Bagaimana pengalaman Anda di klinik?"
            value=""
            onChange={vi.fn()}
          />
        </TooltipProvider>,
      );

      // Lazy mount: iframe stays absent before user toggles Google TTS panel open
      expect(
        screen.queryByTitle(`${QUESTION_AUDIO_CONFIG.GOOGLE_TTS_EMBED_TITLE} (p_tts)`),
      ).not.toBeInTheDocument();

      const openBtn = screen.getByRole('button', { name: 'Buat audio lewat Google TTS' });
      expect(openBtn).toHaveAttribute('aria-expanded', 'false');
      await user.click(openBtn);

      const closeToggleBtn = screen.getByRole('button', { name: 'Tutup generator audio Google TTS' });
      expect(closeToggleBtn).toHaveAttribute('aria-expanded', 'true');
      const iframe = screen.getByTitle(
        `${QUESTION_AUDIO_CONFIG.GOOGLE_TTS_EMBED_TITLE} (p_tts)`,
      ) as HTMLIFrameElement;
      expect(iframe.src).toBe(QUESTION_AUDIO_CONFIG.GOOGLE_TTS_EMBED_URL);

      await user.click(screen.getByRole('button', { name: 'Salin Teks' }));
      expect(writeText).toHaveBeenCalledWith('Bagaimana pengalaman Anda di klinik?');

      // Close via panel header close button
      await user.click(screen.getByRole('button', { name: 'Tutup panel Google TTS' }));
      expect(
        screen.queryByTitle(`${QUESTION_AUDIO_CONFIG.GOOGLE_TTS_EMBED_TITLE} (p_tts)`),
      ).not.toBeInTheDocument();

      // Re-open with empty prompt -> copy action disables cleanly
      rerender(
        <TooltipProvider>
          <QuestionAudioField
            questionId="p_tts"
            questionPrompt="   "
            value=""
            onChange={vi.fn()}
          />
        </TooltipProvider>,
      );
      await user.click(screen.getByRole('button', { name: 'Buat audio lewat Google TTS' }));
      expect(screen.getByRole('button', { name: 'Salin Teks' })).toBeDisabled();

      // Opt-out hides trigger and unmounts panel cleanly
      rerender(
        <TooltipProvider>
          <QuestionAudioField
            questionId="p_tts"
            questionPrompt="Teks baru"
            value=""
            enableTtsGenerator={false}
            onChange={vi.fn()}
          />
        </TooltipProvider>,
      );
      expect(
        screen.queryByRole('button', { name: /Google TTS/i }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByTitle(`${QUESTION_AUDIO_CONFIG.GOOGLE_TTS_EMBED_TITLE} (p_tts)`),
      ).not.toBeInTheDocument();
    } finally {
      if (originalClipboard) {
        Object.defineProperty(window.navigator, 'clipboard', originalClipboard);
      }
    }
  });
});
