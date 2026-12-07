import { createClient } from '@supabase/supabase-js';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '../src/shared/lib/db/schema';

async function main() {
  const email = process.argv[2];
  const password = process.argv[3];
  if (!email || !password) {
    console.error('Usage: bun run admin:create <email> <password>');
    process.exit(1);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  const dbUrl = process.env.DATABASE_DIRECT_URL ?? process.env.DATABASE_URL;
  if (!supabaseUrl || !secretKey || !dbUrl) {
    throw new Error('NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, and DATABASE_URL are required.');
  }

  const supabase = createClient(supabaseUrl, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: listed } = await supabase.auth.admin.listUsers();
  let userId = listed.users.find((u) => u.email?.toLowerCase() === email.toLowerCase())?.id;

  if (!userId) {
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error || !data.user) {
      throw new Error(error?.message ?? 'Failed to create auth user.');
    }
    userId = data.user.id;
    console.log(`Created auth user: ${email}`);
  } else {
    console.log(`Using existing auth user: ${email}`);
  }

  const sql = postgres(dbUrl, { prepare: false, max: 1 });
  const db = drizzle(sql, { schema });
  try {
    await db
      .insert(schema.appAdmins)
      .values({ userId })
      .onConflictDoNothing({ target: schema.appAdmins.userId });
    console.log(`Allowlisted admin in app_admins.`);
  } finally {
    await sql.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
