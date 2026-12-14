import 'server-only';
import { and, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { getDb, interviews, workspaces } from '@/shared/lib/db';
import { estimateInterviewMinutes } from '../model/progress';
import type {
  PublicInterviewCatalogItem,
  PublicInterviewCatalogResult,
} from '../model/public-catalog';
import { interviewSchema } from '../model/schema';
import { resolveSelfieConfig } from '../model/selfie-config';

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

export interface PublicInterviewSeoMetadata {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  organizerName: string;
  updatedAt: string;
}

/**
 * Fetches minimal SEO metadata exclusively for published, public interviews
 * belonging to an active workspace so private/draft/archived links never leak metadata.
 */
export async function getPublicInterviewSeoMetadataBySlug(
  slug: string,
): Promise<PublicInterviewSeoMetadata | null> {
  const normalizedSlug = slug.trim();
  if (!normalizedSlug) return null;

  const db = getDb();
  const [row] = await db
    .select({
      id: interviews.id,
      slug: interviews.slug,
      title: interviews.title,
      definition: interviews.definition,
      organizerName: workspaces.name,
      updatedAt: interviews.updatedAt,
    })
    .from(interviews)
    .innerJoin(workspaces, eq(interviews.tenantId, workspaces.id))
    .where(
      and(
        eq(interviews.slug, normalizedSlug),
        eq(interviews.status, 'published'),
        eq(interviews.visibility, 'public'),
        eq(workspaces.status, 'active'),
      ),
    )
    .limit(1);

  if (!row) return null;
  const parsedDef = interviewSchema.safeParse(row.definition);
  const description = parsedDef.success ? (parsedDef.data.description ?? null) : null;

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description,
    organizerName: row.organizerName,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export interface PublicInterviewSitemapEntry {
  slug: string;
  updatedAt: string;
}

/**
 * Fetches lightweight published/public interview slugs for sitemap.xml generation.
 */
export async function listPublicInterviewSitemapEntries(
  limit = 1000,
): Promise<PublicInterviewSitemapEntry[]> {
  const safeLimit = Math.max(1, Math.min(limit, 5000));
  const db = getDb();
  const rows = await db
    .select({
      slug: interviews.slug,
      updatedAt: interviews.updatedAt,
    })
    .from(interviews)
    .innerJoin(workspaces, eq(interviews.tenantId, workspaces.id))
    .where(
      and(
        eq(interviews.status, 'published'),
        eq(interviews.visibility, 'public'),
        eq(workspaces.status, 'active'),
      ),
    )
    .orderBy(desc(interviews.updatedAt))
    .limit(safeLimit);

  return rows.map((row) => ({
    slug: row.slug,
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export interface AdminQrPreviewTarget {
  id: string;
  slug: string;
  title: string;
  status: 'draft' | 'published' | 'archived';
  visibility: 'public' | 'private';
}

/**
 * Fetches minimal interview metadata so authenticated workspace admins can preview
 * the fullscreen consent QR poster even before publishing or setting public visibility.
 */
export async function getAdminQrPreviewBySlug(
  slug: string,
  tenantScope?: string,
): Promise<AdminQrPreviewTarget | null> {
  const normalizedSlug = slug.trim();
  if (!normalizedSlug) return null;

  const db = getDb();
  const conds = [eq(interviews.slug, normalizedSlug)];
  if (tenantScope) {
    conds.push(eq(interviews.tenantId, tenantScope));
  }

  const [row] = await db
    .select({
      id: interviews.id,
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
