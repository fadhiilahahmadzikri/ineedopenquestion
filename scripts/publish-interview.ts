import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { desc, eq } from 'drizzle-orm';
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
  const canonicalJson = JSON.stringify(def);
  const checksum = createHash('sha256').update(canonicalJson).digest('hex');

  const conn = process.env.DATABASE_DIRECT_URL ?? process.env.DATABASE_URL;
  if (!conn) throw new Error('DATABASE_DIRECT_URL or DATABASE_URL is required.');

  const sql = postgres(conn, { prepare: false, max: 1 });
  const db = drizzle(sql, { schema });

  try {
    await db.transaction(async (tx) => {
      let [interview] = await tx
        .select()
        .from(schema.interviews)
        .where(eq(schema.interviews.slug, def.slug))
        .limit(1);

      if (!interview) {
        [interview] = await tx
          .insert(schema.interviews)
          .values({
            slug: def.slug,
            title: def.title,
            status: 'published',
          })
          .returning();
      }

      if (!interview) throw new Error('Failed to upsert interview.');

      const [latest] = await tx
        .select()
        .from(schema.interviewVersions)
        .where(eq(schema.interviewVersions.interviewId, interview.id))
        .orderBy(desc(schema.interviewVersions.version))
        .limit(1);

      if (latest && latest.checksum === checksum) {
        console.log(
          `No changes detected for "${def.slug}" (already at version v${latest.version}).`,
        );
        return;
      }

      const nextVersion = (latest?.version ?? 0) + 1;
      const [createdVersion] = await tx
        .insert(schema.interviewVersions)
        .values({
          interviewId: interview.id,
          version: nextVersion,
          definition: def as unknown as Record<string, unknown>,
          checksum,
        })
        .returning();

      if (!createdVersion) throw new Error('Failed to create interview version.');

      await tx
        .update(schema.interviews)
        .set({
          title: def.title,
          status: 'published',
          publishedVersionId: createdVersion.id,
          updatedAt: new Date(),
        })
        .where(eq(schema.interviews.id, interview.id));

      console.log(`Published "${def.slug}" as immutable version v${nextVersion}.`);
    });
  } finally {
    await sql.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
