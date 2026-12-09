import 'server-only';
import { and, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { getDb, interviews, workspaces } from '@/shared/lib/db';
import { estimateInterviewMinutes } from '../model/progress';
import type {
  PublicInterviewCatalogItem,
  PublicInterviewCatalogResult,
} from '../model/public-catalog';
import { interviewSchema, resolveSelfieConfig } from '../model/schema';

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
  const baseConds = [
    eq(interviews.status, 'published'),
    eq(interviews.visibility, 'public'),
    eq(workspaces.status, 'active'),
  ];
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
