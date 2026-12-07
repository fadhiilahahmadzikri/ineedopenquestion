'use client';

import { useState, type FormEvent } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { SearchIcon, XIcon } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';

interface InterviewOption {
  id: string;
  title: string;
}

interface AdminSessionsFilterBarProps {
  interviews?: InterviewOption[];
  initialQuery?: string;
  initialStatus?: string;
  initialInterviewId?: string;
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
}: AdminSessionsFilterBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [queryText, setQueryText] = useState(initialQuery);

  const statusValue = initialStatus || ALL_VALUE;
  const interviewValue = initialInterviewId || ALL_VALUE;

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
    router.push(qs ? `${pathname}?${qs}` : (pathname ?? '/admin/sessions'));
  }

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    navigateWithParams({ q: queryText.trim() || null });
  }

  const hasFilters = Boolean(initialQuery || initialStatus || initialInterviewId);
  const selectedInterviewTitle =
    interviewValue === ALL_VALUE
      ? 'Semua Wawancara'
      : (interviews?.find((iv) => iv.id === interviewValue)?.title ?? 'Semua Wawancara');

  return (
    <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2.5">
      <div className="relative min-w-52 flex-1">
        <Input
          value={queryText}
          onChange={(e) => setQueryText(e.target.value)}
          placeholder="Cari nama narasumber atau isi jawaban..."
          className="pr-9"
        />
        <Button
          type="submit"
          variant="ghost"
          size="icon-sm"
          aria-label="Cari jawaban"
          className="absolute top-1/2 right-1 -translate-y-1/2"
        >
          <SearchIcon aria-hidden="true" />
        </Button>
      </div>

      {interviews && interviews.length > 0 ? (
        <Select
          value={interviewValue}
          onValueChange={(value) => navigateWithParams({ interviewId: value })}
        >
          <SelectTrigger className="w-52">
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

      <Select value={statusValue} onValueChange={(value) => navigateWithParams({ status: value })}>
        <SelectTrigger className="w-44">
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
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            setQueryText('');
            router.push(pathname ?? '/admin/sessions');
          }}
        >
          <XIcon data-icon="inline-start" aria-hidden="true" />
          Reset
        </Button>
      ) : null}
    </form>
  );
}
