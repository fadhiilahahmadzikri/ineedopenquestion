import { z } from 'zod';
import { storageProviderSchema } from '@/shared/api';
import { createZodValidationPipeline } from '@/shared/model';
import { parsePublicHttpsUrl } from '@/shared/lib/url';
import { parseDiscordWebhookUrl } from '../lib/url-validation';

/** Canonical anti-bloat & DB bounds for webhook/archive destinations (SSOT). */
export const ARCHIVE_FIELD_LIMITS = {
  NAME_MIN: 1,
  NAME_MAX: 80,
  USERNAME_MAX: 80,
  WEBHOOK_URL_MAX: 1000,
  AUTH_HEADER_MAX: 500,
  FOLDER_NAME_MIN: 1,
  FOLDER_NAME_MAX: 120,
  TELEGRAM_BOT_TOKEN_MAX: 160,
  TELEGRAM_CHAT_ID_MAX: 64,
} as const;

const TELEGRAM_BOT_TOKEN_REGEX = /^\d+:[A-Za-z0-9_-]{20,}$/;
const TELEGRAM_CHAT_ID_REGEX = /^(-?\d+|@[a-zA-Z0-9_]{5,})$/;

const destinationNameSchema = z
  .string()
  .trim()
  .min(ARCHIVE_FIELD_LIMITS.NAME_MIN, 'Label saluran wajib diisi.')
  .max(
    ARCHIVE_FIELD_LIMITS.NAME_MAX,
    `Label saluran maksimal ${ARCHIVE_FIELD_LIMITS.NAME_MAX} karakter.`,
  );

const discordWebhookUrlSchema = z
  .string()
  .trim()
  .min(1, 'Alamat webhook Discord wajib diisi.')
  .max(
    ARCHIVE_FIELD_LIMITS.WEBHOOK_URL_MAX,
    `Alamat URL maksimal ${ARCHIVE_FIELD_LIMITS.WEBHOOK_URL_MAX} karakter.`,
  )
  .superRefine((val, ctx) => {
    const res = parseDiscordWebhookUrl(val);
    if (!res.ok) {
      ctx.addIssue({
        code: 'custom',
        message: 'URL harus memakai format https://discord.com/api/webhooks/...',
      });
    }
  });

const genericWebhookUrlSchema = z
  .string()
  .trim()
  .min(1, 'Alamat Endpoint Webhook wajib diisi.')
  .max(
    ARCHIVE_FIELD_LIMITS.WEBHOOK_URL_MAX,
    `Alamat URL maksimal ${ARCHIVE_FIELD_LIMITS.WEBHOOK_URL_MAX} karakter.`,
  )
  .superRefine((val, ctx) => {
    const res = parsePublicHttpsUrl(val);
    if (!res.ok) {
      ctx.addIssue({
        code: 'custom',
        message: 'URL harus diawali https:// dengan alamat domain publik yang valid.',
      });
    }
  });

export const telegramBotTokenSchema = z
  .string()
  .trim()
  .min(1, 'Token Bot Telegram wajib diisi.')
  .max(
    ARCHIVE_FIELD_LIMITS.TELEGRAM_BOT_TOKEN_MAX,
    `Token Bot maksimal ${ARCHIVE_FIELD_LIMITS.TELEGRAM_BOT_TOKEN_MAX} karakter.`,
  )
  .regex(
    TELEGRAM_BOT_TOKEN_REGEX,
    'Format Token Bot Telegram tidak valid (contoh: 123456789:AAH...).',
  );

export const telegramChatIdSchema = z
  .string()
  .trim()
  .min(1, 'ID Chat atau Grup Telegram wajib diisi.')
  .max(
    ARCHIVE_FIELD_LIMITS.TELEGRAM_CHAT_ID_MAX,
    `ID Chat maksimal ${ARCHIVE_FIELD_LIMITS.TELEGRAM_CHAT_ID_MAX} karakter.`,
  )
  .regex(
    TELEGRAM_CHAT_ID_REGEX,
    'ID Chat tidak valid (gunakan angka seperti -1001234567890 atau @username).',
  );

const optionalInterviewIdsSchema = z.array(z.uuid()).max(200).optional();

