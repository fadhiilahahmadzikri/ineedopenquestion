import 'server-only';
import { and, asc, eq, sql } from 'drizzle-orm';
import { getDb, socialLinks } from '@/shared/lib/db';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import {
  detectSocialPlatform,
  isValidSocialPlatformKey,
  type SocialPlatformKey,
} from '../lib/detect-platform';
import type {
  CreateSocialLinkInput,
  SocialLinkRecord,
  UpdateSocialLinkInput,
} from '../model/schemas';

function mapRow(row: typeof socialLinks.$inferSelect): SocialLinkRecord {
  const platformKey: SocialPlatformKey = isValidSocialPlatformKey(row.platformKey)
    ? row.platformKey
    : 'website';
  return {
    id: row.id,
    title: row.title,
    subtitle: row.subtitle,
    url: row.url,
    platformKey,
    sortOrder: row.sortOrder,
    isEnabled: row.isEnabled,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listSocialLinksForAdmin(tenantId: string): Promise<SocialLinkRecord[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(socialLinks)
    .where(eq(socialLinks.tenantId, tenantId))
    .orderBy(asc(socialLinks.sortOrder), asc(socialLinks.createdAt));
  return rows.map(mapRow);
}

export async function listActiveSocialLinks(tenantId: string): Promise<SocialLinkRecord[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(socialLinks)
    .where(and(eq(socialLinks.tenantId, tenantId), eq(socialLinks.isEnabled, true)))
    .orderBy(asc(socialLinks.sortOrder), asc(socialLinks.createdAt));
  return rows.map(mapRow);
}

export async function createSocialLinkRecord(
  tenantId: string,
  adminUserId: string,
  input: CreateSocialLinkInput,
): Promise<Result<SocialLinkRecord, AppError>> {
  const db = getDb();
  const subtitle = input.subtitle?.trim() || null;
  const platformKey = detectSocialPlatform(input.url, input.title);

  let resolvedOrder = input.sortOrder;
  if (resolvedOrder === undefined) {
    const [maxRow] = await db
      .select({ nextOrder: sql<number>`coalesce(max(${socialLinks.sortOrder}) + 1, 0)::int` })
      .from(socialLinks)
      .where(eq(socialLinks.tenantId, tenantId));
    resolvedOrder = maxRow?.nextOrder ?? 0;
  }

  const [created] = await db
    .insert(socialLinks)
    .values({
      tenantId,
      title: input.title.trim(),
      subtitle,
      url: input.url.trim(),
      platformKey,
      sortOrder: resolvedOrder,
      isEnabled: input.isEnabled ?? true,
      createdBy: null,
      createdByClerkUserId: adminUserId,
    })
    .returning();

  if (!created) {
    return err(appError(ERROR_CODES.INTERNAL_ERROR, 'Gagal menyimpan link sosial media.', 500));
  }
  return ok(mapRow(created));
}

export async function updateSocialLinkRecord(
  tenantId: string,
  socialId: string,
  input: UpdateSocialLinkInput,
): Promise<Result<SocialLinkRecord, AppError>> {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(socialLinks)
    .where(and(eq(socialLinks.tenantId, tenantId), eq(socialLinks.id, socialId)))
    .limit(1);

  if (!existing) {
    return err(
      appError(ERROR_CODES.VALIDATION_ERROR, 'Link sosial media tidak ditemukan.', 404),
    );
  }

  const nextUrl = input.url !== undefined ? input.url.trim() : existing.url;
  const nextTitle = input.title !== undefined ? input.title.trim() : existing.title;
  const nextSubtitle =
    input.subtitle !== undefined ? (input.subtitle?.trim() || null) : existing.subtitle;
  const nextPlatform = detectSocialPlatform(nextUrl, nextTitle);

  const [updated] = await db
    .update(socialLinks)
    .set({
      title: nextTitle,
      subtitle: nextSubtitle,
      url: nextUrl,
      platformKey: nextPlatform,
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      ...(input.isEnabled !== undefined ? { isEnabled: input.isEnabled } : {}),
      updatedAt: new Date(),
    })
    .where(and(eq(socialLinks.tenantId, tenantId), eq(socialLinks.id, socialId)))
    .returning();

  if (!updated) {
    return err(
      appError(ERROR_CODES.INTERNAL_ERROR, 'Gagal memperbarui link sosial media.', 500),
    );
  }

  return ok(mapRow(updated));
}

export async function deleteSocialLinkRecord(
  tenantId: string,
  socialId: string,
): Promise<Result<{ id: string }, AppError>> {
  const db = getDb();
  const [deleted] = await db
    .delete(socialLinks)
    .where(and(eq(socialLinks.tenantId, tenantId), eq(socialLinks.id, socialId)))
    .returning({ id: socialLinks.id });

  if (!deleted) {
    return err(
      appError(ERROR_CODES.VALIDATION_ERROR, 'Link sosial media tidak ditemukan.', 404),
    );
  }
  return ok(deleted);
}
