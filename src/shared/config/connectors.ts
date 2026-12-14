import { ARCHIVE_BRAND_LOGOS } from './constants';

export const STT_CONNECTOR_PROVIDERS = ['groq'] as const;

export const CONNECTOR_BRAND_LOGOS = {
  ...ARCHIVE_BRAND_LOGOS,
  groq: '/brands/groq.svg',
} as const;

export const GROQ_STT_CONNECTOR_CONFIG = {
  PROVIDER_ID: 'groq' as const,
  MODELS_URL: 'https://api.groq.com/openai/v1/models' as const,
  NAME_MAX: 80,
  API_KEY_MIN: 12,
  API_KEY_MAX: 256,
  MAX_PER_TENANT: 50,
  QUOTA_EXHAUSTION_COOLDOWN_MS: 12 * 60 * 60 * 1000,
  DEFAULT_RATE_LIMIT_COOLDOWN_SEC: 60,
  TEST_TIMEOUT_MS: 10_000,
} as const;

export const QUESTION_MEDIA_STREAM_LIMITS = {
  MAX_BYTES: 150 * 1024 * 1024,
  FETCH_TIMEOUT_MS: 20_000,
} as const;
