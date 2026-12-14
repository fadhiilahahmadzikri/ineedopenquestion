import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { TENANT_PERMISSIONS } from '@/entities/workspace';
import {
  beginGoogleDriveOAuthUseCase,
  completeGoogleDriveOAuthUseCase,
  GDRIVE_OAUTH_STATE_COOKIE,
  inspectOAuthStatePopupFlag,
  resolveDestinationsOwnerTenantId,
  sanitizeSafeAdminReturnTo,
} from '@/features/archive-audio/server';
import { PAGE_ROUTES, QUESTION_AUDIO_CONFIG } from '@/shared/config';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import {
  getRequestId,
  problemResponse,
  resolveAdminTargetTenantId,
  requireTenantPermissionRoute,
} from '../_lib/handler';

function redirectToTarget(
  request: NextRequest,
  basePath: string,
  params: Record<string, string>,
) {
  const url = new URL(basePath, request.nextUrl.origin);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  return NextResponse.redirect(url);
}

function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildPopupOAuthHtmlResponse(input: {
  ok: boolean;
  message: string;
  destination?: unknown;
  fallbackHref: string;
}): NextResponse {
  const payload = JSON.stringify({
    type: QUESTION_AUDIO_CONFIG.GDRIVE_OAUTH_MESSAGE_TYPE,
    ok: input.ok,
    message: input.message,
    ...(input.destination ? { destination: input.destination } : {}),
  }).replace(/</g, '\\u003c');

  const safeHref = escapeHtmlText(input.fallbackHref);
  const safeMsg = escapeHtmlText(input.message);
  const html = `<!doctype html>
<html lang="id">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Koneksi Google Drive</title>
    <style>
      body{margin:0;min-height:100dvh;display:flex;align-items:center;justify-content:center;background:#090b10;color:#fafafa;font-family:system-ui,-apple-system,sans-serif;padding:24px;text-align:center}
      .card{max-width:360px;background:#11141c;border:1px solid #272b36;border-radius:14px;padding:20px}
      h1{font-size:15px;margin:0 0 8px}p{font-size:13px;color:#a1a1aa;margin:0 0 16px;line-height:1.45}
      a{display:inline-flex;align-items:center;justify-content:center;height:36px;padding:0 14px;border-radius:8px;background:#fafafa;color:#090b10;text-decoration:none;font-size:13px;font-weight:500}
    </style>
  </head>
  <body>
    <main class="card">
      <h1>${input.ok ? 'Google Drive Terhubung' : 'Koneksi Google Drive Gagal'}</h1>
      <p>${safeMsg}</p>
      <a href="${safeHref}">Lanjutkan</a>
    </main>
    <script>
      (function () {
        var payload = ${payload};
        var fallback = ${JSON.stringify(input.fallbackHref).replace(/</g, '\\u003c')};
        try {
          if (window.opener && !window.opener.closed) {
            window.opener.postMessage(payload, window.location.origin);
            window.close();
            return;
          }
        } catch (_) {}
        setTimeout(function () { window.location.replace(fallback); }, 600);
      })();
    </script>
  </body>
</html>`;

  return new NextResponse(html, {
    status: input.ok ? 200 : 400,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

export async function adminGoogleDriveAuthHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(request, TENANT_PERMISSIONS.WEBHOOKS_MANAGE);
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const search = request.nextUrl.searchParams;
  const reconnectDestinationId = search.get('reconnectDestinationId') ?? undefined;
  const requestedTenantId = search.get('tenantId');
  const popup = search.get('popup') === '1';
  const returnTo = sanitizeSafeAdminReturnTo(search.get('returnTo'));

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
    popup,
    returnTo,
    adminUserId: admin.value.userId,
    name: search.get('name') ?? undefined,
    folderName: search.get('folderName') ?? undefined,
    reconnectDestinationId,
    interviewIds,
  });

  if (!started.ok) {
    if (popup) {
      return buildPopupOAuthHtmlResponse({
        ok: false,
        message: started.error.message,
        fallbackHref: returnTo ?? PAGE_ROUTES.ADMIN_CONNECTORS,
      });
    }
    return redirectToTarget(request, returnTo ?? PAGE_ROUTES.ADMIN_CONNECTORS, {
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
  const cookieValue = request.cookies.get(GDRIVE_OAUTH_STATE_COOKIE)?.value;
  const isPopupFromCookie = inspectOAuthStatePopupFlag(cookieValue);
  const oauthError = search.get('error');
  if (oauthError) {
    const reasonMsg = `Otorisasi Google dibatalkan (${oauthError}).`;
    const res = isPopupFromCookie
      ? buildPopupOAuthHtmlResponse({
          ok: false,
          message: reasonMsg,
          fallbackHref: PAGE_ROUTES.ADMIN_CONNECTORS,
        })
      : redirectToTarget(request, PAGE_ROUTES.ADMIN_CONNECTORS, {
          gdrive: 'error',
          reason: reasonMsg,
        });
    res.cookies.delete(GDRIVE_OAUTH_STATE_COOKIE);
    return res;
  }

  const code = search.get('code') ?? '';
  const stateParam = search.get('state') ?? '';

  const completed = await completeGoogleDriveOAuthUseCase({
    tenantId: admin.value.tenantId,
    isMasterAdmin: admin.value.isMasterAdmin,
    adminUserId: admin.value.userId,
    code,
    stateParam,
    signedCookieValue: cookieValue,
  });

  const redirectBase =
    (completed.ok ? completed.value.returnTo : undefined) ?? PAGE_ROUTES.ADMIN_CONNECTORS;

  let response: NextResponse;
  if (completed.ok && completed.value.popup) {
    const fallback = new URL(redirectBase, request.nextUrl.origin);
    fallback.searchParams.set('gdrive', 'connected');
    fallback.searchParams.set('name', completed.value.destinationName);
    response = buildPopupOAuthHtmlResponse({
      ok: true,
      message: `Koneksi "${completed.value.destinationName}" aktif. Menutup jendela ini...`,
      destination: completed.value.destination,
      fallbackHref: fallback.toString(),
    });
  } else if (!completed.ok && isPopupFromCookie) {
    response = buildPopupOAuthHtmlResponse({
      ok: false,
      message: completed.error.message,
      fallbackHref: PAGE_ROUTES.ADMIN_CONNECTORS,
    });
  } else if (completed.ok) {
    response = redirectToTarget(request, redirectBase, {
      ...(completed.value.scopedRedirect ? { tenantId: completed.value.tenantId } : {}),
      gdrive: 'connected',
      name: completed.value.destinationName,
    });
  } else {
    response = redirectToTarget(request, PAGE_ROUTES.ADMIN_CONNECTORS, {
      gdrive: 'error',
      reason: completed.error.message,
    });
  }

  response.cookies.delete(GDRIVE_OAUTH_STATE_COOKIE);
  return response;
}
