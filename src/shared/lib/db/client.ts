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
      max: 10,
      idle_timeout: 20,
      connect_timeout: 15,
    });
  }
  return globalForDb.__pgClient;
}

export function getDb() {
  return drizzle(getPgClient(), { schema });
}

export type AppDatabase = ReturnType<typeof getDb>;
