import 'server-only';
import type { NextRequest } from 'next/server';
import { HTTP_HEADERS } from '@/shared/config';
import { getServerEnv } from '@/shared/lib/env-server';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';

export function checkMutationOrigin(request: NextRequest): Result<void, AppError> {
  const origin = request.headers.get(HTTP_HEADERS.ORIGIN);
  if (!origin) {
    return ok(undefined);
  }

  const { APP_ORIGIN } = getServerEnv();
  if (origin === APP_ORIGIN || origin === request.nextUrl.origin) {
    return ok(undefined);
  }

  return err(appError(ERROR_CODES.BAD_ORIGIN, 'Cross-origin request rejected.', 403));
}
