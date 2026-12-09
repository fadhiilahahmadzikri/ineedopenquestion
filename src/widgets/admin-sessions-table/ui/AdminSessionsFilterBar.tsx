'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon, SearchIcon, XIcon } from 'lucide-react';
import { DayPicker, type ChevronProps, type DateRange } from 'react-day-picker';
import type { WorkspaceBasicInfo } from '@/entities/workspace';
import { useDebouncedValue } from '@/shared/lib/hooks';
import { cn } from '@/shared/lib/utils';
import { ActionIconButton } from '@/shared/ui/action-icon-button';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover';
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
  tenants?: WorkspaceBasicInfo[];
  interviews?: InterviewOption[];
  initialTenantId?: string;
  initialQuery?: string;
  initialStatus?: string;
  initialInterviewId?: string;
  initialDateFrom?: string;
  initialDateTo?: string;
  tenantId?: string;
  query?: string;
  status?: string;
  interviewId?: string;
  dateFrom?: string;
  dateTo?: string;
  onTenantChange?: (next: string) => void;
  onQueryChange?: (next: string) => void;
  onStatusChange?: (next: string) => void;
  onInterviewChange?: (next: string) => void;
  onDateRangeChange?: (next: { dateFrom: string; dateTo: string }) => void;
  onReset?: () => void;
}

const ALL_VALUE = '__all__';

const STATUS_LABELS: Record<string, string> = {
  [ALL_VALUE]: 'Semua Status',
  completed: 'Selesai',
  in_progress: 'Belum selesai',
  abandoned: 'Tidak dilanjutkan',
};

function toWibYmd(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function parseYmdLocal(ymd: string): Date | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return undefined;
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return undefined;
  return new Date(y, m - 1, d);
}

function formatYmdShort(ymd: string): string {
  const parsed = parseYmdLocal(ymd);
  if (!parsed) return ymd;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
  }).format(parsed);
}

function buildPresetRange(daysBack: number): { dateFrom: string; dateTo: string } {
  const now = new Date();
  const to = toWibYmd(now);
  if (daysBack <= 0) return { dateFrom: to, dateTo: to };
  const fromDate = new Date(now.getTime() - daysBack * 24 * 60 * 60 * 1000);
  return { dateFrom: toWibYmd(fromDate), dateTo: to };
}

