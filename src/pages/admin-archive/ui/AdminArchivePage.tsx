import { redirect } from 'next/navigation';
import { requireAdminServer } from '@/features/admin-auth/server';
import {
  getAdminStorageConfigUseCase,
  getArchiveOverviewUseCase,
} from '@/features/archive-audio/server';
import { PAGE_ROUTES } from '@/shared/config';
import { ERROR_CODES } from '@/shared/lib/errors';
import { AdminArchiveClient } from './AdminArchiveClient';

export async function AdminArchivePage() {
  const authRes = await requireAdminServer();
  if (!authRes.ok) {
    redirect(
      authRes.error.code === ERROR_CODES.UNAUTHORIZED
        ? PAGE_ROUTES.SIGN_IN
        : PAGE_ROUTES.ADMIN_WORKSPACE,
    );
  }
  const admin = authRes.value;
  const readTenantId = admin.isMasterAdmin ? undefined : admin.tenantId;

  const [overview, storageConfigRes] = await Promise.all([
    getArchiveOverviewUseCase(readTenantId, admin.tenantId),
    admin.isMasterAdmin ? getAdminStorageConfigUseCase() : Promise.resolve(null),
  ]);

  return (
    <AdminArchiveClient
      initialOverview={overview}
      initialStorageConfig={storageConfigRes?.ok ? storageConfigRes.value : null}
      initialStorageError={
        storageConfigRes && !storageConfigRes.ok ? storageConfigRes.error.message : null
      }
      isPlatformAdmin={admin.isMasterAdmin}
    />
  );
}
