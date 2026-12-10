'use client';

import {
  createContext,
  Fragment,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PAGE_ROUTES } from '@/shared/config';
import { cn } from '@/shared/lib/utils';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/shared/ui/breadcrumb';

export interface AdminBreadcrumbCrumb {
  label: string;
  href?: string;
}

interface OverrideState {
  pathname: string;
  items: AdminBreadcrumbCrumb[];
}

const AdminBreadcrumbStateContext = createContext<OverrideState | null>(null);
const AdminBreadcrumbDispatchContext = createContext<Dispatch<
  SetStateAction<OverrideState | null>
> | null>(null);

const STATIC_ROUTE_BREADCRUMBS: Record<string, AdminBreadcrumbCrumb[]> = {
  [PAGE_ROUTES.ADMIN_HOME]: [{ label: 'Wawancara' }],
  [PAGE_ROUTES.ADMIN_WORKSPACE]: [{ label: 'Workspace Organisasi' }],
  [PAGE_ROUTES.ADMIN_TENANTS]: [{ label: 'Kelola Tenant' }],
  [PAGE_ROUTES.ADMIN_INTERVIEW_NEW]: [
    { label: 'Wawancara', href: PAGE_ROUTES.ADMIN_HOME },
    { label: 'Buat Baru' },
  ],
  [PAGE_ROUTES.ADMIN_SESSIONS]: [{ label: 'Jawaban Masuk' }],
  [PAGE_ROUTES.ADMIN_INVITATIONS]: [{ label: 'Undangan Terkirim' }],
  [PAGE_ROUTES.ADMIN_SOCIALS]: [
    { label: 'Wawancara', href: PAGE_ROUTES.ADMIN_HOME },
    { label: 'Link Sosmed' },
  ],
  [PAGE_ROUTES.ADMIN_ARCHIVE]: [{ label: 'Penyimpanan & Arsip' }],
  [PAGE_ROUTES.ADMIN_WEBHOOKS]: [{ label: 'Saluran Webhook' }],
  [PAGE_ROUTES.ADMIN_SYSTEM]: [{ label: 'Monitor Sistem' }],
};

function resolveDefaultBreadcrumbs(pathname: string): AdminBreadcrumbCrumb[] {
  const exact = STATIC_ROUTE_BREADCRUMBS[pathname];
  if (exact) return exact;
  if (pathname.startsWith(`${PAGE_ROUTES.ADMIN_HOME}/interviews/`)) {
    return [
      { label: 'Wawancara', href: PAGE_ROUTES.ADMIN_HOME },
      { label: 'Detail Wawancara' },
    ];
  }
  if (pathname.startsWith(`${PAGE_ROUTES.ADMIN_SESSIONS}/`)) {
    return [
      { label: 'Jawaban Masuk', href: PAGE_ROUTES.ADMIN_SESSIONS },
      { label: 'Detail Jawaban' },
    ];
  }
  return [{ label: 'Admin' }];
}

export function AdminBreadcrumbProvider({ children }: { children: ReactNode }) {
  const [override, setOverride] = useState<OverrideState | null>(null);
  const stableOverride = useMemo(() => override, [override]);

  return (
    <AdminBreadcrumbDispatchContext.Provider value={setOverride}>
      <AdminBreadcrumbStateContext.Provider value={stableOverride}>
        {children}
      </AdminBreadcrumbStateContext.Provider>
    </AdminBreadcrumbDispatchContext.Provider>
  );
}

/**
 * Sets dynamic route breadcrumbs from server-rendered admin pages inside the top navbar
 * for the currently active pathname.
 */
export function AdminBreadcrumbOverride({ items }: { items: AdminBreadcrumbCrumb[] }) {
  const pathname = usePathname() ?? PAGE_ROUTES.ADMIN_HOME;
  const setOverride = useContext(AdminBreadcrumbDispatchContext);
  const serialized = JSON.stringify(items);

  useLayoutEffect(() => {
    if (!setOverride) return undefined;
    const parsed: AdminBreadcrumbCrumb[] = JSON.parse(serialized);
    setOverride({ pathname, items: parsed });
    return () => {
      setOverride((prev) => (prev?.pathname === pathname ? null : prev));
    };
  }, [pathname, serialized, setOverride]);

  return null;
}

export function AdminNavbarBreadcrumb() {
  const pathname = usePathname() ?? PAGE_ROUTES.ADMIN_HOME;
  const override = useContext(AdminBreadcrumbStateContext);
  const items =
    override && override.pathname === pathname
      ? override.items
      : resolveDefaultBreadcrumbs(pathname);

  return (
    <Breadcrumb className="min-w-0 flex-1">
      <BreadcrumbList className="flex-nowrap items-center gap-1.5 overflow-hidden">
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <Fragment key={`${idx}:${item.label}`}>
              {idx > 0 ? <BreadcrumbSeparator className="shrink-0" /> : null}
              <BreadcrumbItem
                className={cn(
                  'min-w-0',
                  idx === 0 && items.length > 1 ? 'shrink-0' : 'max-w-[220px] sm:max-w-xs',
                )}
              >
                {item.href && !isLast ? (
                  <BreadcrumbLink
                    render={<Link href={item.href} prefetch={false} />}
                    className="block truncate"
                  >
                    {item.label}
                  </BreadcrumbLink>
                ) : (
                  <BreadcrumbPage className="block truncate font-medium">
                    {item.label}
                  </BreadcrumbPage>
                )}
              </BreadcrumbItem>
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
