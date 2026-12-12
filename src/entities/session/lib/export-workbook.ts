import type { Cell, Row, Sheet } from 'write-excel-file/universal';
import {
  formatDurationHuman,
  formatInputMethodLabel,
  formatSessionStatusLabel,
} from '@/shared/i18n';
import type { ExportSessionRecord } from './export-types';

const HEADER_BG = '#1E293B';
const HEADER_TEXT = '#FFFFFF';
const HEADER_BORDER = '#334155';
const ZEBRA_BG = '#F8FAFC';
const CELL_BORDER = '#E2E8F0';

function formatLocalTimestamp(iso: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID');
}

function headerRow(titles: ReadonlyArray<string>): Row {
  return titles.map((title) => ({
    value: title,
    type: String,
    fontWeight: 'bold',
    backgroundColor: HEADER_BG,
    textColor: HEADER_TEXT,
    borderColor: HEADER_BORDER,
    bottomBorderStyle: 'thin',
    alignVertical: 'center',
    height: 24,
  }));
}

function dataCell(
  value: string | number,
  options: { rowIndex: number; align?: 'left' | 'center' | 'right'; type?: StringConstructor | NumberConstructor } = {
    rowIndex: 0,
  },
): Cell {
  const isEven = options.rowIndex % 2 === 1;
  const style = {
    wrap: true,
    align: options.align ?? ('left' as const),
    alignVertical: 'top' as const,
    borderColor: CELL_BORDER,
    ...(isEven ? { backgroundColor: ZEBRA_BG } : {}),
  };

  if (options.type === Number && typeof value === 'number') {
    return { ...style, value, type: Number };
  }
  return { ...style, value: String(value), type: String };
}

export function buildExportWorkbookSheets(
  sessions: ReadonlyArray<ExportSessionRecord>,
): Sheet<never>[] {
  const answersRows: Row[] = [
    headerRow([
      'No.',
      'Wawancara',
      'Narasumber',
      'Umur (Tahun)',
      'Status Sesi',
      'Pertanyaan',
      'Jawaban (Transkrip)',
      'Pilihan',
      'Metode',
      'Durasi Audio',
      'File Audio',
      'Waktu Dijawab',
      'ID Sesi',
    ]),
  ];

  const summaryRows: Row[] = [
    headerRow([
      'Wawancara',
      'Narasumber',
      'Umur (Tahun)',
      'Status Sesi',
      'Jumlah Jawaban',
      'Waktu Mulai',
      'Waktu Selesai',
      'File Selfie',
      'ID Sesi',
    ]),
  ];

  let answerRowIndex = 0;
  sessions.forEach((session, sIdx) => {
    const statusLabel = formatSessionStatusLabel(session.status);
    const respondentLabel = session.respondentName?.trim() || 'Anonim';
    const ageCell = (rowIndex: number) =>
      session.respondentAge !== null && session.respondentAge !== undefined
        ? dataCell(session.respondentAge, { rowIndex, align: 'right', type: Number })
        : dataCell('-', { rowIndex, align: 'center' });

    summaryRows.push([
      dataCell(session.interviewTitle, { rowIndex: sIdx }),
      dataCell(respondentLabel, { rowIndex: sIdx }),
      ageCell(sIdx),
      dataCell(statusLabel, { rowIndex: sIdx }),
      dataCell(session.answers.length, { rowIndex: sIdx, align: 'right', type: Number }),
      dataCell(formatLocalTimestamp(session.startedAt), { rowIndex: sIdx }),
      dataCell(formatLocalTimestamp(session.completedAt), { rowIndex: sIdx }),
      dataCell(session.selfieFile ?? '-', { rowIndex: sIdx }),
      dataCell(session.sessionId, { rowIndex: sIdx }),
    ]);

    for (const ans of session.answers) {
      const idx = answerRowIndex;
      answerRowIndex += 1;

      const audioNote = ans.audioFile
        ? ans.audioFile
        : ans.audioArchivedAt
          ? 'Diarsipkan'
          : '-';

      answersRows.push([
        dataCell(ans.questionNumber, { rowIndex: idx, align: 'center', type: Number }),
        dataCell(session.interviewTitle, { rowIndex: idx }),
        dataCell(respondentLabel, { rowIndex: idx }),
        ageCell(idx),
        dataCell(statusLabel, { rowIndex: idx }),
        dataCell(ans.questionPrompt, { rowIndex: idx }),
        dataCell(ans.transcript?.trim() || '-', { rowIndex: idx }),
        dataCell(ans.polarityLabel ?? '-', { rowIndex: idx }),
        dataCell(formatInputMethodLabel(ans.inputMethod, ans.degradedReason), { rowIndex: idx }),
        dataCell(formatDurationHuman(ans.audioDurationMs), { rowIndex: idx }),
        dataCell(audioNote, { rowIndex: idx }),
        dataCell(formatLocalTimestamp(ans.createdAt), { rowIndex: idx }),
        dataCell(session.sessionId, { rowIndex: idx }),
      ]);
    }
  });

  const detailSheet: Sheet<never> = {
    sheet: 'Detail Jawaban',
    stickyRowsCount: 1,
    columns: [
      { width: 7 },
      { width: 26 },
      { width: 22 },
      { width: 13 },
      { width: 16 },
      { width: 40 },
      { width: 46 },
      { width: 16 },
      { width: 15 },
      { width: 14 },
      { width: 34 },
      { width: 22 },
      { width: 38 },
    ],
    data: answersRows,
  };

  const summarySheet: Sheet<never> = {
    sheet: 'Ringkasan Sesi',
    stickyRowsCount: 1,
    columns: [
      { width: 28 },
      { width: 24 },
      { width: 13 },
      { width: 18 },
      { width: 16 },
      { width: 22 },
      { width: 22 },
      { width: 28 },
      { width: 38 },
    ],
    data: summaryRows,
  };

  return [detailSheet, summarySheet];
}

export function buildStructuredExportJson(
  sessions: ReadonlyArray<ExportSessionRecord>,
  metadata?: Record<string, unknown>,
): string {
  const totalAnswers = sessions.reduce((sum, s) => sum + s.answers.length, 0);
  const payload = {
    exportedAt: new Date().toISOString(),
    ...(metadata ?? {}),
    totalSessions: sessions.length,
    totalAnswers,
    sessions: sessions.map((session) => ({
      sessionId: session.sessionId,
      interviewId: session.interviewId,
      interviewTitle: session.interviewTitle,
      interviewSlug: session.interviewSlug,
      respondentName: session.respondentName,
      respondentAge: session.respondentAge ?? null,
      status: session.status,
      statusLabel: formatSessionStatusLabel(session.status),
      startedAt: session.startedAt,
      completedAt: session.completedAt,
      selfieFile: session.selfieFile ?? null,
      selfieCapturedAt: session.selfieCapturedAt ?? null,
      answers: session.answers.map((ans) => ({
        answerId: ans.answerId,
        questionNumber: ans.questionNumber,
        questionId: ans.questionId,
        questionPrompt: ans.questionPrompt,
        inputMethod: ans.inputMethod,
        polarity: ans.polarity,
        polarityLabel: ans.polarityLabel,
        transcript: ans.transcript,
        transcriptSource: ans.transcriptSource,
        transcriptStatus: ans.transcriptStatus ?? 'none',
        audioDurationMs: ans.audioDurationMs,
        audioFile: ans.audioFile,
        audioArchivedAt: ans.audioArchivedAt,
        createdAt: ans.createdAt,
      })),
    })),
  };

  return JSON.stringify(payload, null, 2);
}
