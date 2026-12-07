'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { SearchIcon, XIcon } from 'lucide-react';
import { useDebouncedValue } from '@/shared/lib/hooks';
import { ActionIconButton } from '@/shared/ui/action-icon-button';
import { Input } from '@/shared/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';

export interface InterviewOption {
  id: string;
  title: string;
}

interface AdminSessionsFilterBarProps {
  interviews?: InterviewOption[];
  initialQuery?: string;
  initialStatus?: string;
  initialInterviewId?: string;
  query?: string;
  status?: string;
  interviewId?: string;
  onQueryChange?: (next: string) => void;
  onStatusChange?: (next: string) => void;
  onInterviewChange?: (next: string) => void;
  onReset?: () => void;
}

const ALL_VALUE = '__all__';

const STATUS_LABELS: Record<string, string> = {
  [ALL_VALUE]: 'Semua Status',
  completed: 'Selesai',
  in_progress: 'Sedang mengisi',
  abandoned: 'Tidak dilanjutkan',
};

export function AdminSessionsFilterBar({
  interviews,
  initialQuery = '',
  initialStatus = '',
  initialInterviewId = '',
  query,
  status,
  interviewId,
  onQueryChange,
  onStatusChange,
  onInterviewChange,
  onReset,
}: AdminSessionsFilterBarProps) {
  const router = useRouter();
  const pathname = usePathname() ?? '/admin/sessions';
  const searchParams = useSearchParams();
  const isControlled = Boolean(onQueryChange);

  const [uncontrolledQuery, setUncontrolledQuery] = useState(initialQuery);
  const queryValue = isControlled ? (query ?? '') : uncontrolledQuery;
  const debouncedUncontrolled = useDebouncedValue(uncontrolledQuery, 250);

  const statusValue = (isControlled ? status : initialStatus) || ALL_VALUE;
  const interviewValue = (isControlled ? interviewId : initialInterviewId) || ALL_VALUE;

  function navigateWithParams(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams?.toString() ?? '');
    params.delete('page');
    for (const [k, v] of Object.entries(updates)) {
      if (!v || v === ALL_VALUE) {
        params.delete(k);
      } else {
        params.set(k, v);
      }
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  useEffect(() => {
    if (isControlled) return;
    if (debouncedUncontrolled.trim() === initialQuery.trim()) return;
    navigateWithParams({ q: debouncedUncontrolled.trim() || null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedUncontrolled, isControlled]);

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isControlled) {
      navigateWithParams({ q: uncontrolledQuery.trim() || null });
    }
  }

  const hasInterviewFilter = Boolean(interviews && interviews.length > 0 && interviewValue !== ALL_VALUE);
  const hasFilters = Boolean(queryValue.trim() || statusValue !== ALL_VALUE || hasInterviewFilter);
  const selectedInterviewTitle =
    interviewValue === ALL_VALUE
      ? 'Semua Wawancara'
      : (interviews?.find((iv) => iv.id === interviewValue)?.title ?? 'Semua Wawancara');

  return (
    <form onSubmit={handleSearchSubmit} className="flex flex-1 flex-wrap items-center gap-2.5">
      <div className="relative min-w-52 flex-1 sm:max-w-xs">
        <SearchIcon
          className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="search"
          value={queryValue}
          onChange={(e) => {
            const val = e.target.value;
            if (isControlled) {
              onQueryChange?.(val);
            } else {
              setUncontrolledQuery(val);
            }
          }}
          placeholder="Cari nama atau isi jawaban…"
          className="pl-10"
          aria-label="Cari jawaban narasumber"
        />
      </div>

      {interviews && interviews.length > 0 ? (
        <Select
          value={interviewValue}
          onValueChange={(value) => {
            const normalized = !value || value === ALL_VALUE ? '' : value;
            if (isControlled && onInterviewChange) {
              onInterviewChange(normalized);
            } else {
              navigateWithParams({ interviewId: normalized || null });
            }
          }}
        >
          <SelectTrigger className="w-full sm:w-48" aria-label="Filter wawancara">
            <SelectValue>{selectedInterviewTitle}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_VALUE}>Semua Wawancara</SelectItem>
            {interviews.map((iv) => (
              <SelectItem key={iv.id} value={iv.id}>
                {iv.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}

      <Select
        value={statusValue}
        onValueChange={(value) => {
          const normalized = !value || value === ALL_VALUE ? '' : value;
          if (isControlled && onStatusChange) {
            onStatusChange(normalized);
          } else {
            navigateWithParams({ status: normalized || null });
          }
        }}
      >
        <SelectTrigger className="w-full sm:w-40" aria-label="Filter status sesi">
          <SelectValue>{STATUS_LABELS[statusValue] ?? 'Semua Status'}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_VALUE}>Semua Status</SelectItem>
          <SelectItem value="completed">Selesai</SelectItem>
          <SelectItem value="in_progress">Sedang mengisi</SelectItem>
          <SelectItem value="abandoned">Tidak dilanjutkan</SelectItem>
        </SelectContent>
      </Select>

      {hasFilters ? (
        <ActionIconButton
          label="Reset pencarian & filter"
          onClick={() => {
            if (isControlled && onReset) {
              onReset();
            } else {
              setUncontrolledQuery('');
              router.replace(pathname, { scroll: false });
            }
          }}
          icon={<XIcon className="size-4" aria-hidden="true" />}
        />
      ) : null}
    </form>
  );
}
