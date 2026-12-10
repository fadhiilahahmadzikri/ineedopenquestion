'use client';

import { useMemo, useState } from 'react';
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ListFilterIcon,
  RotateCcwIcon,
  SearchIcon,
} from 'lucide-react';
import { DayPicker, type ChevronProps, type DateRange } from 'react-day-picker';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/shared/ui/sheet';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';

export interface FacetOption {
  value: string;
  label: string;
  description?: string;
}

export type FacetGroup =
  | {
      id: string;
      label: string;
      type: 'single';
      value: string;
      options: readonly FacetOption[];
      onChange: (nextValue: string) => void;
      searchable?: boolean;
      searchPlaceholder?: string;
      emptyText?: string;
    }
  | {
      id: string;
      label: string;
      type: 'date-range';
      dateFrom: string;
      dateTo: string;
      onChange: (next: { dateFrom: string; dateTo: string }) => void;
    };

export interface FacetProps {
  groups: readonly FacetGroup[];
  activeCount?: number;
  onReset?: () => void;
  title?: string;
  description?: string;
  triggerLabel?: string;
  resetLabel?: string;
  side?: 'left' | 'right';
  triggerClassName?: string;
}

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

function formatDateSummary(dateFrom: string, dateTo: string): string {
  if (!dateFrom && !dateTo) return 'Semua Tanggal';
  if (dateFrom && dateTo && dateFrom === dateTo) return formatYmdShort(dateFrom);
  if (dateFrom && dateTo) return `${formatYmdShort(dateFrom)} - ${formatYmdShort(dateTo)}`;
  if (dateFrom) return `Mulai ${formatYmdShort(dateFrom)}`;
  return `Sampai ${formatYmdShort(dateTo)}`;
}

function FacetSingleGroup({
  group,
}: {
  group: Extract<FacetGroup, { type: 'single' }>;
}) {
  const [optionQuery, setOptionQuery] = useState('');
  const showSearch = group.searchable ?? group.options.length > 8;

  const visibleOptions = useMemo(() => {
    const q = optionQuery.trim().toLowerCase();
    if (!q) return group.options;
    return group.options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.description?.toLowerCase().includes(q) ?? false),
    );
  }, [group.options, optionQuery]);

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground">{group.label}</p>

      {showSearch ? (
        <div className="relative">
          <SearchIcon
            className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={optionQuery}
            onChange={(e) => setOptionQuery(e.target.value)}
            placeholder={group.searchPlaceholder ?? `Cari ${group.label.toLowerCase()}...`}
            aria-label={`Cari ${group.label}`}
            className="h-9 pl-8.5 text-xs"
          />
        </div>
      ) : null}

      <div
        role="radiogroup"
        aria-label={group.label}
        className="flex max-h-56 flex-col gap-1 overflow-y-auto pr-0.5"
      >
        {visibleOptions.length === 0 ? (
          <p className="px-2.5 py-2 text-xs text-muted-foreground">
            {group.emptyText ?? 'Tidak ada pilihan yang cocok.'}
          </p>
        ) : (
          visibleOptions.map((option) => {
            const selected = option.value === group.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => group.onChange(option.value)}
                className={cn(
                  'flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-9 md:py-1.5',
                  selected
                    ? 'bg-accent font-medium text-accent-foreground'
                    : 'text-foreground hover:bg-muted/70',
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{option.label}</span>
                  {option.description ? (
                    <span className="block truncate text-xs font-normal text-muted-foreground">
                      {option.description}
                    </span>
                  ) : null}
                </span>
                {selected ? (
                  <CheckIcon className="size-4 shrink-0 text-foreground" aria-hidden="true" />
                ) : null}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

function FacetDateRangeGroup({
  group,
}: {
  group: Extract<FacetGroup, { type: 'date-range' }>;
}) {
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => {
    const parsed = parseYmdLocal(group.dateFrom || group.dateTo);
    return parsed ?? new Date();
  });

  const selectedRange = useMemo<DateRange | undefined>(() => {
    const from = group.dateFrom ? parseYmdLocal(group.dateFrom) : undefined;
    const to = group.dateTo ? parseYmdLocal(group.dateTo) : undefined;
    if (!from && !to) return undefined;
    return { from: from ?? to, to: to ?? from };
  }, [group.dateFrom, group.dateTo]);

  const hasDate = Boolean(group.dateFrom || group.dateTo);
  const summary = formatDateSummary(group.dateFrom, group.dateTo);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">{group.label}</p>
        <Badge variant={hasDate ? 'default' : 'squircleNeutral'}>{summary}</Badge>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={() => {
            const preset = buildPresetRange(0);
            const parsed = parseYmdLocal(preset.dateFrom);
            if (parsed) setCalendarMonth(parsed);
            group.onChange(preset);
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
            const parsed = parseYmdLocal(preset.dateTo);
            if (parsed) setCalendarMonth(parsed);
            group.onChange(preset);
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
            const parsed = parseYmdLocal(preset.dateTo);
            if (parsed) setCalendarMonth(parsed);
            group.onChange(preset);
          }}
        >
          30 Hari Terakhir
        </Button>
        {hasDate ? (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => group.onChange({ dateFrom: '', dateTo: '' })}
          >
            Reset
          </Button>
        ) : null}
      </div>

      <div className="rounded-xl border border-border/65 bg-card p-2.5">
        <div className="flex items-center justify-between gap-2 pb-1.5">
          <Button
            type="button"
            variant="outline"
            size="icon-xs"
            aria-label="Bulan sebelumnya"
            onClick={() =>
              setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
            }
          >
            <ChevronLeftIcon className="size-3.5" aria-hidden="true" />
          </Button>
          <span className="text-xs font-semibold text-foreground">
            {new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(
              calendarMonth,
            )}
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon-xs"
            aria-label="Bulan berikutnya"
            onClick={() =>
              setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
            }
          >
            <ChevronRightIcon className="size-3.5" aria-hidden="true" />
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
              group.onChange({ dateFrom: '', dateTo: '' });
              return;
            }
            const fromYmd = toWibYmd(range.from);
            const toYmd = range.to ? toWibYmd(range.to) : fromYmd;
            group.onChange({ dateFrom: fromYmd, dateTo: toYmd });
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
            root: 'w-full text-xs select-none',
            months: 'flex flex-col gap-2',
            month_caption: 'hidden',
            month_grid: 'w-full border-collapse',
            weekdays: 'grid grid-cols-7 text-center text-[11px] text-muted-foreground',
            weekday: 'py-1 font-medium',
            week: 'grid grid-cols-7',
            day: 'p-0.5 text-center',
            day_button:
              'inline-flex size-8 w-full cursor-pointer items-center justify-center rounded-md text-xs text-foreground hover:bg-accent',
            selected: 'bg-primary text-primary-foreground rounded-md',
            range_start: 'bg-primary text-primary-foreground rounded-l-md',
            range_end: 'bg-primary text-primary-foreground rounded-r-md',
            range_middle: 'bg-primary/20 text-foreground',
            today: 'font-semibold underline underline-offset-4',
            outside: 'text-muted-foreground/40',
          }}
        />
      </div>
    </div>
  );
}

