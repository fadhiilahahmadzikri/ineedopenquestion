import 'server-only';
import { z } from 'zod';

const serverEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  SUPABASE_SECRET_KEY: z.string().min(1),
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string().min(1).optional(),
  CLERK_SECRET_KEY: z.string().min(1).optional(),
  PLATFORM_ADMIN_USER_IDS: z.string().optional(),
  PLATFORM_ADMIN_EMAILS: z.string().optional(),
  LEGACY_WORKSPACE_OWNER_EMAILS: z.string().optional(),
  DATABASE_URL: z.string().min(1),
  DATABASE_DIRECT_URL: z.string().min(1).optional(),
  APP_ORIGIN: z.url(),
  SESSION_TOKEN_PEPPER: z.string().min(32),
  CRON_SECRET: z.string().min(16),
  STT_PROVIDER: z.enum(['none', 'groq', 'claude_ws', 'deepgram', 'openai']).default('none'),
  STT_API_KEY: z.string().optional(),
  GROQ_API_KEY: z.string().optional(),
  GROQ_STT_MODEL: z.enum(['whisper-large-v3', 'whisper-large-v3-turbo']).default('whisper-large-v3'),
  GROQ_RPM_LIMIT: z.coerce.number().int().positive().default(20),
  GROQ_RPD_LIMIT: z.coerce.number().int().positive().default(2000),
  GROQ_ASH_LIMIT: z.coerce.number().int().positive().default(7200),
  GROQ_ASD_LIMIT: z.coerce.number().int().positive().default(28800),
  GROQ_HEADROOM_PCT: z.coerce.number().min(0).max(50).default(15),
  CLAUDE_ORGANIZATION_UUID: z.uuid().optional(),
  CLAUDE_COOKIE: z.string().optional(),
  CLAUDE_USER_AGENT: z
    .string()
    .default(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36',
    ),
  CLAUDE_LANGUAGE: z.string().default('id-ID'),
  CLAUDE_STT_PROVIDER: z.string().default('deepgram-nova3'),
  CLAUDE_ENDPOINTING_MS: z.coerce.number().int().min(100).max(5000).default(300),
  CLAUDE_UTTERANCE_END_MS: z.coerce.number().int().min(200).max(10000).default(1000),
  NEXT_PUBLIC_ENABLE_VOICE_LAB: z.enum(['0', '1']).default('0'),
  NEXT_PUBLIC_ENABLE_LIVE_STT: z.enum(['0', '1']).default('0'),
  NEXT_PUBLIC_E2E: z.enum(['0', '1']).default('0'),
  SENTRY_DSN: z.string().optional(),
  ALERT_WEBHOOK_URL: z.url().optional(),
  ARCHIVE_DISCORD_WEBHOOK_URL: z.url().optional(),
  ARCHIVE_TELEGRAM_BOT_TOKEN: z.string().optional(),
  GOOGLE_OAUTH_CLIENT_ID: z.string().optional(),
  GOOGLE_OAUTH_CLIENT_SECRET: z.string().optional(),
  BACKUP_REPORT_SECRET: z.string().min(16).optional(),
  GITHUB_BACKUP_DISPATCH_TOKEN: z.string().min(1).optional(),
  GITHUB_BACKUP_WORKFLOW_REPO: z.string().min(3).default('fadhiilahahmadzikri/ineedopenquestion'),
  NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION: z.string().trim().min(1).optional(),
  R2_ACCOUNT_ID: z.string().trim().min(1).optional(),
  R2_ACCESS_KEY_ID: z.string().trim().min(1).optional(),
  R2_SECRET_ACCESS_KEY: z.string().trim().min(1).optional(),
  R2_BUCKET_AUDIO: z.string().trim().min(1).optional(),
  R2_BUCKET_IMAGES: z.string().trim().min(1).optional(),
  SHARE_EMAIL_MODE: z.enum(['provider', 'noop']).default('provider'),
  EMAIL_PROVIDER_API_KEY: z.string().trim().min(1).optional(),
  EMAIL_FROM: z.string().trim().min(1).default('open-question <noreply@openquestion.my.id>'),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedServerEnv: ServerEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (cachedServerEnv) return cachedServerEnv;
  cachedServerEnv = serverEnvSchema.parse({
    ...process.env,
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || undefined,
    CLERK_SECRET_KEY: process.env.CLERK_SECRET_KEY || undefined,
    PLATFORM_ADMIN_USER_IDS: process.env.PLATFORM_ADMIN_USER_IDS || undefined,
    PLATFORM_ADMIN_EMAILS: process.env.PLATFORM_ADMIN_EMAILS || undefined,
    LEGACY_WORKSPACE_OWNER_EMAILS: process.env.LEGACY_WORKSPACE_OWNER_EMAILS || undefined,
    STT_API_KEY: process.env.STT_API_KEY || undefined,
    GROQ_API_KEY: process.env.GROQ_API_KEY || undefined,
    CLAUDE_ORGANIZATION_UUID: process.env.CLAUDE_ORGANIZATION_UUID || undefined,
    CLAUDE_COOKIE: process.env.CLAUDE_COOKIE || undefined,
    DATABASE_DIRECT_URL: process.env.DATABASE_DIRECT_URL || undefined,
    SENTRY_DSN: process.env.SENTRY_DSN || undefined,
    ALERT_WEBHOOK_URL: process.env.ALERT_WEBHOOK_URL || undefined,
    ARCHIVE_DISCORD_WEBHOOK_URL: process.env.ARCHIVE_DISCORD_WEBHOOK_URL || undefined,
    ARCHIVE_TELEGRAM_BOT_TOKEN: process.env.ARCHIVE_TELEGRAM_BOT_TOKEN || undefined,
    GOOGLE_OAUTH_CLIENT_ID: process.env.GOOGLE_OAUTH_CLIENT_ID || undefined,
    GOOGLE_OAUTH_CLIENT_SECRET: process.env.GOOGLE_OAUTH_CLIENT_SECRET || undefined,
    BACKUP_REPORT_SECRET: process.env.BACKUP_REPORT_SECRET || undefined,
    GITHUB_BACKUP_DISPATCH_TOKEN: process.env.GITHUB_BACKUP_DISPATCH_TOKEN || undefined,
    NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION:
      process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined,
    R2_ACCOUNT_ID: process.env.R2_ACCOUNT_ID || undefined,
    R2_ACCESS_KEY_ID: process.env.R2_ACCESS_KEY_ID || undefined,
    R2_SECRET_ACCESS_KEY: process.env.R2_SECRET_ACCESS_KEY || undefined,
    R2_BUCKET_AUDIO: process.env.R2_BUCKET_AUDIO || undefined,
    R2_BUCKET_IMAGES: process.env.R2_BUCKET_IMAGES || undefined,
    SHARE_EMAIL_MODE: process.env.SHARE_EMAIL_MODE || undefined,
    EMAIL_PROVIDER_API_KEY: process.env.EMAIL_PROVIDER_API_KEY || undefined,
    EMAIL_FROM: process.env.EMAIL_FROM || undefined,
  });
  return cachedServerEnv;
}
