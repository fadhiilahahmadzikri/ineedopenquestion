import 'server-only';
import { and, eq, inArray } from 'drizzle-orm';
import { encryptArchiveSecret } from '@/shared/lib/crypto';
import {
  archiveDestinations,
  getDb,
  interviewArchiveDestinations,
  interviews,
} from '@/shared/lib/db';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import type { ArchiveDestinationConfig, MaskedDestination } from '../model/types';
import type { UpdateDestinationInput } from './contracts';
import {
  buildDestinationFilter,
  mapMasked,
  parseDestinationConfig,
} from './destinations.server';
import {
  assertSafeExternalUrl,
  maskDiscordWebhookUrl,
  maskGenericWebhookUrl,
  maskGoogleDriveTarget,
  maskTelegramTarget,
  parseDiscordWebhookUrl,
} from './url-guard.server';

function hasConfigPatchFields(input: UpdateDestinationInput): boolean {
  return (
    input.webhookUrl !== undefined ||
    input.username !== undefined ||
    input.botToken !== undefined ||
    input.chatId !== undefined ||
    input.threadId !== undefined ||
    input.url !== undefined ||
    input.authHeader !== undefined ||
    input.folderName !== undefined
  );
}

async function mergeUpdatedConfig(
  prev: ArchiveDestinationConfig,
  prevMaskedTarget: string,
  input: UpdateDestinationInput,
): Promise<Result<{ config: ArchiveDestinationConfig; maskedTarget: string }, AppError>> {
  switch (prev.platform) {
    case 'discord_webhook': {
      let webhookUrl = prev.webhookUrl;
      let maskedTarget = prevMaskedTarget;
      if (input.webhookUrl !== undefined) {
        const parsed = parseDiscordWebhookUrl(input.webhookUrl);
        if (!parsed.ok) return parsed;
        const safeRes = await assertSafeExternalUrl(parsed.value.toString());
        if (!safeRes.ok) return safeRes;
        webhookUrl = safeRes.value.toString();
        maskedTarget = maskDiscordWebhookUrl(safeRes.value);
      }
      const nextUsername =
        input.username === undefined
          ? prev.username
          : input.username?.trim()
            ? input.username.trim()
            : undefined;
      return ok({
        config: {
          platform: 'discord_webhook',
          webhookUrl,
          ...(nextUsername ? { username: nextUsername } : {}),
        },
        maskedTarget,
      });
    }

    case 'telegram_bot': {
      const botToken = input.botToken ?? prev.botToken;
      const chatId = input.chatId ?? prev.chatId;
      const threadId =
        input.threadId === undefined ? prev.threadId : input.threadId === null ? undefined : input.threadId;
      return ok({
        config: {
          platform: 'telegram_bot',
          botToken,
          chatId,
          ...(threadId !== undefined ? { threadId } : {}),
        },
        maskedTarget: maskTelegramTarget(chatId, threadId),
      });
    }

    case 'generic_webhook': {
      let url = prev.url;
      let maskedTarget = prevMaskedTarget;
      if (input.url !== undefined) {
        const safeRes = await assertSafeExternalUrl(input.url);
        if (!safeRes.ok) return safeRes;
        url = safeRes.value.toString();
        maskedTarget = maskGenericWebhookUrl(safeRes.value);
      }
      const nextAuthHeader =
        input.authHeader === undefined
          ? prev.authHeader
          : input.authHeader?.trim()
            ? input.authHeader.trim()
            : undefined;
      return ok({
        config: {
          platform: 'generic_webhook',
          url,
          ...(nextAuthHeader ? { authHeader: nextAuthHeader } : {}),
        },
        maskedTarget,
      });
    }

    case 'google_drive': {
      const folderName = input.folderName ?? prev.folderName;
      const folderChanged = input.folderName !== undefined && input.folderName !== prev.folderName;
      return ok({
        config: {
          platform: 'google_drive',
          refreshToken: prev.refreshToken,
          folderId: folderChanged ? '' : prev.folderId,
          folderName,
          ...(prev.accountEmail ? { accountEmail: prev.accountEmail } : {}),
        },
        maskedTarget: maskGoogleDriveTarget(folderName, prev.accountEmail),
      });
    }
  }
}

export async function updateDestinationDetailsUseCase(
  tenantId: string | undefined,
  destinationId: string,
  input: UpdateDestinationInput,
): Promise<Result<MaskedDestination, AppError>> {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(archiveDestinations)
    .where(buildDestinationFilter(tenantId, destinationId))
    .limit(1);

  if (!existing) {
    return err(appError(ERROR_CODES.VALIDATION_ERROR, 'Destination not found.', 404));
  }

  let encryptedConfig = existing.encryptedConfig;
  let maskedTarget = existing.maskedTarget;

  if (hasConfigPatchFields(input)) {
    let prevConfig: ArchiveDestinationConfig;
    try {
      prevConfig = parseDestinationConfig(existing);
    } catch (error) {
      return err(
        appError(
          ERROR_CODES.INTERNAL_ERROR,
          error instanceof Error ? error.message : 'Failed to decrypt destination configuration.',
          500,
        ),
      );
    }

    const merged = await mergeUpdatedConfig(prevConfig, existing.maskedTarget, input);
    if (!merged.ok) return merged;
    encryptedConfig = encryptArchiveSecret(JSON.stringify(merged.value.config));
    maskedTarget = merged.value.maskedTarget;
  }

  const ownedInterviewIds =
    input.interviewIds !== undefined && input.interviewIds.length > 0
      ? (
          await db
            .select({ id: interviews.id })
            .from(interviews)
            .where(
              and(
                eq(interviews.tenantId, existing.tenantId),
                inArray(interviews.id, [...new Set(input.interviewIds)]),
              ),
            )
        ).map((row) => row.id)
      : [];

  const updated = await db.transaction(async (tx) => {
    if (input.interviewIds !== undefined) {
      await tx
        .delete(interviewArchiveDestinations)
        .where(eq(interviewArchiveDestinations.destinationId, existing.id));

      if (ownedInterviewIds.length > 0) {
        await tx.insert(interviewArchiveDestinations).values(
          ownedInterviewIds.map((interviewId) => ({
            interviewId,
            destinationId: existing.id,
            isActive: true,
          })),
        );
      }
    }

    const [row] = await tx
      .update(archiveDestinations)
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.isEnabled !== undefined ? { isEnabled: input.isEnabled } : {}),
        ...(hasConfigPatchFields(input) ? { encryptedConfig, maskedTarget } : {}),
        updatedAt: new Date(),
      })
      .where(eq(archiveDestinations.id, existing.id))
      .returning();

    return row;
  });

  if (!updated) {
    return err(appError(ERROR_CODES.VALIDATION_ERROR, 'Destination not found.', 404));
  }

  return ok(mapMasked(updated));
}
