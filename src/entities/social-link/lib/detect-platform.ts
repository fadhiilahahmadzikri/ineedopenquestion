import { SOCIAL_BRAND_LOGOS } from '@/shared/config';

export type SocialBrandKey = keyof typeof SOCIAL_BRAND_LOGOS;
export type SocialPlatformKey = SocialBrandKey | 'website';

export interface SocialPlatformTemplate {
  key: SocialPlatformKey;
  label: string;
  defaultTitle: string;
  placeholderUrl: string;
  subtitlePlaceholder: string;
}

const HOST_PATTERNS: ReadonlyArray<{ key: SocialBrandKey; pattern: RegExp }> = [
  { key: 'instagram', pattern: /(^|\.)(instagram\.com|instagr\.am)$/i },
  { key: 'x', pattern: /(^|\.)(x\.com|twitter\.com|t\.co)$/i },
  { key: 'facebook', pattern: /(^|\.)(facebook\.com|fb\.com|fb\.me)$/i },
  { key: 'youtube', pattern: /(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/i },
  { key: 'tiktok', pattern: /(^|\.)(tiktok\.com|vt\.tiktok\.com|vm\.tiktok\.com)$/i },
  { key: 'linkedin', pattern: /(^|\.)(linkedin\.com|lnkd\.in)$/i },
  { key: 'telegram', pattern: /(^|\.)(t\.me|telegram\.me|telegram\.org)$/i },
  { key: 'discord', pattern: /(^|\.)(discord\.gg|discord\.com|discordapp\.com)$/i },
  { key: 'github', pattern: /(^|\.)(github\.com|gist\.github\.com)$/i },
  { key: 'whatsapp', pattern: /(^|\.)(wa\.me|whatsapp\.com|api\.whatsapp\.com)$/i },
  { key: 'threads', pattern: /(^|\.)(threads\.net|threads\.com)$/i },
];

const KEYWORD_PATTERNS: ReadonlyArray<{ key: SocialBrandKey; pattern: RegExp }> = [
  { key: 'instagram', pattern: /\b(instagram|ig)\b/i },
  { key: 'x', pattern: /\b(x\.com|twitter)\b/i },
  { key: 'facebook', pattern: /\b(facebook|fb)\b/i },
  { key: 'youtube', pattern: /\b(youtube|yt)\b/i },
  { key: 'tiktok', pattern: /\btiktok\b/i },
  { key: 'linkedin', pattern: /\blinkedin\b/i },
  { key: 'telegram', pattern: /\btelegram\b/i },
  { key: 'discord', pattern: /\bdiscord\b/i },
  { key: 'github', pattern: /\bgithub\b/i },
  { key: 'whatsapp', pattern: /\b(whatsapp|wa)\b/i },
  { key: 'threads', pattern: /\bthreads\b/i },
];

const PLATFORM_LABELS: Record<SocialPlatformKey, string> = {
  instagram: 'Instagram',
  x: 'X (Twitter)',
  facebook: 'Facebook',
  youtube: 'YouTube',
  tiktok: 'TikTok',
  linkedin: 'LinkedIn',
  telegram: 'Telegram',
  discord: 'Discord',
  github: 'GitHub',
  whatsapp: 'WhatsApp',
  threads: 'Threads',
  website: 'Tautan Kustom',
};

const MONOCHROME_DARK_BRANDS = new Set<SocialPlatformKey>(['x', 'tiktok', 'github', 'threads']);

export const SOCIAL_PLATFORM_TEMPLATES: readonly SocialPlatformTemplate[] = [
  {
    key: 'instagram',
    label: 'Instagram',
    defaultTitle: 'Instagram',
    placeholderUrl: 'https://instagram.com/username',
    subtitlePlaceholder: '@username',
  },
  {
    key: 'youtube',
    label: 'YouTube',
    defaultTitle: 'YouTube',
    placeholderUrl: 'https://youtube.com/@channel',
    subtitlePlaceholder: 'Channel resmi',
  },
  {
    key: 'tiktok',
    label: 'TikTok',
    defaultTitle: 'TikTok',
    placeholderUrl: 'https://tiktok.com/@username',
    subtitlePlaceholder: '@username',
  },
  {
    key: 'x',
    label: 'X (Twitter)',
    defaultTitle: 'X',
    placeholderUrl: 'https://x.com/username',
    subtitlePlaceholder: '@username',
  },
  {
    key: 'facebook',
    label: 'Facebook',
    defaultTitle: 'Facebook',
    placeholderUrl: 'https://facebook.com/halaman',
    subtitlePlaceholder: 'Halaman resmi',
  },
  {
    key: 'linkedin',
    label: 'LinkedIn',
    defaultTitle: 'LinkedIn',
    placeholderUrl: 'https://linkedin.com/company/nama',
    subtitlePlaceholder: 'Profil resmi',
  },
  {
    key: 'telegram',
    label: 'Telegram',
    defaultTitle: 'Telegram',
    placeholderUrl: 'https://t.me/channel',
    subtitlePlaceholder: 'Grup atau channel',
  },
  {
    key: 'discord',
    label: 'Discord',
    defaultTitle: 'Discord',
    placeholderUrl: 'https://discord.gg/undangan',
    subtitlePlaceholder: 'Komunitas Discord',
  },
  {
    key: 'github',
    label: 'GitHub',
    defaultTitle: 'GitHub',
    placeholderUrl: 'https://github.com/organisasi',
    subtitlePlaceholder: 'Repositori terbuka',
  },
  {
    key: 'whatsapp',
    label: 'WhatsApp',
    defaultTitle: 'WhatsApp',
    placeholderUrl: 'https://wa.me/6281234567890',
    subtitlePlaceholder: 'Kontak langsung',
  },
  {
    key: 'threads',
    label: 'Threads',
    defaultTitle: 'Threads',
    placeholderUrl: 'https://threads.net/@username',
    subtitlePlaceholder: '@username',
  },
  {
    key: 'website',
    label: 'Tautan Kustom',
    defaultTitle: 'Situs Web',
    placeholderUrl: 'https://contoh.id',
    subtitlePlaceholder: 'Portal atau halaman bebas',
  },
];

export function isValidSocialPlatformKey(value: string): value is SocialPlatformKey {
  return value === 'website' || Object.hasOwn(SOCIAL_BRAND_LOGOS, value);
}

/**
 * Infers the social platform icon key strictly from URL hostname/regex patterns,
 * falling back to optional keyword hints and ultimately platform-agnostic 'website'.
 */
export function detectSocialPlatform(rawUrl: string, titleHint?: string): SocialPlatformKey {
  const trimmed = rawUrl.trim();
  if (trimmed) {
    try {
      const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
      const host = new URL(candidate).hostname.toLowerCase();
      for (const entry of HOST_PATTERNS) {
        if (entry.pattern.test(host)) return entry.key;
      }
    } catch {
      // Ignore malformed URLs while typing and fall through to keyword hints.
    }
  }

  const combined = `${trimmed} ${titleHint ?? ''}`.trim();
  if (combined) {
    for (const entry of KEYWORD_PATTERNS) {
      if (entry.pattern.test(combined)) return entry.key;
    }
  }

  return 'website';
}

export function getSocialPlatformLabel(key: SocialPlatformKey): string {
  return PLATFORM_LABELS[key] ?? 'Tautan Kustom';
}

export function getSocialBrandLogoSrc(key: SocialPlatformKey): string | null {
  return key === 'website' ? null : (SOCIAL_BRAND_LOGOS[key] ?? null);
}

export function isMonochromeDarkSocialBrand(key: SocialPlatformKey): boolean {
  return MONOCHROME_DARK_BRANDS.has(key);
}
