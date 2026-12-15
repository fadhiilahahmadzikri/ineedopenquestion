import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { listSessionsForAdmin } from '@/entities/session/server';
import { TENANT_PERMISSIONS } from '@/entities/workspace';
import { resolveAdminReadTenantScope } from '@/features/admin-auth/server';
import { serializeAdminSessionList } from '@/features/export-responses/server';
import {
  ADMIN_SESSIONS_DEFAULT_PAGE_SIZE,
  ADMIN_SESSIONS_MAX_PAGE_SIZE,
  LIVE_PRESENCE_CONFIG,
  SESSION_STATUSES,
} from '@/shared/config';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import { getRequestId, problemResponse, requireTenantPermissionRoute } from '../_lib/handler';

const DATE_PARAM_RE = /^\d{4}-\d{2}-\d{2}$/;

const presenceKeysSchema = z
  .string()
  .trim()
  .transform((raw) =>
    raw
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  )
  .pipe(
    z
      .array(z.string().regex(LIVE_PRESENCE_CONFIG.PRESENCE_KEY_RE))
      .max(LIVE_PRESENCE_CONFIG.MAX_LOOKUP_KEYS),
  );

const querySchema = z.object({
  q: z.string().trim().max(200).optional(),
  status: z.enum(SESSION_STATUSES).optional(),
  interviewId: z.uuid().optional(),
  tenantId: z.string().trim().max(128).optional(),
  presenceKeys: presenceKeysSchema.optional(),
  dateFrom: z.string().regex(DATE_PARAM_RE).optional(),
  dateTo: z.string().regex(DATE_PARAM_RE).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce
    .number()
    .int()
    .min(1)
    .max(ADMIN_SESSIONS_MAX_PAGE_SIZE)
    .default(ADMIN_SESSIONS_DEFAULT_PAGE_SIZE),
});

export async function adminListSessionsHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(request, TENANT_PERMISSIONS.RESPONSES_READ);
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const sp = request.nextUrl.searchParams;
  const parsed = querySchema.safeParse({
    q: sp.get('q') || undefined,
    status: sp.get('status') || undefined,
    interviewId: sp.get('interviewId') || undefined,
    tenantId: sp.get('tenantId') || undefined,
    presenceKeys: sp.get('presenceKeys') || undefined,
    dateFrom: sp.get('dateFrom') || undefined,
    dateTo: sp.get('dateTo') || undefined,
    page: sp.get('page') || 1,
    pageSize: sp.get('pageSize') || ADMIN_SESSIONS_DEFAULT_PAGE_SIZE,
  });

  if (!parsed.success) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'Parameter pencarian tidak valid.', 400, parsed.error.issues),
      requestId,
    );
  }

  const tenantScope = resolveAdminReadTenantScope(admin.value, parsed.data.tenantId);

  const result = await listSessionsForAdmin({
    tenantId: tenantScope,
    query: parsed.data.q,
    status: parsed.data.status,
    interviewId: parsed.data.interviewId,
    presenceKeys: parsed.data.presenceKeys,
    dateFrom: parsed.data.dateFrom,
    dateTo: parsed.data.dateTo,
    page: parsed.data.page,
    pageSize: parsed.data.pageSize,
  });

  return NextResponse.json(serializeAdminSessionList(result));
}
