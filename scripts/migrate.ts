import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import postgres from 'postgres';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'supabase', 'migrations');

async function main() {
  const connectionString = process.env.DATABASE_DIRECT_URL ?? process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_DIRECT_URL or DATABASE_URL is required.');
  }

  const sql = postgres(connectionString, {
    prepare: false,
    max: 1,
  });

  try {
    await sql.unsafe(`
      create table if not exists public._sql_migrations (
        name text primary key,
        checksum text not null,
        applied_at timestamptz not null default now()
      );
      alter table public._sql_migrations enable row level security;
      revoke all on public._sql_migrations from public, anon, authenticated;
    `);

    const appliedRows = await sql<{ name: string; checksum: string }[]>`
      select name, checksum from public._sql_migrations order by name
    `;
    const appliedByName = new Map(appliedRows.map((r) => [r.name, r.checksum]));

    const files = fs
      .readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    for (const file of files) {
      const fullPath = path.join(MIGRATIONS_DIR, file);
      const rawSql = fs.readFileSync(fullPath, 'utf8');
      const checksum = createHash('sha256').update(rawSql).digest('hex');

      const existingChecksum = appliedByName.get(file);
      if (existingChecksum) {
        if (existingChecksum !== checksum) {
          throw new Error(
            `Migration checksum mismatch for ${file}. Refusing to modify an already-applied migration.`,
          );
        }
        console.log(`SKIP (already applied): ${file}`);
        continue;
      }

      console.log(`APPLY: ${file}`);
      await sql.begin(async (tx) => {
        await tx.unsafe(rawSql);
        await tx.unsafe(
          'insert into public._sql_migrations (name, checksum) values ($1, $2)',
          [file, checksum],
        );
      });
      console.log(`APPLIED: ${file}`);
    }

    console.log('All migrations verified and up to date.');
  } finally {
    await sql.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
