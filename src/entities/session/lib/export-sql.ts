import { formatInputMethodLabel, formatSessionStatusLabel } from '@/shared/i18n';
import type { ExportSessionRecord } from './export-types';

function sqlLiteral(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : 'NULL';
  }
  return `'${value.replaceAll("'", "''")}'`;
}

function sqlTimestamp(iso: string | null | undefined): string {
  if (!iso) return 'NULL';
  return `${sqlLiteral(iso)}::timestamptz`;
}

function formatSqlComment(raw: string): string {
  return raw.replace(/[\r\n]+/g, ' ').trim();
}

/**
 * Generates an idempotent, standalone PostgreSQL script containing portable session
 * and answer archive tables plus all session/answer/selfie rows included in an export.
 */
export function buildStructuredExportSql(
  sessions: ReadonlyArray<ExportSessionRecord>,
  metadata?: {
    batchId?: string;
    partIndex?: number;
    totalParts?: number;
    exportedAt?: string;
  },
): string {
  const exportedAt = metadata?.exportedAt ?? new Date().toISOString();
  const totalAnswers = sessions.reduce((sum, s) => sum + s.answers.length, 0);
  const totalSelfies = sessions.filter((s) => Boolean(s.selfieFile)).length;

  const lines: string[] = [
    '-- open-question relational SQL archive snapshot',
    `-- exported_at: ${formatSqlComment(exportedAt)}`,
    ...(metadata?.batchId ? [`-- batch_id: ${formatSqlComment(metadata.batchId)}`] : []),
    ...(metadata?.partIndex !== undefined && metadata?.totalParts !== undefined
      ? [`-- part: ${metadata.partIndex}/${metadata.totalParts}`]
      : []),
    `-- sessions: ${sessions.length}, answers: ${totalAnswers}, selfies: ${totalSelfies}`,
    '',
    'BEGIN;',
    '',
    'CREATE TABLE IF NOT EXISTS archived_interview_sessions (',
    '  id uuid PRIMARY KEY,',
    '  interview_id uuid NOT NULL,',
    '  interview_slug text NOT NULL,',
    '  interview_title text NOT NULL,',
    '  respondent_name text,',
    '  respondent_age integer,',
    '  status text NOT NULL,',
    '  status_label text NOT NULL,',
    '  started_at timestamptz NOT NULL,',
    '  completed_at timestamptz,',
    '  selfie_file text,',
    '  selfie_captured_at timestamptz',
    ');',
    '',
    'CREATE TABLE IF NOT EXISTS archived_interview_answers (',
    '  id uuid PRIMARY KEY,',
    '  session_id uuid NOT NULL REFERENCES archived_interview_sessions(id) ON DELETE CASCADE,',
    '  question_number integer NOT NULL,',
    '  question_id text NOT NULL,',
    '  question_prompt text NOT NULL,',
    '  input_method text NOT NULL,',
    '  input_method_label text NOT NULL,',
    '  polarity text,',
    '  polarity_label text,',
    '  transcript text,',
    '  transcript_source text NOT NULL,',
    '  transcript_status text NOT NULL,',
    '  audio_duration_ms integer,',
    '  audio_file text,',
    '  audio_archived_at timestamptz,',
    '  superseded_at timestamptz,',
    '  superseded_reason text,',
    '  created_at timestamptz NOT NULL',
    ');',
    '',
  ];

  for (const s of sessions) {
    lines.push(
      'INSERT INTO archived_interview_sessions (',
      '  id, interview_id, interview_slug, interview_title, respondent_name, respondent_age,',
      '  status, status_label, started_at, completed_at, selfie_file, selfie_captured_at',
      ') VALUES (',
      `  ${sqlLiteral(s.sessionId)}::uuid, ${sqlLiteral(s.interviewId)}::uuid, ${sqlLiteral(s.interviewSlug)}, ${sqlLiteral(s.interviewTitle)}, ${sqlLiteral(s.respondentName)}, ${sqlLiteral(s.respondentAge ?? null)},`,
      `  ${sqlLiteral(s.status)}, ${sqlLiteral(formatSessionStatusLabel(s.status))}, ${sqlTimestamp(s.startedAt)}, ${sqlTimestamp(s.completedAt)}, ${sqlLiteral(s.selfieFile ?? null)}, ${sqlTimestamp(s.selfieCapturedAt ?? null)}`,
      ') ON CONFLICT (id) DO NOTHING;',
    );

    for (const ans of s.answers) {
      lines.push(
        'INSERT INTO archived_interview_answers (',
        '  id, session_id, question_number, question_id, question_prompt,',
        '  input_method, input_method_label, polarity, polarity_label,',
        '  transcript, transcript_source, transcript_status, audio_duration_ms,',
        '  audio_file, audio_archived_at, superseded_at, superseded_reason, created_at',
        ') VALUES (',
        `  ${sqlLiteral(ans.answerId)}::uuid, ${sqlLiteral(s.sessionId)}::uuid, ${sqlLiteral(ans.questionNumber)}, ${sqlLiteral(ans.questionId)}, ${sqlLiteral(ans.questionPrompt)},`,
        `  ${sqlLiteral(ans.inputMethod)}, ${sqlLiteral(formatInputMethodLabel(ans.inputMethod, ans.degradedReason))}, ${sqlLiteral(ans.polarity)}, ${sqlLiteral(ans.polarityLabel)},`,
        `  ${sqlLiteral(ans.transcript)}, ${sqlLiteral(ans.transcriptSource)}, ${sqlLiteral(ans.transcriptStatus ?? 'none')}, ${sqlLiteral(ans.audioDurationMs)},`,
        `  ${sqlLiteral(ans.audioFile)}, ${sqlTimestamp(ans.audioArchivedAt)}, ${sqlTimestamp(ans.supersededAt)}, ${sqlLiteral(ans.supersededReason)}, ${sqlTimestamp(ans.createdAt)}`,
        ') ON CONFLICT (id) DO NOTHING;',
      );
    }

    lines.push('');
  }

  lines.push('COMMIT;', '');
  return lines.join('\n');
}
