# Hotkeys Audit

## Environment

- Framework: Next.js `16.5.0` (App Router under `app/` and FSD layers under `src/`)
- React: `19.3.1` / TypeScript `^5` (`strict: true`, `noUncheckedIndexedAccess: true`, `@/* -> ./src/*`)
- Canvas package: `@xyflow/react` `^13.0.3`
- Hotkeys library: `@tanstack/react-hotkeys` `^0.35.0` (core `@tanstack/hotkeys@0.47.0`)
- State layer: React Flow `useNodesState` / `useEdgesState` + local O(1) reducer history (`useFlowchartHistory`)
- UI kit & styling: Base UI (`@base-ui/react` `^1.9.0`), shadcn Tray-and-Card dark theme, Tailwind CSS `4.3.3`
- Test runner & linters: Vitest `^5.1.2` (`jsdom`), `oxlint`, `eslint`, `steiger`, `knip-bun`, `bun@1.2.19`

## Search Sweep Results

| Query | Hit Count | Notable Files |
|---|---|---|
| Raw DOM `addEventListener` key listeners (`src/`, `app/`) | 11 | `use-flowchart-history.ts:330`, `use-flowchart-selection-and-palette.ts:85`, `use-flowchart-drag-swap.ts:62`, `sidebar.tsx:108`, `floating-context-menu.tsx:82`, `floating-drawer.tsx:81`, `FullscreenCameraOverlay.tsx:69`, `LandingSiteHeader.tsx:49`, `use-prompt-audio.ts:156`, `ghost-interaction-handlers.ts:172`, `scrub-field.tsx:249` |
| React `onKeyDown` handlers (`src/`, `app/`) | 7 | `WaveformScrubTimeline.tsx:154`, `EmailChipsInput.tsx:145`, `scrub-field.tsx:439`, `use-selfie-frame-studio.ts:247`, `FullscreenCameraOverlay.tsx:63` |
| React Flow key & pointer props (`src/`) | 6 | `FlowchartCanvasWorkspace.tsx:183-196` (`selectionOnDrag`, `panOnDrag`, `panActivationKeyCode="Space"`, `multiSelectionKeyCode`, `deleteKeyCode`) |

## Capability Map (`EditorApi`)

| EditorApi Method | Exists in Legacy? | Source (`file:line`) | Adapter Strategy |
|---|---|---|---|
| `undo / redo / canUndo / canRedo` | Yes | `use-flowchart-history.ts:283-367` | Wrap existing O(1) reducer history with transition mode setter |
| `deleteSelection` | Yes | `use-flowchart-selection-and-palette.ts:128-131` | Route `Backspace`/`Delete` via `EditorApi` and `handleBeforeDeleteElements`; set `deleteKeyCode={null}` |
| `selectAll / clearSelection` | Partial | `use-flowchart-selection-and-palette.ts:133-136` | Add `selectAllElements` over selectable nodes & edges via `setNodes`/`setEdges` |
| `copy / cut / paste / duplicate / canPaste` | No (Gap) | `builder-mutations.ts`, `flowchart-workspace.use-case.ts` | Add diagram-aware `flowchart-clipboard.ts` preserving internal edges and cascading `+28px` offset |
| `nudgeSelection` | No (React Flow partial via a11y) | `use-flowchart-drag-swap.ts:160-172` | Implement explicit position nudge in `EditorApi` committed to snapshot history with `Arrow*` / `Shift+Arrow*` |
| `zoomIn / zoomOut / zoomToFit / zoomToActual` | Yes (`useReactFlow`) | `use-flowchart-workspace-state.ts:70,109-114` | Delegate to `reactFlow.zoomIn`, `zoomOut`, `fitView`, `zoomTo(1)` |
| `setTool / save / toggleMinimap / toggleSimpleView / toggleCleanView / openShortcuts` | Partial | `use-flowchart-selection-and-palette.ts`, `use-flowchart-workspace-io.ts` | Expose directly through `EditorApi` |

## Findings & Classification (A-E)