const createDiscordDestinationSchema = z.strictObject({
  name: destinationNameSchema,
  platform: z.literal('discord_webhook'),
  webhookUrl: discordWebhookUrlSchema,
  username: z
    .string()
    .trim()
    .min(1)
    .max(
      ARCHIVE_FIELD_LIMITS.USERNAME_MAX,
      `Nama bot maksimal ${ARCHIVE_FIELD_LIMITS.USERNAME_MAX} karakter.`,
    )
    .optional(),
  interviewIds: optionalInterviewIdsSchema,
});

const createTelegramDestinationSchema = z.strictObject({
  name: destinationNameSchema,
  platform: z.literal('telegram_bot'),
  botToken: telegramBotTokenSchema,
  chatId: telegramChatIdSchema,
  threadId: z.number().int('ID topik harus bilangan bulat.').positive().optional(),
  interviewIds: optionalInterviewIdsSchema,
});

const createGenericDestinationSchema = z.strictObject({
  name: destinationNameSchema,
  platform: z.literal('generic_webhook'),
  url: genericWebhookUrlSchema,
  authHeader: z
    .string()
    .trim()
    .min(1)
    .max(
      ARCHIVE_FIELD_LIMITS.AUTH_HEADER_MAX,
      `Header auth maksimal ${ARCHIVE_FIELD_LIMITS.AUTH_HEADER_MAX} karakter.`,
    )
    .optional(),
  interviewIds: optionalInterviewIdsSchema,
});

export const createDestinationSchema = z.discriminatedUnion('platform', [
  createDiscordDestinationSchema,
  createTelegramDestinationSchema,
  createGenericDestinationSchema,
]);

export type CreateDestinationInput = z.infer<typeof createDestinationSchema>;

const telegramThreadIdStringSchema = z
  .string()
  .trim()
  .superRefine((val, ctx) => {
    if (!val) return;
    if (!/^\d+$/.test(val)) {
      ctx.addIssue({
        code: 'custom',
        message: 'ID topik forum harus berupa bilangan bulat positif.',
      });
      return;
    }
    const n = Number(val);
    if (!Number.isSafeInteger(n) || n <= 0) {
      ctx.addIssue({
        code: 'custom',
        message: 'ID topik forum harus lebih besar dari 0.',
      });
    }
  });

const googleDriveFolderNameSchema = z
  .string()
  .trim()
  .min(ARCHIVE_FIELD_LIMITS.FOLDER_NAME_MIN, 'Nama folder tujuan Google Drive wajib diisi.')
  .max(
    ARCHIVE_FIELD_LIMITS.FOLDER_NAME_MAX,
    `Nama folder maksimal ${ARCHIVE_FIELD_LIMITS.FOLDER_NAME_MAX} karakter.`,
  )
  .refine((val) => !/[\\/]/.test(val), {
    message: 'Nama folder tidak boleh mengandung garis miring (/ atau \\).',
  });

const optionalUsernameSchema = z
  .string()
  .trim()
  .max(
    ARCHIVE_FIELD_LIMITS.USERNAME_MAX,
    `Nama bot maksimal ${ARCHIVE_FIELD_LIMITS.USERNAME_MAX} karakter.`,
  );

const optionalAuthHeaderSchema = z
  .string()
  .trim()
  .max(
    ARCHIVE_FIELD_LIMITS.AUTH_HEADER_MAX,
    `Header auth maksimal ${ARCHIVE_FIELD_LIMITS.AUTH_HEADER_MAX} karakter.`,
  );

export const updateDestinationSchema = z
  .strictObject({
    isEnabled: z.boolean().optional(),
    name: destinationNameSchema.optional(),
    webhookUrl: discordWebhookUrlSchema.optional(),
    username: optionalUsernameSchema.nullable().optional(),
    botToken: telegramBotTokenSchema.optional(),
    chatId: telegramChatIdSchema.optional(),
    threadId: z.number().int('ID topik harus bilangan bulat.').positive().nullable().optional(),
    url: genericWebhookUrlSchema.optional(),
    authHeader: optionalAuthHeaderSchema.nullable().optional(),
    folderName: googleDriveFolderNameSchema.optional(),
    interviewIds: optionalInterviewIdsSchema,
  })
  .refine((val) => Object.values(val).some((entry) => entry !== undefined), {
    message: 'Minimal satu perubahan saluran wajib dikirim.',
  });

