import 'server-only';
import { and, desc, eq, ilike, ne, or, sql } from 'drizzle-orm';
import {
  OPENING_GREETING_ID,
  type InterviewVisibility,
  type PromptAudioSrtMeta,
} from '@/shared/config';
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
import { listActiveShareCountMap } from './interview-access.server';
import {
  listRespondentPreviewsByInterviewIds,
  type InterviewRespondentPreview,
} from './interview-session-previews.server';
import { parsePostMediaAudioId } from '../model/media-node';
import {
  interviewSchema,
  type InterviewDefinition,
  type SelfieMode,
} from '../model/schema';
import { formatSelfieAspectLabel, resolveSelfieConfig } from '../model/selfie-config';

export interface AdminInterviewSummary {
  id: string;
  tenantId: string;
  tenantName: string;
  slug: string;
  title: string;
  description: string | null;
  status: 'draft' | 'published' | 'archived';
  visibility: InterviewVisibility;
  activeShareCount: number;
  questionCount: number;
  estimatedMinutes: number;
  sessionCount: number;
  completedCount: number;
  activeWebhookCount: number;
  selfieMode: SelfieMode;
  selfieAspectRatio: string;
  updatedAt: string;
  previewSessions?: InterviewRespondentPreview[];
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
  visibility: InterviewVisibility;
  activeShareCount: number;
  definition: InterviewDefinition | null;
} | null> {
  const db = getDb();
  const conds = [eq(interviews.id, interviewId)];
  if (tenantId) {
    conds.push(eq(interviews.tenantId, tenantId));
  }
  const [[row], shareCountMap] = await Promise.all([
    db
      .select({
        id: interviews.id,
        tenantId: interviews.tenantId,
        tenantName: workspaces.name,
        slug: interviews.slug,
        title: interviews.title,
        status: interviews.status,
        visibility: interviews.visibility,
        definition: interviews.definition,
      })
      .from(interviews)
      .innerJoin(workspaces, eq(interviews.tenantId, workspaces.id))
      .where(and(...conds))
      .limit(1),
    listActiveShareCountMap(tenantId, interviewId),
  ]);

  if (!row) return null;

  const parsed = interviewSchema.safeParse(row.definition);
  return {
    id: row.id,
    tenantId: row.tenantId,
    tenantName: row.tenantName,
    slug: row.slug,
    title: row.title,
    status: row.status,
    visibility: row.visibility,
    activeShareCount: shareCountMap.get(row.id) ?? 0,
    definition: parsed.success ? parsed.data : null,
  };
}

export interface ListInterviewsFilter {
  query?: string;
  status?: 'draft' | 'published' | 'archived';
  excludeArchived?: boolean;
  visibility?: InterviewVisibility;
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
  } else if (filters.excludeArchived) {
    conditions.push(ne(interviews.status, 'archived'));
  }
  if (filters.visibility) {
    conditions.push(eq(interviews.visibility, filters.visibility));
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

  const [rows, webhookCounts, shareCountMap] = await Promise.all([
    db
      .select({
        id: interviews.id,
        tenantId: interviews.tenantId,
        tenantName: workspaces.name,
        slug: interviews.slug,
        title: interviews.title,
        status: interviews.status,
        visibility: interviews.visibility,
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
    listActiveShareCountMap(tenantId),
  ]);

  const webhookCountMap = new Map(webhookCounts.map((w) => [w.interviewId, w.activeCount]));
  const previewMap =
    rows.length > 0
      ? await listRespondentPreviewsByInterviewIds(
          rows.map((r) => r.id),
          4,
        )
      : new Map<string, InterviewRespondentPreview[]>();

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
      visibility: r.visibility,
      activeShareCount: shareCountMap.get(r.id) ?? 0,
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
      previewSessions: previewMap.get(r.id) ?? [],
    };
  });
}

