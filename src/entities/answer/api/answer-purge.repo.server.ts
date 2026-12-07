import 'server-only';
import { and, inArray, isNotNull, ne, sql } from 'drizzle-orm';
import { ARCHIVE_LIMITS } from '@/shared/config';
import { answers, getDb, interviewSessions } from '@/shared/lib/db';
import type { SupabaseDatabaseQuotaStats, SupabaseTableSizeEntry } from '../model/types';

export interface PurgeableSessionCandidate {
  sessionId: string;
  audioPaths: string[];
  answerCount: number;
}

/**
 * Live Supabase PostgreSQL quota usage (`pg_database_size` + `pg_stat_user_tables`) and
 * count of completed/abandoned sessions whose audio is completely backed up and safe to purge.
 */
export async function getSupabaseDatabaseQuotaStats(): Promise<SupabaseDatabaseQuotaStats> {
  const db = getDb();

  const [sizeRows, tableRows, purgeableCountRows] = await Promise.all([
    db.execute(sql`select pg_database_size(current_database())::bigint as db_bytes`),
    db.execute(sql`
      select
        relname as table_name,
        pg_total_relation_size(relid)::bigint as total_bytes,
        greatest(n_live_tup, 0)::bigint as row_estimate
      from pg_stat_user_tables
      where schemaname = 'public'
      order by pg_total_relation_size(relid) desc
      limit 8
    `),
    db.execute(sql`
      with purgeable_sessions as (
        select s.id
        from public.interview_sessions s
        where s.status in ('completed', 'abandoned')
          and exists (
            select 1 from public.answers a_has
            where a_has.session_id = s.id
              and (
                a_has.audio_archived_at is not null
                or exists (
                  select 1 from public.answer_destination_backups b
                  where b.answer_id = a_has.id
                )
              )
          )
          and not exists (
            select 1 from public.answers a_pending
            where a_pending.session_id = s.id
              and a_pending.audio_path is not null
              and a_pending.audio_archived_at is null
              and not exists (
                select 1 from public.answer_destination_backups b
                where b.answer_id = a_pending.id
              )
          )
      )
      select
        (select count(*)::int from purgeable_sessions) as session_count,
        (
          select count(*)::int from public.answers a
          where a.session_id in (select id from purgeable_sessions)
        ) as answer_count,
        (
          select count(*)::int from public.answers a
          where a.session_id in (select id from purgeable_sessions)
            and a.audio_path is not null
        ) as audio_path_count
    `),
  ]);

  const dbRow = sizeRows[0] as { db_bytes?: string | number } | undefined;
  const countsRow = purgeableCountRows[0] as
    | {
        session_count?: string | number;
        answer_count?: string | number;
        audio_path_count?: string | number;
      }
    | undefined;

  const tableSizes: SupabaseTableSizeEntry[] = tableRows.map((raw) => {
    const row = raw as {
      table_name?: string;
      total_bytes?: string | number;
      row_estimate?: string | number;
    };
    return {
      tableName: String(row.table_name ?? 'unknown'),
      totalBytes: Number(row.total_bytes ?? 0),
      rowEstimate: Number(row.row_estimate ?? 0),
    };
  });

  return {
    databaseBytes: Number(dbRow?.db_bytes ?? 0),
    quotaBytes: ARCHIVE_LIMITS.FREE_DB_QUOTA_BYTES,
    tableSizes,
    purgeableBackedUpSessionsCount: Number(countsRow?.session_count ?? 0),
    purgeableBackedUpAnswersCount: Number(countsRow?.answer_count ?? 0),
    purgeableBackedUpAudioPathsCount: Number(countsRow?.audio_path_count ?? 0),
  };
}

/**
 * Lists completed/abandoned sessions that are safe to purge: every answer with audio in
 * those sessions has a confirmed backup receipt or archive timestamp.
 */
