'use client';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  DEFAULT_QR_STUDIO_CONFIG,
  QR_STUDIO_LIMITS,
  type QrStudioConfig,
} from '@/shared/config';

const StudioQrConfigContext = createContext<QrStudioConfig>(DEFAULT_QR_STUDIO_CONFIG);

export interface StudioQrConfigProviderProps {
  initialConfig?: QrStudioConfig;
  children: ReactNode;
}

/**
 * Broadcasts saved QR appearance updates across open components and browser tabs.
 */
export function broadcastQrConfigChange(nextConfig: QrStudioConfig): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<QrStudioConfig>(QR_STUDIO_LIMITS.CHANGE_EVENT, {
      detail: nextConfig,
    }),
  );
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const ch = new BroadcastChannel(QR_STUDIO_LIMITS.SYNC_CHANNEL_NAME);
      ch.postMessage(nextConfig);
      ch.close();
    } catch {
      // Ignore cross-tab channel restriction errors
    }
  }
}

/**
 * Hydrates SSR-resolved QR studio settings and reacts immediately to saves in QR Studio.
 */
export function StudioQrConfigProvider({
  initialConfig = DEFAULT_QR_STUDIO_CONFIG,
  children,
}: StudioQrConfigProviderProps) {
  const [override, setOverride] = useState<{
    base: QrStudioConfig;
    value: QrStudioConfig;
  } | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleChange = (event: Event) => {
      const custom = event as CustomEvent<QrStudioConfig | undefined>;
      if (custom.detail && typeof custom.detail === 'object') {
        setOverride({ base: initialConfig, value: custom.detail });
      }
    };
    window.addEventListener(QR_STUDIO_LIMITS.CHANGE_EVENT, handleChange);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel(QR_STUDIO_LIMITS.SYNC_CHANNEL_NAME);
        bc.onmessage = (msg) => {
          if (msg.data && typeof msg.data === 'object') {
            setOverride({ base: initialConfig, value: msg.data as QrStudioConfig });
          }
        };
      } catch {
        bc = null;
      }
    }

    return () => {
      window.removeEventListener(QR_STUDIO_LIMITS.CHANGE_EVENT, handleChange);
      bc?.close();
    };
  }, [initialConfig]);

  const liveConfig =
    override && override.base === initialConfig ? override.value : initialConfig;

  return (
    <StudioQrConfigContext.Provider value={liveConfig}>
      {children}
    </StudioQrConfigContext.Provider>
  );
}

export function useStudioQrConfig(): QrStudioConfig {
  return useContext(StudioQrConfigContext);
}
