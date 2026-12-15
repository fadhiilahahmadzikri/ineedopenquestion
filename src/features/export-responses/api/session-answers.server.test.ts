import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnswerAttemptRecord } from '@/entities/answer';
import type { AdminSessionListResult } from '@/entities/session/server';
import {
  listSessionAnswersWithAudioUseCase,
  serializeAdminSessionList,
} from './session-answers.server';

vi.mock('server-only', () => ({}));

const SESSION_ID = '11111111-1111-4111-8111-111111111111';
const ANSWER_1_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ANSWER_2_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ANSWER_3_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

const mockFindSession = vi.fn();
const mockListAnswers = vi.fn();

vi.mock('@/entities/session/server', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/entities/session/server')>();
  return {
    ...actual,
    findSessionWithInterviewById: (...args: unknown[]) => mockFindSession(...args),
  };
});

vi.mock('@/entities/answer/server', () => ({
  listAllAnswersForSession: (...args: unknown[]) => mockListAnswers(...args),
}));

const sampleDefinition = {
  version: 1 as const,
  questions: [
    { id: 'q1', type: 'open' as const, prompt: 'Ceritakan pengalaman pendaftaran?' },
    {
      id: 'q2',
      type: 'binary' as const,
      prompt: 'Apakah dokter menjelaskan dengan jelas?',
      positive: { label: 'Jelas Sekali', next: 'end_done' },
      negative: { label: 'Kurang Jelas', next: 'end_done' },
    },
    { id: 'end_done', type: 'end' as const, prompt: 'Terima kasih!' },
  ],
};

const sampleAttempts: AnswerAttemptRecord[] = [
  {
    id: ANSWER_1_ID,
    questionId: 'q1',
    inputMethod: 'voice',
    polarity: null,
    transcript: 'Antreannya agak lama di loket',
    transcriptSource: 'web_speech',
    transcriptStatus: 'done',
    transcriptError: null,
    transcriptConfidence: 0.9,
    audioPath: 'i1/s1/a1.webm',
    audioStorageProvider: 'supabase',
    audioMime: 'audio/webm',
    audioDurationMs: 12000,
    audioSizeBytes: 24000,
    audioArchivedAt: null,
    createdAt: '2026-12-07T08:00:00.000Z',
    supersededAt: null,
    supersededReason: null,
  },
  {
    id: ANSWER_2_ID,
    questionId: 'q2',
    inputMethod: 'voice',
    polarity: 'positive',
    transcript: 'Dokter menjelaskan dengan sangat sabar',
    transcriptSource: 'server_stt',
    transcriptStatus: 'done',
    transcriptError: null,
    transcriptConfidence: 0.95,
    audioPath: 'i1/s1/a2.webm',
    audioStorageProvider: 'r2',
    audioMime: 'audio/webm',
    audioDurationMs: 8500,
    audioSizeBytes: 18000,
    audioArchivedAt: null,
    createdAt: '2026-12-07T08:01:00.000Z',
    supersededAt: null,
    supersededReason: null,
  },
  {
    id: ANSWER_3_ID,
    questionId: 'q1',
    inputMethod: 'skip',
    polarity: null,
    transcript: null,
    transcriptSource: 'none',
    transcriptStatus: 'none',
    transcriptError: null,
    transcriptConfidence: null,
    audioPath: null,
    audioStorageProvider: null,
    audioMime: null,
    audioDurationMs: null,
    audioSizeBytes: null,
    audioArchivedAt: null,
    createdAt: '2026-12-07T07:59:00.000Z',
    supersededAt: '2026-12-07T08:00:00.000Z',
    supersededReason: 'replaced',
  },
];

