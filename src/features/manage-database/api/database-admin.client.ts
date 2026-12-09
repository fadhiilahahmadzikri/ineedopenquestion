import { z } from 'zod';
import { fetchJson } from '@/shared/api';
import { API_ROUTES } from '@/shared/config';
import type {
  DbBulkDeleteResponse,
  DbMutationResponse,
  DbPkRecord,
  DbTableRowsResponse,
  DbTableSummary,
} from './contracts';

const dbColumnMetaSchema = z.object({
  name: z.string(),
  dataType: z.string(),
  udtName: z.string(),
  isNullable: z.boolean(),
  hasDefault: z.boolean(),
  defaultExpr: z.string().nullable(),
  isIdentity: z.boolean(),
  isGenerated: z.boolean(),
  isPrimaryKey: z.boolean(),
  enumValues: z.array(z.string()).nullable(),
});

const dbTableSummarySchema = z.object({
  name: z.string(),
  totalBytes: z.number(),
  rowEstimate: z.number(),
  readOnly: z.boolean(),
  supportsStorageCleanup: z.boolean(),
});

const dbTableMetaSchema = dbTableSummarySchema.extend({
  primaryKeys: z.array(z.string()),
  columns: z.array(dbColumnMetaSchema),
  cascadeChildren: z.array(z.string()),
});

const tablesResponseSchema: z.ZodType<{ tables: DbTableSummary[] }> = z.object({
  tables: z.array(dbTableSummarySchema),
});

const tableRowsResponseSchema: z.ZodType<DbTableRowsResponse> = z.object({
  table: dbTableMetaSchema,
  rows: z.array(z.record(z.string(), z.unknown())),
  totalCount: z.number(),
  page: z.number(),
  pageSize: z.number(),
  totalPages: z.number(),
});

const mutationResponseSchema: z.ZodType<DbMutationResponse> = z.object({
  row: z.record(z.string(), z.unknown()),
});

const bulkDeleteResponseSchema: z.ZodType<DbBulkDeleteResponse> = z.object({
  table: z.string(),
  deletedCount: z.number(),
  deletedStorageFiles: z.number(),
});

export function fetchDatabaseTablesClient(): Promise<{ tables: DbTableSummary[] }> {
  return fetchJson(API_ROUTES.ADMIN_DATABASE_TABLES, tablesResponseSchema);
}

export function fetchDatabaseTableRowsClient(input: {
  table: string;
  page?: number;
  pageSize?: number;
  query?: string;
}): Promise<DbTableRowsResponse> {
  const qs = new URLSearchParams();
  qs.set('page', String(input.page ?? 1));
  qs.set('pageSize', String(input.pageSize ?? 25));
  if (input.query?.trim()) {
    qs.set('q', input.query.trim());
  }
  return fetchJson(
    `${API_ROUTES.ADMIN_DATABASE_TABLE_ROWS(input.table)}?${qs.toString()}`,
    tableRowsResponseSchema,
  );
}

export function insertDatabaseRowClient(input: {
  table: string;
  values: Record<string, unknown>;
}): Promise<DbMutationResponse> {
  return fetchJson(API_ROUTES.ADMIN_DATABASE_TABLE_ROWS(input.table), mutationResponseSchema, {
    method: 'POST',
    body: JSON.stringify({ values: input.values }),
  });
}

export function updateDatabaseRowClient(input: {
  table: string;
  primaryKey: DbPkRecord;
  values: Record<string, unknown>;
}): Promise<DbMutationResponse> {
  return fetchJson(API_ROUTES.ADMIN_DATABASE_TABLE_ROWS(input.table), mutationResponseSchema, {
    method: 'PATCH',
    body: JSON.stringify({ primaryKey: input.primaryKey, values: input.values }),
  });
}

export function bulkDeleteDatabaseRowsClient(input: {
  table: string;
  primaryKeys: DbPkRecord[];
  deleteRelatedStorage: boolean;
}): Promise<DbBulkDeleteResponse> {
  return fetchJson(API_ROUTES.ADMIN_DATABASE_TABLE_DELETE(input.table), bulkDeleteResponseSchema, {
    method: 'POST',
    body: JSON.stringify({
      primaryKeys: input.primaryKeys,
      deleteRelatedStorage: input.deleteRelatedStorage,
    }),
  });
}
