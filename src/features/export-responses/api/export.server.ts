import 'server-only';
import { listAllAnswersForSession } from '@/entities/answer/server';
import { listSessionsForAdmin } from '@/entities/session/server';
import { escapeCsvCell } from '@/shared/lib/utils';

export interface ExportRow {
  sessionId: string;
  respondentName: string | null;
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
  audioArchivedAt: string | null;
  supersededAt: string | null;
  supersededReason: string | null;
}

export async function buildExportData(options: {
  interviewId?: string;
  includeHistory: boolean;
}): Promise<ExportRow[]> {
  const { items: sessions } = await listSessionsForAdmin({
    interviewId: options.interviewId,
    pageSize: 'all',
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
        respondentName: s.respondentName,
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
        audioArchivedAt: a.audioArchivedAt,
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
    'respondentName',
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
    'audioArchivedAt',
    'supersededAt',
    'supersededReason',
  ];

  const lines = [header.join(',')];
  for (const r of rows) {
    lines.push(
      [
        r.sessionId,
        r.respondentName,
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
        r.audioArchivedAt,
        r.supersededAt,
        r.supersededReason,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }
  return lines.join('\r\n');
}
