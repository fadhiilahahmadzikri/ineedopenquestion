import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { APP_HOTKEYS, formatForDisplay, useHotkey } from '@/shared/hotkeys';
import { AppHotkeysProvider } from './app-hotkeys-provider';
import { ShortcutHint } from './shortcut-hint';

function SidebarShortcutProbe({ revealOnMod = false }: { revealOnMod?: boolean }) {
  useHotkey(APP_HOTKEYS['nav.sidebarToggle'], () => {});
  return <ShortcutHint hotkey={APP_HOTKEYS['nav.sidebarToggle']} revealOnMod={revealOnMod} />;
}

describe('ShortcutHint', () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  it('formats platform labels cleanly across windows and mac', () => {
    const winResult = render(
      <AppHotkeysProvider platform="windows">
        <SidebarShortcutProbe />
      </AppHotkeysProvider>,
    );
    expect(screen.getByText(formatForDisplay('Mod+B', { platform: 'windows' }))).toBeInTheDocument();
    winResult.unmount();

    render(
      <AppHotkeysProvider platform="mac">
        <SidebarShortcutProbe />
      </AppHotkeysProvider>,
    );
    expect(screen.getByText(formatForDisplay('Mod+B', { platform: 'mac' }))).toBeInTheDocument();
  });

  it('reveals revealOnMod hints only while the matching modifier key is held', () => {
    render(
      <AppHotkeysProvider platform="windows">
        <SidebarShortcutProbe revealOnMod />
      </AppHotkeysProvider>,
    );

    const expectedLabel = formatForDisplay('Mod+B', { platform: 'windows' });
    expect(screen.queryByText(expectedLabel)).not.toBeInTheDocument();

    act(() => {
      fireEvent.keyDown(document, { key: 'Control', code: 'ControlLeft', ctrlKey: true });
    });
    expect(screen.getByText(expectedLabel)).toBeInTheDocument();

    act(() => {
      fireEvent.keyUp(document, { key: 'Control', code: 'ControlLeft', ctrlKey: false });
    });
    expect(screen.queryByText(expectedLabel)).not.toBeInTheDocument();
  });

  it('tracks live customHotkeys updates inside displayed ShortcutHint badges', () => {
    const onSave = vi.fn();
    function SaveProbe() {
      useHotkey(APP_HOTKEYS['flowchart.save'], onSave);
      return <ShortcutHint hotkey={APP_HOTKEYS['flowchart.save']} />;
    }

    render(
      <AppHotkeysProvider
        platform="windows"
        initialCustomHotkeys={{ 'flowchart.save': 'Mod+Shift+S' }}
      >
        <SaveProbe />
      </AppHotkeysProvider>,
    );

    expect(
      screen.getByText(formatForDisplay('Mod+Shift+S', { platform: 'windows' })),
    ).toBeInTheDocument();
  });
});
