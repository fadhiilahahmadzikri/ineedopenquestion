'use client';

import { useActiveDitherThemeMode } from '../lib/use-active-theme-mode';
import { useDashboardDitherConfig } from '../model/background-config-storage';
import { DitherBackground } from './DitherBackground';

/**
 * Ambient background layer mounted inside `<SidebarInset id="main-content">` across
 * all Admin and Master Admin pages, reactive to `localStorage` studio updates.
 */
export function DashboardDitherLayer() {
  const { config } = useDashboardDitherConfig();
  const mode = useActiveDitherThemeMode();

  if (!config.enabled) {
    return null;
  }

  return (
    <DitherBackground
      data-slot="dashboard-dither-layer"
      config={config}
      mode={mode}
      transparentBackground
      className="pointer-events-none absolute inset-0 z-0"
    />
  );
}
