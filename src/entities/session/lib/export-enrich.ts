import { resolveSelfieConfig, type InterviewDefinition } from '@/entities/interview/@x/session';
import { API_ROUTES, type CanonicalInputMethod } from '@/shared/config';
import { formatPolarityLabel } from '@/shared/i18n';
import { extensionForImageMime } from '@/shared/api';
import { extensionForMime } from '@/shared/lib/voice';
import type { ExportAnswerRecord, ExportSessionRecord } from './export-types';

export interface MinimalQuestionDef {
  id: string;
  type: string;
  prompt: string;
  positive?: { label: string };
  negative?: { label: string };
}

export interface MinimalInterviewDef {
  settings?: InterviewDefinition['settings'];
  questions?: ReadonlyArray<MinimalQuestionDef>;
}

export interface MinimalAnswerAttempt {
  id: string;
  questionId: string;
  inputMethod: CanonicalInputMethod;
  polarity: 'positive' | 'negative' | null;
  transcript: string | null;
  transcriptSource: 'web_speech' | 'server_stt' | 'none';
  transcriptStatus?: 'none' | 'pending' | 'done' | 'failed';
  transcriptConfidence?: number | null;
  audioPath: string | null;
  audioMime: string | null;
  audioDurationMs: number | null;
  audioSizeBytes: number | null;
  audioArchivedAt: string | null;
  degradedReason?: string | null;
  supersededAt: string | null;
  supersededReason: 'replaced' | 'branch_changed' | null;
  createdAt: string;
}

function sanitizeSegment(input: string): string {
  return input.replace(/[^a-zA-Z0-9_-]/g, '_');
}

export function buildAudioArchiveFilePath(input: {
  interviewSlug: string;
  sessionId: string;
  questionNumber: number;
  questionId: string;
  answerId: string;
  audioMime: string | null;
}): string {
  const slug = sanitizeSegment(input.interviewSlug || 'wawancara');
  const sessionSegment = sanitizeSegment(input.sessionId);
  const paddedNo = String(Math.max(1, input.questionNumber)).padStart(2, '0');
  const safeQId = sanitizeSegment(input.questionId);
  const answerSegment = sanitizeSegment(input.answerId);
  const ext = extensionForMime(input.audioMime ?? 'audio/webm');
  return `audio/${slug}/${sessionSegment}/${paddedNo}-${safeQId}__${answerSegment}.${ext}`;
}

export function buildSelfieArchiveFilePath(input: {
  interviewSlug: string;
  sessionId: string;
  selfieMime: string | null;
}): string {
  const slug = sanitizeSegment(input.interviewSlug || 'wawancara');
  const sessionSegment = sanitizeSegment(input.sessionId);
  const ext = extensionForImageMime(input.selfieMime ?? 'image/webp');
  return `selfies/${slug}/${sessionSegment}.${ext}`;
}