export function AdminSessionsFilterBar({
  tenants,
  interviews,
  initialTenantId = '',
  initialQuery = '',
  initialStatus = '',
  initialInterviewId = '',
  initialDateFrom = '',
  initialDateTo = '',
  tenantId,
  query,
  status,
  interviewId,
  dateFrom,
  dateTo,
  onTenantChange,
  onQueryChange,
  onStatusChange,
  onInterviewChange,
  onDateRangeChange,
  onReset,
}: AdminSessionsFilterBarProps) {
  const router = useRouter();
  const pathname = usePathname() ?? '/admin/sessions';
  const searchParams = useSearchParams();
  const isControlled = Boolean(onQueryChange);

  const [uncontrolledQuery, setUncontrolledQuery] = useState(initialQuery);
  const [datePopoverOpen, setDatePopoverOpen] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => new Date());
  const queryValue = isControlled ? (query ?? '') : uncontrolledQuery;
  const debouncedUncontrolled = useDebouncedValue(uncontrolledQuery, 250);

  const tenantValue = (isControlled ? tenantId : initialTenantId) || ALL_VALUE;
  const statusValue = (isControlled ? status : initialStatus) || ALL_VALUE;
  const interviewValue = (isControlled ? interviewId : initialInterviewId) || ALL_VALUE;
  const activeDateFrom = (isControlled ? dateFrom : initialDateFrom) ?? '';
  const activeDateTo = (isControlled ? dateTo : initialDateTo) ?? '';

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

  function applyDateRange(next: { dateFrom: string; dateTo: string }) {
    if (isControlled && onDateRangeChange) {
      onDateRangeChange(next);
    } else {
      navigateWithParams({
        dateFrom: next.dateFrom || null,
        dateTo: next.dateTo || null,
      });
    }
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

  const selectedRange = useMemo<DateRange | undefined>(() => {
    const from = activeDateFrom ? parseYmdLocal(activeDateFrom) : undefined;
    const to = activeDateTo ? parseYmdLocal(activeDateTo) : undefined;
    if (!from && !to) return undefined;
    return { from: from ?? to, to: to ?? from };
  }, [activeDateFrom, activeDateTo]);

  const dateButtonLabel = useMemo(() => {
    if (!activeDateFrom && !activeDateTo) return 'Semua Tanggal';
    if (activeDateFrom && activeDateTo && activeDateFrom === activeDateTo) {
      return formatYmdShort(activeDateFrom);
    }
    if (activeDateFrom && activeDateTo) {
      return `${formatYmdShort(activeDateFrom)} - ${formatYmdShort(activeDateTo)}`;
    }
    if (activeDateFrom) return `Mulai ${formatYmdShort(activeDateFrom)}`;
    return `Sampai ${formatYmdShort(activeDateTo)}`;
  }, [activeDateFrom, activeDateTo]);

  const hasTenantFilter = Boolean(tenants && tenants.length > 0 && tenantValue !== ALL_VALUE && tenantValue !== 'all');
  const hasInterviewFilter = Boolean(interviews && interviews.length > 0 && interviewValue !== ALL_VALUE);
  const hasDateFilter = Boolean(activeDateFrom || activeDateTo);
  const hasFilters = Boolean(
    hasTenantFilter ||
      queryValue.trim() ||
      statusValue !== ALL_VALUE ||
      hasInterviewFilter ||
      hasDateFilter,
  );
  const selectedTenantName =
    !tenantValue || tenantValue === ALL_VALUE || tenantValue === 'all'
      ? 'Semua Tenant'
      : (tenants?.find((t) => t.id === tenantValue)?.name ?? 'Semua Tenant');
  const selectedInterviewTitle =
    interviewValue === ALL_VALUE
      ? 'Semua Wawancara'
      : (interviews?.find((iv) => iv.id === interviewValue)?.title ?? 'Semua Wawancara');

  return (
    <form onSubmit={handleSearchSubmit} className="flex flex-1 flex-wrap items-center gap-2">
      <div className="relative min-w-48 flex-1 sm:max-w-xs">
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

      {tenants && tenants.length > 0 ? (
        <Select
          value={tenantValue === 'all' ? ALL_VALUE : tenantValue}
          onValueChange={(value) => {
            const normalized = !value || value === ALL_VALUE ? 'all' : value;
            if (isControlled && onTenantChange) {
              onTenantChange(normalized);
            } else {
              navigateWithParams({ tenantId: normalized === 'all' ? null : normalized });
            }
          }}
        >
          <SelectTrigger className="w-full sm:w-48" aria-label="Filter tenant">
            <SelectValue>{selectedTenantName}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_VALUE}>Semua Tenant</SelectItem>
            {tenants.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}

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
          <SelectTrigger className="w-full sm:w-44" aria-label="Filter wawancara">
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
        <SelectTrigger className="w-full sm:w-36" aria-label="Filter status sesi">
          <SelectValue>{STATUS_LABELS[statusValue] ?? 'Semua Status'}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_VALUE}>Semua Status</SelectItem>
          <SelectItem value="completed">Selesai</SelectItem>
          <SelectItem value="in_progress">Belum selesai</SelectItem>
          <SelectItem value="abandoned">Tidak dilanjutkan</SelectItem>
        </SelectContent>
      </Select>

      <Popover open={datePopoverOpen} onOpenChange={setDatePopoverOpen}>
        <PopoverTrigger
          render={
            <Button
              type="button"
              variant="outline"
              size="default"
              aria-label="Filter tanggal sesi"
              className={cn(
                'justify-start gap-2 font-normal',
                hasDateFilter ? 'ring-1 ring-primary/50 text-foreground' : 'text-muted-foreground',
              )}
            />
          }
        >
          <CalendarIcon className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{dateButtonLabel}</span>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-3">
          <div className="flex items-center justify-between gap-2 pb-2">
            <div className="flex flex-wrap items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon-xs"
                aria-label="Bulan sebelumnya"
                onClick={() =>
                  setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
                }
                className="text-foreground"
              >
                <ChevronLeftIcon className="size-3.5 text-foreground" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => {
                  const preset = buildPresetRange(0);
                  const d = parseYmdLocal(preset.dateFrom);
                  if (d) setCalendarMonth(d);
                  applyDateRange(preset);
                  setDatePopoverOpen(false);
                }}
              >
                Hari Ini
              </Button>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => {
                  const preset = buildPresetRange(6);
                  const d = parseYmdLocal(preset.dateTo);
                  if (d) setCalendarMonth(d);
                  applyDateRange(preset);
                  setDatePopoverOpen(false);
                }}
              >
                7 Hari Terakhir
              </Button>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => {
                  const preset = buildPresetRange(29);
                  const d = parseYmdLocal(preset.dateTo);
                  if (d) setCalendarMonth(d);
                  applyDateRange(preset);
                  setDatePopoverOpen(false);
                }}
              >
                30 Hari Terakhir
              </Button>
              {hasDateFilter ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => {
                    applyDateRange({ dateFrom: '', dateTo: '' });
                    setDatePopoverOpen(false);
                  }}
                >
                  Reset
                </Button>
              ) : null}
            </div>

            <Button
              type="button"
              variant="outline"
              size="icon-xs"
              aria-label="Bulan berikutnya"
              onClick={() =>
                setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
              }
              className="shrink-0 text-foreground"
            >
              <ChevronRightIcon className="size-3.5 text-foreground" aria-hidden="true" />
            </Button>
          </div>

          <DayPicker
            mode="range"
            hideNavigation
            month={calendarMonth}
            onMonthChange={setCalendarMonth}
            selected={selectedRange}
            onSelect={(range) => {
              if (!range?.from) {
                applyDateRange({ dateFrom: '', dateTo: '' });
                return;
              }
              const fromYmd = toWibYmd(range.from);
              const toYmd = range.to ? toWibYmd(range.to) : fromYmd;
              applyDateRange({ dateFrom: fromYmd, dateTo: toYmd });
            }}
            components={{
              Chevron: ({ orientation }: ChevronProps) =>
                orientation === 'left' ? (
                  <ChevronLeftIcon className="size-4 text-foreground" aria-hidden="true" />
                ) : (
                  <ChevronRightIcon className="size-4 text-foreground" aria-hidden="true" />
                ),
            }}
            classNames={{
              root: 'text-xs select-none',
              months: 'flex flex-col gap-2',
              month_caption:
                'flex items-center justify-center border-t border-border/50 pt-2 pb-1.5 text-xs font-semibold text-foreground',
              chevron: 'size-4 fill-current text-foreground',
              month_grid: 'w-full border-collapse',
              weekdays: 'grid grid-cols-7 text-center text-[11px] text-muted-foreground',
              weekday: 'py-1 font-medium',
              week: 'grid grid-cols-7',
              day: 'p-0.5 text-center',
              day_button:
                'inline-flex size-8 cursor-pointer items-center justify-center rounded-md text-xs text-foreground hover:bg-accent',
              selected: 'bg-primary text-primary-foreground rounded-md',
              range_start: 'bg-primary text-primary-foreground rounded-l-md',
              range_end: 'bg-primary text-primary-foreground rounded-r-md',
              range_middle: 'bg-primary/20 text-foreground',
              today: 'font-semibold underline underline-offset-4',
              outside: 'text-muted-foreground/40',
            }}
          />
        </PopoverContent>
      </Popover>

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
