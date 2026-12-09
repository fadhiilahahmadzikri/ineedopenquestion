import { redirect } from 'next/navigation';
import { requireMasterAdminServer } from '@/features/admin-auth/server';
import { getSystemMonitorOverviewUseCase } from '@/features/system-monitor/server';
import { PAGE_ROUTES } from '@/shared/config';
import { AdminSystemClient } from './AdminSystemClient';

export async function AdminSystemPage() {
  const master = await requireMasterAdminServer();
  if (!master.ok) {
    redirect(PAGE_ROUTES.ADMIN_HOME);
  }

  const overview = await getSystemMonitorOverviewUseCase();
  return <AdminSystemClient initialOverview={overview} />;
}
