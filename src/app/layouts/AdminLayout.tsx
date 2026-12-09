import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { listWorkspacesBasic } from '@/entities/workspace/server';
import { requireAdminServer } from '@/features/admin-auth/server';
import { PAGE_ROUTES } from '@/shared/config';
import { ERROR_CODES } from '@/shared/lib/errors';
import { AdminShell } from '@/widgets/admin-shell';

export async function AdminLayout({ children }: { children: ReactNode }) {
  const auth = await requireAdminServer();
  if (!auth.ok) {
    if (auth.error.code === ERROR_CODES.UNAUTHORIZED) {
      redirect(PAGE_ROUTES.SIGN_IN);
    }
    redirect(PAGE_ROUTES.ADMIN_WORKSPACE);
  }

  const tenantIds = auth.value.isMasterAdmin
    ? (await listWorkspacesBasic()).map((w) => w.id)
    : [auth.value.tenantId];

  return (
    <AdminShell
      adminEmail={auth.value.email}
      tenantId={auth.value.tenantId}
      tenantIds={tenantIds}
      isPlatformAdmin={auth.value.isMasterAdmin}
    >
      {children}
    </AdminShell>
  );
}
