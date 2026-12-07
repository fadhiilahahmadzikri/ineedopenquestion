import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { requireAdminServer } from '@/features/admin-auth/server';
import { PAGE_ROUTES } from '@/shared/config';
import { AdminShell } from '@/widgets/admin-shell';

export async function AdminLayout({ children }: { children: ReactNode }) {
  const auth = await requireAdminServer();
  if (!auth.ok) {
    redirect(PAGE_ROUTES.ADMIN_LOGIN);
  }

  return <AdminShell adminEmail={auth.value.email}>{children}</AdminShell>;
}
