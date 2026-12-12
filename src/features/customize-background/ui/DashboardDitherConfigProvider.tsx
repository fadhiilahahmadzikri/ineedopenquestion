'use client';

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  DASHBOARD_DITHER_CONFIG,
  DEFAULT_DASHBOARD_DITHER_CONFIG,
  type DashboardDitherConfig,
} from '@/shared/config';
import {
  DITHER_SYNC_CHANNEL_NAME,
  DashboardDitherContext,
  syncDashboardDitherCache,
} from '../model/background-config-storage';

interface DashboardDitherConfigProviderProps {
  initialConfig?: DashboardDitherConfig;
  children: ReactNode;
}

export function DashboardDitherConfigProvider({
  initialConfig = DEFAULT_DASHBOARD_DITHER_CONFIG,
  children,
}: DashboardDitherConfigProviderProps) {
  const [override, setOverride] = useState<{
    base: DashboardDitherConfig;
    value: DashboardDitherConfig;
  } | null>(null);

  useEffect(() => {
    syncDashboardDitherCache(initialConfig);
  }, [initialConfig]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleChange = (event: Event) => {
      const custom = event as CustomEvent<DashboardDitherConfig | undefined>;
      if (custom.detail && typeof custom.detail === 'object') {
        setOverride({ base: initialConfig, value: custom.detail });
      }
    };
    window.addEventListener(DASHBOARD_DITHER_CONFIG.CHANGE_EVENT, handleChange);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel(DITHER_SYNC_CHANNEL_NAME);
        bc.onmessage = (msg) => {
          if (msg.data && typeof msg.data === 'object') {
            setOverride({ base: initialConfig, value: msg.data as DashboardDitherConfig });
          }
        };
      } catch {
        bc = null;
      }
    }

    return () => {
      window.removeEventListener(DASHBOARD_DITHER_CONFIG.CHANGE_EVENT, handleChange);
      bc?.close();
    };
  }, [initialConfig]);

  const config =
    override && override.base === initialConfig ? override.value : initialConfig;

  const setConfigFromServer = useCallback(
    (next: DashboardDitherConfig) => {
      setOverride({ base: initialConfig, value: next });
    },
    [initialConfig],
  );

  const value = useMemo(
    () => ({
      config,
      setConfigFromServer,
    }),
    [config, setConfigFromServer],
  );

  return (
    <DashboardDitherContext.Provider value={value}>{children}</DashboardDitherContext.Provider>
  );
}
