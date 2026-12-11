import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionAnswerItem, SessionAnswersResponse } from '@/features/export-responses';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { SessionAnswersBrowser } from './SessionAnswersBrowser';

const { toastErrorSpy, startedSources } = vi.hoisted(() => ({
  toastErrorSpy: vi.fn(),
  startedSources: [] as Array<{
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
    offset: number;
  }>,
}));

vi.mock('sonner', () => ({
  toast: {
    error: (...args: unknown[]) => toastErrorSpy(...args),
  },
}));

const SESSION_ID = '11111111-1111-4111-8111-111111111111';

const ANSWERS: SessionAnswerItem[] = [
  {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    questionId: 'q1',
    inputMethod: 'voice',
    polarity: null,
    transcript: 'Pendaftaran cukup cepat',
    transcriptSource: 'web_speech',
    transcriptStatus: 'done',
    transcriptError: null,
    transcriptConfidence: 0.9,
    audioPath: 'i/s/a1.webm',
    audioStorageProvider: 'supabase',
    audioMime: 'audio/webm;codecs=opus',
    audioDurationMs: 0,
    audioSizeBytes: 12000,
    audioArchivedAt: null,
    createdAt: '2026-12-07T08:00:00.000Z',
    supersededAt: null,
    supersededReason: null,
    questionNumber: 1,
    questionPrompt: 'Bagaimana proses pendaftaran?',
    polarityLabel: null,
    audioStreamUrl: `/api/admin/sessions/${SESSION_ID}/answers/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/audio`,
    audioDownloadUrl: `/api/admin/sessions/${SESSION_ID}/answers/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/audio?download=1`,
  },
  {
    id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    questionId: 'q2',
    inputMethod: 'voice',
    polarity: 'positive',
    transcript: 'Dokter sangat informatif',
    transcriptSource: 'server_stt',
    transcriptStatus: 'done',
    transcriptError: null,
    transcriptConfidence: 0.95,
    audioPath: 'i/s/a2.webm',
    audioStorageProvider: 'r2',
    audioMime: 'audio/webm',
    audioDurationMs: 30_000,
    audioSizeBytes: 18000,
    audioArchivedAt: null,
    createdAt: '2026-12-07T08:01:00.000Z',
    supersededAt: null,
    supersededReason: null,
    questionNumber: 2,
    questionPrompt: 'Apakah dokter menjelaskan diagnosis?',
    polarityLabel: 'Ya',
    audioStreamUrl: `/api/admin/sessions/${SESSION_ID}/answers/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/audio`,
    audioDownloadUrl: `/api/admin/sessions/${SESSION_ID}/answers/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/audio?download=1`,
  },
];

function createMockAudioContextClass(options?: { failDecode?: boolean }) {
  return class MockAudioContext {
    state: AudioContextState = 'running';
    currentTime = 0;

    resume = vi.fn().mockResolvedValue(undefined);
    close = vi.fn().mockResolvedValue(undefined);

    createAnalyser = vi.fn(() => ({
      fftSize: 256,
      smoothingTimeConstant: 0.82,
      minDecibels: -85,
      maxDecibels: -22,
      frequencyBinCount: 128,
      connect: vi.fn(),
      disconnect: vi.fn(),
      getByteFrequencyData: vi.fn((arr: Uint8Array) => {
        arr.fill(64);
      }),
    }));

    createBufferSource = vi.fn(() => {
      const record = {
        start: vi.fn((_when?: number, offset = 0) => {
          record.offset = offset;
        }),
        stop: vi.fn(),
        offset: 0,
      };
      startedSources.push(record);
      return {
        buffer: null,
        onended: null,
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: record.start,
        stop: record.stop,
      };
    });

    decodeAudioData = vi.fn(async () => {
      if (options?.failDecode) {
        throw new Error('EncodingError');
      }
      const samples = new Float32Array(840);
      for (let i = 0; i < 420; i++) samples[i] = 0.05;
      for (let i = 420; i < 840; i++) samples[i] = 0.9;
      return {
        duration: 24,
        numberOfChannels: 1,
        length: samples.length,
        sampleRate: 48000,
        getChannelData: () => samples,
      } as unknown as AudioBuffer;
    });
  };
}

