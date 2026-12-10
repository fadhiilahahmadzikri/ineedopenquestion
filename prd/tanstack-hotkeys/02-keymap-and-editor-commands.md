# 02 — Keymap & Editor Commands (React Flow)

> Companion to `01-hotkeys-service-blueprint.md`. Read file 01 first: it defines `CommandDefinition`, `HotkeyService`, scopes, and the engine contract used here.
> Tags: **VERIFY** = check against the installed package types before relying on it.

---

## 1. Purpose

Define **what** the editor's shortcuts are and **how** they connect to React Flow and the legacy state, without putting any diagram logic inside the hotkey service.

The seam is a single port, `EditorApi`. Commands call `EditorApi`. An adapter implements `EditorApi` on top of React Flow and whatever the legacy code already uses (store, history, clipboard). Hotkey code never imports React Flow or the legacy store.

---

## 2. Interaction model: what React Flow already does vs. what the service owns

React Flow ships keyboard/pointer behavior through props. **Configure these props; do not re-implement them as hotkeys.** (Defaults per the React Flow docs: `Shift` = drag a selection box via `selectionKeyCode`, `Cmd/Ctrl` = click to add to selection via `multiSelectionKeyCode`, `Backspace` = delete via `deleteKeyCode`.)

| Behavior | Owner | How |
|---|---|---|
| Click node / edge to select | React Flow | default |
| **Shift+click** to add/remove from selection (the "pick 3 diagrams" flow) | React Flow props | `multiSelectionKeyCode={['Shift', 'Meta', 'Control']}` — **VERIFY** it accepts an array in the installed version and test Shift+click on nodes **and** edges |
| Marquee (box) selection | React Flow props | default: hold Shift and drag on the pane. Optional Figma-style variant below |
| Select all / clear selection | **Service** | `selection.all`, `selection.clear` |
| Delete selection | **Service** | set `deleteKeyCode={null}` so deletion goes through history, locks, and any confirm logic. **VERIFY** `null` disables it. Use `rf.deleteElements({ nodes, edges })` (**VERIFY**) |
| Hold-Space to pan | React Flow | `panActivationKeyCode` default `Space` — leave as is |
| Arrow-key movement of a focused node | React Flow a11y (`disableKeyboardA11y`) **and** service nudge | **Never both.** See §7 |
| Zoom / fit | **Service** | via `rf.zoomIn / zoomOut / fitView / zoomTo` |

Keep one constant for all of this so the canvas component stays clean:

```ts
// features/editor/hotkeys/reactFlowKeyProps.ts
import type { ReactFlowProps } from '@xyflow/react';   // 'reactflow' if the repo is on v11

export const reactFlowKeyProps = {
  deleteKeyCode: null,                                   // service owns delete
  multiSelectionKeyCode: ['Shift', 'Meta', 'Control'],   // Shift+click, Cmd+click, Ctrl+click
} satisfies Partial<ReactFlowProps>;

/** OPTIONAL "Figma-style" variant — apply only if the product wants drag-to-marquee on empty canvas.
 *  Otherwise keep React Flow's defaults (drag = pan, Shift+drag = marquee). */
export const figmaStylePointerProps = {
  selectionOnDrag: true,
  panOnDrag: [1, 2],            // pan with middle/right mouse; Space still pans
} satisfies Partial<ReactFlowProps>;
```

**Rule:** if the legacy canvas already sets any of these props, keep its existing values unless they conflict with this table; record the decision in `HOTKEYS_AUDIT.md`.

### Pointer + modifier gestures (not hotkeys)

Things like Ctrl/Shift + right-click are **mouse events with modifier flags**, not keyboard shortcuts. Handle them in the canvas event props (`onNodeContextMenu`, `onPaneContextMenu`, `onNodeClick`, …) using `event.ctrlKey / shiftKey / metaKey / altKey`. Rules:

- Put modifier logic in one helper, e.g. `getModifiers(event): { mod: boolean; shift: boolean; alt: boolean }` where `mod = platform==='mac' ? event.metaKey : event.ctrlKey`.
- Do **not** route pointer gestures through the hotkey engine.
- Browsers may reserve some combos (Shift + right-click commonly bypasses a custom context menu in Firefox). Test in Chrome and Firefox and document the result.

---

## 3. Key notation

Canonical form (file 01 §6): lowercase, `+`-joined, modifier order `mod, ctrl, alt, shift, meta`.

- `mod` = ⌘ on macOS, Ctrl elsewhere. Prefer `mod` over `ctrl`/`meta` for cross-platform shortcuts.
- Use `ctrl+…` / `meta+…` only for deliberately platform-specific bindings.
- Named keys: `escape`, `enter`, `backspace`, `delete`, `space`, `tab`, `arrowup|down|left|right`.
- Symbols are written as the character: `=`, `-`, `[`, `]`, `/`. (`shift+/` is `?` on US layouts; **VERIFY** layout behavior with the engine and document any limitation.)

