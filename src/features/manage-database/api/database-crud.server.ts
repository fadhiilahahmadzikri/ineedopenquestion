import 'server-only';
import { sql, type SQL } from 'drizzle-orm';
import {
  listAudioPathsForAnswerIds,
  listAudioPathsForInterview,
  listAudioPathsForSession,
} from '@/entities/answer/server';
import {
  findSessionSelfieRecord,
  listSelfiesForInterview,
} from '@/entities/session/server';
import { removeObjectsAcrossProviders, type StorageObjectRef } from '@/shared/api/server';
import { getDb } from '@/shared/lib/db';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { serverLogger } from '@/shared/lib/logger';
import { err, ok, type Result } from '@/shared/lib/result';
import type {
  DbBulkDeleteResponse,
  DbMutationResponse,
  DbPkRecord,
  DbTableMeta,
  DbTableRowsResponse,
} from './contracts';
import {
  getLiveTableMeta,
  mapPostgresErrorToAppError,
} from './database-metadata.server';
import {
  bindColumnValueSql,
  buildPrimaryKeyWhereClause,
  qualifiedPublicTable,
  quotedIdent,
  serializeDbRow,
} from './database-values.server';

const PREFERRED_DESC_ORDER_COLUMNS = [
  'created_at',
  'finished_at',
  'occurred_at',
  'started_at',
  'updated_at',
  'applied_at',
  'last_accessed_at',
  'last_ping_at',
] as const;

function buildDefaultOrderClause(meta: DbTableMeta): SQL {
  const colNames = new Set(meta.columns.map((c) => c.name));
  for (const candidate of PREFERRED_DESC_ORDER_COLUMNS) {
    if (colNames.has(candidate)) {
      return sql`order by ${quotedIdent(candidate)} desc nulls last`;
    }
  }
  if (meta.primaryKeys.length > 0) {
    return sql`order by ${sql.join(meta.primaryKeys.map((pk) => sql`${quotedIdent(pk)} asc`), sql`, `)}`;
  }
  return sql``;
}

export async function listDatabaseTableRowsUseCase(input: {
  table: string;
  page: number;
  pageSize: number;
  query?: string;
}): Promise<Result<DbTableRowsResponse, AppError>> {
  const metaRes = await getLiveTableMeta(input.table);
  if (!metaRes.ok) return metaRes;
  const meta = metaRes.value;

  const page = Math.max(1, Math.floor(input.page));
  const pageSize = Math.min(100, Math.max(10, Math.floor(input.pageSize)));
  const offset = (page - 1) * pageSize;
  const search = input.query?.trim() ?? '';

  const tableSql = qualifiedPublicTable(meta.name);
  const whereClause =
    search.length > 0
      ? sql`where (${sql.join(
          meta.columns.map((c) => sql`coalesce(${quotedIdent(c.name)}::text, '') ilike ${`%${search}%`}`),
          sql` or `,
        )})`
      : sql``;

  const orderClause = buildDefaultOrderClause(meta);
  const db = getDb();

  try {
    const [countRows, rawRows] = await Promise.all([
      db.execute(sql`select count(*)::int as total_count from ${tableSql} ${whereClause}`),
      db.execute(
        sql`select * from ${tableSql} ${whereClause} ${orderClause} limit ${pageSize} offset ${offset}`,
      ),
    ]);

    const totalCount = Number((countRows[0] as { total_count?: number } | undefined)?.total_count ?? 0);
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

    return ok({
      table: meta,
      rows: rawRows.map((row) => serializeDbRow(row as Record<string, unknown>)),
      totalCount,
      page: Math.min(page, totalPages),
      pageSize,
      totalPages,
    });
  } catch (error) {
    return err(mapPostgresErrorToAppError(error, `Gagal membaca tabel "${meta.name}"`));
  }
}