describe('listSessionAnswersWithAudioUseCase', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFindSession.mockResolvedValue({
      id: SESSION_ID,
      definition: sampleDefinition,
    });
    mockListAnswers.mockResolvedValue(sampleAttempts);
  });

  it('returns null when session is not found', async () => {
    mockFindSession.mockResolvedValue(null);
    const result = await listSessionAnswersWithAudioUseCase(SESSION_ID);
    expect(result).toBeNull();
  });

  it('resolves true 1-based questionNumber, polarity label, and same-origin audio URLs', async () => {
    const result = await listSessionAnswersWithAudioUseCase(SESSION_ID);
    expect(result).not.toBeNull();
    expect(result?.totalCount).toBe(3);
    expect(result?.items).toHaveLength(3);

    expect(result?.items[0]).toMatchObject({
      id: ANSWER_1_ID,
      questionNumber: 1,
      questionPrompt: 'Ceritakan pengalaman pendaftaran?',
      polarityLabel: null,
      audioStreamUrl: `/api/admin/sessions/${SESSION_ID}/answers/${ANSWER_1_ID}/audio`,
      audioDownloadUrl: `/api/admin/sessions/${SESSION_ID}/answers/${ANSWER_1_ID}/audio?download=1`,
    });

    expect(result?.items[1]).toMatchObject({
      id: ANSWER_2_ID,
      questionNumber: 2,
      polarityLabel: 'Jelas Sekali',
    });

    expect(result?.items[2]).toMatchObject({
      id: ANSWER_3_ID,
      questionNumber: 1,
      audioStreamUrl: null,
      audioDownloadUrl: null,
    });
  });

  it('preserves original questionNumber and totalCount when filtering by #number or transcript', async () => {
    const byNumber = await listSessionAnswersWithAudioUseCase(SESSION_ID, '#2');
    expect(byNumber?.totalCount).toBe(3);
    expect(byNumber?.items).toHaveLength(1);
    expect(byNumber?.items[0]?.id).toBe(ANSWER_2_ID);
    expect(byNumber?.items[0]?.questionNumber).toBe(2);

    const byTranscript = await listSessionAnswersWithAudioUseCase(SESSION_ID, 'loket');
    expect(byTranscript?.totalCount).toBe(3);
    expect(byTranscript?.items).toHaveLength(1);
    expect(byTranscript?.items[0]?.id).toBe(ANSWER_1_ID);
  });
});

describe('serializeAdminSessionList', () => {
  it('converts Date timestamps into ISO strings without dropping counts', () => {
    const startedAt = new Date('2026-12-07T08:00:00.000Z');
    const lastSeenAt = new Date('2026-12-07T08:05:00.000Z');
    const input: AdminSessionListResult = {
      totalCount: 1,
      page: 1,
      pageSize: 20,
      totalPages: 1,
      items: [
        {
          id: SESSION_ID,
          presenceKey: 'aabbccddeeff001122334455',
          tenantId: 'org_test_1',
          tenantName: 'Workspace Klinik',
          interviewId: '22222222-2222-4222-8222-222222222222',
          interviewTitle: 'Survei Klinik',
          interviewSlug: 'survei-klinik',
          status: 'completed',
          locale: 'id-ID',
          respondentName: 'Siti Aminah',
          firstAnswerPreview: 'Sangat membantu',
          startedAt,
          lastSeenAt,
          completedAt: null,
          activeAnswerCount: 2,
          currentQuestionStage: 'question',
          currentQuestionNumber: 3,
          currentQuestionId: 'q3',
          currentQuestionPrompt: 'Bagaimana keluhan utama Anda?',
        },
      ],
    };

    const serialized = serializeAdminSessionList(input);
    expect(serialized.totalCount).toBe(1);
    expect(serialized.items[0]).toMatchObject({
      id: SESSION_ID,
      startedAt: '2026-12-07T08:00:00.000Z',
      lastSeenAt: '2026-12-07T08:05:00.000Z',
      completedAt: null,
      currentQuestionStage: 'question',
      currentQuestionNumber: 3,
      currentQuestionId: 'q3',
      currentQuestionPrompt: 'Bagaimana keluhan utama Anda?',
    });
  });
});
