import { createRef } from 'react';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { InterviewDefinition } from '@/entities/interview';
import { InterviewStage, type InterviewStageHandle } from './InterviewStage';

const { tapMicSpy } = vi.hoisted(() => ({
  tapMicSpy: vi.fn(),
}));

vi.mock('@/features/submit-answer', () => ({
  enqueueOutboxAnswer: vi.fn().mockResolvedValue(undefined),
  getOutboxAnswerAudioBlob: vi.fn(),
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

const DEFINITION: InterviewDefinition = {
  schemaVersion: 1,
  slug: 'media-closing-beat',
  title: 'Uji Media 3 Beat',
  locale: 'id-ID',
  estimatedMinutes: 3,
  start: 'q1',
  settings: {
    maxAnswerSeconds: 90,
    retentionDays: 30,
    review: { perAnswerConfirm: true, finalReview: true },
    consent: { version: 'v1', title: 'Izin', body: 'Setuju.' },
  },
  questions: [
    { id: 'q1', type: 'open', prompt: 'Bagaimana pendapatmu tentang tampilan berikut?', next: 'end' },
    { id: 'end', type: 'end', title: 'Selesai', message: 'Terima kasih' },
  ],
};

describe('InterviewStage 3-beat post-media closing flow', () => {
  beforeEach(() => {
    tapMicSpy.mockClear();
  });

  it('pre-warms media silently, lifts mascot above inline media, then plays Beat 3 and reveals question cleanly', async () => {
    const user = userEvent.setup();
    const stageRef = createRef<InterviewStageHandle>();
    const onStartPostMediaAudio = vi.fn();

    const mediaQuestion = {
      id: 'q1',
      type: 'open' as const,
      prompt: 'Bagaimana pendapatmu tentang tampilan berikut?',
      promptAudioUrl: 'https://cdn.example.com/bridging.mp3',
      promptAudioSrt: '1\n00:00:00,000 --> 00:00:02,000\nLihat gambar dulu ya.',
      promptMedia: {
        url: 'https://cdn.example.com/screen.png',
        kind: 'image' as const,
        postMediaAudioUrl: 'https://cdn.example.com/closing.mp3',
        postMediaAudioSrt: '1\n00:00:00,000 --> 00:00:02,000\nSetelah melihat gambar tadi...',
        revealQuestionAfterMedia: true,
      },
      next: 'end',
    };

    const baseProps = {
      sessionId: '11111111-1111-4111-8111-111111111111',
      definition: DEFINITION,
      targetQuestion: mediaQuestion,
      activeForFlow: [],
      existingAnswer: null,
      isEditing: false,
      outboxPendingCount: 0,
      outboxFailedCount: 0,
      outboxFirstFailedCode: null,
      hasBridgingAudio: true,
      hasPostMediaAudio: true,
      onStartPostMediaAudio,
      onReplayPromptAudio: vi.fn(),
      onStopPromptAudio: vi.fn(),
      onRetryOutbox: vi.fn(),
      onCommitAnswer: vi.fn(),
      onCancelEdit: vi.fn(),
    };

    const { container, rerender } = render(
      <InterviewStage
        ref={stageRef}
        {...baseProps}
        activeAudioBeat="bridging"
        hasPromptAudio
        isPromptAudioPlaying
        promptAudioTimeSec={1.0}
        hasPromptAudioFinished={false}
      />,
    );

    expect(screen.getByRole('heading', { name: mediaQuestion.prompt })).toHaveClass('sr-only');
    expect(screen.queryByRole('button', { name: 'Ketuk untuk menjawab' })).not.toBeInTheDocument();
    expect(container.querySelector('[data-slot="inline-prompt-media"]')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    expect(screen.getByRole('img', { name: 'Maskot pendamping pertanyaan' })).toHaveStyle({
      '--ghost-mobile': '204px',
    });

    rerender(
      <InterviewStage
        ref={stageRef}
        {...baseProps}
        activeAudioBeat="bridging"
        hasPromptAudio
        isPromptAudioPlaying={false}
        hasPromptAudioFinished
      />,
    );
    act(() => {
      stageRef.current?.openAfterPromptAudio();
    });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText(/Media Pendamping/i)).not.toBeInTheDocument();
    expect(container.querySelector('[data-slot="inline-prompt-media"]')).toHaveAttribute(
      'aria-hidden',
      'false',
    );
    expect(screen.getByRole('img', { name: 'Maskot pendamping pertanyaan' })).toHaveStyle({
      '--ghost-mobile': '112px',
    });

    await user.click(screen.getByRole('button', { name: 'Lanjut & Dengarkan Penjelasan' }));
    expect(onStartPostMediaAudio).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[data-slot="inline-prompt-media"]')).toBeNull();
    expect(screen.queryByText('Siap merekam jawaban')).not.toBeInTheDocument();
    expect(tapMicSpy).not.toHaveBeenCalled();

    rerender(
      <InterviewStage
        ref={stageRef}
        {...baseProps}
        activeAudioBeat="post_media"
        hasPromptAudio
        isPromptAudioPlaying
        promptAudioTimeSec={1.0}
        hasPromptAudioFinished={false}
      />,
    );
    expect(screen.getByRole('heading', { name: mediaQuestion.prompt })).toHaveClass('sr-only');
    expect(screen.getByText('Setelah')).toBeInTheDocument();

    rerender(
      <InterviewStage
        ref={stageRef}
        {...baseProps}
        activeAudioBeat="post_media"
        hasPromptAudio
        isPromptAudioPlaying={false}
        hasPromptAudioFinished
      />,
    );
    act(() => {
      stageRef.current?.openAfterPostMediaAudio();
    });

    expect(
      screen.getByRole('heading', { name: mediaQuestion.prompt, hidden: true }),
    ).not.toHaveClass('sr-only');
    expect(screen.getByText('Siap merekam jawaban')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mulai Bicara' }));
    expect(tapMicSpy).toHaveBeenCalledTimes(1);
  });

  it('shows inline media and direct answer CTA together when no post-media closing audio exists', () => {
    const directMediaQuestion = {
      id: 'q2',
      type: 'open' as const,
      prompt: 'Apa komentar Anda mengenai foto produk ini?',
      promptMedia: {
        url: 'https://cdn.example.com/product.png',
        kind: 'image' as const,
      },
      next: 'end',
    };

    const { container } = render(
      <InterviewStage
        sessionId="11111111-1111-4111-8111-111111111111"
        definition={DEFINITION}
        targetQuestion={directMediaQuestion}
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

    expect(container.querySelector('[data-slot="inline-prompt-media"]')).toHaveAttribute(
      'aria-hidden',
      'false',
    );
    expect(screen.getByRole('heading', { name: directMediaQuestion.prompt })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ketuk untuk menjawab' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
