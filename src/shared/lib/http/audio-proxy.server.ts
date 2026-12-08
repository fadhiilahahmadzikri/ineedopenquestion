import 'server-only';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';

export interface ProxyRangeAudioOptions {
  rangeHeader: string | null;
  cacheControl: string;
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
  headers.set('Cache-Control', upstream.status === 206 ? 'private, no-store' : options.cacheControl);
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

export interface FetchExternalAudioBufferResult {
  buffer: ArrayBuffer;
  mime: string;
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

  const buffer = await res.value.arrayBuffer();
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
  });
}
