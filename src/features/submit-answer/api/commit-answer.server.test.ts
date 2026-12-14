import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActiveAnswerRecord } from '@/entities/answer';
import type { InterviewDefinition } from '@/entities/interview';
import type { SessionWithInterview } from '@/entities/session/server';
import { ERROR_CODES } from '@/shared/lib/errors';
import { ok } from '@/shared/lib/result';
import { commitAnswerUseCase } from './commit-answer.server';

vi.mock('server-only', () => ({}));

const { listActiveAnswersMock, commitAnswerTxMock, appendSessionEventsMock } = vi.hoisted(() => ({
  listActiveAnswersMock: vi.fn<() => Promise<ActiveAnswerRecord[]>>(),
  commitAnswerTxMock: vi.fn(),
  appendSessionEventsMock: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/entities/answer/server', () => ({
  listActiveAnswers: () => listActiveAnswersMock(),
  commitAnswerTx: (...args: unknown[]) => commitAnswerTxMock(...args),
}));

vi.mock('@/entities/session/server', () => ({
  appendSessionEvents: (...args: unknown[]) => appendSessionEventsMock(...args),
}));

vi.mock('@/shared/api/server', () => ({
  getStorageDriverById: vi.fn(),
}));

const BASE_DEF: InterviewDefinition = {
  schemaVersion: 1,
  slug: 'uji-skepticism',
  title: 'Uji Skepticism',
  locale: 'id-ID',
  start: 'p1',
  settings: {
    review: {
      perAnswerConfirm: false,
      finalReview: true,
      skepticismMode: 'global',
    },
    maxAnswerSeconds: 90,
    retentionDays: 30,
    consent: { version: 'v1', title: 'Izin', body: 'Setuju direkam.' },
  },
  questions: [
    { id: 'p1', type: 'open', prompt: 'Apakah punya mobil?', optional: false, next: 'p2' },
    { id: 'p2', type: 'open', prompt: 'Apa warna mobilnya?', optional: false, next: 'end' },
    { id: 'end', type: 'end', title: 'Terima kasih', message: 'Selesai' },
  ],
};

function makeSession(def: InterviewDefinition = BASE_DEF): SessionWithInterview {
  return {
    id: '00000000-0000-4000-8000-000000000001',
    presenceKey: 'presence-1',
    tenantId: 'tenant-1',
    interviewId: '00000000-0000-4000-8000-000000000002',
    interviewSlug: def.slug,
    interviewVisibility: 'public',
    respondentClerkUserId: null,
    interviewShareId: null,
    status: 'in_progress',
    tokenHash: 'hash',
    locale: 'id-ID',
    consentTextVersion: 'v1',
    consentedAt: new Date('2026-12-10T00:00:00.000Z'),
    startedAt: new Date('2026-12-10T00:00:00.000Z'),
    lastSeenAt: new Date('2026-12-10T00:00:00.000Z'),
    completedAt: null,
    blockedAt: null,
    selfiePath: null,
    selfieStorageProvider: null,
    selfieMime: null,
    selfieSizeBytes: null,
    selfieWidth: null,
    selfieHeight: null,
    selfieCapturedAt: null,
    metadata: {},
    definition: def,
  };
}

describe('commitAnswerUseCase with skepticism answered_previously skips', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    commitAnswerTxMock.mockResolvedValue(ok({ deduplicated: false, transcriptStatus: 'none' }));
  });

  it('commits non-optional Q2 skip when capture.degradedReason is answered_previously and skepticism is active', async () => {
    listActiveAnswersMock.mockResolvedValue([
      {
        id: '00000000-0000-4000-8000-000000000010',
        questionId: 'p1',
        inputMethod: 'voice',
        polarity: null,
        transcript: 'Ya, mobil merah Toyota',
        transcriptSource: 'web_speech',
        transcriptStatus: 'done',
        transcriptError: null,
        transcriptConfidence: 0.9,
        audioPath: null,
        audioStorageProvider: null,
        audioMime: null,
        audioDurationMs: 2500,
        audioSizeBytes: null,
        audioArchivedAt: null,
        degradedReason: null,
        createdAt: '2026-12-10T00:01:00.000Z',
      },
    ]);

    const res = await commitAnswerUseCase(makeSession(), {
      answerId: '00000000-0000-4000-8000-000000000011',
      questionId: 'p2',
      inputMethod: 'skip',
      polarity: null,
      transcript: null,
      transcriptSource: 'none',
      transcriptConfidence: null,
      audio: null,
      capture: { strategy: 'tap_only', degradedReason: 'answered_previously' },
    });

    expect(res.ok).toBe(true);
    expect(commitAnswerTxMock).toHaveBeenCalledWith(
      expect.objectContaining({
        questionId: 'p2',
        inputMethod: 'skip',
        degradedReason: 'answered_previously',
      }),
    );
  });

  it('rejects answered_previously skip on Q1 even when skepticismMode is global', async () => {
    listActiveAnswersMock.mockResolvedValue([]);

    const res = await commitAnswerUseCase(makeSession(), {
      answerId: '00000000-0000-4000-8000-000000000012',
      questionId: 'p1',
      inputMethod: 'skip',
      polarity: null,
      transcript: null,
      transcriptSource: 'none',
      transcriptConfidence: null,
      audio: null,
      capture: { strategy: 'tap_only', degradedReason: 'answered_previously' },
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    }
    expect(commitAnswerTxMock).not.toHaveBeenCalled();
  });

  it('rejects text input when interview openInputMode is voice_only and accepts it in text_only mode', async () => {
    listActiveAnswersMock.mockResolvedValue([]);

    const rejected = await commitAnswerUseCase(makeSession(), {
      answerId: '00000000-0000-4000-8000-000000000013',
      questionId: 'p1',
      inputMethod: 'text',
      polarity: null,
      transcript: 'Jawaban diketik di kereta',
      transcriptSource: 'none',
      transcriptConfidence: null,
      audio: null,
      capture: { strategy: 'text_only', degradedReason: null },
    });

    expect(rejected.ok).toBe(false);
    if (!rejected.ok) {
      expect(rejected.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    }

    const textAllowedDef: InterviewDefinition = {
      ...BASE_DEF,
      settings: {
        ...BASE_DEF.settings,
        review: { ...BASE_DEF.settings.review, openInputMode: 'text_only' },
      },
    };
    const accepted = await commitAnswerUseCase(makeSession(textAllowedDef), {
      answerId: '00000000-0000-4000-8000-000000000014',
      questionId: 'p1',
      inputMethod: 'text',
      polarity: null,
      transcript: 'Jawaban diketik di kereta',
      transcriptSource: 'none',
      transcriptConfidence: null,
      audio: null,
      capture: { strategy: 'text_only', degradedReason: null },
    });

    expect(accepted.ok).toBe(true);
    expect(commitAnswerTxMock).toHaveBeenCalledWith(
      expect.objectContaining({
        questionId: 'p1',
        inputMethod: 'text',
        transcript: 'Jawaban diketik di kereta',
      }),
    );
  });
});
