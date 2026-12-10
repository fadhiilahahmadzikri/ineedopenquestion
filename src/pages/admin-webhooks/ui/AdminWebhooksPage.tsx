import { redirect } from 'next/navigation';
import { listWorkspacesBasic, listWorkspacesWithStats } from '@/entities/workspace/server';
import { requireAdminServer } from '@/features/admin-auth/server';
import { AdminWebhooksConsole } from '@/features/archive-audio';
import { getArchiveOverviewUseCase } from '@/features/archive-audio/server';
import { PAGE_ROUTES } from '@/shared/config';
import { ERROR_CODES } from '@/shared/lib/errors';
import { AdminBreadcrumbOverride } from '@/widgets/admin-shell';
import { MasterScopedHeader, MasterTenantBentoGrid } from '@/widgets/master-tenant-bento-grid';

export async function AdminWebhooksPage({
  searchParams,
}: {
  searchParams?: Promise<{ tenantId?: string }>;
}) {
  const authRes = await requireAdminServer();
  if (!authRes.ok) {
    redirect(
      authRes.error.code === ERROR_CODES.UNAUTHORIZED
        ? PAGE_ROUTES.SIGN_IN
        : PAGE_ROUTES.ADMIN_WORKSPACE,
    );
  }
  const admin = authRes.value;

  const sp = (await searchParams) ?? {};
  const rawTenantId = sp.tenantId?.trim() ?? '';

  if (admin.isMasterAdmin && !rawTenantId) {
    const workspacesWithStats = await listWorkspacesWithStats();
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pt-4 md:pt-6">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">Pilih Tenant: Integrasi Webhook</h1>
          <p className="text-sm text-muted-foreground">
            Pilih organisasi untuk melihat dan mengelola saluran webhook.
          </p>
        </div>

        <MasterTenantBentoGrid
          tenants={workspacesWithStats}
          mode="webhooks"
          baseHref={PAGE_ROUTES.ADMIN_WEBHOOKS}
          allowViewAll={false}
        />
      </div>
    );
  }

  let targetTenantId = admin.tenantId;
  let selectedTenantName = admin.tenantName;

  if (admin.isMasterAdmin) {
    if (rawTenantId === 'all') {
      redirect(PAGE_ROUTES.ADMIN_WEBHOOKS);
    }
    const workspaces = await listWorkspacesBasic();
    const matched = workspaces.find((w) => w.id === rawTenantId);
    if (!matched) {
      redirect(PAGE_ROUTES.ADMIN_WEBHOOKS);
    }
    targetTenantId = matched.id;
    selectedTenantName = matched.name;
  }

  const overview = await getArchiveOverviewUseCase(targetTenantId, targetTenantId);

  return (
    <>
      {admin.isMasterAdmin ? (
        <AdminBreadcrumbOverride
          items={[
            { label: 'Integrasi Webhook', href: PAGE_ROUTES.ADMIN_WEBHOOKS },
            { label: selectedTenantName },
          ]}
        />
      ) : null}

      <AdminWebhooksConsole
        initialOverview={overview}
        scopedTenantId={admin.isMasterAdmin ? targetTenantId : undefined}
        headerSlot={
          admin.isMasterAdmin ? (
            <MasterScopedHeader backHref={PAGE_ROUTES.ADMIN_WEBHOOKS} title={selectedTenantName} />
          ) : undefined
        }
      />
    </>
  );
}
