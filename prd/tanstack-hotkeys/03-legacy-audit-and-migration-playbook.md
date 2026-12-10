# 03 — Legacy Audit & Migration Playbook

> Companion to `01-hotkeys-service-blueprint.md` and `02-keymap-and-editor-commands.md`.
> **Mission:** find every place in the existing editor that needs a keyboard shortcut (or already has an ad-hoc one), and attach it to the hotkey service, **without changing any behavior other than keyboard handling**.

---

## 0. Ground rules

1. **Evidence or it didn't happen.** Every claim in the audit cites `path:line`. Never assert a file, function, or behavior exists without opening it.
2. **Phase A is read-only.** Do not edit source files until `HOTKEYS_AUDIT.md` is complete.
3. **Wrap, don't rewrite.** The `EditorApi` adapter calls existing legacy functions. Refactor legacy code only when a function cannot be called (e.g. it is trapped inside a component) and then do the smallest possible extraction.
4. **One legacy handler per commit.** Replace the old listener in the **same** commit that adds the command, so nothing fires twice.
5. **Do not upgrade** Next.js, React, or React Flow in this task.
6. If you hit a condition in §7 (stop-and-ask), stop and write it in the report instead of guessing.

---

## A. Audit (read-only)

### A1. Environment facts
Fill the header of `docs/hotkeys/HOTKEYS_AUDIT.md` with the Phase 0 facts from file 01 §2 (versions, canvas package, state layer, test runner, UI kit).

### A2. Search sweep
Adjust paths (`src`, `app`, `components`, `pages`) to the repo. Save the raw hit counts in the audit.

```bash
EXC="--glob !node_modules --glob !.next --glob !dist"

# 1. Raw DOM key listeners
rg -n $EXC "addEventListener\(\s*['\"](keydown|keyup|keypress)['\"]" .
# 2. React key handlers
rg -n $EXC "onKey(Down|Up|Press)\b" .
# 3. Existing hotkey libraries or hooks
rg -n $EXC "mousetrap|hotkeys-js|react-hotkeys|tinykeys|keymaster|useKeyPress|useHotkeys|useKey\b" . package.json
# 4. React Flow key / selection props already configured
rg -n $EXC "deleteKeyCode|selectionKeyCode|multiSelectionKeyCode|panActivationKeyCode|zoomActivationKeyCode|disableKeyboardA11y|selectionOnDrag|panOnDrag" .
# 5. Modifier / platform checks
rg -n $EXC "\b(metaKey|ctrlKey|shiftKey|altKey)\b|navigator\.(platform|userAgent)" .
# 6. Undo / redo / history
rg -n -i $EXC "\b(undo|redo|history|temporal|zundo|snapshot)\b" .
# 7. Clipboard-like features
rg -n -i $EXC "clipboard|\bcopy\b|\bpaste\b|duplicate|\bclone\b" .
# 8. Deletion paths
rg -n $EXC "deleteElements|onNodesDelete|onEdgesDelete|onBeforeDelete|removeNode|removeEdge" .
# 9. Selection handling
rg -n $EXC "onSelectionChange|useOnSelectionChange|setSelected|selectedNodes|selected\s*[:=]" .
# 10. Context menus (pointer + modifier gestures)
rg -n $EXC "onContextMenu|onNodeContextMenu|onPaneContextMenu|onEdgeContextMenu|contextmenu" .
# 11. Propagation blockers (these can hide key events from document-level listeners)
rg -n $EXC "stopPropagation|stopImmediatePropagation" .
# 12. Editable surfaces (need text-edit scope)
rg -n $EXC "<input|<textarea|<select|contentEditable|contenteditable|role=\"textbox\"" .
# 13. Overlays (need dialog scope)
rg -n $EXC "Dialog|Modal|Popover|Drawer|Sheet|DropdownMenu|ContextMenu" .
```

### A3. Capability map
For **every** `EditorApi` method (file 02 §5) fill one row. This tells you what exists, what is missing, and what is only reachable through UI.

| EditorApi method | Exists in legacy? | Where (`path:line`) | How to call it from the adapter | Gap / note |
|---|---|---|---|---|
| `undo / redo / canUndo / canRedo` | yes / no / partial | | | If **no** → file 02 §8 option (b) |
| `copy / cut / paste / duplicate` | | | | |
| `deleteSelection` | | | | Confirm modals? Locked nodes? |
| `selectAll / clearSelection` | | | | |
| `nudgeSelection` | | | | |
| `zoom*` | | | | Probably only React Flow |
| `group / ungroup / z-order / save / tools` | | | | Optional capabilities |

