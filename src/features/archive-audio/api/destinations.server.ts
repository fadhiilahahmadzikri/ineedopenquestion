import 'server-only';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { decryptArchiveSecret, encryptArchiveSecret } from '@/shared/lib/crypto';
import {
  archiveDestinations,
  getDb,
  interviewArchiveDestinations,
  interviews,
} from '@/shared/lib/db';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import type { ArchiveDestinationConfig, MaskedDestination } from '../model/types';
import type { CreateDestinationInput } from './contracts';
import { createArchiveTransport } from './transports/transport-factory';
import {
  assertSafeExternalUrl,
  maskDiscordWebhookUrl,
  maskGenericWebhookUrl,
  maskGoogleDriveTarget,
  maskTelegramTarget,
  parseDiscordWebhookUrl,
} from './url-guard.server';

export interface DecryptedDestination {
  id: string;
  tenantId?: string;
  name: string;
  config: ArchiveDestinationConfig;
  isEnabled: boolean;
}

function buildDestinationFilter(tenantId: string | undefined, destinationId: string) {
  return tenantId
    ? and(eq(archiveDestinations.tenantId, tenantId), eq(archiveDestinations.id, destinationId))
    : eq(archiveDestinations.id, destinationId);
}

/**
 * Resolves the authoritative owning tenant for a batch/action across one or more destinations.
 * Rejects missing destinations or mixed-tenant selections.
 */
export async function resolveDestinationsOwnerTenantId(
  destinationIds: string[],
): Promise<Result<string, AppError>> {
  const uniqueIds = [...new Set(destinationIds)];
  if (uniqueIds.length === 0) {
    return err(appError(ERROR_CODES.VALIDATION_ERROR, 'Pilih minimal 1 saluran webhook.', 400));
  }

  const db = getDb();
  const rows = await db
    .select({ id: archiveDestinations.id, tenantId: archiveDestinations.tenantId })
    .from(archiveDestinations)
    .where(inArray(archiveDestinations.id, uniqueIds));

  if (rows.length !== uniqueIds.length) {
    return err(appError(ERROR_CODES.VALIDATION_ERROR, 'Destination not found.', 404));
  }

  const tenantIds = new Set(rows.map((r) => r.tenantId));
  if (tenantIds.size !== 1) {
    return err(
      appError(
        ERROR_CODES.VALIDATION_ERROR,
        'Saluran tujuan harus berasal dari organisasi yang sama.',
        400,
      ),
    );
  }

  return ok(rows[0]!.tenantId);
}

function isDestinationCredentialHealthy(encryptedConfig: string): boolean {
  try {
    decryptArchiveSecret(encryptedConfig);
    return true;
  } catch {
    return false;
  }
}

