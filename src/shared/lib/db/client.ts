import 'server-only';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { getServerEnv } from '@/shared/lib/env-server';
import * as schema from './schema';

const globalForDb = globalThis as unknown as {
  __pgClient?: ReturnType<typeof postgres>;
};

function getPgClient() {
  if (!globalForDb.__pgClient) {
    const env = getServerEnv();
    globalForDb.__pgClient = postgres(env.DATABASE_URL, {
      prepare: false,
      max: 5,
      idle_timeout: 20,
      connect_timeout: 15,
      // Disable query pipelining over Supabase Supavisor transaction pooler (:6543)
      // because postgres@4.2.0 defaults max_pipeline=100 which deadlocks concurrent Promise.all queries.
      max_pipeline: 1,
      fetch_types: false,
      query_timeout: 15,
      queue_timeout: 15,
    });
  }
  return globalForDb.__pgClient;
}

export function getDb() {
  return drizzle(getPgClient(), { schema });
}