### A4. UI-action sweep
List every toolbar button, menu item, and context-menu entry that triggers an editor action. Each one is a **command candidate**: it should share its `id` with the shortcut, and its tooltip should show the hint.

| UI control (`path:line`) | Action | Proposed command id | Has keyboard path today? | Tier (file 02 §4) |
|---|---|---|---|---|

### A5. Hazard sweep
Record each hazard with `path:line`; each needs a decision in §C.

- **Raw listeners** on `window` / `document` (will double-fire with the service).
- **`stopPropagation`** in React `onKeyDown` handlers or custom nodes: the key never reaches the document-level engine.
- **Inline editors** inside custom nodes (label editing) → must push `text-edit` scope.
- **Overlays** → must push `dialog` scope.
- **Modifier-dependent pointer code** (drag with Alt to clone, Shift to constrain, etc.) → leave as pointer logic; do not move into the service.
- **Portals / iframes / embedded editors** (e.g. code or rich-text editors inside nodes) → shortcuts must not hijack them.
- **Autosave** triggered on every state change → undo/redo may cause extra saves; note it.
- **Custom `deleteKeyCode` / React Flow key props** already set → reconcile with file 02 §2.

### A6. Classify every finding

| Class | Meaning | Action |
|---|---|---|
| **A — migrate** | An ad-hoc keyboard handler exists | Move behavior into a command; delete the old handler |
| **B — add** | Action exists (UI or API) but has no key | Add a command; wire the existing function |
| **C — gap** | Capability does not exist | Record in the report. Implement only if Tier 1 **and** required by an `EditorApi` method (history is the usual case) |
| **D — configure** | React Flow already handles it | Set props in `reactFlowKeyProps`; add **no** command |
| **E — leave** | Pointer/modifier gesture or third-party widget behavior | Leave untouched; note why |

### A7. Deliverable: `docs/hotkeys/HOTKEYS_AUDIT.md`

```markdown
# Hotkeys Audit
## Environment
(next / react / canvas package+version / state layer / test runner / UI kit / package manager)
## Search sweep results
(table: query #, hit count, notable files)
## Capability map        (A3 table)
## UI actions            (A4 table)
## Hazards               (A5 list)
## Findings
| # | Location (path:line) | Current behavior | Class (A–E) | Target command id | Risk | Decision |
## Decisions
(React Flow props kept vs changed; history option (a)/(b); engine key spellings found; browser conflicts accepted)
## Allowlist
(files allowed to keep raw key listeners, each with a reason)
```

**Exit criteria:** every search hit is either in the Findings table or explicitly dismissed with a one-line reason.

---

## B. Wire-up (adapter)

1. Implement `createReactFlowEditorApi` (file 02 §6) using the A3 table. Each method body is a thin call into legacy code.
2. Mount `<HotkeysProvider api={…} engine={ReactHotkeysHookEngine}>` and `<EditorHotkeys />` inside the editor route, under `<ReactFlowProvider>`.
3. Apply `reactFlowKeyProps` to the canvas (merge with any legacy props per the audit decisions).
4. Register Tier-1 command files with `useRegisterCommands`.
5. If history is option (b), land `HistoryService` as its own commit **before** wiring `edit.undo/redo`.

**Exit criteria:** `rg "react-hotkeys-hook" src` returns only `lib/hotkeys/engines/*`; the app builds; Tier-1 scenarios 1–2 from file 02 §11 pass.

---

## C. Migration loop (repeat per Finding)

For each finding, in this order of priority: Tier 1 → Tier 2 → Tier 3; within a tier, class A before B.

1. **Characterize the old behavior** (class A): write down exactly which keys, which scope, what happens in inputs, what the handler `preventDefault`s. This is the parity spec.
2. **Add or update the command** in the right `*.commands.ts` file with the canonical keys, scope, and `when`.
3. **Remove the old listener/handler in the same commit.** For class D, remove the legacy prop override instead.
4. **Add scope pushes** where the hazard sweep demands (`useHotkeyScope('text-edit', isEditing)` in inline editors; `useHotkeyScope('dialog', open)` in overlays).
5. **Add the hint** to the matching toolbar/menu item with `ShortcutHint` (class B especially).
6. **Test**: unit/integration test for the command, plus the manual scenario from file 02 §11 if applicable.
7. **Update the audit row**: status `migrated`, commit hash, test name.

