'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BanIcon,
  CheckCircle2Icon,
  ClipboardListIcon,
  MessageSquareTextIcon,
  SearchIcon,
  WebhookIcon,
  XIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import type { WorkspaceSummary } from '@/entities/workspace';
import { ApiHttpError } from '@/shared/api';
import { ADMIN_TABLE_DEFAULT_PAGE_SIZE, PAGE_ROUTES } from '@/shared/config';
import { useClientPagination } from '@/shared/lib/hooks';
import { formatBytes } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/shared/ui/empty';
import { Facet } from '@/shared/ui/facet';
import { Input } from '@/shared/ui/input';
import { DataTablePagination } from '@/shared/ui/pagination';
import { Spinner } from '@/shared/ui/spinner';
import {
  fetchTenantsOverviewClient,
  updateTenantStatusClient,
} from '../api/tenants.client';

export function TenantsManagementConsole({
  initialTenants,
}: {
  initialTenants: WorkspaceSummary[];
}) {
  const [tenants, setTenants] = useState<WorkspaceSummary[]>(initialTenants);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [suspendTarget, setSuspendTarget] = useState<WorkspaceSummary | null>(null);
  const [suspendReason, setSuspendReason] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tenants.filter((t) => {
      if (statusFilter === 'active' && t.status !== 'active') return false;
      if (statusFilter === 'suspended' && t.status !== 'suspended') return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        (t.slug?.toLowerCase().includes(q) ?? false) ||
        t.ownerClerkUserId.toLowerCase().includes(q)
      );
    });
  }, [query, statusFilter, tenants]);

  const pagination = useClientPagination(filtered, {
    pageSize: ADMIN_TABLE_DEFAULT_PAGE_SIZE,
  });

  const totals = useMemo(() => {
    let activeCount = 0;
    let suspendedCount = 0;
    let totalInterviews = 0;
    let totalSessions = 0;
    let totalMediaBytes = 0;
    for (const item of tenants) {
      if (item.status === 'suspended') suspendedCount += 1;
      else activeCount += 1;
      totalInterviews += item.interviewCount;
      totalSessions += item.sessionCount;
      totalMediaBytes += item.mediaBytes;
    }
    return { activeCount, suspendedCount, totalInterviews, totalSessions, totalMediaBytes };
  }, [tenants]);

  async function refreshList() {
    const next = await fetchTenantsOverviewClient();
    setTenants(next);
  }

  async function handleSuspendConfirm() {
    if (!suspendTarget) return;
    setBusyId(suspendTarget.id);
    try {
      await updateTenantStatusClient({
        tenantId: suspendTarget.id,
        status: 'suspended',
        reason: suspendReason,
      });
      await refreshList();
      toast.success(`Tenant "${suspendTarget.name}" berhasil diblokir.`);
      setSuspendTarget(null);
      setSuspendReason('');
    } catch (error) {
      toast.error(error instanceof ApiHttpError ? error.message : 'Gagal memblokir tenant.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleReactivate(target: WorkspaceSummary) {
    setBusyId(target.id);
    try {
      await updateTenantStatusClient({
        tenantId: target.id,
        status: 'active',
      });
      await refreshList();
      toast.success(`Tenant "${target.name}" diaktifkan kembali.`);
    } catch (error) {
      toast.error(error instanceof ApiHttpError ? error.message : 'Gagal mengaktifkan tenant.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pt-4 md:pt-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">Kelola Tenant Organisasi</h1>
        <p className="text-sm text-muted-foreground">
          Pantau seluruh workspace B2B, lihat aktivitas wawancara serta jawaban narasumber, atau
          blokir sementara akses tenant.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card size="sm">
          <CardHeader className="pb-1">
            <CardDescription>Total Tenant</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{tenants.length}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {totals.activeCount} aktif · {totals.suspendedCount} diblokir
          </CardContent>
        </Card>
        <Card size="sm">
          <CardHeader className="pb-1">
            <CardDescription>Total Wawancara</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{totals.totalInterviews}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Lintas seluruh organisasi</CardContent>
        </Card>
        <Card size="sm">
          <CardHeader className="pb-1">
            <CardDescription>Total Sesi Responden</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{totals.totalSessions}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Agregat semua tenant</CardContent>
        </Card>
        <Card size="sm">
          <CardHeader className="pb-1">
            <CardDescription>Media Tersimpan</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {formatBytes(totals.totalMediaBytes)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Audio &amp; foto selfie</CardContent>
        </Card>
      </div>

      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1 sm:max-w-sm">
          <SearchIcon
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama, slug, atau ID tenant..."
            aria-label="Cari tenant organisasi"
            className="h-10 pr-9 pl-10 max-md:h-11"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Hapus pencarian tenant"
              className="absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <XIcon className="size-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <Facet
          groups={[
            {
              id: 'tenantStatus',
              label: 'Status Tenant',
              type: 'single',
              value: statusFilter,
              options: [
                { value: 'all', label: 'Semua Status' },
                { value: 'active', label: 'Aktif' },
                { value: 'suspended', label: 'Diblokir' },
              ],
              onChange: (next) => {
                if (next === 'all' || next === 'active' || next === 'suspended') {
                  setStatusFilter(next);
                }
              },
            },
          ]}
          activeCount={statusFilter === 'all' ? 0 : 1}
          onReset={() => {
            setQuery('');
            setStatusFilter('all');
          }}
          title="Filter Tenant"
          description="Saring tenant organisasi berdasarkan status aktif atau diblokir."
          triggerLabel="Filter daftar tenant"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-surface-tray p-1.5 ring-1 ring-border/75 shadow-[var(--shadow-clerk-tray)]">
          <div className="rounded-xl bg-card ring-1 ring-border/70 shadow-[var(--shadow-clerk-card)]">
            <Empty className="py-12">
              <EmptyHeader>
                <EmptyMedia variant="emblem" />
                <EmptyTitle>
                  {tenants.length === 0 ? 'Belum ada tenant terdaftar' : 'Tenant tidak ditemukan'}
                </EmptyTitle>
                <EmptyDescription>
                  {tenants.length === 0
                    ? 'Workspace organisasi baru akan tampil di sini setelah admin masuk melalui Clerk.'
                    : 'Tidak ada workspace tenant yang cocok dengan filter atau kata kunci pencarian.'}
                </EmptyDescription>
              </EmptyHeader>
              {tenants.length > 0 ? (
                <EmptyContent>
                  <Button
                    type="button"
                    variant="outline"
                    size="default"
                    className="max-md:min-h-11"
                    onClick={() => {
                      setQuery('');
                      setStatusFilter('all');
                    }}
                  >
                    Tampilkan Semua
                  </Button>
                </EmptyContent>
              ) : null}
            </Empty>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {pagination.visibleItems.map((item) => {
            const isSuspended = item.status === 'suspended';
            const isBusy = busyId === item.id;

            return (
              <Card key={item.id} size="sm">
                <CardContent className="flex flex-col justify-between gap-4 py-4 md:flex-row md:items-center">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-foreground">{item.name}</span>
                      <Badge variant={isSuspended ? 'destructive' : 'squircleEmerald'}>
                        {isSuspended ? 'Diblokir' : 'Aktif'}
                      </Badge>
                      {item.isLegacyClaimable ? (
                        <Badge variant="outline">Menunggu Klaim Lex Guardier</Badge>
                      ) : null}
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      {item.id}
                      {item.slug ? ` · /${item.slug}` : ''}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {item.interviewCount} wawancara · {item.sessionCount} sesi (
                      {item.completedSessionCount} selesai) · {item.webhookCount} webhook ·{' '}
                      {formatBytes(item.mediaBytes)}
                    </p>
                    {isSuspended && item.suspendedReason ? (
                      <p className="text-xs text-destructive">
                        Alasan blokir: {item.suspendedReason}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="default"
                      className="h-10 max-md:h-11 max-sm:flex-1"
                      render={
                        <Link
                          href={`${PAGE_ROUTES.ADMIN_HOME}?tenantId=${encodeURIComponent(item.id)}`}
                        />
                      }
                      nativeButton={false}
                    >
                      <ClipboardListIcon data-icon="inline-start" />
                      Wawancara
                    </Button>
                    <Button
                      variant="outline"
                      size="default"
                      className="h-10 max-md:h-11 max-sm:flex-1"
                      render={
                        <Link
                          href={`${PAGE_ROUTES.ADMIN_SESSIONS}?tenantId=${encodeURIComponent(item.id)}`}
                        />
                      }
                      nativeButton={false}
                    >
                      <MessageSquareTextIcon data-icon="inline-start" />
                      Jawaban
                    </Button>
                    <Button
                      variant="outline"
                      size="default"
                      className="h-10 max-md:h-11 max-sm:flex-1"
                      render={
                        <Link
                          href={`${PAGE_ROUTES.ADMIN_WEBHOOKS}?tenantId=${encodeURIComponent(item.id)}`}
                        />
                      }
                      nativeButton={false}
                    >
                      <WebhookIcon data-icon="inline-start" />
                      Webhook
                    </Button>
                    {isSuspended ? (
                      <Button
                        variant="secondary"
                        size="default"
                        className="h-10 max-md:h-11 max-sm:w-full"
                        disabled={isBusy}
                        onClick={() => void handleReactivate(item)}
                      >
                        {isBusy ? (
                          <Spinner data-icon="inline-start" />
                        ) : (
                          <CheckCircle2Icon data-icon="inline-start" />
                        )}
                        Aktifkan Kembali
                      </Button>
                    ) : (
                      <Button
                        variant="destructive"
                        size="default"
                        className="h-10 max-md:h-11 max-sm:w-full"
                        disabled={isBusy}
                        onClick={() => {
                          setSuspendTarget(item);
                          setSuspendReason('');
                        }}
                      >
                        <BanIcon data-icon="inline-start" />
                        Blokir Tenant
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
          <DataTablePagination
            variant="inline"
            page={pagination.page}
            pageSize={pagination.pageSize}
            totalCount={pagination.totalCount}
            totalPages={pagination.totalPages}
            itemLabel="tenant"
            onPageChange={pagination.setPage}
          />
        </div>
      )}

      <Dialog
        open={Boolean(suspendTarget)}
        onOpenChange={(open) => {
          if (suspendTarget && busyId === suspendTarget.id) return;
          if (!open) {
            setSuspendTarget(null);
            setSuspendReason('');
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Blokir Workspace &ldquo;{suspendTarget?.name}&rdquo;?</DialogTitle>
            <DialogDescription>
              Admin tenant tidak dapat mengakses dashboard maupun menerima jawaban responden baru
              selama workspace berstatus diblokir. Data lama tidak dihapus.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <label htmlFor="suspend-reason" className="text-xs font-medium text-foreground">
              Alasan pemblokiran (opsional)
            </label>
            <Input
              id="suspend-reason"
              value={suspendReason}
              maxLength={300}
              onChange={(e) => setSuspendReason(e.target.value)}
              placeholder="Contoh: Pelanggaran kebijakan atau langganan nonaktif"
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={Boolean(suspendTarget && busyId === suspendTarget.id)}
              onClick={() => {
                setSuspendTarget(null);
                setSuspendReason('');
              }}
            >
              Batal
            </Button>
            <Button
              variant="destructive"
              disabled={!suspendTarget || busyId === suspendTarget.id}
              onClick={() => void handleSuspendConfirm()}
            >
              {suspendTarget && busyId === suspendTarget.id ? (
                <Spinner data-icon="inline-start" />
              ) : null}
              Blokir Sekarang
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
