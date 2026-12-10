import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import {
  getInterviewAccessTargetById,
  getInterviewByIdForAdmin,
  updateInterviewStatus,
} from '@/entities/interview/server';
import { TENANT_PERMISSIONS } from '@/entities/workspace';
import {
  replaceInterviewDestinationsUseCase,
  toggleInterviewDestinationLinkUseCase,
} from '@/features/archive-audio/server';
import { deleteInterviewAndPurgeUseCase } from '@/features/import-interview/server';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import {
  getRequestId,
  parseJsonBody,
  parseUuidParam,
  problemResponse,
  requireTenantPermissionRoute,
} from '../_lib/handler';

const updateStatusSchema = z.strictObject({
  status: z.enum(['published', 'archived']),
});

const replaceDestinationsSchema = z.strictObject({
  destinationIds: z.array(z.uuid()).max(20),
});

const toggleDestinationSchema = z.strictObject({
  destinationId: z.uuid(),
  isActive: z.boolean(),
});

export async function adminGetInterviewDefinitionHandler(
  request: NextRequest,
  context: { params: Promise<{ interviewId: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(
    request,
    TENANT_PERMISSIONS.INTERVIEWS_MANAGE,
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

  const tenantScope = admin.value.isMasterAdmin ? undefined : admin.value.tenantId;
  const interview = await getInterviewByIdForAdmin(tenantScope, id);
  if (!interview || !interview.definition) {
    return problemResponse(
      appError(ERROR_CODES.INTERVIEW_NOT_FOUND, 'Wawancara tidak ditemukan.', 404),
      requestId,
    );
  }

  return NextResponse.json({
    interviewId: interview.id,
    slug: interview.slug,
    title: interview.title,
    definition: interview.definition,
  });
}

export async function adminUpdateInterviewStatusHandler(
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

  const parsed = await parseJsonBody(request, updateStatusSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const tenantScope = admin.value.isMasterAdmin ? undefined : admin.value.tenantId;
  const res = await updateInterviewStatus(tenantScope, id, parsed.value.status);
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value);
}

export async function adminDeleteInterviewHandler(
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

  const tenantScope = admin.value.isMasterAdmin ? undefined : admin.value.tenantId;
  const res = await deleteInterviewAndPurgeUseCase(tenantScope, id);
  if (!res.ok) return problemResponse(res.error, requestId);

  return new NextResponse(null, { status: 204 });
}

export async function adminReplaceInterviewDestinationsHandler(
  request: NextRequest,
  context: { params: Promise<{ interviewId: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(
    request,
    TENANT_PERMISSIONS.WEBHOOKS_MANAGE,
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

  const parsed = await parseJsonBody(request, replaceDestinationsSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const tenantScope = admin.value.isMasterAdmin ? undefined : admin.value.tenantId;
  const target = await getInterviewAccessTargetById(tenantScope, id);
  if (!target) {
    return problemResponse(
      appError(ERROR_CODES.INTERVIEW_NOT_FOUND, 'Wawancara tidak ditemukan.', 404),
      requestId,
    );
  }

  const res = await replaceInterviewDestinationsUseCase(
    target.tenantId,
    id,
    parsed.value.destinationIds,
  );
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json({ destinationIds: res.value });
}

export async function adminToggleInterviewDestinationHandler(
  request: NextRequest,
  context: { params: Promise<{ interviewId: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(
    request,
    TENANT_PERMISSIONS.WEBHOOKS_MANAGE,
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

  const parsed = await parseJsonBody(request, toggleDestinationSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const tenantScope = admin.value.isMasterAdmin ? undefined : admin.value.tenantId;
  const target = await getInterviewAccessTargetById(tenantScope, id);
  if (!target) {
    return problemResponse(
      appError(ERROR_CODES.INTERVIEW_NOT_FOUND, 'Wawancara tidak ditemukan.', 404),
      requestId,
    );
  }

  const res = await toggleInterviewDestinationLinkUseCase(
    target.tenantId,
    id,
    parsed.value.destinationId,
    parsed.value.isActive,
  );
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value);
}
