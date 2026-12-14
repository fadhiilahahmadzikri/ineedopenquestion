'use client';

import { useState, type ReactNode } from 'react';
import { AlertCircleIcon, ClockIcon } from 'lucide-react';
import { ADMIN_TABLE_DEFAULT_PAGE_SIZE, type ArchiveBatchMilestone } from '@/shared/config';
import { formatArchiveStageLabel, formatArchiveStatusLabel } from '@/shared/i18n';
import { useClientPagination } from '@/shared/lib/hooks';
import { cn, formatBytes } from '@/shared/lib/utils';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/shared/ui/accordion';
import { AnimatedSuccessCheck } from '@/shared/ui/animated-success-check';
import { Badge } from '@/shared/ui/badge';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/shared/ui/empty';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { MilestoneTreeItem } from '@/shared/ui/milestone-tree';
import { DataTablePagination } from '@/shared/ui/pagination';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
import { Spinner } from '@/shared/ui/spinner';
import type { ArchiveBatchSummary } from '../model/types';

function batchDotClass(status: ArchiveBatchSummary['status']): string {
  if (status === 'completed' || status === 'sent') return 'size-1.5 rounded-full bg-emerald-500';
  if (status === 'failed') return 'size-1.5 rounded-full bg-destructive';
  return 'size-1.5 animate-pulse rounded-full bg-amber-400';
}

function milestoneTone(
  status: ArchiveBatchMilestone['status'],
): 'success' | 'danger' | 'warning' | 'neutral' {
  if (status === 'done') return 'success';
  if (status === 'failed') return 'danger';
  if (status === 'in_progress') return 'warning';
  return 'neutral';
}

function milestoneStatusLabel(status: ArchiveBatchMilestone['status']): string {
  if (status === 'done') return 'Selesai';
  if (status === 'failed') return 'Gagal';
  if (status === 'in_progress') return 'Berjalan';
  return 'Menunggu';
}

function MilestoneIcon({ status }: { status: ArchiveBatchMilestone['status'] }) {
  if (status === 'done') {
    return <AnimatedSuccessCheck size="sm" className="relative z-[1]" />;
  }
  if (status === 'failed') {
    return <AlertCircleIcon className="relative z-[1] size-3.5" aria-hidden="true" />;
  }
  if (status === 'in_progress') {
    return <Spinner className="relative z-[1] size-3.5" />;
  }
  return <ClockIcon className="relative z-[1] size-3.5" aria-hidden="true" />;
}

function formatTimeRange(startedAt: string, finishedAt?: string | null): string {
  const start = new Date(startedAt).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  if (!finishedAt) return `Mulai ${start}`;
  const finish = new Date(finishedAt).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  return `${start} -> ${finish}`;
}

