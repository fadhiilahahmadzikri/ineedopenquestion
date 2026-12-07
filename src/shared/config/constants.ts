export const SESSION_COOKIE_NAME = 'vi_session' as const;
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export const APP_PUBLIC_INFO = {
  APP_NAME: 'open-question' as const,
  CANONICAL_ORIGIN: 'https://ineedopenquestion.vercel.app' as const,
  GITHUB_REPO_URL: 'https://github.com/fadhiilahahmadzikri/ineedopenquestion' as const,
  SUPPORT_EMAIL: 'maganghealthcare666@gmail.com' as const,
  LEGAL_EFFECTIVE_DATE: '2026-12-07' as const,
  OG_IMAGE_PATH: '/og-image.png' as const,
  OG_IMAGE_WIDTH: 1200 as const,
  OG_IMAGE_HEIGHT: 675 as const,
  OG_IMAGE_ALT: 'open-question: Open-source voice interview and response archival web application' as const,
  META_DESCRIPTION:
    'open-question is an open-source voice interview and response archival web application with consent tracking, transcripts, Excel/JSON/ZIP exports, and optional Google Drive archive backup.' as const,
} as const;

export const AUDIO_BUCKET_NAME = 'interview-audio' as const;
export const AUDIO_MAX_BYTES = 10 * 1024 * 1024; // 10 MiB
export const AUDIO_MIN_DURATION_MS = 500;
export const AUDIO_SILENCE_HINT_MS = 8000;
export const AUDIO_WATCHDOG_VOICED_MS = 2500;
export const AUDIO_VOICED_RMS_THRESHOLD = 0.02;
export const AUDIO_DEFAULT_MAX_SECONDS = 90;
export const DEFAULT_ESTIMATED_SECONDS_PER_QUESTION = 45;
export const DEFAULT_RETENTION_DAYS = 365 as const;
export const DEFAULT_CONSENT_VERSION = 'v1' as const;
export const ADMIN_SESSIONS_DEFAULT_PAGE_SIZE = 20 as const;
export const ADMIN_SESSIONS_MAX_PAGE_SIZE = 100 as const;
export const AUDIO_SIGNED_DOWNLOAD_TTL_SECONDS = 60;
export const AUDIO_ORPHAN_MIN_AGE_HOURS = 24;
export const AUDIO_ORPHAN_MANUAL_MIN_AGE_MS = 5 * 60_000;
export const AUDIO_RECORDER_BITRATE = 32_000;
export const AUDIO_TIMESLICE_MS = 1000;

export const REALTIME_CHANNELS = {
  INTERVIEW_PRESENCE: 'presence:open-question-interviews',
  ADMIN_DB_CHANGES: 'db:open-question-admin',
  PRESENCE_SNAPSHOT_TIMEOUT_MS: 4_000,
} as const;

export const ALLOWED_AUDIO_BASE_MIMES = [
  'audio/webm',
  'audio/mp4',
  'audio/ogg',
  'audio/mpeg',
  'audio/wav',
  'audio/x-m4a',
] as const;

export const RECORDER_MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4;codecs=mp4a.40.2',
  'audio/mp4',
  'audio/ogg;codecs=opus',
] as const;

export const STT_TIMEOUT_MS = 20_000;
export const EVENTS_BATCH_LIMIT = 50;
export const OUTBOX_DB_KEY_PREFIX = 'vi_outbox_' as const;
export const OUTBOX_MAX_BACKOFF_MS = 60_000;
export const OUTBOX_BASE_BACKOFF_MS = 1000;
export const SPEECH_MAX_RESTARTS = 20;
export const SPEECH_RESTART_DELAY_MS = 150;
export const SPEECH_STOP_FLUSH_MS = 1500;

export const HTTP_HEADERS = {
  CONTENT_TYPE: 'Content-Type',
  ORIGIN: 'Origin',
  AUTHORIZATION: 'Authorization',
  X_REQUEST_ID: 'x-request-id',
  USER_AGENT: 'user-agent',
  X_FORWARDED_FOR: 'x-forwarded-for',
} as const;

