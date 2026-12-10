# 01 — Hotkeys Service Blueprint (Next.js + React Flow)

> **Audience:** an AI coding agent working inside an existing Next.js repository.
> **Read order:** `01` (this file) → `02-keymap-and-editor-commands.md` → `03-legacy-audit-and-migration-playbook.md`.
> **Scope:** keyboard shortcuts only. Do **not** redesign the canvas, node types, or the state layer.
> **Keywords:** MUST / SHOULD / MAY are used in the RFC 2119 sense. Anything tagged **VERIFY** depends on the installed library version: read the installed package's types/README instead of trusting this document.

---

## 1. Goal

Add a **library-agnostic hotkey service** to an existing diagramming editor (Figma-style flowcharts built on React Flow) so that:

1. Every editor action is a **command** with a stable id (`edit.undo`) and zero or more key combos.
2. Essential editing works: click-select, Shift+click multi-select, Select All, delete, copy / cut / paste, duplicate, undo / redo, nudge, zoom.
3. Legacy ad-hoc keyboard code is **found, replaced, and routed through the service** (see file 03).
4. The third-party hotkey library can be swapped by editing **one file** (the *engine*).
5. Shortcuts are discoverable in the UI (hints in tooltips, a cheat-sheet dialog).

**Non-goals:** user-remappable keymap UI (optional, phase 5), command palette, macros, touch gestures, real-time collaboration.

The reusable part (`src/lib/hotkeys/`) MUST be written so it could be extracted into its own package later: no imports from the app, no domain types.

---

## 2. Preflight (Phase 0 — before writing any code)

Run and record the results at the top of `docs/hotkeys/HOTKEYS_AUDIT.md` (template in file 03):

```bash
git status                       # must be clean; then: git switch -c feat/hotkeys-service
cat package.json                 # next, react, react-dom, canvas lib, state lib, test runner, UI kit
ls pnpm-lock.yaml yarn.lock package-lock.json bun.lockb bun.lock 2>/dev/null   # package manager
cat tsconfig.json                # strict? path alias "@/*"?
npm view react-hotkeys-hook version    # latest published version; read its README before coding
```

Record explicitly:

