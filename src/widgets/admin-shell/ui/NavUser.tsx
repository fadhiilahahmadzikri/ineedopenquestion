'use client';

import { useRouter } from 'next/navigation';
import { useClerk, useOrganization, useUser } from '@clerk/nextjs';
import {
  Building2Icon,
  ChevronsUpDownIcon,
  LogOutIcon,
  MailCheckIcon,
  SettingsIcon,
  UserRoundIcon,
} from 'lucide-react';
import { PAGE_ROUTES } from '@/shared/config';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@/shared/ui/sidebar';
import { UserAvatarProfile } from './UserAvatarProfile';

export function NavUser({
  adminEmail,
  roleLabel,
}: {
  adminEmail: string | null;
  roleLabel: string;
}) {
  const { user } = useUser();
  const { organization } = useOrganization();
  const { openUserProfile, signOut } = useClerk();
  const router = useRouter();
  const { isMobile, state } = useSidebar();
  const railMenu = state === 'collapsed' && !isMobile;

  async function handleSignOut() {
    await signOut();
    router.push(PAGE_ROUTES.HOME);
    router.refresh();
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                size="lg"
                className="data-popup-open:bg-sidebar-accent data-popup-open:text-sidebar-accent-foreground"
              />
            }
          >
            <UserAvatarProfile
              className="size-8 rounded-lg"
              showInfo
              fallbackEmail={adminEmail}
              user={user ?? null}
            />
            <ChevronsUpDownIcon
              className="ml-auto size-4 text-muted-foreground group-data-[collapsible=icon]:hidden"
              aria-hidden="true"
            />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className={isMobile ? 'w-(--anchor-width) min-w-60' : 'w-64'}
            side={isMobile ? 'top' : 'right'}
            align={isMobile ? 'start' : 'end'}
            sideOffset={isMobile ? 4 : railMenu ? 16 : 8}
            alignOffset={isMobile ? 0 : -8}
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="px-1.5 py-1.5 font-normal text-foreground">
                <UserAvatarProfile
                  className="size-8 rounded-lg"
                  showInfo
                  fallbackEmail={adminEmail}
                  user={user ?? null}
                />
                <p className="mt-1.5 pl-10 text-xs text-muted-foreground">{roleLabel}</p>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem onClick={() => openUserProfile()}>
                <UserRoundIcon aria-hidden="true" />
                Profil Akun
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => router.push(PAGE_ROUTES.ADMIN_WORKSPACE)}>
                <Building2Icon aria-hidden="true" />
                {organization ? 'Workspace Organisasi' : 'Pilih Organisasi'}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => router.push(PAGE_ROUTES.SHARED)}>
                <MailCheckIcon aria-hidden="true" />
                Undangan Masuk
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => router.push(PAGE_ROUTES.ADMIN_SETTINGS)}>
                <SettingsIcon aria-hidden="true" />
                Pengaturan
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem onClick={() => void handleSignOut()}>
                <LogOutIcon aria-hidden="true" />
                Keluar
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
