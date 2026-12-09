import 'server-only';
import type { NextRequest } from 'next/server';
import { TENANT_PERMISSIONS } from '@/entities/workspace';
import { streamSessionSelfieFromStorage } from '@/features/capture-selfie/server';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import {
  getRequestId,
  parseUuidParam,
  problemResponse,
  requireTenantPermissionRoute,
} from '../_lib/handler';

export async function adminStreamSessionSelfieHandler(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(request, TENANT_PERMISSIONS.RESPONSES_READ);
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const { sessionId } = await context.params;
  const validSessionId = parseUuidParam(sessionId);
  if (!validSessionId) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'ID sesi tidak valid.', 400),
      requestId,
    );
  }

  const download = request.nextUrl.searchParams.get('download') === '1';
  const tenantScope = admin.value.isMasterAdmin ? undefined : admin.value.tenantId;
  const res = await streamSessionSelfieFromStorage({
    sessionId: validSessionId,
    tenantId: tenantScope,
    download,
  });
  if (!res.ok) return problemResponse(res.error, requestId);
  return res.value;
}
