TanStack Hotkeys is a type-safe, framework-agnostic keyboard shortcut library for modern web apps. It handles cross-platform modifiers, multi-key sequences, scopes, centralized app hotkeys, shortcut recording, display formatting, and live key state through one shared core, with first-class adapters for React, Preact, Solid, Angular, Vue, Svelte, Lit, Alpine, Ember, Octane, and vanilla JavaScript.
bun add @tanstack/react-hotkeys
Keyboard shortcuts sound like a small problem until you try to ship them properly. We have spent nearly a year working to get keyboard shortcuts right across operating systems, international keyboard layouts, browsers, and assistive technology. The problem goes much deeper than a keydown handler, and even AI coding tools routinely miss the subtle browser quirks and accessibility rules that break shortcuts for real users.

TanStack Hotkeys exists so you do not have to rediscover those edge cases yourself. You can start with a single shortcut and zero configuration, and get sensible behavior out of the box:

tsx

import { useHotkey } from '@tanstack/react-hotkeys'

function Editor() {
  // Maps to Cmd+S on macOS and Ctrl+S on Windows/Linux, blocks the browser's
  // Save Page dialog, still fires inside the textarea, and cleans up on unmount
  useHotkey('Mod+S', () => saveDocument())

  return <textarea />
}
Important

TanStack Hotkeys is currently in beta and its API may still change. Early adopters are encouraged to report edge cases across keyboard layouts, locales, and operating systems.

Why not write your own keydown listeners?#
On the surface, a keyboard shortcut looks like a three-line addEventListener('keydown', ...) call. For one shortcut on a US Mac in Chrome, it works. Then real users show up, and a pile of browser, OS, and accessibility edge cases hits all at once.

Here is what TanStack Hotkeys handles for you under the hood:

Cross-platform Mod resolution: maps Mod to Command on macOS and Control on Windows and Linux without manual isMac checks.
Smart text-input protection: ignores typing keys like K or ? inside <input>, <textarea>, <select>, contenteditable, and open shadow roots while letting Mod+S, Escape, function keys, and media keys through.
Native control and ARIA widget safety: stops global shortcuts from hijacking Space, Enter, and arrow keys when focus is on buttons, checkboxes, sliders, links, menus, listboxes, tabs, or grids.
International keyboard layouts: matches logical characters on QWERTY, AZERTY, QWERTZ, and Dvorak, and falls back cleanly on Russian, Greek, Hebrew, and other non-Latin layouts so shortcuts keep working without switching languages.
macOS Option and Command+Shift quirks: compensates for macOS transforming characters when Option is held (Option+S typing ß) and reporting unshifted keys under Command+Shift.
Dead keys and the digit row: keeps Mod+1 working on layouts like French AZERTY where unshifted number keys type & or é, without breaking browser zoom (Mod+- / Mod++).
AltGr character input: prevents Windows and Linux AltGr characters like @ or € from accidentally firing Control+Alt shortcuts while typing.
IME composition safety: pauses hotkeys while users compose Japanese, Chinese, or Korean text, including the extra Enter Safari fires right after composition finishes.
Stuck-key recovery: clears held keys when the user switches apps, hides the tab, opens a native context menu, or releases Command on macOS (where the OS swallows keyup events).
Exact modifier matching and auto-repeat control: keeps Mod+Z from firing on Mod+Shift+Z, prevents key repeat on toggles with requireReset, and supports reliable keyup triggers.
Multi-key sequence state machines: tracks Vim-style sequences (G H, Mod+K then Mod+C) with timeouts, shared prefixes, and automatic resets without auto-repeat double-triggering.
Open overlay and UI library coordination: lets native <dialog>, popover, and ARIA dialogs or menus claim Escape first, and, with ignoreDefaultPrevented, skips keys already handled by libraries like Radix UI, shadcn/ui, Tiptap, or CodeMirror.
Nested and exclusive scopes: lets dialogs, drawers, and tabs override Escape or Mod+S cleanly and pause background shortcuts without threading enabled flags everywhere.
WCAG 2.1.4 accessibility compliance: provides a single suspendCharacterKeys switch so speech-input users and people with motor tremors can disable single-key shortcuts without breaking Mod shortcuts.
Screen reader announcements: formats valid aria-keyshortcuts attributes that appear only while a shortcut can actually fire.
Platform and layout-aware display labels: renders ⌘ S on macOS and Ctrl+S elsewhere, translates physical codes like [KeyW] to the user's real layout in Chromium, and prevents label reversal on right-to-left (dir="rtl") pages.
SSR and hydration safety: pass detectPlatform(userAgent) from the request on the server, and server-rendered shortcut labels match the browser without hydration warnings or layout flashes.
Single shared DOM listeners and fresh closures: attaches at most one keydown and keyup listener per target regardless of how many shortcuts you register, and always calls your latest framework callback without dependency arrays.
App-wide registries and user rebinding: keeps cheat sheets, command palettes, and conflict checks accurate even for shortcuts on routes that have not mounted yet.
...and much, much more that you do not even want to think about. Did your eyes start to glaze over while reading this? 😴

