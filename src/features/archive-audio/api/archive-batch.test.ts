import { beforeEach, describe, expect, it, vi } from 'vitest';
import { unzipSync } from 'fflate';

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
      definition: {},
      questionId: 'P1',
      inputMethod: 'voice' as const,
      polarity: null,
      transcript: 'Saya Budi',
      transcriptSource: 'web_speech' as const,
      audioPath: 'i1/s1/a1.webm',
      audioStorageProvider: 'supabase' as const,
      audioMime: 'audio/webm',
      audioDurationMs: 2500,
      audioSizeBytes: 128,
      supersededAt: null,
      createdAt: '2026-12-07T00:00:00.000Z',
    },
  ],
};

const markArchivedSpy = vi.fn().mockResolvedValue(undefined);
const listCandidatesSpy = vi.fn().mockImplementation(async () => mockState.candidates);
const countPendingSpy = vi
  .fn()
  .mockImplementation(async (dests: Array<{ id: string }>) =>
    Object.fromEntries(dests.map((d) => [d.id, { files: 0, bytes: 0 }])),
  );
const listPurgeableSessionsSpy = vi.fn().mockResolvedValue([]);
const deletePurgeableSessionsTxSpy = vi
  .fn()
  .mockResolvedValue({ deletedSessions: 0, deletedAnswers: 0 });

const listOrphansSpy = vi.fn().mockResolvedValue([]);
const resolveProtectedSpy = vi.fn().mockResolvedValue({ ok: true, value: [] as string[] });
const listPurgeableArchivedSpy = vi.fn().mockResolvedValue([]);
const listAllReferencedSpy = vi.fn().mockResolvedValue(new Set<string>());
const listProviderAudioRefsSpy = vi.fn().mockResolvedValue([]);
const clearAnswerAudioByIdsSpy = vi.fn().mockResolvedValue(0);
const listProviderSelfieRefsSpy = vi.fn().mockResolvedValue([]);
const clearSelfieByIdsSpy = vi.fn().mockResolvedValue(0);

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
    byProvider: {
      r2: { audioFileCount: 0, audioBytes: 0, selfieFileCount: 0, selfieBytes: 0, totalBytes: 0 },
      supabase: { audioFileCount: 0, audioBytes: 0, selfieFileCount: 0, selfieBytes: 0, totalBytes: 0 },
    },
  }),
  getSupabaseDatabaseQuotaStats: vi.fn().mockResolvedValue({
    databaseBytes: 12_000_000,
    quotaBytes: 500 * 1024 * 1024,
    publicSchemaBytes: 568_000,
    systemOverheadBytes: 11_432_000,
    tableSizes: [],
    purgeableBackedUpSessionsCount: 0,
    purgeableBackedUpAnswersCount: 0,
    purgeableBackedUpAudioPathsCount: 0,
    activeLiveSessionsCount: 0,
  }),
  countPendingBackupForDestinations: (...args: unknown[]) =>
    countPendingSpy(...(args as [Array<{ id: string }>])),
  listUnarchivedAudioCandidates: (...args: unknown[]) => listCandidatesSpy(...args),
  listPurgeableArchivedAudio: (...args: unknown[]) => listPurgeableArchivedSpy(...args),
  listAllReferencedAudioPaths: (...args: unknown[]) => listAllReferencedSpy(...args),
  listPurgeableBackedUpSessions: (...args: unknown[]) => listPurgeableSessionsSpy(...args),
  deleteBackedUpSessionsTx: (...args: unknown[]) => deletePurgeableSessionsTxSpy(...args),
  listProviderAnswerAudioRefs: (...args: unknown[]) => listProviderAudioRefsSpy(...args),
  clearAnswerAudioReferencesByIds: (...args: unknown[]) => clearAnswerAudioByIdsSpy(...args),
  listAnswersForSessionIds: vi.fn().mockResolvedValue(new Map()),
  markAnswersAudioArchivedTx: (...args: unknown[]) => markArchivedSpy(...args),
}));

