import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { TENANT_PERMISSIONS } from '@/entities/workspace';
import {
  deleteSessionAndAudioUseCase,
  deleteSessionsAndAudioUseCase,
  listSessionAnswersWithAudioUseCase,
  streamAdminAnswerAudioUseCase,
} from '@/features/export-responses/server';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import {
  getRequestId,
  parseJsonBody,
  parseUuidParam,
  problemResponse,
  requireTenantPermissionRoute,
} from '../_lib/handler';

const bulkDeleteSessionsSchema = z.strictObject({
  sessionIds: z.array(z.uuid()).min(1, 'Pilih minimal 1 sesi untuk dihapus.').max(100),
});

export async function adminGetSessionAnswersHandler(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(request, TENANT_PERMISSIONS.RESPONSES_READ);
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const { sessionId } = await context.params;
  const id = parseUuidParam(sessionId);
  if (!id) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'ID sesi tidak valid.', 400),
      requestId,
    );
  }

  const query = request.nextUrl.searchParams.get('q') ?? undefined;
  const tenantScope = admin.value.isMasterAdmin ? undefined : admin.value.tenantId;
  const payload = await listSessionAnswersWithAudioUseCase(id, query, tenantScope);
  if (!payload) {
    return problemResponse(
      appError(ERROR_CODES.SESSION_NOT_FOUND, 'Sesi wawancara tidak ditemukan.', 404),
      requestId,
    );
  }

  return NextResponse.json({
    totalCount: payload.totalCount,
    items: payload.items,
  });
}

export async function adminStreamAnswerAudioHandler(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string; answerId: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(request, TENANT_PERMISSIONS.RESPONSES_READ);
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const { sessionId, answerId } = await context.params;
  const validSessionId = parseUuidParam(sessionId);
  const validAnswerId = parseUuidParam(answerId);
  if (!validSessionId || !validAnswerId) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'Parameter sesi atau jawaban tidak valid.', 400),
      requestId,
    );
  }

  const download = request.nextUrl.searchParams.get('download') === '1';
  const tenantScope = admin.value.isMasterAdmin ? undefined : admin.value.tenantId;
  const res = await streamAdminAnswerAudioUseCase({
    sessionId: validSessionId,
    answerId: validAnswerId,
    tenantId: tenantScope,
    rangeHeader: request.headers.get('range'),
    download,
  });

  if (!res.ok) {
    return problemResponse(res.error, requestId);
  }
  return res.value;
}

export async function adminDeleteSessionHandler(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(
    request,
    TENANT_PERMISSIONS.RESPONSES_MANAGE,
    { checkOrigin: true },
  );
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const { sessionId } = await context.params;
  const id = parseUuidParam(sessionId);
  if (!id) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'ID sesi tidak valid.', 400),
      requestId,
    );
  }

  const tenantScope = admin.value.isMasterAdmin ? undefined : admin.value.tenantId;
  const deleted = await deleteSessionAndAudioUseCase(id, tenantScope);
  if (!deleted) {
    return problemResponse(
      appError(ERROR_CODES.SESSION_NOT_FOUND, 'Sesi wawancara tidak ditemukan.', 404),
      requestId,
    );
  }
  return new NextResponse(null, { status: 204 });
}

export async function adminBulkDeleteSessionsHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(
    request,
    TENANT_PERMISSIONS.RESPONSES_MANAGE,
    { checkOrigin: true },
  );
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const parsed = await parseJsonBody(request, bulkDeleteSessionsSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const tenantScope = admin.value.isMasterAdmin ? undefined : admin.value.tenantId;
  const result = await deleteSessionsAndAudioUseCase(parsed.value.sessionIds, tenantScope);
  return NextResponse.json(result);
}
