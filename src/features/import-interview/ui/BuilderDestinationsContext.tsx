'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { QUESTION_AUDIO_CONFIG } from '@/shared/config';
import type { SelectableWebhookDestination } from './InterviewDestinationsSection';

interface BuilderDestinationsContextValue {
  destinations: readonly SelectableWebhookDestination[];
  upsertDestination: (next: SelectableWebhookDestination) => void;
  markDestinationNeedsReconnect: (destinationId: string) => void;
}

const BuilderDestinationsContext = createContext<BuilderDestinationsContextValue | null>(null);

interface GoogleDriveOAuthMessagePayload {
  type?: string;
  ok?: boolean;
  destination?: SelectableWebhookDestination;
}

export function BuilderDestinationsProvider({
  destinations: initialDestinations,
  children,
}: {
  destinations: readonly SelectableWebhookDestination[];
  children: ReactNode;
}) {
  const [liveOverrides, setLiveOverrides] = useState<Map<string, SelectableWebhookDestination>>(
    () => new Map(),
  );

  const upsertDestination = useCallback((next: SelectableWebhookDestination) => {
    setLiveOverrides((prev) => {
      const updated = new Map(prev);
      updated.set(next.id, next);
      return updated;
    });
  }, []);

  const markDestinationNeedsReconnect = useCallback((destinationId: string) => {
    setLiveOverrides((prev) => {
      const base =
        prev.get(destinationId) ?? initialDestinations.find((item) => item.id === destinationId);
      if (!base) return prev;
      const updated = new Map(prev);
      updated.set(destinationId, { ...base, credentialHealthy: false });
      return updated;
    });
  }, [initialDestinations]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent<GoogleDriveOAuthMessagePayload>) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type !== QUESTION_AUDIO_CONFIG.GDRIVE_OAUTH_MESSAGE_TYPE) return;
      if (event.data.ok && event.data.destination) {
        upsertDestination(event.data.destination);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [upsertDestination]);

  const destinations = useMemo<SelectableWebhookDestination[]>(() => {
    const merged = new Map<string, SelectableWebhookDestination>();
    for (const item of initialDestinations) {
      merged.set(item.id, liveOverrides.get(item.id) ?? item);
    }
    for (const [id, item] of liveOverrides.entries()) {
      if (!merged.has(id)) {
        merged.set(id, item);
      }
    }
    return [...merged.values()];
  }, [initialDestinations, liveOverrides]);

  const value = useMemo<BuilderDestinationsContextValue>(
    () => ({ destinations, upsertDestination, markDestinationNeedsReconnect }),
    [destinations, markDestinationNeedsReconnect, upsertDestination],
  );

  return (
    <BuilderDestinationsContext.Provider value={value}>
      {children}
    </BuilderDestinationsContext.Provider>
  );
}

export function useOptionalBuilderDestinations(): BuilderDestinationsContextValue | null {
  return useContext(BuilderDestinationsContext);
}
