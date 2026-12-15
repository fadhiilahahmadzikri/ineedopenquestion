import {
  API_ROUTES,
  PROMPT_MEDIA_DEFAULTS,
  PROMPT_MEDIA_EMBED_POLICY,
  PROMPT_MEDIA_LIMITS,
  type PromptMediaConfig,
  type PromptMediaKind,
  type PromptMediaOrientation,
} from '@/shared/config';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import { parsePublicHttpsUrl } from '@/shared/lib/url';
import {
  buildGoogleDriveShareViewUrl,
  extractGoogleDriveFileId,
  isGoogleDriveHost,
  validateQuestionAudioUrl,
} from './question-audio';

export type ResolvedPromptMediaMode = 'video' | 'image' | 'embed';

export interface ResolvedPromptMedia {
  rawUrl: string;
  mode: ResolvedPromptMediaMode;
  src: string;
  fallbackEmbedSrc?: string | null;
  externalUrl: string;
  thumbnailUrl: string | null;
  driveFileId: string | null;
  providerLabel: string;
  supportsEndedEvent: boolean;
  orientation: PromptMediaOrientation;
  autoRotate: boolean;
  autoPlayAfterAudio: boolean;
  hasPostMediaAudio: boolean;
  postMediaAudioSrt?: string;
  revealQuestionAfterMedia: boolean;
}

export interface ResolveQuestionMediaContext {
  publicInterviewSlug?: string;
  questionId?: string;
  adminPreview?: boolean;
}

function getFileExtensionFromUrl(url: URL): string {
  const path = url.pathname.toLowerCase();
  const lastSegment = path.split('/').pop() ?? '';
  const dotIdx = lastSegment.lastIndexOf('.');
  if (dotIdx < 0) return '';
  return lastSegment.slice(dotIdx + 1);
}

function extractYouTubeVideoId(url: URL): string | null {
  const host = url.hostname.toLowerCase();
  if (
    !PROMPT_MEDIA_LIMITS.YOUTUBE_HOSTS.includes(
      host as (typeof PROMPT_MEDIA_LIMITS.YOUTUBE_HOSTS)[number],
    )
  ) {
    return null;
  }

  if (host === 'youtu.be') {
    const id = url.pathname.replace(/^\/+/, '').split('/')[0]?.trim();
    return id && /^[A-Za-z0-9_-]{6,32}$/.test(id) ? id : null;
  }

  const watchId = url.searchParams.get('v')?.trim();
  if (watchId && /^[A-Za-z0-9_-]{6,32}$/.test(watchId)) {
    return watchId;
  }

  const parts = url.pathname.split('/').filter(Boolean);
  if (parts.length >= 2 && (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live')) {
    const segId = parts[1]?.trim();
    return segId && /^[A-Za-z0-9_-]{6,32}$/.test(segId) ? segId : null;
  }

  return null;
}

function extractVimeoVideoId(url: URL): string | null {
  const host = url.hostname.toLowerCase();
  if (
    !PROMPT_MEDIA_LIMITS.VIMEO_HOSTS.includes(
      host as (typeof PROMPT_MEDIA_LIMITS.VIMEO_HOSTS)[number],
    )
  ) {
    return null;
  }

  const parts = url.pathname.split('/').filter(Boolean);
  for (let i = parts.length - 1; i >= 0; i--) {
    const candidate = parts[i];
    if (candidate && /^\d{5,15}$/.test(candidate)) {
      return candidate;
    }
  }
  return null;
}

/**
 * Validates that a question media URL is a safe public HTTPS link (and for Google Drive links,
 * points directly to a specific file ID rather than a folder or account homepage).
 */
export function validateQuestionMediaUrl(rawUrl: string): Result<string, AppError> {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return err(appError(ERROR_CODES.VALIDATION_ERROR, 'Tautan media pertanyaan wajib diisi.', 400));
  }
  if (trimmed.length > PROMPT_MEDIA_LIMITS.URL_MAX) {
    return err(
      appError(
        ERROR_CODES.VALIDATION_ERROR,
        `Tautan media maksimal ${PROMPT_MEDIA_LIMITS.URL_MAX} karakter.`,
        400,
      ),
    );
  }

  const parsedRes = parsePublicHttpsUrl(trimmed);
  if (!parsedRes.ok) {
    return parsedRes;
  }

  const url = parsedRes.value;
  if (isGoogleDriveHost(url.hostname)) {
    const fileId = extractGoogleDriveFileId(trimmed);
    if (!fileId) {
      return err(
        appError(
          ERROR_CODES.VALIDATION_ERROR,
          'Link Google Drive harus menunjuk langsung ke satu file video atau gambar (/file/d/ID/view atau ?id=ID).',
          400,
        ),
      );
    }
  }

  return ok(trimmed);
}

/**
 * Normalizes partial media configuration into a clean persistable object or `undefined`
 * when no URL is configured.
 */
