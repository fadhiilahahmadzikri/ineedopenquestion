import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PAGE_ROUTES } from '@/shared/config';
import { SidebarInset, SidebarProvider } from '@/shared/ui/sidebar';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { AdminSidebar } from './AdminSidebar';
import { SidebarToggle } from './SidebarToggle';

const pushMock = vi.fn();
const refreshMock = vi.fn();
const setActiveMock = vi.fn(async () => undefined);
const signOutMock = vi.fn(async () => undefined);
const openUserProfileMock = vi.fn();
const mockPathname = vi.hoisted(() => ({ current: '/admin' }));

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname.current,
  useRouter: () => ({ push: pushMock, refresh: refreshMock }),
}));

vi.mock('@clerk/nextjs', () => ({
  useAuth: () => ({ orgId: 'org_1' }),
  useOrganization: () => ({ organization: { id: 'org_1', name: 'Klinik Utama' } }),
  useOrganizationList: () => ({
    isLoaded: true,
    setActive: setActiveMock,
    userMemberships: {
      data: [
        {
          id: 'mem_1',
          role: 'org:admin',
          organization: { id: 'org_1', name: 'Klinik Utama', hasImage: false, imageUrl: '' },
        },
        {
          id: 'mem_2',
          role: 'org:member',
          organization: { id: 'org_2', name: 'Unit Riset', hasImage: false, imageUrl: '' },
        },
      ],
      revalidate: vi.fn(),
    },
  }),
  useUser: () => ({
    user: {
      fullName: 'Zikri Ahmad',
      imageUrl: '',
      emailAddresses: [{ emailAddress: 'zikri@example.com' }],
    },
  }),
  useClerk: () => ({
    openUserProfile: openUserProfileMock,
    signOut: signOutMock,
  }),
}));

describe('AdminSidebar inset shell, OrgSwitcher, and NavUser', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPathname.current = PAGE_ROUTES.ADMIN_HOME;
  });

  it('renders inset sidebar with OrgSwitcher, switches organizations, and restricts Master Platform to platform admins', async () => {
    const user = userEvent.setup();
    const { container, rerender } = render(
      <TooltipProvider>
        <SidebarProvider>
          <AdminSidebar adminEmail="member@example.com" isPlatformAdmin={false} />
          <SidebarInset className="md:ring-1 md:ring-foreground/10">
            <SidebarToggle />
            <div>Konten</div>
          </SidebarInset>
        </SidebarProvider>
      </TooltipProvider>,
    );

    const sidebarEl = container.querySelector('[data-slot="sidebar"]');
    expect(sidebarEl).toHaveAttribute('data-variant', 'inset');

    const insetEl = container.querySelector('[data-slot="sidebar-inset"]');
    expect(insetEl?.className).toContain('md:peer-data-[variant=inset]:rounded-xl');

    const activeNavLink = screen.getByRole('link', { name: 'Wawancara' });
    expect(activeNavLink.className).toContain('data-active:[&>svg]:text-sidebar-accent-foreground');
    expect(activeNavLink.className).not.toContain('text-sidebar-primary');

    expect(screen.getByRole('link', { name: 'Undangan Terkirim' })).toHaveAttribute(
      'href',
      PAGE_ROUTES.ADMIN_INVITATIONS,
    );
    expect(screen.queryByText('Panel Pengelola')).not.toBeInTheDocument();

    expect(screen.queryByText('Master Platform')).not.toBeInTheDocument();
    expect(screen.queryByText('Kelola Tenant')).not.toBeInTheDocument();

    const orgTrigger = screen.getByRole('button', { name: /Klinik Utama/i });
    await user.click(orgTrigger);
    await user.click(await screen.findByText('Unit Riset'));

    expect(setActiveMock).toHaveBeenCalledWith({ organization: 'org_2' });
    expect(pushMock).toHaveBeenCalledWith(PAGE_ROUTES.ADMIN_HOME);

    rerender(
      <TooltipProvider>
        <SidebarProvider>
          <AdminSidebar adminEmail="zikri@example.com" isPlatformAdmin />
          <SidebarInset className="md:ring-1 md:ring-foreground/10">
            <SidebarToggle />
            <div>Konten</div>
          </SidebarInset>
        </SidebarProvider>
      </TooltipProvider>,
    );

    expect(screen.getByText('Master Platform')).toBeInTheDocument();
    expect(screen.getByText('Kelola Tenant')).toBeInTheDocument();
    expect(screen.getByText('Pemantauan Sistem')).toBeInTheDocument();
  });

  it('opens NavUser account dropdown and triggers Clerk user profile and signOut', async () => {
    const user = userEvent.setup();
    render(
      <TooltipProvider>
        <SidebarProvider>
          <AdminSidebar adminEmail="zikri@example.com" isPlatformAdmin />
          <SidebarInset>
            <SidebarToggle />
          </SidebarInset>
        </SidebarProvider>
      </TooltipProvider>,
    );

    const toggleBtn = screen.getByRole('button', { name: 'Toggle sidebar' });
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
    await user.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');

    const userTrigger = screen.getByRole('button', { name: /Zikri Ahmad/i });
    await user.click(userTrigger);
    await user.click(await screen.findByText('Profil Akun'));
    expect(openUserProfileMock).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Zikri Ahmad/i }));
    await user.click(await screen.findByText('Pengaturan'));
    expect(pushMock).toHaveBeenCalledWith(PAGE_ROUTES.ADMIN_SETTINGS);

    await user.click(screen.getByRole('button', { name: /Zikri Ahmad/i }));
    await user.click(await screen.findByText('Keluar'));
    expect(signOutMock).toHaveBeenCalledTimes(1);
    expect(pushMock).toHaveBeenCalledWith(PAGE_ROUTES.HOME);
  });
});