export async function insertDatabaseRowUseCase(input: {
  table: string;
  values: Record<string, unknown>;
}): Promise<Result<DbMutationResponse, AppError>> {
  const metaRes = await getLiveTableMeta(input.table);
  if (!metaRes.ok) return metaRes;
  const meta = metaRes.value;
  if (meta.readOnly) {
    return err(appError(ERROR_CODES.FORBIDDEN, `Tabel "${meta.name}" bersifat read-only.`, 403));
  }

  const colMap = new Map(meta.columns.map((c) => [c.name, c]));
  const colNames: SQL[] = [];
  const colValues: SQL[] = [];

  for (const [colName, rawVal] of Object.entries(input.values)) {
    const colMeta = colMap.get(colName);
    if (!colMeta) {
      return err(
        appError(ERROR_CODES.VALIDATION_ERROR, `Kolom "${colName}" tidak ada pada "${meta.name}".`, 400),
      );
    }
    if (colMeta.isIdentity || colMeta.isGenerated) continue;
    if (rawVal === undefined) continue;

    const bound = bindColumnValueSql(colMeta, rawVal);
    if (!bound.ok) return bound;
    colNames.push(quotedIdent(colName));
    colValues.push(bound.value);
  }

  const tableSql = qualifiedPublicTable(meta.name);
  const db = getDb();

  try {
    const inserted =
      colNames.length === 0
        ? await db.execute(sql`insert into ${tableSql} default values returning *`)
        : await db.execute(
            sql`insert into ${tableSql} (${sql.join(colNames, sql`, `)}) values (${sql.join(colValues, sql`, `)}) returning *`,
          );

    const row = inserted[0] as Record<string, unknown> | undefined;
    if (!row) {
      return err(appError(ERROR_CODES.INTERNAL_ERROR, 'Insert tidak mengembalikan baris baru.', 500));
    }
    serverLogger.info('Admin inserted database row', { table: meta.name });
    return ok({ row: serializeDbRow(row) });
  } catch (error) {
    return err(mapPostgresErrorToAppError(error, `Gagal menambah baris di "${meta.name}"`));
  }
}

export async function updateDatabaseRowUseCase(input: {
  table: string;
  primaryKey: DbPkRecord;
  values: Record<string, unknown>;
}): Promise<Result<DbMutationResponse, AppError>> {
  const metaRes = await getLiveTableMeta(input.table);
  if (!metaRes.ok) return metaRes;
  const meta = metaRes.value;
  if (meta.readOnly) {
    return err(appError(ERROR_CODES.FORBIDDEN, `Tabel "${meta.name}" bersifat read-only.`, 403));
  }

  const whereRes = buildPrimaryKeyWhereClause(meta, input.primaryKey);
  if (!whereRes.ok) return whereRes;

  const colMap = new Map(meta.columns.map((c) => [c.name, c]));
  const assignments: SQL[] = [];

  for (const [colName, rawVal] of Object.entries(input.values)) {
    const colMeta = colMap.get(colName);
    if (!colMeta) {
      return err(
        appError(ERROR_CODES.VALIDATION_ERROR, `Kolom "${colName}" tidak ada pada "${meta.name}".`, 400),
      );
    }
    if (colMeta.isIdentity || colMeta.isGenerated) continue;
    if (rawVal === undefined) continue;

    const bound = bindColumnValueSql(colMeta, rawVal);
    if (!bound.ok) return bound;
    assignments.push(sql`${quotedIdent(colName)} = ${bound.value}`);
  }

  if (assignments.length === 0) {
    return err(
      appError(
        ERROR_CODES.VALIDATION_ERROR,
        'Tidak ada kolom yang dapat diperbarui pada permintaan ini.',
        400,
      ),
    );
  }

  const tableSql = qualifiedPublicTable(meta.name);
  const db = getDb();

  try {
    const updated = await db.execute(
      sql`update ${tableSql} set ${sql.join(assignments, sql`, `)} where ${whereRes.value} returning *`,
    );
    const row = updated[0] as Record<string, unknown> | undefined;
    if (!row) {
      return err(appError(ERROR_CODES.VALIDATION_ERROR, 'Baris yang dimaksud tidak ditemukan.', 404));
    }
    serverLogger.info('Admin updated database row', { table: meta.name });
    return ok({ row: serializeDbRow(row) });
  } catch (error) {
    return err(mapPostgresErrorToAppError(error, `Gagal memperbarui baris di "${meta.name}"`));
  }
}

