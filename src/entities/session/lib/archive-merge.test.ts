import { unzipSync, zipSync } from 'fflate';
import { describe, expect, it, vi } from 'vitest';
import { buildAudioArchiveFilePath } from './export-enrich';
import { buildExportWorkbookSheets, buildStructuredExportJson } from './export-workbook';
import { mergeArchiveZips } from './archive-merge';
import type { ExportSessionRecord } from './export-types';

vi.mock('server-only', () => ({}));

function createSamplePartZip(input: {
  batchId: string;
  partIndex: number;
  totalParts: number;
  session: ExportSessionRecord;
  audioBytes: Uint8Array;
}): Uint8Array {
  const batchShort = input.batchId.slice(0, 8);
  const partDir = `parts/${batchShort}-part-${String(input.partIndex).padStart(2, '0')}-of-${String(input.totalParts).padStart(2, '0')}`;
  const audioFile = input.session.answers[0]?.audioFile;
  if (!audioFile) throw new Error('Expected audioFile');

  const manifest = {
    batchId: input.batchId,
    partIndex: input.partIndex,
    totalParts: input.totalParts,
    items: [
      {
        answerId: input.session.answers[0]?.answerId,
        audioMime: 'audio/webm',
        audioSizeBytes: input.audioBytes.byteLength,
        supersededAt: null,
        archiveFilePath: audioFile,
      },
    ],
  };

  const json = buildStructuredExportJson([input.session], {
    batchId: input.batchId,
    partIndex: input.partIndex,
    totalParts: input.totalParts,
  });

  // Verify workbook sheet serialization stays cleanly compatible
  expect(buildExportWorkbookSheets([input.session])).toHaveLength(2);

  return zipSync({
    [`${partDir}/jawaban-wawancara.json`]: [new TextEncoder().encode(json), { level: 6 }],
    [`${partDir}/manifest.json`]: [
      new TextEncoder().encode(JSON.stringify(manifest)),
      { level: 6 },
    ],
    [audioFile]: [input.audioBytes, { level: 0 }],
  });
}

describe('mergeArchiveZips and full-UUID archive path', () => {
  it('generates collision-free full UUID paths', () => {
    const path = buildAudioArchiveFilePath({
      interviewSlug: 'patient-journey',
      sessionId: '11111111-2222-4333-8444-555555555555',
      questionNumber: 3,
      questionId: 'Q3',
      answerId: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
      audioMime: 'audio/webm',
    });

    expect(path).toBe(
      'audio/patient-journey/11111111-2222-4333-8444-555555555555/03-Q3__aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee.webm',
    );
  });

  it('merges split chunk parts into deduplicated master ZIP and detects missing parts', async () => {
    const audio1 = new Uint8Array([1, 2, 3, 4]);
    const audio2 = new Uint8Array([5, 6, 7, 8, 9]);
    const sessionId = '11111111-2222-4333-8444-555555555555';

    const path1 = buildAudioArchiveFilePath({
      interviewSlug: 'pasien',
      sessionId,
      questionNumber: 1,
      questionId: 'P1',
      answerId: 'aaaaaaaa-0000-4000-8000-000000000001',
      audioMime: 'audio/webm',
    });
    const path2 = buildAudioArchiveFilePath({
      interviewSlug: 'pasien',
      sessionId,
      questionNumber: 2,
      questionId: 'P2',
      answerId: 'aaaaaaaa-0000-4000-8000-000000000002',
      audioMime: 'audio/webm',
    });

    const baseSession: Omit<ExportSessionRecord, 'answers'> = {
      sessionId,
      interviewId: 'int-1',
      interviewTitle: 'Survei Pasien',
      interviewSlug: 'pasien',
      respondentName: 'Siti',
      status: 'completed',
      startedAt: '2026-12-07T08:00:00.000Z',
      completedAt: '2026-12-07T08:05:00.000Z',
    };

    const part1Bytes = createSamplePartZip({
      batchId: 'batch-1111-2222',
      partIndex: 1,
      totalParts: 3,
      audioBytes: audio1,
      session: {
        ...baseSession,
        answers: [
          {
            answerId: 'aaaaaaaa-0000-4000-8000-000000000001',
            questionNumber: 1,
            questionId: 'P1',
            questionPrompt: 'Pertanyaan 1',
            inputMethod: 'voice',
            polarity: null,
            polarityLabel: null,
            transcript: 'Jawaban 1',
            transcriptSource: 'web_speech',
            audioDurationMs: 2000,
            audioMime: 'audio/webm',
            audioSizeBytes: 4,
            audioArchivedAt: null,
            audioStreamUrl: null,
            audioDownloadUrl: null,
            audioFile: path1,
            supersededAt: null,
            supersededReason: null,
            createdAt: '2026-12-07T08:01:00.000Z',
          },
        ],
      },
    });

    const part3Bytes = createSamplePartZip({
      batchId: 'batch-1111-2222',
      partIndex: 3,
      totalParts: 3,
      audioBytes: audio2,
      session: {
        ...baseSession,
        answers: [
          {
            answerId: 'aaaaaaaa-0000-4000-8000-000000000002',
            questionNumber: 2,
            questionId: 'P2',
            questionPrompt: 'Pertanyaan 2',
            inputMethod: 'voice',
            polarity: null,
            polarityLabel: null,
            transcript: 'Jawaban 2',
            transcriptSource: 'web_speech',
            audioDurationMs: 3000,
            audioMime: 'audio/webm',
            audioSizeBytes: 5,
            audioArchivedAt: null,
            audioStreamUrl: null,
            audioDownloadUrl: null,
            audioFile: path2,
            supersededAt: null,
            supersededReason: null,
            createdAt: '2026-12-07T08:02:00.000Z',
          },
        ],
      },
    });

    const merged = await mergeArchiveZips([
      { filename: 'part-01.zip', bytes: part1Bytes },
      { filename: 'part-03.zip', bytes: part3Bytes },
      { filename: 'part-01-dup.zip', bytes: part1Bytes },
    ]);

    expect(merged.report.totalSessions).toBe(1);
    expect(merged.report.totalAnswers).toBe(2);
    expect(merged.report.totalAudioFiles).toBe(2);
    expect(merged.report.batches[0]?.missingParts).toEqual([2]);
    expect(merged.report.warnings[0]).toContain('part 2 dari 3 belum disertakan');

    const unpackedMaster = unzipSync(merged.masterZipBytes);
    expect(Object.keys(unpackedMaster)).toEqual(
      expect.arrayContaining(['jawaban-wawancara.xlsx', 'jawaban-wawancara.json', 'merge-report.json', path1, path2]),
    );
    expect(new Uint8Array(unpackedMaster[path1]!)).toEqual(audio1);
    expect(new Uint8Array(unpackedMaster[path2]!)).toEqual(audio2);
  });
});
