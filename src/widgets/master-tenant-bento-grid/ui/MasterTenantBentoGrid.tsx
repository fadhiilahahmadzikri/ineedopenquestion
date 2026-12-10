'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRightIcon,
  Building2Icon,
  ClipboardListIcon,
  HardDriveIcon,
  MessageSquareTextIcon,
  SearchIcon,
  WebhookIcon,
} from 'lucide-react';
import type { WorkspaceSummary } from '@/entities/workspace';
import { ADMIN_TABLE_DEFAULT_PAGE_SIZE, PAGE_ROUTES } from '@/shared/config';
import { useClientPagination } from '@/shared/lib/hooks';
import { cn, formatBytes } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { Button, buttonVariants } from '@/shared/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/shared/ui/card';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/shared/ui/empty';
import { Input } from '@/shared/ui/input';
import { DataTablePagination } from '@/shared/ui/pagination';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';

export type MasterTenantBentoMode = 'interviews' | 'sessions' | 'webhooks';

interface MasterTenantBentoGridProps {
  tenants: WorkspaceSummary[];
  mode: MasterTenantBentoMode;
  baseHref: string;
  allowViewAll?: boolean;
}

function buildTenantTargetHref(baseHref: string, tenantId: string): string {
  return `${baseHref}?tenantId=${encodeURIComponent(tenantId)}`;
}

/**
 * Master Admin 3-column bento directory intercepting tenant-scoped admin routes
 * so platform operators can review per-tenant resource availability before drilling in.
 */
