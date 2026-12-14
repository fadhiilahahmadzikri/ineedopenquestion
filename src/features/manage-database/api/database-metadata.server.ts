import 'server-only';
import { sql } from 'drizzle-orm';
import { getDb } from '@/shared/lib/db';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import type { DbColumnMeta, DbTableMeta, DbTableSummary } from './contracts';

interface AllowedTablePolicy {
  readOnly: boolean;
  supportsStorageCleanup: boolean;
}

export const DB_SAFE_IDENTIFIER_RE = /^[a-z_][a-z0-9_]*$/;

const ALLOWED_TABLE_POLICIES: Record<string, AllowedTablePolicy> = {
  interviews: { readOnly: false, supportsStorageCleanup: true },
  interview_sessions: { readOnly: false, supportsStorageCleanup: true },
  answers: { readOnly: false, supportsStorageCleanup: true },
  session_events: { readOnly: false, supportsStorageCleanup: false },
  archive_destinations: { readOnly: false, supportsStorageCleanup: false },
  archive_batches: { readOnly: false, supportsStorageCleanup: false },
  interview_archive_destinations: { readOnly: false, supportsStorageCleanup: false },
  answer_destination_backups: { readOnly: false, supportsStorageCleanup: false },
  db_backup_runs: { readOnly: false, supportsStorageCleanup: false },
  groq_usage_ledger: { readOnly: false, supportsStorageCleanup: false },
  groq_budget_state: { readOnly: false, supportsStorageCleanup: false },
  groq_transcription_cache: { readOnly: false, supportsStorageCleanup: false },
  storage_settings: { readOnly: false, supportsStorageCleanup: false },
  stt_connectors: { readOnly: false, supportsStorageCleanup: false },
  tenant_stt_settings: { readOnly: false, supportsStorageCleanup: false },
  workspaces: { readOnly: false, supportsStorageCleanup: false },
  social_links: { readOnly: false, supportsStorageCleanup: false },
  keepalive: { readOnly: false, supportsStorageCleanup: false },
  app_admins: { readOnly: false, supportsStorageCleanup: false },
  _sql_migrations: { readOnly: true, supportsStorageCleanup: false },
};

export function resolveAllowedTablePolicy(tableName: string): AllowedTablePolicy | null {
  if (!DB_SAFE_IDENTIFIER_RE.test(tableName)) return null;
  return Object.hasOwn(ALLOWED_TABLE_POLICIES, tableName)
    ? ALLOWED_TABLE_POLICIES[tableName]!
    : null;
}

export async function listAllowedDatabaseTablesUseCase(): Promise<
  Result<DbTableSummary[], AppError>
> {
  const db = getDb();
  const rows = await db.execute(sql`
    select
      relname as table_name,
      pg_total_relation_size(relid)::bigint as total_bytes,
      greatest(n_live_tup, 0)::bigint as row_estimate
    from pg_stat_user_tables
    where schemaname = 'public'
    order by pg_total_relation_size(relid) desc, relname asc
  `);

  const tables: DbTableSummary[] = [];
  for (const raw of rows) {
    const row = raw as {
      table_name?: string;
      total_bytes?: string | number;
      row_estimate?: string | number;
    };
    const name = String(row.table_name ?? '');
    const policy = resolveAllowedTablePolicy(name);
    if (!policy) continue;
    tables.push({
      name,
      totalBytes: Number(row.total_bytes ?? 0),
      rowEstimate: Number(row.row_estimate ?? 0),
      readOnly: policy.readOnly,
      supportsStorageCleanup: policy.supportsStorageCleanup,
    });
  }

  return ok(tables);
}