Feature flag (optional, recommended for a risky legacy): gate the new provider with a single constant or env flag (e.g. `NEXT_PUBLIC_HOTKEYS_V2`) so the change can be rolled back by flipping one value. If used, remove the flag in the final cleanup commit.

**Double-fire check after each step:**

```bash
rg -n --glob '!node_modules' --glob '!.next' "addEventListener\(\s*['\"](keydown|keyup|keypress)['\"]" src
```
Must return only the allowlisted files.

---

## D. Verification

### D1. Automated
- Unit + integration tests from file 01 §10 pass.
- `tsc --noEmit`, lint, and the production build pass.
- No new `any`, `@ts-ignore`, or `eslint-disable` without a comment explaining why.

### D2. Manual matrix

| | Chrome | Firefox | Safari (if supported) |
|---|---|---|---|
| macOS | ☐ | ☐ | ☐ |
| Windows / Linux | ☐ | ☐ | n/a |

Per cell run all file 02 §11 scenarios, plus:

- Focus inside a node-label editor, a sidebar input, a search box → no canvas shortcut fires.
- Open each dialog / popover / context menu → canvas shortcuts silent; closing restores them.
- Hold `Delete` / arrow keys → no runaway repeats except nudge.
- IME composition (e.g. a Japanese or Chinese input method) → no shortcut fires mid-composition.
- Non-US keyboard layout (e.g. AZERTY or Dvorak) → `mod+z`, `mod+c`, `mod+=` still behave sensibly; record any limitation.
- Browser console: no hydration warnings, no duplicate-command errors, no "missing provider" errors.
- React Profiler on a 200-node diagram: pressing an unbound key causes **no** canvas re-render; shortcuts that don't change state (zoom) don't re-render nodes.

### D3. Regression guard
Compare against the characterized legacy behavior from step C.1. Any intentional difference is listed in the report under "Behavior changes".

---

## E. Report and checkpoints

### E1. Checkpoint after each phase
Before starting the next phase, record state so a new session can resume without guessing.

- If the repo has a `.conductor/` directory, follow its protocol (update `PLAN.md`, `PROGRESS.md`, `STATE.md`).
- Otherwise append to `docs/hotkeys/PROGRESS.md`:

```markdown
## Phase N — <title>   (YYYY-MM-DD)
**Done:** <bullets with file paths>
**Verified by:** <test names / manual scenarios run>
**Decisions:** <and why>
**Open issues:** <if any>
**Next:** <exact next step>
```

Never mark a phase complete without a corresponding entry. On resume, re-verify that the files named in the last entry actually exist.

### E2. Final report: `docs/hotkeys/HOTKEYS_REPORT.md`

```markdown
# Hotkeys Report
## Summary            (what shipped, one paragraph)
## Command inventory  (id · keys mac · keys other · scope · tier · status)
## Legacy migrated    (audit rows → commits)
## Gaps               (class C items, blocked commands, e.g. "history missing → undo/redo disabled")
## Behavior changes   (intentional differences from legacy)
## Known limitations  (layouts, browser-reserved combos, double-move edge cases)
## How to add a shortcut   (5 lines: define command → add to a *.commands.ts → registered automatically → hint via ShortcutHint)
## How to swap the engine  (create engines/<name>.tsx → translate keys → change one import)
```

---

## 7. Stop-and-ask conditions

Stop and report instead of proceeding if:

- The canvas is not React Flow in some screens (custom SVG/canvas): scope hotkeys to the React Flow screens only and list the rest as out of scope.
- The repo already uses another hotkey library in many places (a partial migration needs a decision on whether to keep both temporarily).
- Undo/redo is required but the state layer cannot produce consistent snapshots (e.g. state split across several stores).
- Pages Router is used and `ReactFlowProvider` placement is unclear.
- A shortcut in this blueprint conflicts with an existing product shortcut that users rely on.
- Any change would require upgrading a major dependency.

## 8. Anti-patterns (reject on sight)

- Calling `useHotkeys` or `addEventListener('keydown')` inside feature components.
- Capturing `nodes` / `edges` in a render-time closure inside commands.
- Calling `event.preventDefault()` before checking `when()`.
- Binding the same key in both React Flow props and the service (e.g. `deleteKeyCode` default **and** `edit.delete`).
- Recording history on every drag tick.
- Hand-written shortcut lists in the UI that can drift from the registry.
- A global "if input focused, return" scattered across handlers instead of the central guard.
- Big-bang rewrite: migrating many handlers in one commit.