function createAudioAndSearchFetch(searchItems: SessionAnswerItem[] = [ANSWERS[1]!]) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('/audio')) {
      return new Response(new Uint8Array([1, 2, 3, 4]), {
        status: 200,
        headers: { 'content-type': 'audio/webm;codecs=opus' },
      });
    }
    return new Response(JSON.stringify({ totalCount: ANSWERS.length, items: searchItems }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  });
}

function renderWithProviders(
  initialData: SessionAnswersResponse,
  initialQuery = '',
  headerActions?: React.ReactNode,
) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <SessionAnswersBrowser
          sessionId={SESSION_ID}
          initialQuery={initialQuery}
          initialData={initialData}
          headerActions={headerActions}
        />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

describe('SessionAnswersBrowser', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    startedSources.length = 0;
    vi.stubGlobal('AudioContext', createMockAudioContextClass());
    vi.stubGlobal('fetch', createAudioAndSearchFetch());
    window.history.replaceState(null, '', `/admin/sessions/${SESSION_ID}`);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('decodes real waveform duration even when audioDurationMs is 0 and renders obsidian covers inside an independently scrollable timeline', async () => {
    const { container } = renderWithProviders(
      { totalCount: 2, items: ANSWERS },
      '',
      <button type="button">Hapus sesi</button>,
    );

    const toolbar = container.querySelector('[data-slot="session-answers-toolbar"]');
    const scrollRegion = container.querySelector('[data-slot="session-answers-scroll-region"]');
    expect(toolbar).toHaveClass('shrink-0');
    expect(scrollRegion).toHaveClass('lg:overflow-y-auto', 'lg:flex-1');
    expect(scrollRegion).not.toContainElement(toolbar as HTMLElement);

    const covers = container.querySelectorAll('[data-tone="obsidian"]');
    expect(covers).toHaveLength(2);

    expect(screen.getByText('1')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.queryByText('# 1')).not.toBeInTheDocument();
    expect(screen.queryByText('Rekaman suara')).not.toBeInTheDocument();
    expect(screen.queryByText('Suara langsung')).not.toBeInTheDocument();
    expect(screen.queryByText('2 jawaban')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sinkronkan data' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hapus sesi' })).toBeInTheDocument();
    expect(screen.getByText('Bagaimana proses pendaftaran?')).toBeInTheDocument();
    expect(screen.getByText(/“Pendaftaran cukup cepat”/)).toBeInTheDocument();
    expect(screen.getAllByRole('slider', { name: 'Garis waktu pemutar audio' })).toHaveLength(2);

    await waitFor(() => {
      expect(screen.getAllByText('00:24')).toHaveLength(2);
    });

    const downloadLinks = screen.getAllByRole('link', { name: 'Unduh rekaman audio' });
    expect(downloadLinks[0]).toHaveAttribute('href', ANSWERS[0]!.audioDownloadUrl);
    expect(downloadLinks[0]).toHaveAttribute('download');
    expect(screen.queryByRole('button', { name: /Salin transkrip/i })).not.toBeInTheDocument();
  });

  it('supports jumping directly to clicked waveform section and exclusive track switching', async () => {
    renderWithProviders({ totalCount: 2, items: ANSWERS });

    await waitFor(() => {
      expect(screen.getAllByText('00:24')).toHaveLength(2);
    });

    const sliders = screen.getAllByRole('slider', { name: 'Garis waktu pemutar audio' });
    vi.spyOn(sliders[0]!, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 200,
      bottom: 60,
      width: 200,
      height: 60,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    fireEvent.click(sliders[0]!, { clientX: 100 });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Jeda jawaban #1' })).toBeInTheDocument();
    });
    expect(startedSources[0]?.offset).toBeCloseTo(12, 1);

    fireEvent.keyDown(sliders[0]!, { key: 'ArrowRight' });
    await waitFor(() => {
      expect(startedSources.length).toBeGreaterThanOrEqual(2);
    });
    expect(startedSources[startedSources.length - 1]?.offset).toBeCloseTo(17, 1);

    fireEvent.click(screen.getByRole('button', { name: 'Putar jawaban #2' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Putar jawaban #1' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Jeda jawaban #2' })).toBeInTheDocument();
    });
  });

  it('reports explicit toast error when decoding fails instead of showing fake spectrum', async () => {
    vi.stubGlobal('AudioContext', createMockAudioContextClass({ failDecode: true }));
    renderWithProviders({ totalCount: 1, items: [ANSWERS[0]!] });

    fireEvent.click(screen.getByRole('button', { name: 'Putar jawaban #1' }));

    await waitFor(() => {
      expect(toastErrorSpy).toHaveBeenCalledWith('Gagal memutar rekaman suara.');
    });
    expect(screen.getByText(/Spektrum audio gagal dimuat/i)).toBeInTheDocument();
  });

  it('filters answers via debounced TanStack Query while preserving original # badge', async () => {
    const fetchSpy = createAudioAndSearchFetch([ANSWERS[1]!]);
    vi.stubGlobal('fetch', fetchSpy);

    renderWithProviders({ totalCount: 2, items: ANSWERS });

    const searchInput = screen.getByRole('searchbox', { name: 'Cari jawaban dalam sesi' });
    fireEvent.change(searchInput, { target: { value: 'dokter' } });

    await waitFor(
      () => {
        expect(fetchSpy).toHaveBeenCalledWith(
          `/api/admin/sessions/${SESSION_ID}?q=dokter`,
          expect.anything(),
        );
      },
      { timeout: 1500 },
    );

    await waitFor(() => {
      expect(screen.queryByText('Bagaimana proses pendaftaran?')).not.toBeInTheDocument();
    });
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('Menampilkan 1 dari 2 jawaban')).toBeInTheDocument();
  });

  it('clamps card transcripts to two uniform lines and exposes SVG-animated transcript copy inside detail modal only', async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeTextMock },
    });

    const longTranscript =
      'Pelayanan dokter dan perawat sangat ramah, antrean tertib, dan seluruh penjelasan mudah dipahami dari awal sampai selesai.';
    const longItem: SessionAnswerItem = {
      ...ANSWERS[0]!,
      transcript: longTranscript,
    };

    renderWithProviders({ totalCount: 1, items: [longItem] });

    const cardParagraph = screen.getByText(`“${longTranscript}”`);
    expect(cardParagraph.className).toContain('line-clamp-2');
    expect(cardParagraph.className).toContain('min-h-[2.85rem]');
    expect(screen.queryByRole('button', { name: /Salin transkrip/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Lihat detail jawaban #1' }));

    const dialog = await screen.findByRole('dialog');
    const copyBtn = within(dialog).getByRole('button', { name: 'Salin transkrip jawaban' });
    await act(async () => {
      fireEvent.click(copyBtn);
      await Promise.resolve();
    });
    expect(writeTextMock).toHaveBeenCalledWith(longTranscript);
    const copiedBtn = within(dialog).getByRole('button', { name: 'Transkrip tersalin' });
    expect(copiedBtn.querySelector('.success-check-path')).not.toBeNull();

    expect(
      screen.getByRole('button', { name: 'Putar audio modal jawaban #1' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Putar audio modal jawaban #1' }));
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Jeda audio modal jawaban #1' }),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('omits transcript copy button in detail modal when item has no transcript text', async () => {
    const emptyItem: SessionAnswerItem = {
      ...ANSWERS[0]!,
      transcript: null,
      transcriptStatus: 'none',
    };

    renderWithProviders({ totalCount: 1, items: [emptyItem] });

    fireEvent.click(screen.getByRole('button', { name: 'Lihat detail jawaban #1' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Transkrip Jawaban')).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /Salin transkrip/i })).not.toBeInTheDocument();
  });
});