---

## 4. Default keymap

**Tier 1 = MUST ship. Tier 2 = ship if the underlying capability exists in legacy (otherwise record as a gap). Tier 3 = optional.**

| Tier | Command id | Keys (canonical) | Scope | `when` | Notes |
|---|---|---|---|---|---|
| 1 | `edit.undo` | `mod+z` | canvas | `canUndo()` | |
| 1 | `edit.redo` | `mod+shift+z`; non-mac also `ctrl+y` | canvas | `canRedo()` | `platformKeys: { other: ['ctrl+y'] }`. Don't bind `meta+y` on mac (opens browser history in some browsers) |
| 1 | `edit.copy` | `mod+c` | canvas | `hasSelection() && !hasTextSelection()` | Skip when the user has selected page text |
| 1 | `edit.cut` | `mod+x` | canvas | same as copy | |
| 1 | `edit.paste` | `mod+v` | canvas | `canPaste()` | In-memory clipboard (§6) |
| 1 | `edit.duplicate` | `mod+d` | canvas | `hasSelection()` | Overrides the browser "bookmark" shortcut; acceptable inside the editor |
| 1 | `edit.delete` | `backspace`, `delete` | canvas | `hasSelection()` | Bind both: Mac laptops send `backspace` for the Delete key |
| 1 | `selection.all` | `mod+a` | canvas | always | Must not fire in inputs (default guard) |
| 1 | `selection.clear` | `escape` | canvas | `hasSelection()` | Do not `preventDefault` when nothing is selected, so dialogs and popovers keep Esc |
| 1 | `view.zoomIn` | `mod+=` | canvas | always | Overrides browser zoom while the editor is mounted; see §9 |
| 1 | `view.zoomOut` | `mod+-` | canvas | always | |
| 1 | `view.zoomFit` | `shift+1` | canvas | always | Figma convention |
| 2 | `view.zoomActual` | `shift+0` | canvas | always | 100% |
| 2 | `selection.nudge.{left,right,up,down}` | `arrow*` (1 unit), `shift+arrow*` (10 units) | canvas | `hasSelection()` | `allowRepeat: true`; see §7 |
| 2 | `arrange.group` / `arrange.ungroup` | `mod+g` / `mod+shift+g` | canvas | capability + selection | Needs legacy group/subflow support |
| 2 | `arrange.bringForward` / `sendBackward` | `mod+]` / `mod+[` | canvas | capability + selection | Needs z-order support |
| 2 | `file.save` | `mod+s` | global | capability | Only if legacy has save; prevents the browser "Save page" dialog |
| 3 | `tools.select` / `tools.hand` | `v` / `h` | canvas | capability | Single-key shortcuts: see §10 (WCAG 2.1.4) |
| 3 | `help.shortcuts` | `shift+/` | global | always | Opens the cheat sheet |

Conflicts are checked by `findConflicts()` (file 01 §6) in development. Do not add combos outside this table without updating it.

---

## 5. `EditorApi` port

```ts
// features/editor/hotkeys/editor-api.ts
export type EditorSelection = {
  readonly nodeIds: readonly string[];
  readonly edgeIds: readonly string[];
};

export interface EditorApi {
  // selection
  getSelection(): EditorSelection;
  hasSelection(): boolean;
  selectAll(): void;
  clearSelection(): void;

  // clipboard (in-memory, diagram-aware)
  copy(): void;
  cut(): void;
  paste(): void;
  duplicate(): void;
  canPaste(): boolean;

  // mutation
  deleteSelection(): void;
  nudgeSelection(dx: number, dy: number): void;

  // history
  undo(): void;
  redo(): void;
  canUndo(): boolean;
  canRedo(): boolean;

  // view
  zoomIn(): void;
  zoomOut(): void;
  zoomToFit(): void;
  zoomToActual(): void;

  // optional capabilities: omit when legacy lacks them; commands feature-detect
  groupSelection?(): void;
  ungroupSelection?(): void;
  bringForward?(): void;
  sendBackward?(): void;
  setTool?(tool: 'select' | 'hand'): void;
  openShortcuts?(): void;
  save?(): void;
}
```

Example commands (one file per group; each file exports a `readonly CommandDefinition<EditorApi>[]` constant at module level so identity is stable):

