import { unzipSync } from 'fflate';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExportSessionRecord } from '@/entities/session';
import { buildClientExportZipBlob, buildClientSelfiesZipBlob } from './export-zip.client';

vi.mock('@/entities/session', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/entities/session')>();
  return {
    ...actual,
    buildExportExcelBlob: vi.fn().mockResolvedValue(new Blob(['xlsx-stub'])),
  };
});

const TEST_SESSIONS: ExportSessionRecord[] = [
  {
    sessionId: '8d4fbd76-741b-4bb7-a2eb-08c22b920c52',
    interviewId: 'e521dea5-acd7-4eda-88c8-5e165056e8a3',
    interviewTitle: 'Survei Klinik',
    interviewSlug: 'survei-klinik',
    respondentName: 'Budi',
    status: 'completed',
    startedAt: '2026-12-07T08:00:00.000Z',
    completedAt: '2026-12-07T08:05:00.000Z',
    answers: [
      {
        answerId: 'a1111111-1111-4111-8111-111111111111',
        questionNumber: 1,
        questionId: 'p1',
        questionPrompt: 'Pertanyaan satu?',
        inputMethod: 'voice',
        polarity: null,
        polarityLabel: null,
        transcript: 'Suara hadir',
        transcriptSource: 'web_speech',
        audioDurationMs: 3000,
        audioMime: 'audio/webm',
        audioSizeBytes: 4,
        audioArchivedAt: null,
        audioStreamUrl: '/api/admin/sessions/s1/answers/a1/audio',
        audioDownloadUrl: '/api/admin/sessions/s1/answers/a1/audio?download=1',
        audioFile: 'audio/survei-klinik/8d4fbd76/01-p1__a1111111.webm',
        supersededAt: null,
        supersededReason: null,
        createdAt: '2026-12-07T08:01:00.000Z',
      },
      {
        answerId: 'a2222222-2222-4222-8222-222222222222',
        questionNumber: 2,
        questionId: 'p2',
        questionPrompt: 'Pertanyaan dua?',
        inputMethod: 'voice',
        polarity: null,
        polarityLabel: null,
        transcript: 'Audio sudah terhapus',
        transcriptSource: 'web_speech',
        audioDurationMs: 2500,
        audioMime: 'audio/webm',
        audioSizeBytes: 1200,
        audioArchivedAt: null,
        audioStreamUrl: '/api/admin/sessions/s1/answers/a2/audio',
        audioDownloadUrl: '/api/admin/sessions/s1/answers/a2/audio?download=1',
        audioFile: 'audio/survei-klinik/8d4fbd76/02-p2__a2222222.webm',
        supersededAt: null,
        supersededReason: null,
        createdAt: '2026-12-07T08:02:00.000Z',
      },
    ],
  },
];

describe('buildClientExportZipBlob', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('packs .xlsx, .json, available audio bytes, and reports missing files honestly', async () => {
    const audioBytes = new Uint8Array([10, 20, 30, 40]);
    const fetchSpy = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/a1/audio')) {
        return new Response(audioBytes, { status: 200 });
      }
      return new Response(null, { status: 404 });
    });
    vi.stubGlobal('fetch', fetchSpy);

    const progressUpdates: number[] = [];
    const result = await buildClientExportZipBlob({
      sessions: TEST_SESSIONS,
      onAudioProgress: (p) => progressUpdates.push(p.completed),
    });

    expect(result.downloadedAudioCount).toBe(1);
    expect(result.missingAudioPaths).toEqual([
      'audio/survei-klinik/8d4fbd76/02-p2__a2222222.webm (HTTP 404)',
    ]);
    expect(progressUpdates).toEqual([0, 1, 2]);

    const archiveBuf = new Uint8Array(await result.blob.arrayBuffer());
    const unpacked = unzipSync(archiveBuf);

    expect(Object.keys(unpacked)).toEqual(
      expect.arrayContaining([
        'jawaban-wawancara.xlsx',
        'jawaban-wawancara.json',
        'jawaban-wawancara.sql',
        'audio/survei-klinik/8d4fbd76/01-p1__a1111111.webm',
        'audio-tidak-tersedia.txt',
      ]),
    );
    expect(new Uint8Array(unpacked['audio/survei-klinik/8d4fbd76/01-p1__a1111111.webm']!)).toEqual(
      audioBytes,
    );
  });
});

