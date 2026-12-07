import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const mockState = {
  batchRowId: '00000000-0000-4000-8000-0000000000b1',
  batchUpdates: [] as Array<Record<string, unknown>>,
  destinations: [
    {
      id: '00000000-0000-4000-8000-0000000000d1',
      name: 'Discord Main',
      isEnabled: true,
      config: {
        platform: 'discord_webhook' as const,
        webhookUrl: 'https://discord.com/api/webhooks/1234567890/secret',
      },
    },
    {
      id: '00000000-0000-4000-8000-0000000000d2',
      name: 'Telegram Backup',
      isEnabled: true,
      config: {
        platform: 'telegram_bot' as const,
        botToken: '123456:AAABBBCCCDDDEEEFFFGGGHHH',
        chatId: '-100999',
      },
    },
  ],
  candidates: [
    {
      answerId: '00000000-0000-4000-8000-0000000000a1',
      sessionId: '00000000-0000-4000-8000-0000000000s1',
      sessionStatus: 'completed' as const,
      interviewId: '00000000-0000-4000-8000-0000000000i1',
      interviewSlug: 'patient-journey',
      interviewVersion: 1,
      definition: {},
      questionId: 'P1',
      inputMethod: 'voice' as const,
      polarity: null,
      transcript: 'Saya Budi',
      transcriptSource: 'web_speech' as const,
      audioPath: 'i1/s1/a1.webm',
      audioMime: 'audio/webm',
      audioDurationMs: 2500,
      audioSizeBytes: 128,
      supersededAt: null,
      createdAt: '2026-12-07T00:00:00.000Z',
    },
  ],
};

const markArchivedSpy = vi.fn().mockResolvedValue(undefined);

vi.mock('@/entities/answer/server', () => ({
  getAudioStorageStats: vi.fn().mockResolvedValue({
    storedFileCount: 0,
    storedTotalBytes: 0,
    unarchivedCompletedCount: 0,
    unarchivedCompletedBytes: 0,
    unarchivedAbandonedCount: 0,
    unarchivedAbandonedBytes: 0,
    unarchivedInProgressCount: 0,
    unarchivedInProgressBytes: 0,
    archivedStillInStorageCount: 0,
    archivedStillInStorageBytes: 0,
  }),
  listUnarchivedAudioCandidates: vi.fn().mockImplementation(async () => mockState.candidates),
  listPurgeableArchivedAudio: vi.fn().mockResolvedValue([]),
  markAnswersAudioArchivedTx: (...args: unknown[]) => markArchivedSpy(...args),
}));

vi.mock('@/entities/interview/server', () => ({
  listInterviewsForAdmin: vi.fn().mockResolvedValue([]),
}));

vi.mock('./destinations.server', () => ({
  listMaskedDestinations: vi.fn().mockResolvedValue([]),
  listDecryptedDestinationsByIds: vi.fn().mockImplementation(async () => mockState.destinations),
  listAllInterviewDestinationLinks: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/shared/lib/db', () => ({
  archiveBatches: { id: 'id' },
  getDb: () => ({
    insert: () => ({
      values: () => ({
        returning: async () => [{ id: mockState.batchRowId }],
      }),
    }),
    update: () => ({
      set: (values: Record<string, unknown>) => ({
        where: async () => {
          mockState.batchUpdates.push(values);
        },
      }),
    }),
    select: () => ({
      from: () => ({
        orderBy: () => ({
          limit: async () => [],
        }),
      }),
    }),
  }),
}));

import { ERROR_CODES } from '@/shared/lib/errors';
import { runAudioArchiveBatchUseCase } from './archive-batch.server';

describe('runAudioArchiveBatchUseCase Two-Phase Delete-Last invariant', () => {
  beforeEach(() => {
    mockState.batchUpdates = [];
    markArchivedSpy.mockClear();
  });

  it('never deletes Supabase Storage audio when any destination fails', async () => {
    const removeAudio = vi.fn().mockResolvedValue(undefined);
    const downloadAudio = vi.fn().mockResolvedValue(new Uint8Array([1, 2, 3, 4]));
    let sendCount = 0;

    const res = await runAudioArchiveBatchUseCase(
      '00000000-0000-4000-8000-0000000000u1',
      {
        destinationIds: [
          '00000000-0000-4000-8000-0000000000d1',
          '00000000-0000-4000-8000-0000000000d2',
        ],
        includeAbandoned: false,
        includeSuperseded: false,
        deleteAfterSend: true,
      },
      {
        downloadAudio,
        removeAudio,
        createTransport: (cfg) => ({
          platform: cfg.platform,
          maxPartBytes: cfg.platform === 'discord_webhook' ? 9_000_000 : 40_000_000,
          sendTestPing: vi.fn().mockResolvedValue(undefined),
          sendZipPart: async () => {
            sendCount += 1;
            if (sendCount === 2) {
              throw new Error('Telegram timeout');
            }
          },
        }),
      },
    );

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe(ERROR_CODES.ARCHIVE_DELIVERY_FAILED);
      expect(res.error.message).toContain('Telegram timeout');
    }
    expect(removeAudio).not.toHaveBeenCalled();
    expect(markArchivedSpy).not.toHaveBeenCalled();
    expect(mockState.batchUpdates.at(-1)?.status).toBe('failed');
  });

  it('deletes storage files and clears audio_path only after all destinations confirm 2xx', async () => {
    const removeAudio = vi.fn().mockResolvedValue(undefined);
    const downloadAudio = vi.fn().mockResolvedValue(new Uint8Array([5, 6, 7, 8]));
    const sentTo: string[] = [];

    const res = await runAudioArchiveBatchUseCase(
      '00000000-0000-4000-8000-0000000000u1',
      {
        destinationIds: [
          '00000000-0000-4000-8000-0000000000d1',
          '00000000-0000-4000-8000-0000000000d2',
        ],
        includeAbandoned: false,
        includeSuperseded: false,
        deleteAfterSend: true,
      },
      {
        downloadAudio,
        removeAudio,
        createTransport: (cfg) => ({
          platform: cfg.platform,
          maxPartBytes: cfg.platform === 'discord_webhook' ? 9_000_000 : 40_000_000,
          sendTestPing: vi.fn().mockResolvedValue(undefined),
          sendZipPart: async (part) => {
            expect(part.zipBytes.length).toBeGreaterThan(22);
            sentTo.push(`${cfg.platform}:${part.filename}`);
          },
        }),
      },
    );

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.archivedCount).toBe(1);
      expect(res.value.deletedCount).toBe(1);
      expect(res.value.freedBytes).toBe(4);
      expect(res.value.partsSent).toBe(1);
    }
    expect(sentTo).toHaveLength(2);
    expect(removeAudio).toHaveBeenCalledTimes(1);
    expect(removeAudio).toHaveBeenCalledWith(['i1/s1/a1.webm']);
    expect(markArchivedSpy).toHaveBeenCalledTimes(1);
    expect(markArchivedSpy.mock.calls[0]?.[0]).toMatchObject({
      batchId: mockState.batchRowId,
      answerIds: ['00000000-0000-4000-8000-0000000000a1'],
      clearAudioPath: true,
    });
    expect(mockState.batchUpdates.at(-1)?.deletedFromStorage).toBe(true);
    expect(mockState.batchUpdates.at(-1)?.status).toBe('completed');
  });
});
