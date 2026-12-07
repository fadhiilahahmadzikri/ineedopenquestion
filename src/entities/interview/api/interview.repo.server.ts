import 'server-only';
import { createHash } from 'node:crypto';
import { desc, eq, sql } from 'drizzle-orm';
import { getDb } from '@/shared/lib/db';
import {
  interviewSessions,
  interviews,
  interviewVersions,
} from '@/shared/lib/db';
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
  status: 'draft' | 'published' | 'archived';
  publishedVersion: number | null;
  sessionCount: number;
  completedCount: number;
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
    .where(eq(interviews.slug, slug))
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
      estimatedMinutes: def.estimatedMinutes,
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
  const rows = await db
    .select({
      id: interviews.id,
      slug: interviews.slug,
      title: interviews.title,
      status: interviews.status,
      publishedVersion: interviewVersions.version,
      updatedAt: interviews.updatedAt,
      sessionCount: sql<number>`count(${interviewSessions.id})::int`,
      completedCount: sql<number>`count(${interviewSessions.id}) filter (where ${interviewSessions.status} = 'completed')::int`,
    })
    .from(interviews)
    .leftJoin(interviewVersions, eq(interviews.publishedVersionId, interviewVersions.id))
    .leftJoin(interviewSessions, eq(interviewSessions.interviewVersionId, interviewVersions.id))
    .groupBy(interviews.id, interviewVersions.version)
    .orderBy(desc(interviews.updatedAt));

  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    title: r.title,
    status: r.status,
    publishedVersion: r.publishedVersion ?? null,
    sessionCount: r.sessionCount,
    completedCount: r.completedCount,
    updatedAt: r.updatedAt.toISOString(),
  }));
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
