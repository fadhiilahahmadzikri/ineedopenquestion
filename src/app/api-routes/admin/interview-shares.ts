import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { TENANT_PERMISSIONS } from '@/entities/workspace';
import {
  inviteSharesBodySchema,
  revokeSharesBodySchema,
  updateVisibilitySchema,
} from '@/features/share-interview';
import {
  inviteInterviewSharesUseCase,
  listInterviewSharesForAdminUseCase,
  resendInterviewShareUseCase,
  revokeInterviewSharesUseCase,
  updateInterviewVisibilityUseCase,
} from '@/features/share-interview/server';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import {
  getRequestId,
  parseJsonBody,
  parseUuidParam,
  problemResponse,
  requireTenantPermissionRoute,
} from '../_lib/handler';

function resolveTenantScope(admin: { tenantId: string; isMasterAdmin: boolean }): string | undefined {
  return admin.isMasterAdmin ? undefined : admin.tenantId;
}

export async function adminUpdateInterviewVisibilityHandler(
  request: NextRequest,
  context: { params: Promise<{ interviewId: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(
    request,
    TENANT_PERMISSIONS.INTERVIEWS_MANAGE,
    { checkOrigin: true },
  );
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const { interviewId } = await context.params;
  const id = parseUuidParam(interviewId);
  if (!id) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'ID wawancara tidak valid.', 400),
      requestId,
    );
  }

  const parsed = await parseJsonBody(request, updateVisibilitySchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await updateInterviewVisibilityUseCase(
    resolveTenantScope(admin.value),
    admin.value.userId,
    id,
    parsed.value.visibility,
  );
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value);
}

export async function adminListInterviewSharesHandler(
  request: NextRequest,
  context: { params: Promise<{ interviewId: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(request, TENANT_PERMISSIONS.INTERVIEWS_MANAGE);
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const { interviewId } = await context.params;
  const id = parseUuidParam(interviewId);
  if (!id) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'ID wawancara tidak valid.', 400),
      requestId,
    );
  }

  const res = await listInterviewSharesForAdminUseCase(resolveTenantScope(admin.value), id);
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value);
}

export async function adminInviteInterviewSharesHandler(
  request: NextRequest,
  context: { params: Promise<{ interviewId: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(
    request,
    TENANT_PERMISSIONS.INTERVIEWS_MANAGE,
    { checkOrigin: true },
  );
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const { interviewId } = await context.params;
  const id = parseUuidParam(interviewId);
  if (!id) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'ID wawancara tidak valid.', 400),
      requestId,
    );
  }

  const parsed = await parseJsonBody(request, inviteSharesBodySchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await inviteInterviewSharesUseCase({
    tenantScope: resolveTenantScope(admin.value),
    actorUserId: admin.value.userId,
    actorVerifiedEmails: admin.value.verifiedEmails,
    interviewId: id,
    emails: parsed.value.emails,
  });
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value, { status: 201 });
}

export async function adminBulkRevokeInterviewSharesHandler(
  request: NextRequest,
  context: { params: Promise<{ interviewId: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(
    request,
    TENANT_PERMISSIONS.INTERVIEWS_MANAGE,
    { checkOrigin: true },
  );
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const { interviewId } = await context.params;
  const id = parseUuidParam(interviewId);
  if (!id) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'ID wawancara tidak valid.', 400),
      requestId,
    );
  }

  const parsed = await parseJsonBody(request, revokeSharesBodySchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await revokeInterviewSharesUseCase({
    tenantScope: resolveTenantScope(admin.value),
    actorUserId: admin.value.userId,
    interviewId: id,
    shareIds: parsed.value.shareIds,
  });
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value);
}

export async function adminRevokeSingleShareHandler(
  request: NextRequest,
  context: { params: Promise<{ interviewId: string; shareId: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(
    request,
    TENANT_PERMISSIONS.INTERVIEWS_MANAGE,
    { checkOrigin: true },
  );
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const { interviewId, shareId } = await context.params;
  const parsedInterviewId = parseUuidParam(interviewId);
  const parsedShareId = parseUuidParam(shareId);
  if (!parsedInterviewId || !parsedShareId) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'ID wawancara atau undangan tidak valid.', 400),
      requestId,
    );
  }

  const res = await revokeInterviewSharesUseCase({
    tenantScope: resolveTenantScope(admin.value),
    actorUserId: admin.value.userId,
    interviewId: parsedInterviewId,
    shareIds: [parsedShareId],
  });
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value);
}

export async function adminResendInterviewShareHandler(
  request: NextRequest,
  context: { params: Promise<{ interviewId: string; shareId: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(
    request,
    TENANT_PERMISSIONS.INTERVIEWS_MANAGE,
    { checkOrigin: true },
  );
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const { interviewId, shareId } = await context.params;
  const parsedInterviewId = parseUuidParam(interviewId);
  const parsedShareId = parseUuidParam(shareId);
  if (!parsedInterviewId || !parsedShareId) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'ID wawancara atau undangan tidak valid.', 400),
      requestId,
    );
  }

  const res = await resendInterviewShareUseCase({
    tenantScope: resolveTenantScope(admin.value),
    actorUserId: admin.value.userId,
    interviewId: parsedInterviewId,
    shareId: parsedShareId,
  });
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value);
}