/**
 * Reusable device-agnostic master Facet filtering component.
 * Uses a compact icon-based trigger that opens a right-side filter sidebar on Web and Android.
 */
export function Facet({
  groups,
  activeCount = 0,
  onReset,
  title = 'Filter',
  description = 'Sesuaikan kriteria data yang ditampilkan.',
  triggerLabel = 'Filter',
  resetLabel = 'Reset Filter',
  side = 'right',
  triggerClassName,
}: FacetProps) {
  const [open, setOpen] = useState(false);

  const accessibleTriggerLabel =
    activeCount > 0 ? `${triggerLabel} (${activeCount} aktif)` : triggerLabel;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger
          render={
            <SheetTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={accessibleTriggerLabel}
                  className={cn(
                    'relative shrink-0',
                    activeCount > 0 && 'ring-1 ring-ring/70 text-foreground',
                    triggerClassName,
                  )}
                />
              }
            />
          }
        >
          <ListFilterIcon className="size-4" aria-hidden="true" />
          {activeCount > 0 ? (
            <span
              aria-hidden="true"
              className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-primary-foreground tabular-nums"
            >
              {activeCount}
            </span>
          ) : null}
        </TooltipTrigger>
        <TooltipContent>{accessibleTriggerLabel}</TooltipContent>
      </Tooltip>

      <SheetContent
        side={side}
        className="flex w-[min(88vw,22rem)] flex-col gap-0 p-0 sm:max-w-sm"
      >
        <SheetHeader className="border-b border-border/60 px-4 py-3.5 pr-12">
          <div className="flex items-center gap-2">
            <SheetTitle>{title}</SheetTitle>
            {activeCount > 0 ? (
              <Badge variant="default" className="tabular-nums">
                {activeCount} aktif
              </Badge>
            ) : null}
          </div>
          <SheetDescription className="text-xs">{description}</SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
          {groups.map((group) =>
            group.type === 'single' ? (
              <FacetSingleGroup key={group.id} group={group} />
            ) : (
              <FacetDateRangeGroup key={group.id} group={group} />
            ),
          )}
        </div>

        <SheetFooter className="flex-row items-center justify-between gap-2 border-t border-border/60 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {onReset ? (
            <Button
              type="button"
              variant="ghost"
              size="default"
              disabled={activeCount === 0}
              onClick={() => {
                onReset();
              }}
              className="max-md:h-11"
            >
              <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
              {resetLabel}
            </Button>
          ) : (
            <span />
          )}

          <SheetClose
            render={
              <Button type="button" variant="default" size="default" className="max-md:h-11" />
            }
          >
            Terapkan
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
