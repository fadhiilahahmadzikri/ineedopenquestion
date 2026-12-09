import fs from 'node:fs';
import path from 'node:path';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { validateInterview } from '../src/entities/interview/model/validate';
import * as schema from '../src/shared/lib/db/schema';

async function main() {
  const arg = process.argv[2] ?? 'interviews/patient-journey.json';
  const filePath = path.resolve(process.cwd(), arg);
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const validated = validateInterview(raw);

  if (!validated.ok) {
    console.error('Interview validation failed:');
    for (const issue of validated.error) {
      console.error(`  [${issue.rule}] ${issue.path}: ${issue.message}`);
    }
    process.exit(1);
  }

  const def = validated.value.definition;

  const conn = process.env.DATABASE_DIRECT_URL ?? process.env.DATABASE_URL;
  if (!conn) throw new Error('DATABASE_DIRECT_URL or DATABASE_URL is required.');

  const sql = postgres(conn, { prepare: false, max: 1 });
  const db = drizzle(sql, { schema });

  try {
    await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({ id: schema.interviews.id })
        .from(schema.interviews)
        .where(eq(schema.interviews.slug, def.slug))
        .limit(1);

      const definitionJson = def as unknown as Record<string, unknown>;

      if (!existing) {
        const tenantId = process.env.LEGACY_WORKSPACE_ID?.trim() || 'ws_legacy_default';
        await tx
          .insert(schema.workspaces)
          .values({
            id: tenantId,
            name: 'Workspace Utama',
            slug: 'legacy-default',
            ownerClerkUserId: 'system_legacy',
            isLegacyClaimable: tenantId === 'ws_legacy_default',
          })
          .onConflictDoNothing({ target: schema.workspaces.id });

        await tx.insert(schema.interviews).values({
          tenantId,
          slug: def.slug,
          title: def.title,
          status: 'published',
          definition: definitionJson,
        });
        console.log(`Published new interview "${def.slug}".`);
        return;
      }

      await tx
        .update(schema.interviews)
        .set({
          title: def.title,
          status: 'published',
          definition: definitionJson,
          updatedAt: new Date(),
        })
        .where(eq(schema.interviews.id, existing.id));

      console.log(`Updated and published interview "${def.slug}".`);
    });
  } finally {
    await sql.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
