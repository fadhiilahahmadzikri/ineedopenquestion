import { redirect } from 'next/navigation';
import { requireAdminServer } from '@/features/admin-auth/server';
import { AdminWebhooksConsole } from '@/features/archive-audio';
import { getArchiveOverviewUseCase } from '@/features/archive-audio/server';
import { PAGE_ROUTES } from '@/shared/config';
import { ERROR_CODES } from '@/shared/lib/errors';

export async function AdminWebhooksPage() {
  const authRes = await requireAdminServer();
  if (!authRes.ok) {
    redirect(
      authRes.error.code === ERROR_CODES.UNAUTHORIZED
        ? PAGE_ROUTES.SIGN_IN
        : PAGE_ROUTES.ADMIN_WORKSPACE,
    );
  }

  const overview = await getArchiveOverviewUseCase(
    authRes.value.tenantId,
    authRes.value.tenantId,
  );
  return <AdminWebhooksConsole initialOverview={overview} />;
}
