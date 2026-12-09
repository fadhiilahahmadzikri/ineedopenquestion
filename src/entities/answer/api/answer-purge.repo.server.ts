import 'server-only';
import { and, inArray, isNotNull, notInArray, sql } from 'drizzle-orm';
import { ARCHIVE_LIMITS } from '@/shared/config';
import { answers, getDb, interviewSessions, sqlUuidList } from '@/shared/lib/db';
import type { StorageProviderId } from '@/shared/api';
import type { SupabaseDatabaseQuotaStats, SupabaseTableSizeEntry } from '../model/types';

export interface PurgeableSessionCandidate {
  sessionId: string;
  audioObjects: Array<{ provider: StorageProviderId; key: string }>;
  selfieObject: { provider: StorageProviderId; key: string } | null;
  answerCount: number;
}

function buildLiveProtectionFilter(protectedSessionIds: string[]) {
  return protectedSessionIds.length > 0
    ? sql`and s.id not in (${sqlUuidList(protectedSessionIds)})`
    : sql``;
}

function buildPurgeSafetyPredicate(protectedSessionIds: string[], tenantId?: string) {
  const tenantFilter = tenantId
    ? sql`and exists (select 1 from public.interviews i where i.id = s.interview_id and i.tenant_id = ${tenantId})`
    : sql``;
  return sql`
    1 = 1
    ${tenantFilter}
    ${buildLiveProtectionFilter(protectedSessionIds)}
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
    and (
      exists (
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
      or not exists (
        select 1 from public.answers a_any
        where a_any.session_id = s.id
      )
    )
  `;
}

/**
 * Live Supabase PostgreSQL quota usage (`pg_database_size` + `pg_stat_user_tables`) and
 * count of non-live sessions eligible for purge (backed-up answers or empty ghost sessions).
 */
