import type { CSSProperties, ReactNode } from 'react';
import { AdminLivePresenceProvider } from '@/entities/session';
import { WebhookBackupProvider } from '@/features/archive-audio';
import {
  DashboardDitherConfigProvider,
  DashboardDitherLayer,
} from '@/features/customize-background';
import { ExportJobsProvider, ExportJobsTray } from '@/features/export-responses';
import type { DashboardDitherConfig } from '@/shared/config';
import type { HotkeyPlatform } from '@/shared/hotkeys/platform';
import { Separator } from '@/shared/ui/separator';
import { SidebarInset, SidebarProvider } from '@/shared/ui/sidebar';
import { TooltipProvider } from '@/shared/ui/tooltip';
import {
  AdminBreadcrumbProvider,
  AdminNavbarBreadcrumb,
} from './AdminBreadcrumbProvider';
import { AdminHotkeysLayer } from './AdminHotkeysLayer';
import { AdminSidebar } from './AdminSidebar';
import { UnsavedNavigationProvider } from '@/shared/model';
import { SidebarToggle } from './SidebarToggle';

export function AdminShell({
  adminEmail,
  tenantId,
  tenantIds,
  isPlatformAdmin,
  defaultSidebarOpen = true,
  platform,
  initialDitherConfig,
  children,
}: {
  adminEmail: string | null;
  tenantId: string;
  tenantIds?: string[];
  isPlatformAdmin: boolean;
  defaultSidebarOpen?: boolean;
  platform?: HotkeyPlatform;
  initialDitherConfig?: DashboardDitherConfig;
  children: ReactNode;
}) {
  return (
    <DashboardDitherConfigProvider initialConfig={initialDitherConfig}>
      <TooltipProvider>
      <AdminHotkeysLayer platform={platform}>
        <AdminLivePresenceProvider tenantId={tenantId} tenantIds={tenantIds}>
          <UnsavedNavigationProvider>
            <ExportJobsProvider>
            <WebhookBackupProvider>
              <AdminBreadcrumbProvider>
                <SidebarProvider
                  defaultOpen={defaultSidebarOpen}
                  className="h-dvh"
                  style={{ '--sidebar-width-icon': '2.375rem' } as CSSProperties}
                >
                  <a
                    href="#main-content"
                    className="sr-only rounded-md bg-background px-3 py-2 text-sm font-medium shadow ring-ring focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:ring-2"
                  >
                    Lewati ke konten utama
                  </a>
                  <AdminSidebar adminEmail={adminEmail} isPlatformAdmin={isPlatformAdmin} />
                  <SidebarInset
                    id="main-content"
                    tabIndex={-1}
                    className="relative min-h-0 min-w-0 overflow-hidden outline-none md:ring-1 md:ring-foreground/10 md:peer-data-[variant=inset]:peer-data-[state=collapsed]:ml-0.5"
                  >
                    <DashboardDitherLayer />
                    <header className="relative z-10 flex h-14 shrink-0 items-center gap-3 bg-background/80 px-4 backdrop-blur-md md:px-6">
                      <SidebarToggle />
                      <Separator
                        orientation="vertical"
                        className="h-4 data-vertical:self-center"
                      />
                      <AdminNavbarBreadcrumb />
                    </header>
                    <div
                      data-slot="page-scroller"
                      className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto px-4 pt-0 pb-4 md:px-6 md:pb-6"
                    >
                      {children}
                    </div>
                  </SidebarInset>
                </SidebarProvider>
              </AdminBreadcrumbProvider>
              <ExportJobsTray />
            </WebhookBackupProvider>
          </ExportJobsProvider>
          </UnsavedNavigationProvider>
        </AdminLivePresenceProvider>
      </AdminHotkeysLayer>
    </TooltipProvider>
    </DashboardDitherConfigProvider>
  );
}
