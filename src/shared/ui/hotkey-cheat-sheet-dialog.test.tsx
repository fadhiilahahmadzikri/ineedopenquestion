import { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HOTKEYS_CONFIG } from '@/shared/config';
import { APP_HOTKEYS, formatForDisplay, useHotkey } from '@/shared/hotkeys';
import { AppHotkeysProvider, useHotkeyCheatSheetControl } from './app-hotkeys-provider';
import { HotkeyCheatSheetDialog } from './hotkey-cheat-sheet-dialog';

function CheatSheetHarness({
  onOuterShortcut,
}: {
  onOuterShortcut?: () => void;
}) {
  const cheatSheet = useHotkeyCheatSheetControl();
  const [backgroundEnabled] = useState(true);

  useHotkey(
    APP_HOTKEYS['flowchart.save'],
    () => {
      onOuterShortcut?.();
    },
    { enabled: backgroundEnabled },
  );
  useHotkey(APP_HOTKEYS['nav.sidebarToggle'], () => {});

  return (
    <>
      <button type="button" onClick={cheatSheet.openCheatSheet}>
        Buka Pintasan
      </button>
      <HotkeyCheatSheetDialog
        open={cheatSheet.open}
        onOpenChange={cheatSheet.setOpen}
        suspendCharacterKeys={cheatSheet.suspendCharacterKeys}
        onSuspendCharacterKeysChange={cheatSheet.setSuspendCharacterKeys}
      />
    </>
  );
}

describe('HotkeyCheatSheetDialog & exclusive overlay scoping', () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  it('lists categorized shortcuts via useAppHotkeyList, filters by search, and suspends background hotkeys while open', () => {
    const outerSpy = vi.fn();
    render(
      <AppHotkeysProvider platform="windows">
        <CheatSheetHarness onOuterShortcut={outerSpy} />
      </AppHotkeysProvider>,
    );

    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Buka Pintasan' }));
    });

    expect(screen.getByText('Pintasan Keyboard Aplikasi')).toBeInTheDocument();
    expect(screen.getByText('Simpan Perubahan Flowchart')).toBeInTheDocument();
    expect(screen.getByText('Buka/Tutup Sidebar')).toBeInTheDocument();

    // Exclusive cheat-sheet scope must suspend outer page hotkeys such as Mod+S.
    act(() => {
      fireEvent.keyDown(document, { key: 's', code: 'KeyS', ctrlKey: true });
    });
    expect(outerSpy).not.toHaveBeenCalled();

    const searchInput = screen.getByRole('textbox', { name: 'Cari pintasan keyboard' });
    act(() => {
      fireEvent.change(searchInput, { target: { value: 'Peta Kanvas' } });
    });
    expect(screen.getByText('Tampilkan/Sembunyikan Peta Kanvas')).toBeInTheDocument();
    expect(screen.queryByText('Simpan Perubahan Flowchart')).not.toBeInTheDocument();
  });

  it('rejects conflicting recordings via onReject without saving and persists valid rebindings + WCAG 2.1.4 switch', () => {
    render(
      <AppHotkeysProvider platform="windows">
        <CheatSheetHarness />
      </AppHotkeysProvider>,
    );

    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Buka Pintasan' }));
    });

    const recordButton = screen.getByRole('button', {
      name: 'Ubah pintasan Simpan Perubahan Flowchart',
    });
    act(() => {
      fireEvent.click(recordButton);
    });

    // Mod+B is already owned by nav.sidebarToggle -> detectConflicts + validate must reject it.
    act(() => {
      fireEvent.keyDown(document, { key: 'b', code: 'KeyB', ctrlKey: true });
      fireEvent.keyUp(document, { key: 'b', code: 'KeyB', ctrlKey: true });
      fireEvent.keyDown(document, { key: 'Enter', code: 'Enter' });
      fireEvent.keyUp(document, { key: 'Enter', code: 'Enter' });
    });

    const alertEl = screen.getByRole('alert');
    expect(alertEl).toHaveTextContent('Bentrok dengan "Buka/Tutup Sidebar"');
    expect(window.localStorage.getItem(HOTKEYS_CONFIG.CUSTOM_HOTKEYS_STORAGE_KEY)).toBeNull();

    // Clear rejected conflicting step with Backspace, then record an unused chord Mod+Shift+S and commit with Enter.
    act(() => {
      fireEvent.keyDown(document, { key: 'Backspace', code: 'Backspace' });
      fireEvent.keyUp(document, { key: 'Backspace', code: 'Backspace' });
      fireEvent.keyDown(document, {
        key: 'S',
        code: 'KeyS',
        ctrlKey: true,
        shiftKey: true,
      });
      fireEvent.keyUp(document, {
        key: 'S',
        code: 'KeyS',
        ctrlKey: true,
        shiftKey: true,
      });
      fireEvent.keyDown(document, { key: 'Enter', code: 'Enter' });
      fireEvent.keyUp(document, { key: 'Enter', code: 'Enter' });
    });

    const persisted = JSON.parse(
      window.localStorage.getItem(HOTKEYS_CONFIG.CUSTOM_HOTKEYS_STORAGE_KEY) ?? '{}',
    );
    expect(persisted['flowchart.save']).toBeTruthy();
    expect(screen.getByText('Kustom')).toBeInTheDocument();
    expect(
      screen.getByText(formatForDisplay(persisted['flowchart.save'], { platform: 'windows' })),
    ).toBeInTheDocument();

    // Resetting restores default binding.
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Reset Semua' }));
    });
    const afterReset = JSON.parse(
      window.localStorage.getItem(HOTKEYS_CONFIG.CUSTOM_HOTKEYS_STORAGE_KEY) ?? '{}',
    );
    expect(afterReset).toEqual({});

    // WCAG 2.1.4 switch toggles suspendCharacterKeys storage.
    const wcagSwitch = screen.getByRole('switch', {
      name: 'Nonaktifkan pintasan satu huruf tanpa Ctrl atau Cmd',
    });
    act(() => {
      fireEvent.click(wcagSwitch);
    });
    expect(
      window.localStorage.getItem(HOTKEYS_CONFIG.SUSPEND_CHARACTER_KEYS_STORAGE_KEY),
    ).toBe('true');
  });
});