function mapMasked(row: typeof archiveDestinations.$inferSelect): MaskedDestination {
  return {
    id: row.id,
    name: row.name,
    platform: row.platform,
    maskedTarget: row.maskedTarget,
    isEnabled: row.isEnabled,
    credentialHealthy: isDestinationCredentialHealthy(row.encryptedConfig),
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listMaskedDestinations(tenantId: string): Promise<MaskedDestination[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(archiveDestinations)
    .where(eq(archiveDestinations.tenantId, tenantId))
    .orderBy(asc(archiveDestinations.createdAt));

  return rows.map(mapMasked);
}

function parseDestinationConfig(
  row: Pick<typeof archiveDestinations.$inferSelect, 'name' | 'platform' | 'encryptedConfig'>,
): ArchiveDestinationConfig {
  try {
    return JSON.parse(decryptArchiveSecret(row.encryptedConfig)) as ArchiveDestinationConfig;
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'decrypt error';
    throw new Error(
      `Gagal mendekripsi kredensial saluran arsip "${row.name}" (${row.platform}). Pastikan SESSION_TOKEN_PEPPER sama dengan database asal atau hubungkan ulang saluran ini (${detail}).`,
    );
  }
}

export async function listDecryptedDestinationsByIds(
  ids: string[],
  tenantId?: string,
): Promise<DecryptedDestination[]> {
  if (ids.length === 0) return [];
  const db = getDb();
  const conds = [inArray(archiveDestinations.id, ids)];
  if (tenantId) {
    conds.push(eq(archiveDestinations.tenantId, tenantId));
  }
  const rows = await db
    .select()
    .from(archiveDestinations)
    .where(and(...conds));

  return rows.map((row) => ({
    id: row.id,
    tenantId: row.tenantId,
    name: row.name,
    config: parseDestinationConfig(row),
    isEnabled: row.isEnabled,
  }));
}

async function prepareDestinationPayload(input: CreateDestinationInput): Promise<
  Result<{ config: ArchiveDestinationConfig; maskedTarget: string }, AppError>
> {
  if (input.platform === 'discord_webhook') {
    const parsed = parseDiscordWebhookUrl(input.webhookUrl);
    if (!parsed.ok) return parsed;
    const safeRes = await assertSafeExternalUrl(parsed.value.toString());
    if (!safeRes.ok) return safeRes;

    return ok({
      config: {
        platform: 'discord_webhook',
        webhookUrl: safeRes.value.toString(),
        ...(input.username ? { username: input.username } : {}),
      },
      maskedTarget: maskDiscordWebhookUrl(safeRes.value),
    });
  }

  if (input.platform === 'telegram_bot') {
    return ok({
      config: {
        platform: 'telegram_bot',
        botToken: input.botToken,
        chatId: input.chatId,
        ...(input.threadId ? { threadId: input.threadId } : {}),
      },
      maskedTarget: maskTelegramTarget(input.chatId, input.threadId),
    });
  }

  const safeGeneric = await assertSafeExternalUrl(input.url);
  if (!safeGeneric.ok) return safeGeneric;

  return ok({
    config: {
      platform: 'generic_webhook',
      url: safeGeneric.value.toString(),
      ...(input.authHeader ? { authHeader: input.authHeader } : {}),
    },
    maskedTarget: maskGenericWebhookUrl(safeGeneric.value),
  });
}

export async function createDestinationUseCase(
  tenantId: string,
  adminUserId: string,
  input: CreateDestinationInput,
): Promise<Result<MaskedDestination, AppError>> {
  const prepared = await prepareDestinationPayload(input);
  if (!prepared.ok) return prepared;

  const encryptedConfig = encryptArchiveSecret(JSON.stringify(prepared.value.config));
  const db = getDb();
  const [created] = await db
    .insert(archiveDestinations)
    .values({
      tenantId,
      name: input.name,
      platform: input.platform,
      encryptedConfig,
      maskedTarget: prepared.value.maskedTarget,
      isEnabled: true,
      createdBy: null,
      createdByClerkUserId: adminUserId,
    })
    .returning();

  if (!created) {
    return err(appError(ERROR_CODES.INTERNAL_ERROR, 'Failed to create destination.', 500));
  }
  return ok(mapMasked(created));
}

export async function upsertGoogleDriveDestinationUseCase(input: {
  tenantId: string;
  adminUserId: string;
  name: string;
  folderName: string;
  folderId: string;
  refreshToken: string;
  accountEmail?: string;
  reconnectDestinationId?: string;
}): Promise<Result<MaskedDestination, AppError>> {
  const config: ArchiveDestinationConfig = {
    platform: 'google_drive',
    refreshToken: input.refreshToken,
    folderId: input.folderId,
    folderName: input.folderName,
    ...(input.accountEmail ? { accountEmail: input.accountEmail } : {}),
  };
  const encryptedConfig = encryptArchiveSecret(JSON.stringify(config));
  const maskedTarget = maskGoogleDriveTarget(input.folderName, input.accountEmail);
  const db = getDb();

  if (input.reconnectDestinationId) {
    const existingRows = await listDecryptedDestinationsByIds(
      [input.reconnectDestinationId],
      input.tenantId,
    );
    const prev = existingRows[0];
    if (!prev || prev.config.platform !== 'google_drive') {
      return err(
        appError(ERROR_CODES.VALIDATION_ERROR, 'Saluran Google Drive tidak ditemukan.', 404),
      );
    }
    const nextConfig: ArchiveDestinationConfig = {
      platform: 'google_drive',
      refreshToken: input.refreshToken,
      folderId: input.folderId || prev.config.folderId,
      folderName: input.folderName || prev.config.folderName,
      accountEmail: input.accountEmail ?? prev.config.accountEmail,
    };
    const [updated] = await db
      .update(archiveDestinations)
      .set({
        encryptedConfig: encryptArchiveSecret(JSON.stringify(nextConfig)),
        maskedTarget: maskGoogleDriveTarget(nextConfig.folderName, nextConfig.accountEmail),
        isEnabled: true,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(archiveDestinations.tenantId, input.tenantId),
          eq(archiveDestinations.id, input.reconnectDestinationId),
        ),
      )
      .returning();

    if (!updated) {
      return err(appError(ERROR_CODES.INTERNAL_ERROR, 'Gagal memperbarui Google Drive.', 500));
    }
    return ok(mapMasked(updated));
  }

  const [created] = await db
    .insert(archiveDestinations)
    .values({
      tenantId: input.tenantId,
      name: input.name,
      platform: 'google_drive',
      encryptedConfig,
      maskedTarget,
      isEnabled: true,
      createdBy: null,
      createdByClerkUserId: input.adminUserId,
    })
    .returning();

  if (!created) {
    return err(appError(ERROR_CODES.INTERNAL_ERROR, 'Gagal menyimpan saluran Google Drive.', 500));
  }
  return ok(mapMasked(created));
}

export async function updateDestinationEnabledUseCase(
  tenantId: string | undefined,
  destinationId: string,
  isEnabled: boolean,
): Promise<Result<MaskedDestination, AppError>> {
  const db = getDb();
  const [updated] = await db
    .update(archiveDestinations)
    .set({ isEnabled, updatedAt: new Date() })
    .where(buildDestinationFilter(tenantId, destinationId))
    .returning();

  if (!updated) {
    return err(appError(ERROR_CODES.VALIDATION_ERROR, 'Destination not found.', 404));
  }
  return ok(mapMasked(updated));
}

export async function deleteDestinationUseCase(
  tenantId: string | undefined,
  destinationId: string,
): Promise<Result<void, AppError>> {
  const db = getDb();
  const deleted = await db
    .delete(archiveDestinations)
    .where(buildDestinationFilter(tenantId, destinationId))
    .returning({ id: archiveDestinations.id });

  if (deleted.length === 0) {
    return err(appError(ERROR_CODES.VALIDATION_ERROR, 'Destination not found.', 404));
  }
  return ok(undefined);
}

export async function testDestinationConnectionUseCase(
  tenantId: string | undefined,
  destinationId: string,
): Promise<Result<void, AppError>> {
  let items: DecryptedDestination[];
  try {
    items = await listDecryptedDestinationsByIds([destinationId], tenantId);
  } catch (error) {
    return err(
      appError(
        ERROR_CODES.INTERNAL_ERROR,
        error instanceof Error ? error.message : 'Failed to decrypt destination configuration.',
        500,
      ),
    );
  }
  const target = items[0];
  if (!target) {
    return err(appError(ERROR_CODES.VALIDATION_ERROR, 'Destination not found.', 404));
  }

  try {
    const transport = createArchiveTransport(target.config);
    await transport.sendTestPing();
    return ok(undefined);
  } catch (error) {
    return err(
      appError(
        ERROR_CODES.ARCHIVE_DELIVERY_FAILED,
        error instanceof Error ? error.message : 'Test webhook failed.',
        502,
      ),
    );
  }
}

export interface InterviewDestinationLink {
  interviewId: string;
  destinationId: string;
  isActive: boolean;
}

export async function listAllInterviewDestinationLinks(
  tenantId?: string,
): Promise<InterviewDestinationLink[]> {
  const db = getDb();
  const rows = tenantId
    ? await db
        .select({
          interviewId: interviewArchiveDestinations.interviewId,
          destinationId: interviewArchiveDestinations.destinationId,
          isActive: interviewArchiveDestinations.isActive,
        })
        .from(interviewArchiveDestinations)
        .innerJoin(
          archiveDestinations,
          eq(interviewArchiveDestinations.destinationId, archiveDestinations.id),
        )
        .where(eq(archiveDestinations.tenantId, tenantId))
    : await db.select().from(interviewArchiveDestinations);

  return rows.map((r) => ({
    interviewId: r.interviewId,
    destinationId: r.destinationId,
    isActive: r.isActive,
  }));
}

export async function replaceInterviewDestinationsUseCase(
  tenantId: string,
  interviewId: string,
  destinationIds: string[],
): Promise<Result<string[], AppError>> {
  const db = getDb();
  const requestedIds = [...new Set(destinationIds)];

  const [ownedInterview] = await db
    .select({ id: interviews.id })
    .from(interviews)
    .where(and(eq(interviews.id, interviewId), eq(interviews.tenantId, tenantId)))
    .limit(1);

  if (!ownedInterview) {
    return err(appError(ERROR_CODES.INTERVIEW_NOT_FOUND, 'Wawancara tidak ditemukan.', 404));
  }

  const ownedDestRows =
    requestedIds.length > 0
      ? await db
          .select({ id: archiveDestinations.id })
          .from(archiveDestinations)
          .where(
            and(
              eq(archiveDestinations.tenantId, tenantId),
              inArray(archiveDestinations.id, requestedIds),
            ),
          )
      : [];
  const uniqueIds = ownedDestRows.map((d) => d.id);

  await db.transaction(async (tx) => {
    await tx
      .delete(interviewArchiveDestinations)
      .where(eq(interviewArchiveDestinations.interviewId, interviewId));

    if (uniqueIds.length > 0) {
      await tx.insert(interviewArchiveDestinations).values(
        uniqueIds.map((destinationId) => ({
          interviewId,
          destinationId,
          isActive: true,
        })),
      );
    }
  });

  return ok(uniqueIds);
}

export async function toggleInterviewDestinationLinkUseCase(
  tenantId: string,
  interviewId: string,
  destinationId: string,
  isActive: boolean,
): Promise<Result<InterviewDestinationLink, AppError>> {
  const db = getDb();
  const [[ownedInterview], [ownedDest]] = await Promise.all([
    db
      .select({ id: interviews.id })
      .from(interviews)
      .where(and(eq(interviews.id, interviewId), eq(interviews.tenantId, tenantId)))
      .limit(1),
    db
      .select({ id: archiveDestinations.id })
      .from(archiveDestinations)
      .where(and(eq(archiveDestinations.id, destinationId), eq(archiveDestinations.tenantId, tenantId)))
      .limit(1),
  ]);

  if (!ownedInterview) {
    return err(appError(ERROR_CODES.INTERVIEW_NOT_FOUND, 'Wawancara tidak ditemukan.', 404));
  }
  if (!ownedDest) {
    return err(appError(ERROR_CODES.VALIDATION_ERROR, 'Saluran tujuan tidak ditemukan.', 404));
  }

  const now = new Date();
  await db
    .insert(interviewArchiveDestinations)
    .values({
      interviewId,
      destinationId,
      isActive,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [
        interviewArchiveDestinations.interviewId,
        interviewArchiveDestinations.destinationId,
      ],
      set: { isActive, updatedAt: now },
    });

  return ok({ interviewId, destinationId, isActive });
}
