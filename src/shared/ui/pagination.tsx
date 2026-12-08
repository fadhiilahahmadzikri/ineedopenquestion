import * as React from 'react';
import Link from 'next/link';
import { ChevronLeftIcon, ChevronRightIcon, MoreHorizontalIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { buttonVariants } from '@/shared/ui/button';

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

export {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationPrevious,
  PaginationNext,
  PaginationEllipsis,
};