async function collectRelatedStorageObjectsForRows(
  tableName: string,
  primaryKeys: DbPkRecord[],
): Promise<StorageObjectRef[]> {
  const ids = primaryKeys
    .map((pk) => pk.id)
    .filter((v): v is string => typeof v === 'string' && v.length > 0);
  if (ids.length === 0) return [];

  const deduped = new Map<string, StorageObjectRef>();
  const addRef = (ref: StorageObjectRef) => {
    deduped.set(`${ref.provider}:${ref.kind}:${ref.key}`, ref);
  };

  if (tableName === 'interviews') {
    for (const interviewId of ids) {
      const [audioRefs, selfieRefs] = await Promise.all([
        listAudioPathsForInterview(interviewId),
        listSelfiesForInterview(interviewId),
      ]);
      for (const a of audioRefs) addRef({ provider: a.provider, kind: 'audio', key: a.key });
      for (const s of selfieRefs) addRef({ provider: s.provider, kind: 'image', key: s.key });
    }
  } else if (tableName === 'interview_sessions') {
    for (const sessionId of ids) {
      const [audioRefs, selfieRow] = await Promise.all([
        listAudioPathsForSession(sessionId),
        findSessionSelfieRecord(sessionId),
      ]);
      for (const a of audioRefs) addRef({ provider: a.provider, kind: 'audio', key: a.key });
      if (selfieRow?.selfiePath && selfieRow.selfieStorageProvider) {
        addRef({
          provider: selfieRow.selfieStorageProvider,
          kind: 'image',
          key: selfieRow.selfiePath,
        });
      }
    }
  } else if (tableName === 'answers') {
    const audioRefs = await listAudioPathsForAnswerIds(ids);
    for (const a of audioRefs) addRef({ provider: a.provider, kind: 'audio', key: a.key });
  }

  return Array.from(deduped.values());
}

export async function bulkDeleteDatabaseRowsUseCase(input: {
  table: string;
  primaryKeys: DbPkRecord[];
  deleteRelatedStorage: boolean;
  adminUserId: string;
}): Promise<Result<DbBulkDeleteResponse, AppError>> {
  const metaRes = await getLiveTableMeta(input.table);
  if (!metaRes.ok) return metaRes;
  const meta = metaRes.value;
  if (meta.readOnly) {
    return err(appError(ERROR_CODES.FORBIDDEN, `Tabel "${meta.name}" bersifat read-only.`, 403));
  }

  if (meta.name === 'app_admins') {
    const targetUserIds = input.primaryKeys
      .map((pk) => pk.user_id)
      .filter((v): v is string => typeof v === 'string');
    if (targetUserIds.includes(input.adminUserId)) {
      return err(
        appError(
          ERROR_CODES.CONFLICT,
          'Anda tidak dapat menghapus akun admin Anda sendiri yang sedang login.',
          409,
        ),
      );
    }
  }

  const whereClauses: SQL[] = [];
  for (const pk of input.primaryKeys) {
    const w = buildPrimaryKeyWhereClause(meta, pk);
    if (!w.ok) return w;
    whereClauses.push(sql`(${w.value})`);
  }

  let deletedStorageFiles = 0;
  if (input.deleteRelatedStorage && meta.supportsStorageCleanup) {
    const storageRefs = await collectRelatedStorageObjectsForRows(meta.name, input.primaryKeys);
    if (storageRefs.length > 0) {
      const rmRes = await removeObjectsAcrossProviders(storageRefs);
      if (rmRes.failed.length > 0) {
        return err(rmRes.failed[0]!.error);
      }
      deletedStorageFiles = rmRes.deletedCount;
    }
  }

  const tableSql = qualifiedPublicTable(meta.name);
  const combinedWhere = sql.join(whereClauses, sql` or `);
  const db = getDb();

  try {
    const deletedCount = await db.transaction(async (tx) => {
      if (meta.name === 'app_admins') {
        const totalRows = await tx.execute(sql`select count(*)::int as total from "public"."app_admins"`);
        const totalAdmins = Number((totalRows[0] as { total?: number } | undefined)?.total ?? 0);
        const matchRows = await tx.execute(
          sql`select count(*)::int as matched from "public"."app_admins" where ${combinedWhere}`,
        );
        const matchedAdmins = Number(
          (matchRows[0] as { matched?: number } | undefined)?.matched ?? 0,
        );
        if (totalAdmins - matchedAdmins < 1) {
          throw appError(
            ERROR_CODES.CONFLICT,
            'Minimal satu akun admin harus tetap dipertahankan di app_admins.',
            409,
          );
        }
      }

      const deleted = await tx.execute(sql`delete from ${tableSql} where ${combinedWhere} returning 1`);
      return deleted.length;
    });

    serverLogger.info('Admin bulk deleted database rows', {
      table: meta.name,
      deletedCount,
      deletedStorageFiles,
    });

    return ok({
      table: meta.name,
      deletedCount,
      deletedStorageFiles,
    });
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && 'status' in error && 'message' in error) {
      const maybeAppError = error as AppError;
      if (typeof maybeAppError.status === 'number') {
        return err(maybeAppError);
      }
    }
    return err(mapPostgresErrorToAppError(error, `Gagal menghapus baris di "${meta.name}"`));
  }
}
