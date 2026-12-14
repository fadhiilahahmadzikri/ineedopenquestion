import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { TENANT_PERMISSIONS } from '@/entities/workspace';
import {
  createSttConnectorSchema,
  updateSttConnectorSchema,
  updateTenantSttSettingsSchema,
} from '@/shared/lib/stt';
import {
  createSttConnector,
  deleteSttConnector,
  listTenantSttOverview,
  testSavedSttConnector,
  updateSttConnector,
  updateTenantSttSettings,
} from '@/shared/lib/stt/index.server';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import {
  getRequestId,
  parseJsonBody,
  parseUuidParam,
  problemResponse,
  resolveAdminTargetTenantId,
  requireTenantPermissionRoute,
} from '../_lib/handler';

async function resolveTargetTenantForConnectors(request: NextRequest, checkOrigin: boolean) {
  const admin = await requireTenantPermissionRoute(request, TENANT_PERMISSIONS.WEBHOOKS_MANAGE, {
    checkOrigin,
  });
  if (!admin.ok) return admin;

  const target = await resolveAdminTargetTenantId(
    admin.value,
    request.nextUrl.searchParams.get('tenantId'),
  );
  if (!target.ok) return target;

  return {
    ok: true as const,
    value: {
      adminUserId: admin.value.userId,
      tenantId: target.value,
    },
  };
}

export async function adminSttConnectorsListHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const resolved = await resolveTargetTenantForConnectors(request, false);
  if (!resolved.ok) return problemResponse(resolved.error, requestId);

  const overview = await listTenantSttOverview(resolved.value.tenantId);
  return NextResponse.json(overview);
}

export async function adminSttConnectorCreateHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const resolved = await resolveTargetTenantForConnectors(request, true);
  if (!resolved.ok) return problemResponse(resolved.error, requestId);

  const parsed = await parseJsonBody(request, createSttConnectorSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await createSttConnector({
    tenantId: resolved.value.tenantId,
    adminUserId: resolved.value.adminUserId,
    name: parsed.value.name,
    apiKey: parsed.value.apiKey,
    isEnabled: parsed.value.isEnabled,
  });
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value, { status: 201 });
}

export async function adminSttConnectorUpdateHandler(
  request: NextRequest,
  context: { params: Promise<{ connectorId: string }> },
) {
  const requestId = getRequestId(request);
  const resolved = await resolveTargetTenantForConnectors(request, true);
  if (!resolved.ok) return problemResponse(resolved.error, requestId);

  const { connectorId } = await context.params;
  const id = parseUuidParam(connectorId);
  if (!id) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'ID konektor tidak valid.', 400),
      requestId,
    );
  }

  const parsed = await parseJsonBody(request, updateSttConnectorSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await updateSttConnector({
    tenantId: resolved.value.tenantId,
    connectorId: id,
    name: parsed.value.name,
    apiKey: parsed.value.apiKey,
    isEnabled: parsed.value.isEnabled,
    priority: parsed.value.priority,
    resetHealth: parsed.value.resetHealth,
  });
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value);
}

export async function adminSttConnectorDeleteHandler(
  request: NextRequest,
  context: { params: Promise<{ connectorId: string }> },
) {
  const requestId = getRequestId(request);
  const resolved = await resolveTargetTenantForConnectors(request, true);
  if (!resolved.ok) return problemResponse(resolved.error, requestId);

  const { connectorId } = await context.params;
  const id = parseUuidParam(connectorId);
  if (!id) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'ID konektor tidak valid.', 400),
      requestId,
    );
  }

  const res = await deleteSttConnector(resolved.value.tenantId, id);
  if (!res.ok) return problemResponse(res.error, requestId);

  return new NextResponse(null, { status: 204 });
}

export async function adminSttConnectorTestHandler(
  request: NextRequest,
  context: { params: Promise<{ connectorId: string }> },
) {
  const requestId = getRequestId(request);
  const resolved = await resolveTargetTenantForConnectors(request, true);
  if (!resolved.ok) return problemResponse(resolved.error, requestId);

  const { connectorId } = await context.params;
  const id = parseUuidParam(connectorId);
  if (!id) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'ID konektor tidak valid.', 400),
      requestId,
    );
  }

  const res = await testSavedSttConnector(resolved.value.tenantId, id);
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value);
}

export async function adminSttConnectorSettingsUpdateHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const resolved = await resolveTargetTenantForConnectors(request, true);
  if (!resolved.ok) return problemResponse(resolved.error, requestId);

  const parsed = await parseJsonBody(request, updateTenantSttSettingsSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await updateTenantSttSettings(resolved.value.tenantId, parsed.value);
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value);
}
