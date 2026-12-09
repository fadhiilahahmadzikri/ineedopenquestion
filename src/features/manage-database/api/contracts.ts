import { z } from 'zod';

export type DbPkValue = string | number;
export type DbPkRecord = Record<string, DbPkValue>;
export type DbRowRecord = Record<string, unknown>;

export interface DbColumnMeta {
  name: string;
  dataType: string;
  udtName: string;
  isNullable: boolean;
  hasDefault: boolean;
  defaultExpr: string | null;
  isIdentity: boolean;
  isGenerated: boolean;
  isPrimaryKey: boolean;
  enumValues: string[] | null;
}

export interface DbTableSummary {
  name: string;
  totalBytes: number;
  rowEstimate: number;
  readOnly: boolean;
  supportsStorageCleanup: boolean;
}

export interface DbTableMeta extends DbTableSummary {
  primaryKeys: string[];
  columns: DbColumnMeta[];
  cascadeChildren: string[];
}

export interface DbTableRowsResponse {
  table: DbTableMeta;
  rows: DbRowRecord[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

const pkValueSchema = z.union([z.string().min(1).max(512), z.number().int()]);

export const dbPrimaryKeyRecordSchema = z
  .record(z.string().min(1).max(64), pkValueSchema)
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'Primary key baris wajib diisi.',
  });

export const insertDbRowSchema = z.strictObject({
  values: z.record(z.string().min(1).max(64), z.unknown()),
});

export const updateDbRowSchema = z.strictObject({
  primaryKey: dbPrimaryKeyRecordSchema,
  values: z
    .record(z.string().min(1).max(64), z.unknown())
    .refine((obj) => Object.keys(obj).length > 0, {
      message: 'Minimal satu kolom harus diperbarui.',
    }),
});

export const bulkDeleteDbRowsSchema = z.strictObject({
  primaryKeys: z.array(dbPrimaryKeyRecordSchema).min(1).max(200),
  deleteRelatedStorage: z.boolean().optional().default(true),
});

export interface DbMutationResponse {
  row: DbRowRecord;
}

export interface DbBulkDeleteResponse {
  table: string;
  deletedCount: number;
  deletedStorageFiles: number;
}
