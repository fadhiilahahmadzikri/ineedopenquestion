import 'server-only';
import { desc, inArray, sql } from 'drizzle-orm';
import type { SessionStatus } from '@/shared/config';
import { getDb, interviewSessions } from '@/shared/lib/db';

export interface InterviewRespondentPreview {
  id: string;
  respondentName: string | null;
  status: SessionStatus;
  hasPhoto: boolean;
  startedAt: string;
}

/**
 * Loads up to `limitPerInterview` (default 4) latest respondent session previews per interview
 * across a list of interviews using a single partitioned PostgreSQL window query.
 */
export async function listRespondentPreviewsByInterviewIds(
  interviewIds: string[],
  limitPerInterview = 4,
): Promise<Map<string, InterviewRespondentPreview[]>> {
  const map = new Map<string, InterviewRespondentPreview[]>();
  const uniqueIds = [...new Set(interviewIds)];
  if (uniqueIds.length === 0) return map;

  const safeLimit = Math.max(1, Math.min(4, Math.floor(limitPerInterview)));
  const db = getDb();

  const ranked = db
    .select({
      id: interviewSessions.id,
      interviewId: interviewSessions.interviewId,
      status: interviewSessions.status,
      startedAt: interviewSessions.startedAt,
      respondentName: sql<
        string | null
      >`nullif(trim(coalesce(${interviewSessions.metadata}->>'respondentName', '')), '')`.as(
        'respondent_name',
      ),
      hasPhoto: sql<boolean>`(${interviewSessions.selfiePath} is not null)`.as('has_photo'),
      rn: sql<number>`row_number() over (partition by ${interviewSessions.interviewId} order by ${interviewSessions.startedAt} desc)`.as(
        'rn',
      ),
    })
    .from(interviewSessions)
    .where(inArray(interviewSessions.interviewId, uniqueIds))
    .as('ranked_sessions');

  const rows = await db
    .select({
      id: ranked.id,
      interviewId: ranked.interviewId,
      status: ranked.status,
      startedAt: ranked.startedAt,
      respondentName: ranked.respondentName,
      hasPhoto: ranked.hasPhoto,
    })
    .from(ranked)
    .where(sql`${ranked.rn} <= ${safeLimit}`)
    .orderBy(desc(ranked.startedAt));

  for (const row of rows) {
    const list = map.get(row.interviewId) ?? [];
    if (list.length >= safeLimit) continue;
    list.push({
      id: row.id,
      respondentName: row.respondentName ?? null,
      status: row.status,
      hasPhoto: Boolean(row.hasPhoto),
      startedAt:
        row.startedAt instanceof Date ? row.startedAt.toISOString() : String(row.startedAt),
    });
    map.set(row.interviewId, list);
  }

  return map;
}
