'use client';

import {
  ArrowLeftRightIcon,
  ListChecksIcon,
  MinusIcon,
  PencilIcon,
  PlusIcon,
} from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/shared/ui/accordion';
import { Badge } from '@/shared/ui/badge';
import type { PumlDiffChangeKind } from '../model/puml-contract';
import type { PumlReconciliationPlan } from '../model/reconcile-puml.use-case';
import { ImportLogsAccordion } from './ImportLogsAccordion';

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
 * Displays copyable diagnostic Logs on error/warning and a collapsed-by-default
 * Accordion summary of granular PUML changes to preserve modal focus and retention.
 */
export function PumlReconciliationPreview({ plan }: PumlReconciliationPreviewProps) {
  const hasLogs = plan.errors.length > 0 || plan.warnings.length > 0;
  const showSummary = Boolean(plan.isReady && plan.diff);

  if (!hasLogs && !showSummary) {
    return null;
  }

  return (
    <div className="space-y-2.5">
      {hasLogs ? (
        <ImportLogsAccordion
          errors={plan.errors}
          warnings={plan.warnings}
          defaultOpen={plan.errors.length > 0}
        />
      ) : null}

      {showSummary && plan.diff ? (
        <Accordion defaultValue={[]}>
          <AccordionItem
            value="summary"
            className="rounded-xl border border-border/75 bg-muted/15 px-3"
          >
            <AccordionTrigger className="py-2.5 text-xs hover:no-underline">
              <span className="flex min-w-0 flex-wrap items-center gap-2">
                <ListChecksIcon
                  className="size-3.5 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                <span className="font-semibold text-foreground">Ringkasan Perubahan</span>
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
              </span>
            </AccordionTrigger>

            <AccordionContent className="space-y-2 pb-3">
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
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      ) : null}
    </div>
  );
}