export function ArchiveBatchHistory({
  batches,
  emptyAction,
}: {
  batches: ArchiveBatchSummary[];
  emptyAction?: ReactNode;
}) {
  const pagination = useClientPagination(batches, {
    pageSize: ADMIN_TABLE_DEFAULT_PAGE_SIZE,
  });

  const sendingIds = batches.filter((b) => b.status === 'sending').map((b) => b.id);
  const [seenSendingIds, setSeenSendingIds] = useState<string[]>(sendingIds);
  const [openIds, setOpenIds] = useState<string[]>(sendingIds);

  const unseenSendingIds = sendingIds.filter((id) => !seenSendingIds.includes(id));
  if (unseenSendingIds.length > 0) {
    setSeenSendingIds((prev) => [...prev, ...unseenSendingIds]);
    setOpenIds((prev) => [...new Set([...prev, ...unseenSendingIds])]);
  }

  if (batches.length === 0) {
    return (
      <GroupedSection title="Riwayat Pengiriman Arsip">
        <GroupedList>
          <GroupedListItem className="px-0 py-0 sm:py-0">
            <Empty className="py-10">
              <EmptyHeader>
                <EmptyMedia variant="emblem" emblemSize="md" />
                <EmptyTitle>Belum ada riwayat pengiriman arsip</EmptyTitle>
                <EmptyDescription>
                  Paket ZIP audio yang pernah dikirim ke Discord, Telegram, Google Drive, atau
                  Webhook akan tercatat di sini.
                </EmptyDescription>
              </EmptyHeader>
              {emptyAction ? <EmptyContent>{emptyAction}</EmptyContent> : null}
            </Empty>
          </GroupedListItem>
        </GroupedList>
      </GroupedSection>
    );
  }

  return (
    <GroupedSection title={`Riwayat Pengiriman Arsip (${batches.length})`}>
      <GroupedList>
        <Accordion
          multiple
          value={openIds}
          onValueChange={(nextValue) => setOpenIds(nextValue.map(String))}
          className="w-full"
        >
          {pagination.visibleItems.map((b) => {
            const milestones = b.milestones ?? [];
            const currentStageText = b.currentStage ? formatArchiveStageLabel(b.currentStage) : null;
            const isSending = b.status === 'sending';

            return (
              <AccordionItem key={b.id} value={b.id} className="border-b-0">
                <GroupedListItem
                  className={cn(
                    'px-4 py-0 sm:px-5 sm:py-0',
                    isSending && 'complete-morph-enter bg-amber-500/[0.04]',
                  )}
                >
                  <AccordionTrigger className="min-h-11 w-full cursor-pointer items-center gap-3 py-3 text-left hover:no-underline">
                    <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
                            <span className={batchDotClass(b.status)} aria-hidden="true" />
                            {formatArchiveStatusLabel(b.status)}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {new Date(b.createdAt).toLocaleString('id-ID')}
                          </span>
                          {currentStageText ? (
                            <Badge
                              variant={isSending ? 'secondary' : 'outline'}
                              className={cn('text-[11px]', isSending && 'animate-pulse')}
                            >
                              {currentStageText}
                            </Badge>
                          ) : null}
                        </div>
                        {b.errorMessage ? (
                          <p className="truncate text-xs text-destructive dark:text-red-300">
                            {b.errorMessage}
                          </p>
                        ) : null}
                      </div>

                      <p className="shrink-0 text-xs text-muted-foreground">
                        {b.fileCount} file · {formatBytes(b.totalAudioBytes)} · {b.zipPartCount} ZIP ·{' '}
                        {b.deletedFromStorage ? 'Storage dibersihkan' : 'Masih di storage'}
                      </p>
                    </div>
                  </AccordionTrigger>

                  <AccordionContent className="pb-4 pt-1">
                    <div className="space-y-3 border-t border-border/60 pt-3">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span>ID Batch: {b.id.slice(0, 8)}</span>
                        <span>Tujuan: {b.destinationIds.length} saluran</span>
                        <span>
                          Selesai:{' '}
                          {b.completedAt
                            ? new Date(b.completedAt).toLocaleString('id-ID')
                            : 'Belum selesai'}
                        </span>
                      </div>

                      {b.errorMessage ? (
                        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive dark:text-red-200">
                          {b.errorMessage}
                        </div>
                      ) : null}

                      {milestones.length > 0 ? (
                        <div className="space-y-1.5">
                          {milestones.map((m, idx) => (
                            <MilestoneTreeItem
                              key={`${b.id}-${m.stage}-${idx}`}
                              isFirst={idx === 0}
                              isLast={idx === milestones.length - 1}
                              hasError={m.status === 'failed'}
                              className="complete-morph-enter"
                              style={{ animationDelay: `${idx * 65}ms` }}
                              shelter={
                                <SkeuomorphicShelter size="sm" tone={milestoneTone(m.status)}>
                                  <MilestoneIcon status={m.status} />
                                </SkeuomorphicShelter>
                              }
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                <span className="text-xs font-medium text-foreground">
                                  {formatArchiveStageLabel(m.stage)}
                                </span>
                                <span className="text-[11px] text-muted-foreground">
                                  {milestoneStatusLabel(m.status)} ·{' '}
                                  {formatTimeRange(m.startedAt, m.finishedAt)}
                                </span>
                              </div>
                              {m.detail ? (
                                <p className="mt-0.5 text-xs text-muted-foreground">{m.detail}</p>
                              ) : null}
                            </MilestoneTreeItem>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          Riwayat tahap detail belum tercatat untuk pengiriman ini.
                          {currentStageText ? ` Tahap terakhir: ${currentStageText}.` : ''}
                        </p>
                      )}
                    </div>
                  </AccordionContent>
                </GroupedListItem>
              </AccordionItem>
            );
          })}
        </Accordion>
      </GroupedList>

      <DataTablePagination
        variant="inline"
        page={pagination.page}
        pageSize={pagination.pageSize}
        totalCount={pagination.totalCount}
        totalPages={pagination.totalPages}
        itemLabel="riwayat"
        onPageChange={pagination.setPage}
      />
    </GroupedSection>
  );
}
