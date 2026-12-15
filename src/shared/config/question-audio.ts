import { ALLOWED_AUDIO_BASE_MIMES } from './constants';

export const QUESTION_AUDIO_CONFIG = {
  MAX_BYTES: 4 * 1024 * 1024, // 4 MiB Vercel streaming ceiling
  FETCH_TIMEOUT_MS: 15_000,
  VERIFY_DEBOUNCE_MS: 450,
  CACHE_CONTROL: 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400',
  PRIVATE_CACHE_CONTROL: 'private, no-store',
  GOOGLE_DRIVE_HOSTS: [
    'drive.google.com',
    'docs.google.com',
    'drive.usercontent.google.com',
  ] as const,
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
  PRELOAD_LOOKAHEAD_COUNT: 3,
  PRELOAD_MAX_CONCURRENCY: 2,
  CLIENT_BLOB_CACHE_MAX_BYTES: 24 * 1024 * 1024,
  CLIENT_BLOB_CACHE_MAX_ENTRIES: 12,
  CLIENT_RETRY_DELAYS_MS: [350, 900] as const,
  CLIENT_STALL_UNLOCK_MS: 4_500,
  TIME_TICK_INTERVAL_MS: 65,
  SERVER_BYTE_CACHE_MAX_BYTES: 32 * 1024 * 1024,
  SERVER_BYTE_CACHE_TTL_MS: 10 * 60_000,
  PUBLIC_META_CACHE_TTL_MS: 30_000,
  UPSTREAM_RETRY_COUNT: 2,
  UPSTREAM_RETRY_BASE_MS: 250,
  SILENT_UNLOCK_DATA_URI:
    'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=' as const,
} as const;
