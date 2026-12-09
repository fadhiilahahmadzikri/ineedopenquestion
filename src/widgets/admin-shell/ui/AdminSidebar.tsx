'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { OrganizationSwitcher, useClerk, UserButton } from '@clerk/nextjs';
import {
  ActivityIcon,
  BellRingIcon,
  Building2Icon,
  ClipboardListIcon,
  HardDriveIcon,
  LogOutIcon,
  MessageSquareTextIcon,
} from 'lucide-react';
import type { PlatformRole } from '@/features/admin-auth';
import { APP_PUBLIC_INFO, PAGE_ROUTES } from '@/shared/config';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/shared/ui/sidebar';

const NAV_ITEMS = [
  {
    label: 'Wawancara',
    href: PAGE_ROUTES.ADMIN_HOME,
    icon: ClipboardListIcon,
    isActive: (pathname: string) =>
      pathname === PAGE_ROUTES.ADMIN_HOME || pathname.startsWith('/admin/interviews'),
  },
  {
    label: 'Jawaban Masuk',
    href: PAGE_ROUTES.ADMIN_SESSIONS,
    icon: MessageSquareTextIcon,
    isActive: (pathname: string) => pathname.startsWith(PAGE_ROUTES.ADMIN_SESSIONS),
  },
  {
    label: 'Penyimpanan & Arsip',
    href: PAGE_ROUTES.ADMIN_ARCHIVE,
    icon: HardDriveIcon,
    isActive: (pathname: string) => pathname.startsWith(PAGE_ROUTES.ADMIN_ARCHIVE),
  },
  {
    label: 'Integrasi Webhook',
    href: PAGE_ROUTES.ADMIN_WEBHOOKS,
    icon: BellRingIcon,
    isActive: (pathname: string) => pathname.startsWith(PAGE_ROUTES.ADMIN_WEBHOOKS),
  },
] as const;

const MASTER_NAV_ITEMS = [
  {
    label: 'Kelola Tenant',
    href: PAGE_ROUTES.ADMIN_TENANTS,
    icon: Building2Icon,
    isActive: (pathname: string) => pathname.startsWith(PAGE_ROUTES.ADMIN_TENANTS),
  },
  {
    label: 'Pemantauan Sistem',
    href: PAGE_ROUTES.ADMIN_SYSTEM,
    icon: ActivityIcon,
    isActive: (pathname: string) => pathname.startsWith(PAGE_ROUTES.ADMIN_SYSTEM),
  },
] as const;

export function AdminSidebar({
  adminEmail,
  isPlatformAdmin,
}: {
  adminEmail: string | null;
  isPlatformAdmin: boolean;
}) {
  const pathname = usePathname() ?? PAGE_ROUTES.ADMIN_HOME;
  const router = useRouter();
  const { signOut } = useClerk();

  async function handleSignOut() {
    await signOut();
    router.push(PAGE_ROUTES.HOME);
    router.refresh();
  }

  const role: PlatformRole = isPlatformAdmin ? 'master_admin' : 'tenant_admin';
  const roleLabel = role === 'master_admin' ? 'Master Admin' : 'Panel Pengelola';
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-14 shrink-0 justify-center border-b border-sidebar-border px-3 py-0">
        <Link href={PAGE_ROUTES.ADMIN_HOME} prefetch={false} className="flex items-center gap-2.5">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#141824] ring-1 ring-white/10">
            <Image
              src="/images/ghost-mascot.png"
              alt={APP_PUBLIC_INFO.APP_NAME}
              width={1280}
              height={1229}
              className="size-6 object-contain"
            />
          </div>
          <div className="flex min-w-0 flex-col group-data-[collapsible=icon]:hidden">
            <span className="truncate text-sm font-semibold tracking-tight">
              {APP_PUBLIC_INFO.APP_NAME}
            </span>
            <span className="truncate text-xs text-muted-foreground">{roleLabel}</span>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <div className="border-b border-sidebar-border px-3 py-2.5 group-data-[collapsible=icon]:hidden">
          <OrganizationSwitcher
            hidePersonal
            afterSelectOrganizationUrl={PAGE_ROUTES.ADMIN_HOME}
            afterCreateOrganizationUrl={PAGE_ROUTES.ADMIN_HOME}
            afterLeaveOrganizationUrl={PAGE_ROUTES.ADMIN_WORKSPACE}
          />
        </div>
        <SidebarGroup>
          <SidebarGroupLabel>Menu Utama</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      isActive={item.isActive(pathname)}
                      tooltip={item.label}
                      render={<Link href={item.href} prefetch={false} />}
                    >
                      <Icon />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {isPlatformAdmin ? (
          <SidebarGroup>
            <SidebarGroupLabel>Master Platform</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {MASTER_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        isActive={item.isActive(pathname)}
                        tooltip={item.label}
                        render={<Link href={item.href} prefetch={false} />}
                      >
                        <Icon />
                        <span>{item.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : null}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-3">
        <div className="mb-1 flex items-center gap-2 px-1 group-data-[collapsible=icon]:justify-center">
          <UserButton />
          {adminEmail ? (
            <span className="truncate text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
              {adminEmail}
            </span>
          ) : null}
        </div>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip="Keluar" onClick={() => void handleSignOut()}>
              <LogOutIcon />
              <span>Keluar</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
