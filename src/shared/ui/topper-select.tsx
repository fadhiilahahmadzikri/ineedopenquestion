'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { CheckIcon, ChevronDownIcon, SearchIcon, XIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { Badge } from './badge';
import { Button } from './button';
import { GROUPED_ITEM_PADDING_CLASS, GroupedList, GroupedListItem } from './grouped-list';
import { Input } from './input';
import {
  Topper,
  TopperBody,
  TopperClose,
  TopperContent,
  TopperDescription,
  TopperHeader,
  TopperTitle,
} from './topper';

export interface TopperSelectOption<TValue extends string = string> {
  value: TValue;
  label: string;
  description?: string;
  badge?: string;
  disabled?: boolean;
}

interface TopperSelectBaseProps<TValue extends string> {
  value: TValue;
  options: readonly TopperSelectOption<TValue>[];
  onValueChange: (value: TValue) => void;
  drawerTitle: string;
  drawerDescription?: string;
  closeLabel?: string;
  placeholder?: string;
  emptyText?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  renderOptionMeta?: (option: TopperSelectOption<TValue>, selected: boolean) => ReactNode;
  stacked?: boolean;
  disabled?: boolean;
  drawerClassName?: string;
}

interface TopperSelectDrawerProps<TValue extends string> extends TopperSelectBaseProps<TValue> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function TopperSelectDrawer<TValue extends string>({
  open,
  onOpenChange,
  value,
  options,
  onValueChange,
  drawerTitle,
  drawerDescription,
  closeLabel,
  emptyText = 'Tidak ada pilihan tersedia.',
  searchable,
  searchPlaceholder = 'Cari pilihan...',
  renderOptionMeta,
  stacked = false,
  drawerClassName,
}: TopperSelectDrawerProps<TValue>) {
  const [query, setQuery] = useState('');
  const showSearch = searchable ?? options.length > 8;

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
    if (!nextOpen) setQuery('');
    onOpenChange(nextOpen);
  }

  return (
    <Topper open={open} onOpenChange={handleOpenChange} stacked={stacked}>
      <TopperContent className={cn('max-w-lg', drawerClassName)}>
        <TopperHeader className="flex flex-row items-start justify-between gap-3 border-b border-border/50 pb-3">
          <div className="min-w-0 space-y-0.5">
            <TopperTitle>{drawerTitle}</TopperTitle>
            {drawerDescription ? <TopperDescription>{drawerDescription}</TopperDescription> : null}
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

          <GroupedList role="radiogroup" aria-label={drawerTitle}>
            {filteredOptions.length === 0 ? (
              <div className="bg-card px-4 py-4 text-center text-xs text-muted-foreground">
                {emptyText}
              </div>
            ) : (
              filteredOptions.map((option) => {
                const selected = option.value === value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={option.disabled}
                    onClick={() => {
                      onValueChange(option.value);
                      handleOpenChange(false);
                    }}
                    className={cn(
                      'flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 bg-card px-3.5 py-2.5 text-left transition-colors outline-none',
                      'hover:bg-surface-row-hover focus-visible:bg-surface-row-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
                      'disabled:cursor-not-allowed disabled:opacity-50',
                      selected && 'bg-accent/55',
                    )}
                  >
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
                        {option.badge ? (
                          <Badge variant={selected ? 'default' : 'squircleNeutral'}>
                            {option.badge}
                          </Badge>
                        ) : null}
                      </span>
                      {option.description ? (
                        <span className="block text-xs leading-relaxed break-words text-muted-foreground">
                          {option.description}
                        </span>
                      ) : null}
                      {renderOptionMeta?.(option, selected)}
                    </span>

                    <CheckIcon
                      className={cn(
                        'size-4 shrink-0 text-primary transition-opacity',
                        selected ? 'opacity-100' : 'opacity-0',
                      )}
                      aria-hidden="true"
                    />
                  </button>
                );
              })
            )}
          </GroupedList>
        </TopperBody>
      </TopperContent>
    </Topper>
  );
}

export interface TopperSelectRowProps<TValue extends string> extends TopperSelectBaseProps<TValue> {
  id?: string;
  title: string;
  description?: string;
  valueLabel?: string;
  className?: string;
  itemProps?: React.ComponentProps<'div'>;
}

/**
 * Grouped setting row with title/subtitle on the left, active value + chevron on the right,
 * and a vertical record selector rendered inside a top-down Topper drawer.
 */
