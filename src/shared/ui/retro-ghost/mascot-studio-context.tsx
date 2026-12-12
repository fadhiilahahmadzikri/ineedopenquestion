'use client';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  DEFAULT_MASCOT_CONFIG,
  MASCOT_STUDIO_CONFIG,
  type MascotStudioConfig,
} from '@/shared/config';

const StudioMascotConfigContext = createContext<MascotStudioConfig>(DEFAULT_MASCOT_CONFIG);

export interface StudioMascotConfigProviderProps {
  initialConfig?: MascotStudioConfig;
  children: ReactNode;
}

const MASCOT_SYNC_CHANNEL_NAME = 'oq:mascot-studio-sync';

/** Broadcasts freshly persisted DB mascot configuration to all mounted instances across tabs cleanly. */
export function broadcastMascotConfigChange(nextConfig: MascotStudioConfig): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<MascotStudioConfig>(MASCOT_STUDIO_CONFIG.CHANGE_EVENT, {
      detail: nextConfig,
    }),
  );
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const ch = new BroadcastChannel(MASCOT_SYNC_CHANNEL_NAME);
      ch.postMessage(nextConfig);
      ch.close();
    } catch {
      // Ignore cross-tab channel restriction errors
    }
  }
}

/**
 * Hydrates server-resolved mascot settings from SSR across routes and updates immediately when
 * an administrator saves changes inside Maskot Studio.
 */
export function StudioMascotConfigProvider({
  initialConfig = DEFAULT_MASCOT_CONFIG,
  children,
}: StudioMascotConfigProviderProps) {
  const [override, setOverride] = useState<{
    base: MascotStudioConfig;
    value: MascotStudioConfig;
  } | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleChange = (event: Event) => {
      const custom = event as CustomEvent<MascotStudioConfig | undefined>;
      if (custom.detail && typeof custom.detail === 'object') {
        setOverride({ base: initialConfig, value: custom.detail });
      }
    };
    window.addEventListener(MASCOT_STUDIO_CONFIG.CHANGE_EVENT, handleChange);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel(MASCOT_SYNC_CHANNEL_NAME);
        bc.onmessage = (msg) => {
          if (msg.data && typeof msg.data === 'object') {
            setOverride({ base: initialConfig, value: msg.data as MascotStudioConfig });
          }
        };
      } catch {
        bc = null;
      }
    }

    return () => {
      window.removeEventListener(MASCOT_STUDIO_CONFIG.CHANGE_EVENT, handleChange);
      bc?.close();
    };
  }, [initialConfig]);

  const liveConfig =
    override && override.base === initialConfig ? override.value : initialConfig;

  return (
    <StudioMascotConfigContext.Provider value={liveConfig}>
      {children}
    </StudioMascotConfigContext.Provider>
  );
}

export function useStudioMascotConfig(): MascotStudioConfig {
  return useContext(StudioMascotConfigContext);
}
