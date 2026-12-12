import { unzipSync } from 'fflate';
import { describe, expect, it, vi } from 'vitest';
import { buildExportExcelBytes } from './export-xlsx';
import type { ExportSessionRecord } from './export-types';
import { buildStructuredExportJson } from './export-workbook';

vi.mock('server-only', () => ({}));

const SAMPLE_SESSIONS: ExportSessionRecord[] = [
  {
    sessionId: '8d4fbd76-741b-4bb7-a2eb-08c22b920c52',
    interviewId: 'e521dea5-acd7-4eda-88c8-5e165056e8a3',
    interviewTitle: 'Wawancara Pengalaman Pasien',
    interviewSlug: 'apa-aja',
    respondentName: 'Fadilah Ahmad Zikri',
    respondentAge: 28,
    status: 'in_progress',
    startedAt: '2026-12-07T09:44:48.438Z',
    completedAt: null,
    answers: [
      {
        answerId: 'b87aac7a-959b-40f8-8b21-9a5724c311a6',
        questionNumber: 1,
        questionId: 'p1',
        questionPrompt: 'Boleh saya tahu nama Bapak atau Ibu?',
        inputMethod: 'voice',
        polarity: null,
        polarityLabel: null,
        transcript: 'Nama saya Fadilah Ahmad Zikri',
        transcriptSource: 'web_speech',
        audioDurationMs: 9500,
        audioMime: 'audio/webm;codecs=opus',
        audioSizeBytes: 40301,
        audioArchivedAt: null,
        audioStreamUrl:
          '/api/admin/sessions/8d4fbd76-741b-4bb7-a2eb-08c22b920c52/answers/b87aac7a-959b-40f8-8b21-9a5724c311a6/audio',
        audioDownloadUrl:
          '/api/admin/sessions/8d4fbd76-741b-4bb7-a2eb-08c22b920c52/answers/b87aac7a-959b-40f8-8b21-9a5724c311a6/audio?download=1',
        audioFile: 'audio/apa-aja/8d4fbd76/01-p1__b87aac7a.webm',
        supersededAt: null,
        supersededReason: null,
        createdAt: '2026-12-07T09:45:31.000Z',
      },
    ],
  },
];

describe('shared export serializers', () => {
  it('builds structured JSON with session, questionNumber, questionPrompt, and audioFile path', () => {
    const rawJson = buildStructuredExportJson(SAMPLE_SESSIONS);
    const parsed = JSON.parse(rawJson) as {
      totalSessions: number;
      totalAnswers: number;
      sessions: Array<{
        statusLabel: string;
        answers: Array<{ questionPrompt: string; audioFile: string; questionNumber: number }>;
      }>;
    };

    expect(parsed.totalSessions).toBe(1);
    expect(parsed.totalAnswers).toBe(1);
    expect(parsed.sessions[0]?.statusLabel).toBe('Belum selesai');
    expect(parsed.sessions[0]).toMatchObject({ respondentAge: 28 });
    expect(parsed.sessions[0]?.answers[0]).toMatchObject({
      questionNumber: 1,
      questionPrompt: 'Boleh saya tahu nama Bapak atau Ibu?',
      audioFile: 'audio/apa-aja/8d4fbd76/01-p1__b87aac7a.webm',
    });
  });

  it('writes a valid multi-sheet Excel (.xlsx) workbook with readable headers and answers', async () => {
    const xlsxBytes = await buildExportExcelBytes(SAMPLE_SESSIONS);
    const files = unzipSync(xlsxBytes);

    expect(Object.keys(files)).toContain('xl/workbook.xml');
    expect(Object.keys(files)).toContain('xl/worksheets/sheet1.xml');
    expect(Object.keys(files)).toContain('xl/worksheets/sheet2.xml');

    const decoder = new TextDecoder();
    const workbookXml = decoder.decode(files['xl/workbook.xml']);
    const sheet1Xml = decoder.decode(files['xl/worksheets/sheet1.xml']);
    const sharedStringsXml = files['xl/sharedStrings.xml']
      ? decoder.decode(files['xl/sharedStrings.xml'])
      : '';
    const combinedText = `${sheet1Xml}\n${sharedStringsXml}`;

    expect(workbookXml).toContain('Detail Jawaban');
    expect(workbookXml).toContain('Ringkasan Sesi');
    expect(combinedText).toContain('Boleh saya tahu nama Bapak atau Ibu?');
    expect(combinedText).toContain('Umur (Tahun)');
    expect(sheet1Xml).toContain('<v>28</v>');
    expect(combinedText).toContain('Nama saya Fadilah Ahmad Zikri');
    expect(combinedText).toContain('audio/apa-aja/8d4fbd76/01-p1__b87aac7a.webm');
    expect(combinedText).toContain('Belum selesai');
  });
});
