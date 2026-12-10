'use client';

import Link from 'next/link';
import {
  BanIcon,
  ExternalLinkIcon,
  MoreHorizontalIcon,
  RefreshCwIcon,
} from 'lucide-react';
import {
  getResendCooldownLabel,
  resolveShareDisplayStatus,
  type SentInvitationListItem,
  type SentInvitationsOverview,
} from '@/features/share-interview';
import { PAGE_ROUTES } from '@/shared/config';
import { formatInterviewVisibilityLabel } from '@/shared/i18n';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
  buildPaginationPages,
} from '@/shared/ui/pagination';
import {
  Table,
  TableBody,
  TableCard,
  TableCardFooter,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';

interface AdminSentInvitationsTableProps {
  overview: SentInvitationsOverview;
  pathname: string;
  currentSearchParams: URLSearchParams;
  showTenantColumn: boolean;
  resendingShareId: string | null;
  onResend: (item: SentInvitationListItem) => void;
  onRequestRevoke: (item: SentInvitationListItem) => void;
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
  onResend,
  onRequestRevoke,
}: AdminSentInvitationsTableProps) {
  const rangeStart = (overview.page - 1) * overview.pageSize + 1;
  const rangeEnd = Math.min(overview.totalCount, overview.page * overview.pageSize);
  const pageItems = buildPaginationPages(overview.page, overview.totalPages);

  return (
    <TableCard>
      <Table className="text-left">
        <TableHeader>
          <tr className="border-b transition-colors">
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
            <TableHead
              scope="col"
              className="sticky right-0 z-10 bg-surface-tray px-4 text-right sm:px-5"
            >
              Aksi
            </TableHead>
          </tr>
        </TableHeader>

        <TableBody>
          {overview.items.map((item) => {
            const statusBadge = resolveShareDisplayStatus(item);
            const cooldown = getResendCooldownLabel(item.resendAvailableAt);
            const canMutate = item.status !== 'revoked';
            const canResend =
              canMutate &&
              overview.dailyResendRemaining > 0 &&
              !cooldown.onCooldown &&
              resendingShareId !== item.shareId;

            return (
              <TableRow key={item.shareId} className="group/table-row">
                <TableCell className="px-4 align-top whitespace-normal sm:px-5 sm:align-middle">
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="text-sm font-medium break-all text-foreground sm:break-normal">
                      {item.email}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5 sm:hidden">
                      <Link
                        href={PAGE_ROUTES.ADMIN_INTERVIEW(item.interviewId)}
                        prefetch={false}
                        className="text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                      >
                        {item.interviewTitle}
                      </Link>
                      <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
                      {showTenantColumn ? (
                        <Badge variant="squircleNeutral">{item.tenantName}</Badge>
                      ) : null}
                    </div>
                  </div>
                </TableCell>

                <TableCell className="hidden px-4 whitespace-normal sm:table-cell sm:px-5">
                  <div className="flex min-w-0 flex-col gap-1">
                    <Link
                      href={PAGE_ROUTES.ADMIN_INTERVIEW(item.interviewId)}
                      prefetch={false}
                      className="line-clamp-1 text-sm font-medium text-foreground hover:underline"
                    >
                      {item.interviewTitle}
                    </Link>
                    <div className="flex flex-wrap items-center gap-1.5">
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
                        <span className="text-xs text-muted-foreground">{item.tenantName}</span>
                      ) : null}
                    </div>
                  </div>
                </TableCell>

                <TableCell className="hidden px-4 sm:table-cell sm:px-5">
                  <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
                </TableCell>

                <TableCell className="hidden px-4 text-xs text-muted-foreground md:table-cell md:px-5">
                  <div className="flex flex-col gap-0.5 tabular-nums">
                    <span>Diundang {formatShortDateId(item.invitedAt)}</span>
                    {item.expiresAt ? (
                      <span>Berlaku s.d. {formatShortDateId(item.expiresAt)}</span>
                    ) : null}
                  </div>
                </TableCell>

                <TableCell className="sticky right-0 z-10 bg-card px-4 text-right transition-colors group-hover/table-row:bg-surface-row-hover sm:px-5">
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
                            disabled={!canResend}
                            onClick={() => onResend(item)}
                          >
                            <RefreshCwIcon aria-hidden="true" />
                            <span>
                              {resendingShareId === item.shareId
                                ? 'Menjadwalkan...'
                                : cooldown.label}
                            </span>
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
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

      {overview.totalPages > 1 ? (
        <TableCardFooter className="sm:px-5">
          <span>
            Menampilkan {rangeStart}-{rangeEnd} dari {overview.totalCount} undangan
          </span>

          <Pagination>
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  disabled={overview.page <= 1}
                  href={buildPageHref(
                    pathname,
                    currentSearchParams,
                    Math.max(1, overview.page - 1),
                  )}
                />
              </PaginationItem>
              {pageItems.map((entry, idx) =>
                entry === 'ellipsis' ? (
                  <PaginationItem key={`el-${idx}`}>
                    <PaginationEllipsis />
                  </PaginationItem>
                ) : (
                  <PaginationItem key={entry}>
                    <PaginationLink
                      isActive={entry === overview.page}
                      href={buildPageHref(pathname, currentSearchParams, entry)}
                    >
                      {entry}
                    </PaginationLink>
                  </PaginationItem>
                ),
              )}
              <PaginationItem>
                <PaginationNext
                  disabled={overview.page >= overview.totalPages}
                  href={buildPageHref(
                    pathname,
                    currentSearchParams,
                    Math.min(overview.totalPages, overview.page + 1),
                  )}
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </TableCardFooter>
      ) : null}
    </TableCard>
  );
}