```ts
// features/editor/hotkeys/commands/edit.commands.ts
import type { CommandDefinition } from '@/lib/hotkeys';
import { hasTextSelection } from '@/lib/hotkeys';
import type { EditorApi } from '../editor-api';

export const editCommands: readonly CommandDefinition<EditorApi>[] = [
  { id: 'edit.undo', title: 'Undo', group: 'edit', scope: 'canvas',
    keys: ['mod+z'], when: (api) => api.canUndo(), run: (api) => api.undo() },

  { id: 'edit.redo', title: 'Redo', group: 'edit', scope: 'canvas',
    keys: ['mod+shift+z'], platformKeys: { other: ['ctrl+y'] },
    when: (api) => api.canRedo(), run: (api) => api.redo() },

  { id: 'edit.copy', title: 'Copy', group: 'edit', scope: 'canvas',
    keys: ['mod+c'], when: (api) => api.hasSelection() && !hasTextSelection(), run: (api) => api.copy() },

  { id: 'edit.delete', title: 'Delete', group: 'edit', scope: 'canvas',
    keys: ['backspace', 'delete'], when: (api) => api.hasSelection(), run: (api) => api.deleteSelection() },
  // …cut, paste, duplicate follow the same shape
];
```

Nudge commands are generated from a table (`left/right/up/down` × `step 1 | 10`) with `options: { allowRepeat: true }`.

---

## 6. React Flow adapter (`createReactFlowEditorApi`)

The adapter is created inside a component under `<ReactFlowProvider>` using `useReactFlow()`. It wraps legacy functions; it does not replace them.

Implementation rules (**VERIFY** each method/field name against the installed types):