vi.mock('@/entities/session/server', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/entities/session/server')>();
  return {
    ...actual,
    listExportableSessionsByIds: vi.fn().mockResolvedValue([]),
    listSelfieSourcesForSessionIds: vi.fn().mockResolvedValue([]),
    listProviderSessionSelfieRefs: (...args: unknown[]) => listProviderSelfieRefsSpy(...args),
    clearSessionSelfieReferencesByIds: (...args: unknown[]) => clearSelfieByIdsSpy(...args),
    listLiveProtectedSessionIdsBestEffort: vi.fn().mockResolvedValue([]),
    resolveProtectedLiveSessionIds: (...args: unknown[]) => resolveProtectedSpy(...args),
  };
});

vi.mock('@/entities/interview/server', () => ({
  listInterviewsForAdmin: vi.fn().mockResolvedValue([]),
}));

vi.mock('./destinations.server', () => ({
  listMaskedDestinations: vi.fn().mockResolvedValue([]),
  listDecryptedDestinationsByIds: vi
    .fn()
    .mockImplementation(async (ids: string[]) =>
      mockState.destinations.filter((d) => ids.includes(d.id)),
    ),
  listAllInterviewDestinationLinks: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/shared/lib/db', () => ({
  archiveBatches: {
    id: 'id',
    tenantId: 'tenant_id',
    status: 'status',
    currentStage: 'current_stage',
    milestones: 'milestones',
    createdAt: 'created_at',
  },
  getDb: () => ({
    insert: () => ({
      values: (values: Record<string, unknown>) => ({
        returning: async () => [
          {
            id: mockState.batchRowId,
            zipPartCount: 0,
            deletedFromStorage: false,
            errorMessage: null,
            completedAt: null,
            createdAt: new Date('2026-12-07T00:00:00.000Z'),
            ...values,
          },
        ],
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
        where: () => ({
          orderBy: () => ({
            limit: async () => [],
          }),
        }),
        orderBy: () => ({
          limit: async () => [],
        }),
      }),
    }),
  }),
}));

import { ERROR_CODES } from '@/shared/lib/errors';
import type { StorageObjectRef } from '@/shared/api/server';
import { runAudioArchiveBatchUseCase } from './archive-batch.server';
import {
  purgeAlreadyArchivedStorageUseCase,
  purgeBackedUpSessionsUseCase,
  purgeProviderMediaCategoryUseCase,
} from './archive-purge.server';
import { purgeBackedUpSessionsSchema, runArchiveBatchSchema } from './contracts';

