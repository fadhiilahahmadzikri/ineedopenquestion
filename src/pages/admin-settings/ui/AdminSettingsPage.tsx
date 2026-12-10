import { redirect } from 'next/navigation';
import { requireAdminServer } from '@/features/admin-auth/server';
import { AdminSettingsConsole } from '@/features/customize-background';
import { PAGE_ROUTES } from '@/shared/config';
import { ERROR_CODES } from '@/shared/lib/errors';

export async function AdminSettingsPage() {
  const authRes = await requireAdminServer();
  if (!authRes.ok) {
    redirect(
      authRes.error.code === ERROR_CODES.UNAUTHORIZED
        ? PAGE_ROUTES.SIGN_IN
        : PAGE_ROUTES.ADMIN_WORKSPACE,
    );
  }

  return <AdminSettingsConsole />;
}
