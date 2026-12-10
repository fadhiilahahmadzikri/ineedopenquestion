import { afterEach, describe, expect, it } from 'vitest';
import {
  APP_HOTKEYS,
  findAppHotkeyConflicts,
  hasTextSelection,
  isEditableKeyboardTarget,
  loadCustomHotkeysFromStorage,
  loadSuspendCharacterKeysFromStorage,
  saveCustomHotkeysToStorage,
  saveSuspendCharacterKeysToStorage,
} from './index';

describe('shared hotkeys core registry and storage', () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  it('declares zero conflicting default hotkeys across mac, windows, and linux', () => {
    const conflicts = findAppHotkeyConflicts(APP_HOTKEYS, {
      platforms: ['mac', 'windows', 'linux'],
    });
    expect(conflicts).toEqual([]);
  });

  it('persists custom hotkeys and WCAG character-key suspension preference cleanly', () => {
    expect(loadCustomHotkeysFromStorage()).toEqual({});
    saveCustomHotkeysToStorage({
      'flowchart.save': 'Mod+Shift+S',
      'flowchart.toggleMinimap': ['G', 'M'],
      'nav.goSessions': null,
    });

    expect(loadCustomHotkeysFromStorage()).toEqual({
      'flowchart.save': 'Mod+Shift+S',
      'flowchart.toggleMinimap': ['G', 'M'],
      'nav.goSessions': null,
    });

    expect(loadSuspendCharacterKeysFromStorage()).toBe(false);
    saveSuspendCharacterKeysToStorage(true);
    expect(loadSuspendCharacterKeysFromStorage()).toBe(true);
  });

  it('guards editable text targets while allowing non-text inputs like color pickers', () => {
    const textInput = document.createElement('input');
    textInput.type = 'text';
    const textarea = document.createElement('textarea');
    const colorInput = document.createElement('input');
    colorInput.type = 'color';
    const button = document.createElement('button');

    expect(isEditableKeyboardTarget(textInput)).toBe(true);
    expect(isEditableKeyboardTarget(textarea)).toBe(true);
    expect(isEditableKeyboardTarget(colorInput)).toBe(false);
    expect(isEditableKeyboardTarget(button)).toBe(false);
    expect(hasTextSelection()).toBe(false);
  });
});