| # | Location | Current Behavior | Class | Target App Hotkey / Action | Decision |
|---|---|---|---|---|---|
| 1 | `use-flowchart-history.ts:303-332` | `window.addEventListener('keydown')` handles `Ctrl/Cmd+Z/Y/R` | **A (Migrate)** | `flowchart.undo`, `flowchart.redo` | Remove listener; route through `useHotkey` in `useFlowchartEditorHotkeys` |
| 2 | `use-flowchart-selection-and-palette.ts:64-87` | `window.addEventListener('keydown')` handles `v` / `h` | **A (Migrate)** | `flowchart.toolSelect` (`[KeyV]`), `flowchart.toolHand` (`[KeyH]`) | Remove listener; register physical `[Code]` bindings in canvas scope |
| 3 | `use-flowchart-drag-swap.ts:54-64` | `window.addEventListener('keydown')` closes swap menu on `Escape` | **A (Migrate)** | Context menu Escape (`floating-context-menu.tsx`) | Remove duplicate listener; `swapMenu` already renders inside `FloatingContextMenu` |
| 4 | `shared/ui/sidebar.tsx:97-110` | `window.addEventListener('keydown')` toggles sidebar on `Mod+B` | **A (Migrate)** | `nav.sidebarToggle` (`Mod+B`) | Replace with `useHotkey` using `APP_HOTKEYS['nav.sidebarToggle']` fallback |
| 5 | `shared/ui/floating-context-menu.tsx:63-88` | Capture `keydown` listener closes context menu | **A (Migrate)** | Exclusive scope `context-menu` + `Escape` | Wrap menu in `<HotkeysScopeGate scope="context-menu" exclusive>` + `useHotkey('Escape')` |
| 6 | `shared/ui/floating-drawer.tsx:74-83` | `window.addEventListener('keydown')` closes drawer on `Escape` | **A (Migrate)** | `Escape` inside drawer | Replace with `useHotkey('Escape', ...)` |
| 7 | `FullscreenCameraOverlay.tsx:61-71` | `window.addEventListener('keydown')` closes camera on `Escape` | **A (Migrate)** | Exclusive scope `camera-overlay` + `Escape` | Wrap overlay in `<HotkeysScopeGate scope="camera-overlay" exclusive>` + `useHotkey('Escape')` |
| 8 | `LandingSiteHeader.tsx:42-51` | `window.addEventListener('keydown')` closes mobile nav on `Escape` | **A (Migrate)** | `Escape` when nav menu open | Replace with `useHotkey('Escape', ..., { enabled: mobileMenuOpen })` |
| 9 | `FlowchartCanvasWorkspace.tsx:194-196` | React Flow `deleteKeyCode={DELETE_KEYS}` | **D (Reconcile)** | `flowchart.delete` (`Backspace`, `Delete`) | Set `deleteKeyCode={null}` so deletion routes exclusively through `EditorApi` + history + `>= 1` guard |
| 10 | Dialog, AlertDialog, Drawer overlays | No hotkey scope suspension when modals open | **B (Add)** | `<HotkeysScopeGate scope="dialog" exclusive>` | Wrap Base UI Dialog, AlertDialog, and modal Drawer popups so background shortcuts suspend cleanly |
| 11 | Global Nav, View Modes, Minimap, Cheat Sheet | No app-wide shortcut cheat sheet or user rebinding | **B (Add)** | `G D`, `G I`, `G S`, `G G`, `V S`, `V C`, `[KeyM]`, `?` | Declare in `APP_HOTKEYS`, persist overrides in `localStorage` (`oq_custom_hotkeys_v1`), provide `useHotkeyRecorder` UI |

## Decisions & Browser Conflict Notes

1. **`Mod` + Redo Safety**: Bind `flowchart.redo` to `{ default: 'Control+Y', mac: 'Mod+Shift+Z', alternates: ['Mod+Shift+Z', { default: 'Mod+R', mac: null }] }` so Windows/Linux users keep `Ctrl+R` and `Ctrl+Y`, while macOS preserves native `Cmd+R` reload and uses `Cmd+Shift+Z`.
2. **Physical `[Code]` Bindings**: Only canvas tool / layout keys whose ergonomic comfort depends on left-hand physical keycap position (`[KeyV]`, `[KeyH]`, `[KeyM]`) use physical `[Code]` bindings; semantic commands (`Mod+S`, `Mod+Z`, `Mod+C`, `G G`, `V S`, `V C`) remain logical bindings.
3. **Overlay Suspension**: `InterviewFlowchartDialog` uses `scope="flowchart-workspace"` with `exclusive` (suspending main page routes when the full-screen canvas studio is open), while nested subdialogs (`QuestionEditorDialog`, `FlowchartPumlDialog`, `FlowchartNodeDrawer`, `ConfirmActionDialog`, `HotkeyCheatSheetDialog`) push `scope="dialog"` / `scope="flowchart-modal"` with `exclusive`, suspending canvas commands automatically.

## Raw Key Listener Allowlist

- `src/features/play-question-audio/model/use-prompt-audio.ts:156`: Passive browser audio autoplay unlocker (unrelated to commands).
- `src/shared/ui/retro-ghost/ghost-interaction-handlers.ts:172`: Passive mascot interaction audio unlocker.
- `src/shared/ui/scrub-field.tsx:249`: Transient pointer-capture drag-cancel listener active only while dragging slider thumb.
- React element `onKeyDown` handlers (`EmailChipsInput.tsx`, `WaveformScrubTimeline.tsx`, `use-selfie-frame-studio.ts`, `scrub-field.tsx`): Widget-local ARIA/input controls scoped to focused elements.

## Implementation Status

- Centralized `APP_HOTKEYS` registry, storage persistence, and DOM guards live in `src/shared/hotkeys/`.
- Application provider (`AppHotkeysProvider`), cheat sheet (`HotkeyCheatSheetDialog`), recorder (`HotkeyRecorderButton`), and platform badges (`ShortcutHint`) live in `src/shared/ui/`.
- Modal/menu/drawer overlays (`DialogContent`, `AlertDialogContent`, `DrawerContent`, `FloatingContextMenu`, `FloatingDrawer`, `FullscreenCameraOverlay`) run inside isolated `<HotkeysScopeGate exclusive>` providers.
- All Flowchart canvas commands (`EditorApi`) and migrated legacy listeners run through `useFlowchartEditorHotkeys` and `flowchart-clipboard.ts`.
