'use client';

import { useCallback, useEffect, useState } from 'react';
import { PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import { useAdminLivePresence } from '@/entities/session';
import { ApiHttpError } from '@/shared/api';
import { ADMIN_TABLE_DEFAULT_PAGE_SIZE } from '@/shared/config';
import { useClientPagination } from '@/shared/lib/hooks';
import type { MaskedSttConnector, TenantSttConnectorsOverview } from '@/shared/lib/stt';
import { ArchivePlatformLogo } from '@/shared/ui/archive-platform-logo';
import { Button } from '@/shared/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/shared/ui/empty';
import { GroupedList, GroupedSection } from '@/shared/ui/grouped-list';
import { DataTablePagination } from '@/shared/ui/pagination';
import { SettingToggleRow } from '@/shared/ui/topper-setting-rows';
import {
  deleteSttConnectorClient,
  fetchSttConnectorsOverviewClient,
  testSttConnectorClient,
  updateSttConnectorClient,
  updateTenantSttSettingsClient,
} from '../api/connectors.client';
import { AddSttConnectorDialog } from './AddSttConnectorDialog';
import { SttConnectorRow } from './SttConnectorRow';

interface SttConnectorsSectionProps {
  initialOverview: TenantSttConnectorsOverview;
  scopedTenantId?: string;
}

export function SttConnectorsSection({
  initialOverview,
  scopedTenantId,
}: SttConnectorsSectionProps) {
  const { subscribeDbChanges } = useAdminLivePresence();
  const [overview, setOverview] = useState<TenantSttConnectorsOverview>(initialOverview);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingConnector, setEditingConnector] = useState<MaskedSttConnector | null>(null);
  const [busyRowId, setBusyRowId] = useState<string | null>(null);
  const [busySettings, setBusySettings] = useState(false);

  const pagination = useClientPagination(overview.connections, {
    pageSize: ADMIN_TABLE_DEFAULT_PAGE_SIZE,
  });

  const refreshOverview = useCallback(async () => {
    try {
      const next = await fetchSttConnectorsOverviewClient(scopedTenantId);
      setOverview(next);
    } catch (error) {
      toast.error(
        error instanceof ApiHttpError ? error.message : 'Gagal memuat ulang daftar konektor Groq.',
      );
    }
  }, [scopedTenantId]);

  useEffect(
    () => subscribeDbChanges(() => void refreshOverview()),
    [refreshOverview, subscribeDbChanges],
  );

  const handleToggleRoundRobin = async (checked: boolean) => {
    setBusySettings(true);
    try {
      await updateTenantSttSettingsClient({ roundRobinEnabled: checked }, scopedTenantId);
      await refreshOverview();
      toast.success(
        checked
          ? 'Mode Round Robin Groq diaktifkan.'
          : 'Mode Round Robin Groq dimatikan (prioritas berurutan + failover).',
      );
    } catch (error) {
      toast.error(
        error instanceof ApiHttpError ? error.message : 'Gagal menyimpan pengaturan Round Robin.',
      );
    } finally {
      setBusySettings(false);
    }
  };

  const handleToggleRow = async (connector: MaskedSttConnector, enabled: boolean) => {
    setBusyRowId(connector.id);
    try {
      await updateSttConnectorClient(connector.id, { isEnabled: enabled }, scopedTenantId);
      await refreshOverview();
      toast.success(
        enabled
          ? `Koneksi "${connector.name}" diaktifkan.`
          : `Koneksi "${connector.name}" dinonaktifkan.`,
      );
    } catch (error) {
      toast.error(
        error instanceof ApiHttpError ? error.message : 'Gagal memperbarui status koneksi Groq.',
      );
    } finally {
      setBusyRowId(null);
    }
  };

  const handleResetHealth = async (connector: MaskedSttConnector) => {
    setBusyRowId(connector.id);
    try {
      await updateSttConnectorClient(connector.id, { resetHealth: true }, scopedTenantId);
      await refreshOverview();
      toast.success(`Status kuota & limit "${connector.name}" direset ke Siap.`);
    } catch (error) {
      toast.error(
        error instanceof ApiHttpError ? error.message : 'Gagal mereset status koneksi Groq.',
      );
    } finally {
      setBusyRowId(null);
    }
  };

  const handleTestRow = async (connector: MaskedSttConnector) => {
    setBusyRowId(connector.id);
    try {
      const res = await testSttConnectorClient(connector.id, scopedTenantId);
      await refreshOverview();
      if (res.reachable) {
        toast.success(res.message);
      } else {
        toast.error(res.message);
      }
    } catch (error) {
      toast.error(error instanceof ApiHttpError ? error.message : 'Gagal menguji koneksi Groq.');
    } finally {
      setBusyRowId(null);
    }
  };

  const handleDeleteRow = async (connector: MaskedSttConnector) => {
    setBusyRowId(connector.id);
    try {
      await deleteSttConnectorClient(connector.id, scopedTenantId);
      await refreshOverview();
      toast.success(`Koneksi Groq "${connector.name}" dihapus.`);
    } catch (error) {
      toast.error(error instanceof ApiHttpError ? error.message : 'Gagal menghapus koneksi Groq.');
    } finally {
      setBusyRowId(null);
    }
  };

  return (
    <>
      <GroupedSection
        title="Transkrip"
        description="Koneksi speech-to-text Groq Whisper terenkripsi per organisasi dengan failover otomatis saat kuota key utama habis."
        action={
          <Button
            type="button"
            onClick={() => {
              setEditingConnector(null);
              setDialogOpen(true);
            }}
            className="h-10 max-md:h-11 max-md:w-full"
          >
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            Tambah Koneksi Groq
          </Button>
        }
      >
        {overview.showRoundRobinToggle ? (
          <GroupedList>
            <SettingToggleRow
              title="Rotasi Round Robin"
              description="Bagi antrean transkrip dan SRT secara bergantian ke seluruh API key Groq yang aktif. Jika mati, key dipakai berurutan dan otomatis failover saat terkena limit."
              checked={overview.roundRobinEnabled}
              disabled={busySettings}
              ariaLabel="Aktifkan rotasi Round Robin untuk API key Groq"
              onCheckedChange={(checked) => void handleToggleRoundRobin(checked)}
            />
          </GroupedList>
        ) : null}

        {overview.connections.length === 0 ? (
          <div className="rounded-xl bg-card ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)]">
            <Empty className="py-10">
              <EmptyHeader>
                <div className="mb-1 flex justify-center">
                  <ArchivePlatformLogo platform="groq" />
                </div>
                <EmptyTitle>Belum ada koneksi Groq</EmptyTitle>
                <EmptyDescription>
                  Tambahkan satu atau lebih API key Groq agar organisasi ini dapat menjalankan
                  transkrip audio narasumber dan pembuatan SRT pertanyaan secara mandiri.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setEditingConnector(null);
                    setDialogOpen(true);
                  }}
                  className="min-h-11"
                >
                  <PlusIcon data-icon="inline-start" aria-hidden="true" />
                  Tambah Koneksi Pertama
                </Button>
              </EmptyContent>
            </Empty>
          </div>
        ) : (
          <GroupedList>
            {pagination.visibleItems.map((connector) => (
              <SttConnectorRow
                key={connector.id}
                connector={connector}
                busy={busyRowId === connector.id}
                onToggleEnabled={(enabled) => handleToggleRow(connector, enabled)}
                onTest={() => handleTestRow(connector)}
                onResetHealth={() => handleResetHealth(connector)}
                onEdit={() => {
                  setEditingConnector(connector);
                  setDialogOpen(true);
                }}
                onDelete={() => handleDeleteRow(connector)}
              />
            ))}
          </GroupedList>
        )}

        {overview.connections.length > ADMIN_TABLE_DEFAULT_PAGE_SIZE ? (
          <DataTablePagination
            variant="inline"
            page={pagination.page}
            pageSize={pagination.pageSize}
            totalCount={pagination.totalCount}
            totalPages={pagination.totalPages}
            itemLabel="koneksi Groq"
            onPageChange={pagination.setPage}
          />
        ) : null}
      </GroupedSection>

      <AddSttConnectorDialog
        open={dialogOpen}
        tenantId={scopedTenantId}
        editingConnector={editingConnector}
        onOpenChange={(nextOpen) => {
          setDialogOpen(nextOpen);
          if (!nextOpen) {
            setEditingConnector(null);
          }
        }}
        onSaved={async (message) => {
          await refreshOverview();
          toast.success(message);
        }}
      />
    </>
  );
}
