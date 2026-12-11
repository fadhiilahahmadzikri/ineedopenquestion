import type { CreateDestinationInput, UpdateDestinationInput } from '../api/contracts';
import type { ArchivePlatform } from './types';

export const DESTINATION_PLATFORM_OPTIONS: Array<{
  id: ArchivePlatform;
  title: string;
  description: string;
}> = [
  {
    id: 'discord_webhook',
    title: 'Discord Webhook',
    description: 'Kirim paket ZIP rekaman & ringkasan jawaban ke channel Discord.',
  },
  {
    id: 'telegram_bot',
    title: 'Bot Telegram',
    description: 'Kirim dokumen arsip via bot ke grup, topik forum, atau chat pribadi.',
  },
  {
    id: 'generic_webhook',
    title: 'Webhook Custom',
    description: 'Kirim request HTTP multipart ke server atau aplikasi Anda sendiri.',
  },
  {
    id: 'google_drive',
    title: 'Google Drive',
    description: 'Simpan arsip ZIP & audio ke folder Google Drive Anda via Google OAuth.',
  },
];

export interface DestinationDialogFieldValues {
  platform: ArchivePlatform;
  name: string;
  discordUrl: string;
  discordUsername: string;
  telegramToken: string;
  telegramChatId: string;
  telegramThreadId: string;
  genericUrl: string;
  genericAuthHeader: string;
  driveFolderName: string;
  interviewIds: string[];
}

export function buildCreateDestinationPayload(
  values: DestinationDialogFieldValues,
): CreateDestinationInput {
  const scopeField =
    values.interviewIds.length > 0 ? { interviewIds: values.interviewIds } : {};

  if (values.platform === 'discord_webhook') {
    const username = values.discordUsername.trim();
    return {
      platform: 'discord_webhook',
      name: values.name.trim(),
      webhookUrl: values.discordUrl.trim(),
      ...(username ? { username } : {}),
      ...scopeField,
    };
  }

  if (values.platform === 'telegram_bot') {
    const threadId = values.telegramThreadId.trim()
      ? Number.parseInt(values.telegramThreadId.trim(), 10)
      : undefined;
    return {
      platform: 'telegram_bot',
      name: values.name.trim(),
      botToken: values.telegramToken.trim(),
      chatId: values.telegramChatId.trim(),
      ...(threadId && Number.isFinite(threadId) ? { threadId } : {}),
      ...scopeField,
    };
  }

  const authHeader = values.genericAuthHeader.trim();
  return {
    platform: 'generic_webhook',
    name: values.name.trim(),
    url: values.genericUrl.trim(),
    ...(authHeader ? { authHeader } : {}),
    ...scopeField,
  };
}

export function buildUpdateDestinationPayload(
  values: DestinationDialogFieldValues,
): UpdateDestinationInput {
  const base: UpdateDestinationInput = {
    name: values.name.trim(),
    interviewIds: values.interviewIds,
  };

  if (values.platform === 'discord_webhook') {
    const webhookUrl = values.discordUrl.trim();
    const username = values.discordUsername.trim();
    return {
      ...base,
      ...(webhookUrl ? { webhookUrl } : {}),
      username: username || null,
    };
  }

  if (values.platform === 'telegram_bot') {
    const botToken = values.telegramToken.trim();
    const threadRaw = values.telegramThreadId.trim();
    const parsedThread = threadRaw ? Number.parseInt(threadRaw, 10) : null;
    return {
      ...base,
      ...(botToken ? { botToken } : {}),
      chatId: values.telegramChatId.trim(),
      threadId: parsedThread && Number.isFinite(parsedThread) ? parsedThread : null,
    };
  }

  if (values.platform === 'generic_webhook') {
    const url = values.genericUrl.trim();
    const authHeader = values.genericAuthHeader.trim();
    return {
      ...base,
      ...(url ? { url } : {}),
      ...(authHeader ? { authHeader } : {}),
    };
  }

  return {
    ...base,
    folderName: values.driveFolderName.trim(),
  };
}
