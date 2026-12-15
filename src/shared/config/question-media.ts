import type { PromptAudioSrtMeta } from './archive-stages';

export const PROMPT_MEDIA_KINDS = ['auto', 'video', 'image', 'embed'] as const;
export type PromptMediaKind = (typeof PROMPT_MEDIA_KINDS)[number];

export const PROMPT_MEDIA_ORIENTATIONS = ['landscape', 'auto', 'portrait'] as const;
export type PromptMediaOrientation = (typeof PROMPT_MEDIA_ORIENTATIONS)[number];

export interface PromptMediaConfig {
  url: string;
  kind?: PromptMediaKind;
  orientation?: PromptMediaOrientation;
  autoRotate?: boolean;
  autoPlayAfterAudio?: boolean;
  postMediaAudioUrl?: string;
  postMediaAudioSrt?: string;
  postMediaAudioCacheKey?: string;
  postMediaAudioSrtSourceUrl?: string;
  postMediaAudioSrtAudioSha256?: string;
  postMediaAudioSrtMeta?: PromptAudioSrtMeta;
  revealQuestionAfterMedia?: boolean;
}

export const PROMPT_MEDIA_LIMITS = {
  URL_MAX: 1500,
  DIRECT_VIDEO_EXTS: ['mp4', 'webm', 'mov', 'm4v', 'ogv', 'ogg'] as const,
  DIRECT_IMAGE_EXTS: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif', 'svg'] as const,
  YOUTUBE_HOSTS: [
    'youtube.com',
    'www.youtube.com',
    'm.youtube.com',
    'youtu.be',
    'youtube-nocookie.com',
    'www.youtube-nocookie.com',
    'music.youtube.com',
  ] as const,
  VIMEO_HOSTS: ['vimeo.com', 'player.vimeo.com'] as const,
} as const;

export const PROMPT_MEDIA_EMBED_POLICY = {
  REFERRER_POLICY: 'strict-origin-when-cross-origin',
  IFRAME_ALLOW:
    'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen',
  YOUTUBE_EMBED_BASE_URL: 'https://www.youtube-nocookie.com/embed',
  YOUTUBE_THUMBNAIL_BASE_URL: 'https://i.ytimg.com/vi',
  VIMEO_EMBED_BASE_URL: 'https://player.vimeo.com/video',
  GOOGLE_DRIVE_FILE_BASE_URL: 'https://drive.google.com/file/d',
  GOOGLE_DRIVE_THUMBNAIL_URL: 'https://drive.google.com/thumbnail',
} as const;

export const PROMPT_MEDIA_DEFAULTS = {
  KIND: 'auto' as PromptMediaKind,
  ORIENTATION: 'landscape' as PromptMediaOrientation,
  AUTO_ROTATE: true,
  AUTO_PLAY_AFTER_AUDIO: true,
  REVEAL_QUESTION_AFTER_MEDIA: true,
} as const;

export const PROMPT_MEDIA_KIND_LABELS: Record<PromptMediaKind, string> = {
  auto: 'Deteksi Otomatis',
  video: 'Video',
  image: 'Gambar',
  embed: 'Embed / Google Drive',
};

export const PROMPT_MEDIA_ORIENTATION_LABELS: Record<PromptMediaOrientation, string> = {
  landscape: 'Landscape (16:9)',
  auto: 'Otomatis',
  portrait: 'Portrait',
};
