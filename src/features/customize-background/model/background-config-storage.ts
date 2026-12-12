'use client';

import { createContext, useCallback, useContext, useSyncExternalStore } from 'react';
import {
  DASHBOARD_DITHER_CONFIG,
  DEFAULT_DASHBOARD_DITHER_CONFIG,
  sanitizeDashboardDitherConfig,
  type DashboardDitherConfig,
} from '@/shared/config';
import { saveDitherConfigClient } from '../api/dither-settings.client';

export { DEFAULT_DASHBOARD_DITHER_CONFIG, sanitizeDashboardDitherConfig };

let cachedRawJson: string | null = null;
let cachedSnapshot: DashboardDitherConfig = DEFAULT_DASHBOARD_DITHER_CONFIG;

export interface DashboardDitherContextValue {
  config: DashboardDitherConfig;
  setConfigFromServer: (next: DashboardDitherConfig) => void;
}

export const DashboardDitherContext = createContext<DashboardDitherContextValue | null>(null);

export const DITHER_SYNC_CHANNEL_NAME = 'oq:dither-studio-sync';

export function broadcastDitherConfigChange(next: DashboardDitherConfig): DashboardDitherConfig {
  const sanitized = saveDashboardDitherConfig(next);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<DashboardDitherConfig>(DASHBOARD_DITHER_CONFIG.CHANGE_EVENT, {
        detail: sanitized,
      }),
    );
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const ch = new BroadcastChannel(DITHER_SYNC_CHANNEL_NAME);
        ch.postMessage(sanitized);
        ch.close();
      } catch {
        // Ignore cross-tab channel restriction errors
      }
    }
  }
  return sanitized;
}

function getServerSnapshot(): DashboardDitherConfig {
  return DEFAULT_DASHBOARD_DITHER_CONFIG;
}

function getClientSnapshot(): DashboardDitherConfig {
  if (typeof window === 'undefined') return DEFAULT_DASHBOARD_DITHER_CONFIG;
  try {
    const raw = window.localStorage.getItem(DASHBOARD_DITHER_CONFIG.STORAGE_KEY);
    if (raw === cachedRawJson) return cachedSnapshot;
    cachedRawJson = raw;
    if (!raw || raw.length > DASHBOARD_DITHER_CONFIG.MAX_STORAGE_BYTES) {
      cachedSnapshot = DEFAULT_DASHBOARD_DITHER_CONFIG;
      return cachedSnapshot;
    }
    cachedSnapshot = sanitizeDashboardDitherConfig(JSON.parse(raw));
    return cachedSnapshot;
  } catch {
    cachedRawJson = null;
    cachedSnapshot = DEFAULT_DASHBOARD_DITHER_CONFIG;
    return cachedSnapshot;
  }
}

export function loadDashboardDitherConfig(): DashboardDitherConfig {
  return getClientSnapshot();
}

export function syncDashboardDitherCache(next: DashboardDitherConfig): DashboardDitherConfig {
  const sanitized = sanitizeDashboardDitherConfig(next);
  if (typeof window !== 'undefined') {
    try {
      const encoded = JSON.stringify(sanitized);
      if (encoded.length <= DASHBOARD_DITHER_CONFIG.MAX_STORAGE_BYTES) {
        window.localStorage.setItem(DASHBOARD_DITHER_CONFIG.STORAGE_KEY, encoded);
        cachedRawJson = encoded;
        cachedSnapshot = sanitized;
      }
    } catch {
      cachedSnapshot = sanitized;
    }
  }
  return sanitized;
}

export function saveDashboardDitherConfig(next: DashboardDitherConfig): DashboardDitherConfig {
  const sanitized = syncDashboardDitherCache(next);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<DashboardDitherConfig>(DASHBOARD_DITHER_CONFIG.CHANGE_EVENT, {
        detail: sanitized,
      }),
    );
  }
  return sanitized;
}

export function resetDashboardDitherConfig(): DashboardDitherConfig {
  const reset = {
    ...DEFAULT_DASHBOARD_DITHER_CONFIG,
    customColor: { ...DEFAULT_DASHBOARD_DITHER_CONFIG.customColor },
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(DASHBOARD_DITHER_CONFIG.STORAGE_KEY);
    } catch {
      // Ignore storage quota/privacy mode removal errors
    }
    cachedRawJson = null;
    cachedSnapshot = reset;
    window.dispatchEvent(
      new CustomEvent<DashboardDitherConfig>(DASHBOARD_DITHER_CONFIG.CHANGE_EVENT, {
        detail: reset,
      }),
    );
  }
  return reset;
}

function subscribeDitherConfig(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === DASHBOARD_DITHER_CONFIG.STORAGE_KEY) {
      onStoreChange();
    }
  };
  const handleLocalChange = () => onStoreChange();
  window.addEventListener('storage', handleStorage);
  window.addEventListener(DASHBOARD_DITHER_CONFIG.CHANGE_EVENT, handleLocalChange);
  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener(DASHBOARD_DITHER_CONFIG.CHANGE_EVENT, handleLocalChange);
  };
}

/** Reactive subscription to persisted dashboard dither settings backed by PostgreSQL + live context. */
export function useDashboardDitherConfig() {
  const ctx = useContext(DashboardDitherContext);
  const storeConfig = useSyncExternalStore(
    subscribeDitherConfig,
    getClientSnapshot,
    getServerSnapshot,
  );
  const config = ctx ? ctx.config : storeConfig;

  const saveConfig = useCallback(
    (next: DashboardDitherConfig) => {
      const sanitized = saveDashboardDitherConfig(next);
      ctx?.setConfigFromServer(sanitized);
      return sanitized;
    },
    [ctx],
  );

  const persistConfig = useCallback(
    async (next: DashboardDitherConfig): Promise<DashboardDitherConfig> => {
      const sanitized = sanitizeDashboardDitherConfig(next);
      const saved = await saveDitherConfigClient(sanitized);
      const synced = broadcastDitherConfigChange(saved.config);
      ctx?.setConfigFromServer(synced);
      return synced;
    },
    [ctx],
  );

  const resetConfig = useCallback(() => {
    const reset = resetDashboardDitherConfig();
    ctx?.setConfigFromServer(reset);
    return reset;
  }, [ctx]);

  return { config, saveConfig, persistConfig, resetConfig };
}
