import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActiveAnswerRecord } from '@/entities/answer';
import type { InterviewDefinition } from '@/entities/interview';
import { InterviewStage } from './InterviewStage';

const { getOutboxBlobSpy, tapMicSpy, sendBeaconSpy } = vi.hoisted(() => ({
  getOutboxBlobSpy: vi.fn(),
  tapMicSpy: vi.fn(),
  sendBeaconSpy: vi.fn(),
}));

vi.mock('@/features/submit-answer', () => ({
  enqueueOutboxAnswer: vi.fn().mockResolvedValue(undefined),
  getOutboxAnswerAudioBlob: (...args: unknown[]) => getOutboxBlobSpy(...args),
  sendSessionEventsBeacon: (...args: unknown[]) => sendBeaconSpy(...args),
  transcribeUploadedAudio: vi.fn(),
  uploadAnswerAudio: vi.fn(),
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
    useRecordAnswer: () => ({
      state: {
        matches: () => false,
        context: {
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
    }),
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
});
