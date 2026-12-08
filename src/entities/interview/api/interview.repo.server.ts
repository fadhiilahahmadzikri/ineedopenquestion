import 'server-only';
import { and, desc, eq, ilike, ne, or, sql } from 'drizzle-orm';
import {
  archiveBatches,
  archiveDestinations,
  getDb,
  interviewArchiveDestinations,
  interviews,
  interviewSessions,
} from '@/shared/lib/db';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import { estimateInterviewMinutes } from '../model/progress';
import { interviewSchema, type InterviewDefinition } from '../model/schema';

export interface PublishedInterviewRecord {
  interviewId: string;
  slug: string;
  title: string;
  definition: InterviewDefinition;
}

export interface AdminInterviewSummary {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  status: 'draft' | 'published' | 'archived';
  questionCount: number;
  estimatedMinutes: number;
  sessionCount: number;
  completedCount: number;
  activeWebhookCount: number;
  updatedAt: string;
}

export async function getPublishedInterviewBySlug(
  slug: string,
): Promise<PublishedInterviewRecord | null> {
  const db = getDb();
  const [row] = await db
    .select({
      interviewId: interviews.id,
      slug: interviews.slug,
      title: interviews.title,
      definition: interviews.definition,
    })
    .from(interviews)
    .where(and(eq(interviews.slug, slug), eq(interviews.status, 'published')))
    .limit(1);

  if (!row) return null;

  return {
    interviewId: row.interviewId,
    slug: row.slug,
    title: row.title,
    definition: interviewSchema.parse(row.definition),
  };
}

export async function getInterviewByIdForAdmin(interviewId: string): Promise<{
  id: string;
  slug: string;
  title: string;
  status: 'draft' | 'published' | 'archived';
  definition: InterviewDefinition | null;
} | null> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(interviews)
    .where(eq(interviews.id, interviewId))
    .limit(1);

  if (!row) return null;

  const parsed = interviewSchema.safeParse(row.definition);
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    status: row.status,
    definition: parsed.success ? parsed.data : null,
  };
}

export interface ListInterviewsFilter {
  query?: string;
  status?: 'draft' | 'published' | 'archived';
}

export async function listInterviewsForAdmin(
  filters: ListInterviewsFilter = {},
): Promise<AdminInterviewSummary[]> {
  const db = getDb();
  const conditions = [];
  if (filters.status) {
    conditions.push(eq(interviews.status, filters.status));
  }
  const search = filters.query?.trim();
  if (search) {
    const pattern = `%${search}%`;
    conditions.push(or(ilike(interviews.title, pattern), ilike(interviews.slug, pattern)));
  }
  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [rows, webhookCounts] = await Promise.all([
    db
      .select({
        id: interviews.id,
        slug: interviews.slug,
        title: interviews.title,
        status: interviews.status,
        definition: interviews.definition,
        updatedAt: interviews.updatedAt,
        sessionCount: sql<number>`count(${interviewSessions.id})::int`,
        completedCount: sql<number>`count(${interviewSessions.id}) filter (where ${interviewSessions.status} = 'completed')::int`,
      })
      .from(interviews)
      .leftJoin(interviewSessions, eq(interviewSessions.interviewId, interviews.id))
      .where(whereClause)
      .groupBy(interviews.id)
      .orderBy(desc(interviews.updatedAt)),
    db
      .select({
        interviewId: interviewArchiveDestinations.interviewId,
        activeCount: sql<number>`count(*)::int`,
      })
      .from(interviewArchiveDestinations)
      .innerJoin(
        archiveDestinations,
        eq(interviewArchiveDestinations.destinationId, archiveDestinations.id),
      )
      .where(
        and(
          eq(interviewArchiveDestinations.isActive, true),
          eq(archiveDestinations.isEnabled, true),
        ),
      )
      .groupBy(interviewArchiveDestinations.interviewId),
  ]);

  const webhookCountMap = new Map(webhookCounts.map((w) => [w.interviewId, w.activeCount]));

  return rows.map((r) => {
    const parsedDef = r.definition ? interviewSchema.safeParse(r.definition) : null;
    const def = parsedDef?.success ? parsedDef.data : null;
    return {
      id: r.id,
      slug: r.slug,
      title: r.title,
      description: def?.description ?? null,
      status: r.status,
      questionCount: def ? def.questions.filter((q) => q.type !== 'end').length : 0,
      estimatedMinutes: def
        ? (def.estimatedMinutes ?? estimateInterviewMinutes(def))
        : 1,
      sessionCount: r.sessionCount,
      completedCount: r.completedCount,
      activeWebhookCount: webhookCountMap.get(r.id) ?? 0,
      updatedAt: r.updatedAt.toISOString(),
    };
  });
}

