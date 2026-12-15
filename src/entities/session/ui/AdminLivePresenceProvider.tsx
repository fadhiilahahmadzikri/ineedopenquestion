'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { createSupabaseBrowserClient } from '@/shared/api';
import { REALTIME_CHANNELS } from '@/shared/config';

export interface AdminLivePresenceContextValue {
  liveKeys: Set<string>;
  liveCountByInterviewId: Record<string, number>;
  liveKeysByInterviewId: Record<string, string[]>;
  connected: boolean;
  subscribeDbChanges: (cb: () => void) => () => void;
}

const DEFAULT_VALUE: AdminLivePresenceContextValue = {
  liveKeys: new Set<string>(),
  liveCountByInterviewId: {},
  liveKeysByInterviewId: {},
  connected: false,
  subscribeDbChanges: () => () => {},
};

const AdminLivePresenceContext = createContext<AdminLivePresenceContextValue>(DEFAULT_VALUE);

type PresenceMeta = { interviewId?: unknown };

export function summarizePresenceState(state: Record<string, PresenceMeta[]>): {
  liveKeys: Set<string>;
  liveCountByInterviewId: Record<string, number>;
  liveKeysByInterviewId: Record<string, string[]>;
} {
  const liveKeys = new Set<string>();
  const keySetsByInterviewId = new Map<string, Set<string>>();

  for (const [key, metas] of Object.entries(state)) {
    if (!key || !Array.isArray(metas) || metas.length === 0) continue;
    liveKeys.add(key);

    for (const meta of metas) {
      if (typeof meta?.interviewId === 'string' && meta.interviewId.length > 0) {
        let set = keySetsByInterviewId.get(meta.interviewId);
        if (!set) {
          set = new Set<string>();
          keySetsByInterviewId.set(meta.interviewId, set);
        }
        set.add(key);
      }
    }
  }

  const liveCountByInterviewId: Record<string, number> = {};
  const liveKeysByInterviewId: Record<string, string[]> = {};
  for (const [interviewId, keys] of keySetsByInterviewId.entries()) {
    const sorted = [...keys].sort();
    liveKeysByInterviewId[interviewId] = sorted;
    liveCountByInterviewId[interviewId] = sorted.length;
  }

  return { liveKeys, liveCountByInterviewId, liveKeysByInterviewId };
}

export function AdminLivePresenceProvider({
  tenantId,
  tenantIds,
  children,
}: {
  tenantId: string;
  tenantIds?: string[];
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  const queryClient = useQueryClient();
  const [liveKeys, setLiveKeys] = useState<Set<string>>(() => new Set());
  const [liveCountByInterviewId, setLiveCountByInterviewId] = useState<Record<string, number>>(
    {},
  );
  const [liveKeysByInterviewId, setLiveKeysByInterviewId] = useState<Record<string, string[]>>({});
  const [connected, setConnected] = useState(false);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dbListenersRef = useRef<Set<() => void>>(new Set());

  const subscribedTenantKey = useMemo(() => {
    const raw = tenantIds && tenantIds.length > 0 ? tenantIds : tenantId ? [tenantId] : [];
    return [...new Set(raw.filter(Boolean))].sort().join(',');
  }, [tenantId, tenantIds]);

  const subscribeDbChanges = useCallback((cb: () => void) => {
    dbListenersRef.current.add(cb);
    return () => {
      dbListenersRef.current.delete(cb);
    };
  }, []);

  useEffect(() => {
    const targetTenants = subscribedTenantKey ? subscribedTenantKey.split(',') : [];
    if (targetTenants.length === 0) return;

    const supabase = createSupabaseBrowserClient();
    const channelStates = new Map<string, Record<string, PresenceMeta[]>>();
    const connectedMap = new Map<string, boolean>();

    const recomputeAggregatedState = () => {
      const merged: Record<string, PresenceMeta[]> = {};
      for (const state of channelStates.values()) {
        for (const [key, metas] of Object.entries(state)) {
          if (!merged[key]) {
            merged[key] = metas;
          } else {
            merged[key] = [...merged[key]!, ...metas];
          }
        }
      }
      const summary = summarizePresenceState(merged);
      setLiveKeys(summary.liveKeys);
      setLiveCountByInterviewId(summary.liveCountByInterviewId);
      setLiveKeysByInterviewId(summary.liveKeysByInterviewId);
    };

    const scheduleRefresh = () => {
      if (refreshTimerRef.current !== null) return;
      refreshTimerRef.current = setTimeout(() => {
        refreshTimerRef.current = null;
        void queryClient.invalidateQueries({ queryKey: ['admin-sessions'] });
        for (const cb of dbListenersRef.current) {
          cb();
        }
        const currentPath = pathnameRef.current ?? '';
        const isEditingInterview =
          currentPath === '/admin/interviews/new' ||
          (currentPath.startsWith('/admin/interviews/') &&
            typeof window !== 'undefined' &&
            window.location.search.includes('mode=edit'));
        if (!isEditingInterview) {
          router.refresh();
        }
      }, 250);
    };

    const channels = targetTenants.map((tid) => {
      const channelName = REALTIME_CHANNELS.interviewPresenceForTenant(tid);
      const ch = supabase.channel(channelName, {
        config: { presence: { enabled: true } },
      });

      const syncFromChannel = (triggerRefresh: boolean) => {
        channelStates.set(tid, ch.presenceState<PresenceMeta>());
        recomputeAggregatedState();
        if (triggerRefresh) {
          scheduleRefresh();
        }
      };

      ch.on('presence', { event: 'sync' }, () => syncFromChannel(false))
        .on('presence', { event: 'join' }, () => syncFromChannel(true))
        .on('presence', { event: 'leave' }, () => syncFromChannel(true))
        .subscribe((status) => {
          connectedMap.set(tid, status === 'SUBSCRIBED');
          setConnected([...connectedMap.values()].some(Boolean));
        });

      return ch;
    });

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        scheduleRefresh();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') {
        scheduleRefresh();
      }
    }, 25_000);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      clearInterval(intervalId);
      if (refreshTimerRef.current !== null) {
        clearTimeout(refreshTimerRef.current);
        refreshTimerRef.current = null;
      }
      for (const ch of channels) {
        void supabase.removeChannel(ch).catch(() => {});
      }
    };
  }, [queryClient, router, subscribedTenantKey]);

  const value = useMemo<AdminLivePresenceContextValue>(
    () => ({
      liveKeys,
      liveCountByInterviewId,
      liveKeysByInterviewId,
      connected,
      subscribeDbChanges,
    }),
    [connected, liveCountByInterviewId, liveKeys, liveKeysByInterviewId, subscribeDbChanges],
  );

  return (
    <AdminLivePresenceContext.Provider value={value}>
      {children}
    </AdminLivePresenceContext.Provider>
  );
}

export function useAdminLivePresence(): AdminLivePresenceContextValue {
  return useContext(AdminLivePresenceContext);
}