export async function listPurgeableBackedUpSessions(input?: {
  interviewIds?: string[];
  olderThanDays?: number;
  limit?: number;
}): Promise<PurgeableSessionCandidate[]> {
  const db = getDb();
  const limit = Math.min(Math.max(input?.limit ?? 500, 1), 1000);
  const interviewFilter =
    input?.interviewIds && input.interviewIds.length > 0
      ? sql`and s.interview_id = any(${input.interviewIds}::uuid[])`
      : sql``;
  const ageFilter =
    typeof input?.olderThanDays === 'number' && input.olderThanDays > 0
      ? sql`and coalesce(s.completed_at, s.last_seen_at) < now() - make_interval(days => ${input.olderThanDays})`
      : sql``;

  const sessionRows = await db.execute(sql`
    select s.id as session_id
    from public.interview_sessions s
    where s.status in ('completed', 'abandoned')
      ${interviewFilter}
      ${ageFilter}
      and exists (
        select 1 from public.answers a_has
        where a_has.session_id = s.id
          and (
            a_has.audio_archived_at is not null
            or exists (
              select 1 from public.answer_destination_backups b
              where b.answer_id = a_has.id
            )
          )
      )
      and not exists (
        select 1 from public.answers a_pending
        where a_pending.session_id = s.id
          and a_pending.audio_path is not null
          and a_pending.audio_archived_at is null
          and not exists (
            select 1 from public.answer_destination_backups b
            where b.answer_id = a_pending.id
          )
      )
    order by s.started_at asc
    limit ${limit}
  `);

  const sessionIds = sessionRows
    .map((r) => String((r as { session_id?: string }).session_id ?? ''))
    .filter(Boolean);
  if (sessionIds.length === 0) return [];

  const answerRows = await db
    .select({
      sessionId: answers.sessionId,
      audioPath: answers.audioPath,
    })
    .from(answers)
    .where(inArray(answers.sessionId, sessionIds));

  const pathsBySession = new Map<string, string[]>();
  const countBySession = new Map<string, number>();

  for (const row of answerRows) {
    countBySession.set(row.sessionId, (countBySession.get(row.sessionId) ?? 0) + 1);
    if (row.audioPath) {
      const list = pathsBySession.get(row.sessionId) ?? [];
      list.push(row.audioPath);
      pathsBySession.set(row.sessionId, list);
    }
  }

  return sessionIds.map((sessionId) => ({
    sessionId,
    audioPaths: pathsBySession.get(sessionId) ?? [],
    answerCount: countBySession.get(sessionId) ?? 0,
  }));
}

/**
 * Atomically deletes only verified non-in-progress backed-up sessions (ON DELETE CASCADE removes
 * answers, session_events, and answer_destination_backups).
 */
export async function deleteBackedUpSessionsTx(
  sessionIds: string[],
): Promise<{ deletedSessions: number; deletedAnswers: number }> {
  if (sessionIds.length === 0) {
    return { deletedSessions: 0, deletedAnswers: 0 };
  }

  const db = getDb();
  return db.transaction(async (tx) => {
    const verifiedRows = await tx.execute(sql`
      select s.id as session_id
      from public.interview_sessions s
      where s.id = any(${sessionIds}::uuid[])
        and s.status <> 'in_progress'
        and not exists (
          select 1 from public.answers a_pending
          where a_pending.session_id = s.id
            and a_pending.audio_path is not null
            and a_pending.audio_archived_at is null
            and not exists (
              select 1 from public.answer_destination_backups b
              where b.answer_id = a_pending.id
            )
        )
    `);

    const verifiedIds = verifiedRows
      .map((r) => String((r as { session_id?: string }).session_id ?? ''))
      .filter(Boolean);
    if (verifiedIds.length === 0) {
      return { deletedSessions: 0, deletedAnswers: 0 };
    }

    const answerCountRows = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(answers)
      .where(and(inArray(answers.sessionId, verifiedIds), isNotNull(answers.id)));

    const deleted = await tx
      .delete(interviewSessions)
      .where(and(inArray(interviewSessions.id, verifiedIds), ne(interviewSessions.status, 'in_progress')))
      .returning({ id: interviewSessions.id });

    return {
      deletedSessions: deleted.length,
      deletedAnswers: Number(answerCountRows[0]?.count ?? 0),
    };
  });
}