export async function updateInterviewStatus(
  interviewId: string,
  status: 'published' | 'archived',
): Promise<Result<{ id: string; status: 'published' | 'archived' }, AppError>> {
  const db = getDb();
  const [updated] = await db
    .update(interviews)
    .set({ status, updatedAt: new Date() })
    .where(eq(interviews.id, interviewId))
    .returning({ id: interviews.id, status: interviews.status });

  if (!updated) {
    return err(appError(ERROR_CODES.INTERVIEW_NOT_FOUND, 'Wawancara tidak ditemukan.', 404));
  }
  return ok({ id: updated.id, status });
}

export async function deleteInterviewGraphTx(interviewId: string): Promise<boolean> {
  const db = getDb();
  return db.transaction(async (tx) => {
    const deleted = await tx
      .delete(interviews)
      .where(eq(interviews.id, interviewId))
      .returning({ id: interviews.id });

    if (deleted.length === 0) {
      return false;
    }

    await tx.delete(archiveBatches).where(eq(archiveBatches.interviewId, interviewId));
    return true;
  });
}

export async function saveInterviewDefinition(
  def: InterviewDefinition,
  targetInterviewId?: string,
): Promise<Result<{ interviewId: string; slug: string }, AppError>> {
  const db = getDb();
  const definitionJson = def as unknown as Record<string, unknown>;

  return db.transaction(async (tx) => {
    const existing = targetInterviewId
      ? (
          await tx
            .select()
            .from(interviews)
            .where(eq(interviews.id, targetInterviewId))
            .limit(1)
        )[0]
      : (
          await tx
            .select()
            .from(interviews)
            .where(eq(interviews.slug, def.slug))
            .limit(1)
        )[0];

    if (targetInterviewId && !existing) {
      return err(appError(ERROR_CODES.INTERVIEW_NOT_FOUND, 'Wawancara tidak ditemukan.', 404));
    }

    if (existing && existing.slug !== def.slug) {
      const [conflict] = await tx
        .select({ id: interviews.id })
        .from(interviews)
        .where(and(eq(interviews.slug, def.slug), ne(interviews.id, existing.id)))
        .limit(1);

      if (conflict) {
        return err(
          appError(
            ERROR_CODES.VALIDATION_ERROR,
            `Alamat tautan "/i/${def.slug}" sudah dipakai wawancara lain.`,
            409,
          ),
        );
      }
    }

    if (!existing) {
      const [created] = await tx
        .insert(interviews)
        .values({
          slug: def.slug,
          title: def.title,
          status: 'published',
          definition: definitionJson,
        })
        .returning({ id: interviews.id, slug: interviews.slug });

      if (!created) {
        throw new Error('Failed to create interview record.');
      }
      return ok({ interviewId: created.id, slug: created.slug });
    }

    const nextStatus = existing.status === 'draft' ? 'published' : existing.status;
    await tx
      .update(interviews)
      .set({
        slug: def.slug,
        title: def.title,
        status: nextStatus,
        definition: definitionJson,
        updatedAt: new Date(),
      })
      .where(eq(interviews.id, existing.id));

    return ok({ interviewId: existing.id, slug: def.slug });
  });
}

export async function saveQuestionAudioSrt(
  interviewId: string,
  questionId: string,
  srt: string,
  cacheKey?: string,
): Promise<Result<{ saved: boolean }, AppError>> {
  const db = getDb();

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: interviews.id, definition: interviews.definition })
      .from(interviews)
      .where(eq(interviews.id, interviewId))
      .limit(1);

    if (!existing) {
      return err(appError(ERROR_CODES.INTERVIEW_NOT_FOUND, 'Wawancara tidak ditemukan.', 404));
    }

    const parsed = interviewSchema.safeParse(existing.definition);
    if (!parsed.success) {
      return err(appError(ERROR_CODES.VALIDATION_ERROR, 'Definisi wawancara tidak valid.', 400));
    }

    let matched = false;
    const updatedQuestions = parsed.data.questions.map((q) => {
      if (q.type !== 'end' && q.id === questionId) {
        matched = true;
        return {
          ...q,
          promptAudioSrt: srt,
          ...(cacheKey ? { promptAudioCacheKey: cacheKey } : {}),
        };
      }
      return q;
    });

    if (!matched) {
      return ok({ saved: false });
    }

    const nextDefinition: InterviewDefinition = {
      ...parsed.data,
      questions: updatedQuestions,
    };

    await tx
      .update(interviews)
      .set({
        definition: nextDefinition as unknown as Record<string, unknown>,
        updatedAt: new Date(),
      })
      .where(eq(interviews.id, existing.id));

    return ok({ saved: true });
  });
}
