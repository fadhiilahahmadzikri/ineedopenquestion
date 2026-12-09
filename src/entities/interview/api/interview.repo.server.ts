import 'server-only';
import { and, desc, eq, ilike, ne, or, sql } from 'drizzle-orm';
import {
  archiveBatches,
  archiveDestinations,
  getDb,
  interviewArchiveDestinations,
  interviews,
  interviewSessions,
  workspaces,
} from '@/shared/lib/db';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import { estimateInterviewMinutes } from '../model/progress';
import type {
  PublicInterviewCatalogItem,
  PublicInterviewCatalogResult,
} from '../model/public-catalog';
import {
  interviewSchema,
  formatSelfieAspectLabel,
  resolveSelfieConfig,
  type InterviewDefinition,
  type SelfieMode,
} from '../model/schema';

export interface PublishedInterviewRecord {
  interviewId: string;
  tenantId: string;
  slug: string;
  title: string;
  definition: InterviewDefinition;
}

export interface AdminInterviewSummary {
  id: string;
  tenantId: string;
  tenantName: string;
  slug: string;
  title: string;
  description: string | null;
  status: 'draft' | 'published' | 'archived';
  questionCount: number;
  estimatedMinutes: number;
  sessionCount: number;
  completedCount: number;
  activeWebhookCount: number;
  selfieMode: SelfieMode;
  selfieAspectRatio: string;
  updatedAt: string;
}

export interface ListPublicInterviewsFilter {
  query?: string;
  organizer?: string;
  limit?: number;
}

export async function listPublicPublishedInterviews(
  filters: ListPublicInterviewsFilter = {},
): Promise<PublicInterviewCatalogResult> {
  const db = getDb();
  const limit = Math.max(1, Math.min(filters.limit ?? 48, 100));
  const baseConds = [eq(interviews.status, 'published'), eq(workspaces.status, 'active')];
  const itemConds = [...baseConds];

  const search = filters.query?.trim();
  if (search) {
    const pattern = `%${search}%`;
    const searchClause = or(
      ilike(workspaces.name, pattern),
      ilike(interviews.title, pattern),
      ilike(interviews.slug, pattern),
    );
    if (searchClause) itemConds.push(searchClause);
  }

  const organizerFilter = filters.organizer?.trim();
  if (organizerFilter) {
    const organizerClause = or(
      ilike(workspaces.name, organizerFilter),
      eq(workspaces.slug, organizerFilter),
    );
    if (organizerClause) itemConds.push(organizerClause);
  }

  const [rows, organizerRows] = await Promise.all([
    db
      .select({
        id: interviews.id,
        slug: interviews.slug,
        title: interviews.title,
        definition: interviews.definition,
        organizerName: workspaces.name,
        organizerSlug: workspaces.slug,
        updatedAt: interviews.updatedAt,
      })
      .from(interviews)
      .innerJoin(workspaces, eq(interviews.tenantId, workspaces.id))
      .where(and(...itemConds))
      .orderBy(desc(interviews.updatedAt))
      .limit(limit),
    db
      .select({
        name: workspaces.name,
        slug: workspaces.slug,
        interviewCount: sql<number>`count(${interviews.id})::int`,
      })
      .from(interviews)
      .innerJoin(workspaces, eq(interviews.tenantId, workspaces.id))
      .where(and(...baseConds))
      .groupBy(workspaces.id)
      .orderBy(desc(sql<number>`count(${interviews.id})`), workspaces.name),
  ]);

  const items: PublicInterviewCatalogItem[] = [];
  for (const row of rows) {
    const parsedDef = interviewSchema.safeParse(row.definition);
    if (!parsedDef.success) continue;
    const def = parsedDef.data;
    const selfie = resolveSelfieConfig(def);
    items.push({
      id: row.id,
      slug: row.slug,
      title: row.title,
      description: def.description ?? null,
      organizerName: row.organizerName,
      organizerSlug: row.organizerSlug,
      questionCount: def.questions.filter((q) => q.type !== 'end' && !q.disabled).length,
      estimatedMinutes: def.estimatedMinutes ?? estimateInterviewMinutes(def),
      locale: def.locale,
      selfieMode: selfie.mode,
      updatedAt: row.updatedAt.toISOString(),
    });
  }

  return {
    items,
    organizers: organizerRows,
  };
}

