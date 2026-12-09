'use client';

import { useEffect } from 'react';
import { createSupabaseBrowserClient } from '@/shared/api';
import { REALTIME_CHANNELS } from '@/shared/config';

/**
 * Tracks a respondent's live WebSocket presence in tenant-isolated Supabase Realtime while on `/i/[slug]/run`.
 * Uses `presence.enabled: false` so respondents publish presence without receiving peer state.
 */
export function useInterviewPresence(input: {
  tenantId: string;
  presenceKey: string;
  interviewId: string;
}): void {
  const { tenantId, presenceKey, interviewId } = input;

  useEffect(() => {
    if (!tenantId || !presenceKey || !interviewId) return;

    const supabase = createSupabaseBrowserClient();
    const channel = supabase.channel(REALTIME_CHANNELS.interviewPresenceForTenant(tenantId), {
      config: {
        presence: {
          key: presenceKey,
          enabled: false,
        },
      },
    });

    let active = true;

    const cleanup = () => {
      if (!active) return;
      active = false;
      void channel.untrack().catch(() => {});
      void supabase.removeChannel(channel).catch(() => {});
    };

    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED' && active) {
        void channel.track({ interviewId }).catch(() => {});
      }
    });

    window.addEventListener('pagehide', cleanup);

    return () => {
      window.removeEventListener('pagehide', cleanup);
      cleanup();
    };
  }, [interviewId, presenceKey, tenantId]);
}