export type UpdateDestinationInput = z.infer<typeof updateDestinationSchema>;

export const discoverTelegramSchema = z.strictObject({
  botToken: telegramBotTokenSchema,
});

export const runArchiveBatchSchema = z
  .strictObject({
    interviewId: z.uuid().optional(),
    interviewIds: z.array(z.uuid()).max(50).optional(),
    destinationIds: z.array(z.uuid()).min(1, 'Pilih minimal 1 saluran webhook yang aktif.').max(10),
    includeAbandoned: z.boolean().default(false),
    includeInProgress: z.boolean().default(false),
    includeSuperseded: z.boolean().default(false),
    deleteAfterSend: z.boolean().default(true),
    async: z.boolean().optional(),
  })
  .refine((data) => !(data.includeInProgress && data.deleteAfterSend), {
    message: 'Sesi yang masih berlangsung tidak boleh dihapus dari penyimpanan.',
    path: ['includeInProgress'],
  });

export type RunArchiveBatchInput = z.infer<typeof runArchiveBatchSchema>;

export const purgeBackedUpSessionsSchema = z.strictObject({
  confirm: z.literal(true, {
    error: 'Centang konfirmasi penghapusan permanen terlebih dahulu.',
  }),
  interviewIds: z.array(z.uuid()).max(50).optional(),
  olderThanDays: z.number().int().min(0).max(3650).optional(),
});

export type PurgeBackedUpSessionsInput = z.infer<typeof purgeBackedUpSessionsSchema>;

export const purgeArchiveMediaSchema = z.strictObject({
  provider: storageProviderSchema,
  mediaCategory: z.enum(['audio', 'selfie']),
});

export type PurgeArchiveMediaInput = z.infer<typeof purgeArchiveMediaSchema>;

/** Client form schema covering all 4 destination platforms (including Google Drive OAuth setup). */
export const destinationFormSchema = z.discriminatedUnion('platform', [
  z.object({
    platform: z.literal('discord_webhook'),
    name: destinationNameSchema,
    webhookUrl: discordWebhookUrlSchema,
    username: optionalUsernameSchema,
  }),
  z.object({
    platform: z.literal('telegram_bot'),
    name: destinationNameSchema,
    botToken: telegramBotTokenSchema,
    chatId: telegramChatIdSchema,
    threadId: telegramThreadIdStringSchema,
  }),
  z.object({
    platform: z.literal('generic_webhook'),
    name: destinationNameSchema,
    url: genericWebhookUrlSchema,
    authHeader: optionalAuthHeaderSchema,
  }),
  z.object({
    platform: z.literal('google_drive'),
    name: destinationNameSchema,
    folderName: googleDriveFolderNameSchema,
  }),
]);

export type DestinationFormInput = z.infer<typeof destinationFormSchema>;

/** Edit modal schema: secrets remain optional unless the admin supplies a new credential. */
export const destinationEditFormSchema = z.discriminatedUnion('platform', [
  z.object({
    platform: z.literal('discord_webhook'),
    name: destinationNameSchema,
    webhookUrl: z.union([z.literal(''), discordWebhookUrlSchema]),
    username: optionalUsernameSchema,
  }),
  z.object({
    platform: z.literal('telegram_bot'),
    name: destinationNameSchema,
    botToken: z.union([z.literal(''), telegramBotTokenSchema]),
    chatId: telegramChatIdSchema,
    threadId: telegramThreadIdStringSchema,
  }),
  z.object({
    platform: z.literal('generic_webhook'),
    name: destinationNameSchema,
    url: z.union([z.literal(''), genericWebhookUrlSchema]),
    authHeader: optionalAuthHeaderSchema,
  }),
  z.object({
    platform: z.literal('google_drive'),
    name: destinationNameSchema,
    folderName: googleDriveFolderNameSchema,
  }),
]);

export type DestinationEditFormInput = z.infer<typeof destinationEditFormSchema>;

export const destinationFormPipeline = createZodValidationPipeline(destinationFormSchema);
export const destinationEditFormPipeline = createZodValidationPipeline(destinationEditFormSchema);
export const telegramDiscoverPipeline = createZodValidationPipeline(discoverTelegramSchema);
export const archiveBatchPipeline = createZodValidationPipeline(runArchiveBatchSchema);
