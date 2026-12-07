import type { ReactNode } from 'react';
import { AdminLivePresenceProvider } from '@/entities/session';
import { WebhookBackupProvider } from '@/features/archive-audio';
import { ExportJobsProvider, ExportJobsTray } from '@/features/export-responses';
import { APP_PUBLIC_INFO } from '@/shared/config';
import { Separator } from '@/shared/ui/separator';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/shared/ui/sidebar';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { AdminSidebar } from './AdminSidebar';

export function AdminShell({
  adminEmail,
  children,
}: {
  adminEmail: string | null;
  children: ReactNode;
}) {
  return (
    <TooltipProvider>
      <AdminLivePresenceProvider>
        <ExportJobsProvider>
          <WebhookBackupProvider>
            <SidebarProvider>
              <AdminSidebar adminEmail={adminEmail} />
              <SidebarInset>
                <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b border-border bg-background px-6">
                  <SidebarTrigger />
                  <Separator orientation="vertical" className="h-4" />
                  <span className="text-sm font-medium text-muted-foreground">
                    {APP_PUBLIC_INFO.APP_NAME}
                  </span>
                </header>
                <div className="flex w-full flex-1 flex-col gap-6 px-6 py-6">{children}</div>
              </SidebarInset>
            </SidebarProvider>
            <ExportJobsTray />
          </WebhookBackupProvider>
        </ExportJobsProvider>
      </AdminLivePresenceProvider>
    </TooltipProvider>
  );
}
