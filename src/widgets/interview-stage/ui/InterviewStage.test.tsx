import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActiveAnswerRecord } from '@/entities/answer';
import type { InterviewDefinition } from '@/entities/interview';
import type { RecordedDraft } from '@/features/record-answer';
import { ApiHttpError } from '@/shared/api';
import { staggeredToast } from '@/shared/lib/toast';
import { InterviewStage } from './InterviewStage';

const {
  getOutboxBlobSpy,
  tapMicSpy,
  sendBeaconSpy,
  uploadSpy,
  transcribeSpy,
  captureHandlerRef,
  liveHookArgRef,
} = vi.hoisted(() => ({
  getOutboxBlobSpy: vi.fn(),
  tapMicSpy: vi.fn(),
  sendBeaconSpy: vi.fn(),
  uploadSpy: vi.fn(),
  transcribeSpy: vi.fn(),
  captureHandlerRef: { current: null as ((draft: RecordedDraft) => Promise<void> | void) | null },
  liveHookArgRef: { current: undefined as unknown },
}));

vi.mock('@/features/submit-answer', () => ({
  enqueueOutboxAnswer: vi.fn().mockResolvedValue(undefined),
  getOutboxAnswerAudioBlob: (...args: unknown[]) => getOutboxBlobSpy(...args),
  sendSessionEventsBeacon: (...args: unknown[]) => sendBeaconSpy(...args),
  transcribeLiveAudioChunk: vi.fn(),
  transcribeUploadedAudio: (...args: unknown[]) => transcribeSpy(...args),
  uploadAnswerAudio: (...args: unknown[]) => uploadSpy(...args),
}));

vi.mock('@/features/record-answer', async () => {
  const { RecordingDrawer } = await import('@/features/record-answer/ui/RecordingDrawer');
  const { MicButton } = await import('@/features/record-answer/ui/MicButton');
  return {
    MicButton,
    PermissionDenied: () => null,
    PermissionPrimer: () => null,
    UnsupportedBrowser: () => null,
    RecordingDrawer,
    useRecordAnswer: (opts: {
      onCaptured: (draft: RecordedDraft) => Promise<void> | void;
      transcribeLiveChunk?: unknown;
    }) => {
      captureHandlerRef.current = opts.onCaptured;
      liveHookArgRef.current = opts.transcribeLiveChunk;
      return {
        state: {
          matches: () => false,
          context: {
            strategy: 'audio_only',
            elapsedMs: 0,
            bars: [],
            caption: '',
            silenceHint: false,
            degradedReason: null,
            errorReason: null,
          },
        },
        tapMic: tapMicSpy,
        allowMic: vi.fn(),
        finishAnswer: vi.fn(),
        cancelAnswer: vi.fn(),
        resetRecord: vi.fn(),
      };
    },
  };
});

const DEFINITION: InterviewDefinition = {
  schemaVersion: 1,
  slug: 'clinic-feedback',
  title: 'Evaluasi Klinik',
  locale: 'id-ID',
  estimatedMinutes: 3,
  start: 'q1',
  settings: {
    maxAnswerSeconds: 90,
    retentionDays: 30,
    review: {
      perAnswerConfirm: true,
      finalReview: true,
    },
    consent: {
      version: 'v1',
      title: 'Persetujuan Perekaman',
      body: 'Rekaman hanya dipakai untuk evaluasi.',
    },
  },
  questions: [
    { id: 'q1', type: 'open', prompt: 'Bagaimana pelayanan kami?', next: 'end' },
    { id: 'end', type: 'end', title: 'Selesai', message: 'Terima kasih' },
  ],
};

const SAVED_ANSWER: ActiveAnswerRecord = {
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  questionId: 'q1',
  inputMethod: 'voice',
  polarity: null,
  transcript: 'Pelayanan cepat dan ramah sekali',
  transcriptSource: 'web_speech',
  transcriptConfidence: 0.92,
  audioPath: 'clinic-feedback/s1/a1.webm',
  audioMime: 'audio/webm;codecs=opus',
  audioDurationMs: 9000,
  audioSizeBytes: 8400,
  audioArchivedAt: null,
  createdAt: '2026-12-07T09:00:00.000Z',
};

