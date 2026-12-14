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
import { CheckIcon, ChevronDownIcon, ChevronRightIcon, XIcon } from 'lucide-react';
import { PAGE_ROUTES } from '@/shared/config';
import { useIsMobile } from '@/shared/lib/hooks';
import { cn } from '@/shared/lib/utils';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/shared/ui/breadcrumb';
import { Button } from '@/shared/ui/button';
import { MilestoneTreeItem } from '@/shared/ui/milestone-tree';
import {
  Topper,
  TopperBody,
  TopperClose,
  TopperContent,
  TopperDescription,
  TopperHeader,
  TopperTitle,
} from '@/shared/ui/topper';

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
  [PAGE_ROUTES.ADMIN_CONNECTORS]: [{ label: 'Konektor' }],
  [PAGE_ROUTES.ADMIN_WEBHOOKS]: [{ label: 'Konektor' }],
  [PAGE_ROUTES.ADMIN_SYSTEM]: [{ label: 'Monitor Sistem' }],
  [PAGE_ROUTES.ADMIN_SETTINGS]: [{ label: 'Pengaturan' }],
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
  const isMobile = useIsMobile();
  const [topperOpen, setTopperOpen] = useState(false);

  const items =
    override && override.pathname === pathname
      ? override.items
      : resolveDefaultBreadcrumbs(pathname);

  const hasMultipleSteps = items.length > 1;
  const activeItem = items[items.length - 1] ?? { label: 'Admin' };

  const milestoneTopper = (
    <Topper open={topperOpen} onOpenChange={setTopperOpen}>
      <TopperContent className="max-w-lg">
        <TopperHeader className="flex flex-row items-start justify-between gap-3 border-b border-border/50 pb-3">
          <div className="space-y-0.5">
            <TopperTitle>Jalur Navigasi</TopperTitle>
            <TopperDescription>Pilih tahapan halaman untuk berpindah lokasi.</TopperDescription>
          </div>
          <TopperClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label="Tutup jalur navigasi"
              />
            }
          >
            <XIcon aria-hidden="true" />
          </TopperClose>
        </TopperHeader>

        <TopperBody className="p-1.5">
          <div className="flex flex-col">
            {items.map((item, idx) => {
              const isFirst = idx === 0;
              const isLast = idx === items.length - 1;
              const isActive = isLast || !item.href;

              const nodeCircle = (
                <span
                  className={cn(
                    'flex size-8 items-center justify-center rounded-full border text-xs font-semibold tabular-nums transition-colors',
                    isActive
                      ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                      : 'border-border/80 bg-muted/60 text-foreground',
                  )}
                >
                  {isActive ? <CheckIcon className="size-3.5" aria-hidden="true" /> : idx + 1}
                </span>
              );

              return (
                <MilestoneTreeItem
                  key={`${idx}:${item.label}`}
                  isFirst={isFirst}
                  isLast={isLast}
                  shelter={nodeCircle}
                  className="rounded-lg px-2.5"
                >
                  {item.href && !isLast ? (
                    <Link
                      href={item.href}
                      prefetch={false}
                      onClick={() => setTopperOpen(false)}
                      className="flex min-h-10 items-center justify-between gap-2 rounded-lg px-1 py-1 text-sm font-medium text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="break-words">{item.label}</span>
                      <ChevronRightIcon
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                    </Link>
                  ) : (
                    <div className="flex min-h-10 items-center justify-between gap-2 px-1 py-1">
                      <span className="text-sm font-semibold break-words text-foreground">
                        {item.label}
                      </span>
                      {isLast ? (
                        <span className="shrink-0 rounded-full bg-primary/12 px-2 py-0.5 text-[11px] font-medium text-foreground">
                          Saat ini
                        </span>
                      ) : null}
                    </div>
                  )}
                </MilestoneTreeItem>
              );
            })}
          </div>
        </TopperBody>
      </TopperContent>
    </Topper>
  );

  if (isMobile) {
    return (
      <nav aria-label="breadcrumb" data-slot="breadcrumb" className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => setTopperOpen(true)}
          aria-label={`Buka jalur navigasi: ${items.map((item) => item.label).join(' / ')}`}
          className="inline-flex h-11 max-w-full min-w-0 cursor-pointer items-center gap-1.5 rounded-lg px-1.5 text-left text-sm font-medium text-foreground transition-colors outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring"
        >
          {hasMultipleSteps ? (
            <>
              <span className="shrink-0 text-muted-foreground">{items[0]?.label}</span>
              <ChevronRightIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            </>
          ) : null}
          <span className="min-w-0 truncate">{activeItem.label}</span>
          <ChevronDownIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
        </button>
        {milestoneTopper}
      </nav>
    );
  }

  return (
    <div className="flex min-w-0 flex-1 items-center gap-1.5">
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

      {hasMultipleSteps ? (
        <>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => setTopperOpen(true)}
            aria-label="Lihat jalur navigasi milestone"
            title="Lihat jalur navigasi milestone"
            className="shrink-0 text-muted-foreground"
          >
            <ChevronDownIcon aria-hidden="true" />
          </Button>
          {milestoneTopper}
        </>
      ) : null}
    </div>
  );
}
