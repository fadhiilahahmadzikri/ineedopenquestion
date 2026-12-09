import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { TENANT_PERMISSIONS } from '@/entities/workspace';
import {
  createDestinationSchema,
  createDestinationUseCase,
  deleteDestinationUseCase,
  testDestinationConnectionUseCase,
  updateDestinationEnabledUseCase,
  updateDestinationSchema,
} from '@/features/archive-audio/server';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import {
  getRequestId,
  parseJsonBody,
  parseUuidParam,
  problemResponse,
  requireTenantPermissionRoute,
} from '../_lib/handler';

export async function adminArchiveCreateDestinationHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(request, TENANT_PERMISSIONS.WEBHOOKS_MANAGE, {
    checkOrigin: true,
  });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const parsed = await parseJsonBody(request, createDestinationSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await createDestinationUseCase(
    admin.value.tenantId,
    admin.value.userId,
    parsed.value,
  );
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value, { status: 201 });
}

export async function adminArchiveUpdateDestinationHandler(
  request: NextRequest,
  context: { params: Promise<{ destinationId: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(request, TENANT_PERMISSIONS.WEBHOOKS_MANAGE, {
    checkOrigin: true,
  });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const { destinationId } = await context.params;
  const id = parseUuidParam(destinationId);
  if (!id) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'Invalid destination ID.', 400),
      requestId,
    );
  }

  const parsed = await parseJsonBody(request, updateDestinationSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await updateDestinationEnabledUseCase(
    admin.value.tenantId,
    id,
    parsed.value.isEnabled,
  );
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value);
}

export async function adminArchiveDeleteDestinationHandler(
  request: NextRequest,
  context: { params: Promise<{ destinationId: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(request, TENANT_PERMISSIONS.WEBHOOKS_MANAGE, {
    checkOrigin: true,
  });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const { destinationId } = await context.params;
  const id = parseUuidParam(destinationId);
  if (!id) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'Invalid destination ID.', 400),
      requestId,
    );
  }

  const res = await deleteDestinationUseCase(admin.value.tenantId, id);
  if (!res.ok) return problemResponse(res.error, requestId);

  return new NextResponse(null, { status: 204 });
}

export async function adminArchiveTestDestinationHandler(
  request: NextRequest,
  context: { params: Promise<{ destinationId: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(request, TENANT_PERMISSIONS.WEBHOOKS_MANAGE, {
    checkOrigin: true,
  });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const { destinationId } = await context.params;
  const id = parseUuidParam(destinationId);
  if (!id) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'Invalid destination ID.', 400),
      requestId,
    );
  }

  const res = await testDestinationConnectionUseCase(admin.value.tenantId, id);
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json({ ok: true });
}
