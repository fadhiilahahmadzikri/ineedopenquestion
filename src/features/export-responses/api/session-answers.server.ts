import 'server-only';
import { listAllAnswersForSession } from '@/entities/answer/server';
import {
  summarizeSessionBranchProgress,
  type SessionBranchSummary,
} from '@/entities/interview';
import {
  findSessionWithInterviewById,
  resolveExportAnswersWithDefinition,
  type AdminSessionListResult,
  type SessionWithInterview,
} from '@/entities/session/server';
import type { AdminSessionListResponse, SessionAnswerItem } from '../model/types';

export function serializeAdminSessionList(result: AdminSessionListResult): AdminSessionListResponse {
  return {
    totalCount: result.totalCount,
    page: result.page,
    pageSize: result.pageSize,
    totalPages: result.totalPages,
    items: result.items.map((item) => ({
      ...item,
      startedAt: item.startedAt.toISOString(),
      lastSeenAt: item.lastSeenAt.toISOString(),
      completedAt: item.completedAt ? item.completedAt.toISOString() : null,
    })),
  };
}

export interface SessionAnswersPayload {
  session: SessionWithInterview;
  totalCount: number;
  branchSummary: SessionBranchSummary;
  items: SessionAnswerItem[];
}

export async function listSessionAnswersWithAudioUseCase(
  sessionId: string,
  rawQuery?: string,
  tenantId?: string,
): Promise<SessionAnswersPayload | null> {
  const session = await findSessionWithInterviewById(sessionId, tenantId);
  if (!session) return null;

  const attempts = await listAllAnswersForSession(sessionId);
  const resolved = resolveExportAnswersWithDefinition(
    sessionId,
    session.interviewSlug,
    session.definition,
    attempts,
  );

  const attemptById = new Map(attempts.map((a) => [a.id, a]));
  const allItems: SessionAnswerItem[] = resolved.map((item) => {
    const attempt = attemptById.get(item.answerId);
    return {
      id: item.answerId,
      questionId: item.questionId,
      inputMethod: item.inputMethod,
      degradedReason: attempt?.degradedReason ?? null,
      polarity: item.polarity,
      transcript: item.transcript,
      transcriptSource: item.transcriptSource,
      transcriptStatus: attempt?.transcriptStatus ?? 'none',
      transcriptError: attempt?.transcriptError ?? null,
      transcriptConfidence: attempt?.transcriptConfidence ?? null,
      audioPath: attempt?.audioPath ?? null,
      audioStorageProvider: attempt?.audioStorageProvider ?? null,
      audioMime: item.audioMime,
      audioDurationMs: item.audioDurationMs,
      audioSizeBytes: item.audioSizeBytes,
      audioArchivedAt: item.audioArchivedAt,
      createdAt: item.createdAt,
      supersededAt: item.supersededAt,
      supersededReason: item.supersededReason,
      questionNumber: item.questionNumber,
      questionPrompt: item.questionPrompt,
      polarityLabel: item.polarityLabel,
      audioStreamUrl: item.audioStreamUrl,
      audioDownloadUrl: item.audioDownloadUrl,
    };
  });

  const normalized = rawQuery?.trim().toLowerCase() ?? '';
  const items = normalized
    ? allItems.filter((item) => {
        const numberTag = `#${item.questionNumber}`;
        return (
          item.questionPrompt.toLowerCase().includes(normalized) ||
          item.questionId.toLowerCase().includes(normalized) ||
          numberTag.includes(normalized) ||
          String(item.questionNumber) === normalized ||
          (item.transcript?.toLowerCase().includes(normalized) ?? false) ||
          (item.polarityLabel?.toLowerCase().includes(normalized) ?? false)
        );
      })
    : allItems;

  const activeAnswersForFlow = attempts
    .filter((attempt) => !attempt.supersededAt)
    .map((attempt) => ({ questionId: attempt.questionId, polarity: attempt.polarity }));
  const branchSummary = summarizeSessionBranchProgress(
    session.definition,
    activeAnswersForFlow,
    session.status,
  );

  return {
    session,
    totalCount: allItems.length,
    branchSummary,
    items,
  };
}