describe('runAudioArchiveBatchUseCase Two-Phase Delete-Last invariant', () => {
  beforeEach(() => {
    mockState.batchUpdates = [];
    markArchivedSpy.mockClear();
    listCandidatesSpy.mockClear();
    countPendingSpy.mockClear();
    listPurgeableSessionsSpy.mockClear();
    deletePurgeableSessionsTxSpy.mockClear();
    listPurgeableArchivedSpy.mockClear();
    listOrphansSpy.mockClear();
    listProviderAudioRefsSpy.mockReset().mockResolvedValue([]);
    clearAnswerAudioByIdsSpy.mockReset().mockResolvedValue(0);
    listProviderSelfieRefsSpy.mockReset().mockResolvedValue([]);
    clearSelfieByIdsSpy.mockReset().mockResolvedValue(0);
    resolveProtectedSpy.mockReset().mockResolvedValue({ ok: true, value: [] });
  });

  const loadSessionsForExport = vi.fn().mockResolvedValue([
    {
      sessionId: '00000000-0000-4000-8000-0000000000s1',
      interviewId: '00000000-0000-4000-8000-0000000000i1',
      interviewTitle: 'Patient Journey',
      interviewSlug: 'patient-journey',
      respondentName: 'Budi',
      status: 'completed',
      startedAt: '2026-12-07T00:00:00.000Z',
      completedAt: '2026-12-07T00:05:00.000Z',
      answers: [
        {
          answerId: '00000000-0000-4000-8000-0000000000a1',
          questionNumber: 1,
          questionId: 'P1',
          questionPrompt: 'Siapa nama Anda?',
          inputMethod: 'voice',
          polarity: null,
          polarityLabel: null,
          transcript: 'Saya Budi',
          transcriptSource: 'web_speech',
          audioDurationMs: 2500,
          audioMime: 'audio/webm',
          audioSizeBytes: 128,
          audioArchivedAt: null,
          audioStreamUrl: '/api/admin/sessions/s1/answers/a1/audio',
          audioDownloadUrl: '/api/admin/sessions/s1/answers/a1/audio?download=1',
          audioFile:
            'audio/patient-journey/00000000-0000-4000-8000-0000000000s1/01-P1__00000000-0000-4000-8000-0000000000a1.webm',
          supersededAt: null,
          supersededReason: null,
          createdAt: '2026-12-07T00:00:00.000Z',
        },
        {
          answerId: '00000000-0000-4000-8000-0000000000a2',
          questionNumber: 2,
          questionId: 'P2',
          questionPrompt: 'Apakah puas?',
          inputMethod: 'tap',
          polarity: 'positive',
          polarityLabel: 'Puas',
          transcript: 'Puas',
          transcriptSource: 'none',
          audioDurationMs: null,
          audioMime: null,
          audioSizeBytes: null,
          audioArchivedAt: null,
          audioStreamUrl: null,
          audioDownloadUrl: null,
          audioFile: null,
          supersededAt: null,
          supersededReason: null,
          createdAt: '2026-12-07T00:01:00.000Z',
        },
      ],
    },
  ]);

  it('never deletes Supabase Storage audio when any destination fails', async () => {
    const removeObjects = vi.fn().mockResolvedValue(undefined);
    const downloadAudio = vi.fn().mockResolvedValue(new Uint8Array([1, 2, 3, 4]));
    let sendCount = 0;

    const res = await runAudioArchiveBatchUseCase(
      'org_test_1',
      '00000000-0000-4000-8000-0000000000u1',
      {
        destinationIds: [
          '00000000-0000-4000-8000-0000000000d1',
          '00000000-0000-4000-8000-0000000000d2',
        ],
        includeAbandoned: false,
        includeInProgress: false,
        includeSuperseded: false,
        deleteAfterSend: true,
      },
      {
        downloadAudio,
        removeObjects,
        loadSessionsForExport,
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
    expect(removeObjects).not.toHaveBeenCalled();
    expect(markArchivedSpy).not.toHaveBeenCalled();
    expect(mockState.batchUpdates.at(-1)?.status).toBe('failed');
  });

  it('deletes storage files and clears audio_path only after all destinations confirm 2xx', async () => {
    const removeObjects = vi.fn().mockResolvedValue(undefined);
    const downloadAudio = vi.fn().mockResolvedValue(new Uint8Array([5, 6, 7, 8]));
    const sentTo: string[] = [];

    const sentZipFileNames: string[][] = [];

    const res = await runAudioArchiveBatchUseCase(
      'org_test_1',
      '00000000-0000-4000-8000-0000000000u1',
      {
        destinationIds: [
          '00000000-0000-4000-8000-0000000000d1',
          '00000000-0000-4000-8000-0000000000d2',
        ],
        includeAbandoned: false,
        includeInProgress: false,
        includeSuperseded: false,
        deleteAfterSend: true,
      },
      {
        downloadAudio,
        removeObjects,
        loadSessionsForExport,
        createTransport: (cfg) => ({
          platform: cfg.platform,
          maxPartBytes: cfg.platform === 'discord_webhook' ? 9_000_000 : 40_000_000,
          sendTestPing: vi.fn().mockResolvedValue(undefined),
          sendZipPart: async (part) => {
            expect(part.zipBytes.length).toBeGreaterThan(22);
            const unpacked = unzipSync(part.zipBytes);
            const keys = Object.keys(unpacked);
            sentZipFileNames.push(keys);
            const jsonKey = keys.find((k) => k.endsWith('/jawaban-wawancara.json'));
            expect(jsonKey).toBeTruthy();
            const jsonText = new TextDecoder().decode(unpacked[jsonKey!]);
            expect(jsonText).toContain('Apakah puas?');
            const sqlKey = keys.find((k) => k.endsWith('/jawaban-wawancara.sql'));
            expect(sqlKey).toBeTruthy();
            const sqlText = new TextDecoder().decode(unpacked[sqlKey!]);
            expect(sqlText).toContain('CREATE TABLE IF NOT EXISTS archived_interview_sessions');
            expect(sqlText).toContain('Apakah puas?');
            sentTo.push(`${cfg.platform}:${part.filename}`);
          },
        }),
      },
    );

    const partPrefix = `parts/${mockState.batchRowId.slice(0, 8)}-part-01-of-01`;
    expect(sentZipFileNames[0]).toEqual(
      expect.arrayContaining([
        `${partPrefix}/jawaban-wawancara.xlsx`,
        `${partPrefix}/jawaban-wawancara.json`,
        `${partPrefix}/jawaban-wawancara.sql`,
        `${partPrefix}/manifest.json`,
        'audio/patient-journey/00000000-0000-4000-8000-0000000000s1/01-P1__00000000-0000-4000-8000-0000000000a1.webm',
      ]),
    );

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.archivedCount).toBe(1);
      expect(res.value.deletedCount).toBe(1);
      expect(res.value.freedBytes).toBe(4);
      expect(res.value.partsSent).toBe(1);
    }
    expect(sentTo).toHaveLength(2);
    expect(removeObjects).toHaveBeenCalledTimes(1);
    expect(removeObjects).toHaveBeenCalledWith([
      { provider: 'supabase', kind: 'audio', key: 'i1/s1/a1.webm' },
    ]);
    expect(markArchivedSpy).toHaveBeenCalledTimes(1);
    expect(markArchivedSpy.mock.calls[0]?.[0]).toMatchObject({
      batchId: mockState.batchRowId,
      answerIds: ['00000000-0000-4000-8000-0000000000a1'],
      clearAudioPath: true,
    });
    expect(mockState.batchUpdates.at(-1)?.deletedFromStorage).toBe(true);
    expect(mockState.batchUpdates.at(-1)?.status).toBe('completed');
  });

  it('rejects deleteAfterSend=true combined with includeInProgress=true and allows Backup mode cleanly', async () => {
    const schemaCheck = runArchiveBatchSchema.safeParse({
      destinationIds: ['00000000-0000-4000-8000-0000000000d1'],
      includeAbandoned: false,
      includeInProgress: true,
      includeSuperseded: false,
      deleteAfterSend: true,
    });
    expect(schemaCheck.success).toBe(false);

    const removeObjects = vi.fn().mockResolvedValue(undefined);
    const downloadAudio = vi.fn().mockResolvedValue(new Uint8Array([9, 8, 7]));

    const res = await runAudioArchiveBatchUseCase(
      'org_test_1',
      '00000000-0000-4000-8000-0000000000u1',
      {
        destinationIds: ['00000000-0000-4000-8000-0000000000d1'],
        includeAbandoned: false,
        includeInProgress: true,
        includeSuperseded: false,
        deleteAfterSend: false,
      },
      {
        downloadAudio,
        removeObjects,
        loadSessionsForExport,
        createTransport: (cfg) => ({
          platform: cfg.platform,
          maxPartBytes: 9_000_000,
          sendTestPing: vi.fn().mockResolvedValue(undefined),
          sendZipPart: vi.fn().mockResolvedValue(undefined),
        }),
      },
    );

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.archivedCount).toBe(1);
      expect(res.value.deletedCount).toBe(0);
      expect(res.value.freedBytes).toBe(0);
    }
    expect(removeObjects).not.toHaveBeenCalled();
    expect(listCandidatesSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        backupTargetDestinationId: '00000000-0000-4000-8000-0000000000d1',
        includeInProgress: true,
      }),
    );
    expect(markArchivedSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        clearAudioPath: false,
        backupDestinationIds: ['00000000-0000-4000-8000-0000000000d1'],
      }),
    );
    expect(mockState.batchUpdates.at(-1)?.deletedFromStorage).toBe(false);
  });

  it('supports multi-interview array scopes (interviewIds) and reports per-destination remaining count', async () => {
    const interviewA = '00000000-0000-4000-8000-0000000000i1';
    const interviewB = '00000000-0000-4000-8000-0000000000i2';
    countPendingSpy.mockResolvedValueOnce({
      '00000000-0000-4000-8000-0000000000d2': { files: 3, bytes: 1500 },
    });

    const res = await runAudioArchiveBatchUseCase(
      'org_test_1',
      '00000000-0000-4000-8000-0000000000u1',
      {
        interviewIds: [interviewA, interviewB],
        destinationIds: ['00000000-0000-4000-8000-0000000000d2'],
        includeAbandoned: true,
        includeInProgress: true,
        includeSuperseded: true,
        deleteAfterSend: false,
      },
      {
        downloadAudio: vi.fn().mockResolvedValue(new Uint8Array([1, 2, 3])),
        removeObjects: vi.fn(),
        loadSessionsForExport,
        createTransport: (cfg) => ({
          platform: cfg.platform,
          maxPartBytes: 40_000_000,
          sendTestPing: vi.fn().mockResolvedValue(undefined),
          sendZipPart: vi.fn().mockResolvedValue(undefined),
        }),
      },
    );

    expect(listCandidatesSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        interviewIds: [interviewA, interviewB],
        backupTargetDestinationId: '00000000-0000-4000-8000-0000000000d2',
      }),
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.remainingFiles).toBe(3);
      expect(res.value.remainingBytes).toBe(1500);
    }
  });

  it('requires confirm=true for purgeBackedUpSessions, passes live protected IDs, and fails closed when Realtime is unavailable', async () => {
    expect(purgeBackedUpSessionsSchema.safeParse({ confirm: false }).success).toBe(false);

    const protectedId = '00000000-0000-4000-8000-0000000000aa';
    const callOrder: string[] = [];
    listPurgeableSessionsSpy.mockResolvedValueOnce([
      {
        sessionId: '00000000-0000-4000-8000-0000000000s9',
        audioObjects: [{ provider: 'supabase', key: 'i1/s9/a1.webm' }],
        selfieObject: null,
        answerCount: 2,
      },
    ]);
    deletePurgeableSessionsTxSpy.mockImplementationOnce(async () => {
      callOrder.push('db');
      return { deletedSessions: 1, deletedAnswers: 2 };
    });

    const res = await purgeBackedUpSessionsUseCase(
      { confirm: true },
      {
        removeObjects: async (items) => {
          callOrder.push(`storage:${items.map((i) => `${i.provider}:${i.key}`).join(',')}`);
        },
        resolveProtectedSessions: async () => ({ ok: true, value: [protectedId] }),
      },
    );

    expect(callOrder).toEqual(['storage:supabase:i1/s9/a1.webm', 'db']);
    expect(listPurgeableSessionsSpy).toHaveBeenCalledWith(
      expect.objectContaining({ protectedSessionIds: [protectedId] }),
    );
    expect(deletePurgeableSessionsTxSpy).toHaveBeenCalledWith(
      ['00000000-0000-4000-8000-0000000000s9'],
      [protectedId],
      undefined,
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.deletedSessions).toBe(1);
      expect(res.value.deletedAnswers).toBe(2);
      expect(res.value.deletedAudioFiles).toBe(1);
      expect(res.value.protectedActiveSessionsCount).toBe(1);
    }

    const failClosed = await purgeBackedUpSessionsUseCase(
      { confirm: true },
      {
        removeObjects: vi.fn(),
        resolveProtectedSessions: async () => ({
          ok: false,
          error: { code: ERROR_CODES.INTERNAL_ERROR, message: 'Realtime offline', status: 503 },
        }),
      },
    );
    expect(failClosed.ok).toBe(false);
    if (!failClosed.ok) expect(failClosed.error.status).toBe(503);
  });

  it('clears archived storage and unreferenced orphan audio while protecting live sessions', async () => {
    const protectedId = '00000000-0000-4000-8000-0000000000bb';
    const removedBatches: StorageObjectRef[][] = [];
    listPurgeableArchivedSpy.mockResolvedValueOnce([
      {
        answerId: '00000000-0000-4000-8000-0000000000a5',
        sessionId: '00000000-0000-4000-8000-0000000000s5',
        audioPath: 'i1/s5/a5.webm',
        audioStorageProvider: 'supabase',
      },
    ]);
    listOrphansSpy.mockResolvedValueOnce([
      { provider: 'r2', kind: 'audio', key: 'i1/s5/orphan-redo.webm' },
    ]);

    const res = await purgeAlreadyArchivedStorageUseCase({
      removeObjects: async (items) => {
        removedBatches.push(items);
      },
      resolveProtectedSessions: async () => ({ ok: true, value: [protectedId] }),
      listOrphans: listOrphansSpy,
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.deletedCount).toBe(2);
      expect(res.value.deletedOrphanCount).toBe(1);
      expect(res.value.protectedActiveSessionsCount).toBe(1);
    }
    expect(removedBatches).toEqual([
      [{ provider: 'supabase', kind: 'audio', key: 'i1/s5/a5.webm' }],
      [{ provider: 'r2', kind: 'audio', key: 'i1/s5/orphan-redo.webm' }],
    ]);
    expect(listOrphansSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        excludeSessionIds: new Set([protectedId]),
      }),
    );
  });

  it('embeds session selfie images across providers into archive ZIPs without deleting live selfies', async () => {
    const selfieBytes = new Uint8Array([82, 73, 70, 70, 1, 2, 3]);
    const removeObjects = vi.fn().mockResolvedValue(undefined);
    const downloadAudio = vi.fn().mockResolvedValue(new Uint8Array([5, 6, 7, 8]));
    const downloadSelfie = vi.fn().mockResolvedValue(selfieBytes);
    const listSelfieSources = vi.fn().mockResolvedValue([
      {
        sessionId: '00000000-0000-4000-8000-0000000000s1',
        selfiePath: 'patient-journey/00000000-0000-4000-8000-0000000000s1/selfie.webp',
        selfieStorageProvider: 'r2' as const,
        selfieMime: 'image/webp',
        selfieCapturedAt: new Date('2026-12-07T00:04:00.000Z'),
      },
    ]);

    const loadSessionsWithSelfie = vi.fn().mockResolvedValue([
      {
        sessionId: '00000000-0000-4000-8000-0000000000s1',
        interviewId: '00000000-0000-4000-8000-0000000000i1',
        interviewTitle: 'Patient Journey',
        interviewSlug: 'patient-journey',
        respondentName: 'Budi',
        status: 'completed',
        startedAt: '2026-12-07T00:00:00.000Z',
        completedAt: '2026-12-07T00:05:00.000Z',
        selfieFile: 'selfies/patient-journey/00000000-0000-4000-8000-0000000000s1.webp',
        selfieCapturedAt: '2026-12-07T00:04:00.000Z',
        answers: [
          {
            answerId: '00000000-0000-4000-8000-0000000000a1',
            questionNumber: 1,
            questionId: 'P1',
            questionPrompt: 'Siapa nama Anda?',
            inputMethod: 'voice',
            polarity: null,
            polarityLabel: null,
            transcript: 'Saya Budi',
            transcriptSource: 'web_speech',
            audioDurationMs: 2500,
            audioMime: 'audio/webm',
            audioSizeBytes: 128,
            audioArchivedAt: null,
            audioStreamUrl: null,
            audioDownloadUrl: null,
            audioFile:
              'audio/patient-journey/00000000-0000-4000-8000-0000000000s1/01-P1__00000000-0000-4000-8000-0000000000a1.webm',
            supersededAt: null,
            supersededReason: null,
            createdAt: '2026-12-07T00:00:00.000Z',
          },
        ],
      },
    ]);

    const deliveredSelfies: Uint8Array[] = [];
    const res = await runAudioArchiveBatchUseCase(
      'org_test_1',
      '00000000-0000-4000-8000-0000000000u1',
      {
        destinationIds: ['00000000-0000-4000-8000-0000000000d2'],
        includeAbandoned: false,
        includeInProgress: false,
        includeSuperseded: false,
        deleteAfterSend: true,
      },
      {
        downloadAudio,
        downloadSelfie,
        listSelfieSources,
        removeObjects,
        loadSessionsForExport: loadSessionsWithSelfie,
        createTransport: (cfg) => ({
          platform: cfg.platform,
          maxPartBytes: 40_000_000,
          sendTestPing: vi.fn().mockResolvedValue(undefined),
          sendZipPart: async (part) => {
            expect(part.metadataJson.selfiesIncluded).toBe(1);
            expect(part.summaryText).toContain('Selfie: 1');
            const unpacked = unzipSync(part.zipBytes);
            const selfieKey = 'selfies/patient-journey/00000000-0000-4000-8000-0000000000s1.webp';
            expect(unpacked[selfieKey]).toBeTruthy();
            deliveredSelfies.push(new Uint8Array(unpacked[selfieKey]!));
          },
        }),
      },
    );

    expect(res.ok).toBe(true);
    expect(downloadSelfie).toHaveBeenCalledWith(
      'patient-journey/00000000-0000-4000-8000-0000000000s1/selfie.webp',
      'r2',
    );
    expect(deliveredSelfies).toHaveLength(1);
    expect(deliveredSelfies[0]).toEqual(selfieBytes);
    // Live session selfies stay in storage until purgeBackedUpSessionsUseCase
    expect(removeObjects).toHaveBeenCalledWith([
      { provider: 'supabase', kind: 'audio', key: 'i1/s1/a1.webm' },
    ]);
  });

  it('purges selfie or audio media categories scoped cleanly per provider and spares live sessions', async () => {
    const protectedId = '00000000-0000-4000-8000-0000000000bb';
    listProviderSelfieRefsSpy.mockResolvedValueOnce([
      {
        sessionId: '00000000-0000-4000-8000-0000000000s1',
        selfiePath: 'iv-1/s1/selfie.webp',
      },
      {
        sessionId: protectedId,
        selfiePath: 'iv-1/live/selfie.webp',
      },
    ]);

    const removedBatches: StorageObjectRef[][] = [];
    const tenantRes = await purgeProviderMediaCategoryUseCase(
      { provider: 'r2', mediaCategory: 'selfie' },
      {
        removeObjects: async (items) => {
          removedBatches.push(items);
        },
        resolveProtectedSessions: async () => ({ ok: true, value: [protectedId] }),
      },
      'org_tenant_a',
    );

    expect(tenantRes.ok).toBe(true);
    if (tenantRes.ok) {
      expect(tenantRes.value.deletedCount).toBe(1);
      expect(tenantRes.value.deletedOrphanCount).toBe(0);
      expect(tenantRes.value.protectedActiveSessionsCount).toBe(1);
    }
    expect(removedBatches[0]).toEqual([
      { provider: 'r2', kind: 'image', key: 'iv-1/s1/selfie.webp' },
    ]);
    expect(clearSelfieByIdsSpy).toHaveBeenCalledWith('r2', [
      '00000000-0000-4000-8000-0000000000s1',
    ]);

    listProviderAudioRefsSpy.mockResolvedValueOnce([
      {
        answerId: '00000000-0000-4000-8000-0000000000a1',
        sessionId: '00000000-0000-4000-8000-0000000000s1',
        audioPath: 'iv-1/s1/a1.webm',
      },
    ]);
    const masterRes = await purgeProviderMediaCategoryUseCase(
      { provider: 'supabase', mediaCategory: 'audio' },
      {
        removeObjects: async (items) => {
          removedBatches.push(items);
        },
        resolveProtectedSessions: async () => ({ ok: true, value: [] }),
        listBucketKeys: async () => ({
          ok: true,
          value: ['iv-1/s1/a1.webm', 'iv-1/orphan/a2.webm'],
        }),
      },
    );

    expect(masterRes.ok).toBe(true);
    if (masterRes.ok) {
      expect(masterRes.value.deletedCount).toBe(2);
      expect(masterRes.value.deletedOrphanCount).toBe(1);
    }
    expect(clearAnswerAudioByIdsSpy).toHaveBeenCalledWith('supabase', [
      '00000000-0000-4000-8000-0000000000a1',
    ]);
  });

  it('reconciles stale sending batches older than threshold into failed with stage diagnostics', async () => {
    const { reconcileAndNormalizeBatches } = await import('./archive-batch-milestones.server');
    const nowMs = Date.UTC(2026, 11, 15, 1, 0, 0);
    const staleCreated = new Date(nowMs - 10 * 60_000);

    const normalized = await reconcileAndNormalizeBatches(
      [
        {
          id: 'stale-batch-1',
          interviewId: null,
          destinationIds: ['d-1'],
          status: 'sending',
          fileCount: 50,
          totalAudioBytes: 18_000_000,
          zipPartCount: 0,
          deletedFromStorage: false,
          errorMessage: null,
          currentStage: 'uploading_destinations',
          milestones: [
            {
              stage: 'uploading_destinations',
              status: 'in_progress',
              startedAt: staleCreated.toISOString(),
              finishedAt: null,
              detail: 'Mengirim ke tujuan arsip',
            },
          ],
          createdAt: staleCreated,
          completedAt: null,
        },
      ],
      nowMs,
    );

    expect(normalized).toHaveLength(1);
    expect(normalized[0]?.status).toBe('failed');
    expect(normalized[0]?.errorMessage).toContain('Mengirim ke tujuan arsip');
    expect(normalized[0]?.milestones?.some((m) => m.status === 'failed')).toBe(true);
    expect(mockState.batchUpdates.at(-1)?.status).toBe('failed');
  });
});