export function normalizePromptMediaConfig(
  input?: Partial<PromptMediaConfig> | null,
): PromptMediaConfig | undefined {
  const trimmedUrl = input?.url?.trim();
  if (!trimmedUrl) return undefined;

  const postAudioUrl = input?.postMediaAudioUrl?.trim();
  const postAudioSrt = input?.postMediaAudioSrt?.trim();
  const postAudioCacheKey = input?.postMediaAudioCacheKey?.trim();
  const postAudioSourceUrl = input?.postMediaAudioSrtSourceUrl?.trim();
  const postAudioSha = input?.postMediaAudioSrtAudioSha256?.trim();

  return {
    url: trimmedUrl,
    kind: input?.kind ?? PROMPT_MEDIA_DEFAULTS.KIND,
    orientation: input?.orientation ?? PROMPT_MEDIA_DEFAULTS.ORIENTATION,
    autoRotate: input?.autoRotate ?? PROMPT_MEDIA_DEFAULTS.AUTO_ROTATE,
    autoPlayAfterAudio: input?.autoPlayAfterAudio ?? PROMPT_MEDIA_DEFAULTS.AUTO_PLAY_AFTER_AUDIO,
    ...(postAudioUrl
      ? {
          postMediaAudioUrl: postAudioUrl,
          ...(postAudioSrt ? { postMediaAudioSrt: postAudioSrt } : {}),
          ...(postAudioCacheKey ? { postMediaAudioCacheKey: postAudioCacheKey } : {}),
          ...(postAudioSrt && postAudioSourceUrl
            ? { postMediaAudioSrtSourceUrl: postAudioSourceUrl }
            : {}),
          ...(postAudioSrt && postAudioSha ? { postMediaAudioSrtAudioSha256: postAudioSha } : {}),
          ...(postAudioSrt && input?.postMediaAudioSrtMeta
            ? { postMediaAudioSrtMeta: input.postMediaAudioSrtMeta }
            : {}),
        }
      : {}),
    ...(input?.revealQuestionAfterMedia !== undefined
      ? { revealQuestionAfterMedia: input.revealQuestionAfterMedia }
      : {}),
  };
}

function inferAutoModeFromUrl(
  url: URL,
  driveFileId: string | null,
  youTubeId: string | null,
  vimeoId: string | null,
): { mode: ResolvedPromptMediaMode; providerLabel: string } {
  if (driveFileId) {
    return { mode: 'embed', providerLabel: 'Google Drive' };
  }
  if (youTubeId) {
    return { mode: 'embed', providerLabel: 'YouTube' };
  }
  if (vimeoId) {
    return { mode: 'embed', providerLabel: 'Vimeo' };
  }

  const ext = getFileExtensionFromUrl(url);
  if (
    PROMPT_MEDIA_LIMITS.DIRECT_IMAGE_EXTS.includes(
      ext as (typeof PROMPT_MEDIA_LIMITS.DIRECT_IMAGE_EXTS)[number],
    )
  ) {
    return { mode: 'image', providerLabel: 'Gambar Langsung' };
  }
  if (
    PROMPT_MEDIA_LIMITS.DIRECT_VIDEO_EXTS.includes(
      ext as (typeof PROMPT_MEDIA_LIMITS.DIRECT_VIDEO_EXTS)[number],
    )
  ) {
    return { mode: 'video', providerLabel: 'Video Langsung' };
  }

  return { mode: 'embed', providerLabel: url.hostname.replace(/^www\./, '') };
}

/**
 * Resolves any persisted HTTPS media attachment (Google Drive link, direct video/image URL,
 * YouTube, Vimeo, or embeddable link) into unified runtime player instructions.
 */
