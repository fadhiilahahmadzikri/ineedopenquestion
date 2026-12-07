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
  connected: boolean;
  subscribeDbChanges: (cb: () => void) => () => void;
}

const DEFAULT_VALUE: AdminLivePresenceContextValue = {
  liveKeys: new Set<string>(),
  liveCountByInterviewId: {},
  connected: false,
  subscribeDbChanges: () => () => {},
};

const AdminLivePresenceContext = createContext<AdminLivePresenceContextValue>(DEFAULT_VALUE);

type PresenceMeta = { interviewId?: unknown };

export function summarizePresenceState(state: Record<string, PresenceMeta[]>): {
  liveKeys: Set<string>;
  liveCountByInterviewId: Record<string, number>;
} {
  const liveKeys = new Set<string>();
  const liveCountByInterviewId: Record<string, number> = {};

  for (const [key, metas] of Object.entries(state)) {
    if (!key || !Array.isArray(metas) || metas.length === 0) continue;
    liveKeys.add(key);

    const uniqueInterviewIds = new Set<string>();
    for (const meta of metas) {
      if (typeof meta?.interviewId === 'string' && meta.interviewId.length > 0) {
        uniqueInterviewIds.add(meta.interviewId);
      }
    }
    for (const interviewId of uniqueInterviewIds) {
      liveCountByInterviewId[interviewId] = (liveCountByInterviewId[interviewId] ?? 0) + 1;
    }
  }

  return { liveKeys, liveCountByInterviewId };
}

export function AdminLivePresenceProvider({ children }: { children: ReactNode }) {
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
  const [connected, setConnected] = useState(false);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dbListenersRef = useRef<Set<() => void>>(new Set());

  const subscribeDbChanges = useCallback((cb: () => void) => {
    dbListenersRef.current.add(cb);
    return () => {
      dbListenersRef.current.delete(cb);
    };
  }, []);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();

    const presenceChannel = supabase.channel(REALTIME_CHANNELS.INTERVIEW_PRESENCE, {
      config: { presence: { enabled: true } },
    });

    const syncFromChannel = () => {
      const state = presenceChannel.presenceState<PresenceMeta>();
      const summary = summarizePresenceState(state);
      setLiveKeys(summary.liveKeys);
      setLiveCountByInterviewId(summary.liveCountByInterviewId);
    };

    presenceChannel
      .on('presence', { event: 'sync' }, syncFromChannel)
      .on('presence', { event: 'join' }, syncFromChannel)
      .on('presence', { event: 'leave' }, syncFromChannel)
      .subscribe((status) => {
        setConnected(status === 'SUBSCRIBED');
      });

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

    const dbChannel = supabase
      .channel(REALTIME_CHANNELS.ADMIN_DB_CHANGES)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'interview_sessions' },
        scheduleRefresh,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'answers' },
        scheduleRefresh,
      )
      .subscribe();

    return () => {
      if (refreshTimerRef.current !== null) {
        clearTimeout(refreshTimerRef.current);
        refreshTimerRef.current = null;
      }
      void supabase.removeChannel(presenceChannel).catch(() => {});
      void supabase.removeChannel(dbChannel).catch(() => {});
    };
  }, [queryClient, router]);

  const value = useMemo<AdminLivePresenceContextValue>(
    () => ({ liveKeys, liveCountByInterviewId, connected, subscribeDbChanges }),
    [connected, liveCountByInterviewId, liveKeys, subscribeDbChanges],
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
