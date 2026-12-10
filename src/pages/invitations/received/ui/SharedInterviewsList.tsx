'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRightIcon,
  CalendarClockIcon,
  LockIcon,
  SearchIcon,
  XIcon,
} from 'lucide-react';
import type { SharedWithMeItem } from '@/features/share-interview';
import { ADMIN_TABLE_DEFAULT_PAGE_SIZE, PAGE_ROUTES } from '@/shared/config';
import { useClientPagination } from '@/shared/lib/hooks';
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
import { Input } from '@/shared/ui/input';
import { DataTablePagination } from '@/shared/ui/pagination';

const SEARCH_THRESHOLD = 5;

function formatExpiryDateId(iso: string): string {
  return new Date(iso).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function SharedInterviewsList({ items }: { items: SharedWithMeItem[] }) {
  const [query, setQuery] = useState('');

  const normalizedQuery = query.trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!normalizedQuery) return items;
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(normalizedQuery) ||
        item.organizerName.toLowerCase().includes(normalizedQuery),
    );
  }, [items, normalizedQuery]);

  const pagination = useClientPagination(filtered, {
    pageSize: ADMIN_TABLE_DEFAULT_PAGE_SIZE,
  });
  const showSearch = items.length > SEARCH_THRESHOLD || normalizedQuery.length > 0;

  return (
    <div className="flex w-full flex-col gap-4">
      {showSearch ? (
        <div className="relative w-full sm:max-w-sm">
          <SearchIcon
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              pagination.resetPage();
            }}
            placeholder="Cari judul wawancara atau penyelenggara..."
            aria-label="Cari undangan wawancara"
            className="h-10 rounded-xl pr-10 pl-10 max-md:h-11"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                pagination.resetPage();
              }}
              aria-label="Hapus pencarian"
              className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <XIcon className="size-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ) : null}

      {pagination.visibleItems.length === 0 ? (
        <Empty className="rounded-2xl border border-dashed border-border bg-card/60 py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <SearchIcon aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>Undangan tidak ditemukan</EmptyTitle>
            <EmptyDescription>
              Tidak ada wawancara yang cocok dengan kata kunci &ldquo;{query}&rdquo;.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setQuery('');
                pagination.resetPage();
              }}
              className="max-md:h-11"
            >
              Tampilkan Semua
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <ul className="flex flex-col gap-3" aria-label="Daftar undangan wawancara">
          {pagination.visibleItems.map((item) => (
            <li key={item.interviewId}>
              <Link
                href={PAGE_ROUTES.INTERVIEW_LANDING(item.slug)}
                className="group flex min-h-18 w-full items-center justify-between gap-3.5 rounded-2xl border border-border/80 bg-card px-4 py-3.5 shadow-xs transition-all hover:border-foreground/25 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <LockIcon className="size-4" aria-hidden="true" />
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-semibold text-foreground">
                      {item.title}
                    </span>
                    <Badge variant="squircleAmber">Privat</Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span>Penyelenggara: {item.organizerName}</span>
                    {item.expiresAt ? (
                      <span className="inline-flex items-center gap-1">
                        <CalendarClockIcon className="size-3.5" aria-hidden="true" />
                        Berlaku hingga {formatExpiryDateId(item.expiresAt)}
                      </span>
                    ) : null}
                  </div>
                </div>

                <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors group-hover:text-foreground">
                  <span className="sr-only sm:not-sr-only">Buka Wawancara</span>
                  <ArrowRightIcon
                    className="size-4 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <DataTablePagination
        variant="inline"
        page={pagination.page}
        pageSize={pagination.pageSize}
        totalCount={pagination.totalCount}
        totalPages={pagination.totalPages}
        itemLabel="undangan"
        onPageChange={pagination.setPage}
      />
    </div>
  );
}
