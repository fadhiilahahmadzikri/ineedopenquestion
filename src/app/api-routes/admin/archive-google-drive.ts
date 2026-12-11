import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { TENANT_PERMISSIONS } from '@/entities/workspace';
import {
  beginGoogleDriveOAuthUseCase,
  completeGoogleDriveOAuthUseCase,
  GDRIVE_OAUTH_STATE_COOKIE,
  resolveDestinationsOwnerTenantId,
} from '@/features/archive-audio/server';
import { PAGE_ROUTES } from '@/shared/config';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import {
  getRequestId,
  problemResponse,
  resolveAdminTargetTenantId,
  requireTenantPermissionRoute,
} from '../_lib/handler';

function redirectToWebhooks(request: NextRequest, params: Record<string, string>) {
  const url = new URL(PAGE_ROUTES.ADMIN_WEBHOOKS, request.nextUrl.origin);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  return NextResponse.redirect(url);
}

export async function adminGoogleDriveAuthHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(request, TENANT_PERMISSIONS.WEBHOOKS_MANAGE);
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const search = request.nextUrl.searchParams;
  const reconnectDestinationId = search.get('reconnectDestinationId') ?? undefined;
  const requestedTenantId = search.get('tenantId');

  const tenantRes =
    reconnectDestinationId && admin.value.isMasterAdmin
      ? await resolveDestinationsOwnerTenantId([reconnectDestinationId])
      : await resolveAdminTargetTenantId(admin.value, requestedTenantId);
  if (!tenantRes.ok) return problemResponse(tenantRes.error, requestId);

  const scopedRedirect =
    admin.value.isMasterAdmin && Boolean(requestedTenantId?.trim() || reconnectDestinationId);

  const rawInterviewIds = search
    .getAll('interviewIds')
    .flatMap((entry) => entry.split(','))
    .map((entry) => entry.trim())
    .filter(Boolean);
  let interviewIds: string[] | undefined;
  if (rawInterviewIds.length > 0) {
    const parsedIds = z.array(z.uuid()).max(200).safeParse(rawInterviewIds);
    if (!parsedIds.success) {
      return problemResponse(
        appError(ERROR_CODES.VALIDATION_ERROR, 'Format ID cakupan wawancara tidak valid.', 400),
        requestId,
      );
    }
    interviewIds = [...new Set(parsedIds.data)];
  }

  const started = await beginGoogleDriveOAuthUseCase({
    requestOrigin: request.nextUrl.origin,
    tenantId: tenantRes.value,
    scopedRedirect,
    adminUserId: admin.value.userId,
    name: search.get('name') ?? undefined,
    folderName: search.get('folderName') ?? undefined,
    reconnectDestinationId,
    interviewIds,
  });

  if (!started.ok) {
    return redirectToWebhooks(request, {
      ...(scopedRedirect ? { tenantId: tenantRes.value } : {}),
      gdrive: 'error',
      reason: started.error.message,
    });
  }

  const response = NextResponse.redirect(started.value.authUrl);
  response.cookies.set(GDRIVE_OAUTH_STATE_COOKIE, started.value.signedCookieValue, {
    httpOnly: true,
    sameSite: 'lax',
    secure: request.nextUrl.protocol === 'https:',
    path: '/api/admin/archive/google-drive',
    maxAge: 600,
  });
  return response;
}

export async function adminGoogleDriveCallbackHandler(request: NextRequest) {
  const admin = await requireTenantPermissionRoute(request, TENANT_PERMISSIONS.WEBHOOKS_MANAGE);
  if (!admin.ok) {
    return NextResponse.redirect(
      new URL(
        admin.error.code === 'unauthorized' ? PAGE_ROUTES.SIGN_IN : PAGE_ROUTES.ADMIN_WORKSPACE,
        request.nextUrl.origin,
      ),
    );
  }

  const search = request.nextUrl.searchParams;
  const oauthError = search.get('error');
  if (oauthError) {
    const res = redirectToWebhooks(request, {
      gdrive: 'error',
      reason: `Otorisasi Google dibatalkan (${oauthError}).`,
    });
    res.cookies.delete(GDRIVE_OAUTH_STATE_COOKIE);
    return res;
  }

  const code = search.get('code') ?? '';
  const stateParam = search.get('state') ?? '';
  const cookieValue = request.cookies.get(GDRIVE_OAUTH_STATE_COOKIE)?.value;

  const completed = await completeGoogleDriveOAuthUseCase({
    tenantId: admin.value.tenantId,
    isMasterAdmin: admin.value.isMasterAdmin,
    adminUserId: admin.value.userId,
    code,
    stateParam,
    signedCookieValue: cookieValue,
  });

  const response = completed.ok
    ? redirectToWebhooks(request, {
        ...(completed.value.scopedRedirect ? { tenantId: completed.value.tenantId } : {}),
        gdrive: 'connected',
        name: completed.value.destinationName,
      })
    : redirectToWebhooks(request, {
        gdrive: 'error',
        reason: completed.error.message,
      });

  response.cookies.delete(GDRIVE_OAUTH_STATE_COOKIE);
  return response;
}
