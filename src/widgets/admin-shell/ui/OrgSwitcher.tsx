'use client';

import { useEffect, useRef } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useAuth, useOrganizationList } from '@clerk/nextjs';
import { Building2Icon, CheckIcon, ChevronsUpDownIcon, PlusIcon } from 'lucide-react';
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

const ORG_ROLE_LABELS: Record<string, string> = {
  'org:admin': 'Admin',
  'org:member': 'Anggota',
};

function formatOrgRole(role: string | null | undefined): string {
  if (!role) return 'Organisasi';
  return ORG_ROLE_LABELS[role] ?? role;
}

export function OrgSwitcher() {
  const { isMobile, state } = useSidebar();
  // Side menus open to the right: 8px from the expanded sidebar, 16px off the icon rail.
  const railMenu = state === 'collapsed' && !isMobile;
  const router = useRouter();
  const { isLoaded, setActive, userMemberships } = useOrganizationList({
    userMemberships: {
      infinite: true,
      keepPreviousData: false,
    },
  });
  const { orgId } = useAuth();
  const revalidateRef = useRef(userMemberships?.revalidate);

  useEffect(() => {
    revalidateRef.current = userMemberships?.revalidate;
  }, [userMemberships?.revalidate]);

  useEffect(() => {
    if (orgId && revalidateRef.current) {
      void revalidateRef.current();
    }
  }, [orgId]);

  const activeOrganization = userMemberships?.data?.find(
    (membership) => membership.organization.id === orgId,
  )?.organization;

  const handleOrganizationSwitch = async (organizationId: string) => {
    if (orgId === organizationId || !setActive) {
      return;
    }
    try {
      await setActive({ organization: organizationId });
      router.push(PAGE_ROUTES.ADMIN_HOME);
      router.refresh();
    } catch {
      // Keep current workspace intact if Clerk rejects switching.
    }
  };

  if (!isLoaded) {
    return (
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton size="lg" disabled>
            <div className="flex aspect-square size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-tray ring-1 ring-border/75">
              <Image
                src="/images/brand-icon.png"
                alt="open-question"
                width={32}
                height={32}
                className="size-full object-cover"
              />
            </div>
            <div
              className={`grid flex-1 text-left text-sm leading-tight transition-all duration-200 ease-in-out ${
                state === 'collapsed'
                  ? 'invisible max-w-0 overflow-hidden opacity-0'
                  : 'visible max-w-full opacity-100'
              }`}
            >
              <span className="truncate font-medium">Memuat...</span>
              <span className="truncate text-xs text-muted-foreground">Organisasi</span>
            </div>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    );
  }

  if (!userMemberships?.data || userMemberships.data.length === 0) {
    return (
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton
            size="lg"
            onClick={() => router.push(PAGE_ROUTES.ADMIN_WORKSPACE)}
            className="data-popup-open:bg-sidebar-accent data-popup-open:text-sidebar-accent-foreground"
          >
            <div className="flex aspect-square size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-tray ring-1 ring-border/75">
              <Image
                src="/images/brand-icon.png"
                alt="open-question"
                width={32}
                height={32}
                className="size-full object-cover"
              />
            </div>
            <div
              className={`grid flex-1 text-left text-sm leading-tight transition-all duration-200 ease-in-out ${
                state === 'collapsed'
                  ? 'invisible max-w-0 overflow-hidden opacity-0'
                  : 'visible max-w-full opacity-100'
              }`}
            >
              <span className="truncate font-medium">Buat Organisasi</span>
              <span className="truncate text-xs text-muted-foreground">Mulai workspace</span>
            </div>
            <ChevronsUpDownIcon
              className={`ml-auto text-muted-foreground transition-all duration-200 ease-in-out ${
                state === 'collapsed'
                  ? 'invisible max-w-0 opacity-0'
                  : 'visible max-w-full opacity-100'
              }`}
              aria-hidden="true"
            />
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    );
  }

  const displayOrganization = activeOrganization || userMemberships.data[0]?.organization;
  if (!displayOrganization) {
    return null;
  }

  const displayRole = formatOrgRole(
    userMemberships.data.find((m) => m.organization.id === displayOrganization.id)?.role,
  );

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
            <div className="flex aspect-square size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-tray ring-1 ring-border/75">
              {displayOrganization.hasImage && displayOrganization.imageUrl ? (
                <Image
                  src={displayOrganization.imageUrl}
                  alt={displayOrganization.name}
                  width={32}
                  height={32}
                  className="size-full object-cover"
                />
              ) : (
                <Image
                  src="/images/brand-icon.png"
                  alt="open-question"
                  width={32}
                  height={32}
                  className="size-full object-cover"
                />
              )}
            </div>
            <div
              className={`grid flex-1 text-left text-sm leading-tight transition-all duration-200 ease-in-out ${
                state === 'collapsed'
                  ? 'invisible max-w-0 overflow-hidden opacity-0'
                  : 'visible max-w-full opacity-100'
              }`}
            >
              <span className="truncate font-medium" title={displayOrganization.name}>
                {displayOrganization.name}
              </span>
              <span className="truncate text-xs text-muted-foreground">{displayRole}</span>
            </div>
            <ChevronsUpDownIcon
              className={`ml-auto text-muted-foreground transition-all duration-200 ease-in-out ${
                state === 'collapsed'
                  ? 'invisible max-w-0 opacity-0'
                  : 'visible max-w-full opacity-100'
              }`}
              aria-hidden="true"
            />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-72 max-w-[calc(100vw-2rem)]"
            align="start"
            side={isMobile ? 'bottom' : 'right'}
            sideOffset={isMobile ? 4 : railMenu ? 16 : 8}
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel>Organisasi</DropdownMenuLabel>
              {userMemberships.data.map((membership) => {
                const isActive = membership.organization.id === orgId;
                return (
                  <DropdownMenuItem
                    key={membership.id}
                    onClick={() => void handleOrganizationSwitch(membership.organization.id)}
                    className="items-start gap-2 p-1.5"
                  >
                    <div className="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-md border">
                      {membership.organization.hasImage && membership.organization.imageUrl ? (
                        <Image
                          src={membership.organization.imageUrl}
                          alt={membership.organization.name}
                          width={28}
                          height={28}
                          className="size-full object-cover"
                        />
                      ) : (
                        <Building2Icon className="size-3.5 shrink-0" aria-hidden="true" />
                      )}
                    </div>
                    <div className="grid min-w-0 flex-1 leading-tight">
                      <span className="text-pretty break-words">
                        {membership.organization.name}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatOrgRole(membership.role)}
                      </span>
                    </div>
                    {isActive ? <CheckIcon className="mt-1.5 ml-auto size-4" aria-hidden="true" /> : null}
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem
                className="gap-2 p-1.5"
                onClick={() => {
                  router.push(PAGE_ROUTES.ADMIN_WORKSPACE);
                }}
              >
                <div className="flex size-7 items-center justify-center rounded-md border bg-transparent">
                  <PlusIcon className="size-4" aria-hidden="true" />
                </div>
                <div className="font-medium text-muted-foreground">Kelola &amp; Tambah Organisasi</div>
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
