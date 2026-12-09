import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import {
  listTenantsOverviewUseCase,
  updateTenantStatusUseCase,
  updateWorkspaceStatusSchema,
} from '@/features/manage-tenants/server';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import {
  getRequestId,
  parseJsonBody,
  problemResponse,
  requireMasterAdminRoute,
} from '../_lib/handler';

export async function adminListTenantsHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const master = await requireMasterAdminRoute(request);
  if (!master.ok) return problemResponse(master.error, requestId);

  const items = await listTenantsOverviewUseCase();
  return NextResponse.json({ items });
}

export async function adminUpdateTenantStatusHandler(
  request: NextRequest,
  context: { params: Promise<{ tenantId: string }> },
) {
  const requestId = getRequestId(request);
  const master = await requireMasterAdminRoute(request, { checkOrigin: true });
  if (!master.ok) return problemResponse(master.error, requestId);

  const { tenantId } = await context.params;
  const cleanTenantId = tenantId.trim();
  if (!cleanTenantId || cleanTenantId.length > 128) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'ID tenant tidak valid.', 400),
      requestId,
    );
  }

  const parsed = await parseJsonBody(request, updateWorkspaceStatusSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await updateTenantStatusUseCase({
    tenantId: cleanTenantId,
    status: parsed.value.status,
    reason: parsed.value.reason,
    actorUserId: master.value.userId,
  });
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value);
}
