'use client';

import Link from 'next/link';
import { ChevronLeftIcon, ChevronRightIcon, EyeIcon, MessageSquareTextIcon } from 'lucide-react';
import { PAGE_ROUTES } from '@/shared/config';
import { formatSessionStatusLabel } from '@/shared/i18n';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/shared/ui/empty';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';

export interface AdminSessionRowItem {
  id: string;
  interviewTitle: string;
  status: string;
  respondentName: string | null;
  firstAnswerPreview: string | null;
  activeAnswerCount: number;
  startedAt: Date | string;
}

interface AdminSessionsTableProps {
  sessions: AdminSessionRowItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  basePath: string;
  queryParams?: Record<string, string | undefined>;
  hasActiveFilters?: boolean;
  showInterviewColumn?: boolean;
  emptyMessage?: string;
}

function buildPageHref(
  basePath: string,
  page: number,
  queryParams?: Record<string, string | undefined>,
): string {
  const params = new URLSearchParams();
  if (queryParams) {
    for (const [k, v] of Object.entries(queryParams)) {
      if (v) params.set(k, v);
    }
  }
  if (page > 1) params.set('page', String(page));
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export function AdminSessionsTable({
  sessions,
  totalCount,
  page,
  pageSize,
  totalPages,
  basePath,
  queryParams,
  hasActiveFilters = false,
  showInterviewColumn = true,
  emptyMessage = 'Belum ada jawaban wawancara yang masuk.',
}: AdminSessionsTableProps) {
  if (sessions.length === 0) {
    return (
      <Empty className="py-10">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MessageSquareTextIcon aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>
            {hasActiveFilters ? 'Tidak ada hasil yang cocok' : 'Belum ada jawaban'}
          </EmptyTitle>
          <EmptyDescription>
            {hasActiveFilters
              ? 'Ubah kata kunci pencarian atau pilih filter status lain.'
              : emptyMessage}
          </EmptyDescription>
        </EmptyHeader>
        {hasActiveFilters ? (
          <EmptyContent>
            <Button render={<Link href={basePath} />} nativeButton={false} variant="outline" size="sm">
              Tampilkan Semua
            </Button>
          </EmptyContent>
        ) : null}
      </Empty>
    );
  }

  const rangeStart = (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(totalCount, page * pageSize);

  return (
    <div className="flex flex-col">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-6">Narasumber</TableHead>
            {showInterviewColumn ? <TableHead className="hidden md:table-cell">Wawancara</TableHead> : null}
            <TableHead>Status</TableHead>
            <TableHead className="hidden sm:table-cell">Jawaban</TableHead>
            <TableHead className="hidden lg:table-cell">Waktu Mulai</TableHead>
            <TableHead className="sticky right-0 z-10 border-l border-border/60 bg-card pr-6 text-right">
              Aksi
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sessions.map((s) => (
            <TableRow key={s.id}>
              <TableCell className="max-w-xs pl-6">
                <div className="flex min-w-0 flex-col gap-0.5">
                  {s.respondentName ? (
                    <span className="truncate font-medium text-foreground">{s.respondentName}</span>
                  ) : s.firstAnswerPreview ? (
                    <span className="truncate text-foreground">&ldquo;{s.firstAnswerPreview}&rdquo;</span>
                  ) : (
                    <span className="text-xs text-muted-foreground">Belum ada teks jawaban</span>
                  )}
                  {s.respondentName && s.firstAnswerPreview ? (
                    <span className="truncate text-xs text-muted-foreground">
                      &ldquo;{s.firstAnswerPreview}&rdquo;
                    </span>
                  ) : null}
                  {showInterviewColumn ? (
                    <span className="truncate text-xs text-muted-foreground md:hidden">
                      {s.interviewTitle}
                    </span>
                  ) : null}
                </div>
              </TableCell>
              {showInterviewColumn ? (
                <TableCell className="hidden max-w-xs truncate text-muted-foreground md:table-cell">
                  {s.interviewTitle}
                </TableCell>
              ) : null}
              <TableCell>
                <Badge variant={s.status === 'completed' ? 'default' : 'secondary'}>
                  {formatSessionStatusLabel(s.status)}
                </Badge>
              </TableCell>
              <TableCell className="hidden text-muted-foreground sm:table-cell">
                {s.activeAnswerCount} pertanyaan
              </TableCell>
              <TableCell className="hidden text-xs text-muted-foreground lg:table-cell">
                {new Date(s.startedAt).toLocaleString('id-ID')}
              </TableCell>
              <TableCell className="sticky right-0 z-10 border-l border-border/60 bg-card pr-6 text-right">
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        render={<Link href={PAGE_ROUTES.ADMIN_SESSION(s.id)} />}
                        nativeButton={false}
                        variant="ghost"
                        size="icon"
                        className="max-md:size-11 md:size-8"
                        aria-label="Lihat detail jawaban"
                      />
                    }
                  >
                    <EyeIcon aria-hidden="true" />
                  </TooltipTrigger>
                  <TooltipContent>Lihat detail jawaban</TooltipContent>
                </Tooltip>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 px-6 py-3 text-xs text-muted-foreground">
        <span>
          Menampilkan {rangeStart}-{rangeEnd} dari {totalCount} sesi
        </span>

        {totalPages > 1 ? (
          <div className="flex items-center gap-2">
            <Button
              render={<Link href={buildPageHref(basePath, Math.max(1, page - 1), queryParams)} />}
              nativeButton={false}
              variant="outline"
              size="icon-sm"
              aria-label="Halaman sebelumnya"
              aria-disabled={page <= 1}
              className={page <= 1 ? 'pointer-events-none opacity-50' : undefined}
            >
              <ChevronLeftIcon aria-hidden="true" />
            </Button>
            <span>
              Halaman {page} / {totalPages}
            </span>
            <Button
              render={
                <Link href={buildPageHref(basePath, Math.min(totalPages, page + 1), queryParams)} />
              }
              nativeButton={false}
              variant="outline"
              size="icon-sm"
              aria-label="Halaman berikutnya"
              aria-disabled={page >= totalPages}
              className={page >= totalPages ? 'pointer-events-none opacity-50' : undefined}
            >
              <ChevronRightIcon aria-hidden="true" />
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
