import Link from 'next/link';
import type { ReactNode } from 'react';
import { ExternalLinkIcon } from 'lucide-react';
import { PAGE_ROUTES } from '@/shared/config';
import { Button } from '@/shared/ui/button';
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
      <SidebarProvider>
        <AdminSidebar adminEmail={adminEmail} />
        <SidebarInset>
          <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-background px-6">
            <div className="flex items-center gap-2">
              <SidebarTrigger />
              <Separator orientation="vertical" className="h-4" />
              <span className="text-sm font-medium text-muted-foreground">
                Platform Wawancara Suara
              </span>
            </div>
            <Button
              render={<Link href={PAGE_ROUTES.HOME} target="_blank" />}
              nativeButton={false}
              variant="outline"
              size="sm"
            >
              <ExternalLinkIcon data-icon="inline-start" />
              Halaman Publik
            </Button>
          </header>
          <div className="flex w-full flex-1 flex-col gap-6 px-6 py-6">
            {children}
          </div>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}
