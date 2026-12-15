import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActiveAnswerRecord } from '@/entities/answer';
import type { InterviewDefinition } from '@/entities/interview';
import type { RecordedDraft } from '@/features/record-answer';
import { RECORDING_PROGRESS_CONFIG } from '@/shared/config';
import { InterviewStage } from './InterviewStage';

const {
  enqueueOutboxSpy,
  getOutboxBlobSpy,
  tapMicSpy,
  sendBeaconSpy,
  captureHandlerRef,
  liveHookArgRef,
} = vi.hoisted(() => ({
  enqueueOutboxSpy: vi.fn().mockResolvedValue(undefined),
  getOutboxBlobSpy: vi.fn(),
  tapMicSpy: vi.fn(),
  sendBeaconSpy: vi.fn(),
  captureHandlerRef: { current: null as ((draft: RecordedDraft) => Promise<void> | void) | null },
  liveHookArgRef: { current: undefined as unknown },
}));

vi.mock('@/features/submit-answer', () => ({
  enqueueOutboxAnswer: (...args: unknown[]) => enqueueOutboxSpy(...args),
  getOutboxAnswerAudioBlob: (...args: unknown[]) => getOutboxBlobSpy(...args),
  sendSessionEventsBeacon: (...args: unknown[]) => sendBeaconSpy(...args),
  transcribeLiveAudioChunk: vi.fn(),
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
  transcriptStatus: 'done',
  transcriptError: null,
  transcriptConfidence: 0.92,
  audioPath: 'clinic-feedback/s1/a1.webm',
  audioStorageProvider: 'supabase',
  audioMime: 'audio/webm;codecs=opus',
  audioDurationMs: 9000,
  audioSizeBytes: 8400,
  audioArchivedAt: null,
  createdAt: '2026-12-07T09:00:00.000Z',
};

describe('InterviewStage background transcription and saved-answer flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getOutboxBlobSpy.mockResolvedValue(null);
  });

  it('mounts constrained strip RetroGhostMascot above QuestionCard without viewport anchor box', () => {
    const { container } = render(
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

    expect(container.querySelector('[data-slot="question-ghost-strip"]')).toBeInTheDocument();
    expect(container.querySelector('[data-slot="retro-ghost-anchor"]')).toBeNull();
    expect(screen.getByRole('img', { name: 'Maskot pendamping pertanyaan' })).toBeInTheDocument();
  });

  it('plays checkmark slide and thank-you choreography before advancing with pending transcriptStatus on background STT', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onCommitAnswer = vi.fn();
    const audioBlob = new Blob([new Uint8Array([1, 2, 3])], { type: 'audio/webm' });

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
        onCommitAnswer={onCommitAnswer}
        onCancelEdit={vi.fn()}
      />,
    );

    expect(liveHookArgRef.current).toBeUndefined();

    await act(async () => {
      await captureHandlerRef.current?.({
        answerId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
        blob: audioBlob,
        mime: 'audio/webm',
        durationMs: 3200,
        browserTranscript: null,
        transcriptSource: 'none',
        confidence: null,
        strategy: 'audio_only',
        degraded: null,
      });
    });

    expect(document.querySelector('[data-slot="recording-progress-bar"]')).toHaveAttribute(
      'data-phase',
      'completing_check',
    );
    expect(onCommitAnswer).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(RECORDING_PROGRESS_CONFIG.CHECKMARK_DRAW_MS);
    });

    expect(document.querySelector('[data-slot="recording-progress-bar"]')).toHaveAttribute(
      'data-phase',
      'completing_message',
    );
    expect(screen.getByText('Terima kasih sudah menjawab')).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(RECORDING_PROGRESS_CONFIG.MESSAGE_HOLD_MS);
    });
    vi.useRealTimers();

    expect(onCommitAnswer).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
        questionId: 'q1',
        inputMethod: 'voice',
        transcript: null,
        transcriptSource: 'none',
        transcriptStatus: 'pending',
      }),
      expect.any(Set),
    );
    expect(enqueueOutboxSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: '11111111-1111-4111-8111-111111111111',
        audioBlob,
        audioUploaded: false,
      }),
    );
    expect(screen.queryByText('Apakah jawaban kamu sudah benar?')).not.toBeInTheDocument();
    expect(screen.queryByText('Menuliskan jawaban Anda…')).not.toBeInTheDocument();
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

  it('opens confirm drawer when synchronous transcript exists and discards cleanly on outside click', async () => {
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
    expect(screen.getByText('“Bagus sekali”')).toBeInTheDocument();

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

  it('hides bottom action controls while prompt audio is playing, then reveals them and allows drawer replay after audio finishes', async () => {
    const user = userEvent.setup();
    const onReplay = vi.fn();

    const baseProps = {
      sessionId: '11111111-1111-4111-8111-111111111111',
      definition: DEFINITION,
      targetQuestion: {
        id: 'q1',
        type: 'open' as const,
        prompt: 'Bagaimana pelayanan kami?',
        helper: 'Sebutkan pengalaman singkat.',
        promptAudioUrl: 'https://drive.google.com/file/d/abc123/view',
        promptAudioSrt: '1\n00:00:00,000 --> 00:00:02,500\nHalo, bagaimana pelayanan kami?',
        next: 'end',
      },
      activeForFlow: [],
      existingAnswer: null,
      isEditing: false,
      outboxPendingCount: 0,
      outboxFailedCount: 0,
      outboxFirstFailedCode: null,
      hasPromptAudio: true,
      promptAudioTimeSec: 2.4,
      onReplayPromptAudio: onReplay,
      onStopPromptAudio: vi.fn(),
      onRetryOutbox: vi.fn(),
      onCommitAnswer: vi.fn(),
      onCancelEdit: vi.fn(),
    };

    const { rerender } = render(
      <InterviewStage
        {...baseProps}
        isPromptAudioPlaying
        promptAudioTimeSec={0}
        hasPromptAudioFinished={false}
      />,
    );

    // Wait until actual audio time advances past t=0 before showing subtitle bubble spoiler.
    expect(screen.queryByText('Halo,')).not.toBeInTheDocument();

    rerender(
      <InterviewStage {...baseProps} isPromptAudioPlaying hasPromptAudioFinished={false} />,
    );

    const sprite = screen.getByRole('img', { name: 'Maskot pendamping pertanyaan' });
    expect(sprite).toHaveStyle({
      '--ghost-mobile': '204px',
      '--ghost-desktop': '236px',
    });

    const heading = screen.getByRole('heading', { name: 'Bagaimana pelayanan kami?' });
    expect(heading).toHaveClass('sr-only');
    expect(screen.getByText('Halo,')).toBeInTheDocument();
    expect(screen.getByText('kami?')).toBeInTheDocument();

    expect(screen.queryByRole('button', { name: 'Lihat Teks Pertanyaan' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ketuk untuk menjawab' })).not.toBeInTheDocument();

    rerender(
      <InterviewStage {...baseProps} isPromptAudioPlaying={false} hasPromptAudioFinished />,
    );

    const viewTextBtn = screen.getByRole('button', { name: 'Lihat Teks Pertanyaan' });
    expect(viewTextBtn).toHaveClass('min-h-11', 'hover:bg-transparent');
    expect(viewTextBtn).not.toHaveClass('border-border');
    expect(screen.getByRole('button', { name: 'Ketuk untuk menjawab' })).toBeInTheDocument();

    await user.click(viewTextBtn);

    expect(await screen.findByText('Teks Pertanyaan')).toBeInTheDocument();
    expect(screen.getByText('Sebutkan pengalaman singkat.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Ulangi Pertanyaan' }));
    expect(onReplay).toHaveBeenCalledTimes(1);
  });

  it('reveals retry and bypass controls when prompt audio stalls before completing', async () => {
    const user = userEvent.setup();
    const onReplay = vi.fn();

    render(
      <InterviewStage
        sessionId="sess-stall"
        definition={DEFINITION}
        targetQuestion={{
          id: 'q1',
          type: 'open',
          prompt: 'Bagaimana pelayanan kami?',
          promptAudioUrl: 'https://drive.google.com/file/d/abc123/view',
          next: 'end',
        }}
        activeForFlow={[]}
        existingAnswer={null}
        isEditing={false}
        outboxPendingCount={0}
        outboxFailedCount={0}
        outboxFirstFailedCode={null}
        hasPromptAudio
        isPromptAudioPlaying={false}
        hasPromptAudioFinished={false}
        promptAudioLoadStalled
        promptAudioTimeSec={0}
        onReplayPromptAudio={onReplay}
        onStopPromptAudio={vi.fn()}
        onRetryOutbox={vi.fn()}
        onCommitAnswer={vi.fn()}
        onCancelEdit={vi.fn()}
      />,
    );

    expect(
      screen.getByText('Audio pertanyaan lambat dimuat. Coba putar ulang atau langsung menjawab.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Coba Putar Lagi' }));
    expect(onReplay).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Jawab Tanpa Audio' }));
    expect(screen.queryByRole('button', { name: 'Jawab Tanpa Audio' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ketuk untuk menjawab', hidden: true })).toBeInTheDocument();
  });
});
