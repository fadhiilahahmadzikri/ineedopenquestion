'use client';

import { Suspense, type ReactNode } from 'react';
import type { MascotStudioConfig } from '@/shared/config';
import {
  AppHotkeysProvider,
  useHotkeyCheatSheetControl,
} from '@/shared/ui/app-hotkeys-provider';
import { HotkeyCheatSheetDialog } from '@/shared/ui/hotkey-cheat-sheet-dialog';
import { NavigationProgressBar } from '@/shared/ui/navigation-progress-bar';
import { StudioMascotConfigProvider } from '@/shared/ui/retro-ghost';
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

export function Providers({
  children,
  initialMascotConfig,
}: {
  children: ReactNode;
  initialMascotConfig?: MascotStudioConfig;
}) {
  return (
    <AppHotkeysProvider>
      <QueryProvider>
        <StudioMascotConfigProvider initialConfig={initialMascotConfig}>
          <Suspense fallback={null}>
            <NavigationProgressBar />
          </Suspense>
          {children}
          <GlobalCheatSheetHost />
          <ToasterProvider />
        </StudioMascotConfigProvider>
      </QueryProvider>
    </AppHotkeysProvider>
  );
}