export function MasterTenantBentoGrid({
  tenants,
  mode,
  baseHref,
  allowViewAll = true,
}: MasterTenantBentoGridProps) {
  const [query, setQuery] = useState('');

  const filteredTenants = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return tenants;
    return tenants.filter(
      (tenant) =>
        tenant.name.toLowerCase().includes(q) ||
        (tenant.slug ?? '').toLowerCase().includes(q) ||
        tenant.id.toLowerCase().includes(q),
    );
  }, [query, tenants]);

  const pagination = useClientPagination(filteredTenants, {
    pageSize: ADMIN_TABLE_DEFAULT_PAGE_SIZE,
  });

  const primaryActionLabel =
    mode === 'interviews'
      ? 'Buka Daftar Wawancara'
      : mode === 'sessions'
        ? 'Lihat Jawaban Masuk'
        : 'Kelola Integrasi Webhook';

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-0 flex-1 sm:max-w-sm">
          <label htmlFor="bento-tenant-search" className="sr-only">
            Cari nama atau slug tenant
          </label>
          <SearchIcon
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            id="bento-tenant-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama atau slug tenant..."
            className="h-10 pl-10 max-md:h-11"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Badge variant="subtle" className="h-7 px-2.5 text-xs font-medium">
            {tenants.length} tenant tersedia
          </Badge>
          {allowViewAll && tenants.length > 0 ? (
            <Link
              href={buildTenantTargetHref(baseHref, 'all')}
              prefetch={false}
              className={cn(
                buttonVariants({ variant: 'outline', size: 'default' }),
                'h-10 max-md:h-11',
              )}
            >
              Lihat Semua Tenant
            </Link>
          ) : null}
        </div>
      </div>

      {tenants.length === 0 ? (
        <div className="rounded-2xl bg-surface-tray p-1.5 ring-1 ring-border/75 shadow-[var(--shadow-clerk-tray)]">
          <div className="rounded-xl bg-card ring-1 ring-border/70 shadow-[var(--shadow-clerk-card)]">
            <Empty className="py-12">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Building2Icon aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>Belum ada tenant terdaftar</EmptyTitle>
                <EmptyDescription>
                  Workspace organisasi baru akan muncul di sini setelah pemilik akun masuk melalui
                  Clerk.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Link
                  href={PAGE_ROUTES.ADMIN_TENANTS}
                  prefetch={false}
                  className={buttonVariants({ variant: 'outline', size: 'sm' })}
                >
                  Kelola Tenant
                </Link>
              </EmptyContent>
            </Empty>
          </div>
        </div>
      ) : filteredTenants.length === 0 ? (
        <div className="rounded-2xl bg-surface-tray p-1.5 ring-1 ring-border/75 shadow-[var(--shadow-clerk-tray)]">
          <div className="rounded-xl bg-card ring-1 ring-border/70 shadow-[var(--shadow-clerk-card)]">
            <Empty className="py-12">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <SearchIcon aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>Tenant tidak ditemukan</EmptyTitle>
                <EmptyDescription>
                  Tidak ada tenant yang cocok dengan kata kunci &ldquo;{query.trim()}&rdquo;.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button
                  type="button"
                  size="default"
                  variant="outline"
                  onClick={() => setQuery('')}
                  className="h-10 max-md:h-11"
                >
                  Reset Pencarian
                </Button>
              </EmptyContent>
            </Empty>
          </div>
        </div>
      ) : (
        <section
          aria-label="Direktori tenant B2B"
          className="rounded-2xl bg-surface-tray p-1 ring-1 ring-border/75 shadow-[var(--shadow-clerk-tray)]"
        >
          <div
            data-slot="master-tenant-bento-grid"
            className="grid grid-cols-1 gap-1 md:grid-cols-2 lg:grid-cols-3"
          >
            {pagination.visibleItems.map((tenant) => {
              const isSuspended = tenant.status === 'suspended';
              const targetHref = buildTenantTargetHref(baseHref, tenant.id);

              return (
                <Card
                  key={tenant.id}
                  data-slot="tenant-bento-card"
                  className="min-w-0 justify-between rounded-xl py-0 transition-colors hover:ring-border"
                >
                  <CardHeader className="min-w-0 px-4 pt-4 pb-2">
                    <div className="flex min-w-0 items-start justify-between gap-2.5">
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <SkeuomorphicShelter size="sm" tone={isSuspended ? 'danger' : 'neutral'}>
                          <Building2Icon className="size-4" aria-hidden="true" />
                        </SkeuomorphicShelter>
                        <div className="min-w-0 flex-1">
                          <CardTitle className="truncate text-sm font-semibold">
                            {tenant.name}
                          </CardTitle>
                          <CardDescription className="truncate text-xs">
                            {tenant.slug ? `/${tenant.slug}` : tenant.id}
                          </CardDescription>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center justify-end gap-1">
                        <Badge variant={isSuspended ? 'squircleDestructive' : 'squircleEmerald'}>
                          {isSuspended ? 'Diblokir' : 'Aktif'}
                        </Badge>
                        {tenant.isLegacyClaimable ? (
                          <Badge variant="squircleAmber">Legacy</Badge>
                        ) : null}
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="flex min-w-0 flex-1 flex-col gap-3 px-4 py-3">
                    {mode === 'interviews' ? (
                      <div className="rounded-xl border border-border/60 bg-surface-tray/65 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-medium text-muted-foreground">
                            Instrumen Wawancara Tersedia
                          </span>
                          <ClipboardListIcon
                            className="size-3.5 text-muted-foreground"
                            aria-hidden="true"
                          />
                        </div>
                        <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">
                          {tenant.interviewCount}
                          <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                            wawancara
                          </span>
                        </p>
                      </div>
                    ) : mode === 'sessions' ? (
                      <div className="rounded-xl border border-border/60 bg-surface-tray/65 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-medium text-muted-foreground">
                            Jawaban Sesi Narasumber
                          </span>
                          <MessageSquareTextIcon
                            className="size-3.5 text-muted-foreground"
                            aria-hidden="true"
                          />
                        </div>
                        <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">
                          {tenant.sessionCount}
                          <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                            sesi ({tenant.completedSessionCount} selesai)
                          </span>
                        </p>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-border/60 bg-surface-tray/65 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-medium text-muted-foreground">
                            Saluran Webhook Terhubung
                          </span>
                          <WebhookIcon
                            className="size-3.5 text-muted-foreground"
                            aria-hidden="true"
                          />
                        </div>
                        <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">
                          {tenant.webhookCount}
                          <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                            saluran
                          </span>
                        </p>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      {mode === 'interviews' ? (
                        <div className="min-w-0 rounded-lg border border-border/50 bg-background/40 px-2.5 py-2">
                          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                            <MessageSquareTextIcon className="size-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">Sesi Masuk</span>
                          </div>
                          <p className="mt-0.5 truncate text-xs font-semibold tabular-nums text-foreground">
                            {tenant.sessionCount} ({tenant.completedSessionCount} selesai)
                          </p>
                        </div>
                      ) : (
                        <div className="min-w-0 rounded-lg border border-border/50 bg-background/40 px-2.5 py-2">
                          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                            <ClipboardListIcon className="size-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">Wawancara</span>
                          </div>
                          <p className="mt-0.5 truncate text-xs font-semibold tabular-nums text-foreground">
                            {tenant.interviewCount} instrumen
                          </p>
                        </div>
                      )}

                      <div className="min-w-0 rounded-lg border border-border/50 bg-background/40 px-2.5 py-2">
                        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                          <HardDriveIcon className="size-3 shrink-0" aria-hidden="true" />
                          <span className="truncate">Media</span>
                        </div>
                        <p className="mt-0.5 truncate text-xs font-semibold tabular-nums text-foreground">
                          {formatBytes(tenant.mediaBytes)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        {mode === 'webhooks' ? (
                          <>
                            <MessageSquareTextIcon className="size-3 shrink-0" aria-hidden="true" />
                            <span>
                              {tenant.sessionCount} sesi ({tenant.completedSessionCount} selesai)
                            </span>
                          </>
                        ) : (
                          <>
                            <WebhookIcon className="size-3 shrink-0" aria-hidden="true" />
                            <span>{tenant.webhookCount} webhook aktif</span>
                          </>
                        )}
                      </span>
                      {isSuspended && tenant.suspendedReason ? (
                        <span className="max-w-[10rem] truncate text-destructive">
                          {tenant.suspendedReason}
                        </span>
                      ) : null}
                    </div>
                  </CardContent>

                  <CardFooter className="justify-between gap-2 rounded-b-xl px-4 py-3">
                    <Link
                      href={targetHref}
                      prefetch={false}
                      className={cn(
                        buttonVariants({ variant: 'secondary', size: 'sm' }),
                        'w-full justify-between max-md:h-11',
                      )}
                    >
                      <span>{primaryActionLabel}</span>
                      <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                    </Link>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
          <DataTablePagination
            variant="inline"
            page={pagination.page}
            pageSize={pagination.pageSize}
            totalCount={pagination.totalCount}
            totalPages={pagination.totalPages}
            itemLabel="tenant"
            className="px-(--section-card-px) pt-2.5 pb-2 [--section-card-px:1rem] sm:[--section-card-px:1.25rem]"
            onPageChange={pagination.setPage}
          />
        </section>
      )}
    </div>
  );
}
