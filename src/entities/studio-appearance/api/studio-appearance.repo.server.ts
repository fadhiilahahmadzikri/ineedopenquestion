import { eq } from 'drizzle-orm';
import { getDb, studioAppearanceSettings } from '@/shared/lib/db';

const STUDIO_SINGLETON_ID = 1;

export interface StudioAppearanceRowRecord {
  mascotConfig: Record<string, unknown>;
  ditherConfig: Record<string, unknown>;
  qrConfig: Record<string, unknown>;
  updatedByClerkUserId: string | null;
  updatedAt: Date;
}

export async function getStudioAppearanceRow(): Promise<StudioAppearanceRowRecord | null> {
  const db = getDb();
  const rows = await db
    .select({
      mascotConfig: studioAppearanceSettings.mascotConfig,
      ditherConfig: studioAppearanceSettings.ditherConfig,
      qrConfig: studioAppearanceSettings.qrConfig,
      updatedByClerkUserId: studioAppearanceSettings.updatedByClerkUserId,
      updatedAt: studioAppearanceSettings.updatedAt,
    })
    .from(studioAppearanceSettings)
    .where(eq(studioAppearanceSettings.id, STUDIO_SINGLETON_ID))
    .limit(1);

  return rows[0] ?? null;
}

export async function upsertStudioMascotConfigRow(input: {
  mascotConfig: Record<string, unknown>;
  updatedByClerkUserId: string;
}): Promise<{ mascotConfig: Record<string, unknown>; updatedAt: Date }> {
  const db = getDb();
  const now = new Date();
  const rows = await db
    .insert(studioAppearanceSettings)
    .values({
      id: STUDIO_SINGLETON_ID,
      mascotConfig: input.mascotConfig,
      updatedByClerkUserId: input.updatedByClerkUserId,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: studioAppearanceSettings.id,
      set: {
        mascotConfig: input.mascotConfig,
        updatedByClerkUserId: input.updatedByClerkUserId,
        updatedAt: now,
      },
    })
    .returning({
      mascotConfig: studioAppearanceSettings.mascotConfig,
      updatedAt: studioAppearanceSettings.updatedAt,
    });

  return rows[0]!;
}

export async function upsertStudioDitherConfigRow(input: {
  ditherConfig: Record<string, unknown>;
  updatedByClerkUserId: string;
}): Promise<{ ditherConfig: Record<string, unknown>; updatedAt: Date }> {
  const db = getDb();
  const now = new Date();
  const rows = await db
    .insert(studioAppearanceSettings)
    .values({
      id: STUDIO_SINGLETON_ID,
      ditherConfig: input.ditherConfig,
      updatedByClerkUserId: input.updatedByClerkUserId,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: studioAppearanceSettings.id,
      set: {
        ditherConfig: input.ditherConfig,
        updatedByClerkUserId: input.updatedByClerkUserId,
        updatedAt: now,
      },
    })
    .returning({
      ditherConfig: studioAppearanceSettings.ditherConfig,
      updatedAt: studioAppearanceSettings.updatedAt,
    });

  return rows[0]!;
}

export async function upsertStudioQrConfigRow(input: {
  qrConfig: Record<string, unknown>;
  updatedByClerkUserId: string;
}): Promise<{ qrConfig: Record<string, unknown>; updatedAt: Date }> {
  const db = getDb();
  const now = new Date();
  const rows = await db
    .insert(studioAppearanceSettings)
    .values({
      id: STUDIO_SINGLETON_ID,
      qrConfig: input.qrConfig,
      updatedByClerkUserId: input.updatedByClerkUserId,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: studioAppearanceSettings.id,
      set: {
        qrConfig: input.qrConfig,
        updatedByClerkUserId: input.updatedByClerkUserId,
        updatedAt: now,
      },
    })
    .returning({
      qrConfig: studioAppearanceSettings.qrConfig,
      updatedAt: studioAppearanceSettings.updatedAt,
    });

  return rows[0]!;
}
