import 'server-only';
import { sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import type { DbColumnMeta, DbPkRecord, DbRowRecord, DbTableMeta } from './contracts';
import { DB_SAFE_IDENTIFIER_RE } from './database-metadata.server';

const uuidSchema = z.uuid();

export function quotedIdent(name: string): SQL {
  if (!DB_SAFE_IDENTIFIER_RE.test(name)) {
    throw new Error(`Unsafe SQL identifier: ${name}`);
  }
  return sql.raw(`"${name}"`);
}

export function qualifiedPublicTable(tableName: string): SQL {
  return sql.raw(`"public"."${tableName}"`);
}

export function bindColumnValueSql(
  col: DbColumnMeta,
  rawValue: unknown,
): Result<SQL, AppError> {
  if (rawValue === null) {
    if (!col.isNullable) {
      return err(
        appError(ERROR_CODES.VALIDATION_ERROR, `Kolom "${col.name}" tidak boleh kosong (NULL).`, 400),
      );
    }
    return ok(sql`null`);
  }

  if (col.dataType === 'USER-DEFINED' && col.enumValues) {
    const str = String(rawValue);
    if (!col.enumValues.includes(str)) {
      return err(
        appError(
          ERROR_CODES.VALIDATION_ERROR,
          `Nilai "${str}" untuk "${col.name}" harus salah satu dari: ${col.enumValues.join(', ')}.`,
          422,
        ),
      );
    }
    if (!DB_SAFE_IDENTIFIER_RE.test(col.udtName)) {
      return err(appError(ERROR_CODES.INTERNAL_ERROR, `Tipe enum "${col.udtName}" tidak valid.`, 500));
    }
    return ok(sql`${str}::${sql.raw(`"public"."${col.udtName}"`)}`);
  }

  switch (col.udtName) {
    case 'uuid': {
      const parsed = uuidSchema.safeParse(typeof rawValue === 'string' ? rawValue.trim() : rawValue);
      if (!parsed.success) {
        return err(
          appError(ERROR_CODES.VALIDATION_ERROR, `Kolom "${col.name}" harus berupa UUID valid.`, 400),
        );
      }
      return ok(sql`${parsed.data}::uuid`);
    }
    case '_uuid': {
      let items: unknown[];
      if (Array.isArray(rawValue)) {
        items = rawValue;
      } else if (typeof rawValue === 'string') {
        try {
          const parsedJson = JSON.parse(rawValue);
          if (!Array.isArray(parsedJson)) throw new Error('not array');
          items = parsedJson;
        } catch {
          return err(
            appError(
              ERROR_CODES.VALIDATION_ERROR,
              `Kolom "${col.name}" harus berupa array UUID JSON yang valid.`,
              400,
            ),
          );
        }
      } else {
        return err(
          appError(ERROR_CODES.VALIDATION_ERROR, `Kolom "${col.name}" harus berupa array UUID.`, 400),
        );
      }
      const checked: string[] = [];
      for (const item of items) {
        const res = uuidSchema.safeParse(typeof item === 'string' ? item.trim() : item);
        if (!res.success) {
          return err(
            appError(
              ERROR_CODES.VALIDATION_ERROR,
              `Elemen array pada "${col.name}" harus berupa UUID valid.`,
              400,
            ),
          );
        }
        checked.push(res.data);
      }
      if (checked.length === 0) return ok(sql`ARRAY[]::uuid[]`);
      return ok(sql`ARRAY[${sql.join(checked.map((id) => sql`${id}::uuid`), sql`, `)}]::uuid[]`);
    }
    case 'jsonb': {
      let normalized: unknown = rawValue;
      if (typeof rawValue === 'string') {
        try {
          normalized = JSON.parse(rawValue);
        } catch {
          return err(
            appError(ERROR_CODES.VALIDATION_ERROR, `Kolom "${col.name}" bukan JSON yang valid.`, 400),
          );
        }
      }
      return ok(sql`${JSON.stringify(normalized)}::jsonb`);
    }
    case 'bool': {
      if (typeof rawValue === 'boolean') return ok(sql`${rawValue}::boolean`);
      if (rawValue === 'true' || rawValue === 'false') {
        return ok(sql`${rawValue === 'true'}::boolean`);
      }
      return err(
        appError(ERROR_CODES.VALIDATION_ERROR, `Kolom "${col.name}" harus boolean (true/false).`, 400),
      );
    }
    case 'int2':
    case 'int4': {
      const num = typeof rawValue === 'number' ? rawValue : Number(String(rawValue).trim());
      if (!Number.isInteger(num)) {
        return err(
          appError(ERROR_CODES.VALIDATION_ERROR, `Kolom "${col.name}" harus berupa bilangan bulat.`, 400),
        );
      }
      return ok(sql`${num}::integer`);
    }
    case 'int8': {
      const str = String(rawValue).trim();
      if (!/^-?\d+$/.test(str)) {
        return err(
          appError(ERROR_CODES.VALIDATION_ERROR, `Kolom "${col.name}" harus berupa angka bigint valid.`, 400),
        );
      }
      return ok(sql`${str}::bigint`);
    }
    case 'float4':
    case 'float8': {
      const num = typeof rawValue === 'number' ? rawValue : Number(String(rawValue).trim());
      if (!Number.isFinite(num)) {
        return err(
          appError(ERROR_CODES.VALIDATION_ERROR, `Kolom "${col.name}" harus berupa angka desimal valid.`, 400),
        );
      }
      return ok(sql`${num}::double precision`);
    }
    case 'timestamptz':
    case 'timestamp': {
      const str = String(rawValue).trim();
      if (!str || Number.isNaN(Date.parse(str))) {
        return err(
          appError(
            ERROR_CODES.VALIDATION_ERROR,
            `Kolom "${col.name}" harus berupa tanggal ISO/timestamp yang valid.`,
            400,
          ),
        );
      }
      return ok(sql`${str}::timestamptz`);
    }
    default: {
      return ok(sql`${String(rawValue)}::text`);
    }
  }
}

export function buildPrimaryKeyWhereClause(
  meta: DbTableMeta,
  pkRecord: DbPkRecord,
): Result<SQL, AppError> {
  if (meta.primaryKeys.length === 0) {
    return err(
      appError(
        ERROR_CODES.VALIDATION_ERROR,
        `Tabel "${meta.name}" tidak memiliki primary key untuk operasi target tunggal.`,
        400,
      ),
    );
  }

  const colMap = new Map(meta.columns.map((c) => [c.name, c]));
  const parts: SQL[] = [];

  for (const pkColName of meta.primaryKeys) {
    if (!Object.hasOwn(pkRecord, pkColName)) {
      return err(
        appError(ERROR_CODES.VALIDATION_ERROR, `Primary key "${pkColName}" wajib disertakan.`, 400),
      );
    }
    const colMeta = colMap.get(pkColName);
    if (!colMeta) {
      return err(appError(ERROR_CODES.INTERNAL_ERROR, `Kolom PK "${pkColName}" tidak valid.`, 500));
    }
    const bound = bindColumnValueSql(colMeta, pkRecord[pkColName]);
    if (!bound.ok) return bound;
    parts.push(sql`${quotedIdent(pkColName)} = ${bound.value}`);
  }

  return ok(sql.join(parts, sql` and `));
}

export function serializeDbRow(raw: Record<string, unknown>): DbRowRecord {
  const out: DbRowRecord = {};
  for (const [key, val] of Object.entries(raw)) {
    if (val instanceof Date) {
      out[key] = val.toISOString();
    } else if (typeof val === 'bigint') {
      out[key] = val.toString();
    } else {
      out[key] = val;
    }
  }
  return out;
}
