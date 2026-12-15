'use client';

import Link from 'next/link';
import {
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  sortFns,
  tableFeatures,
} from '@tanstack/react-table';
import { CheckSquareIcon, EyeIcon, Trash2Icon } from 'lucide-react';
import { LiveSessionStatusBadge } from '@/entities/session';
import { PAGE_ROUTES, type SessionQuestionStage } from '@/shared/config';
import { formatSessionQuestionPositionLabel } from '@/shared/i18n';
import { cn } from '@/shared/lib/utils';
import { ActionIconButton, ActionIconLink } from '@/shared/ui/action-icon-button';
import { Badge } from '@/shared/ui/badge';
import { Checkbox } from '@/shared/ui/checkbox';
import { RetroGhostMiniAvatar } from '@/shared/ui/retro-ghost';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';

export interface AdminSessionRowItem {
  id: string;
  presenceKey?: string;
  tenantId?: string;
  tenantName?: string;
  interviewTitle: string;
  interviewSlug?: string;
  status: string;
  respondentName: string | null;
  respondentAge?: number | null;
  firstAnswerPreview: string | null;
  activeAnswerCount: number;
  currentQuestionStage: SessionQuestionStage;
  currentQuestionNumber: number | null;
  currentQuestionPrompt: string | null;
  startedAt: Date | string;
}

export const sessionTableFeatures = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns,
});

const columnHelper = createColumnHelper<typeof sessionTableFeatures, AdminSessionRowItem>();

function formatSessionDate(startedAt: Date | string): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(startedAt));
}

function formatSessionTime(startedAt: Date | string): string {
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(startedAt));
}

interface BuildSessionColumnsOptions {
  selectionMode: boolean;
  selectedIds?: ReadonlySet<string>;
  allVisibleSelected: boolean;
  showTenantColumn: boolean;
  showInterviewColumn: boolean;
  onToggleSelect?: (sessionId: string) => void;
  onToggleSelectAllVisible?: () => void;
  onSelectAllActionHeader?: () => void;
  onRequestDeleteSession?: (session: AdminSessionRowItem) => void;
}

