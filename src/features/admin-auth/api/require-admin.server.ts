import 'server-only';
import { cache } from 'react';
import { eq } from 'drizzle-orm';
import { appAdmins, getDb } from '@/shared/lib/db';
import { createSupabaseServerClient } from '@/shared/lib/supabase-server';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';

export interface AuthenticatedAdmin {
  userId: string;
  email: string | null;
}

/**
 * Verifies the active Supabase Auth session belongs to `app_admins`.
 * Memoized per React server render request to avoid duplicate auth/DB lookups across layout and page components.
 */
export const requireAdminServer = cache(
  async (): Promise<Result<AuthenticatedAdmin, AppError>> => {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return err(appError(ERROR_CODES.UNAUTHORIZED, 'Authentication required.', 401));
    }

    const db = getDb();
    const [adminRow] = await db
      .select({ userId: appAdmins.userId })
      .from(appAdmins)
      .where(eq(appAdmins.userId, user.id))
      .limit(1);

    if (!adminRow) {
      return err(appError(ERROR_CODES.FORBIDDEN, 'Admin access required.', 403));
    }

    return ok({ userId: user.id, email: user.email ?? null });
  },
);
