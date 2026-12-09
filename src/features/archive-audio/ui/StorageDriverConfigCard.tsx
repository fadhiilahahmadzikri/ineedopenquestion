'use client';

import { useState } from 'react';
import Image from 'next/image';
import { AlertTriangleIcon, CheckCircle2Icon, SaveIcon } from 'lucide-react';
import { toast } from 'sonner';
import { ApiHttpError, type StorageProviderId } from '@/shared/api';
import { ARCHIVE_BRAND_LOGOS } from '@/shared/config';
import { cn } from '@/shared/lib/utils';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/shared/ui/card';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
import { Spinner } from '@/shared/ui/spinner';
import { updateStorageConfigClient, type AdminStorageConfigDto } from '../api/archive.client';

interface StorageDriverConfigCardProps {
  config: AdminStorageConfigDto | null;
  loadError: string | null;
  onUpdated: (next: AdminStorageConfigDto) => void;
}

const PROVIDER_META: Record<
  StorageProviderId,
  {
    title: string;
    subtitle: string;
    logoSrc: string;
    badgeLabel: string;
  }
> = {
  r2: {
    title: 'Cloudflare R2',
    subtitle: 'Penyimpanan utama S3-kompatibel (kuota gratis 10 GB, nol biaya egress)',
    logoSrc: ARCHIVE_BRAND_LOGOS.cloudflare_r2,
    badgeLabel: 'Rekomendasi',
  },
  supabase: {
    title: 'Supabase Storage',
    subtitle: 'Penyimpanan legacy & alternatif (kuota gratis 1 GiB)',
    logoSrc: ARCHIVE_BRAND_LOGOS.supabase,
    badgeLabel: 'Legacy',
  },
};

export function StorageDriverConfigCard({
  config,
  loadError,
  onUpdated,
}: StorageDriverConfigCardProps) {
  const [draftSelection, setDraftSelection] = useState<StorageProviderId | null>(null);
  const [saving, setSaving] = useState(false);

  const selected = draftSelection ?? config?.activeProvider ?? null;
  const selectedStatus = config?.providers.find((p) => p.id === selected);
  const isDirty = Boolean(config && selected && selected !== config.activeProvider);
  const canSave = Boolean(config && isDirty && selectedStatus?.configured && !saving);

  async function handleSave() {
    if (!selected || !canSave) return;
    setSaving(true);
    try {
      const updated = await updateStorageConfigClient(selected);
      setDraftSelection(null);
      onUpdated(updated);
      toast.success(
        `Penyedia penyimpanan aktif diubah ke ${PROVIDER_META[updated.activeProvider].title}.`,
      );
    } catch (error) {
      const message =
        error instanceof ApiHttpError
          ? error.message
          : 'Gagal menyimpan konfigurasi penyimpanan.';
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <CardTitle>Driver Penyimpanan Aktif</CardTitle>
            <CardDescription>
              Pilih tujuan penyimpanan untuk unggahan rekaman suara dan foto selfie baru. File
              lama tetap dibuka melalui identitas penyedia masing-masing.
            </CardDescription>
          </div>
          {config ? (
            <Badge variant="outline" className="font-mono text-xs">
              Aktif: {PROVIDER_META[config.activeProvider].title}
            </Badge>
          ) : null}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {loadError ? (
          <Alert variant="destructive">
            <AlertTriangleIcon aria-hidden="true" />
            <AlertDescription className="text-xs">{loadError}</AlertDescription>
          </Alert>
        ) : null}

        {config?.configError ? (
          <Alert variant="destructive">
            <AlertTriangleIcon aria-hidden="true" />
            <AlertDescription className="text-xs">{config.configError}</AlertDescription>
          </Alert>
        ) : null}

        {config ? (
          <div
            role="radiogroup"
            aria-label="Pilih driver penyimpanan aktif"
            className="grid gap-3 md:grid-cols-2"
          >
            {config.providers.map((status) => {
              const meta = PROVIDER_META[status.id];
              const isSelected = selected === status.id;
              const isCurrentActive = config.activeProvider === status.id;

              return (
                <button
                  key={status.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={saving}
                  onClick={() => setDraftSelection(status.id)}
                  className={cn(
                    'flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-colors',
                    isSelected
                      ? 'border-primary bg-primary/5 ring-1 ring-primary'
                      : 'border-border/70 bg-card hover:bg-muted/30',
                    !status.configured && 'opacity-80',
                  )}
                >
                  <SkeuomorphicShelter size="md">
                    <Image
                      src={meta.logoSrc}
                      alt=""
                      width={20}
                      height={20}
                      unoptimized
                      aria-hidden="true"
                      className="size-5"
                    />
                  </SkeuomorphicShelter>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-semibold text-foreground">{meta.title}</span>
                      <Badge variant={isCurrentActive ? 'default' : 'secondary'} className="text-[11px]">
                        {isCurrentActive ? 'Aktif' : meta.badgeLabel}
                      </Badge>
                    </div>
                    <p className="text-xs leading-relaxed text-muted-foreground">{meta.subtitle}</p>
                    {status.configured ? (
                      <p className="flex items-center gap-1 text-[11px] font-medium text-emerald-500">
                        <CheckCircle2Icon className="size-3.5" aria-hidden="true" />
                        Kredensial server siap
                      </p>
                    ) : (
                      <p className="text-[11px] text-destructive">
                        Belum siap (missing: {status.missingKeys.join(', ')})
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        ) : null}
      </CardContent>

      {config ? (
        <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-4">
          <p className="text-xs text-muted-foreground">
            {config.updatedAt
              ? `Terakhir diperbarui: ${new Date(config.updatedAt).toLocaleString('id-ID')}`
              : 'Menggunakan konfigurasi default database.'}
          </p>
          <Button type="button" size="sm" disabled={!canSave} onClick={() => void handleSave()}>
            {saving ? (
              <Spinner className="size-3.5" />
            ) : (
              <SaveIcon data-icon="inline-start" aria-hidden="true" />
            )}
            Simpan Konfigurasi
          </Button>
        </CardFooter>
      ) : null}
    </Card>
  );
}
