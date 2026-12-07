import 'server-only';
import { listAllAnswersForSession } from '@/entities/answer/server';
import { listSessionsForAdmin } from '@/entities/session/server';

function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export interface ExportRow {
  sessionId: string;
  interviewSlug: string;
  version: number;
  sessionStatus: string;
  locale: string;
  startedAt: string;
  completedAt: string | null;
  questionId: string;
  inputMethod: string;
  polarity: string | null;
  transcript: string | null;
  transcriptSource: string;
  audioDurationMs: number | null;
  supersededAt: string | null;
  supersededReason: string | null;
}

export async function buildExportData(options: {
  interviewId?: string;
  includeHistory: boolean;
}): Promise<ExportRow[]> {
  const sessions = await listSessionsForAdmin({
    interviewId: options.interviewId,
    limit: 500,
  });

  const rows: ExportRow[] = [];
  for (const s of sessions) {
    const allAnswers = await listAllAnswersForSession(s.id);
    const filtered = options.includeHistory
      ? allAnswers
      : allAnswers.filter((a) => a.supersededAt === null);

    for (const a of filtered) {
      rows.push({
        sessionId: s.id,
        interviewSlug: s.interviewSlug,
        version: s.version,
        sessionStatus: s.status,
        locale: s.locale,
        startedAt: s.startedAt.toISOString(),
        completedAt: s.completedAt ? s.completedAt.toISOString() : null,
        questionId: a.questionId,
        inputMethod: a.inputMethod,
        polarity: a.polarity,
        transcript: a.transcript,
        transcriptSource: a.transcriptSource,
        audioDurationMs: a.audioDurationMs,
        supersededAt: a.supersededAt,
        supersededReason: a.supersededReason,
      });
    }
  }

  return rows;
}

export function formatExportCsv(rows: ExportRow[]): string {
  const header = [
    'sessionId',
    'interviewSlug',
    'version',
    'sessionStatus',
    'locale',
    'startedAt',
    'completedAt',
    'questionId',
    'inputMethod',
    'polarity',
    'transcript',
    'transcriptSource',
    'audioDurationMs',
    'supersededAt',
    'supersededReason',
  ];

  const lines = [header.join(',')];
  for (const r of rows) {
    lines.push(
      [
        r.sessionId,
        r.interviewSlug,
        r.version,
        r.sessionStatus,
        r.locale,
        r.startedAt,
        r.completedAt,
        r.questionId,
        r.inputMethod,
        r.polarity,
        r.transcript,
        r.transcriptSource,
        r.audioDurationMs,
        r.supersededAt,
        r.supersededReason,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }
  return lines.join('\r\n');
}