describe('buildClientSelfiesZipBlob', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('packs only available selfie images in original format alongside TXT and JSON sparse reports', async () => {
    const pngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const sessions: ExportSessionRecord[] = [
      {
        ...TEST_SESSIONS[0]!,
        sessionId: 's1',
        respondentName: 'Budi',
        selfieMode: 'optional',
        selfieFile: 'selfies/survei-klinik/s1.png',
        selfieUrl: '/api/admin/sessions/s1/selfie',
        selfieCapturedAt: '2026-12-07T08:03:00.000Z',
        answers: [],
      },
      {
        ...TEST_SESSIONS[0]!,
        sessionId: 's2',
        respondentName: 'Siti',
        selfieMode: 'required',
        selfieFile: 'selfies/survei-klinik/s2.webp',
        selfieUrl: '/api/admin/sessions/s2/selfie',
        answers: [],
      },
      {
        ...TEST_SESSIONS[0]!,
        sessionId: 's3',
        respondentName: 'Andi',
        selfieMode: 'optional',
        selfieFile: null,
        selfieUrl: null,
        answers: [],
      },
    ];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        if (String(input).includes('/s1/selfie')) {
          return new Response(pngBytes, { status: 200 });
        }
        return new Response(null, { status: 404 });
      }),
    );

    const progress: number[] = [];
    const result = await buildClientSelfiesZipBlob({
      sessions,
      onSelfieProgress: (p) => progress.push(p.completed),
    });

    expect(result.blob).not.toBeNull();
    expect(result.totalSessions).toBe(3);
    expect(result.downloadedCount).toBe(1);
    expect(result.sparseCount).toBe(2);
    expect(progress).toEqual([0, 1, 2]);

    const archiveBuf = new Uint8Array(await result.blob!.arrayBuffer());
    const unpacked = unzipSync(archiveBuf);
    expect(Object.keys(unpacked)).toEqual(
      expect.arrayContaining([
        'selfies/survei-klinik/s1.png',
        'laporan-foto-selfie.txt',
        'laporan-foto-selfie.json',
      ]),
    );
    expect(unpacked['jawaban-wawancara.xlsx']).toBeUndefined();
    expect(new Uint8Array(unpacked['selfies/survei-klinik/s1.png']!)).toEqual(pngBytes);

    const jsonReport = JSON.parse(
      new TextDecoder().decode(unpacked['laporan-foto-selfie.json']!),
    ) as { downloadedCount: number; sparseCount: number; breakdownByReason: Record<string, number> };
    expect(jsonReport.downloadedCount).toBe(1);
    expect(jsonReport.sparseCount).toBe(2);
    expect(jsonReport.breakdownByReason.missing_from_storage).toBe(1);
    expect(jsonReport.breakdownByReason.skipped_optional).toBe(1);
  });

  it('returns blob: null cleanly when zero sessions have downloadable selfies', async () => {
    const sessions: ExportSessionRecord[] = [
      {
        ...TEST_SESSIONS[0]!,
        sessionId: 's-empty',
        selfieMode: 'disabled',
        selfieFile: null,
        selfieUrl: null,
        answers: [],
      },
    ];

    const result = await buildClientSelfiesZipBlob({ sessions });
    expect(result.blob).toBeNull();
    expect(result.downloadedCount).toBe(0);
    expect(result.sparseCount).toBe(1);
    expect(result.report.breakdownByReason.disabled_by_config).toBe(1);
  });
});
