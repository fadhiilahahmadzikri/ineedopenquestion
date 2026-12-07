import 'server-only';
import { sql, type SQL } from 'drizzle-orm';
import { getDb } from './client';

/** Binds UUID strings as scalar `$n::uuid` parameters for `IN (...)` / `NOT IN (...)`. */
export function sqlUuidList(ids: string[]): SQL {
  return sql.join(
    ids.map((id) => sql`${id}::uuid`),
    sql`, `,
  );
}

/** Executes the single-row `public.keepalive_ping()` RPC write against Postgres. */
export async function executeKeepalivePing(): Promise<void> {
  const db = getDb();
  await db.execute(sql`select public.keepalive_ping()`);
}