export function resolveQuestionMediaPresentation(
  media?: PromptMediaConfig | null,
  context?: ResolveQuestionMediaContext,
): ResolvedPromptMedia | null {
  const rawUrl = media?.url?.trim();
  if (!rawUrl) return null;

  const parsedRes = parsePublicHttpsUrl(rawUrl);
  if (!parsedRes.ok) return null;

  const url = parsedRes.value;
  const driveFileId = extractGoogleDriveFileId(rawUrl);
  const youTubeId = extractYouTubeVideoId(url);
  const vimeoId = extractVimeoVideoId(url);
  const requestedKind: PromptMediaKind = media?.kind ?? PROMPT_MEDIA_DEFAULTS.KIND;
  const orientation: PromptMediaOrientation =
    media?.orientation ?? PROMPT_MEDIA_DEFAULTS.ORIENTATION;
  const autoRotate = media?.autoRotate ?? PROMPT_MEDIA_DEFAULTS.AUTO_ROTATE;
  const autoPlayAfterAudio =
    media?.autoPlayAfterAudio ?? PROMPT_MEDIA_DEFAULTS.AUTO_PLAY_AFTER_AUDIO;
  const rawPostAudio = media?.postMediaAudioUrl?.trim() ?? '';
  const hasPostMediaAudio = Boolean(rawPostAudio && validateQuestionAudioUrl(rawPostAudio).ok);
  const postMediaAudioSrt =
    hasPostMediaAudio && media?.postMediaAudioSrt?.trim()
      ? media.postMediaAudioSrt.trim()
      : undefined;
  const revealQuestionAfterMedia =
    media?.revealQuestionAfterMedia ?? PROMPT_MEDIA_DEFAULTS.REVEAL_QUESTION_AFTER_MEDIA;

  const autoInferred = inferAutoModeFromUrl(url, driveFileId, youTubeId, vimeoId);

  let mode: ResolvedPromptMediaMode = autoInferred.mode;
  if (requestedKind === 'image') {
    mode = 'image';
  } else if (requestedKind === 'embed') {
    mode = 'embed';
  } else if (requestedKind === 'video') {
    mode = driveFileId || youTubeId || vimeoId ? 'embed' : 'video';
  }

  if (driveFileId) {
    const externalUrl = buildGoogleDriveShareViewUrl(driveFileId);
    const thumbnailUrl = `${PROMPT_MEDIA_EMBED_POLICY.GOOGLE_DRIVE_THUMBNAIL_URL}?id=${encodeURIComponent(driveFileId)}&sz=w1600`;
    const previewEmbedUrl = `${PROMPT_MEDIA_EMBED_POLICY.GOOGLE_DRIVE_FILE_BASE_URL}/${encodeURIComponent(driveFileId)}/preview`;

    const publicStreamSrc =
      context?.publicInterviewSlug && context?.questionId
        ? API_ROUTES.PUBLIC_QUESTION_MEDIA(context.publicInterviewSlug, context.questionId)
        : null;
    const adminStreamSrc = context?.adminPreview
      ? API_ROUTES.ADMIN_QUESTION_MEDIA_PREVIEW(rawUrl)
      : null;
    const nativeStreamSrc = publicStreamSrc ?? adminStreamSrc;

    const shouldStreamDriveVideo =
      mode !== 'image' && requestedKind !== 'embed' && Boolean(nativeStreamSrc);

    if (shouldStreamDriveVideo && nativeStreamSrc) {
      return {
        rawUrl,
        mode: 'video',
        src: nativeStreamSrc,
        fallbackEmbedSrc: previewEmbedUrl,
        externalUrl,
        thumbnailUrl,
        driveFileId,
        providerLabel: 'Google Drive',
        supportsEndedEvent: true,
        orientation,
        autoRotate,
        autoPlayAfterAudio,
        hasPostMediaAudio,
        ...(postMediaAudioSrt ? { postMediaAudioSrt } : {}),
        revealQuestionAfterMedia,
      };
    }

    const src = mode === 'image' ? thumbnailUrl : previewEmbedUrl;

    return {
      rawUrl,
      mode,
      src,
      externalUrl,
      thumbnailUrl,
      driveFileId,
      providerLabel: 'Google Drive',
      supportsEndedEvent: false,
      orientation,
      autoRotate,
      autoPlayAfterAudio,
      hasPostMediaAudio,
      ...(postMediaAudioSrt ? { postMediaAudioSrt } : {}),
      revealQuestionAfterMedia,
    };
  }

  if (youTubeId) {
    const thumbnailUrl = `${PROMPT_MEDIA_EMBED_POLICY.YOUTUBE_THUMBNAIL_BASE_URL}/${encodeURIComponent(youTubeId)}/hqdefault.jpg`;
    const embedUrl = `${PROMPT_MEDIA_EMBED_POLICY.YOUTUBE_EMBED_BASE_URL}/${encodeURIComponent(youTubeId)}?autoplay=1&rel=0&playsinline=1`;

    return {
      rawUrl,
      mode: mode === 'image' ? 'image' : 'embed',
      src: mode === 'image' ? thumbnailUrl : embedUrl,
      externalUrl: url.toString(),
      thumbnailUrl,
      driveFileId: null,
      providerLabel: 'YouTube',
      supportsEndedEvent: false,
      orientation,
      autoRotate,
      autoPlayAfterAudio,
      hasPostMediaAudio,
      ...(postMediaAudioSrt ? { postMediaAudioSrt } : {}),
      revealQuestionAfterMedia,
    };
  }

  if (vimeoId && mode !== 'image') {
    return {
      rawUrl,
      mode: 'embed',
      src: `${PROMPT_MEDIA_EMBED_POLICY.VIMEO_EMBED_BASE_URL}/${encodeURIComponent(vimeoId)}?autoplay=1`,
      externalUrl: url.toString(),
      thumbnailUrl: null,
      driveFileId: null,
      providerLabel: 'Vimeo',
      supportsEndedEvent: false,
      orientation,
      autoRotate,
      autoPlayAfterAudio,
      hasPostMediaAudio,
      ...(postMediaAudioSrt ? { postMediaAudioSrt } : {}),
      revealQuestionAfterMedia,
    };
  }

  return {
    rawUrl,
    mode,
    src: url.toString(),
    externalUrl: url.toString(),
    thumbnailUrl: mode === 'image' ? url.toString() : null,
    driveFileId: null,
    providerLabel: autoInferred.providerLabel,
    supportsEndedEvent: mode === 'video',
    orientation,
    autoRotate,
    autoPlayAfterAudio,
    hasPostMediaAudio,
    ...(postMediaAudioSrt ? { postMediaAudioSrt } : {}),
    revealQuestionAfterMedia,
  };
}
