import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { HTTP_HEADERS } from '@/shared/config';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import { exportCachedTranscriptService } from '@/shared/lib/stt/index.server';
import { getRequestId, problemResponse, requireMasterAdminRoute } from '../_lib/handler';

const querySchema = z.object({
  format: z.enum(['srt', 'vtt', 'txt', 'json']).default('srt'),
  preset: z.enum(['mascot_bubble', 'standard_subtitle']).default('standard_subtitle'),
});

export async function getAdminGroqCacheExportHandler(
  request: NextRequest,
  context: { params: Promise<{ cacheKey: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireMasterAdminRoute(request);
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const { cacheKey } = await context.params;
  if (!cacheKey || !/^[a-f0-9]{16,128}$/i.test(cacheKey)) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'Format kunci cache transkrip tidak valid.', 400),
      requestId,
    );
  }

  const parsedQuery = querySchema.safeParse({
    format: request.nextUrl.searchParams.get('format') ?? 'srt',
    preset: request.nextUrl.searchParams.get('preset') ?? 'standard_subtitle',
  });
  if (!parsedQuery.success) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'Parameter ekspor subtitel tidak valid.', 400),
      requestId,
    );
  }

  const res = await exportCachedTranscriptService(
    cacheKey,
    parsedQuery.data.format,
    parsedQuery.data.preset,
  );
  if (!res.ok) return problemResponse(res.error, requestId);

  return new NextResponse(res.value.content, {
    status: 200,
    headers: {
      [HTTP_HEADERS.CONTENT_TYPE]: res.value.contentType,
      [HTTP_HEADERS.X_REQUEST_ID]: requestId,
      'Content-Disposition': `attachment; filename="${res.value.filename}"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
