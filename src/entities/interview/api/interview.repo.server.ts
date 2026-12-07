import 'server-only';
import { createHash } from 'node:crypto';
import { and, desc, eq, sql } from 'drizzle-orm';
import {
  archiveDestinations,
  getDb,
  interviewArchiveDestinations,
  interviewSessions,
  interviews,
  interviewVersions,
} from '@/shared/lib/db';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import { estimateInterviewMinutes } from '../model/progress';
import { interviewSchema, type InterviewDefinition } from '../model/schema';

export interface PublishedInterviewRecord {
  interviewId: string;
  versionId: string;
  version: number;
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
  publishedVersion: number | null;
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
  const rows = await db
    .select({
      interviewId: interviews.id,
      slug: interviews.slug,
      title: interviews.title,
      versionId: interviewVersions.id,
      version: interviewVersions.version,
      definition: interviewVersions.definition,
    })
    .from(interviews)
    .innerJoin(interviewVersions, eq(interviews.publishedVersionId, interviewVersions.id))
    .where(and(eq(interviews.slug, slug), eq(interviews.status, 'published')))
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  return {
    interviewId: row.interviewId,
    versionId: row.versionId,
    version: row.version,
    slug: row.slug,
    title: row.title,
    definition: interviewSchema.parse(row.definition),
  };
}

export async function listPublishedInterviews(): Promise<
  Array<{ id: string; slug: string; title: string; description?: string; estimatedMinutes?: number; locale: string }>
> {
  const db = getDb();
  const rows = await db
    .select({
      id: interviews.id,
      slug: interviews.slug,
      title: interviews.title,
      definition: interviewVersions.definition,
    })
    .from(interviews)
    .innerJoin(interviewVersions, eq(interviews.publishedVersionId, interviewVersions.id))
    .where(eq(interviews.status, 'published'))
    .orderBy(desc(interviews.updatedAt));

  return rows.map((row) => {
    const def = interviewSchema.parse(row.definition);
    return {
      id: row.id,
      slug: row.slug,
      title: def.title,
      description: def.description,
      estimatedMinutes: def.estimatedMinutes ?? estimateInterviewMinutes(def),
      locale: def.locale,
    };
  });
}

export async function getInterviewByIdForAdmin(interviewId: string): Promise<{
  id: string;
  slug: string;
  title: string;
  status: 'draft' | 'published' | 'archived';
  publishedVersionId: string | null;
  latestVersion: number | null;
  definition: InterviewDefinition | null;
} | null> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(interviews)
    .where(eq(interviews.id, interviewId))
    .limit(1);

  if (!row) return null;

  const [latest] = await db
    .select()
    .from(interviewVersions)
    .where(eq(interviewVersions.interviewId, row.id))
    .orderBy(desc(interviewVersions.version))
    .limit(1);

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    status: row.status,
    publishedVersionId: row.publishedVersionId,
    latestVersion: latest?.version ?? null,
    definition: latest ? interviewSchema.parse(latest.definition) : null,
  };
}

export async function listInterviewsForAdmin(): Promise<AdminInterviewSummary[]> {
  const db = getDb();
  const [rows, webhookCounts] = await Promise.all([
    db
      .select({
        id: interviews.id,
        slug: interviews.slug,
        title: interviews.title,
        status: interviews.status,
        publishedVersion: interviewVersions.version,
        definition: interviewVersions.definition,
        updatedAt: interviews.updatedAt,
        sessionCount: sql<number>`count(${interviewSessions.id})::int`,
        completedCount: sql<number>`count(${interviewSessions.id}) filter (where ${interviewSessions.status} = 'completed')::int`,
      })
      .from(interviews)
      .leftJoin(interviewVersions, eq(interviews.publishedVersionId, interviewVersions.id))
      .leftJoin(interviewSessions, eq(interviewSessions.interviewVersionId, interviewVersions.id))
      .groupBy(interviews.id, interviewVersions.version, interviewVersions.definition)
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
      publishedVersion: r.publishedVersion ?? null,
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

export async function deleteInterviewIfUnused(
  interviewId: string,
): Promise<Result<void, AppError>> {
  const db = getDb();
  const [usage] = await db
    .select({ count: sql<number>`count(${interviewSessions.id})::int` })
    .from(interviewVersions)
    .leftJoin(interviewSessions, eq(interviewSessions.interviewVersionId, interviewVersions.id))
    .where(eq(interviewVersions.interviewId, interviewId));

  if ((usage?.count ?? 0) > 0) {
    return err(
      appError(
        ERROR_CODES.SESSION_CLOSED,
        'Wawancara yang sudah memiliki jawaban tidak dapat dihapus permanen. Gunakan Sembunyikan.',
        409,
      ),
    );
  }

  const deleted = await db
    .delete(interviews)
    .where(eq(interviews.id, interviewId))
    .returning({ id: interviews.id });

  if (deleted.length === 0) {
    return err(appError(ERROR_CODES.INTERVIEW_NOT_FOUND, 'Wawancara tidak ditemukan.', 404));
  }
  return ok(undefined);
}

export async function publishInterviewVersion(
  def: InterviewDefinition,
): Promise<{ interviewId: string; versionId: string; version: number; unchanged: boolean }> {
  const db = getDb();
  const checksum = createHash('sha256').update(JSON.stringify(def)).digest('hex');

  return db.transaction(async (tx) => {
    let [interview] = await tx
      .select()
      .from(interviews)
      .where(eq(interviews.slug, def.slug))
      .limit(1);

    if (!interview) {
      [interview] = await tx
        .insert(interviews)
        .values({
          slug: def.slug,
          title: def.title,
          status: 'published',
        })
        .returning();
    }

    if (!interview) {
      throw new Error('Failed to create interview record.');
    }

    const [latest] = await tx
      .select()
      .from(interviewVersions)
      .where(eq(interviewVersions.interviewId, interview.id))
      .orderBy(desc(interviewVersions.version))
      .limit(1);

    if (latest && latest.checksum === checksum) {
      if (interview.publishedVersionId !== latest.id || interview.status !== 'published') {
        await tx
          .update(interviews)
          .set({
            title: def.title,
            status: 'published',
            publishedVersionId: latest.id,
            updatedAt: new Date(),
          })
          .where(eq(interviews.id, interview.id));
      }
      return {
        interviewId: interview.id,
        versionId: latest.id,
        version: latest.version,
        unchanged: true,
      };
    }

    const nextVersion = (latest?.version ?? 0) + 1;
    const [created] = await tx
      .insert(interviewVersions)
      .values({
        interviewId: interview.id,
        version: nextVersion,
        definition: def as unknown as Record<string, unknown>,
        checksum,
      })
      .returning();

    if (!created) {
      throw new Error('Failed to insert interview version.');
    }

    await tx
      .update(interviews)
      .set({
        title: def.title,
        status: 'published',
        publishedVersionId: created.id,
        updatedAt: new Date(),
      })
      .where(eq(interviews.id, interview.id));

    return {
      interviewId: interview.id,
      versionId: created.id,
      version: created.version,
      unchanged: false,
    };
  });
}