| Fact | How to find it |
|---|---|
| Next.js version + router (App or Pages) | `package.json`, presence of `app/` vs `pages/` |
| Canvas package: `@xyflow/react` (v12) **or** `reactflow` (v11) | `package.json`. Do NOT upgrade it in this task. |
| State layer (zustand / redux / context / React Flow's own `useNodesState`) | `rg "zustand|redux|createContext" src` |
| Existing history (undo/redo)? | see file 03 §A3 |
| Test runner (vitest / jest / none) | `package.json` scripts |
| UI kit (shadcn/ui? Tailwind?) | `components.json`, `tailwind.config.*` |

If the canvas package is `reactflow` v11, the prop names used in file 02 are the same, but the import path and some hook/method names differ. **VERIFY** against `node_modules/reactflow/dist/esm/index.d.ts`.

---

## 3. Design principles (non-negotiable)

1. **Commands, not listeners.** Components never call `addEventListener('keydown')` or a hotkey library directly. They register commands.
2. **Policy lives in the service; the engine is dumb.** Input-focus guards, scopes, key-repeat, IME composition, `preventDefault` — all decided in `HotkeyService.dispatch()`. Swapping engines must not change behavior.
3. **Domain-agnostic core.** The core knows nothing about nodes or edges. The editor supplies an `EditorApi` port (file 02).
4. **Lazy state access.** `EditorApi` methods read current state **at call time** (`rf.getNodes()`, `store.getState()`), never from a render-time closure. This prevents stale-closure bugs.
5. **`preventDefault` only when the command actually runs.** If `when()` says no, the browser's default (e.g. native undo in a text field) must still work.
6. **One canonical key notation.** Core uses lowercase `mod+shift+z`. Each engine translates it to its library's format.
7. **SSR-safe.** Nothing touches `window` / `navigator` at import time. Platform-dependent output (⌘ vs Ctrl) is computed after mount.

Engineering conventions (apply to all new files): TypeScript strict, no `any`, no `@ts-ignore`; `type` for props; no `React.FC`; named exports; `@/` alias; co-locate tests (`foo.ts` + `foo.test.ts`); no `export *` barrels (explicit named re-exports only); handlers/commands that are passed as props or hook deps MUST have stable identity (module-level constants or `useCallback`/`useMemo`).

---

## 4. Libraries

| Role | Package | Notes |
|---|---|---|
| **Default engine** | `react-hotkeys-hook` | Declarative hook, built-in TS types, widely used, supports scopes and ref targets. **VERIFY** the installed major version (v5 at time of writing). |
| Alternative engine (optional, do not install by default) | `@tanstack/react-hotkeys` | Type-safe, ships display formatting and a shortcut recorder. Labeled **beta** as of Dec 2026, so keep it behind the engine interface and out of the default path. |
| Canvas | `@xyflow/react` (already in repo) | Provides built-in selection / delete / pan keys — see file 02 §2. |
| Display | native `<kbd>`; use shadcn `kbd` only if the repo already uses shadcn (`pnpm dlx shadcn@latest add kbd`) | |
| Tests (only if the repo has no runner) | `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/user-event` | |

Install (use the package manager detected in Phase 0):

```bash
pnpm add react-hotkeys-hook
pnpm add -D vitest jsdom @testing-library/react @testing-library/user-event   # only if no test runner exists
```

Docs: https://react-hotkeys-hook.vercel.app/ · https://tanstack.com/hotkeys/latest

---

## 5. Architecture

```
 Key press
    │
    ▼
 Engine  (src/lib/hotkeys/engines/react-hotkeys-hook.tsx)   ← only file importing the 3rd-party lib
    │  dispatch(commandId, KeyboardEvent)
    ▼
 HotkeyService.dispatch()     ← policy: repeat · IME · defaultPrevented · editable target · scope · when()
    │  command.run(api, event)
    ▼
 Command  (edit.undo, selection.all, …)      ← pure functions of EditorApi
    │
    ▼
 EditorApi (port)  ──adapter──►  React Flow instance + legacy store / history
```

**Dependency rule (enforce with `no-restricted-imports` in ESLint if the repo uses it):**

- `lib/hotkeys/core` imports nothing from the app, React, or third-party libs.
- `lib/hotkeys/react` imports `core` + React.
- `lib/hotkeys/engines/*` import `core`, `react` types, and their one third-party lib.
- `features/editor/hotkeys` imports only the public API in `lib/hotkeys/index.ts`.
- Nothing in `lib/` imports from `features/`.

### Folder structure

```
src/
  lib/hotkeys/                         # reusable, domain-agnostic
    core/
      types.ts                         # CommandDefinition, ResolvedBinding, ScopeId, Platform
      keys.ts                          # normalizeCombo, expandMod, formatCombo
      platform.ts                      # detectPlatform() — call-time only
      registry.ts                      # CommandRegistry (subscribe/getSnapshot for useSyncExternalStore)
      scopes.ts                        # ScopeStack
      dispatch.ts                      # HotkeyService (policy lives here)
      conflicts.ts                     # dev-only duplicate-binding warnings
      dom.ts                           # isEditableTarget, hasTextSelection (call-time DOM helpers)
      *.test.ts
    react/
      engine.ts                        # HotkeyEngine contract (type only)
      createHotkeysKit.tsx             # Provider + hooks, typed by the domain API
      ShortcutHint.tsx                 # <kbd> rendering, no domain knowledge
    engines/
      react-hotkeys-hook.tsx           # default engine
      react-hotkeys-hook.keys.ts       # canonical → library key translation (+ test)
    index.ts                           # explicit named exports only
  features/editor/hotkeys/             # diagram-editor domain
    editor-api.ts                      # EditorApi port (file 02)
    commands/                          # edit / selection / view / arrange command files
    createReactFlowEditorApi.ts        # adapter: EditorApi → React Flow + legacy store
    EditorHotkeys.tsx                  # 'use client' — builds api, registers commands
    ShortcutsDialog.tsx                # cheat sheet generated from the registry
```

---

## 6. Core contracts

```ts
// lib/hotkeys/core/types.ts
export type Platform = 'mac' | 'other';

/** Canonical combo: lowercase, '+'-joined, fixed modifier order (mod, ctrl, alt, shift, meta). `mod` = ⌘ on mac, Ctrl elsewhere. */
export type KeyCombo = string; // 'mod+shift+z' | 'delete' | 'arrowup' | 'shift+/'

export type ScopeId = 'global' | 'canvas' | 'dialog' | 'text-edit';
export type CommandGroup = 'edit' | 'selection' | 'arrange' | 'view' | 'tools' | 'help';

export type CommandOptions = {
  allowInEditable?: boolean; // default false — ignore when focus is in input/textarea/select/contenteditable
  allowRepeat?: boolean;     // default false — true for nudge
  preventDefault?: boolean;  // default true — applied only if the command runs
  event?: 'keydown' | 'keyup'; // default 'keydown'
};

export type CommandDefinition<TApi> = {
  id: string;                // 'edit.undo' — dot-namespaced, unique, stable (used in analytics/tests/UI)
  title: string;             // shown in cheat sheet and tooltips
  group: CommandGroup;
  scope: ScopeId;
  keys: readonly KeyCombo[];
  /** Extra combos added on one platform only, e.g. redo on Windows: { other: ['ctrl+y'] } */
  platformKeys?: { mac?: readonly KeyCombo[]; other?: readonly KeyCombo[] };
  /** Return false to ignore the key press and let the browser default run. */
  when?: (api: TApi) => boolean;
  run: (api: TApi, event?: KeyboardEvent) => void;
  options?: CommandOptions;
};

export type ResolvedBinding = {
  commandId: string;
  combo: KeyCombo;           // `mod` already expanded for the current platform
  event: 'keydown' | 'keyup';
};
```

### Dispatch (the whole policy, in one place)

```ts
// lib/hotkeys/core/dispatch.ts  (sketch — keep the order of checks)
export class HotkeyService<TApi> {
  readonly registry = new CommandRegistry<TApi>();
  readonly scopes = new ScopeStack(['canvas']);        // base scope; dialogs push 'dialog'
  private api: TApi | null = null;

  setApi(api: TApi | null): void { this.api = api; }

  /** Arrow property so it can be passed to engines without binding. */
  dispatch = (commandId: string, event: KeyboardEvent): boolean => {
    const cmd = this.registry.get(commandId);
    const api = this.api;
    if (!cmd || !api) return false;

    const { allowInEditable = false, allowRepeat = false, preventDefault = true } = cmd.options ?? {};

    if (event.isComposing) return false;                       // IME composition
    if (event.repeat && !allowRepeat) return false;            // held key
    if (event.defaultPrevented) return false;                  // a local widget already claimed the key
    if (!allowInEditable && isEditableTarget(event.target)) return false;
    if (!this.scopes.isActive(cmd.scope)) return false;        // 'global' is always active
    if (cmd.when && !cmd.when(api)) return false;

    if (preventDefault) event.preventDefault();                // only now
    cmd.run(api, event);
    return true;
  };
}
```

`ScopeStack`: `push(scope): () => void` returns a disposer; `isActive(scope)` is true for `'global'` and for the **top** of the stack only (so an open dialog silences canvas commands).

`isEditableTarget` MUST treat as editable: `input`, `textarea`, `select`, any element with `isContentEditable`, and `[role="textbox"]`.

### Key utilities (all pure, all unit-tested)

- `normalizeCombo(input)` — lowercases, trims, orders modifiers, applies aliases (`cmd|command|meta`→`meta`, `control`→`ctrl`, `option`→`alt`, `esc`→`escape`, `del`→`delete`, `return`→`enter`, `up|down|left|right`→`arrow*`).
- `expandMod(combo, platform)` — `mod` → `meta` (mac) or `ctrl` (other).
- `formatCombo(combo, platform): string[]` — display parts: mac `['⌘','⇧','Z']`, other `['Ctrl','Shift','Z']`; `backspace`→`⌫`/`Backspace`, `escape`→`⎋`/`Esc`, arrows → `↑↓←→`.
- `resolveBindings(commands, platform): ResolvedBinding[]` — merges `keys` + `platformKeys[platform]`, expands `mod`, normalizes, de-duplicates.
- `findConflicts(bindings, commands)` — dev-only; warns when two commands whose scopes overlap (`global` overlaps everything) share a combo.

---

## 7. Engine (the only place that knows the third-party library)

```ts
// lib/hotkeys/react/engine.ts
import type { ComponentType } from 'react';
import type { ResolvedBinding } from '../core/types';

export type HotkeyEngineProps = {
  bindings: readonly ResolvedBinding[];
  dispatch: (commandId: string, event: KeyboardEvent) => boolean;
};
export type HotkeyEngine = ComponentType<HotkeyEngineProps>;
```

Default engine. One tiny component per binding keeps Rules-of-Hooks valid even though the list of bindings is dynamic:

```tsx
// lib/hotkeys/engines/react-hotkeys-hook.tsx
'use client';
import { useHotkeys } from 'react-hotkeys-hook';
import type { HotkeyEngine } from '../react/engine';
import type { ResolvedBinding } from '../core/types';
import { toLibraryCombo } from './react-hotkeys-hook.keys';

type BindingProps = {
  binding: ResolvedBinding;
  dispatch: (commandId: string, event: KeyboardEvent) => boolean;
};

function Binding({ binding, dispatch }: BindingProps) {
  useHotkeys(
    toLibraryCombo(binding.combo),
    (event) => { dispatch(binding.commandId, event); },
    {
      keydown: binding.event === 'keydown',
      keyup: binding.event === 'keyup',
      preventDefault: false,          // the service decides, after `when()` passes
      enableOnFormTags: true,         // the service owns the editable-target guard
      enableOnContentEditable: true,
    },
    [binding.commandId, dispatch],
  );
  return null;
}

export const ReactHotkeysHookEngine: HotkeyEngine = ({ bindings, dispatch }) => (
  <>
    {bindings.map((b) => (
      <Binding key={`${b.commandId}|${b.combo}|${b.event}`} binding={b} dispatch={dispatch} />
    ))}
  </>
);
```

**VERIFY against the installed version's README** (do not assume): option names (`keydown`, `keyup`, `preventDefault`, `enableOnFormTags`, `enableOnContentEditable`), the `useHotkeys` signature, how arrows / `escape` / `backspace` / `delete` / `=` / `-` / `/` are spelled, and whether matching is by physical key (`KeyboardEvent.code`) or produced character. Write `react-hotkeys-hook.keys.ts` (`toLibraryCombo`) and a unit test that exercises **every combo in the file 02 keymap table**. Also confirm modifier matching is exact (`mod+z` must not fire on `mod+shift+z`); if the library is lenient, add the exact-match check inside `dispatch`.

**Writing another engine** (e.g. TanStack Hotkeys): create `engines/<name>.tsx` exporting a `HotkeyEngine`, add a key-translation file + test, then change one import in the provider's call site. No command, policy, or UI code may change.

---

## 8. React kit (provider + hooks)

`createHotkeysKit<TApi>()` returns a typed set so the domain API flows through without generics leaking into the app:

```tsx
// lib/hotkeys/react/createHotkeysKit.tsx  (sketch)
'use client';
export function createHotkeysKit<TApi>() {
  const ServiceContext = createContext<HotkeyService<TApi> | null>(null);
  const PlatformContext = createContext<Platform>('other');

  function useService() { /* throw if provider missing */ }

  function HotkeysProvider(props: { api: TApi; engine: HotkeyEngine; children: ReactNode }) {
    const [service] = useState(() => new HotkeyService<TApi>());   // created once
    const platform = usePlatform();                               // 'other' on server/first render, real value after mount
    const commands = useSyncExternalStore(
      service.registry.subscribe, service.registry.getSnapshot, service.registry.getSnapshot,
    );
    const bindings = useMemo(() => resolveBindings(commands, platform), [commands, platform]);

    useEffect(() => { service.setApi(props.api); return () => service.setApi(null); }, [service, props.api]);

    return (
      <ServiceContext.Provider value={service}>
        <PlatformContext.Provider value={platform}>
          <props.engine bindings={bindings} dispatch={service.dispatch} />
          {props.children}
        </PlatformContext.Provider>
      </ServiceContext.Provider>
    );
  }

  /** `commands` MUST be a stable reference (module-level const or useMemo). Returns nothing. */
  function useRegisterCommands(commands: readonly CommandDefinition<TApi>[]) {
    const service = useService();
    useEffect(() => service.registry.register(commands), [service, commands]); // register() returns the disposer
  }

  /** Push a scope while `active` is true (dialogs, inline text editors). */
  function useHotkeyScope(scope: ScopeId, active = true) { /* push/pop in effect */ }

  /** Display parts for a command's first binding; `null` until mounted (avoids hydration mismatch). */
  function useShortcutParts(commandId: string): string[] | null { /* … */ }

  return { HotkeysProvider, useRegisterCommands, useHotkeyScope, useShortcutParts };
}
```

Requirements:

- `register()` MUST be idempotent-safe under **React Strict Mode** (effects run twice in dev): register → dispose → register must leave exactly one registration. Duplicate ids registered by two *different* owners MUST throw in dev.
- `props.api` MUST be a stable object whose methods read state lazily (principle 4). If it is rebuilt on every render, memoize it.
- The engine receives `bindings` only after hydration, so server HTML never depends on the platform.

`ShortcutHint` renders `useShortcutParts(id)` as `<kbd>` elements (or shadcn `Kbd` / `KbdGroup` if present) and renders nothing until parts are available.

---

## 9. Next.js specifics

1. `lib/hotkeys/core/**` has **no** `'use client'` and no `window` access at module scope. Files that use hooks, context, or the third-party library start with `'use client'`.
2. Mount the provider **inside the editor route**, not the root layout, so shortcuts don't leak to other pages. `EditorHotkeys` MUST be a descendant of `<ReactFlowProvider>` because the adapter calls `useReactFlow()`.
3. Platform detection (`navigator.userAgentData?.platform ?? navigator.platform`) runs only inside `usePlatform()` after mount, via `useSyncExternalStore` with a server snapshot of `'other'`.
4. Don't read `localStorage` at import time. If you add persisted user overrides (phase 5), read them in an effect.
5. Reserved browser shortcuts (`mod+t`, `mod+n`, `mod+w`, `mod+shift+t/n`) can't be overridden by pages. Never bind them. See file 02 §9 for the override-risk list.

---

## 10. Testing

**Unit (node/jsdom, no React):** `normalizeCombo`, `expandMod`, `formatCombo` (mac vs other), `resolveBindings` (platformKeys merge, dedupe), `findConflicts`, `ScopeStack` (dialog silences canvas), `HotkeyService.dispatch` — one test per guard: repeat, IME, `defaultPrevented`, editable target, inactive scope, `when() === false` ⇒ **`preventDefault` not called**.

**Integration (RTL + user-event):** render `<HotkeysProvider api={fakeApi} engine={ReactHotkeysHookEngine}>` with a fake `EditorApi` (spies).

```ts
await user.keyboard('{Control>}z{/Control}');                 // undo called once
await user.keyboard('{Control>}{Shift>}z{/Shift}{/Control}'); // redo called once, undo NOT called
await user.type(screen.getByRole('textbox'), '{Control>}a{/Control}'); // selectAll NOT called
```

Add a test that renders the provider under React Strict Mode and asserts a single key press runs a command exactly once.

---

## 11. Phased plan and exit criteria

| Phase | Work | Exit criteria |
|---|---|---|
| **0** Preflight + audit | §2 and file 03 Phase A | `HOTKEYS_AUDIT.md` written with evidence (file:line). No source files changed. |
| **1** Core | `lib/hotkeys/core/*` + unit tests | Tests green. Zero imports of React or third-party libs in `core/`. |
| **2** Kit + engine | `react/*`, `engines/*`, provider mounted in the editor route with one smoke command | Pressing the smoke combo fires once (also under Strict Mode). No hydration warnings in the console. |
| **3** Editor commands | File 02: `EditorApi`, adapter, Tier-1 commands, React Flow props | All Tier-1 commands pass the file 02 acceptance scenarios. |
| **4** Legacy migration | File 03 Phases B–D | `rg "addEventListener\(['\"]key"` returns only allowlisted files. Parity checklist passed. |
| **5** Discoverability (+ optional) | `ShortcutHint` in toolbar tooltips, `ShortcutsDialog` (`shift+/`), optional user overrides | Every command with a key shows its hint; cheat sheet is generated from the registry, not hand-written. |

Commit after each phase with a message like `feat(hotkeys): phase 2 — engine + provider`. Write the checkpoint described in file 03 §E before starting the next phase.

---

## 12. Definition of Done

- [ ] `tsc --noEmit`, lint, and tests pass.
- [ ] Only `lib/hotkeys/engines/*` import `react-hotkeys-hook`. (`rg "react-hotkeys-hook" src` proves it.)
- [ ] No raw key listeners outside the engine and the explicit allowlist in `HOTKEYS_AUDIT.md`.
- [ ] Tier-1 keymap (file 02 §4) works on macOS and Windows/Linux in Chrome and Firefox.
- [ ] Shortcuts are silent while typing in inputs, node-label editors, and dialogs.
- [ ] No hydration warnings; Strict Mode runs each command once per key press.
- [ ] Swapping the engine requires editing exactly one import (demonstrate with a stub engine in a test).
- [ ] `HOTKEYS_AUDIT.md` and `HOTKEYS_REPORT.md` are complete and truthful.
