import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { getResolvedDitherConfigServer } from '@/entities/studio-appearance/server';
import { listWorkspacesBasic } from '@/entities/workspace/server';
import { requireAdminServer } from '@/features/admin-auth/server';
import { PAGE_ROUTES } from '@/shared/config';
import { ERROR_CODES } from '@/shared/lib/errors';
import { detectPlatform } from '@/shared/hotkeys/platform';
import { AdminShell } from '@/widgets/admin-shell';

const SIDEBAR_STATE_COOKIE = 'sidebar_state';

export async function AdminLayout({ children }: { children: ReactNode }) {
  const auth = await requireAdminServer();
  if (!auth.ok) {
    if (auth.error.code === ERROR_CODES.UNAUTHORIZED) {
      redirect(PAGE_ROUTES.SIGN_IN);
    }
    redirect(PAGE_ROUTES.ADMIN_WORKSPACE);
  }

  const [cookieStore, headerList, workspaces, initialDitherConfig] = await Promise.all([
    cookies(),
    headers(),
    auth.value.isMasterAdmin ? listWorkspacesBasic() : Promise.resolve(null),
    getResolvedDitherConfigServer(),
  ]);

  const sidebarCookie = cookieStore.get(SIDEBAR_STATE_COOKIE)?.value;
  const defaultSidebarOpen = sidebarCookie === undefined ? true : sidebarCookie === 'true';
  const tenantIds = workspaces ? workspaces.map((w) => w.id) : [auth.value.tenantId];
  const platform = detectPlatform(headerList.get('user-agent'));

  return (
    <AdminShell
      adminEmail={auth.value.email}
      tenantId={auth.value.tenantId}
      tenantIds={tenantIds}
      isPlatformAdmin={auth.value.isMasterAdmin}
      defaultSidebarOpen={defaultSidebarOpen}
      platform={platform}
      initialDitherConfig={initialDitherConfig}
    >
      {children}
    </AdminShell>
  );
}