| `EditorApi` | Implementation guidance |
|---|---|
| `getSelection` / `hasSelection` | Derive from `rf.getNodes()` / `rf.getEdges()` filtered by `selected`. Call at invocation time. |
| `selectAll` | Set `selected: true` on all **selectable** nodes and edges (skip `selectable === false` and hidden). |
| `clearSelection` | Set `selected: false` on all. |
| `deleteSelection` | Collect selected nodes + selected edges; `rf.deleteElements({ nodes, edges })`. Respect legacy locks (`deletable === false`). Commit one history entry. |
| `copy` | Store in an **in-memory clipboard** (module-level, outside React state): selected nodes + only the edges whose **both** endpoints are selected, deep-cloned with `structuredClone`. Strip runtime-only fields (`selected`, `dragging`, measured sizes). Optionally mirror JSON to the system clipboard with `navigator.clipboard.writeText` inside `try/catch`; **never depend on reading it** (permission prompts). |
| `cut` | `copy()` then `deleteSelection()` as a **single** history entry. |
| `paste` | New ids (use the repo's id generator, else `crypto.randomUUID()`); remap edge `source`/`target`; offset positions by `+24px × pasteCount`; select only the pasted items; one history entry. |
| `duplicate` | Same as copy+paste but **does not touch the clipboard**. |
| `nudgeSelection(dx, dy)` | Update positions of selected, draggable nodes. Coalesce rapid nudges into one history entry (§8). |
| `zoomIn/Out` | `rf.zoomIn({ duration: 150 })`, `rf.zoomOut({ duration: 150 })` |
| `zoomToFit` | `rf.fitView({ padding: 0.1, duration: 200 })` |
| `zoomToActual` | `rf.zoomTo(1, { duration: 150 })` |
| `undo/redo/canUndo/canRedo` | Delegate to the history service (§8). |

Edge cases to handle explicitly (write a test or a documented limitation for each):

- Selected node has a `parentId` whose parent is **not** selected: on paste, drop `parentId` and convert to absolute position (or paste inside the same parent — pick one, document it).
- Selected group + children: copy the whole subtree once; do not duplicate children twice.
- Nodes with `deletable: false`, `draggable: false`, `selectable: false`: skip for delete / nudge / select-all respectively.
- Pasting with an empty clipboard: `canPaste()` is false, so the browser default runs.

---

## 7. Arrow keys: avoid double movement

React Flow's accessibility layer can already move a focused, selected node with arrow keys. If the service also binds arrows, one key press may move the node twice.

Acceptance test (MUST pass before enabling nudge): select one node, press `ArrowRight` once → the node moves **exactly** the configured step, once; `Shift+ArrowRight` → exactly 10 units. If it double-moves, resolve in this order:

1. Make the service handler skip when React Flow already handled it (check `event.defaultPrevented` — already part of `dispatch`).
2. Else limit nudge to the canvas scope and bind only when focus is **not** on a node element.
3. Else set `disableKeyboardA11y` **only for arrow movement** if the installed version allows it; do not remove Tab/Enter accessibility without recording the trade-off in the report.

---

## 8. History (undo/redo) — a prerequisite, not part of the hotkey layer

`edit.undo` / `edit.redo` are only as good as the history behind them. Decide in the audit (file 03 §A3):

- **(a) Legacy already has history** → adapt it behind `canUndo/canRedo/undo/redo`. Do not replace it.
- **(b) No history** → add a minimal `HistoryService` (separate PR/commit, clearly labeled). If the store is Zustand, the `zundo` middleware is an option; otherwise hand-roll:

```ts
type Snapshot = { nodes: readonly unknown[]; edges: readonly unknown[] };  // typed with the project's Node/Edge types
interface HistoryService {
  commit(label: string): void;   // push a snapshot of the CURRENT state
  undo(): void; redo(): void;
  canUndo(): boolean; canRedo(): boolean;
  clear(): void;
}
```

Rules for (b):

- **Commit at gesture end, not on every change event.** React Flow emits many changes while dragging: commit on `onNodeDragStop` / `onSelectionDragStop`, `onConnect`, edge reconnect end, delete, paste, duplicate, group/ungroup, and node-data edits on blur/confirm.
- **Exclude from snapshots:** `selected`, `dragging`, measured/internal fields, viewport. Selection changes alone are **not** history entries.
- Coalesce nudges: merge commits within ~300 ms into one entry.
- A new commit clears the redo stack. Cap the stack (default 100).
- Restoring a snapshot MUST NOT trigger a new commit (guard flag), and MUST NOT re-run side effects such as autosave twice.
- Snapshot cost: prefer structural sharing (immutable updates) over deep cloning per commit; measure with a 500-node diagram.

If history cannot be added within scope, ship `edit.undo/redo` **registered but disabled** (`when` returns false) and list it as a blocking gap in `HOTKEYS_REPORT.md`. Do not fake it.

---

## 9. Browser-conflict notes

| Combo | Browser default | Guidance |
|---|---|---|
| `mod+s` | Save page | Safe to override inside the editor |
| `mod+d` | Bookmark page | Override acceptable in the editor scope |
| `mod+a` | Select page text | Override only when focus is not editable (default guard) |
| `mod+=`, `mod+-` | Page zoom | Overrides accessibility zoom; scope to the canvas and consider only handling when the pointer/focus is on the canvas. Record the decision. |
| `mod+g` | Find next | Override acceptable when a selection exists |
| `mod+y` (mac) | History | Don't bind on mac |
| `mod+t / n / w`, `mod+shift+t / n` | Tabs/windows | **Cannot** be overridden. Never bind. |

Always test in Chrome and Firefox, on macOS and Windows/Linux.

---

## 10. Guards and accessibility

- **Never** fire in `input`, `textarea`, `select`, `contenteditable`, `[role="textbox"]` (default). Inline label editors in custom nodes MUST push the `text-edit` scope (`useHotkeyScope('text-edit', isEditing)`) so canvas commands are silent while typing.
- Dialogs, popovers, and menus MUST push `dialog` scope while open.
- Ignore `event.isComposing` (IME) and `event.repeat` (except nudge).
- Single-character shortcuts (`v`, `h`, …) fall under WCAG 2.1.4 (Character Key Shortcuts). Only ship them scoped to canvas focus, and make them disable-able or remappable (phase 5) before enabling by default.
- Don't remove Tab/Enter/Space behavior of focusable nodes and buttons.
- Every command with a key SHOULD be discoverable: tooltips on toolbar buttons via `ShortcutHint`, plus the `help.shortcuts` cheat sheet generated from the registry.

---

## 11. Acceptance scenarios (Tier 1)

Run these in the real app and in tests where practical. Setup: a canvas with nodes **A, B, C** and an edge A→B.

1. Click A. Shift+click B, then Shift+click C → A, B, C selected. Shift+click B again → B deselected.
2. `Ctrl/Cmd+A` → all nodes and edges selected. `Esc` → none selected.
3. Select A and B → `Delete` → both gone, edge A→B gone. `Ctrl/Cmd+Z` → all restored in **one** undo step. `Ctrl+Y` (Win/Linux) or `Cmd+Shift+Z` → deleted again.
4. Select A, B → `Ctrl/Cmd+C`, `Ctrl/Cmd+V` → copies appear offset, A'→B' edge exists, only the copies are selected. Paste again → offset grows.
5. Select A → `Ctrl/Cmd+D` → one duplicate; clipboard contents unchanged.
6. Drag a node, then `Ctrl/Cmd+Z` → returns to the pre-drag position in **one** step (not per mouse-move).
7. Edit a node label in an inline input: type, press `Delete`/`Backspace`, `Ctrl/Cmd+A`, `Ctrl/Cmd+Z` → handled by the input only; the canvas is unchanged.
8. Open any dialog → `Ctrl/Cmd+A` and `Delete` do nothing to the canvas.
9. `Cmd/Ctrl+=` / `-` / `Shift+1` change only the canvas viewport.
10. React Strict Mode (dev): every shortcut runs exactly once per key press.
