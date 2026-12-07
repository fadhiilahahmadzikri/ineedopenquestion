import { z } from 'zod';

const createDiscordDestinationSchema = z.strictObject({
  name: z.string().trim().min(1).max(80),
  platform: z.literal('discord_webhook'),
  webhookUrl: z.url(),
  username: z.string().trim().min(1).max(80).optional(),
});

const createTelegramDestinationSchema = z.strictObject({
  name: z.string().trim().min(1).max(80),
  platform: z.literal('telegram_bot'),
  botToken: z.string().trim().regex(/^\d+:[A-Za-z0-9_-]{20,}$/, 'Invalid Telegram bot token.'),
  chatId: z.string().trim().regex(/^(-?\d+|@[a-zA-Z0-9_]{5,})$/, 'Invalid Telegram chat ID.'),
  threadId: z.number().int().positive().optional(),
});

const createGenericDestinationSchema = z.strictObject({
  name: z.string().trim().min(1).max(80),
  platform: z.literal('generic_webhook'),
  url: z.url(),
  authHeader: z.string().trim().min(1).max(500).optional(),
});

export const createDestinationSchema = z.discriminatedUnion('platform', [
  createDiscordDestinationSchema,
  createTelegramDestinationSchema,
  createGenericDestinationSchema,
]);

export type CreateDestinationInput = z.infer<typeof createDestinationSchema>;

export const updateDestinationSchema = z.strictObject({
  isEnabled: z.boolean(),
});

export const discoverTelegramSchema = z.strictObject({
  botToken: z.string().trim().regex(/^\d+:[A-Za-z0-9_-]{20,}$/, 'Invalid Telegram bot token.'),
});

export const runArchiveBatchSchema = z
  .strictObject({
    interviewId: z.uuid().optional(),
    interviewIds: z.array(z.uuid()).max(50).optional(),
    destinationIds: z.array(z.uuid()).min(1).max(10),
    includeAbandoned: z.boolean().default(false),
    includeInProgress: z.boolean().default(false),
    includeSuperseded: z.boolean().default(false),
    deleteAfterSend: z.boolean().default(true),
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
