export const SESSION_COOKIE_NAME = 'vi_session' as const;
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export const APP_PUBLIC_INFO = {
  APP_NAME: 'open-question' as const,
  APP_ALTERNATE_NAME: 'Open Question' as const,
  APP_SUBTITLE: 'Platform Wawancara Online Tanpa Tatap Muka' as const,
  SITE_LANGUAGE: 'id' as const,
  SCHEMA_LANGUAGE: 'id-ID' as const,
  OG_LOCALE: 'id_ID' as const,
  CANONICAL_ORIGIN: 'https://openquestion.my.id' as const,
  GITHUB_REPO_URL: 'https://github.com/fadhiilahahmadzikri/ineedopenquestion' as const,
  SUPPORT_EMAIL: 'maganghealthcare666@gmail.com' as const,
  LEGAL_EFFECTIVE_DATE: '2026-12-07' as const,
  BRAND_ICON_PATH: '/images/brand-icon.png' as const,
  BRAND_ICON_SIZE: 192 as const,
  OG_IMAGE_PATH: '/og-image.png' as const,
  OG_IMAGE_WIDTH: 1200 as const,
  OG_IMAGE_HEIGHT: 675 as const,
  OG_IMAGE_ALT:
    'open-question: Platform wawancara online tanpa tatap muka cukup lewat rekaman suara' as const,
  META_DESCRIPTION:
    'open-question adalah platform wawancara online tanpa tatap muka cukup lewat rekaman suara. Mendukung riset kualitatif, wawancara kerja jarak jauh, penelitian skripsi, survei pelanggan, transkrip otomatis, dan arsip terstruktur.' as const,
  META_KEYWORDS: [
    'platform wawancara online',
    'wawancara suara online',
    'wawancara tanpa tatap muka',
    'aplikasi wawancara online',
    'wawancara kerja jarak jauh',
    'wawancara kerja asinkron',
    'riset kualitatif online',
    'wawancara penelitian skripsi',
    'kuesioner suara online',
    'survei responden lewat suara',
    'rekaman jawaban wawancara',
    'transkrip wawancara otomatis',
    'open-question',
  ] as const,
} as const;

export const AUDIO_BUCKET_NAME = 'interview-audio' as const;
export const SELFIE_BUCKET_NAME = 'interview-selfies' as const;
export const AUDIO_MAX_BYTES = 10 * 1024 * 1024; // 10 MiB
export const SELFIE_MAX_BYTES = 5 * 1024 * 1024; // 5 MiB
export const SELFIE_MAX_EDGE_PX = 1280;
export const ALLOWED_IMAGE_MIMES = ['image/webp', 'image/jpeg', 'image/png'] as const;
export const AUDIO_MIN_DURATION_MS = 500;
export const AUDIO_SILENCE_HINT_MS = 8000;
export const AUDIO_WATCHDOG_VOICED_MS = 2500;
export const AUDIO_VOICED_RMS_THRESHOLD = 0.005;
export const AUDIO_DEFAULT_MAX_SECONDS = 90;
export const DEFAULT_ESTIMATED_SECONDS_PER_QUESTION = 45;
export const DEFAULT_RETENTION_DAYS = 365 as const;
export const DEFAULT_CONSENT_VERSION = 'v1' as const;
export const ADMIN_TABLE_DEFAULT_PAGE_SIZE = 10 as const;
export const ADMIN_SESSIONS_DEFAULT_PAGE_SIZE = 10 as const;
export const ADMIN_SESSIONS_MAX_PAGE_SIZE = 100 as const;
export const COUNTER_BADGE_LIMITS = {
  DEFAULT_MAX_COUNT: 99,
} as const;
export const AUDIO_SIGNED_DOWNLOAD_TTL_SECONDS = 60;
export const AUDIO_ORPHAN_MIN_AGE_HOURS = 24;
export const AUDIO_ORPHAN_MANUAL_MIN_AGE_MS = 5 * 60_000;
export const AUDIO_RECORDER_BITRATE = 128_000;
export const AUDIO_CAPTURE_SAMPLE_RATE = 48_000;
export const AUDIO_CAPTURE_CHANNEL_COUNT = 1;
export const AUDIO_TIMESLICE_MS = 1000;

