import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { buildStructuredExportJson } from '@/entities/session/server';
import { TENANT_PERMISSIONS } from '@/entities/workspace';
import { resolveAdminReadTenantScope } from '@/features/admin-auth/server';
import { buildExportSessionsPage } from '@/features/export-responses/server';
import { EXPORT_CONFIG } from '@/shared/config';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import { getRequestId, problemResponse, requireTenantPermissionRoute } from '../_lib/handler';

const exportQuerySchema = z.object({
  interviewId: z.uuid().optional(),
  sessionId: z.uuid().optional(),
  sessionIds: z.array(z.uuid()).max(100).optional(),
  tenantId: z.string().trim().max(128).optional(),
  status: z.enum(['in_progress', 'completed', 'abandoned']).optional(),
  q: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce
    .number()
    .int()
    .min(1)
    .max(EXPORT_CONFIG.MAX_SESSION_PAGE_SIZE)
    .default(EXPORT_CONFIG.DEFAULT_SESSION_PAGE_SIZE),
  includeHistory: z.enum(['0', '1']).optional(),
  download: z.enum(['0', '1']).optional(),
});

export async function adminExportHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(request, TENANT_PERMISSIONS.RESPONSES_READ);
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const sp = request.nextUrl.searchParams;
  const rawSessionIds = sp.get('sessionIds')?.trim();
  const sessionIdsList = rawSessionIds
    ? rawSessionIds
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean)
    : undefined;

  const parsed = exportQuerySchema.safeParse({
    interviewId: sp.get('interviewId') || undefined,
    sessionId: sp.get('sessionId') || undefined,
    sessionIds: sessionIdsList,
    tenantId: sp.get('tenantId') || undefined,
    status: sp.get('status') || undefined,
    q: sp.get('q') || undefined,
    page: sp.get('page') || 1,
    pageSize: sp.get('pageSize') || EXPORT_CONFIG.DEFAULT_SESSION_PAGE_SIZE,
    includeHistory: sp.get('includeHistory') || undefined,
    download: sp.get('download') || undefined,
  });

  if (!parsed.success) {
    return problemResponse(
      appError(
        ERROR_CODES.VALIDATION_ERROR,
        'Parameter unduhan jawaban tidak valid.',
        400,
        parsed.error.issues,
      ),
      requestId,
    );
  }

  const tenantScope = resolveAdminReadTenantScope(admin.value, parsed.data.tenantId);

  const payload = await buildExportSessionsPage({
    tenantId: tenantScope,
    interviewId: parsed.data.interviewId,
    sessionId: parsed.data.sessionId,
    sessionIds: parsed.data.sessionIds,
    status: parsed.data.status,
    query: parsed.data.q,
    page: parsed.data.page,
    pageSize: parsed.data.pageSize,
    includeHistory: parsed.data.includeHistory === '1',
  });

  if (parsed.data.download === '1') {
    const body = buildStructuredExportJson(payload.sessions);
    return new NextResponse(body, {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${EXPORT_CONFIG.JSON_FILENAME}"`,
      },
    });
  }

  return NextResponse.json(payload);
}
