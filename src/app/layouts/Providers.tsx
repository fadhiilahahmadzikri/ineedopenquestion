'use client';

import { Suspense, type ReactNode } from 'react';
import {
  AppHotkeysProvider,
  useHotkeyCheatSheetControl,
} from '@/shared/ui/app-hotkeys-provider';
import { HotkeyCheatSheetDialog } from '@/shared/ui/hotkey-cheat-sheet-dialog';
import { NavigationProgressBar } from '@/shared/ui/navigation-progress-bar';
import { QueryProvider } from './QueryProvider';
import { ToasterProvider } from './ToasterProvider';

function GlobalCheatSheetHost() {
  const {
    open,
    setOpen,
    suspendCharacterKeys,
    setSuspendCharacterKeys,
  } = useHotkeyCheatSheetControl();

  return (
    <HotkeyCheatSheetDialog
      open={open}
      onOpenChange={setOpen}
      suspendCharacterKeys={suspendCharacterKeys}
      onSuspendCharacterKeysChange={setSuspendCharacterKeys}
    />
  );
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <AppHotkeysProvider>
      <QueryProvider>
        <Suspense fallback={null}>
          <NavigationProgressBar />
        </Suspense>
        {children}
        <GlobalCheatSheetHost />
        <ToasterProvider />
      </QueryProvider>
    </AppHotkeysProvider>
  );
}
