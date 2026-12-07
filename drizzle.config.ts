import { defineConfig } from 'drizzle-kit';

const connectionString = process.env.DATABASE_DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_DIRECT_URL or DATABASE_URL is required for Drizzle Kit.');
}

export default defineConfig({
  schema: './src/shared/lib/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: connectionString,
  },
  strict: true,
  verbose: true,
});
