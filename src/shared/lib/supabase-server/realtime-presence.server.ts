import 'server-only';
import { createClient } from '@supabase/supabase-js';
import WsWebSocket from 'ws';
import { REALTIME_CHANNELS } from '@/shared/config';
import { getServerEnv } from '@/shared/lib/env-server';

type SupabaseRealtimeOptions = NonNullable<
  NonNullable<Parameters<typeof createClient>[2]>['realtime']
>;

type RealtimeClientLike = Pick<ReturnType<typeof createClient>, 'channel' | 'removeChannel'>;

async function fetchChannelPresenceKeys(
  client: RealtimeClientLike,
  channelName: string,
  timeoutMs: number,
): Promise<Set<string>> {
  const channel = client.channel(channelName, {
    config: { presence: { enabled: true } },
  });

  try {
    return await new Promise<Set<string>>((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        reject(new Error('Realtime presence snapshot timed out.'));
      }, timeoutMs);

      channel.on('presence', { event: 'sync' }, () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        const state = channel.presenceState();
        resolve(new Set(Object.keys(state).filter(Boolean)));
      });

      channel.subscribe((status, err) => {
        if (settled) return;
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          settled = true;
          clearTimeout(timer);
          reject(
            new Error(err?.message ?? `Realtime presence subscription failed (${status}).`),
          );
        }
      });
    });
  } finally {
    try {
      await client.removeChannel(channel);
    } catch {
      // Best-effort channel teardown before disconnecting WebSocket.
    }
  }
}

/**
 * Opens a short-lived WebSocket connection to tenant-scoped Supabase Realtime Presence
 * and returns the set of opaque `presenceKey` tokens currently online in `/i/[slug]/run`.
 */
export async function fetchLiveInterviewPresenceKeys(
  tenantIds?: string | string[],
  timeoutMs: number = REALTIME_CHANNELS.PRESENCE_SNAPSHOT_TIMEOUT_MS,
): Promise<Set<string>> {
  const env = getServerEnv();
  const normalizedIds = Array.isArray(tenantIds)
    ? [...new Set(tenantIds.filter(Boolean))]
    : tenantIds
      ? [tenantIds]
      : [];

  const channelNames =
    normalizedIds.length > 0
      ? normalizedIds.map((id) => REALTIME_CHANNELS.interviewPresenceForTenant(id))
      : [REALTIME_CHANNELS.INTERVIEW_PRESENCE];

  const client = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    realtime: {
      transport: WsWebSocket as unknown as NonNullable<SupabaseRealtimeOptions['transport']>,
    },
  });

  try {
    const sets = await Promise.all(
      channelNames.map((name) => fetchChannelPresenceKeys(client, name, timeoutMs)),
    );
    const combined = new Set<string>();
    for (const s of sets) {
      for (const k of s) combined.add(k);
    }
    return combined;
  } finally {
    await client.realtime.disconnect();
  }
}