export async function getPublishedInterviewBySlug(
  slug: string,
): Promise<PublishedInterviewRecord | null> {
  const db = getDb();
  const [row] = await db
    .select({
      interviewId: interviews.id,
      tenantId: interviews.tenantId,
      slug: interviews.slug,
      title: interviews.title,
      definition: interviews.definition,
    })
    .from(interviews)
    .innerJoin(workspaces, eq(interviews.tenantId, workspaces.id))
    .where(
      and(
        eq(interviews.slug, slug),
        eq(interviews.status, 'published'),
        eq(workspaces.status, 'active'),
      ),
    )
    .limit(1);

  if (!row) return null;

  return {
    interviewId: row.interviewId,
    tenantId: row.tenantId,
    slug: row.slug,
    title: row.title,
    definition: interviewSchema.parse(row.definition),
  };
}

export async function getInterviewByIdForAdmin(
  tenantId: string | undefined,
  interviewId: string,
): Promise<{
  id: string;
  tenantId: string;
  tenantName: string;
  slug: string;
  title: string;
  status: 'draft' | 'published' | 'archived';
  definition: InterviewDefinition | null;
} | null> {
  const db = getDb();
  const conds = [eq(interviews.id, interviewId)];
  if (tenantId) {
    conds.push(eq(interviews.tenantId, tenantId));
  }
  const [row] = await db
    .select({
      id: interviews.id,
      tenantId: interviews.tenantId,
      tenantName: workspaces.name,
      slug: interviews.slug,
      title: interviews.title,
      status: interviews.status,
      definition: interviews.definition,
    })
    .from(interviews)
    .innerJoin(workspaces, eq(interviews.tenantId, workspaces.id))
    .where(and(...conds))
    .limit(1);

  if (!row) return null;

  const parsed = interviewSchema.safeParse(row.definition);
  return {
    id: row.id,
    tenantId: row.tenantId,
    tenantName: row.tenantName,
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
  tenantId: string | undefined,
  filters: ListInterviewsFilter = {},
): Promise<AdminInterviewSummary[]> {
  const db = getDb();
  const conditions = [];
  if (tenantId) {
    conditions.push(eq(interviews.tenantId, tenantId));
  }
  if (filters.status) {
    conditions.push(eq(interviews.status, filters.status));
  }
  const search = filters.query?.trim();
  if (search) {
    const pattern = `%${search}%`;
    conditions.push(or(ilike(interviews.title, pattern), ilike(interviews.slug, pattern)));
  }
  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const destConditions = [
    eq(interviewArchiveDestinations.isActive, true),
    eq(archiveDestinations.isEnabled, true),
  ];
  if (tenantId) {
    destConditions.push(eq(archiveDestinations.tenantId, tenantId));
  }

  const [rows, webhookCounts] = await Promise.all([
    db
      .select({
        id: interviews.id,
        tenantId: interviews.tenantId,
        tenantName: workspaces.name,
        slug: interviews.slug,
        title: interviews.title,
        status: interviews.status,
        definition: interviews.definition,
        updatedAt: interviews.updatedAt,
        sessionCount: sql<number>`count(${interviewSessions.id})::int`,
        completedCount: sql<number>`count(${interviewSessions.id}) filter (where ${interviewSessions.status} = 'completed')::int`,
      })
      .from(interviews)
      .innerJoin(workspaces, eq(interviews.tenantId, workspaces.id))
      .leftJoin(interviewSessions, eq(interviewSessions.interviewId, interviews.id))
      .where(whereClause)
      .groupBy(interviews.id, workspaces.id)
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
      .where(and(...destConditions))
      .groupBy(interviewArchiveDestinations.interviewId),
  ]);

  const webhookCountMap = new Map(webhookCounts.map((w) => [w.interviewId, w.activeCount]));

  return rows.map((r) => {
    const parsedDef = r.definition ? interviewSchema.safeParse(r.definition) : null;
    const def = parsedDef?.success ? parsedDef.data : null;
    const selfie = def ? resolveSelfieConfig(def) : null;
    return {
      id: r.id,
      tenantId: r.tenantId,
      tenantName: r.tenantName,
      slug: r.slug,
      title: r.title,
      description: def?.description ?? null,
      status: r.status,
      questionCount: def ? def.questions.filter((q) => q.type !== 'end' && !q.disabled).length : 0,
      estimatedMinutes: def
        ? (def.estimatedMinutes ?? estimateInterviewMinutes(def))
        : 1,
      sessionCount: r.sessionCount,
      completedCount: r.completedCount,
      activeWebhookCount: webhookCountMap.get(r.id) ?? 0,
      selfieMode: selfie?.mode ?? 'disabled',
      selfieAspectRatio: def ? formatSelfieAspectLabel(def) : '1:1',
      updatedAt: r.updatedAt.toISOString(),
    };
  });
}

export async function updateInterviewStatus(
  tenantId: string | undefined,
  interviewId: string,
  status: 'published' | 'archived',
): Promise<Result<{ id: string; status: 'published' | 'archived' }, AppError>> {
  const db = getDb();
  const conds = [eq(interviews.id, interviewId)];
  if (tenantId) conds.push(eq(interviews.tenantId, tenantId));

  const [updated] = await db
    .update(interviews)
    .set({ status, updatedAt: new Date() })
    .where(and(...conds))
    .returning({ id: interviews.id, status: interviews.status });

  if (!updated) {
    return err(appError(ERROR_CODES.INTERVIEW_NOT_FOUND, 'Wawancara tidak ditemukan.', 404));
  }
  return ok({ id: updated.id, status });
}

export async function deleteInterviewGraphTx(
  tenantId: string | undefined,
  interviewId: string,
): Promise<boolean> {
  const db = getDb();
  return db.transaction(async (tx) => {
    const conds = [eq(interviews.id, interviewId)];
    if (tenantId) conds.push(eq(interviews.tenantId, tenantId));

    const deleted = await tx
      .delete(interviews)
      .where(and(...conds))
      .returning({ id: interviews.id, tenantId: interviews.tenantId });

    const deletedRow = deleted[0];
    if (!deletedRow) {
      return false;
    }

    await tx
      .delete(archiveBatches)
      .where(
        and(
          eq(archiveBatches.tenantId, deletedRow.tenantId),
          eq(archiveBatches.interviewId, interviewId),
        ),
      );
    return true;
  });
}

export async function saveInterviewDefinition(
  tenantId: string,
  actorUserId: string,
  def: InterviewDefinition,
  targetInterviewId?: string,
  options?: { allowCrossTenantUpdate?: boolean },
): Promise<Result<{ interviewId: string; slug: string }, AppError>> {
  const db = getDb();
  const definitionJson = def as unknown as Record<string, unknown>;

  return db.transaction(async (tx) => {
    const existing = targetInterviewId
      ? (
          await tx
            .select()
            .from(interviews)
            .where(
              options?.allowCrossTenantUpdate
                ? eq(interviews.id, targetInterviewId)
                : and(eq(interviews.tenantId, tenantId), eq(interviews.id, targetInterviewId)),
            )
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

    if (!targetInterviewId && existing && existing.tenantId !== tenantId && !options?.allowCrossTenantUpdate) {
      return err(
        appError(
          ERROR_CODES.VALIDATION_ERROR,
          `Alamat tautan "/i/${def.slug}" sudah dipakai workspace lain.`,
          409,
        ),
      );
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
          tenantId,
          slug: def.slug,
          title: def.title,
          status: 'published',
          definition: definitionJson,
          createdByClerkUserId: actorUserId,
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
  tenantId: string | undefined,
  interviewId: string,
  questionId: string,
  srt: string,
  cacheKey?: string,
): Promise<Result<{ saved: boolean }, AppError>> {
  const db = getDb();
  const conds = [eq(interviews.id, interviewId)];
  if (tenantId) conds.push(eq(interviews.tenantId, tenantId));

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: interviews.id, definition: interviews.definition })
      .from(interviews)
      .where(and(...conds))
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
      if (q.id === questionId) {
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
