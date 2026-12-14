'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import {
  BanIcon,
  CheckSquareIcon,
  ExternalLinkIcon,
  MoreHorizontalIcon,
  RefreshCwIcon,
} from 'lucide-react';
import {
  getSentInvitationResendState,
  resolveShareDisplayStatus,
  type SentInvitationListItem,
  type SentInvitationsOverview,
} from '@/features/share-interview';
import { PAGE_ROUTES } from '@/shared/config';
import { formatInterviewVisibilityLabel } from '@/shared/i18n';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { HoldDistortionTableRow, HoldDistortionTableStage } from '@/shared/ui/hold-distortion';
import { DataTablePagination } from '@/shared/ui/pagination';
import {
  Table,
  TableActionsCell,
  TableActionsHead,
  TableBody,
  TableCard,
  TableCell,
  TableHead,
  TableHeader,
} from '@/shared/ui/table';

interface AdminSentInvitationsTableProps {
  overview: SentInvitationsOverview;
  pathname: string;
  currentSearchParams: URLSearchParams;
  showTenantColumn: boolean;
  resendingShareId: string | null;
  selectionMode?: boolean;
  selectedIds?: ReadonlySet<string>;
  onEnterSelectionMode?: (shareId: string) => void;
  onToggleSelect?: (shareId: string) => void;
  onToggleSelectGroup?: (shareIds: readonly string[]) => void;
  onResend: (item: SentInvitationListItem) => Promise<void> | void;
  onRequestRevoke: (item: SentInvitationListItem) => void;
}

interface InvitationInterviewGroup {
  interviewId: string;
  interviewTitle: string;
  items: SentInvitationListItem[];
}

function groupSentInvitationsByInterview(
  items: readonly SentInvitationListItem[],
): InvitationInterviewGroup[] {
  const byInterview = new Map<string, InvitationInterviewGroup>();
  for (const item of items) {
    let group = byInterview.get(item.interviewId);
    if (!group) {
      group = {
        interviewId: item.interviewId,
        interviewTitle: item.interviewTitle,
        items: [],
      };
      byInterview.set(item.interviewId, group);
    }
    group.items.push(item);
  }
  return Array.from(byInterview.values());
}