export async function getLiveTableMeta(tableName: string): Promise<Result<DbTableMeta, AppError>> {
  const policy = resolveAllowedTablePolicy(tableName);
  if (!policy) {
    return err(
      appError(
        ERROR_CODES.VALIDATION_ERROR,
        `Tabel "${tableName}" tidak terdaftar atau tidak diizinkan.`,
        400,
      ),
    );
  }

  const db = getDb();
  const [statRows, columnRows, pkRows, enumRows, cascadeRows] = await Promise.all([
    db.execute(sql`
      select
        pg_total_relation_size(relid)::bigint as total_bytes,
        greatest(n_live_tup, 0)::bigint as row_estimate
      from pg_stat_user_tables
      where schemaname = 'public' and relname = ${tableName}
      limit 1
    `),
    db.execute(sql`
      select
        column_name,
        data_type,
        udt_name,
        is_nullable,
        column_default,
        is_identity,
        is_generated
      from information_schema.columns
      where table_schema = 'public' and table_name = ${tableName}
      order by ordinal_position asc
    `),
    db.execute(sql`
      select kcu.column_name
      from information_schema.table_constraints tc
      join information_schema.key_column_usage kcu
        on tc.constraint_name = kcu.constraint_name
       and tc.table_schema = kcu.table_schema
      where tc.table_schema = 'public'
        and tc.table_name = ${tableName}
        and tc.constraint_type = 'PRIMARY KEY'
      order by kcu.ordinal_position asc
    `),
    db.execute(sql`
      select t.typname as enum_name, e.enumlabel as enum_label
      from pg_type t
      join pg_enum e on t.oid = e.enumtypid
      join pg_namespace n on t.typnamespace = n.oid
      where n.nspname = 'public'
      order by t.typname asc, e.enumsortorder asc
    `),
    db.execute(sql`
      select distinct tc.table_name as child_table
      from information_schema.referential_constraints rc
      join information_schema.table_constraints tc
        on rc.constraint_name = tc.constraint_name
       and rc.constraint_schema = tc.table_schema
      join information_schema.constraint_column_usage ccu
        on rc.unique_constraint_name = ccu.constraint_name
       and rc.unique_constraint_schema = ccu.constraint_schema
      where tc.table_schema = 'public'
        and ccu.table_name = ${tableName}
        and rc.delete_rule = 'CASCADE'
      order by tc.table_name asc
    `),
  ]);

  if (columnRows.length === 0) {
    return err(
      appError(ERROR_CODES.VALIDATION_ERROR, `Tabel "${tableName}" tidak ditemukan di database.`, 404),
    );
  }

  const pkSet = new Set(
    pkRows.map((r) => String((r as { column_name?: string }).column_name ?? '')).filter(Boolean),
  );
  const enumsMap = new Map<string, string[]>();
  for (const rawEnum of enumRows) {
    const r = rawEnum as { enum_name?: string; enum_label?: string };
    const enumName = String(r.enum_name ?? '');
    const enumLabel = String(r.enum_label ?? '');
    if (!enumName || !enumLabel) continue;
    const arr = enumsMap.get(enumName) ?? [];
    arr.push(enumLabel);
    enumsMap.set(enumName, arr);
  }

  const columns: DbColumnMeta[] = columnRows.map((raw) => {
    const r = raw as {
      column_name?: string;
      data_type?: string;
      udt_name?: string;
      is_nullable?: string;
      column_default?: string | null;
      is_identity?: string;
      is_generated?: string;
    };
    const name = String(r.column_name ?? '');
    const dataType = String(r.data_type ?? 'text');
    const udtName = String(r.udt_name ?? 'text');
    const defaultExpr = r.column_default ? String(r.column_default) : null;
    return {
      name,
      dataType,
      udtName,
      isNullable: r.is_nullable === 'YES',
      hasDefault: defaultExpr !== null,
      defaultExpr,
      isIdentity: r.is_identity === 'YES',
      isGenerated: r.is_generated === 'ALWAYS',
      isPrimaryKey: pkSet.has(name),
      enumValues: dataType === 'USER-DEFINED' ? (enumsMap.get(udtName) ?? null) : null,
    };
  });

  const statRow = statRows[0] as
    | { total_bytes?: string | number; row_estimate?: string | number }
    | undefined;

  return ok({
    name: tableName,
    totalBytes: Number(statRow?.total_bytes ?? 0),
    rowEstimate: Number(statRow?.row_estimate ?? 0),
    readOnly: policy.readOnly,
    supportsStorageCleanup: policy.supportsStorageCleanup,
    primaryKeys: [...pkSet],
    columns,
    cascadeChildren: cascadeRows
      .map((r) => String((r as { child_table?: string }).child_table ?? ''))
      .filter(Boolean),
  });
}

export function mapPostgresErrorToAppError(error: unknown, fallbackMessage: string): AppError {
  const errObj = error as { code?: string; detail?: string; constraint?: string; message?: string };
  const pgCode = errObj?.code;
  const detail = errObj?.detail || errObj?.constraint || errObj?.message || '';

  if (pgCode === '23505') {
    return appError(
      ERROR_CODES.CONFLICT,
      `Data duplikat melanggar constraint unik${detail ? `: ${detail}` : '.'}`,
      409,
    );
  }
  if (pgCode === '23503') {
    return appError(
      ERROR_CODES.CONFLICT,
      `Operasi ditolak karena referensi foreign key masih terpakai${detail ? `: ${detail}` : '.'}`,
      409,
    );
  }
  if (pgCode === '23514') {
    return appError(
      ERROR_CODES.VALIDATION_ERROR,
      `Nilai kolom melanggar check constraint database${detail ? `: ${detail}` : '.'}`,
      422,
    );
  }
  if (pgCode === '23502' || pgCode === '22P02' || pgCode === '22007' || pgCode === '22003') {
    return appError(
      ERROR_CODES.VALIDATION_ERROR,
      `Format atau nilai kolom tidak sesuai tipe PostgreSQL${detail ? `: ${detail}` : '.'}`,
      400,
    );
  }

  return appError(
    ERROR_CODES.INTERNAL_ERROR,
    errObj?.message ? `${fallbackMessage}: ${errObj.message}` : fallbackMessage,
    500,
  );
}
