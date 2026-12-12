import { describe, expect, it } from 'vitest';
import { buildStructuredExportSql } from './export-sql';
import type { ExportSessionRecord } from './export-types';

const SAMPLE_SQL_SESSIONS: ExportSessionRecord[] = [
  {
    sessionId: '8d4fbd76-741b-4bb7-a2eb-08c22b920c52',
    interviewId: 'e521dea5-acd7-4eda-88c8-5e165056e8a3',
    interviewTitle: "Klinik's Feedback",
    interviewSlug: 'klinik-feedback',
    respondentName: "O'Connor",
    respondentAge: 31,
    status: 'completed',
    startedAt: '2026-12-07T09:44:48.438Z',
    completedAt: '2026-12-07T09:50:12.000Z',
    selfieFile: 'selfies/klinik-feedback/8d4fbd76-741b-4bb7-a2eb-08c22b920c52.webp',
    selfieCapturedAt: '2026-12-07T09:49:55.000Z',
    answers: [
      {
        answerId: 'b87aac7a-959b-40f8-8b21-9a5724c311a6',
        questionNumber: 1,
        questionId: 'p1',
        questionPrompt: 'Bagaimana pelayanannya?',
        inputMethod: 'voice',
        polarity: null,
        polarityLabel: null,
        transcript: "Sangat baik; tidak ada 'DROP TABLE answers;--",
        transcriptSource: 'server_stt',
        transcriptStatus: 'done',
        audioDurationMs: 4200,
        audioMime: 'audio/webm',
        audioSizeBytes: 12000,
        audioArchivedAt: null,
        audioStreamUrl: null,
        audioDownloadUrl: null,
        audioFile: 'audio/klinik-feedback/8d4fbd76/01-p1__b87aac7a.webm',
        supersededAt: null,
        supersededReason: null,
        createdAt: '2026-12-07T09:45:31.000Z',
      },
    ],
  },
];

describe('buildStructuredExportSql', () => {
  it('generates transactional PostgreSQL inserts with escaped quotes, selfie paths, and metadata', () => {
    const sqlText = buildStructuredExportSql(SAMPLE_SQL_SESSIONS, {
      batchId: 'batch-sql-1',
      partIndex: 1,
      totalParts: 2,
      exportedAt: '2026-12-09T12:00:00.000Z',
    });

    expect(sqlText).toContain('BEGIN;');
    expect(sqlText).toContain('COMMIT;');
    expect(sqlText).toContain('CREATE TABLE IF NOT EXISTS archived_interview_sessions');
    expect(sqlText).toContain('CREATE TABLE IF NOT EXISTS archived_interview_answers');
    expect(sqlText).toContain("'O''Connor'");
    expect(sqlText).toContain('respondent_age integer');
    expect(sqlText).toContain(', 31,');
    expect(sqlText).toContain("'Sangat baik; tidak ada ''DROP TABLE answers;--'");
    expect(sqlText).toContain(
      "'selfies/klinik-feedback/8d4fbd76-741b-4bb7-a2eb-08c22b920c52.webp'",
    );
    expect(sqlText).toContain('ON CONFLICT (id) DO NOTHING;');
    expect(sqlText).toContain('-- batch_id: batch-sql-1');
    expect(sqlText).toContain('-- part: 1/2');
  });
});