export function buildSessionTableColumns({
  selectionMode,
  selectedIds,
  allVisibleSelected,
  showTenantColumn,
  showInterviewColumn,
  onToggleSelect,
  onToggleSelectAllVisible,
  onSelectAllActionHeader,
  onRequestDeleteSession,
}: BuildSessionColumnsOptions) {
  return columnHelper.columns([
    ...(selectionMode
      ? [
          columnHelper.display({
            id: 'select',
            header: () => (
              <Checkbox
                checked={allVisibleSelected}
                onCheckedChange={() => onToggleSelectAllVisible?.()}
                aria-label="Pilih semua sesi di halaman ini"
              />
            ),
            cell: (info) => {
              const s = info.row.original;
              const label = s.respondentName ?? s.firstAnswerPreview ?? s.interviewTitle;
              return (
                <div onClick={(e) => e.stopPropagation()}>
                  <Checkbox
                    checked={selectedIds?.has(s.id) ?? false}
                    onCheckedChange={() => onToggleSelect?.(s.id)}
                    aria-label={`Pilih sesi ${label}`}
                  />
                </div>
              );
            },
          }),
        ]
      : []),
    columnHelper.accessor(
      (row) => row.respondentName ?? row.firstAnswerPreview ?? 'Sesi belum berjawab',
      {
        id: 'respondent',
        header: 'Narasumber',
        cell: (info) => {
          const s = info.row.original;
          const primaryLabel = s.respondentName
            ? s.respondentName
            : s.firstAnswerPreview
              ? `“${s.firstAnswerPreview}”`
              : 'Sesi belum berjawab';
          const secondarySnippet =
            s.respondentName && s.firstAnswerPreview ? `“${s.firstAnswerPreview}”` : null;
          const dateLabel = formatSessionDate(s.startedAt);
          const timeLabel = formatSessionTime(s.startedAt);
          const positionLabel = formatSessionQuestionPositionLabel({
            stage: s.currentQuestionStage,
            questionNumber: s.currentQuestionNumber,
          });

          return (
            <div className="flex w-full min-w-0 max-w-[min(17rem,62vw)] items-center gap-3.5 sm:max-w-72 md:max-w-80 lg:max-w-96">
              <SkeuomorphicShelter size="lg">
                <RetroGhostMiniAvatar className="size-8" />
              </SkeuomorphicShelter>
              <div data-hold-impact="content" className="min-w-0 flex-1 space-y-0.5">
                <div className="flex min-w-0 items-center gap-1.5">
                  {selectionMode ? (
                    <span
                      title={primaryLabel}
                      className="block truncate text-sm font-medium text-foreground"
                    >
                      {primaryLabel}
                    </span>
                  ) : (
                    <Link
                      href={PAGE_ROUTES.ADMIN_SESSION(s.id)}
                      title={primaryLabel}
                      className="block truncate text-sm font-medium text-foreground hover:underline"
                    >
                      {primaryLabel}
                    </Link>
                  )}
                  {typeof s.respondentAge === 'number' ? (
                    <Badge
                      variant="secondary"
                      className="h-5 shrink-0 px-1.5 text-[11px] font-medium tabular-nums"
                    >
                      {s.respondentAge} thn
                    </Badge>
                  ) : null}
                </div>
                {secondarySnippet ? (
                  <p title={secondarySnippet} className="truncate text-xs text-muted-foreground">
                    {secondarySnippet}
                  </p>
                ) : null}
                <p className="truncate text-[11px] text-muted-foreground sm:hidden">
                  {positionLabel !== '-'
                    ? `${s.activeAnswerCount} jawaban · ${positionLabel} · ${dateLabel} ${timeLabel}`
                    : `${s.activeAnswerCount} jawaban · ${dateLabel} ${timeLabel}`}
                </p>
              </div>
            </div>
          );
        },
      },
    ),
    ...(showTenantColumn
      ? [
          columnHelper.accessor((row) => row.tenantName ?? '-', {
            id: 'tenant',
            header: 'Tenant',
            cell: (info) => (
              <div data-hold-impact="badge" className="inline-flex max-w-36">
                <Badge
                  variant="outline"
                  title={info.getValue()}
                  className="max-w-36 truncate font-normal"
                >
                  {info.getValue()}
                </Badge>
              </div>
            ),
          }),
        ]
      : []),
    ...(showInterviewColumn
      ? [
          columnHelper.accessor('interviewTitle', {
            id: 'interview',
            header: 'Wawancara',
            cell: (info) => (
              <span
                data-hold-impact="content"
                title={info.getValue()}
                className="block max-w-44 truncate text-xs text-muted-foreground sm:max-w-52"
              >
                {info.getValue()}
              </span>
            ),
          }),
        ]
      : []),
    columnHelper.accessor('status', {
      id: 'status',
      header: 'Status',
      cell: (info) => (
        <div data-hold-impact="badge" className="inline-flex">
          <LiveSessionStatusBadge
            status={info.row.original.status}
            presenceKey={info.row.original.presenceKey}
          />
        </div>
      ),
    }),
    columnHelper.accessor(
      (row) =>
        row.currentQuestionStage === 'completed'
          ? -1
          : row.currentQuestionStage === 'review'
            ? Number.MAX_SAFE_INTEGER
            : (row.currentQuestionNumber ?? 0),
      {
        id: 'position',
        header: 'Posisi',
        cell: (info) => {
          const row = info.row.original;
          const label = formatSessionQuestionPositionLabel({
            stage: row.currentQuestionStage,
            questionNumber: row.currentQuestionNumber,
          });

          if (row.currentQuestionStage === 'completed' || label === '-') {
            return <span className="text-xs text-muted-foreground tabular-nums">-</span>;
          }

          const tooltipText =
            row.currentQuestionStage === 'review'
              ? 'Semua pertanyaan pada alur telah dijawab, berhenti sebelum kirim akhir'
              : row.currentQuestionPrompt
                ? `#${row.currentQuestionNumber}: ${row.currentQuestionPrompt}`
                : label;

          return (
            <Tooltip>
              <TooltipTrigger
                render={
                  <span
                    tabIndex={0}
                    className="inline-flex cursor-help items-center rounded-md border border-border/70 bg-muted/40 px-2 py-0.5 text-xs font-medium text-foreground tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                }
              >
                {label}
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-xs leading-snug">
                {tooltipText}
              </TooltipContent>
            </Tooltip>
          );
        },
      },
    ),
    columnHelper.accessor('activeAnswerCount', {
      id: 'answers',
      header: 'Jawaban',
      cell: (info) => (
        <span
          data-hold-impact="content"
          className="whitespace-nowrap text-xs tabular-nums text-muted-foreground"
        >
          {info.getValue()} pertanyaan
        </span>
      ),
    }),
    columnHelper.accessor((row) => new Date(row.startedAt).getTime(), {
      id: 'startedDate',
      header: 'Tanggal',
      cell: (info) => (
        <span
          data-hold-impact="content"
          className="whitespace-nowrap text-xs text-muted-foreground"
        >
          {formatSessionDate(info.row.original.startedAt)}
        </span>
      ),
    }),
    columnHelper.accessor((row) => new Date(row.startedAt).getTime(), {
      id: 'startedTime',
      header: 'Jam',
      cell: (info) => (
        <span
          data-hold-impact="content"
          className="whitespace-nowrap text-xs tabular-nums text-muted-foreground"
        >
          {formatSessionTime(info.row.original.startedAt)}
        </span>
      ),
    }),
    columnHelper.display({
      id: 'actions',
      header: () =>
        onSelectAllActionHeader ? (
          <button
            type="button"
            onClick={onSelectAllActionHeader}
            aria-pressed={selectionMode ? allVisibleSelected : undefined}
            className={cn(
              'inline-flex h-9 cursor-pointer items-center justify-end gap-1.5 bg-transparent px-0 text-xs font-medium tracking-tight whitespace-nowrap transition-colors outline-none select-none',
              'text-foreground/75 hover:text-foreground dark:text-muted-foreground dark:hover:text-foreground',
              'focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring',
              selectionMode && allVisibleSelected && 'text-foreground dark:text-foreground',
            )}
          >
            <CheckSquareIcon className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Pilih Semua</span>
          </button>
        ) : (
          <span className="sr-only">Aksi</span>
        ),
      cell: (info) => {
        const s = info.row.original;
        const targetLabel = s.respondentName ?? s.interviewTitle;
        return (
          <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
            <ActionIconLink
              href={PAGE_ROUTES.ADMIN_SESSION(s.id)}
              label="Lihat detail jawaban"
              icon={<EyeIcon className="size-4" aria-hidden="true" />}
            />
            {onRequestDeleteSession ? (
              <ActionIconButton
                label={`Hapus sesi ${targetLabel}`}
                className="text-muted-foreground hover:text-destructive"
                onClick={() => onRequestDeleteSession(s)}
                icon={<Trash2Icon className="size-4" aria-hidden="true" />}
              />
            ) : null}
          </div>
        );
      },
    }),
  ]);
}
