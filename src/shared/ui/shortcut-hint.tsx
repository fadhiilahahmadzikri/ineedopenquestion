'use client';

import {
  formatForDisplay,
  isAppHotkey,
  useAppHotkeys,
  useFormatForDisplay,
  useHotkeyHint,
  useHotkeysContext,
  type AppHotkey,
  type Hotkey,
  type HotkeySequence,
} from '@/shared/hotkeys';
import { cn } from '@/shared/lib/utils';

type ShortcutInput = AppHotkey | Hotkey | HotkeySequence | null | undefined;

interface ShortcutHintProps {
  hotkey: ShortcutInput;
  /** Reveal only while modifier keys are held on the keyboard via useHotkeyHint. */
  revealOnMod?: boolean;
  className?: string;
}

function resolveDisplaySource(
  input: ShortcutInput,
  appHotkeys: ReturnType<typeof useAppHotkeys>,
) {
  if (!input) return null;
  if (isAppHotkey(input)) {
    const live = Object.entries(appHotkeys).find(([id]) => id === input.id)?.[1];
    return live?.hotkey ?? input.hotkey ?? null;
  }
  return input;
}

function ShortcutKbd({
  formatted,
  className,
}: {
  formatted: string;
  className?: string;
}) {
  return (
    <kbd
      data-slot="shortcut-hint"
      dir="ltr"
      className={cn(
        'inline-flex shrink-0 items-center gap-0.5 rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-tight text-foreground ring-1 ring-border/75',
        className,
      )}
    >
      {formatted}
    </kbd>
  );
}

function ConnectedShortcutHint({
  hotkey,
  revealOnMod,
  className,
}: {
  hotkey: AppHotkey | Hotkey | HotkeySequence;
  revealOnMod: boolean;
  className?: string;
}) {
  const appHotkeys = useAppHotkeys();
  const format = useFormatForDisplay();
  const displaySource = resolveDisplaySource(hotkey, appHotkeys);
  const hintVisible = useHotkeyHint(revealOnMod ? hotkey : null);

  if (!displaySource) return null;
  if (revealOnMod && !hintVisible) return null;

  const formatted = format(displaySource);
  if (!formatted) return null;

  return <ShortcutKbd formatted={formatted} className={className} />;
}

/**
 * Platform-aware keyboard shortcut badge powered by formatForDisplay and useHotkeyHint.
 * Gracefully degrades to static default formatting if mounted outside AppHotkeysProvider in tests.
 */
export function ShortcutHint({
  hotkey,
  revealOnMod = false,
  className,
}: ShortcutHintProps) {
  const ctx = useHotkeysContext();

  if (!hotkey) return null;

  if (!ctx?.appHotkeysStore) {
    if (revealOnMod) return null;
    const rawSource = isAppHotkey(hotkey) ? hotkey.hotkey : hotkey;
    if (!rawSource) return null;
    const formatted = formatForDisplay(rawSource);
    return formatted ? <ShortcutKbd formatted={formatted} className={className} /> : null;
  }

  return (
    <ConnectedShortcutHint hotkey={hotkey} revealOnMod={revealOnMod} className={className} />
  );
}