export const LIVE_STT_CONFIG = {
  SAMPLE_RATE: 16_000,
  CHANNELS: 1,
  BIT_DEPTH: 16,
  SCRIPT_BUFFER_SIZE: 2048,
  PREVIEW_INTERVAL_MS: 750,
  MAX_IN_FLIGHT_PREVIEWS: 2,
  MIN_VOICED_MS: 250,
  PAUSE_COMMIT_MS: 700,
  MAX_SEGMENT_MS: 8000,
  FLUSH_TAIL_MIN_VOICED_MS: 100,
  FLUSH_TAIL_MIN_SAMPLES: 6400, // 400ms at 16kHz
  MAX_CHUNK_BYTES: 1024 * 1024,
  SESSION_CACHE_TTL_MS: 30_000,
  SESSION_CACHE_MAX_ENTRIES: 500,
} as const;

export const SPECTRUM_ANALYSER_CONFIG = {
  BAR_COUNT: 28,
  FRAME_INTERVAL_MS: 33, // ~30 fps sample cadence
  FFT_SIZE: 2048,
  SPEECH_MIN_HZ: 85,
  SPEECH_MAX_HZ: 4000,
  BASE_BAR_HEIGHT: 0.06,
  MIN_DECIBELS: -78,
  MAX_DECIBELS: -26,
  FFT_SMOOTHING: 0.35,
  NOISE_FLOOR_BYTE: 12,
  PEAK_WEIGHT: 0.75,
  MEAN_WEIGHT: 0.25,
  RESPONSE_GAMMA: 0.55,
  RMS_FULL_SCALE: 0.065,
  RMS_GAMMA: 0.6,
  MIN_BOOST: 0.88,
  MAX_BOOST: 1.85,
  ATTACK_ALPHA: 0.85,
  RELEASE_ALPHA: 0.42,
  RENDER_EASE: 0.55,
  MAX_BAR_WIDTH_PX: 4,
} as const;

