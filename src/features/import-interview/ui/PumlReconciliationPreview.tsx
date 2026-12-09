'use client';

import {
  AlertCircleIcon,
  ArrowLeftRightIcon,
  CheckCircle2Icon,
  MinusIcon,
  PencilIcon,
  PlusIcon,
} from 'lucide-react';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import type { PumlDiffChangeKind } from '../model/puml-contract';
import type { PumlReconciliationPlan } from '../model/reconcile-puml.use-case';

function renderDiffBadge(kind: PumlDiffChangeKind) {
  switch (kind) {
    case 'added':
      return (
        <Badge variant="squircleEmerald" className="gap-1">
          <PlusIcon className="size-3" aria-hidden="true" />
          Baru
        </Badge>
      );
    case 'modified':
      return (
        <Badge variant="squircleAmber" className="gap-1">
          <PencilIcon className="size-3" aria-hidden="true" />
          Ubah
        </Badge>
      );
    case 'reordered':
      return (
        <Badge variant="squircleNeutral" className="gap-1">
          <ArrowLeftRightIcon className="size-3" aria-hidden="true" />
          Urutan
        </Badge>
      );
    case 'removed':
      return (
        <Badge variant="destructive" className="gap-1">
          <MinusIcon className="size-3" aria-hidden="true" />
          Hapus
        </Badge>
      );
  }
}

interface PumlReconciliationPreviewProps {
  plan: PumlReconciliationPlan;
}

/**
 * Displays the 4-milestone PUML verification checklist, constraint rejection diagnostics,
 * and granular diff items before bulk reconciliation is committed.
 */
export function PumlReconciliationPreview({ plan }: PumlReconciliationPreviewProps) {
  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-border/70 bg-muted/20 p-3">
        <p className="mb-2 text-xs font-semibold text-foreground">
          Verifikasi Format &amp; Aturan Graf
        </p>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {plan.milestones.map((m) => (
            <div
              key={m.key}
              className="flex items-start gap-2 rounded-lg bg-card/80 px-2.5 py-2 ring-1 ring-border/60"
            >
              {m.status === 'passed' ? (
                <CheckCircle2Icon className="mt-0.5 size-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
              ) : m.status === 'failed' ? (
                <AlertCircleIcon className="mt-0.5 size-3.5 shrink-0 text-destructive" aria-hidden="true" />
              ) : (
                <span
                  aria-hidden="true"
                  className="mt-1 size-2.5 shrink-0 rounded-full border border-muted-foreground/50"
                />
              )}
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-foreground">{m.label}</p>
                <p className="text-[11px] leading-snug text-muted-foreground">{m.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {plan.errors.length > 0 ? (
        <Alert variant="destructive">
          <AlertDescription className="space-y-1 text-xs">
            <p className="font-medium">Kode PUML ditolak karena melanggar kendala sistem:</p>
            {plan.errors.slice(0, 6).map((errMsg) => (
              <p key={errMsg}>{errMsg}</p>
            ))}
          </AlertDescription>
        </Alert>
      ) : null}

      {plan.warnings.length > 0 ? (
        <Alert>
          <AlertDescription className="space-y-1 text-xs">
            {plan.warnings.slice(0, 3).map((warnMsg) => (
              <p key={warnMsg}>{warnMsg}</p>
            ))}
          </AlertDescription>
        </Alert>
      ) : null}

      {plan.isReady && plan.diff ? (
        <div className="space-y-2 rounded-xl border border-border/70 bg-muted/15 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-foreground">Ringkasan Rekonsiliasi</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {plan.diff.addedCount > 0 ? (
                <Badge variant="squircleEmerald">+{plan.diff.addedCount} baru</Badge>
              ) : null}
              {plan.diff.modifiedCount > 0 ? (
                <Badge variant="squircleAmber">~{plan.diff.modifiedCount} diubah</Badge>
              ) : null}
              {plan.diff.reorderedCount > 0 ? (
                <Badge variant="squircleNeutral">{plan.diff.reorderedCount} bergeser</Badge>
              ) : null}
              {plan.diff.removedCount > 0 ? (
                <Badge variant="destructive">-{plan.diff.removedCount} dihapus</Badge>
              ) : null}
            </div>
          </div>

          {plan.diff.preservedAudioCount > 0 ? (
            <p className="text-[11px] text-muted-foreground">
              Audio dan teks SRT pada {plan.diff.preservedAudioCount} pertanyaan dengan ID tetap
              otomatis dipertahankan.
            </p>
          ) : null}

          {plan.diff.removedAudioIds.length > 0 ? (
            <p className="text-[11px] font-medium text-amber-400">
              Perhatian: ID berikut memiliki audio/SRT dan akan ikut terhapus:{' '}
              {plan.diff.removedAudioIds.join(', ')}.
            </p>
          ) : null}

          {plan.diff.items.length > 0 ? (
            <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
              {plan.diff.items.map((item) => (
                <div
                  key={`${item.kind}-${item.id}`}
                  className="flex items-start justify-between gap-2 rounded-lg bg-card px-2.5 py-1.5 text-xs ring-1 ring-border/60"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">
                      #{item.orderNumber} · {item.id}: {item.promptPreview}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {item.changedFields.join(', ')}
                    </p>
                  </div>
                  <div className="shrink-0">{renderDiffBadge(item.kind)}</div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              {plan.diff.hasAnyChange
                ? 'Judul atau pertanyaan awal berubah.'
                : 'Tidak ada perubahan terhadap draf aktif saat ini.'}
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
