import { API_ROUTES, QUESTION_AUDIO_CONFIG } from '@/shared/config';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import { parsePublicHttpsUrl } from '@/shared/lib/url';

const DRIVE_FILE_ID_RE = /^[A-Za-z0-9_-]{10,}$/;
const DRIVE_PATH_FILE_RE = /\/file\/d\/([A-Za-z0-9_-]{10,})/;

export function isGoogleDriveHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase();
  return QUESTION_AUDIO_CONFIG.GOOGLE_DRIVE_HOSTS.includes(
    host as (typeof QUESTION_AUDIO_CONFIG.GOOGLE_DRIVE_HOSTS)[number],
  );
}

export function extractGoogleDriveFileId(rawUrl: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' || !isGoogleDriveHost(parsed.hostname)) {
    return null;
  }

  const pathMatch = DRIVE_PATH_FILE_RE.exec(parsed.pathname);
  if (pathMatch?.[1] && DRIVE_FILE_ID_RE.test(pathMatch[1])) {
    return pathMatch[1];
  }

  const queryId = parsed.searchParams.get('id')?.trim();
  if (queryId && DRIVE_FILE_ID_RE.test(queryId)) {
    return queryId;
  }

  return null;
}

export function buildGoogleDriveDirectDownloadUrl(fileId: string): string {
  const params = new URLSearchParams({
    id: fileId,
    export: 'download',
    confirm: 't',
  });
  return `https://drive.usercontent.google.com/download?${params.toString()}`;
}

export function buildGoogleDriveShareViewUrl(fileId: string): string {
  return `https://drive.google.com/file/d/${encodeURIComponent(fileId.trim())}/view`;
}

export function validateQuestionAudioUrl(rawUrl: string): Result<string, AppError> {
  const trimmed = rawUrl.trim();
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
          'Link Google Drive harus menunjuk langsung ke satu file audio (/file/d/ID/view atau ?id=ID).',
          400,
        ),
      );
    }
  }

  return ok(trimmed);
}

export function resolveBackendQuestionAudioSrc(
  slug: string,
  questionId: string,
  promptAudioUrl?: string,
): string | null {
  const raw = promptAudioUrl?.trim();
  if (!raw) return null;
  if (extractGoogleDriveFileId(raw)) {
    return API_ROUTES.PUBLIC_QUESTION_AUDIO(slug, questionId);
  }
  const parsed = parsePublicHttpsUrl(raw);
  return parsed.ok ? parsed.value.toString() : null;
}

const AUDIO_EXT_MIME_MAP: Record<string, string> = {
  webm: 'audio/webm',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  opus: 'audio/ogg',
  wav: 'audio/wav',
  aac: 'audio/aac',
};

const VIDEO_EXT_MIME_MAP: Record<string, string> = {
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
  ogv: 'video/ogg',
  mkv: 'video/x-matroska',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
};

function inferContentTypeFromHeaders(
  rawContentType: string | null,
  contentDisposition: string | null,
  extMap: Record<string, string>,
  fallbackMime: string,
): string {
  const ct = rawContentType?.split(';')[0]?.trim().toLowerCase() ?? '';
  if (ct && ct !== 'application/octet-stream' && ct !== 'binary/octet-stream') {
    return ct;
  }

  if (contentDisposition) {
    const filenameMatch = /filename\*?=(?:UTF-8'')?["']?([^"';\r\n]+)["']?/i.exec(
      contentDisposition,
    );
    const filename = filenameMatch?.[1]?.trim().toLowerCase() ?? '';
    const dotIdx = filename.lastIndexOf('.');
    if (dotIdx !== -1) {
      const ext = filename.slice(dotIdx + 1);
      const mapped = extMap[ext];
      if (mapped) return mapped;
    }
  }

  return fallbackMime;
}

export function inferAudioContentType(
  rawContentType: string | null,
  contentDisposition: string | null,
): string {
  return inferContentTypeFromHeaders(rawContentType, contentDisposition, AUDIO_EXT_MIME_MAP, 'audio/mpeg');
}

export function inferVideoMediaContentType(
  rawContentType: string | null,
  contentDisposition: string | null,
): string {
  return inferContentTypeFromHeaders(rawContentType, contentDisposition, VIDEO_EXT_MIME_MAP, 'video/mp4');
}
