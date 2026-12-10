import 'server-only';
import { randomUUID } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { verifyPrivateSessionAccessOrBlock } from '@/entities/interview-share/server';
import { readSessionCookieForId, type SessionWithInterview } from '@/entities/session/server';
import { getWorkspaceById } from '@/entities/workspace/server';
import {
  requireAdminServer,
  requireMasterAdminServer,
  requireTenantPermissionServer,
  resolveAdminWriteTenantId,
  type AuthenticatedAdmin,
} from '@/features/admin-auth/server';
import type { TenantPermission } from '@/entities/workspace';
import { HTTP_HEADERS } from '@/shared/config';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { rateLimiter, type RateLimitRule } from '@/shared/lib/rate-limit';
import { formatFirstZodErrorId } from '@/shared/model';
import { err, ok, type Result } from '@/shared/lib/result';
import { checkMutationOrigin } from './origin-check';

export function getRequestId(request: NextRequest): string {
  return request.headers.get(HTTP_HEADERS.X_REQUEST_ID) ?? randomUUID().slice(0, 8);
}

export function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get(HTTP_HEADERS.X_FORWARDED_FOR);
  return forwarded?.split(',')[0]?.trim() || '127.0.0.1';
}

export function problemResponse(error: AppError, requestId: string, headers?: HeadersInit) {
  return NextResponse.json(
    {
      error: {
        code: error.code,
        message: error.message,
        ...(error.details !== undefined ? { details: error.details } : {}),
      },
    },
    {
      status: error.status,
      headers: {
        [HTTP_HEADERS.X_REQUEST_ID]: requestId,
        ...headers,
      },
    },
  );
}

export async function parseJsonBody<T>(
  request: NextRequest,
  schema: z.ZodType<T>,
): Promise<Result<T, AppError>> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return err(appError(ERROR_CODES.VALIDATION_ERROR, 'Invalid JSON request body.', 400));
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return err(
      appError(
        ERROR_CODES.VALIDATION_ERROR,
        formatFirstZodErrorId(parsed.error, 'Data permintaan tidak valid.'),
        400,
        parsed.error.issues,
      ),
    );
  }
  return ok(parsed.data);
}

export async function enforceRateLimit(
  key: string,
  rule: RateLimitRule,
): Promise<Result<void, AppError>> {
  const res = await rateLimiter.check(key, rule);
  if (!res.allowed) {
    return err(
      appError(ERROR_CODES.RATE_LIMITED, 'Too many requests.', 429, {
        retryAfterSeconds: res.retryAfterSeconds,
      }),
    );
  }
  return ok(undefined);
}

export async function requireRespondentSession(
  request: NextRequest,
  sessionId: string,
  options?: { checkOrigin?: boolean; rateLimit?: RateLimitRule; allowShortAuthCache?: boolean },
): Promise<Result<SessionWithInterview, AppError>> {
  if (options?.checkOrigin) {
    const originRes = checkMutationOrigin(request);
    if (!originRes.ok) return originRes;
  }

  const session = await readSessionCookieForId(sessionId, {
    allowShortCache: options?.allowShortAuthCache,
  });
  if (!session) {
    return err(appError(ERROR_CODES.SESSION_NOT_FOUND, 'Interview session not found.', 404));
  }

  const shareAccess = await verifyPrivateSessionAccessOrBlock(session);
  if (!shareAccess.ok) {
    return shareAccess;
  }

  if (session.expired) {
    return err(appError(ERROR_CODES.SESSION_EXPIRED, 'Interview session has expired.', 410));
  }

  if (options?.rateLimit) {
    const rl = await enforceRateLimit(
      `session:${session.id}:${request.nextUrl.pathname}`,
      options.rateLimit,
    );
    if (!rl.ok) return rl;
  }

  return ok(session);
}

export async function requireAdminRoute(
  request: NextRequest,
  options?: { checkOrigin?: boolean },
): Promise<Result<AuthenticatedAdmin, AppError>> {
  if (options?.checkOrigin) {
    const originRes = checkMutationOrigin(request);
    if (!originRes.ok) return originRes;
  }
  return requireAdminServer();
}

export async function requireTenantPermissionRoute(
  request: NextRequest,
  permission: TenantPermission,
  options?: { checkOrigin?: boolean },
): Promise<Result<AuthenticatedAdmin, AppError>> {
  if (options?.checkOrigin) {
    const originRes = checkMutationOrigin(request);
    if (!originRes.ok) return originRes;
  }
  return requireTenantPermissionServer(permission);
}

export async function requireMasterAdminRoute(
  request: NextRequest,
  options?: { checkOrigin?: boolean },
): Promise<Result<AuthenticatedAdmin, AppError>> {
  if (options?.checkOrigin) {
    const originRes = checkMutationOrigin(request);
    if (!originRes.ok) return originRes;
  }
  return requireMasterAdminServer();
}

export async function resolveAdminTargetTenantId(
  admin: Pick<AuthenticatedAdmin, 'tenantId' | 'isMasterAdmin'>,
  requestedTenantId?: string | null,
): Promise<Result<string, AppError>> {
  const targetId = resolveAdminWriteTenantId(admin, requestedTenantId);
  if (!admin.isMasterAdmin || targetId === admin.tenantId) {
    return ok(admin.tenantId);
  }
  const workspace = await getWorkspaceById(targetId);
  if (!workspace) {
    return err(appError(ERROR_CODES.VALIDATION_ERROR, 'Organisasi tenant tidak ditemukan.', 404));
  }
  return ok(workspace.id);
}

const routeUuidSchema = z.uuid();

export function parseUuidParam(raw: string): string | null {
  const res = routeUuidSchema.safeParse(raw);
  return res.success ? res.data : null;
}
