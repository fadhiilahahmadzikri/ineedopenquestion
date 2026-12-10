import { HOTKEYS_CONFIG } from '@/shared/config';
import type { AppCustomHotkeysMap } from './app-hotkeys';
import type { CustomHotkeys, Hotkey } from './react-hotkeys';

const SERVER_EMPTY_CUSTOM_HOTKEYS: CustomHotkeys = {};

function canUseLocalStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function loadCustomHotkeysFromStorage(): CustomHotkeys {
  if (!canUseLocalStorage()) return SERVER_EMPTY_CUSTOM_HOTKEYS;
  try {
    const raw = window.localStorage.getItem(HOTKEYS_CONFIG.CUSTOM_HOTKEYS_STORAGE_KEY);
    if (!raw || raw.length > HOTKEYS_CONFIG.MAX_STORAGE_BYTES) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const sanitized: AppCustomHotkeysMap = {};
    for (const [id, binding] of Object.entries(parsed)) {
      if (
        binding === null ||
        typeof binding === 'string' ||
        (Array.isArray(binding) && binding.every((step) => typeof step === 'string'))
      ) {
        (sanitized as Record<string, Hotkey | null>)[id] = binding as Hotkey | null;
      }
    }
    return sanitized as CustomHotkeys;
  } catch {
    return {};
  }
}

let cachedCustomRaw: string | null | undefined;
let cachedCustomValue: CustomHotkeys = SERVER_EMPTY_CUSTOM_HOTKEYS;
const hotkeyStorageListeners = new Set<() => void>();

function notifyHotkeyStorageListeners() {
  for (const listener of hotkeyStorageListeners) {
    listener();
  }
}

export function getCustomHotkeysClientSnapshot(): CustomHotkeys {
  if (!canUseLocalStorage()) return SERVER_EMPTY_CUSTOM_HOTKEYS;
  const raw = window.localStorage.getItem(HOTKEYS_CONFIG.CUSTOM_HOTKEYS_STORAGE_KEY);
  if (raw !== cachedCustomRaw) {
    cachedCustomRaw = raw;
    cachedCustomValue = loadCustomHotkeysFromStorage();
  }
  return cachedCustomValue;
}

export function getCustomHotkeysServerSnapshot(): CustomHotkeys {
  return SERVER_EMPTY_CUSTOM_HOTKEYS;
}

export function saveCustomHotkeysToStorage(customHotkeys: CustomHotkeys): void {
  if (!canUseLocalStorage()) return;
  try {
    const encoded = JSON.stringify(customHotkeys);
    if (encoded.length > HOTKEYS_CONFIG.MAX_STORAGE_BYTES) return;
    window.localStorage.setItem(HOTKEYS_CONFIG.CUSTOM_HOTKEYS_STORAGE_KEY, encoded);
    cachedCustomRaw = encoded;
    cachedCustomValue = customHotkeys;
    notifyHotkeyStorageListeners();
  } catch {
    // Ignore storage quota or private-browsing restrictions cleanly.
  }
}

export function loadSuspendCharacterKeysFromStorage(): boolean {
  if (!canUseLocalStorage()) return false;
  try {
    return window.localStorage.getItem(HOTKEYS_CONFIG.SUSPEND_CHARACTER_KEYS_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function getSuspendCharacterKeysServerSnapshot(): boolean {
  return false;
}

export function saveSuspendCharacterKeysToStorage(suspended: boolean): void {
  if (!canUseLocalStorage()) return;
  try {
    window.localStorage.setItem(
      HOTKEYS_CONFIG.SUSPEND_CHARACTER_KEYS_STORAGE_KEY,
      suspended ? 'true' : 'false',
    );
    notifyHotkeyStorageListeners();
  } catch {
    // Ignore storage quota or private-browsing restrictions cleanly.
  }
}

export function subscribeHotkeyStorage(onStoreChange: () => void): () => void {
  hotkeyStorageListeners.add(onStoreChange);
  if (typeof window === 'undefined') {
    return () => {
      hotkeyStorageListeners.delete(onStoreChange);
    };
  }
  const handleStorage = (event: StorageEvent) => {
    if (
      event.key === HOTKEYS_CONFIG.CUSTOM_HOTKEYS_STORAGE_KEY ||
      event.key === HOTKEYS_CONFIG.SUSPEND_CHARACTER_KEYS_STORAGE_KEY ||
      event.key === null
    ) {
      cachedCustomRaw = undefined;
      onStoreChange();
    }
  };
  window.addEventListener('storage', handleStorage);
  return () => {
    hotkeyStorageListeners.delete(onStoreChange);
    window.removeEventListener('storage', handleStorage);
  };
}