You should not have to think about problems like these, but today's browsers make them unavoidable. Let TanStack Hotkeys handle these edge cases so you can focus on building your app instead of debugging keyboard shortcuts.

See Sensible Defaults to read the reasoning behind every default.

Start small, add more when you need it#
Nothing in TanStack Hotkeys requires upfront boilerplate or a root provider. Start by registering shortcuts inside the components that own an action, and layer in the rest of the library only as your app grows.

Multiple shortcuts and multi-key sequences#
When a component needs several shortcuts (including dynamic lists from state or props), register them together in one call. Pass an array of chords anywhere a hotkey is accepted to create Vim-style or multi-step sequences:

tsx

import { useHotkeys } from '@tanstack/react-hotkeys'

function Workspace({ isReadOnly }: { isReadOnly: boolean }) {
  useHotkeys(
    [
      { hotkey: 'Mod+K', callback: () => openSearch() },
      // Sequences press one step after another within 1 second by default
      { hotkey: ['G', 'H'], callback: () => goHome() },
      { hotkey: ['Mod+K', 'Mod+C'], callback: () => commentSelection() },
    ],
    // Shared options apply to every item in the list
    { enabled: !isReadOnly },
  )
}
See Hotkeys and Sequences.

Type-safe, cross-platform bindings#
TypeScript autocompletes valid chord strings and catches invalid modifier order, typos, and ambiguous Shift+symbol strings while you type. Use logical characters (Mod+S) to follow the user's keyboard layout, physical bracketed codes ([KeyW]) to follow key positions in games or canvas tools, or platform objects when operating systems expect completely different keys:

tsx

// Logical binding follows the character printed on the user's keyboard
useHotkey('Mod+S', () => save())

// Physical binding follows the US W key position (Z on French AZERTY)
useHotkey('[KeyW]', () => moveUp())

// Different defaults per OS, plus alternates that fire the same callback
useHotkey({ default: 'Mod+Y', mac: 'Mod+Shift+Z' }, () => redo())
useHotkey({ default: 'Space', alternates: ['K', 'MediaPlayPause'] }, () => togglePlay())

// Compile-time errors catch mistakes before runtime:
// useHotkey('Shift+Mod+S', save) -> Mod must come before Shift
// useHotkey('Shift+/', openHelp) -> write '?' for the character or 'Shift+[Slash]' for position
See Choosing Valid Hotkeys and Key Matching & Layouts.

Display formatting and accessibility#
Store and register raw hotkey strings like 'Mod+S', then format them at render time for both visible labels and aria-keyshortcuts. Labels adapt to the user's OS and keyboard layout while staying in sync with your real bindings:

tsx

import { useFormatForAria, useFormatForDisplay, useHotkey } from '@tanstack/react-hotkeys'

function SaveButton() {
  useHotkey('Mod+S', () => save())
  const formatForDisplay = useFormatForDisplay()
  const formatForAria = useFormatForAria()

  return (
    // Announces "Meta+S" on macOS or "Control+S" elsewhere to screen readers
    <button onClick={save} aria-keyshortcuts={formatForAria('Mod+S')}>
      {/* Renders "⌘ S" on macOS and "Ctrl+S" on Windows/Linux */}
      Save <kbd>{formatForDisplay('Mod+S')}</kbd>
    </button>
  )
}
See Formatting & Display and Accessibility.

Scopes and exclusive modals#
As an app grows, different views reuse the same keys. Group shortcuts for dialogs, panels, or tabs into scopes so they turn on and off together. Marking a scope exclusive suspends background shortcuts while a modal is open:

tsx

import { HotkeysProvider, useHotkeys } from '@tanstack/react-hotkeys'

