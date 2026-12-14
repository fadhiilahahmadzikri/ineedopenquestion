'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ActivityIcon,
  Building2Icon,
  ClipboardListIcon,
  HardDriveIcon,
  KeyboardIcon,
  MessageSquareTextIcon,
  PlugIcon,
  SendIcon,
} from 'lucide-react';
import type { PlatformRole } from '@/features/admin-auth';
import { PAGE_ROUTES } from '@/shared/config';
import { APP_HOTKEYS } from '@/shared/hotkeys';
import { useHotkeyCheatSheetControl } from '@/shared/ui/app-hotkeys-provider';
import { ShortcutHint } from '@/shared/ui/shortcut-hint';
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
  SidebarRail,
  useSidebar,
} from '@/shared/ui/sidebar';
import { NavUser } from './NavUser';
import { OrgSwitcher } from './OrgSwitcher';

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
    label: 'Undangan Terkirim',
    href: PAGE_ROUTES.ADMIN_INVITATIONS,
    icon: SendIcon,
    isActive: (pathname: string) => pathname.startsWith(PAGE_ROUTES.ADMIN_INVITATIONS),
  },
  {
    label: 'Penyimpanan & Arsip',
    href: PAGE_ROUTES.ADMIN_ARCHIVE,
    icon: HardDriveIcon,
    isActive: (pathname: string) => pathname.startsWith(PAGE_ROUTES.ADMIN_ARCHIVE),
  },
  {
    label: 'Konektor',
    href: PAGE_ROUTES.ADMIN_CONNECTORS,
    icon: PlugIcon,
    isActive: (pathname: string) =>
      pathname.startsWith(PAGE_ROUTES.ADMIN_CONNECTORS) ||
      pathname.startsWith(PAGE_ROUTES.ADMIN_WEBHOOKS),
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

// Active = soft pill + medium weight + crisp foreground icon. Hover keeps a subtle tint.
const ITEM_CLASS =
  'text-sidebar-foreground/80 hover:bg-sidebar-accent/30 hover:text-sidebar-foreground data-active:bg-sidebar-accent data-active:font-medium data-active:text-sidebar-accent-foreground data-active:hover:bg-sidebar-accent [&>svg]:text-sidebar-foreground/60 data-active:[&>svg]:text-sidebar-accent-foreground';
// 4px horizontal padding on the icon rail lets 32px buttons fit the 2.375rem rail.
const RAIL_PADDING = 'group-data-[collapsible=icon]:px-1';

export function AdminSidebar({
  adminEmail,
  isPlatformAdmin,
}: {
  adminEmail: string | null;
  isPlatformAdmin: boolean;
}) {
  const pathname = usePathname() ?? PAGE_ROUTES.ADMIN_HOME;
  const { setOpenMobile } = useSidebar();
  const { openCheatSheet } = useHotkeyCheatSheetControl();
  const role: PlatformRole = isPlatformAdmin ? 'master_admin' : 'tenant_admin';
  const roleLabel = role === 'master_admin' ? 'Master Admin' : 'Dashboard';

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader className={RAIL_PADDING}>
        <OrgSwitcher />
      </SidebarHeader>

      <SidebarContent className="overflow-x-hidden">
        <SidebarGroup className={RAIL_PADDING}>
          <SidebarGroupLabel className="group-data-[collapsible=icon]:pointer-events-none">
            Menu Utama
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-0.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = item.isActive(pathname);
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      isActive={active}
                      tooltip={item.label}
                      className={ITEM_CLASS}
                      onClick={() => setOpenMobile(false)}
                      render={
                        <Link
                          href={item.href}
                          prefetch={false}
                          aria-label={item.label}
                          aria-current={active ? 'page' : undefined}
                        />
                      }
                    >
                      <Icon aria-hidden="true" />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {isPlatformAdmin ? (
          <SidebarGroup className={RAIL_PADDING}>
            <SidebarGroupLabel className="group-data-[collapsible=icon]:pointer-events-none">
              Master Platform
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">
                {MASTER_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = item.isActive(pathname);
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        isActive={active}
                        tooltip={item.label}
                        className={ITEM_CLASS}
                        onClick={() => setOpenMobile(false)}
                        render={
                          <Link
                            href={item.href}
                            prefetch={false}
                            aria-label={item.label}
                            aria-current={active ? 'page' : undefined}
                          />
                        }
                      >
                        <Icon aria-hidden="true" />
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

      <SidebarFooter className={RAIL_PADDING}>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Pintasan Keyboard (?)"
              className={ITEM_CLASS}
              onClick={() => {
                setOpenMobile(false);
                openCheatSheet();
              }}
              aria-label="Pintasan Keyboard"
            >
              <KeyboardIcon aria-hidden="true" />
              <span className="flex-1 truncate">Pintasan Keyboard</span>
              <ShortcutHint hotkey={APP_HOTKEYS['help.shortcuts']} />
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <NavUser adminEmail={adminEmail} roleLabel={roleLabel} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