function formatShortDateId(iso: string | null): string {
  if (!iso) return '-';
  return new Date(iso).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function buildPageHref(
  pathname: string,
  currentParams: URLSearchParams,
  nextPage: number,
): string {
  const params = new URLSearchParams(currentParams.toString());
  if (nextPage <= 1) {
    params.delete('page');
  } else {
    params.set('page', String(nextPage));
  }
  const qs = params.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}

export function AdminSentInvitationsTable({
  overview,
  pathname,
  currentSearchParams,
  showTenantColumn,
  resendingShareId,
  selectionMode = false,
  selectedIds,
  onEnterSelectionMode,
  onToggleSelect,
  onToggleSelectGroup,
  onResend,
  onRequestRevoke,
}: AdminSentInvitationsTableProps) {
  const groups = useMemo(
    () => groupSentInvitationsByInterview(overview.items),
    [overview.items],
  );

  return (
    <div className="flex flex-col gap-5">
      {groups.map((group) => {
        const groupMutableIds = group.items
          .filter((item) => item.status !== 'revoked')
          .map((item) => item.shareId);
        const allGroupSelected =
          groupMutableIds.length > 0 &&
          groupMutableIds.every((id) => selectedIds?.has(id) ?? false);

        return (
          <TableCard key={group.interviewId} data-interview-group={group.interviewId}>
            <HoldDistortionTableStage>
              <Table className="text-left">
                <TableHeader>
                  <tr className="border-b transition-colors">
                    {selectionMode ? (
                      <TableHead scope="col" className="w-10 pr-0 pl-4 sm:pl-5">
                        {groupMutableIds.length > 0 ? (
                          <Checkbox
                            checked={allGroupSelected}
                            onCheckedChange={() => onToggleSelectGroup?.(groupMutableIds)}
                            aria-label={`Pilih semua undangan ${group.interviewTitle}`}
                          />
                        ) : null}
                      </TableHead>
                    ) : null}
                    <TableHead scope="col" className="px-4 sm:px-5">
                      Penerima
                    </TableHead>
                    <TableHead scope="col" className="hidden px-4 sm:table-cell sm:px-5">
                      Wawancara
                    </TableHead>
                    <TableHead scope="col" className="hidden px-4 sm:table-cell sm:px-5">
                      Status
                    </TableHead>
                    <TableHead scope="col" className="hidden px-4 md:table-cell md:px-5">
                      Tanggal
                    </TableHead>
                    <TableActionsHead forceVisible={selectionMode}>
                      {groupMutableIds.length > 0 && onToggleSelectGroup ? (
                        <button
                          type="button"
                          onClick={() => onToggleSelectGroup(groupMutableIds)}
                          aria-pressed={selectionMode ? allGroupSelected : undefined}
                          className={cn(
                            'inline-flex h-9 cursor-pointer items-center justify-end gap-1.5 bg-transparent px-0 text-xs font-medium tracking-tight whitespace-nowrap transition-colors outline-none select-none',
                            'text-foreground/75 hover:text-foreground dark:text-muted-foreground dark:hover:text-foreground',
                            'focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring',
                            selectionMode && allGroupSelected && 'text-foreground dark:text-foreground',
                          )}
                        >
                          <CheckSquareIcon className="size-3.5 shrink-0" aria-hidden="true" />
                          <span>Pilih Semua</span>
                        </button>
                      ) : (
                        <span className="sr-only">Aksi</span>
                      )}
                    </TableActionsHead>
                  </tr>
                </TableHeader>

                <TableBody>
                  {group.items.map((item) => {
                    const statusBadge = resolveShareDisplayStatus(item);
                    const canMutate = item.status !== 'revoked';
                    const isRowSelected = canMutate && (selectedIds?.has(item.shareId) ?? false);
                    const resendState = getSentInvitationResendState({
                      status: item.status,
                      interviewStatus: item.interviewStatus,
                      interviewVisibility: item.interviewVisibility,
                      resendAvailableAt: item.resendAvailableAt,
                      dailyResendRemaining: overview.dailyResendRemaining,
                      isResending: resendingShareId === item.shareId,
                    });

                    return (
                      <HoldDistortionTableRow
                        key={item.shareId}
                        rowId={item.shareId}
                        selectionMode={selectionMode}
                        selectable={canMutate}
                        isSelected={isRowSelected}
                        longPressEnabled={Boolean(onEnterSelectionMode)}
                        onEnterSelectionMode={onEnterSelectionMode}
                        onToggleSelect={onToggleSelect}
                      >
                        {selectionMode ? (
                          <TableCell className="w-10 py-3 pr-0 pl-4 sm:pl-5">
                            {canMutate ? (
                              <div onClick={(e) => e.stopPropagation()}>
                                <Checkbox
                                  checked={isRowSelected}
                                  onCheckedChange={() => onToggleSelect?.(item.shareId)}
                                  aria-label={`Pilih undangan ${item.email}`}
                                />
                              </div>
                            ) : null}
                          </TableCell>
                        ) : null}

                        <TableCell className="max-w-[min(15rem,58vw)] overflow-hidden px-4 align-top whitespace-normal sm:max-w-64 sm:px-5 sm:align-middle md:max-w-72">
                          <div data-hold-impact="content" className="flex min-w-0 flex-col gap-1">
                            <span
                              title={item.email}
                              className="block truncate text-sm font-medium text-foreground"
                            >
                              {item.email}
                            </span>
                            <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:hidden">
                              <Link
                                href={PAGE_ROUTES.ADMIN_INTERVIEW(item.interviewId)}
                                prefetch={false}
                                title={item.interviewTitle}
                                className="block max-w-full truncate text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                              >
                                {item.interviewTitle}
                              </Link>
                              <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
                              {showTenantColumn ? (
                                <Badge variant="squircleNeutral" className="max-w-36 truncate">
                                  {item.tenantName}
                                </Badge>
                              ) : null}
                            </div>
                          </div>
                        </TableCell>

                        <TableCell className="hidden max-w-60 overflow-hidden px-4 whitespace-normal sm:table-cell sm:px-5 md:max-w-72">
                          <div data-hold-impact="content" className="flex min-w-0 flex-col gap-1">
                            <Link
                              href={PAGE_ROUTES.ADMIN_INTERVIEW(item.interviewId)}
                              prefetch={false}
                              title={item.interviewTitle}
                              className="block truncate text-sm font-medium text-foreground hover:underline"
                            >
                              {item.interviewTitle}
                            </Link>
                            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                              <Badge
                                variant={
                                  item.interviewVisibility === 'private'
                                    ? 'squircleAmber'
                                    : 'squircleNeutral'
                                }
                              >
                                {formatInterviewVisibilityLabel(item.interviewVisibility)}
                              </Badge>
                              {showTenantColumn ? (
                                <span
                                  title={item.tenantName}
                                  className="max-w-36 truncate text-xs text-muted-foreground"
                                >
                                  {item.tenantName}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </TableCell>

                        <TableCell className="hidden px-4 sm:table-cell sm:px-5">
                          <div data-hold-impact="badge" className="inline-flex">
                            <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
                          </div>
                        </TableCell>

                        <TableCell className="hidden px-4 text-xs text-muted-foreground md:table-cell md:px-5">
                          <div data-hold-impact="content" className="flex flex-col gap-0.5 tabular-nums">
                            <span>Diundang {formatShortDateId(item.invitedAt)}</span>
                            {item.expiresAt ? (
                              <span>Berlaku s.d. {formatShortDateId(item.expiresAt)}</span>
                            ) : null}
                          </div>
                        </TableCell>

                        <TableActionsCell>
                          <div onClick={(e) => e.stopPropagation()}>
                            <DropdownMenu>
                              <DropdownMenuTrigger
                                render={
                                  <Button
                                    type="button"
                                    size="icon"
                                    variant="ghost"
                                    aria-label={`Aksi untuk ${item.email}`}
                                  />
                                }
                              >
                                <MoreHorizontalIcon className="size-4" aria-hidden="true" />
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-56">
                                <DropdownMenuItem
                                  render={<Link href={PAGE_ROUTES.ADMIN_INTERVIEW(item.interviewId)} />}
                                >
                                  <ExternalLinkIcon aria-hidden="true" />
                                  <span>Buka Wawancara</span>
                                </DropdownMenuItem>
                                {canMutate ? (
                                  <>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      disabled={!resendState.canResend}
                                      icon={<RefreshCwIcon aria-hidden="true" />}
                                      onAsyncClick={() => onResend(item)}
                                    >
                                      {resendState.label}
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      variant="destructive"
                                      onClick={() => onRequestRevoke(item)}
                                    >
                                      <BanIcon aria-hidden="true" />
                                      <span>Cabut Akses</span>
                                    </DropdownMenuItem>
                                  </>
                                ) : null}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </TableActionsCell>
                      </HoldDistortionTableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </HoldDistortionTableStage>
          </TableCard>
        );
      })}

      <DataTablePagination
        variant="inline"
        page={overview.page}
        pageSize={overview.pageSize}
        totalCount={overview.totalCount}
        totalPages={overview.totalPages}
        itemLabel="undangan"
        getPageHref={(targetPage) => buildPageHref(pathname, currentSearchParams, targetPage)}
      />
    </div>
  );
}