export function TopperSelectRow<TValue extends string>({
  id,
  title,
  description,
  valueLabel,
  className,
  itemProps,
  placeholder = 'Pilih',
  disabled = false,
  ...drawerProps
}: TopperSelectRowProps<TValue>) {
  const [open, setOpen] = useState(false);
  const selectedOption = drawerProps.options.find((opt) => opt.value === drawerProps.value);
  const displayValue = valueLabel ?? selectedOption?.label ?? placeholder;

  return (
    <GroupedListItem
      flush
      interactive
      {...itemProps}
      className={cn(className, itemProps?.className)}
    >
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${title}: ${displayValue}`}
        onClick={() => setOpen(true)}
        className={cn(
          'flex min-h-[4.25rem] w-full cursor-pointer items-center justify-between gap-4 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:cursor-not-allowed disabled:opacity-50',
          GROUPED_ITEM_PADDING_CLASS,
        )}
      >
        <span className="min-w-0 flex-1 space-y-0.5">
          <span className="block text-sm font-medium text-foreground">{title}</span>
          {description ? (
            <span className="block text-xs leading-relaxed text-muted-foreground">
              {description}
            </span>
          ) : null}
        </span>

        <span className="inline-flex max-w-[45%] shrink-0 items-center gap-1.5 text-right">
          <span className="truncate text-xs font-medium text-foreground sm:text-sm">
            {displayValue}
          </span>
          <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </span>
      </button>

      <TopperSelectDrawer open={open} onOpenChange={setOpen} disabled={disabled} {...drawerProps} />
    </GroupedListItem>
  );
}

export interface TopperSelectFieldProps<TValue extends string> extends TopperSelectBaseProps<TValue> {
  id?: string;
  label?: string;
  ariaLabel?: string;
  invalid?: boolean;
  onBlur?: () => void;
  className?: string;
}

/**
 * Form field trigger styled consistently with Clerk outline controls that opens
 * a top-down Topper record list instead of a floating popover dropdown.
 */
export function TopperSelectField<TValue extends string>({
  id,
  label,
  ariaLabel,
  invalid = false,
  onBlur,
  className,
  placeholder = 'Pilih opsi',
  disabled = false,
  onValueChange,
  ...drawerProps
}: TopperSelectFieldProps<TValue>) {
  const [open, setOpen] = useState(false);
  const selectedOption = drawerProps.options.find((opt) => opt.value === drawerProps.value);
  const displayValue = selectedOption?.label ?? placeholder;

  return (
    <>
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-invalid={invalid ? 'true' : undefined}
        aria-label={ariaLabel ?? (label ? `${label}: ${displayValue}` : undefined)}
        onClick={() => setOpen(true)}
        onBlur={onBlur}
        className={cn(
          'flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-[0.375rem] border border-transparent bg-input-surface [background-image:var(--btn-outline-bg)] px-3.5 py-2 text-left text-sm text-foreground shadow-[var(--shadow-clerk-btn-secondary)] transition-[box-shadow,background-image,color] outline-none select-none md:min-h-10',
          'hover:[background-image:var(--btn-outline-bg-hover)] focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
          'disabled:cursor-not-allowed disabled:opacity-50',
          'data-[invalid=true]:border-destructive data-[invalid=true]:ring-3 data-[invalid=true]:ring-destructive/20 dark:data-[invalid=true]:border-destructive/50 dark:data-[invalid=true]:ring-destructive/40',
          className,
        )}
      >
        {label ? (
          <>
            <span className="min-w-0 flex-1 truncate font-medium text-foreground">{label}</span>
            <span className="inline-flex max-w-[52%] shrink-0 items-center gap-1.5 text-right">
              <span
                className={cn(
                  'truncate font-medium',
                  selectedOption ? 'text-foreground' : 'text-placeholder',
                )}
              >
                {displayValue}
              </span>
              <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </span>
          </>
        ) : (
          <>
            <span
              className={cn(
                'min-w-0 flex-1 truncate font-medium',
                selectedOption ? 'text-foreground' : 'text-placeholder',
              )}
            >
              {displayValue}
            </span>
            <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </>
        )}
      </button>

      <TopperSelectDrawer
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen);
          if (!nextOpen) onBlur?.();
        }}
        disabled={disabled}
        onValueChange={(nextValue) => {
          onValueChange(nextValue);
          onBlur?.();
        }}
        {...drawerProps}
      />
    </>
  );
}
