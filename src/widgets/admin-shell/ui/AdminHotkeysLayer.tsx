'use client';

import type { ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { PAGE_ROUTES } from '@/shared/config';
import {
  HotkeysProvider,
  useAppHotkeys,
  useHotkey,
  type HotkeyPlatform,
} from '@/shared/hotkeys';

function AdminNavigationHotkeysBinding() {
  const router = useRouter();
  const appHotkeys = useAppHotkeys();

  useHotkey(appHotkeys['nav.goDashboard'], () => {
    router.push(PAGE_ROUTES.ADMIN_HOME);
  });
  useHotkey(appHotkeys['nav.goInterviews'], () => {
    router.push(PAGE_ROUTES.ADMIN_HOME);
  });
  useHotkey(appHotkeys['nav.goSessions'], () => {
    router.push(PAGE_ROUTES.ADMIN_SESSIONS);
  });

  return null;
}

/**
 * Propagates SSR-detected platform into nested HotkeysProvider and registers
 * global Go-to sequence shortcuts inside authenticated admin routes.
 */
export function AdminHotkeysLayer({
  platform,
  children,
}: {
  platform?: HotkeyPlatform;
  children: ReactNode;
}) {
  return (
    <HotkeysProvider defaultOptions={platform ? { platform } : undefined}>
      <AdminNavigationHotkeysBinding />
      {children}
    </HotkeysProvider>
  );
}
