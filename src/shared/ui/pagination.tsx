import * as React from 'react';
import Link from 'next/link';
import { ChevronLeftIcon, ChevronRightIcon, MoreHorizontalIcon } from 'lucide-react';
import { ADMIN_TABLE_DEFAULT_PAGE_SIZE } from '@/shared/config';
import { cn } from '@/shared/lib/utils';
import { buttonVariants } from '@/shared/ui/button';
import { TableCardFooter } from '@/shared/ui/table';

function Pagination({ className, ...props }: React.ComponentProps<'nav'>) {
  return (
    <nav
      role="navigation"
      aria-label="Navigasi halaman"
      data-slot="pagination"
      className={cn('flex items-center justify-center', className)}
      {...props}
    />
  );
}

function PaginationContent({ className, ...props }: React.ComponentProps<'ul'>) {
  return (
    <ul
      data-slot="pagination-content"
      className={cn('flex flex-row items-center gap-1', className)}
      {...props}
    />
  );
}

function PaginationItem({ ...props }: React.ComponentProps<'li'>) {
  return <li data-slot="pagination-item" {...props} />;
}

type PaginationLinkProps = {
  isActive?: boolean;
  disabled?: boolean;
  href?: string;
  onClick?: () => void;
  size?: 'default' | 'sm' | 'xs' | 'icon' | 'icon-sm';
  className?: string;
  children?: React.ReactNode;
  'aria-label'?: string;
};

function PaginationLink({
  className,
  isActive = false,
  disabled = false,
  href,
  onClick,
  size = 'icon-sm',
  children,
  'aria-label': ariaLabel,
}: PaginationLinkProps) {
  const classes = cn(
    buttonVariants({
      variant: isActive ? 'secondary' : 'outline',
      size,
    }),
    'cursor-pointer select-none',
    disabled && 'pointer-events-none opacity-45',
    className,
  );

  if (href && !disabled) {
    return (
      <Link
        href={href}
        prefetch={false}
        aria-current={isActive ? 'page' : undefined}
        aria-label={ariaLabel}
        className={classes}
      >
        {children}
      </Link>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-current={isActive ? 'page' : undefined}
      aria-label={ariaLabel}
      className={classes}
    >
      {children}
    </button>
  );
}

function PaginationPrevious({
  className,
  ...props
}: Omit<PaginationLinkProps, 'size'>) {
  return (
    <PaginationLink
      aria-label="Halaman sebelumnya"
      size="sm"
      className={cn('gap-1 px-2.5', className)}
      {...props}
    >
      <ChevronLeftIcon className="size-4" aria-hidden="true" />
      <span className="hidden sm:inline">Sebelumnya</span>
    </PaginationLink>
  );
}

function PaginationNext({
  className,
  ...props
}: Omit<PaginationLinkProps, 'size'>) {
  return (
    <PaginationLink
      aria-label="Halaman berikutnya"
      size="sm"
      className={cn('gap-1 px-2.5', className)}
      {...props}
    >
      <span className="hidden sm:inline">Berikutnya</span>
      <ChevronRightIcon className="size-4" aria-hidden="true" />
    </PaginationLink>
  );
}

function PaginationEllipsis({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span
      aria-hidden="true"
      data-slot="pagination-ellipsis"
      className={cn('flex size-8 items-center justify-center text-muted-foreground', className)}
      {...props}
    >
      <MoreHorizontalIcon className="size-4" />
      <span className="sr-only">Halaman lainnya</span>
    </span>
  );
}

export function buildPaginationPages(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 5) {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }
  const pages: Array<number | 'ellipsis'> = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);
  if (left > 2) pages.push('ellipsis');
  for (let p = left; p <= right; p += 1) pages.push(p);
  if (right < total - 1) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

export interface DataTablePaginationProps {
  page: number;
  pageSize?: number;
  totalCount: number;
  totalPages?: number;
  itemLabel?: string;
  onPageChange?: (nextPage: number) => void;
  getPageHref?: (targetPage: number) => string;
  variant?: 'card-footer' | 'inline';
  className?: string;
}

/**
 * Shared reusable Admin & Master Admin pagination footer.
 * Stays completely hidden when `totalCount <= pageSize` (`totalPages <= 1`) to eliminate
 * "Menampilkan 1-1 dari 1 ..." noise, and includes an editable page jump input + navigation.
 */
