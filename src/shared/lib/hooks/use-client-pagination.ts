'use client';

import { useMemo, useState } from 'react';
import {
  createPaginatedRowModel,
  rowPaginationFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type PaginationState,
} from '@tanstack/react-table';
import { ADMIN_TABLE_DEFAULT_PAGE_SIZE } from '@/shared/config';

const clientPaginationFeatures = tableFeatures({
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
});

type PaginationRow<T> = {
  item: T;
};

export interface ClientPaginationController<T> {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  startIndex: number;
  visibleItems: T[];
  setPage: (nextPage: number) => void;
  resetPage: () => void;
}

/**
 * Reusable TanStack Table v9 client-side pagination controller using `rowPaginationFeature`
 * and `createPaginatedRowModel`, auto-clamping pageIndex when item counts shrink.
 */
export function useClientPagination<T>(
  items: readonly T[],
  options?: { pageSize?: number },
): ClientPaginationController<T> {
  const targetPageSize = Math.max(1, options?.pageSize ?? ADMIN_TABLE_DEFAULT_PAGE_SIZE);
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: targetPageSize,
  });

  const totalCount = items.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / targetPageSize));
  const safePageIndex = Math.min(Math.max(0, pagination.pageIndex), totalPages - 1);

  const controlledPagination = useMemo<PaginationState>(
    () => ({
      pageIndex: safePageIndex,
      pageSize: targetPageSize,
    }),
    [safePageIndex, targetPageSize],
  );

  const wrappedRows = useMemo<PaginationRow<T>[]>(
    () => items.map((item) => ({ item })),
    [items],
  );
  const columns = useMemo<ColumnDef<typeof clientPaginationFeatures, PaginationRow<T>>[]>(
    () => [],
    [],
  );

  const table = useTable({
    features: clientPaginationFeatures,
    columns,
    data: wrappedRows,
    state: { pagination: controlledPagination },
    onPaginationChange: setPagination,
  });

  const visibleItems = table.getRowModel().rows.map((row) => row.original.item);
  const startIndex = safePageIndex * targetPageSize;

  return {
    page: safePageIndex + 1,
    pageSize: targetPageSize,
    totalCount,
    totalPages: Math.max(1, table.getPageCount()),
    startIndex,
    visibleItems,
    setPage: (nextPage: number) => {
      const clampedIndex = Math.min(Math.max(0, nextPage - 1), totalPages - 1);
      table.setPageIndex(clampedIndex);
    },
    resetPage: () => {
      table.setPageIndex(0);
    },
  };
}
