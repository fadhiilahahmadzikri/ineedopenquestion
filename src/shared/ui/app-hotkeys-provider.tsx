'use client';

import {
  createContext,
  useCallback,
  useContext,
  useId,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import {
  APP_HOTKEYS,
  HotkeysProvider,
  getCustomHotkeysClientSnapshot,
  getCustomHotkeysServerSnapshot,
  getSuspendCharacterKeysServerSnapshot,
  loadSuspendCharacterKeysFromStorage,
  saveCustomHotkeysToStorage,
  saveSuspendCharacterKeysToStorage,
  subscribeHotkeyStorage,
  useHotkey,
  useHotkeysContext,
  type CustomHotkeys,
  type HotkeyPlatform,
} from '@/shared/hotkeys';

interface HotkeyCheatSheetControl {
  open: boolean;
  setOpen: (next: boolean | ((prev: boolean) => boolean)) => void;
  openCheatSheet: () => void;
  suspendCharacterKeys: boolean;
  setSuspendCharacterKeys: (suspended: boolean) => void;
}

const HotkeyCheatSheetContext = createContext<HotkeyCheatSheetControl | null>(null);

export function useHotkeyCheatSheetControl(): HotkeyCheatSheetControl {
  const ctx = useContext(HotkeyCheatSheetContext);
  if (!ctx) {
    return {
      open: false,
      setOpen: () => {},
      openCheatSheet: () => {},
      suspendCharacterKeys: false,
      setSuspendCharacterKeys: () => {},
    };
  }
  return ctx;
}

function GlobalCheatSheetHotkeyListener({ onToggle }: { onToggle: () => void }) {
  useHotkey(APP_HOTKEYS['help.shortcuts'], () => onToggle());
  return null;
}

export function AppHotkeysProvider({
  children,
  platform,
  initialCustomHotkeys,
}: {
  children: ReactNode;
  platform?: HotkeyPlatform;
  initialCustomHotkeys?: CustomHotkeys;
}) {
  const storedCustomHotkeys = useSyncExternalStore(
    subscribeHotkeyStorage,
    getCustomHotkeysClientSnapshot,
    getCustomHotkeysServerSnapshot,
  );
  const storedSuspendCharacterKeys = useSyncExternalStore(
    subscribeHotkeyStorage,
    loadSuspendCharacterKeysFromStorage,
    getSuspendCharacterKeysServerSnapshot,
  );

  const [overrideCustomHotkeys, setOverrideCustomHotkeys] = useState<CustomHotkeys | undefined>(
    initialCustomHotkeys,
  );
  const [cheatSheetOpen, setCheatSheetOpen] = useState(false);

  const effectiveCustomHotkeys =
    initialCustomHotkeys !== undefined ? overrideCustomHotkeys : storedCustomHotkeys;

  const handleCustomHotkeysChange = useCallback(
    (nextCustom: CustomHotkeys) => {
      if (initialCustomHotkeys !== undefined) {
        setOverrideCustomHotkeys(nextCustom);
      }
      saveCustomHotkeysToStorage(nextCustom);
    },
    [initialCustomHotkeys],
  );

  const handleSuspendCharacterKeys = useCallback((suspended: boolean) => {
    saveSuspendCharacterKeysToStorage(suspended);
  }, []);

  const openCheatSheet = useCallback(() => {
    setCheatSheetOpen(true);
  }, []);

  const toggleCheatSheet = useCallback(() => {
    setCheatSheetOpen((prev) => !prev);
  }, []);

  const controlValue = useMemo<HotkeyCheatSheetControl>(
    () => ({
      open: cheatSheetOpen,
      setOpen: setCheatSheetOpen,
      openCheatSheet,
      suspendCharacterKeys: storedSuspendCharacterKeys,
      setSuspendCharacterKeys: handleSuspendCharacterKeys,
    }),
    [cheatSheetOpen, handleSuspendCharacterKeys, openCheatSheet, storedSuspendCharacterKeys],
  );

  return (
    <HotkeyCheatSheetContext.Provider value={controlValue}>
      <HotkeysProvider
        appHotkeys={APP_HOTKEYS}
        customHotkeys={effectiveCustomHotkeys}
        onCustomHotkeysChange={handleCustomHotkeysChange}
        suspendCharacterKeys={storedSuspendCharacterKeys}
        defaultOptions={platform ? { platform } : undefined}
      >
        <GlobalCheatSheetHotkeyListener onToggle={toggleCheatSheet} />
        {children}
      </HotkeysProvider>
    </HotkeyCheatSheetContext.Provider>
  );
}

/**
 * Wraps dialogs, drawers, or workspace portals in an isolated HotkeysProvider scope.
 * Automatically seeds APP_HOTKEYS when rendered standalone inside unit tests.
 */
export function HotkeysScopeGate({
  scope,
  exclusive = true,
  enabled = true,
  allowScopes,
  platform,
  children,
}: {
  scope?: string;
  exclusive?: boolean;
  enabled?: boolean;
  allowScopes?: readonly string[];
  platform?: HotkeyPlatform;
  children: ReactNode;
}) {
  const autoId = useId();
  const ctx = useHotkeysContext();
  const resolvedScope = scope ?? `overlay-${autoId}`;
  const exclusiveOption =
    exclusive && allowScopes && allowScopes.length > 0
      ? { allow: allowScopes }
      : exclusive;

  return (
    <HotkeysProvider
      appHotkeys={ctx?.appHotkeysStore ? undefined : APP_HOTKEYS}
      scope={resolvedScope}
      exclusive={exclusiveOption}
      enabled={enabled}
      defaultOptions={platform ? { platform } : undefined}
    >
      {children}
    </HotkeysProvider>
  );
}