function DataTablePagination({
  page,
  pageSize = ADMIN_TABLE_DEFAULT_PAGE_SIZE,
  totalCount,
  totalPages,
  itemLabel = 'data',
  onPageChange,
  getPageHref,
  variant = 'card-footer',
  className,
}: DataTablePaginationProps) {
  const inputId = React.useId();
  const [editingValue, setEditingValue] = React.useState<string | null>(null);
  const jumpLinkRef = React.useRef<HTMLAnchorElement | null>(null);

  const safeTotalPages = Math.max(
    1,
    totalPages ?? Math.ceil(totalCount / Math.max(1, pageSize)),
  );
  const safePage = Math.min(safeTotalPages, Math.max(1, page));

  if (safeTotalPages <= 1) {
    return null;
  }

  const rangeStart = (safePage - 1) * pageSize + 1;
  const rangeEnd = Math.min(totalCount, safePage * pageSize);
  const pageItems = buildPaginationPages(safePage, safeTotalPages);

  const commitPageJump = (rawValue: string) => {
    setEditingValue(null);
    const parsed = Number.parseInt(rawValue, 10);
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.min(safeTotalPages, Math.max(1, parsed));
    if (clamped === safePage) return;
    if (onPageChange) {
      onPageChange(clamped);
      return;
    }
    if (getPageHref && jumpLinkRef.current) {
      jumpLinkRef.current.href = getPageHref(clamped);
      jumpLinkRef.current.click();
    }
  };

  const canJumpDirect = Boolean(onPageChange || getPageHref);
  const summary = (
    <span className="text-xs text-muted-foreground tabular-nums">
      Menampilkan {rangeStart}-{rangeEnd} dari {totalCount} {itemLabel}
    </span>
  );

  const controls = (
    <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-end">
      {canJumpDirect ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            commitPageJump(editingValue ?? String(safePage));
          }}
          className="flex items-center gap-1.5 text-xs text-muted-foreground"
        >
          {getPageHref && !onPageChange ? (
            <Link
              ref={jumpLinkRef}
              href={getPageHref(safePage)}
              prefetch={false}
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
            />
          ) : null}
          <label htmlFor={inputId} className="sr-only">
            Loncat ke halaman
          </label>
          <span aria-hidden="true">Hal</span>
          <input
            id={inputId}
            type="number"
            inputMode="numeric"
            min={1}
            max={safeTotalPages}
            aria-label="Loncat ke halaman"
            value={editingValue ?? String(safePage)}
            onFocus={(e) => {
              setEditingValue(String(safePage));
              e.currentTarget.select();
            }}
            onChange={(e) => setEditingValue(e.target.value)}
            onBlur={(e) => {
              if (editingValue !== null) {
                commitPageJump(e.currentTarget.value);
              }
            }}
            className="h-7 w-12 rounded-md border border-input bg-card px-1.5 text-center text-xs font-medium text-placeholder tabular-nums transition-colors focus:text-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
          />
          <span className="tabular-nums">/ {safeTotalPages}</span>
        </form>
      ) : null}

      <Pagination className="mx-0 w-auto">
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              disabled={safePage <= 1}
              href={onPageChange || !getPageHref ? undefined : getPageHref(Math.max(1, safePage - 1))}
              onClick={onPageChange ? () => onPageChange(Math.max(1, safePage - 1)) : undefined}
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
                  isActive={entry === safePage}
                  href={onPageChange || !getPageHref ? undefined : getPageHref(entry)}
                  onClick={onPageChange ? () => onPageChange(entry) : undefined}
                >
                  {entry}
                </PaginationLink>
              </PaginationItem>
            ),
          )}

          <PaginationItem>
            <PaginationNext
              disabled={safePage >= safeTotalPages}
              href={
                onPageChange || !getPageHref
                  ? undefined
                  : getPageHref(Math.min(safeTotalPages, safePage + 1))
              }
              onClick={
                onPageChange ? () => onPageChange(Math.min(safeTotalPages, safePage + 1)) : undefined
              }
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  );

  if (variant === 'inline') {
    return (
      <div
        data-slot="table-pagination-inline"
        className={cn(
          'flex flex-col items-center justify-between gap-3 pt-2 sm:flex-row',
          className,
        )}
      >
        {summary}
        {controls}
      </div>
    );
  }

  return (
    <TableCardFooter className={className}>
      {summary}
      {controls}
    </TableCardFooter>
  );
}

export {
  DataTablePagination,
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationPrevious,
  PaginationNext,
  PaginationEllipsis,
};
