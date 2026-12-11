'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { CheckIcon, ChevronDownIcon, InfoIcon, SearchIcon, XIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { Badge } from './badge';
import { Button } from './button';
import { GroupedList } from './grouped-list';
import { Input } from './input';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './tooltip';
import {
  Topper,
  TopperBody,
  TopperClose,
  TopperContent,
  TopperFooter,
  TopperHeader,
  TopperTitle,
} from './topper';

export interface TopperMultiSelectOption<TValue extends string = string> {
  value: TValue;
  label: string;
  description?: string;
  badge?: string;
  disabled?: boolean;
}

export interface TopperMultiSelectDrawerProps<TValue extends string> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  values: ReadonlySet<TValue>;
  options: readonly TopperMultiSelectOption<TValue>[];
  onToggleValue: (value: TValue, nextChecked: boolean) => void;
  drawerTitle: string;
  infoTooltip?: string;
  infoTooltipLabel?: string;
  closeLabel?: string;
  doneLabel?: string;
  emptyText?: string;
  searchable?: boolean;
  searchThreshold?: number;
  searchPlaceholder?: string;
  selectedBadgeLabel?: string;
  monoDescription?: boolean;
  renderOptionMeta?: (option: TopperMultiSelectOption<TValue>, selected: boolean) => ReactNode;
  stacked?: boolean;
  disabled?: boolean;
  drawerClassName?: string;
}

/**
 * Reusable top-down multi-select drawer with vertical per-record rows inside GroupedList
 * and an optional compact info-icon tooltip beside the header title.
 */
export function TopperMultiSelectDrawer<TValue extends string>({
  open,
  onOpenChange,
  values,
  options,
  onToggleValue,
  drawerTitle,
  infoTooltip,
  infoTooltipLabel,
  closeLabel,
  doneLabel = 'Selesai',
  emptyText = 'Tidak ada pilihan yang cocok.',
  searchable,
  searchThreshold = 4,
  searchPlaceholder = 'Cari pilihan',
  selectedBadgeLabel,
  monoDescription = false,
  renderOptionMeta,
  stacked = false,
  disabled = false,
  drawerClassName,
}: TopperMultiSelectDrawerProps<TValue>) {
  const [query, setQuery] = useState('');
  const [tipOpen, setTipOpen] = useState(false);

  const showSearch = searchable ?? options.length >= searchThreshold;

  const filteredOptions = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(normalized) ||
        (opt.description?.toLowerCase().includes(normalized) ?? false) ||
        (opt.badge?.toLowerCase().includes(normalized) ?? false),
    );
  }, [options, query]);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setQuery('');
      setTipOpen(false);
    }
    onOpenChange(nextOpen);
  }

  return (
    <Topper open={open} onOpenChange={handleOpenChange} stacked={stacked}>
      <TopperContent className={cn('max-w-lg', drawerClassName)}>
        <TopperHeader className="flex flex-row items-center justify-between gap-3 border-b border-border/50 pb-3">
          <div className="flex min-w-0 items-center gap-1.5">
            <TopperTitle>{drawerTitle}</TopperTitle>
            {infoTooltip ? (
              <TooltipProvider delay={0}>
                <Tooltip open={tipOpen} onOpenChange={setTipOpen}>
                  <TooltipTrigger
                    render={
                      <button
                        type="button"
                        aria-label={infoTooltipLabel ?? `Informasi ${drawerTitle}`}
                        onClick={() => setTipOpen(true)}
                        className="relative inline-flex size-6 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors after:absolute after:-inset-2 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      />
                    }
                  >
                    <InfoIcon className="size-3.5" aria-hidden="true" />
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className="max-w-xs leading-snug">
                    {infoTooltip}
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            ) : null}
          </div>

          <TopperClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={closeLabel ?? `Tutup ${drawerTitle}`}
              />
            }
          >
            <XIcon aria-hidden="true" />
          </TopperClose>
        </TopperHeader>

        <TopperBody className="space-y-2.5 p-2.5 sm:p-3">
          {showSearch ? (
            <div className="relative">
              <SearchIcon
                className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={`Cari ${drawerTitle}`}
                className="h-9 pl-8.5 text-xs"
              />
            </div>
          ) : null}

          <GroupedList role="group" aria-label={drawerTitle}>
            {filteredOptions.length === 0 ? (
              <div className="bg-card px-4 py-4 text-center text-xs text-muted-foreground">
                {emptyText}
              </div>
            ) : (
              filteredOptions.map((option) => {
                const selected = values.has(option.value);
                const badgeText = option.badge ?? (selected ? selectedBadgeLabel : undefined);
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="checkbox"
                    aria-checked={selected}
                    disabled={disabled || option.disabled}
                    onClick={() => onToggleValue(option.value, !selected)}
                    className={cn(
                      'flex min-h-11 w-full cursor-pointer items-center gap-3 bg-card px-3.5 py-2.5 text-left transition-colors outline-none',
                      'hover:bg-surface-row-hover focus-visible:bg-surface-row-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
                      'disabled:cursor-not-allowed disabled:opacity-50',
                      selected && 'bg-accent/55',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'flex size-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors',
                        selected
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-input bg-background dark:bg-input/30',
                      )}
                    >
                      {selected ? <CheckIcon className="size-3" strokeWidth={2.5} /> : null}
                    </span>

                    <span className="min-w-0 flex-1 space-y-0.5">
                      <span className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            'text-sm break-words',
                            selected ? 'font-semibold text-foreground' : 'font-medium text-foreground',
                          )}
                        >
                          {option.label}
                        </span>
                        {badgeText ? (
                          <Badge variant={selected ? 'default' : 'squircleNeutral'}>
                            {badgeText}
                          </Badge>
                        ) : null}
                      </span>
                      {option.description ? (
                        <span
                          className={cn(
                            'block text-xs leading-relaxed break-words text-muted-foreground',
                            monoDescription && 'font-mono text-[11px]',
                          )}
                        >
                          {option.description}
                        </span>
                      ) : null}
                      {renderOptionMeta?.(option, selected)}
                    </span>
                  </button>
                );
              })
            )}
          </GroupedList>
        </TopperBody>

        <TopperFooter className="border-t border-border/50 pt-2.5">
          <TopperClose
            render={
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-10 w-full sm:ml-auto sm:w-auto"
              />
            }
          >
            {doneLabel}
          </TopperClose>
        </TopperFooter>
      </TopperContent>
    </Topper>
  );
}