export async function countArchivedInterviewsForAdmin(
  tenantId?: string,
  options?: { maxCount?: number },
): Promise<number> {
  const db = getDb();
  const conds = [eq(interviews.status, 'archived')];
  if (tenantId) {
    conds.push(eq(interviews.tenantId, tenantId));
  }
  if (options?.maxCount !== undefined && Number.isFinite(options.maxCount)) {
    const boundedLimit = Math.max(1, Math.floor(options.maxCount)) + 1;
    const boundedRows = db
      .select({ one: sql<number>`1` })
      .from(interviews)
      .where(and(...conds))
      .limit(boundedLimit)
      .as('archived_interviews_bounded');
    const [boundedRow] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(boundedRows);
    return boundedRow?.total ?? 0;
  }
  const [row] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(interviews)
    .where(and(...conds));
  return row?.total ?? 0;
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
): Promise<Result<{ interviewId: string; slug: string; tenantId: string }, AppError>> {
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

    if (!targetInterviewId && existing && existing.tenantId !== tenantId) {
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
        .returning({ id: interviews.id, slug: interviews.slug, tenantId: interviews.tenantId });

      if (!created) {
        throw new Error('Failed to create interview record.');
      }
      return ok({ interviewId: created.id, slug: created.slug, tenantId: created.tenantId });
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

    return ok({ interviewId: existing.id, slug: def.slug, tenantId: existing.tenantId });
  });
}

export async function saveQuestionAudioSrt(
  tenantId: string | undefined,
  interviewId: string,
  questionId: string,
  srt: string,
  cacheKey?: string,
  provenance?: {
    sourceUrl?: string;
    audioSha256?: string;
    meta?: PromptAudioSrtMeta;
  },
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

    if (questionId === OPENING_GREETING_ID) {
      const opening = parsed.data.settings.opening;
      if (!opening) {
        return ok({ saved: false });
      }
      const nextDefinition: InterviewDefinition = {
        ...parsed.data,
        settings: {
          ...parsed.data.settings,
          opening: {
            ...opening,
            promptAudioSrt: srt,
            ...(cacheKey ? { promptAudioCacheKey: cacheKey } : {}),
            ...(provenance?.sourceUrl ? { promptAudioSrtSourceUrl: provenance.sourceUrl } : {}),
            ...(provenance?.audioSha256 ? { promptAudioSrtAudioSha256: provenance.audioSha256 } : {}),
            ...(provenance?.meta ? { promptAudioSrtMeta: provenance.meta } : {}),
          },
        },
      };
      await tx
        .update(interviews)
        .set({
          definition: nextDefinition as unknown as Record<string, unknown>,
          updatedAt: new Date(),
        })
        .where(eq(interviews.id, existing.id));
      return ok({ saved: true });
    }

    const parsedNodeId = parsePostMediaAudioId(questionId);
    let matched = false;
    const updatedQuestions = parsed.data.questions.map((q) => {
      if (parsedNodeId.isPostMedia) {
        if (q.id === parsedNodeId.questionId && q.type !== 'end' && q.promptMedia) {
          matched = true;
          return {
            ...q,
            promptMedia: {
              ...q.promptMedia,
              postMediaAudioSrt: srt,
              ...(cacheKey ? { postMediaAudioCacheKey: cacheKey } : {}),
              ...(provenance?.sourceUrl ? { postMediaAudioSrtSourceUrl: provenance.sourceUrl } : {}),
              ...(provenance?.audioSha256
                ? { postMediaAudioSrtAudioSha256: provenance.audioSha256 }
                : {}),
              ...(provenance?.meta ? { postMediaAudioSrtMeta: provenance.meta } : {}),
            },
          };
        }
        return q;
      }

      if (q.id === questionId) {
        matched = true;
        return {
          ...q,
          promptAudioSrt: srt,
          ...(cacheKey ? { promptAudioCacheKey: cacheKey } : {}),
          ...(provenance?.sourceUrl ? { promptAudioSrtSourceUrl: provenance.sourceUrl } : {}),
          ...(provenance?.audioSha256 ? { promptAudioSrtAudioSha256: provenance.audioSha256 } : {}),
          ...(provenance?.meta ? { promptAudioSrtMeta: provenance.meta } : {}),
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
