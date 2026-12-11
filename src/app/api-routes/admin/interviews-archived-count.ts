import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { countArchivedInterviewsForAdmin } from '@/entities/interview/server';
import { resolveAdminReadTenantScope } from '@/features/admin-auth/server';
import { COUNTER_BADGE_LIMITS, HTTP_HEADERS } from '@/shared/config';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import { formatCounterBadge } from '@/shared/lib/utils';
import { getRequestId, problemResponse, requireAdminRoute } from '../_lib/handler';

const querySchema = z.object({
  tenantId: z.string().trim().max(128).optional(),
});

export async function adminArchivedInterviewsCountHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireAdminRoute(request);
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const parsed = querySchema.safeParse({
    tenantId: request.nextUrl.searchParams.get('tenantId') || undefined,
  });

  if (!parsed.success) {
    return problemResponse(
      appError(
        ERROR_CODES.VALIDATION_ERROR,
        'Parameter filter arsip tidak valid.',
        400,
        parsed.error.issues,
      ),
      requestId,
    );
  }

  const tenantScope = resolveAdminReadTenantScope(admin.value, parsed.data.tenantId);
  const count = await countArchivedInterviewsForAdmin(tenantScope, {
    maxCount: COUNTER_BADGE_LIMITS.DEFAULT_MAX_COUNT,
  });

  return NextResponse.json(
    formatCounterBadge(count, COUNTER_BADGE_LIMITS.DEFAULT_MAX_COUNT),
    {
      headers: {
        [HTTP_HEADERS.CACHE_CONTROL]: 'private, no-store',
      },
    },
  );
}