function ConfirmDialog({ onConfirm, onCancel }: ConfirmDialogProps) {
  return (
    // Suspends 'global' and outer scopes until this dialog unmounts
    <HotkeysProvider scope="confirm-dialog" exclusive>
      <ConfirmDialogBody onConfirm={onConfirm} onCancel={onCancel} />
    </HotkeysProvider>
  )
}

function ConfirmDialogBody({ onConfirm, onCancel }: ConfirmDialogProps) {
  useHotkeys([
    { hotkey: 'Enter', callback: onConfirm },
    { hotkey: 'Escape', callback: onCancel },
  ])
  return <div role="dialog">...</div>
}
See HotkeysProvider & Scopes.

App (Global) Hotkeys, cheat sheets, and command palettes#
Component-level registrations only exist while their components are mounted. Declare your app's shortcuts in one module with defineAppHotkeys so cheat sheets and settings screens see every shortcut (including on unmounted routes), conflict checks cover the entire app, and users can rebind shortcuts using your preferred storage:

tsx

// app-hotkeys.ts: declare IDs, defaults, and metadata once
export const appHotkeys = defineAppHotkeys({
  'doc.save': { hotkey: 'Mod+S', meta: { name: 'Save', group: 'Document' } },
  'nav.home': { hotkey: ['G', 'H'], meta: { name: 'Go home', group: 'Navigation' } },
})

// Editor.tsx: attach callbacks where actions live (automatically uses user overrides)
function Editor() {
  const hotkeys = useAppHotkeys()
  useHotkey(hotkeys['doc.save'], () => saveDocument())
}
See App (Global) Hotkeys, Custom (User) Hotkeys, and Cheat Sheets & Command Palettes.

Hotkey recording#
Let users customize shortcuts in a settings screen by pressing keys directly. The recorder pauses active hotkeys while listening, outputs portable Mod strings, supports multi-step sequences, and checks for conflicts before saving:

tsx

import { useFormatForDisplay, useHotkeyRecorder } from '@tanstack/react-hotkeys'
import type { Hotkey } from '@tanstack/react-hotkeys'

function ShortcutInput({ onSave }: { onSave: (hotkey: Hotkey) => void }) {
  const formatForDisplay = useFormatForDisplay()
  const recorder = useHotkeyRecorder({
    maxSteps: Infinity, // Allow both single chords and sequences
    detectConflicts: true, // Reject keys already registered on the page
    onRecord: onSave,
  })

  return (
    <button onClick={recorder.startRecording}>
      {recorder.isRecording
        ? 'Press keys...'
        : recorder.recordedHotkey
          ? formatForDisplay(recorder.recordedHotkey)
          : 'Click to record'}
    </button>
  )
}
See Hotkey Recording.

Held keys, lock keys, and modifier hints#
React to live key state for modifier-reveal shortcut badges, Shift-modified actions, or Caps Lock warnings on password fields:

tsx

import { useFormatForDisplay, useHotkey, useHotkeyHint, useKeyHold, useKeyLockState } from '@tanstack/react-hotkeys'

function Toolbar() {
  useHotkey('Mod+S', save)
  const formatForDisplay = useFormatForDisplay()

  const showSaveHint = useHotkeyHint('Mod+S') // True while Mod is held
  const isShiftHeld = useKeyHold('Shift') // True while Shift is physically down
  const capsLock = useKeyLockState('CapsLock') // true, false, or null until input

  return (
    <div>
      <button onClick={save}>
        Save {showSaveHint && <kbd>{formatForDisplay('Mod+S')}</kbd>}
      </button>
      <button>{isShiftHeld ? 'Delete permanently' : 'Move to trash'}</button>
      {capsLock && <span role="status">Caps Lock is on</span>}
    </div>
  )
}
See Hotkey Hints, Held Keys, and Lock Keys.

Devtools#
Inspect active registrations, scopes, declared app hotkeys, held keys, lock keys, and live sequence progress in real time, and trigger callbacks directly from the panel while developing:

tsx

import { TanStackDevtools } from '@tanstack/react-devtools'
import { hotkeysDevtoolsPlugin } from '@tanstack/react-hotkeys-devtools'

function App() {
  // Automatically strips to a no-op outside development mode
  return <TanStackDevtools plugins={[hotkeysDevtoolsPlugin()]} />
}
See Devtools.

Get started with your framework#
Jump straight to the Quick Start for your framework:

React · Preact · Solid · Angular · Vue
Svelte · Lit · Alpine · Ember · Octane
Using vanilla JavaScript or TypeScript without a framework? Install @tanstack/hotkeys directly in Installation.

