import 'server-only';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';

export interface ProxyRangeAudioOptions {
  rangeHeader: string | null;
  cacheControl: string;
  allowPublicRangeCache?: boolean;
  maxBytes: number;
  fetchTimeoutMs: number;
  resolveContentType: (upstreamContentType: string | null, upstreamDisposition: string | null) => string;
  contentDisposition?: string;
  rejectHtmlMessage?: string;
  unaccessibleMessage?: string;
  tooLargeMessage?: string;
}

export async function proxyRangeAudioStream(
  upstreamUrl: string,
  options: ProxyRangeAudioOptions,
): Promise<Result<Response, AppError>> {
  let upstream: Response;
  try {
    upstream = await fetch(upstreamUrl, {
      headers: options.rangeHeader ? { range: options.rangeHeader } : undefined,
      redirect: 'follow',
      signal: AbortSignal.timeout(options.fetchTimeoutMs),
    });
  } catch {
    return err(
      appError(
        ERROR_CODES.AUDIO_UNACCESSIBLE,
        options.unaccessibleMessage ?? 'Gagal mengambil rekaman audio dari penyimpanan.',
        502,
      ),
    );
  }

  if (!upstream.ok && upstream.status !== 206) {
    void upstream.body?.cancel();
    const mappedStatus =
      upstream.status === 404
        ? 404
        : upstream.status === 429
          ? 429
          : upstream.status >= 500
            ? 502
            : 422;
    return err(
      appError(
        ERROR_CODES.AUDIO_UNACCESSIBLE,
        options.unaccessibleMessage ?? 'File audio tidak dapat diakses.',
        mappedStatus,
      ),
    );
  }

  const upstreamContentType = upstream.headers.get('content-type')?.toLowerCase() ?? '';
  if (
    options.rejectHtmlMessage &&
    (upstreamContentType.includes('text/html') || upstreamContentType.includes('application/xhtml'))
  ) {
    void upstream.body?.cancel();
    return err(appError(ERROR_CODES.AUDIO_UNACCESSIBLE, options.rejectHtmlMessage, 422));
  }

  const rawLength = upstream.headers.get('content-length');
  if (rawLength) {
    const parsedLength = Number.parseInt(rawLength, 10);
    if (Number.isFinite(parsedLength) && parsedLength > options.maxBytes) {
      void upstream.body?.cancel();
      return err(
        appError(
          ERROR_CODES.TOO_LARGE,
          options.tooLargeMessage ?? 'Ukuran file audio melebihi batas streaming.',
          413,
        ),
      );
    }
  }

  const headers = new Headers();
  const normalizedType = options.resolveContentType(
    upstream.headers.get('content-type'),
    upstream.headers.get('content-disposition'),
  );
  headers.set('Content-Type', normalizedType);
  headers.set('Accept-Ranges', upstream.headers.get('accept-ranges') ?? 'bytes');
  headers.set(
    'Cache-Control',
    upstream.status === 206 && !options.allowPublicRangeCache
      ? 'private, no-store'
      : options.cacheControl,
  );
  if (options.contentDisposition) {
    headers.set('Content-Disposition', options.contentDisposition);
  }

  const contentRange = upstream.headers.get('content-range');
  if (contentRange) headers.set('Content-Range', contentRange);
  if (rawLength) headers.set('Content-Length', rawLength);

  return ok(
    new Response(upstream.body, {
      status: upstream.status === 206 ? 206 : 200,
      headers,
    }),
  );
}

export interface RemoteAudioHeaderProbe {
  etag: string | null;
  lastModified: string | null;
  contentLength: number | null;
}

export interface FetchExternalAudioBufferResult extends RemoteAudioHeaderProbe {
  buffer: ArrayBuffer;
  mime: string;
}

function parseRemoteAudioHeaders(headers: Headers): RemoteAudioHeaderProbe {
  const etag = headers.get('etag')?.trim() || null;
  const lastModified = headers.get('last-modified')?.trim() || null;
  const rawLength = headers.get('content-length');
  const parsedLen = rawLength ? Number.parseInt(rawLength, 10) : Number.NaN;
  return {
    etag,
    lastModified,
    contentLength: Number.isFinite(parsedLen) && parsedLen >= 0 ? parsedLen : null,
  };
}

export async function probeRemoteAudioHeaders(
  upstreamUrl: string,
  options: Omit<
    ProxyRangeAudioOptions,
    'rangeHeader' | 'cacheControl' | 'contentDisposition'
  >,
): Promise<Result<RemoteAudioHeaderProbe, AppError>> {
  let upstream: Response;
  try {
    upstream = await fetch(upstreamUrl, {
      method: 'HEAD',
      redirect: 'follow',
      signal: AbortSignal.timeout(options.fetchTimeoutMs),
    });
  } catch {
    return err(
      appError(
        ERROR_CODES.AUDIO_UNACCESSIBLE,
        options.unaccessibleMessage ?? 'Gagal memeriksa file audio di penyimpanan.',
        502,
      ),
    );
  }

  if (!upstream.ok) {
    void upstream.body?.cancel();
    return err(
      appError(
        ERROR_CODES.AUDIO_UNACCESSIBLE,
        options.unaccessibleMessage ?? 'File audio tidak dapat diakses.',
        upstream.status === 404 ? 404 : 422,
      ),
    );
  }

  const upstreamContentType = upstream.headers.get('content-type')?.toLowerCase() ?? '';
  if (
    options.rejectHtmlMessage &&
    (upstreamContentType.includes('text/html') || upstreamContentType.includes('application/xhtml'))
  ) {
    void upstream.body?.cancel();
    return err(appError(ERROR_CODES.AUDIO_UNACCESSIBLE, options.rejectHtmlMessage, 422));
  }

  const meta = parseRemoteAudioHeaders(upstream.headers);
  if (meta.contentLength !== null && meta.contentLength > options.maxBytes) {
    void upstream.body?.cancel();
    return err(
      appError(
        ERROR_CODES.TOO_LARGE,
        options.tooLargeMessage ?? 'Ukuran file audio melebihi batas analisis.',
        413,
      ),
    );
  }

  void upstream.body?.cancel();
  return ok(meta);
}

export async function fetchExternalAudioBuffer(
  upstreamUrl: string,
  options: Omit<ProxyRangeAudioOptions, 'rangeHeader' | 'cacheControl' | 'contentDisposition'>,
): Promise<Result<FetchExternalAudioBufferResult, AppError>> {
  const res = await proxyRangeAudioStream(upstreamUrl, {
    ...options,
    rangeHeader: null,
    cacheControl: 'no-store',
  });
  if (!res.ok) return res;

  const meta = parseRemoteAudioHeaders(res.value.headers);
  let buffer: ArrayBuffer;
  try {
    buffer = await res.value.arrayBuffer();
  } catch {
    return err(
      appError(
        ERROR_CODES.AUDIO_UNACCESSIBLE,
        options.unaccessibleMessage ?? 'Koneksi terputus saat mengunduh audio.',
        502,
      ),
    );
  }
  if (buffer.byteLength > options.maxBytes) {
    return err(
      appError(
        ERROR_CODES.TOO_LARGE,
        options.tooLargeMessage ?? 'Ukuran file audio melebihi batas.',
        413,
      ),
    );
  }

  return ok({
    buffer,
    mime: res.value.headers.get('Content-Type') || 'audio/webm',
    etag: meta.etag,
    lastModified: meta.lastModified,
    contentLength: meta.contentLength ?? buffer.byteLength,
  });
}