export interface TopperMultiSelectRowProps<TValue extends string>
  extends Omit<TopperMultiSelectDrawerProps<TValue>, 'open' | 'onOpenChange'> {
  id?: string;
  label: string;
  description?: string;
  emptySummary?: string;
  formatSummary?: (selectedOptions: readonly TopperMultiSelectOption<TValue>[]) => string;
  className?: string;
}

/**
 * Minimal horizontal setting trigger row (label on left, formatted summary + chevron on right)
 * backed by TopperMultiSelectDrawer.
 */
export function TopperMultiSelectRow<TValue extends string>({
  id,
  label,
  description,
  emptySummary = 'Semua',
  formatSummary,
  className,
  disabled = false,
  ...drawerProps
}: TopperMultiSelectRowProps<TValue>) {
  const [open, setOpen] = useState(false);

  const selectedOptions = useMemo(
    () => drawerProps.options.filter((opt) => drawerProps.values.has(opt.value)),
    [drawerProps.options, drawerProps.values],
  );

  const summary = useMemo(() => {
    if (formatSummary) return formatSummary(selectedOptions);
    if (selectedOptions.length === 0) return emptySummary;
    if (selectedOptions.length === 1) return selectedOptions[0]?.label ?? emptySummary;
    return `${selectedOptions.length} dipilih`;
  }, [emptySummary, formatSummary, selectedOptions]);

  return (
    <>
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${label}: ${summary}`}
        onClick={() => setOpen(true)}
        className={cn(
          'flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-2 text-left transition-colors outline-none',
          'hover:bg-surface-row-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
          'disabled:cursor-not-allowed disabled:opacity-50',
          className,
        )}
      >
        <span className="min-w-0 flex-1 space-y-0.5">
          <span className="block text-xs font-medium text-foreground sm:text-[13px]">{label}</span>
          {description ? (
            <span className="block text-xs leading-relaxed text-muted-foreground">
              {description}
            </span>
          ) : null}
        </span>

        <span className="inline-flex max-w-[52%] shrink-0 items-center gap-1.5 text-right">
          <span className="truncate text-xs font-medium text-muted-foreground">{summary}</span>
          <ChevronDownIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
        </span>
      </button>

      <TopperMultiSelectDrawer
        open={open}
        onOpenChange={setOpen}
        disabled={disabled}
        {...drawerProps}
      />
    </>
  );
}