describe('InterviewStage saved-answer revisit cycle', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getOutboxBlobSpy.mockResolvedValue(null);
  });

  it('preserves saved transcript and audio playback when tapping speaker/mic button on revisit', async () => {
    const user = userEvent.setup();
    const onCancelEdit = vi.fn();
    const playSpy = vi.fn().mockResolvedValue(undefined);

    vi.spyOn(window, 'Audio').mockImplementation(function MockAudio(src?: string) {
      return {
        src,
        preload: 'auto',
        currentTime: 0,
        duration: 9,
        addEventListener: vi.fn(),
        play: playSpy,
        pause: vi.fn(),
      } as unknown as HTMLAudioElement;
    });

    render(
      <InterviewStage
        sessionId="11111111-1111-4111-8111-111111111111"
        definition={DEFINITION}
        targetQuestion={{ id: 'q1', type: 'open', prompt: 'Bagaimana pelayanan kami?', next: 'end' }}
        activeForFlow={[{ questionId: 'q1', polarity: null }]}
        existingAnswer={SAVED_ANSWER}
        isEditing
        outboxPendingCount={0}
        outboxFailedCount={0}
        outboxFirstFailedCode={null}
        onStopPromptAudio={vi.fn()}
        onRetryOutbox={vi.fn()}
        onCommitAnswer={vi.fn()}
        onCancelEdit={onCancelEdit}
      />,
    );

    expect(screen.getByText('Jawaban tersimpan')).toBeInTheDocument();
    expect(screen.getByText('“Pelayanan cepat dan ramah sekali”')).toBeInTheDocument();

    await waitFor(() => {
      expect(getOutboxBlobSpy).toHaveBeenCalled();
    });

    // Tapping bottom mic button on an already-answered question opens review drawer instead of recording.
    await user.click(screen.getAllByRole('button', { name: 'Periksa jawaban tersimpan' })[1]!);

    expect(tapMicSpy).not.toHaveBeenCalled();
    expect(await screen.findByText('Jawaban tersimpan sebelumnya')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Putar' }));
    expect(playSpy).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Ya, sudah benar' }));
    expect(onCancelEdit).toHaveBeenCalledTimes(1);
    expect(tapMicSpy).not.toHaveBeenCalled();
  });

  it('starts fresh recording only when respondent explicitly clicks Ganti jawaban', async () => {
    const user = userEvent.setup();

    render(
      <InterviewStage
        sessionId="11111111-1111-4111-8111-111111111111"
        definition={DEFINITION}
        targetQuestion={{ id: 'q1', type: 'open', prompt: 'Bagaimana pelayanan kami?', next: 'end' }}
        activeForFlow={[{ questionId: 'q1', polarity: null }]}
        existingAnswer={SAVED_ANSWER}
        isEditing
        outboxPendingCount={0}
        outboxFailedCount={0}
        outboxFirstFailedCode={null}
        onStopPromptAudio={vi.fn()}
        onRetryOutbox={vi.fn()}
        onCommitAnswer={vi.fn()}
        onCancelEdit={vi.fn()}
      />,
    );

    await user.click(screen.getAllByRole('button', { name: 'Periksa jawaban tersimpan' })[1]!);
    await user.click(await screen.findByRole('button', { name: 'Ganti jawaban' }));

    expect(sendBeaconSpy).toHaveBeenCalledTimes(1);
    expect(tapMicSpy).toHaveBeenCalledTimes(1);
  });

  it('surfaces a warning toast and keeps recorded audio when server STT fails', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const toastSpy = vi.spyOn(staggeredToast, 'enqueue').mockImplementation(() => {});
    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:recorded-audio');
    const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    uploadSpy.mockResolvedValue({
      path: 'clinic-feedback/s1/a2.webm',
      mime: 'audio/webm',
      sizeBytes: 2048,
    });
    transcribeSpy.mockRejectedValue(
      new ApiHttpError('stt_unconfigured', 'Server STT is unconfigured', 503),
    );

    render(
      <InterviewStage
        sessionId="11111111-1111-4111-8111-111111111111"
        definition={DEFINITION}
        targetQuestion={{ id: 'q1', type: 'open', prompt: 'Bagaimana pelayanan kami?', next: 'end' }}
        activeForFlow={[]}
        existingAnswer={null}
        isEditing={false}
        outboxPendingCount={0}
        outboxFailedCount={0}
        outboxFirstFailedCode={null}
        onStopPromptAudio={vi.fn()}
        onRetryOutbox={vi.fn()}
        onCommitAnswer={vi.fn()}
        onCancelEdit={vi.fn()}
      />,
    );

    await act(async () => {
      await captureHandlerRef.current?.({
        answerId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'audio/webm' }),
        mime: 'audio/webm',
        durationMs: 3200,
        browserTranscript: null,
        transcriptSource: 'none',
        confidence: null,
        strategy: 'audio_only',
        degraded: null,
      });
    });

    expect(toastSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'warning',
        message: 'Layanan transkripsi server belum dikonfigurasi.',
      }),
    );
    expect(sendBeaconSpy).toHaveBeenCalledWith('11111111-1111-4111-8111-111111111111', [
      { type: 'stt.failed', payload: { questionId: 'q1', code: 'stt_unconfigured' } },
    ]);
    expect(await screen.findByText('Apakah jawaban kamu sudah benar?')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Putar' })).toBeInTheDocument();

    warnSpy.mockRestore();
    toastSpy.mockRestore();
    createUrlSpy.mockRestore();
    revokeUrlSpy.mockRestore();
  });

  it('uses live server_stt transcript directly without repeating full-audio transcription', async () => {
    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:recorded-live');
    const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    render(
      <InterviewStage
        sessionId="11111111-1111-4111-8111-111111111111"
        definition={DEFINITION}
        targetQuestion={{ id: 'q1', type: 'open', prompt: 'Bagaimana pelayanan kami?', next: 'end' }}
        activeForFlow={[]}
        existingAnswer={null}
        isEditing={false}
        outboxPendingCount={0}
        outboxFailedCount={0}
        outboxFirstFailedCode={null}
        onStopPromptAudio={vi.fn()}
        onRetryOutbox={vi.fn()}
        onCommitAnswer={vi.fn()}
        onCancelEdit={vi.fn()}
      />,
    );

    await act(async () => {
      await captureHandlerRef.current?.({
        answerId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
        blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'audio/webm' }),
        mime: 'audio/webm',
        durationMs: 3500,
        browserTranscript: 'Pelayanan sangat cepat dan ramah',
        transcriptSource: 'server_stt',
        confidence: null,
        strategy: 'concurrent',
        degraded: null,
      });
    });

    expect(uploadSpy).not.toHaveBeenCalled();
    expect(transcribeSpy).not.toHaveBeenCalled();
    expect(await screen.findByText('“Pelayanan sangat cepat dan ramah”')).toBeInTheDocument();

    createUrlSpy.mockRestore();
    revokeUrlSpy.mockRestore();
  });

  it('closes saved-answer review drawer directly on outside click without leaving the question', async () => {
    const user = userEvent.setup();
    const onCancelEdit = vi.fn();

    render(
      <InterviewStage
        sessionId="11111111-1111-4111-8111-111111111111"
        definition={DEFINITION}
        targetQuestion={{ id: 'q1', type: 'open', prompt: 'Bagaimana pelayanan kami?', next: 'end' }}
        activeForFlow={[{ questionId: 'q1', polarity: null }]}
        existingAnswer={SAVED_ANSWER}
        isEditing
        outboxPendingCount={0}
        outboxFailedCount={0}
        outboxFirstFailedCode={null}
        onStopPromptAudio={vi.fn()}
        onRetryOutbox={vi.fn()}
        onCommitAnswer={vi.fn()}
        onCancelEdit={onCancelEdit}
      />,
    );

    await waitFor(() => {
      expect(getOutboxBlobSpy).toHaveBeenCalled();
    });

    await user.click(screen.getAllByRole('button', { name: 'Periksa jawaban tersimpan' })[1]!);
    expect(await screen.findByText('Jawaban tersimpan sebelumnya')).toBeInTheDocument();

    const overlay = document.querySelector('[data-slot="drawer-overlay"]');
    expect(overlay).not.toBeNull();
    await user.click(overlay!);

    await waitFor(() => {
      expect(screen.queryByText('Jawaban tersimpan sebelumnya')).not.toBeInTheDocument();
    });
    expect(onCancelEdit).not.toHaveBeenCalled();
  });

  it('prompts discard confirmation on outside click for an unconfirmed voice draft and closes cleanly when discarded', async () => {
    const user = userEvent.setup();
    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:recorded-draft');
    const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    render(
      <InterviewStage
        sessionId="11111111-1111-4111-8111-111111111111"
        definition={DEFINITION}
        targetQuestion={{ id: 'q1', type: 'open', prompt: 'Bagaimana pelayanan kami?', next: 'end' }}
        activeForFlow={[]}
        existingAnswer={null}
        isEditing={false}
        outboxPendingCount={0}
        outboxFailedCount={0}
        outboxFirstFailedCode={null}
        onStopPromptAudio={vi.fn()}
        onRetryOutbox={vi.fn()}
        onCommitAnswer={vi.fn()}
        onCancelEdit={vi.fn()}
      />,
    );

    await act(async () => {
      await captureHandlerRef.current?.({
        answerId: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
        blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'audio/webm' }),
        mime: 'audio/webm',
        durationMs: 3200,
        browserTranscript: 'Bagus sekali',
        transcriptSource: 'server_stt',
        confidence: null,
        strategy: 'concurrent',
        degraded: null,
      });
    });

    expect(await screen.findByText('Apakah jawaban kamu sudah benar?')).toBeInTheDocument();

    const overlay = document.querySelector('[data-slot="drawer-overlay"]');
    expect(overlay).not.toBeNull();
    await user.click(overlay!);

    expect(await screen.findByText('Batalkan rekaman ini?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Buang rekaman' }));

    await waitFor(() => {
      expect(screen.queryByText('Apakah jawaban kamu sudah benar?')).not.toBeInTheDocument();
    });

    createUrlSpy.mockRestore();
    revokeUrlSpy.mockRestore();
  });

  it('disables live interim chunk transcription by default and still produces final server transcript on stop', async () => {
    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:final-only');
    const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    uploadSpy.mockResolvedValue({
      path: 'clinic-feedback/s1/a9.webm',
      mime: 'audio/webm',
      sizeBytes: 4096,
    });
    transcribeSpy.mockResolvedValue({
      transcript: 'Saya membeli tomat dan wortel',
      confidence: 0.94,
    });

    render(
      <InterviewStage
        sessionId="11111111-1111-4111-8111-111111111111"
        definition={DEFINITION}
        targetQuestion={{ id: 'q1', type: 'open', prompt: 'Bagaimana pelayanan kami?', next: 'end' }}
        activeForFlow={[]}
        existingAnswer={null}
        isEditing={false}
        outboxPendingCount={0}
        outboxFailedCount={0}
        outboxFirstFailedCode={null}
        onStopPromptAudio={vi.fn()}
        onRetryOutbox={vi.fn()}
        onCommitAnswer={vi.fn()}
        onCancelEdit={vi.fn()}
      />,
    );

    expect(liveHookArgRef.current).toBeUndefined();

    await act(async () => {
      await captureHandlerRef.current?.({
        answerId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
        blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'audio/webm' }),
        mime: 'audio/webm',
        durationMs: 3200,
        browserTranscript: null,
        transcriptSource: 'none',
        confidence: null,
        strategy: 'audio_only',
        degraded: null,
      });
    });

    expect(uploadSpy).toHaveBeenCalledTimes(1);
    expect(transcribeSpy).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Apakah jawaban kamu sudah benar?')).toBeInTheDocument();
    expect(screen.getByText('“Saya membeli tomat dan wortel”')).toBeInTheDocument();

    createUrlSpy.mockRestore();
    revokeUrlSpy.mockRestore();
  });
});
