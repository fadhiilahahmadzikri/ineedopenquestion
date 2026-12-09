import { redirect } from 'next/navigation';
import { listSocialLinksForAdmin } from '@/entities/social-link/server';
import { requireAdminServer } from '@/features/admin-auth/server';
import { AdminSocialsConsole } from '@/features/manage-social-links';
import { PAGE_ROUTES } from '@/shared/config';
import { ERROR_CODES } from '@/shared/lib/errors';

export async function AdminSocialsPage() {
  const authRes = await requireAdminServer();
  if (!authRes.ok) {
    redirect(
      authRes.error.code === ERROR_CODES.UNAUTHORIZED
        ? PAGE_ROUTES.SIGN_IN
        : PAGE_ROUTES.ADMIN_WORKSPACE,
    );
  }

  const items = await listSocialLinksForAdmin(authRes.value.tenantId);
  return <AdminSocialsConsole initialItems={items} />;
}