export const MIME_TYPES = {
  JSON: 'application/json',
  CSV: 'text/csv; charset=utf-8',
  ZIP: 'application/zip',
} as const;

export const ARCHIVE_LIMITS = {
  FREE_STORAGE_QUOTA_BYTES: 1024 * 1024 * 1024, // 1 GiB Supabase Storage Free Plan ceiling
  FREE_DB_QUOTA_BYTES: 500 * 1024 * 1024, // 500 MiB Supabase Postgres Free Plan ceiling
  QUOTA_WARN_PCT: 80,
  QUOTA_CRITICAL_PCT: 95,
  KEEPALIVE_STALE_HOURS: 36,
  BATCH_MAX_FILES: 50,
  BATCH_MAX_RAW_BYTES: 24 * 1024 * 1024,
  AUDIO_DOWNLOAD_CONCURRENCY: 6,
  FETCH_TIMEOUT_MS: 30_000,
  MAX_RETRY_ATTEMPTS: 2,
  TEST_PING_TEXT: 'open-question Archive Webhook connection test OK.',
  PLATFORMS: {
    discord_webhook: { maxPartBytes: 9 * 1024 * 1024 },
    telegram_bot: { maxPartBytes: 40 * 1024 * 1024 },
    generic_webhook: { maxPartBytes: 15 * 1024 * 1024 },
    google_drive: { maxPartBytes: 24 * 1024 * 1024 },
  },
} as const;

export const ARCHIVE_EXTERNAL_HOSTS = {
  DISCORD_HOSTS: [
    'discord.com',
    'discordapp.com',
    'ptb.discord.com',
    'canary.discord.com',
  ] as const,
  TELEGRAM_API_BASE: 'https://api.telegram.org' as const,
  GOOGLE_AUTH_URL: 'https://accounts.google.com/o/oauth2/v2/auth' as const,
  GOOGLE_OAUTH_TOKEN_URL: 'https://oauth2.googleapis.com/token' as const,
  GOOGLE_DRIVE_API_BASE: 'https://www.googleapis.com/drive/v3' as const,
  GOOGLE_DRIVE_UPLOAD_URL: 'https://www.googleapis.com/upload/drive/v3/files' as const,
  GOOGLE_DRIVE_SCOPE: 'https://www.googleapis.com/auth/drive.file' as const,
} as const;

export const ARCHIVE_BRAND_LOGOS = {
  discord_webhook: '/brands/discord.svg',
  telegram_bot: '/brands/telegram.svg',
  google_drive: '/brands/gdrive.svg',
  supabase: '/brands/supabase.svg',
} as const;

export const QUESTION_AUDIO_CONFIG = {
  MAX_BYTES: 4 * 1024 * 1024, // 4 MiB Vercel streaming ceiling
  FETCH_TIMEOUT_MS: 15_000,
  CACHE_CONTROL: 'public, s-maxage=3600, stale-while-revalidate=86400',
  GOOGLE_DRIVE_HOSTS: ['drive.google.com', 'docs.google.com', 'drive.usercontent.google.com'] as const,
} as const;

export const EXPORT_CONFIG = {
  DEFAULT_SESSION_PAGE_SIZE: 50,
  MAX_SESSION_PAGE_SIZE: 100,
  AUDIO_DOWNLOAD_CONCURRENCY: 4,
  XLSX_FILENAME: 'jawaban-wawancara.xlsx',
  JSON_FILENAME: 'jawaban-wawancara.json',
  MISSING_AUDIO_REPORT_FILENAME: 'audio-tidak-tersedia.txt',
} as const;

export const RATE_LIMIT_WINDOWS = {
  START_SESSION_PER_MIN: { limit: 20, windowMs: 60_000 },
  AUDIO_UPLOAD_PER_MIN: { limit: 30, windowMs: 60_000 },
  TRANSCRIBE_PER_MIN: { limit: 15, windowMs: 60_000 },
  COMMIT_PER_MIN: { limit: 40, windowMs: 60_000 },
  EVENTS_PER_MIN: { limit: 60, windowMs: 60_000 },
} as const;