export const REALTIME_CHANNELS = {
  INTERVIEW_PRESENCE: 'presence:open-question-interviews',
  interviewPresenceForTenant: (tenantId: string) => `presence:tenant:${tenantId}`,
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
export const BACKGROUND_STT_TIMEOUT_MS = 45_000;
export const PENDING_STT_STALE_MS = 2 * 60_000;
export const REVIEW_POLL_INTERVAL_MS = 3_000;
export const STT_RETRY_BATCH_LIMIT = 10;
export const EVENTS_BATCH_LIMIT = 50;
export const OUTBOX_DB_KEY_PREFIX = 'vi_outbox_' as const;
export const SELFIE_OUTBOX_DB_KEY_PREFIX = 'vi_selfie_outbox_' as const;
export const OUTBOX_MAX_BACKOFF_MS = 60_000;
export const OUTBOX_BASE_BACKOFF_MS = 1000;
export const SPEECH_MAX_RESTARTS = 20;
export const SPEECH_RESTART_DELAY_MS = 150;
export const SPEECH_STOP_FLUSH_MS = 1500;

export const HTTP_HEADERS = {
  CACHE_CONTROL: 'Cache-Control',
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
  PLAIN_TEXT: 'text/plain; charset=utf-8',
  ZIP: 'application/zip',
  AUDIO_WAV: 'audio/wav',
} as const;

export const ARCHIVE_LIMITS = {
  FREE_STORAGE_QUOTA_BYTES: 1024 * 1024 * 1024, // 1 GiB Supabase Storage Free Plan ceiling
  R2_FREE_STORAGE_QUOTA_BYTES: 10_000_000_000, // 10 GB Cloudflare R2 Free Tier ceiling
  FREE_DB_QUOTA_BYTES: 500 * 1024 * 1024, // 500 MiB Supabase Postgres Free Plan ceiling
  QUOTA_WARN_PCT: 80,
  QUOTA_CRITICAL_PCT: 95,
  KEEPALIVE_STALE_HOURS: 36,
  BATCH_MAX_FILES: 15,
  BATCH_MAX_RAW_BYTES: 12 * 1024 * 1024,
  AUDIO_DOWNLOAD_CONCURRENCY: 6,
  FETCH_TIMEOUT_MS: 12_000,
  SOFT_DEADLINE_MS: 38_000,
  STALE_SENDING_THRESHOLD_MS: 180_000,
  LIVE_POLL_INTERVAL_MS: 1_200,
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
  cloudflare_r2: '/brands/cloudflare-r2.svg',
} as const;

export const PUBLIC_SOUND_ASSETS = {
  INTERVIEW_COMPLETE: '/sounds/success.wav',
} as const;

export const QUESTION_AUDIO_CONFIG = {
  MAX_BYTES: 4 * 1024 * 1024, // 4 MiB Vercel streaming ceiling
  FETCH_TIMEOUT_MS: 15_000,
  VERIFY_DEBOUNCE_MS: 450,
  CACHE_CONTROL: 'public, s-maxage=3600, stale-while-revalidate=86400',
  GOOGLE_DRIVE_HOSTS: ['drive.google.com', 'docs.google.com', 'drive.usercontent.google.com'] as const,
  GOOGLE_TTS_EMBED_URL:
    'https://www.gstatic.com/cloud-site-ux/text_to_speech/text_to_speech.min.html' as const,
  GOOGLE_TTS_EMBED_TITLE: 'Panel Google Cloud Text-to-Speech' as const,
  GDRIVE_AUDIO_FOLDER: 'wawancara' as const,
  GDRIVE_DEFAULT_CONNECTOR_FOLDER: 'open-question-backup' as const,
  GDRIVE_DEFAULT_CONNECTOR_NAME: 'Google Drive Wawancara' as const,
  GDRIVE_OAUTH_MESSAGE_TYPE: 'oq:gdrive-oauth-result' as const,
  GDRIVE_ALLOWED_MIMES: [
    ...ALLOWED_AUDIO_BASE_MIMES,
    'audio/flac',
    'audio/x-flac',
  ] as const,
  GDRIVE_ALLOWED_EXTENSIONS: ['.mp3', '.wav', '.m4a', '.ogg', '.webm', '.flac'] as const,
} as const;

export const QUESTION_SRT_CONFIG = {
  GROQ_API_URL: 'https://api.groq.com/openai/v1/audio/transcriptions' as const,
  MODEL: 'whisper-large-v3' as const,
  TIMEOUT_MS: 45_000,
  MAX_CUE_CHARS: 96,
  MAX_CUE_WORDS: 14,
  BUBBLE_PAGE_CHARS: 120,
  BUBBLE_PAGE_INTERVAL_MS: 2600,
} as const;

export const GROQ_PIPELINE_CONFIG = {
  SOURCE_MAX_BYTES: 24 * 1024 * 1024,
  CHUNK_UPLOAD_HARD_BYTES: 25 * 1024 * 1024,
  CHUNK_UPLOAD_GUARD_BYTES: 20 * 1024 * 1024,
  CHUNK_CORE_MS: 600_000,
  CHUNK_PAD_MS: 10_000,
  CHUNK_MIN_MS: 60_000,
  MIN_BILLED_SECONDS: 10,
  SNAP_WINDOW_MS: 20_000,
  SNAP_MIN_SILENCE_MS: 300,
  SEAM_SEARCH_HALF_WINDOW_MS: 5_000,
  SEAM_MIN_GAP_MS: 120,
  SEAM_MAX_HOLE_MS: 8_000,
  SEAM_DIVERGENCE_THRESHOLD: 0.6,
  DUPLICATE_NGRAM_MIN_WORDS: 3,
  RETRY_MAX_ATTEMPTS: 5,
  RETRY_BASE_DELAY_MS: 800,
  RETRY_MAX_DELAY_MS: 8_000,
  DURATION_BOUNDARY_TOLERANCE_MS: 500,
  PROMPT_MAX_CHARS: 480,
  FLAC_SAMPLE_RATE: 16_000,
  FLAC_CHANNELS: 1,
  SILENCE_NOISE_DB: '-32dB',
  QUALITY_THRESHOLDS: {
    COMPRESSION_RATIO_MAX: 2.4,
    AVG_LOGPROB_MIN: -1.0,
    NO_SPEECH_PROB_MAX: 0.6,
    HOLE_NO_SPEECH_MAX: 0.3,
  },
  RENDER_PRESETS: {
    mascot_bubble: {
      maxLines: 3,
      maxCharsPerLine: 56,
      maxCharsPerCue: 120,
      minDurMs: 700,
      maxDurMs: 7_000,
      maxCps: 24,
      minGapMs: 80,
    },
    standard_subtitle: {
      maxLines: 2,
      maxCharsPerLine: 42,
      maxCharsPerCue: 84,
      minDurMs: 1_000,
      maxDurMs: 7_000,
      maxCps: 20,
      minGapMs: 80,
    },
  },
} as const;

export const EXPORT_CONFIG = {
  DEFAULT_SESSION_PAGE_SIZE: 50,
  MAX_SESSION_PAGE_SIZE: 100,
  AUDIO_DOWNLOAD_CONCURRENCY: 4,
  XLSX_FILENAME: 'jawaban-wawancara.xlsx',
  JSON_FILENAME: 'jawaban-wawancara.json',
  SQL_FILENAME: 'jawaban-wawancara.sql',
  MISSING_AUDIO_REPORT_FILENAME: 'audio-tidak-tersedia.txt',
  SELFIE_ZIP_FILENAME_PREFIX: 'foto-selfie',
  SELFIE_REPORT_TXT_FILENAME: 'laporan-foto-selfie.txt',
  SELFIE_REPORT_JSON_FILENAME: 'laporan-foto-selfie.json',
} as const;

export const RATE_LIMIT_WINDOWS = {
  START_SESSION_PER_MIN: { limit: 20, windowMs: 60_000 },
  AUDIO_UPLOAD_PER_MIN: { limit: 30, windowMs: 60_000 },
  SELFIE_UPLOAD_PER_MIN: { limit: 20, windowMs: 60_000 },
  SELFIE_COMMIT_PER_MIN: { limit: 20, windowMs: 60_000 },
  TRANSCRIBE_PER_MIN: { limit: 15, windowMs: 60_000 },
  TRANSCRIBE_LIVE_PER_MIN: { limit: 120, windowMs: 60_000 },
  COMMIT_PER_MIN: { limit: 40, windowMs: 60_000 },
  EVENTS_PER_MIN: { limit: 60, windowMs: 60_000 },
  PUBLIC_CATALOG_PER_MIN: { limit: 90, windowMs: 60_000 },
} as const;

export const SOCIAL_BRAND_LOGOS = {
  instagram: '/brands/social/instagram.svg',
  x: '/brands/social/x.svg',
  facebook: '/brands/social/facebook.svg',
  youtube: '/brands/social/youtube.svg',
  tiktok: '/brands/social/tiktok.svg',
  linkedin: '/brands/social/linkedin.svg',
  telegram: '/brands/telegram.svg',
  discord: '/brands/discord.svg',
  github: '/brands/social/github.svg',
  whatsapp: '/brands/social/whatsapp.svg',
  threads: '/brands/social/threads.svg',
} as const;

export const SOCIAL_LINK_LIMITS = {
  TITLE_MIN: 1,
  TITLE_MAX: 80,
  SUBTITLE_MAX: 100,
  URL_MAX: 1000,
  SORT_ORDER_MAX: 9999,
} as const;

export const RECORDING_PROGRESS_CONFIG = {
  BAR_FILL_COMPLETE_MS: 220,
  CHECKMARK_DRAW_MS: 780,
  MESSAGE_HOLD_MS: 950,
} as const;

export const FLOWCHART_SIMULATION_CONFIG = {
  SILENT_STEP_HOLD_MS: 2200,
  END_SCREEN_HOLD_MS: 1800,
  MIN_RESUME_HOLD_MS: 180,
  POSITION_DIFF_THRESHOLD_PX: 2,
  VIEWPORT_PAN_MS: 380,
  DEFAULT_NODE_COLOR: '#38bdf8',
  MAX_HISTORY_STEPS: 50,
  WORKSPACE_STORAGE_KEY_PREFIX: 'oq_flowchart_ws_v1:',
  WORKSPACE_STORAGE_MAX_BYTES: 120_000,
  REARRANGE_DURATION_MS: 380,
  REARRANGE_STAGGER_MS: 42,
  UNDO_MOVE_DURATION_MS: 280,
  BRANCH_FLICKER_STEP_MS: 260,
  BRANCH_FLICKER_CYCLES: 2,
  HISTORY_PREVIEW_FLICKER_MS: 900,
  PASTE_OFFSET_PX: 28,
  NUDGE_STEP_PX: 1,
  NUDGE_SHIFT_STEP_PX: 10,
  MINIMAP_WIDTH_PX: 176,
  MINIMAP_HEIGHT_PX: 112,
  SIMPLE_CARD_MIN_HEIGHT_PX: 58,
  SIMPLE_CARD_CHARS_PER_LINE: 28,
  SIMPLE_CARD_LINE_HEIGHT_PX: 17,
  HIGHLIGHT_WIDTH_DEFAULT_PX: 2,
  HIGHLIGHT_WIDTH_MIN_PX: 1,
  HIGHLIGHT_WIDTH_MAX_PX: 8,
  HIGHLIGHT_WIDTH_STEP_PX: 0.5,
} as const;

export const HOTKEYS_CONFIG = {
  CUSTOM_HOTKEYS_STORAGE_KEY: 'oq_custom_hotkeys_v1',
  SUSPEND_CHARACTER_KEYS_STORAGE_KEY: 'oq_hotkeys_suspend_char_v1',
  SEQUENCE_TIMEOUT_MS: 800,
  MAX_STORAGE_BYTES: 32_000,
} as const;

export const DASHBOARD_DITHER_CONFIG = {
  STORAGE_KEY: 'oq_dashboard_dither_v1',
  CHANGE_EVENT: 'oq:dashboard-dither-change',
  MAX_STORAGE_BYTES: 16_000,
  MIN_GRID_CELLS: 4,
  ANIMATION_FRAME_INTERVAL_MS: 55,
  ANIMATION_PHASE_STEP: 0.22,
  THUMBNAIL_WIDTH_PX: 136,
  THUMBNAIL_HEIGHT_PX: 76,
  BOUNDS: {
    DITHER_HEIGHT: { min: 10, max: 100, step: 1, defaultPct: 100 },
    PIXEL_SIZE: { min: 2, max: 14, step: 1, defaultPx: 5 },
    GAP: { min: 0, max: 4, step: 1, defaultPx: 1 },
    DENSITY: { min: 10, max: 95, step: 1, defaultPct: 54 },
    CONTRAST: { min: 0.3, max: 2.4, step: 0.05, defaultVal: 1.15 },
    OPACITY: { min: 5, max: 100, step: 1, defaultPct: 28 },
    SEED: { min: 1, max: 99_999, step: 1, defaultVal: 1337 },
    OKLCH_L: { min: 15, max: 95, step: 1, defaultPct: 68 },
    OKLCH_C: { min: 0, max: 0.37, step: 0.005, defaultVal: 0.14 },
    OKLCH_H: { min: 0, max: 360, step: 1, defaultDeg: 255 },
  },
  DEFAULT: {
    enabled: true,
    textureId: 'bottom-cascade',
    colorSource: 'codebase',
    paletteId: 'neutral',
    customColor: { l: 0.68, c: 0.14, h: 255 },
    ditherHeight: 1.0,
    heightAnchor: 'bottom',
    pixelSize: 5,
    gap: 1,
    density: 0.54,
    contrast: 1.15,
    opacity: 0.28,
    seed: 1337,
    invert: false,
    shapeOverride: 'auto',
    animated: false,
  },
} as const;

export const EMAIL_SOCIAL_PNG_LOGOS = {
  instagram: '/images/email/social/instagram.png',
  x: '/images/email/social/x.png',
  facebook: '/images/email/social/facebook.png',
  youtube: '/images/email/social/youtube.png',
  tiktok: '/images/email/social/tiktok.png',
  linkedin: '/images/email/social/linkedin.png',
  telegram: '/images/email/social/telegram.png',
  discord: '/images/email/social/discord.png',
  github: '/images/email/social/github.png',
  whatsapp: '/images/email/social/whatsapp.png',
  threads: '/images/email/social/threads.png',
  website: '/images/email/social/website.png',
} as const;

export const EMAIL_THEME_TOKENS = {
  FONT_STACK: 'Geist, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' as const,
  HERO_IMAGE_PATH: '/images/email/hero.jpg' as const,
  BG_OUTER: '#060911' as const,
  BG_CARD: '#12151f' as const,
  BORDER_STROKE: '#232836' as const,
  FG_PRIMARY: '#fafafa' as const,
  FG_SECONDARY: '#d4d4d8' as const,
  FG_MUTED: '#a1a1aa' as const,
  FG_CAPTION: '#71717a' as const,
  ACCENT_LINK: '#93c5fd' as const,
  CTA_BG: '#2563eb' as const,
  CTA_FG: '#ffffff' as const,
  CTA_BORDER: '#3b82f6' as const,
  CONTAINER_MAX_WIDTH_PX: 640,
  HERO_WIDTH_PX: 592,
  HERO_HEIGHT_PX: 333,
  LOGO_SIZE_PX: 32,
  SOCIAL_ICON_DISPLAY_PX: 20,
  SOCIAL_ICON_RASTER_PX: 40,
} as const;

export const PREVIOUSLY_ANSWERED_CAPTURE_REASON = 'answered_previously' as const;

export const RESPONDENT_AGE_LIMITS = {
  MIN: 1,
  MAX: 120,
} as const;

export const OPENING_GREETING_ID = '__opening__' as const;
export const POST_MEDIA_AUDIO_ID_SUFFIX = '__post_media' as const;
export const QUESTION_NODE_ID_MAX = 96;

export const BUILDER_SEARCH_CONFIG = {
  JUMP_HIGHLIGHT_DURATION_MS: 2600,
  MAX_SCROLL_ATTEMPTS: 14,
} as const;
