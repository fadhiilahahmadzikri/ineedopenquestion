import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { createSocialLinkSchema, updateSocialLinkSchema } from '@/entities/social-link';
import { TENANT_PERMISSIONS } from '@/entities/workspace';
import {
  createSocialLinkUseCase,
  deleteSocialLinkUseCase,
  listSocialLinksUseCase,
  updateSocialLinkUseCase,
} from '@/features/manage-social-links/server';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import {
  getRequestId,
  parseJsonBody,
  problemResponse,
  requireAdminRoute,
  requireTenantPermissionRoute,
} from '../_lib/handler';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function adminSocialLinksGetHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireAdminRoute(request);
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const res = await listSocialLinksUseCase(admin.value.tenantId);
  if (!res.ok) return problemResponse(res.error, requestId);
  return NextResponse.json({ items: res.value });
}

export async function adminSocialLinksPostHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(request, TENANT_PERMISSIONS.SOCIALS_MANAGE, {
    checkOrigin: true,
  });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const parsed = await parseJsonBody(request, createSocialLinkSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await createSocialLinkUseCase(admin.value.tenantId, admin.value.userId, parsed.value);
  if (!res.ok) return problemResponse(res.error, requestId);
  return NextResponse.json(res.value, { status: 201 });
}

export async function adminSocialLinkPatchHandler(
  request: NextRequest,
  context: { params: Promise<{ socialId: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(request, TENANT_PERMISSIONS.SOCIALS_MANAGE, {
    checkOrigin: true,
  });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const { socialId } = await context.params;
  if (!UUID_RE.test(socialId)) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'ID link sosial media tidak valid.', 400),
      requestId,
    );
  }

  const parsed = await parseJsonBody(request, updateSocialLinkSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await updateSocialLinkUseCase(admin.value.tenantId, socialId, parsed.value);
  if (!res.ok) return problemResponse(res.error, requestId);
  return NextResponse.json(res.value);
}

export async function adminSocialLinkDeleteHandler(
  request: NextRequest,
  context: { params: Promise<{ socialId: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(request, TENANT_PERMISSIONS.SOCIALS_MANAGE, {
    checkOrigin: true,
  });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const { socialId } = await context.params;
  if (!UUID_RE.test(socialId)) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'ID link sosial media tidak valid.', 400),
      requestId,
    );
  }

  const res = await deleteSocialLinkUseCase(admin.value.tenantId, socialId);
  if (!res.ok) return problemResponse(res.error, requestId);
  return NextResponse.json(res.value);
}
