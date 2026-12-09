import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { listPublicPublishedInterviews } from '@/entities/interview/server';
import { RATE_LIMIT_WINDOWS } from '@/shared/config';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import { enforceRateLimit, getClientIp, getRequestId, problemResponse } from '../_lib/handler';

const querySchema = z.object({
  q: z.string().trim().max(100).optional(),
  organizer: z.string().trim().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(60).optional(),
});

export async function getPublicInterviewsHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const ip = getClientIp(request);

  const limited = await enforceRateLimit(
    `public-interviews-catalog:${ip}`,
    RATE_LIMIT_WINDOWS.PUBLIC_CATALOG_PER_MIN,
  );
  if (!limited.ok) {
    return problemResponse(limited.error, requestId);
  }

  const parsed = querySchema.safeParse({
    q: request.nextUrl.searchParams.get('q') ?? undefined,
    organizer: request.nextUrl.searchParams.get('organizer') ?? undefined,
    limit: request.nextUrl.searchParams.get('limit') ?? undefined,
  });

  if (!parsed.success) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'Parameter pencarian tidak valid.', 400),
      requestId,
    );
  }

  const catalog = await listPublicPublishedInterviews({
    query: parsed.data.q,
    organizer: parsed.data.organizer,
    limit: parsed.data.limit ?? 48,
  });

  return NextResponse.json(catalog, {
    headers: {
      'Cache-Control': 'public, s-maxage=15, stale-while-revalidate=30',
    },
  });
}
