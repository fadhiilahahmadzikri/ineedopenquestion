import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { TENANT_PERMISSIONS } from '@/entities/workspace';
import {
  purgeAlreadyArchivedStorageUseCase,
  purgeBackedUpSessionsSchema,
  purgeBackedUpSessionsUseCase,
  runArchiveBatchSchema,
  runAudioArchiveBatchUseCase,
} from '@/features/archive-audio/server';
import {
  getRequestId,
  parseJsonBody,
  problemResponse,
  requireTenantPermissionRoute,
} from '../_lib/handler';

export async function adminArchiveRunBatchHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(request, TENANT_PERMISSIONS.RESPONSES_MANAGE, {
    checkOrigin: true,
  });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const parsed = await parseJsonBody(request, runArchiveBatchSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await runAudioArchiveBatchUseCase(
    admin.value.tenantId,
    admin.value.userId,
    parsed.value,
  );
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value);
}

export async function adminArchivePurgeHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(request, TENANT_PERMISSIONS.RESPONSES_MANAGE, {
    checkOrigin: true,
  });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const tenantScope = admin.value.isMasterAdmin ? undefined : admin.value.tenantId;
  const res = await purgeAlreadyArchivedStorageUseCase(undefined, tenantScope);
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value);
}

export async function adminArchivePurgeSessionsHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(request, TENANT_PERMISSIONS.RESPONSES_MANAGE, {
    checkOrigin: true,
  });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const parsed = await parseJsonBody(request, purgeBackedUpSessionsSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const tenantScope = admin.value.isMasterAdmin ? undefined : admin.value.tenantId;
  const res = await purgeBackedUpSessionsUseCase(parsed.value, undefined, tenantScope);
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value);
}