export function resolveExportAnswersWithDefinition(
  sessionId: string,
  interviewSlug: string,
  definition: MinimalInterviewDef | Record<string, unknown>,
  attempts: ReadonlyArray<MinimalAnswerAttempt>,
): ExportAnswerRecord[] {
  const questionMetaById = new Map<
    string,
    { number: number; prompt: string; positiveLabel?: string; negativeLabel?: string }
  >();

  const rawQuestions = Array.isArray((definition as MinimalInterviewDef).questions)
    ? ((definition as MinimalInterviewDef).questions ?? [])
    : [];

  let ordinal = 0;
  for (const q of rawQuestions) {
    if (q.type === 'end') continue;
    ordinal += 1;
    questionMetaById.set(q.id, {
      number: ordinal,
      prompt: q.prompt,
      ...(q.positive?.label ? { positiveLabel: q.positive.label } : {}),
      ...(q.negative?.label ? { negativeLabel: q.negative.label } : {}),
    });
  }

  return attempts.map((attempt, idx) => {
    const meta = questionMetaById.get(attempt.questionId);
    const questionNumber = meta?.number ?? idx + 1;
    const questionPrompt = meta?.prompt ?? `Pertanyaan ${questionNumber}`;

    let polarityLabel: string | null = null;
    if (attempt.polarity) {
      if (attempt.polarity === 'positive' && meta?.positiveLabel) {
        polarityLabel = meta.positiveLabel;
      } else if (attempt.polarity === 'negative' && meta?.negativeLabel) {
        polarityLabel = meta.negativeLabel;
      } else {
        polarityLabel = formatPolarityLabel(attempt.polarity);
      }
    }

    const hasAudio = Boolean(attempt.audioPath);
    const audioFile = hasAudio
      ? buildAudioArchiveFilePath({
          interviewSlug,
          sessionId,
          questionNumber,
          questionId: attempt.questionId,
          answerId: attempt.id,
          audioMime: attempt.audioMime,
        })
      : null;

    return {
      answerId: attempt.id,
      questionNumber,
      questionId: attempt.questionId,
      questionPrompt,
      inputMethod: attempt.inputMethod,
      degradedReason: attempt.degradedReason ?? null,
      polarity: attempt.polarity,
      polarityLabel,
      transcript: attempt.transcript,
      transcriptSource: attempt.transcriptSource,
      transcriptStatus: attempt.transcriptStatus ?? (attempt.transcript?.trim() ? 'done' : 'none'),
      audioDurationMs: attempt.audioDurationMs,
      audioMime: attempt.audioMime,
      audioSizeBytes: attempt.audioSizeBytes,
      audioArchivedAt: attempt.audioArchivedAt,
      audioStreamUrl: hasAudio ? API_ROUTES.ADMIN_ANSWER_AUDIO(sessionId, attempt.id) : null,
      audioDownloadUrl: hasAudio
        ? API_ROUTES.ADMIN_ANSWER_AUDIO(sessionId, attempt.id, true)
        : null,
      audioFile,
      supersededAt: attempt.supersededAt,
      supersededReason: attempt.supersededReason,
      createdAt: attempt.createdAt,
    };
  });
}

export interface HydratableSessionInput {
  sessionId: string;
  interviewId: string;
  interviewTitle: string;
  interviewSlug: string;
  respondentName: string | null;
  respondentAge?: number | null;
  status: string;
  startedAt: Date | string;
  completedAt: Date | string | null;
  selfiePath?: string | null;
  selfieMime?: string | null;
  selfieCapturedAt?: Date | string | null;
  definition: MinimalInterviewDef | Record<string, unknown>;
}

export function hydrateExportSessions(
  sessions: ReadonlyArray<HydratableSessionInput>,
  answersBySession: ReadonlyMap<string, ReadonlyArray<MinimalAnswerAttempt>>,
): ExportSessionRecord[] {
  return sessions.map((session) => {
    const attempts = answersBySession.get(session.sessionId) ?? [];
    const answers = resolveExportAnswersWithDefinition(
      session.sessionId,
      session.interviewSlug,
      session.definition,
      attempts,
    );
    const hasSelfie = Boolean(session.selfiePath);
    const maybeSettings = (session.definition as Partial<InterviewDefinition>)?.settings;
    const selfieMode = maybeSettings
      ? resolveSelfieConfig(session.definition as InterviewDefinition).mode
      : undefined;

    return {
      sessionId: session.sessionId,
      interviewId: session.interviewId,
      interviewTitle: session.interviewTitle,
      interviewSlug: session.interviewSlug,
      respondentName: session.respondentName,
      respondentAge: session.respondentAge ?? null,
      status: session.status,
      startedAt:
        session.startedAt instanceof Date ? session.startedAt.toISOString() : session.startedAt,
      completedAt:
        session.completedAt instanceof Date
          ? session.completedAt.toISOString()
          : session.completedAt,
      selfieUrl: hasSelfie ? API_ROUTES.ADMIN_SESSION_SELFIE(session.sessionId) : null,
      selfieDownloadUrl: hasSelfie ? API_ROUTES.ADMIN_SESSION_SELFIE(session.sessionId, true) : null,
      selfieFile: hasSelfie
        ? buildSelfieArchiveFilePath({
            interviewSlug: session.interviewSlug,
            sessionId: session.sessionId,
            selfieMime: session.selfieMime ?? null,
          })
        : null,
      selfieCapturedAt:
        session.selfieCapturedAt instanceof Date
          ? session.selfieCapturedAt.toISOString()
          : (session.selfieCapturedAt ?? null),
      ...(selfieMode ? { selfieMode } : {}),
      answers,
    };
  });
}