export async function getSupabaseDatabaseQuotaStats(
  protectedSessionIds: string[] = [],
  tenantId?: string,
): Promise<SupabaseDatabaseQuotaStats> {
  const db = getDb();
  const safePredicate = buildPurgeSafetyPredicate(protectedSessionIds, tenantId);

  const [sizeRows, publicTotalRows, tableRows, purgeableCountRows] = await Promise.all([
    db.execute(sql`select pg_database_size(current_database())::bigint as db_bytes`),
    db.execute(sql`
      select coalesce(sum(pg_total_relation_size(relid)), 0)::bigint as public_bytes
      from pg_stat_user_tables
      where schemaname = 'public'
    `),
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
        where ${safePredicate}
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
  const publicRow = publicTotalRows[0] as { public_bytes?: string | number } | undefined;
  const countsRow = purgeableCountRows[0] as
    | {
        session_count?: string | number;
        answer_count?: string | number;
        audio_path_count?: string | number;
      }
    | undefined;

  const databaseBytes = Number(dbRow?.db_bytes ?? 0);
  const publicSchemaBytes = Number(publicRow?.public_bytes ?? 0);
  const systemOverheadBytes = Math.max(0, databaseBytes - publicSchemaBytes);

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
    databaseBytes,
    quotaBytes: ARCHIVE_LIMITS.FREE_DB_QUOTA_BYTES,
    publicSchemaBytes,
    systemOverheadBytes,
    tableSizes,
    purgeableBackedUpSessionsCount: Number(countsRow?.session_count ?? 0),
    purgeableBackedUpAnswersCount: Number(countsRow?.answer_count ?? 0),
    purgeableBackedUpAudioPathsCount: Number(countsRow?.audio_path_count ?? 0),
    activeLiveSessionsCount: protectedSessionIds.length,
  };
}

/**
 * Lists non-live sessions safe to purge: every answer with audio has a confirmed backup
 * receipt/archive timestamp, or the session has 0 answers and no active respondent online.
 */
export async function listPurgeableBackedUpSessions(input?: {
  tenantId?: string;
  interviewIds?: string[];
  olderThanDays?: number;
  protectedSessionIds?: string[];
  limit?: number;
}): Promise<PurgeableSessionCandidate[]> {
  const db = getDb();
  const limit = Math.min(Math.max(input?.limit ?? 500, 1), 1000);
  const protectedSessionIds = input?.protectedSessionIds ?? [];
  const safePredicate = buildPurgeSafetyPredicate(protectedSessionIds, input?.tenantId);

  const interviewFilter =
    input?.interviewIds && input.interviewIds.length > 0
      ? sql`and s.interview_id in (${sqlUuidList(input.interviewIds)})`
      : sql``;
  const ageFilter =
    typeof input?.olderThanDays === 'number' && input.olderThanDays > 0
      ? sql`and coalesce(s.completed_at, s.last_seen_at) < now() - make_interval(days => ${input.olderThanDays})`
      : sql``;

  const sessionRows = await db.execute(sql`
    select s.id as session_id
    from public.interview_sessions s
    where ${safePredicate}
      ${interviewFilter}
      ${ageFilter}
    order by s.started_at asc
    limit ${limit}
  `);

  const sessionIds = sessionRows
    .map((r) => String((r as { session_id?: string }).session_id ?? ''))
    .filter(Boolean);
  if (sessionIds.length === 0) return [];

  const [answerRows, selfieRows] = await Promise.all([
    db
      .select({
        sessionId: answers.sessionId,
        audioPath: answers.audioPath,
        audioStorageProvider: answers.audioStorageProvider,
      })
      .from(answers)
      .where(inArray(answers.sessionId, sessionIds)),
    db
      .select({
        sessionId: interviewSessions.id,
        selfiePath: interviewSessions.selfiePath,
        selfieStorageProvider: interviewSessions.selfieStorageProvider,
      })
      .from(interviewSessions)
      .where(and(inArray(interviewSessions.id, sessionIds), isNotNull(interviewSessions.selfiePath))),
  ]);

  const objectsBySession = new Map<string, Array<{ provider: StorageProviderId; key: string }>>();
  const selfieBySession = new Map<string, { provider: StorageProviderId; key: string }>();
  const countBySession = new Map<string, number>();

  for (const row of answerRows) {
    countBySession.set(row.sessionId, (countBySession.get(row.sessionId) ?? 0) + 1);
    if (row.audioPath && row.audioStorageProvider) {
      const list = objectsBySession.get(row.sessionId) ?? [];
      list.push({ provider: row.audioStorageProvider, key: row.audioPath });
      objectsBySession.set(row.sessionId, list);
    }
  }

  for (const row of selfieRows) {
    if (row.selfiePath && row.selfieStorageProvider) {
      selfieBySession.set(row.sessionId, {
        provider: row.selfieStorageProvider,
        key: row.selfiePath,
      });
    }
  }

  return sessionIds.map((sessionId) => ({
    sessionId,
    audioObjects: objectsBySession.get(sessionId) ?? [],
    selfieObject: selfieBySession.get(sessionId) ?? null,
    answerCount: countBySession.get(sessionId) ?? 0,
  }));
}

/**
 * Atomically deletes only verified non-live sessions whose audio is safely backed up
 * (or 0-answer empty sessions). `ON DELETE CASCADE` removes answers and events.
 */
export async function deleteBackedUpSessionsTx(
  sessionIds: string[],
  protectedSessionIds: string[] = [],
  tenantId?: string,
): Promise<{ deletedSessions: number; deletedAnswers: number }> {
  if (sessionIds.length === 0) {
    return { deletedSessions: 0, deletedAnswers: 0 };
  }

  const db = getDb();
  const safePredicate = buildPurgeSafetyPredicate(protectedSessionIds, tenantId);

  return db.transaction(async (tx) => {
    const verifiedRows = await tx.execute(sql`
      select s.id as session_id
      from public.interview_sessions s
      where s.id in (${sqlUuidList(sessionIds)})
        and ${safePredicate}
      for update of s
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

    const deleteConds = [inArray(interviewSessions.id, verifiedIds)];
    if (protectedSessionIds.length > 0) {
      deleteConds.push(notInArray(interviewSessions.id, protectedSessionIds));
    }

    const deleted = await tx
      .delete(interviewSessions)
      .where(and(...deleteConds))
      .returning({ id: interviewSessions.id });

    return {
      deletedSessions: deleted.length,
      deletedAnswers: Number(answerCountRows[0]?.count ?? 0),
    };
  });
}
