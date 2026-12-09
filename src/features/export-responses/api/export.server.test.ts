import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnswerAttemptRecord } from '@/entities/answer';
import { buildExportSessionsPage } from './export.server';

vi.mock('server-only', () => ({}));

const mockListExportableSessionsPage = vi.fn();
const mockListAnswersForSessionIds = vi.fn();

vi.mock('@/entities/session/server', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/entities/session/server')>();
  return {
    ...actual,
    listExportableSessionsPage: (...args: unknown[]) => mockListExportableSessionsPage(...args),
  };
});

vi.mock('@/entities/answer/server', () => ({
  listAnswersForSessionIds: (...args: unknown[]) => mockListAnswersForSessionIds(...args),
}));

describe('buildExportSessionsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('batches session answers in one query and enriches questionNumber, prompt, and polarityLabel', async () => {
    const sessionId = '11111111-1111-4111-8111-111111111111';
    const answer1Id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const answer2Id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

    mockListExportableSessionsPage.mockResolvedValue({
      totalCount: 120,
      page: 1,
      pageSize: 50,
      totalPages: 3,
      items: [
        {
          sessionId,
          interviewId: '22222222-2222-4222-8222-222222222222',
          interviewTitle: 'Survei Klinik',
          interviewSlug: 'survei-klinik',
          respondentName: 'Fadilah',
          status: 'completed',
          startedAt: new Date('2026-12-07T08:00:00.000Z'),
          completedAt: new Date('2026-12-07T08:05:00.000Z'),
          definition: {
            version: 1,
            questions: [
              { id: 'p1', type: 'open', prompt: 'Boleh saya tahu nama Bapak atau Ibu?' },
              {
                id: 'p2',
                type: 'binary',
                prompt: 'Apakah dokter ramah?',
                positive: { label: 'Ramah', next: 'end' },
                negative: { label: 'Kurang', next: 'end' },
              },
              { id: 'end', type: 'end', prompt: 'Terima kasih' },
            ],
          },
        },
      ],
    });

    const attempts: AnswerAttemptRecord[] = [
      {
        id: answer1Id,
        questionId: 'p1',
        inputMethod: 'voice',
        polarity: null,
        transcript: 'Nama saya Fadilah',
        transcriptSource: 'web_speech',
        transcriptStatus: 'done',
        transcriptError: null,
        transcriptConfidence: 0.9,
        audioPath: 'i/s/p1.webm',
        audioStorageProvider: 'supabase',
        audioMime: 'audio/webm;codecs=opus',
        audioDurationMs: 4200,
        audioSizeBytes: 16000,
        audioArchivedAt: null,
        createdAt: '2026-12-07T08:01:00.000Z',
        supersededAt: null,
        supersededReason: null,
      },
      {
        id: answer2Id,
        questionId: 'p2',
        inputMethod: 'tap',
        polarity: 'positive',
        transcript: 'Ramah',
        transcriptSource: 'none',
        transcriptStatus: 'done',
        transcriptError: null,
        transcriptConfidence: null,
        audioPath: null,
        audioStorageProvider: null,
        audioMime: null,
        audioDurationMs: null,
        audioSizeBytes: null,
        audioArchivedAt: null,
        createdAt: '2026-12-07T08:02:00.000Z',
        supersededAt: null,
        supersededReason: null,
      },
    ];

    mockListAnswersForSessionIds.mockResolvedValue(new Map([[sessionId, attempts]]));

    const payload = await buildExportSessionsPage({
      interviewId: '22222222-2222-4222-8222-222222222222',
      page: 1,
      pageSize: 50,
    });

    expect(mockListExportableSessionsPage).toHaveBeenCalledTimes(1);
    expect(mockListAnswersForSessionIds).toHaveBeenCalledWith([sessionId], false);
    expect(payload.hasNextPage).toBe(true);
    expect(payload.totalSessions).toBe(120);
    expect(payload.totalPages).toBe(3);

    const exportedSession = payload.sessions[0]!;
    expect(exportedSession.answers).toHaveLength(2);
    expect(exportedSession.answers[0]).toMatchObject({
      questionNumber: 1,
      questionPrompt: 'Boleh saya tahu nama Bapak atau Ibu?',
      audioFile: `audio/survei-klinik/${sessionId}/01-p1__${answer1Id}.webm`,
      audioStreamUrl: `/api/admin/sessions/${sessionId}/answers/${answer1Id}/audio`,
    });
    expect(exportedSession.answers[1]).toMatchObject({
      questionNumber: 2,
      questionPrompt: 'Apakah dokter ramah?',
      polarityLabel: 'Ramah',
      audioFile: null,
      audioStreamUrl: null,
    });
  });
});
