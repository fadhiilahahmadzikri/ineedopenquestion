import type { HotkeyPlatform } from '@tanstack/react-hotkeys';

export type { HotkeyPlatform };

/**
 * Server-safe OS platform detection for SSR HotkeysProvider initialization
 * without importing React context/hooks into Server Components.
 */
export function detectPlatform(userAgent?: string | null): HotkeyPlatform {
  let platform = '';
  let agent = userAgent;
  if (agent == null) {
    if (typeof navigator === 'undefined') return 'linux';
    platform = navigator.platform?.toLowerCase() ?? '';
    agent = navigator.userAgent ?? '';
  }
  const normalized = agent.toLowerCase();
  if (platform.includes('mac') || normalized.includes('mac')) return 'mac';
  if (platform.includes('win') || normalized.includes('win')) return 'windows';
  return 'linux';
}
