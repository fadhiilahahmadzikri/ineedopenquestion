'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { SearchIcon, XIcon } from 'lucide-react';
import { ActionIconButton } from '@/shared/ui/action-icon-button';
import { Input } from '@/shared/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';

interface AdminInterviewsFilterBarProps {
  initialQuery?: string;
  initialStatus?: string;
}

const STATUS_ITEMS: Record<string, string> = {
  all: 'Semua status',
  published: 'Aktif (Publik)',
  archived: 'Disembunyikan',
};

export function AdminInterviewsFilterBar({
  initialQuery = '',
  initialStatus = '',
}: AdminInterviewsFilterBarProps) {
  const router = useRouter();
  const pathname = usePathname() ?? '/admin';
  const searchParams = useSearchParams();
  const [queryText, setQueryText] = useState(initialQuery);

  function pushParams(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams?.toString() ?? '');
    for (const [key, val] of Object.entries(updates)) {
      if (val && val.trim().length > 0) {
        params.set(key, val.trim());
      } else {
        params.delete(key);
      }
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  useEffect(() => {
    const normalized = queryText.trim();
    if (normalized === initialQuery.trim()) return;
    const timer = setTimeout(() => {
      pushParams({ q: normalized || null });
    }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryText]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    pushParams({ q: queryText.trim() || null });
  }

  const hasFilters = Boolean(queryText.trim() || initialStatus);
  const selectValue = initialStatus || 'all';

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-2.5">
      <div className="relative min-w-56 flex-1 sm:max-w-sm">
        <SearchIcon
          className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="search"
          value={queryText}
          onChange={(e) => setQueryText(e.target.value)}
          placeholder="Cari judul atau slug wawancara…"
          className="pl-10"
          aria-label="Cari wawancara"
        />
      </div>

      <Select
        value={selectValue}
        onValueChange={(next) => pushParams({ status: next && next !== 'all' ? next : null })}
      >
        <SelectTrigger className="w-44" aria-label="Filter status wawancara">
          <SelectValue>{STATUS_ITEMS[selectValue] ?? 'Semua status'}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Semua status</SelectItem>
          <SelectItem value="published">Aktif (Publik)</SelectItem>
          <SelectItem value="archived">Disembunyikan</SelectItem>
        </SelectContent>
      </Select>

      {hasFilters && (
        <ActionIconButton
          label="Reset pencarian & filter"
          onClick={() => {
            setQueryText('');
            pushParams({ q: null, status: null });
          }}
          icon={<XIcon className="size-4" aria-hidden="true" />}
        />
      )}
    </form>
  );
}
