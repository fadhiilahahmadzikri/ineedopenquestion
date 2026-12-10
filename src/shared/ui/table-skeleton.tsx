'use client';

import { Skeleton } from '@/shared/ui/skeleton';
import {
  Table,
  TableBody,
  TableCard,
  TableCardFooter,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';

interface TableSkeletonProps {
  columns?: number;
  rows?: number;
  mobileVisibleColumns?: readonly number[];
  hasFooter?: boolean;
  ariaLabel?: string;
}

const DEFAULT_CELL_WIDTHS = ['w-28', 'w-44', 'w-20', 'w-24', 'w-16', 'w-32'] as const;

/** Structured Clerk-style TableCard shimmer skeleton with mobile column collapse. */
export function TableSkeleton({
  columns = 5,
  rows = 6,
  mobileVisibleColumns,
  hasFooter = false,
  ariaLabel = 'Memuat tabel data',
}: TableSkeletonProps) {
  const mobileVisibleSet = mobileVisibleColumns
    ? new Set(mobileVisibleColumns)
    : new Set([0, columns - 1]);

  return (
    <div role="status" aria-busy="true" aria-label={ariaLabel}>
      <TableCard>
        <Table>
          <TableHeader>
            <TableRow>
              {Array.from({ length: columns }).map((_, colIdx) => {
                const hiddenMobile = columns > 2 && !mobileVisibleSet.has(colIdx);
                return (
                  <TableHead key={colIdx} className={hiddenMobile ? 'hidden sm:table-cell' : ''}>
                    <Skeleton
                      className={`h-3.5 ${colIdx === columns - 1 ? 'ml-auto w-14' : 'w-20'}`}
                    />
                  </TableHead>
                );
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: rows }).map((_, rowIdx) => (
              <TableRow key={rowIdx}>
                {Array.from({ length: columns }).map((_, colIdx) => {
                  const hiddenMobile = columns > 2 && !mobileVisibleSet.has(colIdx);
                  const widthClass =
                    colIdx === columns - 1
                      ? 'ml-auto w-14'
                      : (DEFAULT_CELL_WIDTHS[(rowIdx + colIdx) % DEFAULT_CELL_WIDTHS.length] ??
                        'w-24');
                  return (
                    <TableCell key={colIdx} className={hiddenMobile ? 'hidden sm:table-cell' : ''}>
                      {colIdx === 0 && hiddenMobile === false ? (
                        <div className="space-y-1.5">
                          <Skeleton className={`h-4 ${widthClass}`} />
                          <div className="flex items-center gap-1.5 sm:hidden">
                            <Skeleton className="h-5 w-16 rounded-md" />
                            <Skeleton className="h-5 w-14 rounded-md" />
                          </div>
                        </div>
                      ) : (
                        <Skeleton className={`h-4 ${widthClass}`} />
                      )}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {hasFooter ? (
          <TableCardFooter className="sm:px-5">
            <Skeleton className="h-4 w-44" />
            <div className="flex items-center gap-1.5">
              <Skeleton className="size-8 rounded-lg" />
              <Skeleton className="size-8 rounded-lg" />
              <Skeleton className="size-8 rounded-lg" />
            </div>
          </TableCardFooter>
        ) : null}
      </TableCard>
    </div>
  );
}
