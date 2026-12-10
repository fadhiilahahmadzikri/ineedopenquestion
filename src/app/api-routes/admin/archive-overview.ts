import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { TENANT_PERMISSIONS } from '@/entities/workspace';
import { resolveAdminReadTenantScope } from '@/features/admin-auth/server';
import { getArchiveOverviewUseCase } from '@/features/archive-audio/server';
import { getRequestId, problemResponse, requireTenantPermissionRoute } from '../_lib/handler';

export async function adminArchiveOverviewHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(request, TENANT_PERMISSIONS.RESPONSES_READ);
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const readTenantId = resolveAdminReadTenantScope(
    admin.value,
    request.nextUrl.searchParams.get('tenantId'),
  );
  const overview = await getArchiveOverviewUseCase(
    readTenantId,
    readTenantId ?? admin.value.tenantId,
  );
  return NextResponse.json(overview);
}
