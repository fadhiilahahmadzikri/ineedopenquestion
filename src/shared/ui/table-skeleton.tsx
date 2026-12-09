'use client';

import { Skeleton } from '@/shared/ui/skeleton';
import {
  Table,
  TableBody,
  TableCard,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';

interface TableSkeletonProps {
  columns?: number;
  rows?: number;
  ariaLabel?: string;
}

const DEFAULT_CELL_WIDTHS = ['w-28', 'w-44', 'w-20', 'w-24', 'w-16', 'w-32'] as const;

/** Structured Clerk-style TableCard shimmer skeleton for list dialogs and admin tables. */
export function TableSkeleton({
  columns = 5,
  rows = 6,
  ariaLabel = 'Memuat tabel data',
}: TableSkeletonProps) {
  return (
    <div role="status" aria-busy="true" aria-label={ariaLabel}>
      <TableCard>
        <Table>
          <TableHeader>
            <TableRow>
              {Array.from({ length: columns }).map((_, colIdx) => (
                <TableHead key={colIdx}>
                  <Skeleton
                    className={`h-3.5 ${colIdx === columns - 1 ? 'ml-auto w-14' : 'w-20'}`}
                  />
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: rows }).map((_, rowIdx) => (
              <TableRow key={rowIdx}>
                {Array.from({ length: columns }).map((_, colIdx) => {
                  const widthClass =
                    colIdx === columns - 1
                      ? 'ml-auto w-16'
                      : (DEFAULT_CELL_WIDTHS[(rowIdx + colIdx) % DEFAULT_CELL_WIDTHS.length] ??
                        'w-24');
                  return (
                    <TableCell key={colIdx}>
                      <Skeleton className={`h-4 ${widthClass}`} />
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>
    </div>
  );
}
