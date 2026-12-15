import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { InterviewDefinition } from '@/entities/interview';
import { OPENING_GREETING_ID } from '@/shared/config';
import { InterviewRunClient } from './InterviewRunClient';
import { OpeningGreetingStep } from './OpeningGreetingStep';

const pushMock = vi.fn();
const replaceMock = vi.fn();
const usePromptAudioSpy = vi.fn();

const mockAudioState = {
  isPlaying: false,
  playbackBlocked: false,
  loadFailed: false,
  hasCompletedOnce: true,
  currentTimeSec: 0,
};

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, replace: replaceMock }),
}));

vi.mock('@/entities/session', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/entities/session')>();
  return {
    ...actual,
    useInterviewPresence: () => {},
  };
});

const useQuestionAudioPrewarmSpy = vi.fn();

vi.mock('@/features/play-question-audio', () => ({
  usePromptAudio: (opts: { src: string | null | undefined; questionId: string }) => {
    usePromptAudioSpy(opts);
    return {
      hasAudio: Boolean(opts.src),
      isPlaying: mockAudioState.isPlaying,
      isBuffering: false,
      playbackBlocked: mockAudioState.playbackBlocked,
      loadFailed: mockAudioState.loadFailed,
      loadStalled: false,
      hasCompletedOnce: Boolean(opts.src) && mockAudioState.hasCompletedOnce,
      currentTimeSec: mockAudioState.currentTimeSec,
      analyserRef: { current: null },
      unlockAudio: vi.fn(),
      toggleOrReplay: vi.fn(),
      replayAudio: vi.fn(),
      stopAudio: vi.fn(),
    };
  },
  useQuestionAudioPrewarm: (opts: unknown) => {
    useQuestionAudioPrewarmSpy(opts);
  },
}));

vi.mock('@/shared/ui/retro-ghost', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/ui/retro-ghost')>();
  return {
    ...actual,
    RetroGhostMascot: ({ ariaLabel }: { ariaLabel: string }) => (
      <div data-testid="mock-ghost" aria-label={ariaLabel} />
    ),
  };
});

const BASE_DEF: InterviewDefinition = {
  schemaVersion: 1,
  slug: 'uji-sambutan',
  title: 'Wawancara Uji',
  locale: 'id-ID',
  settings: {
    review: { perAnswerConfirm: true, finalReview: true, skepticismMode: 'off' },
    maxAnswerSeconds: 60,
    retentionDays: 365,
    opening: {
      enabled: true,
      title: 'Selamat Datang Responden',
      message: 'Terima kasih telah bergabung sebelum pertanyaan pertama dimulai.',
      promptAudioUrl: 'https://cdn.example.com/opening.mp3',
    },
    consent: { version: 'v1', title: 'Izin', body: 'Setuju direkam.' },
  },
  start: 'p1',
  questions: [
    {
      id: 'p1',
      type: 'open',
      prompt: 'Apa kabar hari ini?',
      promptAudioUrl: 'https://cdn.example.com/q1.mp3',
      next: 'end',
    },
    {
      id: 'end',
      type: 'end',
      title: 'Selesai',
      message: 'Terima kasih.',
    },
  ],
};

describe('OpeningGreetingStep & InterviewRunClient pre-question flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    mockAudioState.isPlaying = false;
    mockAudioState.playbackBlocked = false;
    mockAudioState.loadFailed = false;
    mockAudioState.hasCompletedOnce = true;
    mockAudioState.currentTimeSec = 0;
  });

  it('hides Stop and Continue controls while opening audio is still playing, then reveals Continue when speech finishes', async () => {
    const user = userEvent.setup();
    const onContinue = vi.fn();

    mockAudioState.isPlaying = true;
    mockAudioState.hasCompletedOnce = false;

    const { rerender } = render(
      <OpeningGreetingStep
        locale="id-ID"
        title="Sambutan Khusus"
        message="Halo semua, silakan simak pengantar ini."
        openingAudioSrc="/api/media/question-audio?slug=uji&questionId=__opening__"
        onContinue={onContinue}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Sambutan Khusus' })).toBeInTheDocument();
    expect(screen.getByText('Mendengarkan sambutan pembuka...')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hentikan' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lanjut ke Pertanyaan #1' })).not.toBeInTheDocument();

    mockAudioState.isPlaying = false;
    mockAudioState.hasCompletedOnce = true;

    rerender(
      <OpeningGreetingStep
        locale="id-ID"
        title="Sambutan Khusus"
        message="Halo semua, silakan simak pengantar ini."
        openingAudioSrc="/api/media/question-audio?slug=uji&questionId=__opening__"
        onContinue={onContinue}
      />,
    );

    expect(screen.getByRole('button', { name: 'Putar Ulang' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Lanjut ke Pertanyaan #1' }));
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it('allows continuing immediately when opening has no audio file or audio failed to load', async () => {
    const user = userEvent.setup();
    const onContinue = vi.fn();

    render(
      <OpeningGreetingStep
        locale="id-ID"
        title="Sambutan Teks"
        message="Silakan membaca pengantar singkat ini."
        openingAudioSrc={null}
        onContinue={onContinue}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Lanjut ke Pertanyaan #1' }));
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it('shows OpeningGreetingStep before Pertanyaan #1, withholds Q1 audio until dismissed, and stores dismissal', async () => {
    const user = userEvent.setup();

    render(
      <InterviewRunClient
        tenantId="t1"
        sessionId="sess-open-1"
        interviewId="iv-1"
        presenceKey="pk-1"
        slug="uji-sambutan"
        definition={BASE_DEF}
        questionAudioMap={{
          [OPENING_GREETING_ID]: 'https://cdn.example.com/opening.mp3',
          p1: 'https://cdn.example.com/q1.mp3',
        }}
        initialAnswers={[]}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Selamat Datang Responden' })).toBeInTheDocument();
    expect(screen.queryByText('Apa kabar hari ini?')).not.toBeInTheDocument();

    const p1PlayCallsDuringIntro = usePromptAudioSpy.mock.calls.filter(
      (args) => args[0]?.questionId === 'p1' && Boolean(args[0]?.src),
    );
    expect(p1PlayCallsDuringIntro).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: 'Lanjut ke Pertanyaan #1' }));

    await waitFor(() => {
      expect(screen.getByText('Apa kabar hari ini?')).toBeInTheDocument();
    });
    expect(window.sessionStorage.getItem('oq:opening_dismissed:sess-open-1')).toBe('1');

    const p1PlayCallsAfter = usePromptAudioSpy.mock.calls.filter(
      (args) => args[0]?.questionId === 'p1' && args[0]?.src === 'https://cdn.example.com/q1.mp3',
    );
    expect(p1PlayCallsAfter.length).toBeGreaterThan(0);
  });
});
