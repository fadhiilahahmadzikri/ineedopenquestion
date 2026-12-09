import type { ReactNode } from 'react';
import { AdminLivePresenceProvider } from '@/entities/session';
import { WebhookBackupProvider } from '@/features/archive-audio';
import { ExportJobsProvider, ExportJobsTray } from '@/features/export-responses';
import { Separator } from '@/shared/ui/separator';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/shared/ui/sidebar';
import { TooltipProvider } from '@/shared/ui/tooltip';
import {
  AdminBreadcrumbProvider,
  AdminNavbarBreadcrumb,
} from './AdminBreadcrumbProvider';
import { AdminSidebar } from './AdminSidebar';

export function AdminShell({
  adminEmail,
  tenantId,
  tenantIds,
  isPlatformAdmin,
  children,
}: {
  adminEmail: string | null;
  tenantId: string;
  tenantIds?: string[];
  isPlatformAdmin: boolean;
  children: ReactNode;
}) {
  return (
    <TooltipProvider>
      <AdminLivePresenceProvider tenantId={tenantId} tenantIds={tenantIds}>
        <ExportJobsProvider>
          <WebhookBackupProvider>
            <AdminBreadcrumbProvider>
              <SidebarProvider>
                <AdminSidebar adminEmail={adminEmail} isPlatformAdmin={isPlatformAdmin} />
                <SidebarInset>
                  <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b border-border bg-background px-6">
                    <SidebarTrigger />
                    <Separator orientation="vertical" className="h-4" />
                    <AdminNavbarBreadcrumb />
                  </header>
                  <div className="flex w-full flex-1 flex-col gap-6 px-6 py-6">{children}</div>
                </SidebarInset>
              </SidebarProvider>
            </AdminBreadcrumbProvider>
            <ExportJobsTray />
          </WebhookBackupProvider>
        </ExportJobsProvider>
      </AdminLivePresenceProvider>
    </TooltipProvider>
  );
}
