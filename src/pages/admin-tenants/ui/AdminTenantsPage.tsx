import { redirect } from 'next/navigation';
import { requireMasterAdminServer } from '@/features/admin-auth/server';
import { TenantsManagementConsole } from '@/features/manage-tenants';
import { listTenantsOverviewUseCase } from '@/features/manage-tenants/server';
import { PAGE_ROUTES } from '@/shared/config';

export async function AdminTenantsPage() {
  const master = await requireMasterAdminServer();
  if (!master.ok) {
    redirect(PAGE_ROUTES.ADMIN_HOME);
  }

  const tenants = await listTenantsOverviewUseCase();
  return <TenantsManagementConsole initialTenants={tenants} />;
}
