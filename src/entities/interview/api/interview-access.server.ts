import 'server-only';
import { and, eq, ne, sql } from 'drizzle-orm';
import type { InterviewVisibility } from '@/shared/config';
import { getDb, interviews, interviewShares } from '@/shared/lib/db';

export interface InterviewAccessTarget {
  id: string;
  tenantId: string;
  slug: string;
  title: string;
  status: 'draft' | 'published' | 'archived';
  visibility: InterviewVisibility;
}

/**
 * Resolves an interview ownership/scope target for admin mutations.
 * Returns `null` when missing or outside the caller's tenant so handlers respond with 404.
 */
export async function getInterviewAccessTargetById(
  tenantId: string | undefined,
  interviewId: string,
): Promise<InterviewAccessTarget | null> {
  const db = getDb();
  const conds = [eq(interviews.id, interviewId)];
  if (tenantId) {
    conds.push(eq(interviews.tenantId, tenantId));
  }

  const [row] = await db
    .select({
      id: interviews.id,
      tenantId: interviews.tenantId,
      slug: interviews.slug,
      title: interviews.title,
      status: interviews.status,
      visibility: interviews.visibility,
    })
    .from(interviews)
    .where(and(...conds))
    .limit(1);

  return row ?? null;
}

export async function listActiveShareCountMap(
  tenantId?: string,
  interviewId?: string,
): Promise<Map<string, number>> {
  const db = getDb();
  const conds = [ne(interviewShares.status, 'revoked')];
  if (tenantId) conds.push(eq(interviewShares.tenantId, tenantId));
  if (interviewId) conds.push(eq(interviewShares.interviewId, interviewId));

  const rows = await db
    .select({
      interviewId: interviewShares.interviewId,
      count: sql<number>`count(*)::int`,
    })
    .from(interviewShares)
    .where(and(...conds))
    .groupBy(interviewShares.interviewId);

  return new Map(rows.map((r) => [r.interviewId, r.count]));
}
