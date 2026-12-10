import { createRef } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { InterviewDefinition } from '@/entities/interview';
import { InterviewStage, type InterviewStageHandle } from './InterviewStage';

const { enqueueOutboxSpy, tapMicSpy } = vi.hoisted(() => ({
  enqueueOutboxSpy: vi.fn().mockResolvedValue(undefined),
  tapMicSpy: vi.fn(),
}));

vi.mock('@/features/submit-answer', () => ({
  enqueueOutboxAnswer: (...args: unknown[]) => enqueueOutboxSpy(...args),
  getOutboxAnswerAudioBlob: vi.fn().mockResolvedValue(null),
  sendSessionEventsBeacon: vi.fn(),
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
    useRecordAnswer: () => ({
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
    }),
  };
});

const DEFINITION_WITH_TWO: InterviewDefinition = {
  schemaVersion: 1,
  slug: 'clinic-skepticism',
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
      skepticismMode: 'global',
    },
    consent: {
      version: 'v1',
      title: 'Persetujuan Perekaman',
      body: 'Rekaman hanya dipakai untuk evaluasi.',
    },
  },
  questions: [
    { id: 'q1', type: 'open', prompt: 'Apakah punya mobil?', next: 'q2' },
    { id: 'q2', type: 'open', prompt: 'Apa warna mobil Anda?', optional: false, next: 'end' },
    { id: 'end', type: 'end', title: 'Selesai', message: 'Terima kasih' },
  ],
};

describe('InterviewStage skepticism audio-end interceptor', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('intercepts Q2+ audio completion with previous-answer check and supports Yes (skip commit) and No (start mic)', async () => {
    const user = userEvent.setup();
    const onCommitAnswer = vi.fn();
    const stageRef = createRef<InterviewStageHandle>();

    const { rerender } = render(
      <InterviewStage
        ref={stageRef}
        sessionId="11111111-1111-4111-8111-111111111111"
        definition={DEFINITION_WITH_TWO}
        targetQuestion={{ id: 'q2', type: 'open', prompt: 'Apa warna mobil Anda?', next: 'end' }}
        activeForFlow={[{ questionId: 'q1', polarity: null }]}
        existingAnswer={null}
        isEditing={false}
        outboxPendingCount={0}
        outboxFailedCount={0}
        outboxFirstFailedCode={null}
        hasPromptAudio
        hasPromptAudioFinished
        onStopPromptAudio={vi.fn()}
        onRetryOutbox={vi.fn()}
        onCommitAnswer={onCommitAnswer}
        onCancelEdit={vi.fn()}
      />,
    );

    act(() => {
      stageRef.current?.openAfterPromptAudio();
    });

    expect(
      await screen.findByText('Apakah pertanyaan ini sudah Anda jawab sebelumnya?'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Ya' }));

    await waitFor(() => {
      expect(onCommitAnswer).toHaveBeenCalledWith(
        expect.objectContaining({
          questionId: 'q2',
          inputMethod: 'skip',
          degradedReason: 'answered_previously',
        }),
        expect.any(Set),
      );
    });
    expect(enqueueOutboxSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: expect.objectContaining({
          questionId: 'q2',
          inputMethod: 'skip',
          capture: { strategy: 'tap_only', degradedReason: 'answered_previously' },
        }),
      }),
    );

    rerender(
      <InterviewStage
        ref={stageRef}
        sessionId="11111111-1111-4111-8111-111111111111"
        definition={DEFINITION_WITH_TWO}
        targetQuestion={{ id: 'q2', type: 'open', prompt: 'Apa warna mobil Anda?', next: 'end' }}
        activeForFlow={[{ questionId: 'q1', polarity: null }]}
        existingAnswer={null}
        isEditing={false}
        outboxPendingCount={0}
        outboxFailedCount={0}
        outboxFirstFailedCode={null}
        hasPromptAudio
        hasPromptAudioFinished
        onStopPromptAudio={vi.fn()}
        onRetryOutbox={vi.fn()}
        onCommitAnswer={onCommitAnswer}
        onCancelEdit={vi.fn()}
      />,
    );

    act(() => {
      stageRef.current?.openAfterPromptAudio();
    });

    expect(
      await screen.findByText('Apakah pertanyaan ini sudah Anda jawab sebelumnya?'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tidak' }));
    expect(tapMicSpy).toHaveBeenCalledTimes(1);
  });
});
