# Blueprint: Building the Voice Interview System

| | |
|---|---|
| **Version** | 1.0 · 2026-12-07 |
| **Reads with** | `01-PRD.md` (what and why) · `02-PARADIGM.md` (rules of thinking) |
| **Audience** | The engineers building it. Everything here is copy-ready; names match the other two documents. |

> **Version note.** Library APIs below were checked against current docs on 2026-12-07 (Next.js 16, Tailwind v4, shadcn Base UI default, Supabase publishable/secret keys). After scaffolding, **pin exact versions** and re-check any prop name flagged "verify".

---

## 1. Stack

| Concern | Choice | Notes |
|---|---|---|
| Runtime | **Node.js 22 LTS or newer**, **pnpm 10** | Next.js 16 requires Node ≥ 20.9. |
| Framework | **Next.js 16** (App Router, React 19, Turbopack) | `middleware.ts` is now **`proxy.ts`** (Node runtime). `next lint` is gone; use the ESLint CLI. |
| Language | **TypeScript** (strict) | No `any`. |
| Architecture | **Feature-Sliced Design** | Root `app/` shell + `src/` layers + empty root `pages/`. |
| Styling | **Tailwind CSS v4** (CSS-first, no `tailwind.config`) | Configured in `globals.css`. |
| UI kit | **shadcn/ui**, **Base UI** variant, base color **Zinc**, Lucide icons | Base UI is the default for new shadcn projects (July 2026). Radix remains available via `init -b radix`. |
| Font | **Geist Sans / Geist Mono** (`geist` package) | |
| Validation | **Zod 4** | Env, route I/O, interview JSON. |
| Flow state | **XState v5** + `@xstate/react` | Answer lifecycle machine. |
| Server state | **TanStack Query v5** | Snapshot and review fetching. |
| Offline queue | **idb-keyval** (IndexedDB) | Outbox. |
| Backend | **Supabase**: Postgres, Auth (admin only), Storage | Local dev with **Supabase CLI** (needs Docker). |
| Supabase clients | `@supabase/supabase-js`, `@supabase/ssr` | Publishable key in browser; **secret key server-only**. |
| STT fallback | Provider interface; provider chosen in Phase 0 | Must support `id-ID`. |
| Tests | **Vitest**, Testing Library, **Playwright**, **pgTAP** | |
| Lint | ESLint (flat) + **Steiger** (FSD) + Prettier | |
| Hosting | **Vercel** + Supabase hosted | Choose regions near Indonesia. |
| Observability | Sentry (optional) + structured logs | PII scrubbing. |

---

## 2. Bootstrap (copy-paste sequence)

```bash
# 0. Prerequisites: Node 22+, pnpm 10+, Docker-compatible runtime (Docker Desktop / OrbStack / Colima)

# 1. Scaffold. IMPORTANT: no src dir, so app/ lives at the repo root (FSD requirement).
pnpm create next-app@latest voice-interview \
  --ts --eslint --tailwind --app --no-src-dir --import-alias "@/*" --use-pnpm
cd voice-interview            # (check `pnpm create next-app --help` if a flag name differs)

# 2. Runtime dependencies
pnpm add @supabase/supabase-js @supabase/ssr zod \
  @tanstack/react-query xstate @xstate/react idb-keyval server-only \
  geist lucide-react sonner

# 3. Dev dependencies
pnpm add -D supabase @types/dom-speech-recognition \
  vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/user-event \
  @playwright/test steiger @feature-sliced/steiger-plugin \
  prettier prettier-plugin-tailwindcss husky lint-staged tsx
# pnpm 10 blocks dependency install scripts: approve the Supabase CLI one:
pnpm approve-builds           # select `supabase`

# 4. FSD skeleton + the empty root pages/ folder (see §3 for why)
mkdir -p pages src/{app/{providers,layouts,api-routes,styles},pages,widgets,features,entities,shared/{api,config,i18n,lib,ui,testing}}
printf '# Intentionally empty\n\nNext.js treats `src/pages` as the Pages Router if no root `pages/` exists.\nOur FSD `pages` layer lives in `src/pages`. Do not delete this folder.\n' > pages/README.md

# 5. shadcn/ui: choose Base UI, a restrained style, base color Zinc, Lucide icons
pnpm dlx shadcn@latest init
#    (To use Radix instead: pnpm dlx shadcn@latest init -b radix)
#    Then remap aliases to FSD (see components.json in §4.3), move the generated
#    app/globals.css -> src/app/styles/globals.css and lib/utils.ts -> src/shared/lib/utils.ts,
#    and fix the CSS import in the root layout.
pnpm dlx shadcn@latest add button card drawer accordion progress alert alert-dialog \
  badge checkbox skeleton sonner separator table tabs input select dropdown-menu

# 6. Supabase local stack
pnpm supabase init
pnpm supabase start           # prints local API URL + publishable key + secret key
pnpm supabase migration new core_schema      # then paste SQL from §5
pnpm supabase db reset        # applies migrations + seed
pnpm supabase gen types typescript --local > src/shared/api/supabase/database.types.ts

# 7. Env, then run
cp .env.example .env.local    # fill from `pnpm supabase status`
pnpm dev
```

**Testing on a real phone needs HTTPS** (microphone access requires a secure context). Options, easiest first:
1. Deploy a **Vercel preview** per PR and open it on the phone (HTTPS for free).
2. A tunnel: `cloudflared tunnel --url http://localhost:3000` (or ngrok).
3. `next dev --experimental-https` with a locally trusted certificate (confirm the flag with `next dev --help`).

---

## 3. Repository tree (Feature-Sliced Design on Next.js)

**Why two `app`/`pages` folders?** Next.js owns root `app/` for routing; FSD owns `src/app` and `src/pages` as *layers*. Root `app/` files are **one-line re-exports**. The empty root `pages/` stops Next.js from mistaking `src/pages` for the Pages Router (official FSD guidance).

```
voice-interview/
├─ app/                                    # NEXT.js ROUTING SHELL ONLY
│  ├─ layout.tsx                           # export { RootLayout as default, metadata, viewport } from '@/app/layouts/RootLayout'
│  ├─ not-found.tsx · error.tsx · global-error.tsx
│  ├─ (respondent)/i/[slug]/
│  │  ├─ page.tsx                          # → @/pages/interview-landing
│  │  ├─ run/page.tsx                      # → @/pages/interview-run
│  │  └─ done/page.tsx                     # → @/pages/interview-complete
│  ├─ (admin)/admin/
│  │  ├─ layout.tsx                        # → AdminLayout (server-side auth gate)
│  │  ├─ login/page.tsx                    # → @/pages/admin-login
│  │  ├─ page.tsx                          # → @/pages/admin-interviews
│  │  ├─ interviews/[interviewId]/page.tsx # → @/pages/admin-interview-detail
│  │  └─ sessions/[sessionId]/page.tsx     # → @/pages/admin-session-detail
│  ├─ (lab)/lab/voice/page.tsx             # → @/pages/voice-lab (404 unless NEXT_PUBLIC_ENABLE_VOICE_LAB=1)
│  └─ api/                                 # each route.ts: literal `runtime`/`maxDuration` + re-exported handlers
│     ├─ health/route.ts
│     ├─ sessions/route.ts                              # POST   start session (+ cookie)
│     ├─ sessions/[sessionId]/route.ts                  # GET    resume snapshot
│     ├─ sessions/[sessionId]/audio-upload/route.ts     # POST   signed upload URL
│     ├─ sessions/[sessionId]/transcribe/route.ts       # POST   server STT fallback
│     ├─ sessions/[sessionId]/answers/route.ts          # POST   commit answer
│     ├─ sessions/[sessionId]/review/route.ts           # GET    active answers (+ signed audio URLs)
│     ├─ sessions/[sessionId]/complete/route.ts         # POST
│     ├─ sessions/[sessionId]/events/route.ts           # POST   funnel events (batched)
│     ├─ admin/export/route.ts                          # GET    CSV / JSON
│     ├─ admin/sessions/[sessionId]/route.ts            # DELETE erase session + audio
│     └─ cron/retention/route.ts                        # GET    retention + orphan cleanup (CRON_SECRET)
├─ pages/                                  # EMPTY ON PURPOSE (README.md only)
│  └─ README.md
├─ proxy.ts                                # (was middleware.ts) refresh admin auth cookies for /admin/*
├─ instrumentation.ts                      # optional: Sentry / OpenTelemetry
├─ next.config.ts · postcss.config.mjs · tsconfig.json · eslint.config.mjs
├─ steiger.config.ts · vitest.config.ts · playwright.config.ts
├─ components.json                         # shadcn, aliases remapped to FSD
├─ vercel.json                             # cron schedule
├─ .env.example · .gitignore · package.json
├─ docs/                                   # 01-PRD.md · 02-PARADIGM.md · 03-BLUEPRINT.md · device-matrix.md · adr/
├─ interviews/                             # interview JSON = source of truth in git
│  ├─ patient-journey.json
│  └─ _schema/interview.schema.json        # generated from Zod, gives editors autocomplete
├─ scripts/
│  ├─ validate-interview.ts · publish-interview.ts · create-admin.ts · generate-json-schema.ts
├─ supabase/
│  ├─ config.toml · seed.sql
│  ├─ migrations/
│  │  ├─ 20261207000100_core_schema.sql
│  │  ├─ 20261207000200_rls_and_grants.sql
│  │  ├─ 20261207000300_storage_audio_bucket.sql
│  │  └─ 20261207000400_commit_answer_fn.sql
│  └─ tests/                               # pgTAP
│     ├─ 001_anon_denied.test.sql · 002_admin_can_read.test.sql · 003_commit_answer.test.sql
├─ tests/
│  ├─ e2e/                                 # Playwright specs
│  └─ fixtures/audio/sample-id.wav         # short Indonesian sample for fake mic
└─ src/
   ├─ app/                                 # ── FSD: app layer ──
   │  ├─ providers/        Providers.tsx · QueryProvider.tsx · ToasterProvider.tsx
   │  ├─ layouts/          RootLayout.tsx · RespondentLayout.tsx · AdminLayout.tsx
   │  ├─ api-routes/       # route-handler IMPLEMENTATIONS
   │  │  ├─ _lib/          handler.ts (cookie auth + rate limit + Zod + problem responses) · origin-check.ts
   │  │  ├─ sessions/      start.ts · snapshot.ts · audio-upload.ts · transcribe.ts · answers.ts · review.ts · complete.ts · events.ts
   │  │  ├─ admin/         export.ts · delete-session.ts
   │  │  └─ cron/          retention.ts
   │  ├─ fonts.ts
   │  └─ styles/globals.css
   ├─ pages/               # ── FSD: pages layer ──
   │  ├─ interview-landing/    ui/InterviewLandingPage.tsx · index.ts
   │  ├─ interview-run/        ui/InterviewRunPage.tsx (RSC: loads session + definition + answers) · index.ts
   │  ├─ interview-complete/
   │  ├─ admin-login/ · admin-interviews/ · admin-interview-detail/ · admin-session-detail/
   │  └─ voice-lab/            ui/VoiceLabPage.tsx · index.ts
   ├─ widgets/             # ── FSD: widgets layer ──
   │  ├─ interview-stage/      ui/InterviewStage.tsx · model/stage.machine.ts · model/use-stage.ts · index.ts
   │  ├─ answer-review/        ui/AnswerReview.tsx (Accordion) · index.ts
   │  ├─ interview-header/     ui/InterviewHeader.tsx (exit + progress)
   │  └─ admin-session-viewer/ ui/SessionTimeline.tsx · ui/AudioPlayer.tsx
   ├─ features/            # ── FSD: features layer (never import each other) ──
   │  ├─ start-interview/      ui/ConsentForm.tsx · api/start.client.ts · api/start.server.ts · server.ts · index.ts
   │  ├─ record-answer/
   │  │  ├─ ui/   MicButton.tsx · RecordingDrawer.tsx · Waveform.tsx · LiveCaption.tsx
   │  │  │        PermissionPrimer.tsx · PermissionDenied.tsx · UnsupportedBrowser.tsx
   │  │  ├─ model/ record.machine.ts · use-record-answer.ts · types.ts
   │  │  └─ index.ts
   │  ├─ classify-binary-answer/  ui/PolarityPicker.tsx · index.ts
   │  ├─ confirm-answer/          ui/ConfirmAnswer.tsx · index.ts
   │  ├─ submit-answer/
   │  │  ├─ model/ outbox.ts · use-outbox-status.ts
   │  │  ├─ api/   upload.client.ts · commit.client.ts · commit-answer.server.ts · transcribe.server.ts
   │  │  └─ server.ts · index.ts
   │  ├─ edit-answer/             # reopen record flow from review; branch-change warning
   │  ├─ complete-interview/
   │  ├─ admin-auth/
   │  ├─ import-interview/        # paste/upload JSON → validate → publish version
   │  └─ export-responses/
   ├─ entities/            # ── FSD: entities layer ──
   │  ├─ interview/
   │  │  ├─ model/  schema.ts · validate.ts · flow.ts · progress.ts          (+ *.test.ts)
   │  │  ├─ lib/    classify-binary.ts · normalize.ts                        (+ *.test.ts)
   │  │  ├─ config/lexicons/  id-ID.ts · en-US.ts
   │  │  ├─ api/    load-version.server.ts
   │  │  └─ index.ts · server.ts
   │  ├─ question/   ui/QuestionCard.tsx
   │  ├─ session/    model/types.ts · api/session.repo.server.ts · api/cookie.server.ts · ui/SessionProgress.tsx
   │  └─ answer/     model/types.ts · api/answer.repo.server.ts · ui/AnswerSummary.tsx
   └─ shared/              # ── FSD: shared layer ──
      ├─ api/
      │  ├─ supabase/  browser.ts · server-ssr.ts · admin.server.ts · proxy-session.ts · database.types.ts
      │  └─ http/      fetch-json.ts · problem.ts
      ├─ config/       env.client.ts · env.server.ts · voice-capability-matrix.ts · constants.ts
      ├─ i18n/         dictionary.ts · en.ts · id.ts · use-t.ts
      ├─ lib/
      │  ├─ voice/     capabilities.ts · permission.ts · mime.ts · recorder.ts · level-meter.ts
      │  │             web-speech-engine.ts · capture-session.ts · engine-registry.ts · errors.ts · index.ts
      │  ├─ stt/       provider.ts · providers/{openai,google,deepgram,none}.ts · index.server.ts
      │  ├─ crypto/    tokens.server.ts        ├─ rate-limit/ index.server.ts
      │  ├─ result.ts · logger.server.ts · utils.ts (cn) · hooks/
      ├─ ui/           # shadcn output: button · card · drawer · accordion · progress · alert · alert-dialog
      │                #   badge · checkbox · skeleton · sonner · table · tabs · input · select · dropdown-menu
      └─ testing/      fixtures/ · fake-speech-engine.ts · fake-media.ts
```

**Where things live (quick answers)**

| Question | Answer |
|---|---|
| Where is branching logic? | `entities/interview/model/flow.ts` (pure) |
| Where does a binary answer get classified? | `entities/interview/lib/classify-binary.ts` (pure) |
| Where is the microphone code? | `shared/lib/voice/*` (no domain knowledge) |
| Where is the recording UI? | `features/record-answer/ui/*` |
| Who composes record + confirm + submit? | `widgets/interview-stage` (features cannot import each other) |
| Where is server-only code? | `*.server.ts` files, exposed via a slice's `server.ts` entry |
| Where are API handlers? | Implemented in `src/app/api-routes/**`, re-exported by root `app/api/**/route.ts` |

---

## 4. Configuration

### 4.1 `package.json` scripts

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "typecheck": "tsc --noEmit",
    "lint": "eslint .",
    "lint:fsd": "steiger ./src",
    "format": "prettier --write .",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:e2e": "playwright test",
    "db:start": "supabase start",
    "db:stop": "supabase stop",
    "db:reset": "supabase db reset",
    "db:types": "supabase gen types typescript --local > src/shared/api/supabase/database.types.ts",
    "db:test": "supabase test db",
    "db:lint": "supabase db lint",
    "db:push": "supabase db push",
    "interview:validate": "tsx scripts/validate-interview.ts",
    "interview:publish": "tsx scripts/publish-interview.ts",
    "admin:create": "tsx scripts/create-admin.ts",
    "schema:json": "tsx scripts/generate-json-schema.ts"
  }
}
```

### 4.2 `tsconfig.json` (relevant parts)

```json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "paths": { "@/*": ["./src/*"] }
  }
}
```

### 4.3 `components.json` (shadcn remapped to FSD)

```jsonc
{
  "$schema": "https://ui.shadcn.com/schema.json",
  // Keep the "style", base-library and "iconLibrary" values the CLI generated for you
  // (Base UI + your chosen style + lucide). Only change the keys below.
  "rsc": true,
  "tsx": true,
  "tailwind": {
    "config": "",                                  // empty for Tailwind v4
    "css": "src/app/styles/globals.css",
    "baseColor": "zinc",                           // the Zinc theme
    "cssVariables": true
  },
  "aliases": {
    "components": "@/shared/ui",
    "ui": "@/shared/ui",
    "utils": "@/shared/lib/utils",                 // file exporting `cn`
    "lib": "@/shared/lib",
    "hooks": "@/shared/lib/hooks"
  }
}
```

### 4.4 Global CSS additions (`src/app/styles/globals.css`)

Keep everything shadcn generated (`@import "tailwindcss"`, `tw-animate-css`, the Zinc OKLCH variables, `@theme inline`). Add:

```css
@theme inline {
  --font-sans: var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif;
  --font-mono: var(--font-geist-mono), ui-monospace, monospace;
}

@layer base {
  html { -webkit-text-size-adjust: 100%; -webkit-tap-highlight-color: transparent; }
  body { overscroll-behavior-y: none; touch-action: manipulation; }
  @media (prefers-reduced-motion: reduce) {
    *, ::before, ::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
  }
}
```

### 4.5 Fonts and root layout

```ts
// src/app/fonts.ts
import { GeistSans } from 'geist/font/sans';
import { GeistMono } from 'geist/font/mono';
export const fontVariables = `${GeistSans.variable} ${GeistMono.variable}`;
```

```tsx
// src/app/layouts/RootLayout.tsx
import type { Metadata, Viewport } from 'next';
import { fontVariables } from '../fonts';
import { Providers } from '../providers/Providers';
import '../styles/globals.css';

export const metadata: Metadata = {
  title: { default: 'Voice Interview', template: '%s · Voice Interview' },
  robots: { index: false },                       // respondent links are private
};
export const viewport: Viewport = {
  width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#ffffff',
};

export function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <body className="min-h-dvh bg-background font-sans text-foreground antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
```

```tsx
// app/layout.tsx  (repo root; a pure re-export)
export { RootLayout as default, metadata, viewport } from '@/app/layouts/RootLayout';
```

Interview screens wrap their content in `<div lang="id">` (or `en`) from the interview locale so screen readers pronounce correctly.

### 4.6 `next.config.ts`

```ts
import type { NextConfig } from 'next';

const securityHeaders = [
  // Without microphone=(self), getUserMedia is blocked and users cannot fix it.
  { key: 'Permissions-Policy', value: 'microphone=(self), camera=(), geolocation=(), payment=()' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};
export default nextConfig;
```

**CSP (add in Phase 2, report-only first):** `default-src 'self'`; `connect-src 'self' https://<project>.supabase.co` (direct uploads); `media-src 'self' blob: https://<project>.supabase.co`; `img-src 'self' data:`; `frame-ancestors 'none'`. Browser-internal Web Speech traffic is not made by the page, but **verify in the Phase 0 lab** that a strict CSP does not affect recognition.

### 4.6b `proxy.ts` (repo root)

```ts
import type { NextRequest } from 'next/server';
import { refreshAdminSession } from '@/shared/api/supabase/proxy-session';

export async function proxy(request: NextRequest) {
  return refreshAdminSession(request);   // @supabase/ssr cookie refresh; redirect to /admin/login if no session
}
export const config = { matcher: ['/admin/:path*'] };
```

> The proxy is a **convenience, not the security boundary.** Every admin page and route handler re-checks the user server-side (`supabase.auth.getUser()` or `getClaims()`), and RLS enforces `is_admin()` on every read.

### 4.7 ESLint (`eslint.config.mjs`): block deep imports

```js
import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const slice = (layer) => [`@/${layer}/*/*`, `!@/${layer}/*/server`];

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores(['.next/**', 'src/shared/api/supabase/database.types.ts']),
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{
          group: ['pages', 'widgets', 'features', 'entities'].flatMap(slice),
          message: 'Import a slice only through its public API (index.ts, or server.ts for server code).',
        }],
      }],
    },
  },
]);
```

`steiger.config.ts`:

```ts
import { defineConfig } from 'steiger';
import fsd from '@feature-sliced/steiger-plugin';

export default defineConfig([...fsd.configs.recommended]);
```

### 4.8 `.env.example`

| Variable | Scope | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | public | Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | public | `sb_publishable_…` (browser; used only for token-based direct upload and admin auth) |
| `SUPABASE_SECRET_KEY` | **server only** | `sb_secret_…`. Bypasses RLS. Never prefixed `NEXT_PUBLIC_`. |
| `APP_ORIGIN` | server | Allowed `Origin` for POST routes, e.g. `https://interview.example.com` |
| `SESSION_TOKEN_PEPPER` | server | Secret for HMAC of session tokens |
| `STT_PROVIDER` | server | `openai` \| `google` \| `deepgram` \| `none` (chosen in Phase 0) |
| `STT_API_KEY` | server | Provider credential |
| `CRON_SECRET` | server | Authorizes `/api/cron/*` (Vercel Cron sends it as a bearer token) |
| `UPSTASH_REDIS_REST_URL` / `_TOKEN` | server | Rate limiting (or swap the adapter) |
| `NEXT_PUBLIC_ENABLE_VOICE_LAB` | public | `1` to expose `/lab/voice` (dev and preview only) |
| `NEXT_PUBLIC_E2E` | public | `1` swaps in fake speech engine |
| `SENTRY_DSN` | both | Optional |

Env is parsed with Zod at boot: `env.client.ts` (public only) and `env.server.ts` (imports `server-only`). Missing variables fail the build, not production traffic.

`vercel.json`:

```json
{ "crons": [{ "path": "/api/cron/retention", "schedule": "0 19 * * *" }] }
```
(19:00 UTC = 02:00 WIB.)

---

## 5. Supabase

### 5.1 `supabase/config.toml` (changes from the generated file)

```toml
project_id = "voice-interview"

[db.seed]
enabled = true
sql_paths = ["./seed.sql"]

[auth]
site_url = "http://localhost:3000"
additional_redirect_urls = ["http://localhost:3000"]
enable_signup = false          # admins are created by script; no public sign-up

[storage]
file_size_limit = "10MiB"
```
Also disable public sign-up in the hosted dashboard (Auth settings).

### 5.2 Migration 1: core schema

```sql
-- 20261207000100_core_schema.sql
create type public.interview_status  as enum ('draft', 'published', 'archived');
create type public.session_status    as enum ('in_progress', 'completed', 'abandoned');
create type public.input_method      as enum ('voice', 'tap', 'skip');
create type public.transcript_source as enum ('web_speech', 'server_stt', 'none');
create type public.branch_polarity   as enum ('positive', 'negative');

create table public.interviews (
  id                   uuid primary key default gen_random_uuid(),
  slug                 text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title                text not null,
  status               public.interview_status not null default 'draft',
  published_version_id uuid,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create table public.interview_versions (
  id           uuid primary key default gen_random_uuid(),
  interview_id uuid not null references public.interviews(id) on delete cascade,
  version      integer not null check (version > 0),
  definition   jsonb not null,
  checksum     text not null,
  created_at   timestamptz not null default now(),
  unique (interview_id, version)
);

alter table public.interviews
  add constraint interviews_published_version_fk
  foreign key (published_version_id) references public.interview_versions(id) on delete set null;

-- Published versions are immutable (Paradigm P7).
create function public.forbid_update() returns trigger
language plpgsql set search_path = '' as $$
begin raise exception 'interview_versions are immutable'; end $$;

create trigger interview_versions_immutable
  before update on public.interview_versions
  for each row execute function public.forbid_update();

create table public.interview_sessions (
  id                   uuid primary key default gen_random_uuid(),
  interview_version_id uuid not null references public.interview_versions(id),  -- restrict: never orphan sessions
  status               public.session_status not null default 'in_progress',
  token_hash           text not null,
  locale               text not null,
  consent_text_version text not null,
  consented_at         timestamptz not null,
  user_agent           text,
  capability           jsonb not null default '{}'::jsonb,
  metadata             jsonb not null default '{}'::jsonb,
  started_at           timestamptz not null default now(),
  last_seen_at         timestamptz not null default now(),
  completed_at         timestamptz
);
create index on public.interview_sessions (interview_version_id, status, started_at desc);

create table public.answers (
  id                    uuid primary key,                     -- client-generated: idempotency key
  session_id            uuid not null references public.interview_sessions(id) on delete cascade,
  question_id           text not null,
  input_method          public.input_method not null,
  polarity              public.branch_polarity,
  transcript            text,
  transcript_source     public.transcript_source not null default 'none',
  transcript_confidence real check (transcript_confidence between 0 and 1),
  audio_path            text,
  audio_mime            text,
  audio_duration_ms     integer check (audio_duration_ms >= 0),
  audio_size_bytes      bigint  check (audio_size_bytes  >= 0),
  capture_strategy      text,                                 -- concurrent | audio_only | tap_only
  degraded_reason       text,
  created_at            timestamptz not null default now(),
  superseded_at         timestamptz,
  superseded_reason     text check (superseded_reason in ('replaced', 'branch_changed')),
  check ((superseded_at is null) = (superseded_reason is null))
);
-- Exactly one ACTIVE answer per question per session:
create unique index answers_one_active_per_question
  on public.answers (session_id, question_id) where superseded_at is null;
create index answers_session_idx on public.answers (session_id, created_at);

create table public.session_events (
  id          bigint generated always as identity primary key,
  session_id  uuid not null references public.interview_sessions(id) on delete cascade,
  type        text not null,
  payload     jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now()
);
create index on public.session_events (session_id, occurred_at);

create table public.app_admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
```

### 5.3 Migration 2: RLS and grants (deny by default)

```sql
-- 20261207000200_rls_and_grants.sql
alter table public.interviews         enable row level security;
alter table public.interview_versions enable row level security;
alter table public.interview_sessions enable row level security;
alter table public.answers            enable row level security;
alter table public.session_events     enable row level security;
alter table public.app_admins         enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.app_admins a where a.user_id = (select auth.uid()))
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Defense in depth: nothing for anon/authenticated unless granted below.
revoke all on public.interviews, public.interview_versions, public.interview_sessions,
              public.answers, public.session_events, public.app_admins
  from anon, authenticated;

-- Staff may READ (and only if allowlisted). ALL writes go through the server's secret key.
grant select on public.interviews, public.interview_versions, public.interview_sessions,
                public.answers, public.session_events to authenticated;

create policy admin_read on public.interviews         for select to authenticated using ((select public.is_admin()));
create policy admin_read on public.interview_versions for select to authenticated using ((select public.is_admin()));
create policy admin_read on public.interview_sessions for select to authenticated using ((select public.is_admin()));
create policy admin_read on public.answers            for select to authenticated using ((select public.is_admin()));
create policy admin_read on public.session_events     for select to authenticated using ((select public.is_admin()));
-- app_admins: no grants, no policies. Only the service role and is_admin() can see it.
```

### 5.4 Migration 3: private audio bucket

```sql
-- 20261207000300_storage_audio_bucket.sql
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('interview-audio', 'interview-audio', false, 10485760,
        array['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/mpeg', 'audio/wav', 'audio/x-m4a'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Respondents upload ONLY via server-issued signed upload URLs (no policy needed for them).
-- Staff can read (to create short-lived signed download URLs).
create policy "admins read interview audio" on storage.objects
  for select to authenticated
  using (bucket_id = 'interview-audio' and (select public.is_admin()));
```

### 5.5 Migration 4: atomic, idempotent commit

```sql
-- 20261207000400_commit_answer_fn.sql
create or replace function public.commit_answer(
  p_session_id uuid, p_answer_id uuid, p_question_id text,
  p_input_method public.input_method, p_polarity public.branch_polarity,
  p_transcript text, p_transcript_source public.transcript_source, p_transcript_confidence real,
  p_audio_path text, p_audio_mime text, p_audio_duration_ms integer, p_audio_size_bytes bigint,
  p_capture_strategy text, p_degraded_reason text,
  p_obsolete_question_ids text[] default '{}'
) returns void
language plpgsql set search_path = '' as $$
declare v_status public.session_status;
begin
  select status into v_status from public.interview_sessions where id = p_session_id for update;
  if not found then raise exception 'session_not_found' using errcode = 'P0002'; end if;
  if v_status <> 'in_progress' then raise exception 'session_closed' using errcode = 'P0001'; end if;

  if exists (select 1 from public.answers where id = p_answer_id) then
    return;                                                    -- idempotent retry
  end if;

  update public.answers set superseded_at = now(), superseded_reason = 'replaced'
   where session_id = p_session_id and question_id = p_question_id and superseded_at is null;

  update public.answers set superseded_at = now(), superseded_reason = 'branch_changed'
   where session_id = p_session_id and question_id = any (p_obsolete_question_ids)
     and superseded_at is null;

  insert into public.answers (
    id, session_id, question_id, input_method, polarity, transcript, transcript_source,
    transcript_confidence, audio_path, audio_mime, audio_duration_ms, audio_size_bytes,
    capture_strategy, degraded_reason
  ) values (
    p_answer_id, p_session_id, p_question_id, p_input_method, p_polarity, p_transcript,
    p_transcript_source, p_transcript_confidence, p_audio_path, p_audio_mime,
    p_audio_duration_ms, p_audio_size_bytes, p_capture_strategy, p_degraded_reason
  );

  update public.interview_sessions set last_seen_at = now() where id = p_session_id;
end $$;

revoke all on function public.commit_answer(
  uuid, uuid, text, public.input_method, public.branch_polarity, text, public.transcript_source,
  real, text, text, integer, bigint, text, text, text[]
) from public, anon, authenticated;
grant execute on function public.commit_answer(
  uuid, uuid, text, public.input_method, public.branch_polarity, text, public.transcript_source,
  real, text, text, integer, bigint, text, text, text[]
) to service_role;
```

### 5.6 pgTAP tests (`supabase/tests/`)

```sql
-- 001_anon_denied.test.sql
begin;
select plan(3);
set local role anon;
select throws_ok($$select * from public.answers$$,            '42501', null, 'anon cannot read answers');
select throws_ok($$select * from public.interview_sessions$$, '42501', null, 'anon cannot read sessions');
select throws_ok($$select * from public.app_admins$$,         '42501', null, 'anon cannot read admins');
select * from finish();
rollback;
```

Also required: `002` (allowlisted admin reads, non-allowlisted authenticated user reads zero rows), `003` (`commit_answer`: idempotent on repeat, supersedes `replaced`, supersedes `branch_changed`, rejects closed sessions, unique-active index holds).

### 5.7 Admin bootstrap (`scripts/create-admin.ts`)

Uses the secret key: `supabase.auth.admin.createUser({ email, password, email_confirm: true })`, then `insert into app_admins`. Sign-up stays disabled; this is the only way an admin exists.

### 5.8 CLI cheat sheet

```bash
pnpm supabase start | stop | status            # local stack (Docker)
pnpm supabase migration new <name>             # new empty migration file
pnpm supabase db reset                         # rebuild local DB from migrations + seed (proves reproducibility)
pnpm supabase db diff -f <name>                # generate a migration from local changes
pnpm supabase db lint                          # static checks on the schema
pnpm supabase test db                          # run pgTAP tests
pnpm supabase gen types typescript --local > src/shared/api/supabase/database.types.ts
pnpm supabase login && pnpm supabase link --project-ref <ref>
pnpm supabase db push                          # apply migrations to the LINKED remote (db push/pull/dump default to --linked)
```
Rule: **never change the remote schema by hand.** Every change is a migration reviewed in a PR.

---

## 6. Domain core (pure TypeScript)

### 6.1 Schema (`entities/interview/model/schema.ts`)

```ts
import { z } from 'zod';

const qid = z.string().regex(/^[a-z][a-z0-9_]*$/, 'lowercase letters, digits and underscores');

const branch = z.strictObject({
  label: z.string().min(1).max(60),
  keywords: z.array(z.string().min(1)).max(30).optional(),
  next: qid,
});

const base = { id: qid, prompt: z.string().min(1).max(300), helper: z.string().max(200).optional() };

export const questionSchema = z.discriminatedUnion('type', [
  z.strictObject({
    ...base, type: z.literal('open'), next: qid,
    optional: z.boolean().optional(),
    maxAnswerSeconds: z.number().int().min(10).max(300).optional(),
  }),
  z.strictObject({ ...base, type: z.literal('binary'), positive: branch, negative: branch }),
  z.strictObject({ id: qid, type: z.literal('end'), title: z.string().min(1), message: z.string().min(1) }),
]);

export const interviewSchema = z.strictObject({
  schemaVersion: z.literal(1),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  title: z.string().min(1).max(120),
  description: z.string().max(300).optional(),
  locale: z.enum(['id-ID', 'en-US']),
  estimatedMinutes: z.number().int().positive().max(120).optional(),
  settings: z.strictObject({
    review: z.strictObject({
      perAnswerConfirm: z.boolean().default(true),
      finalReview: z.boolean().default(true),
    }),
    maxAnswerSeconds: z.number().int().min(10).max(300).default(90),
    retentionDays: z.number().int().min(1).max(3650).default(365),
    consent: z.strictObject({ version: z.string(), title: z.string(), body: z.string() }),
  }),
  start: qid,
  questions: z.array(questionSchema).min(2),
});

export type Question = z.infer<typeof questionSchema>;
export type InterviewDefinition = z.infer<typeof interviewSchema>;
```

`validate.ts` exposes `validateInterview(json: unknown): Result<InterviewDefinition, ValidationIssue[]>` which runs the schema, then rules V2–V10 from the Paradigm (§3.5) using a topological sort for cycles and BFS for reachability and dead ends. Every issue has `{ path, questionId?, message, hint? }`.

### 6.2 Flow engine (`entities/interview/model/flow.ts`)

```ts
import type { InterviewDefinition, Question } from './schema';

export type Polarity = 'positive' | 'negative';
export type ActiveAnswer = { questionId: string; polarity: Polarity | null };
export type FlowState = { path: string[]; currentId: string; complete: boolean };

export function nextId(q: Question, a: ActiveAnswer): string {
  switch (q.type) {
    case 'open':   return q.next;
    case 'binary':
      if (!a.polarity) throw new Error(`binary answer without polarity: ${q.id}`);
      return q[a.polarity].next;
    case 'end':    throw new Error('end node has no next');
  }
}

export function deriveFlow(def: InterviewDefinition, answers: ActiveAnswer[]): FlowState {
  const byId = new Map(def.questions.map((q) => [q.id, q] as const));
  const answered = new Map(answers.map((a) => [a.questionId, a] as const));
  const path: string[] = [];
  let cursor = def.start;

  for (let guard = 0; guard <= def.questions.length; guard++) {
    const q = byId.get(cursor);
    if (!q) throw new Error(`unknown question: ${cursor}`);
    path.push(cursor);
    if (q.type === 'end') return { path, currentId: cursor, complete: true };
    const a = answered.get(cursor);
    if (!a) return { path, currentId: cursor, complete: false };
    cursor = nextId(q, a);
  }
  throw new Error('cycle detected (graph should have been validated)');
}

/** Active answers that are no longer on the path (to supersede as `branch_changed`). */
export function offPathAnswerIds(def: InterviewDefinition, answers: ActiveAnswer[]): string[] {
  const onPath = new Set(deriveFlow(def, answers).path);
  return answers.filter((a) => !onPath.has(a.questionId)).map((a) => a.questionId);
}
```

### 6.3 Binary classifier (`entities/interview/lib/classify-binary.ts`)

```ts
export type Lexicon = { positive: string[]; negative: string[]; negators: string[] };
export type Classification =
  | { kind: 'match'; polarity: 'positive' | 'negative'; matched: string[] }
  | { kind: 'ambiguous'; reason: 'no_match' | 'conflict' };

export const normalize = (s: string) =>
  s.toLowerCase().replace(/[’‘]/g, "'").replace(/[^\p{L}\p{N}\s']/gu, ' ').replace(/\s+/g, ' ').trim();

type Hit = { polarity: 'positive' | 'negative'; start: number; len: number; phrase: string };

export function classifyBinary(transcript: string, lex: Lexicon): Classification {
  const tokens = normalize(transcript).split(' ').filter(Boolean);
  const phrases = [
    ...lex.positive.map((p) => ({ words: normalize(p).split(' '), polarity: 'positive' as const })),
    ...lex.negative.map((p) => ({ words: normalize(p).split(' '), polarity: 'negative' as const })),
  ].sort((a, b) => b.words.length - a.words.length);                 // longest phrase first

  const used = new Array<boolean>(tokens.length).fill(false);
  let hits: Hit[] = [];
  for (const { words, polarity } of phrases) {
    for (let i = 0; i + words.length <= tokens.length; i++) {
      if (used.slice(i, i + words.length).some(Boolean)) continue;
      if (words.every((w, k) => tokens[i + k] === w)) {
        words.forEach((_, k) => (used[i + k] = true));
        hits.push({ polarity, start: i, len: words.length, phrase: words.join(' ') });
      }
    }
  }

  // Negator directly before a positive hit ("belum" + "pernah") becomes ONE negative hit.
  const negators = new Set(lex.negators.map(normalize));
  const merged: Hit[] = [];
  for (const h of hits) {
    if (h.polarity !== 'positive') { merged.push(h); continue; }
    const prev = hits.find((x) => x.polarity === 'negative' && x.len === 1 && x.start === h.start - 1 && negators.has(x.phrase));
    if (prev) { merged.splice(merged.indexOf(prev), 1); merged.push({ ...h, polarity: 'negative', phrase: `${prev.phrase} ${h.phrase}` }); }
    else merged.push(h);
  }
  hits = merged;

  const pos = hits.filter((h) => h.polarity === 'positive');
  const neg = hits.filter((h) => h.polarity === 'negative');
  if (pos.length && !neg.length) return { kind: 'match', polarity: 'positive', matched: pos.map((h) => h.phrase) };
  if (neg.length && !pos.length) return { kind: 'match', polarity: 'negative', matched: neg.map((h) => h.phrase) };
  return { kind: 'ambiguous', reason: pos.length && neg.length ? 'conflict' : 'no_match' };
}
```

> Edge: the negator merge removes `prev` from `merged` only if it was already pushed (hits are visited in discovery order). If a unit test finds an ordering bug, sort `hits` by `start` before merging. The test table in Paradigm §5 is the acceptance suite.

---

## 7. Voice implementation

### 7.1 Capability detection (`shared/lib/voice/capabilities.ts`)

```ts
import { pickRecorderMime } from './mime';

export type VoiceCapabilities = {
  secureContext: boolean; getUserMedia: boolean; mediaRecorder: boolean;
  speechRecognition: boolean; inAppBrowser: boolean;
  platform: 'ios' | 'android' | 'desktop'; recorderMime: string | null;
};

// Heuristic only (UA sniffing is brittle): in-app browsers and Android WebView.
const IN_APP = /(FBAN|FBAV|Instagram|Line\/|TikTok|musical_ly|BytedanceWebview|Snapchat|MicroMessenger|; wv\))/i;

export function detectCapabilities(): VoiceCapabilities {
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return {
    secureContext: window.isSecureContext,
    getUserMedia: !!navigator.mediaDevices?.getUserMedia,
    mediaRecorder: typeof MediaRecorder !== 'undefined',
    speechRecognition: 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window,
    inAppBrowser: IN_APP.test(ua),
    platform: ios ? 'ios' : /Android/i.test(ua) ? 'android' : 'desktop',
    recorderMime: pickRecorderMime(),
  };
}
```

`shared/config/voice-capability-matrix.ts` maps `{platform, speechRecognition}` → default strategy. **It is filled from the Phase 0 results**, and a remote override (env flag) allows changing a platform to `audio_only` without redeploying code.

### 7.2 Permission (`shared/lib/voice/permission.ts`)

```ts
export type MicPermission = 'unknown' | 'prompt' | 'granted' | 'denied' | 'unsupported' | 'insecure';
export type MicFailure = 'denied' | 'no-device' | 'busy' | 'unsupported';

export async function queryMicPermission(): Promise<MicPermission> {
  if (!window.isSecureContext) return 'insecure';
  if (!navigator.mediaDevices?.getUserMedia) return 'unsupported';
  try {
    const s = await navigator.permissions.query({ name: 'microphone' as PermissionName });
    return s.state as 'granted' | 'denied' | 'prompt';
  } catch {
    return 'unknown';               // Permissions API for microphone is not available everywhere
  }
}

export async function requestMic(): Promise<{ ok: true; stream: MediaStream } | { ok: false; reason: MicFailure }> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    return { ok: true, stream };
  } catch (e) {
    switch ((e as DOMException).name) {
      case 'NotAllowedError': case 'SecurityError': return { ok: false, reason: 'denied' };
      case 'NotFoundError': case 'OverconstrainedError': return { ok: false, reason: 'no-device' };
      case 'NotReadableError': case 'AbortError': return { ok: false, reason: 'busy' };
      default: return { ok: false, reason: 'unsupported' };
    }
  }
}
```

**Recovery copy by browser** (`PermissionDenied.tsx`)

| Browser | Steps shown |
|---|---|
| Chrome (Android) | Tap the lock icon in the address bar → Permissions → Microphone → Allow → reload |
| Samsung Internet | Tap the lock icon → Permissions → Microphone → Allow |
| Safari (iPhone) | Tap `aA` in the address bar → Website Settings → Microphone → Allow |
| Other | Open the browser's site settings for this page and allow the microphone |

After showing the steps, re-run `queryMicPermission()` on `visibilitychange` so the screen clears itself when the user returns from settings. iOS also needs **Settings → Siri & Dictation** on for Web Speech; show that tip once when `service-not-allowed` appears.

### 7.3 Recorder MIME (`shared/lib/voice/mime.ts`)

```ts
const CANDIDATES = [
  'audio/webm;codecs=opus', 'audio/webm',
  'audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/ogg;codecs=opus',
];

export function pickRecorderMime(): string | null {
  if (typeof MediaRecorder === 'undefined') return null;
  return CANDIDATES.find((t) => MediaRecorder.isTypeSupported(t)) ?? '';   // '' = browser default
}

/** Storage allow-lists compare the base type: strip ";codecs=..." for Content-Type. */
export const baseMime = (m: string) => m.split(';')[0] || 'audio/webm';
```

Create the recorder with `new MediaRecorder(stream, { mimeType: mime || undefined, audioBitsPerSecond: 32000 })` and read the **actual** `recorder.mimeType` afterwards; that value is what gets stored.

### 7.4 Web Speech engine (`shared/lib/voice/web-speech-engine.ts`)

```ts
export type SpeechErrorCode =
  | 'no-speech' | 'aborted' | 'audio-capture' | 'network'
  | 'not-allowed' | 'service-not-allowed' | 'language-not-supported' | 'bad-grammar';

export type SpeechEvent =
  | { type: 'caption'; text: string; resultCount: number }
  | { type: 'error'; code: SpeechErrorCode; fatal: boolean }
  | { type: 'ended' };

const FATAL: ReadonlySet<SpeechErrorCode> = new Set([
  'audio-capture', 'network', 'not-allowed', 'service-not-allowed', 'language-not-supported',
]);
type Seg = { text: string; confidence: number };

export class WebSpeechEngine {
  private rec: SpeechRecognition | null = null;
  private wantRunning = false;
  private restarts = 0;
  private committed: Seg[] = [];       // finals from earlier recognizer instances
  private current: Seg[] = [];         // finals from the live instance
  private interim = '';
  private resultCount = 0;
  private flushed: (() => void) | null = null;

  constructor(private readonly lang: string, private readonly emit: (e: SpeechEvent) => void) {}

  static isSupported() {
    return typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);
  }

  start() { this.wantRunning = true; this.spawn(); }

  /** Resolves with the final text once the recognizer flushes (or after 1.5 s). */
  stop(): Promise<{ transcript: string; confidence: number | null }> {
    this.wantRunning = false;
    return new Promise((resolve) => {
      const finish = () => resolve(this.snapshot());
      const timer = setTimeout(finish, 1500);
      this.flushed = () => { clearTimeout(timer); finish(); };
      if (!this.rec) return this.flushed();
      try { this.rec.stop(); } catch { this.flushed(); }
    });
  }

  private snapshot() {
    const segs = [...this.committed, ...this.current];
    const transcript = [...segs.map((s) => s.text), this.interim].join(' ').replace(/\s+/g, ' ').trim();
    const confidence = segs.length ? segs.reduce((a, s) => a + s.confidence, 0) / segs.length : null;
    return { transcript, confidence };
  }

  private spawn() {
    const Ctor = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    const rec = new Ctor();
    rec.lang = this.lang;               // 'id-ID' from the interview locale
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    this.current = [];

    rec.onresult = (ev) => {
      const finals: Seg[] = [];
      let interim = '';
      for (let i = 0; i < ev.results.length; i++) {          // rebuild from scratch every event
        const r = ev.results[i]!;
        if (r.isFinal) finals.push({ text: r[0]!.transcript.trim(), confidence: r[0]!.confidence });
        else interim += r[0]!.transcript;
      }
      this.current = finals;
      this.interim = interim.trim();
      this.resultCount += 1;
      this.emit({ type: 'caption', text: this.snapshot().transcript, resultCount: this.resultCount });
    };

    rec.onerror = (ev) => {
      const code = ev.error as SpeechErrorCode;
      const fatal = FATAL.has(code);
      if (fatal) this.wantRunning = false;
      this.emit({ type: 'error', code, fatal });
    };

    rec.onend = () => {
      this.committed.push(...this.current);                  // survive restarts
      this.current = []; this.interim = '';
      if (this.wantRunning && this.restarts < 20) {
        this.restarts += 1;
        setTimeout(() => { if (this.wantRunning) this.spawn(); }, 150);   // always a FRESH instance
        return;
      }
      this.flushed?.();
      this.emit({ type: 'ended' });
    };

    this.rec = rec;
    try { rec.start(); } catch { /* already started */ }
  }
}
```

### 7.5 Capture session (`shared/lib/voice/capture-session.ts`)

```ts
export type CaptureStrategy = 'concurrent' | 'audio_only';
export type DegradeReason =
  | 'no_recognition_results' | 'audio-capture' | 'service-not-allowed'
  | 'network' | 'language-not-supported' | 'unsupported';

export interface CaptureResult {
  audio: Blob | null;                 // null only if MediaRecorder is unavailable
  mime: string;                       // actual recorder mimeType
  durationMs: number;
  browserTranscript: string | null;   // null if none usable
  confidence: number | null;
  strategy: CaptureStrategy;
  degraded: DegradeReason | null;
}

export interface CaptureSession {
  start(): Promise<void>;             // MUST be called from a user gesture (creates/resumes AudioContext)
  stop(): Promise<CaptureResult>;     // idempotent
  cancel(): void;                     // stops tracks, discards data
  onLevel(cb: (bars: number[]) => void): () => void;      // waveform
  onCaption(cb: (text: string) => void): () => void;      // live caption
  onDegrade(cb: (r: DegradeReason) => void): () => void;
}
```

Orchestration rules:

1. `start()`: `requestMic()` → build `MediaRecorder` (timeslice 1000 ms so data is flushed progressively) → build `AnalyserNode` (`fftSize = 1024`, RMS per animation frame, capped at ~30 fps) → **then** start Web Speech if the matrix says `concurrent` and `WebSpeechEngine.isSupported()`. (Phase 0 tests both start orders.)
2. **Watchdog** per frame: `voicedMs += dt` when `rms > 0.02` (tunable). If `voicedMs ≥ 2500 && resultCount === 0 && speech` → `degrade('no_recognition_results')`. Fatal speech errors also call `degrade(code)`.
3. `degrade()` stops the recognizer, **keeps recording**, emits `onDegrade`, and flags the result `strategy = 'audio_only'`.
4. `stop()`: stop recorder, await final data, `await speech.stop()`, stop **all tracks**, close `AudioContext`, return `CaptureResult`.
5. Auto-stop timer at `maxAnswerSeconds`; reject results under 500 ms.
6. On `document.visibilitychange → hidden` while recording: call `stop()` and surface the result to the state machine (the OS may have silenced the mic anyway).
7. Request a screen **wake lock** on `start()` (progressive enhancement; ignore failure); release on `stop()`/`cancel()`.

### 7.6 Server STT fallback (`POST /api/sessions/{id}/transcribe`)

```ts
// shared/lib/stt/provider.ts
export interface SttProvider {
  transcribe(input: { audio: ArrayBuffer; mime: string; locale: string; signal?: AbortSignal })
    : Promise<{ text: string; confidence: number | null }>;
}
```

Route steps: authenticate by cookie → rate-limit (e.g. 10/min/session) → require `audioPath` to start with `${interviewId}/${sessionId}/` → download the object with the secret client (≤ 10 MiB) → `provider.transcribe` (20 s timeout) → if the question is binary, run `classifyBinary` → return `{ transcript, confidence, polarity }`. It **does not persist**; the commit does. Route file declares `export const runtime = 'nodejs'; export const maxDuration = 30;` literally.

### 7.7 Voice Lab (`/lab/voice`, Phase 0)

A dev-only page (gated by `NEXT_PUBLIC_ENABLE_VOICE_LAB`) that, on a real phone, runs and records:

| # | Probe | Records |
|---|---|---|
| 1 | Capabilities | `detectCapabilities()` + UA string |
| 2 | Permission flow | state transitions, errors |
| 3 | Recorder only, 5 s | mime, size, playable? |
| 4 | Web Speech only, 5 s | transcript, errors, restarts |
| 5 | **Concurrent**, 5 s | recorder OK? speech OK? `voicedMs` vs `resultCount`; start-order A (recorder first) and B (speech first) |
| 6 | Verdict | recommended strategy for this device |

Each run exports JSON (copy button) for `docs/device-matrix.md`. **Script:** read the same 10 Indonesian prompts on every device: a full name, a phone number spoken digit by digit, "pernah", "belum pernah", a sentence mixing English ("saya cek di Google dan Instagram"), a long 40-second answer, and the same with background noise. **Device set:** Samsung, Xiaomi/Redmi, Oppo/Vivo on Chrome and Samsung Internet; iPhone on Safari and Chrome (iOS); in-app browsers (Instagram, TikTok, Facebook); desktop Chrome, Edge, Safari. Also run a small STT bake-off of the server providers on the recorded audio and compare word error rate.

---

## 8. API contract

All routes: JSON, `Content-Type: application/json`, `Origin` must equal `APP_ORIGIN`, Zod-validated, errors as `{ "error": { "code", "message", "details?" } }`. Respondent routes authenticate with the `vi_session` cookie (`httpOnly; Secure; SameSite=Lax; Path=/; Max-Age=7d`, value `<sessionId>.<secret>`, DB stores `HMAC(secret)` only).

| Method + path | Purpose | Request → Response | Notable errors |
|---|---|---|---|
| `POST /api/sessions` | Start session (needs consent) | `{ slug, consent: { version }, capability, metadata? }` → `{ sessionId }` + cookie | `interview_not_found`, `consent_required`, `rate_limited` |
| `GET /api/sessions/{id}` | Resume snapshot | → `{ definition, answers[], flow }` | `session_not_found`, `session_expired` |
| `POST /api/sessions/{id}/audio-upload` | Signed upload URL | `{ answerId, mime, sizeBytes }` → `{ path, token }` | `too_large`, `bad_mime` |
| `POST /api/sessions/{id}/transcribe` | Server STT | `{ answerId, audioPath, questionId }` → `{ transcript, confidence, polarity }` | `stt_failed`, `stt_timeout` |
| `POST /api/sessions/{id}/answers` | Commit (idempotent) | commit body → `{ nextQuestionId, complete, supersededQuestionIds }` | `invalid_path`, `polarity_required`, `session_closed` |
| `GET /api/sessions/{id}/review` | Review list | → `{ items: [{ questionId, prompt, transcript, polarity, audioUrl? }] }` | |
| `POST /api/sessions/{id}/complete` | Finish | → `{ ok: true }` | `incomplete_flow` |
| `POST /api/sessions/{id}/events` | Funnel events (`sendBeacon`-friendly) | `{ events: [{ type, payload, at }] }` (≤ 50) → `204` | |
| `GET /api/admin/export` | CSV or JSON | `?interviewId&format` (admin session) | `forbidden` |
| `DELETE /api/admin/sessions/{id}` | Erase | → `204` (audio objects deleted first) | `forbidden` |
| `GET /api/cron/retention` | Retention + orphans | `Authorization: Bearer $CRON_SECRET` | `unauthorized` |
| `GET /api/health` | Liveness | → `{ ok: true }` | |

```ts
// commit body (features/submit-answer, shared with the client via the slice's public API)
export const commitAnswerBody = z.strictObject({
  answerId: z.uuid(),
  questionId: z.string(),
  inputMethod: z.enum(['voice', 'tap', 'skip']),
  polarity: z.enum(['positive', 'negative']).nullable(),
  transcript: z.string().max(5000).nullable(),
  transcriptSource: z.enum(['web_speech', 'server_stt', 'none']),
  transcriptConfidence: z.number().min(0).max(1).nullable(),
  audio: z.strictObject({
    path: z.string(), mime: z.string(), durationMs: z.number().int().min(0), sizeBytes: z.number().int().min(0),
  }).nullable(),
  capture: z.strictObject({
    strategy: z.enum(['concurrent', 'audio_only', 'tap_only']), degradedReason: z.string().nullable(),
  }),
});
```

**Server commit use-case** (`features/submit-answer/api/commit-answer.server.ts`):

1. Load the session's pinned `definition` and active answers.
2. `deriveFlow` → reject if `questionId` is not on the current path (`invalid_path`).
3. Binary: use the tapped `polarity`, else `classifyBinary(transcript, lexicon)`; ambiguous → `polarity_required` (client shows the picker).
4. If `audio`, check the path prefix `${interviewId}/${sessionId}/${answerId}.` and that the object exists.
5. Build the candidate answers, compute `offPathAnswerIds`.
6. `rpc('commit_answer', …)`.
7. Return `deriveFlow(candidate)`'s `currentId` and `complete`.

---

## 9. Client flow and the outbox

```mermaid
sequenceDiagram
  participant U as Respondent (phone)
  participant C as Client (XState + outbox)
  participant S as Next.js route handlers
  participant ST as Supabase Storage
  participant DB as Postgres
  U->>C: tap mic, speak, Finish Answer
  C->>C: stop capture: audio blob + browser transcript (maybe)
  alt no usable browser transcript
    C->>S: POST audio-upload {answerId, mime, size}
    S-->>C: {path, token}
    C->>ST: uploadToSignedUrl(path, token, blob)
    C->>S: POST transcribe {answerId, audioPath}
    S->>ST: download audio (secret key)
    S-->>C: {transcript, polarity?}
  end
  C->>U: "Do you want to change your answer?"
  U->>C: "No, keep it"
  C->>C: enqueue in IndexedDB outbox (UI moves on)
  C->>ST: upload audio if not yet uploaded
  C->>S: POST answers {answerId, ...}
  S->>DB: rpc commit_answer(...)
  S-->>C: {nextQuestionId | complete}
```

**Outbox** (`features/submit-answer/model/outbox.ts`, `idb-keyval`)

| Aspect | Rule |
|---|---|
| Entry | `{ seq, sessionId, answerId, payload, audioBlob?, audioUploaded, status, attempts, createdAt }` |
| Status | `pending → uploading → committing → done` or `failed` (non-retryable) |
| Order | **FIFO per session**: one entry in flight at a time |
| Steps | (1) ensure audio uploaded (signed URL → `uploadToSignedUrl` with `Content-Type = baseMime(mime)`) → (2) commit |
| Retry | Network errors and 5xx: backoff `1s · 2^n` + jitter, cap 60 s. `online` and `visibilitychange → visible` trigger an immediate attempt |
| Non-retryable | `invalid_path`, `session_closed`, 4xx validation → `failed`, surfaced to the user with a clear message |
| UI | `useOutboxStatus()` → "Saving your answers… (2 left)". **Complete** is disabled until the queue is empty |
| Persistence | `navigator.storage.persist()` requested after consent (best effort). If IndexedDB is unavailable, fall back to an in-memory queue plus a `beforeunload` warning |
| Idempotency | `answerId` is created when recording starts; retries cannot duplicate |

---

## 10. UI blueprint

| Screen | Page (route) | Composed from | shadcn parts |
|---|---|---|---|
| Landing + consent | `pages/interview-landing` | `features/start-interview` | Card, Checkbox, Button |
| Mic primer / denied / unsupported | inside `record-answer` | `PermissionPrimer`, `PermissionDenied`, `UnsupportedBrowser` | Alert, Button |
| Question | `pages/interview-run` → `widgets/interview-stage` | `entities/question/QuestionCard`, `MicButton`, `interview-header` | Button, Progress |
| Recording drawer | `features/record-answer/ui/RecordingDrawer` | `Waveform`, `LiveCaption` | **Drawer**, Button |
| Confirm | `features/confirm-answer` (swaps drawer content) | | Card, Button |
| Polarity picker | `features/classify-binary-answer` | | Button ×2 |
| Review | `widgets/answer-review` | `features/edit-answer` | **Accordion**, Button, AlertDialog, Badge |
| Complete | `pages/interview-complete` | | Card |
| Admin | `pages/admin-*` | `widgets/admin-session-viewer` | Table, Tabs, Badge, Input, Select, DropdownMenu, Skeleton |

**Recording drawer (Base UI variant; verify prop names against the installed shadcn version):**

```tsx
<Drawer open={open} onOpenChange={guardAgainstClose} swipeDirection="down"
        showSwipeHandle modal disablePointerDismissal>
  <DrawerContent>
    <DrawerHeader>
      <DrawerTitle>{t('recording')}</DrawerTitle>        {/* visible label + SR title */}
      <DrawerDescription className="sr-only">{question.prompt}</DrawerDescription>
    </DrawerHeader>
    <RecordingIndicator elapsedMs={elapsedMs} />          {/* pulse dot (destructive token) + mm:ss */}
    <Waveform levels={levels} />                          {/* canvas; static if reduced motion */}
    <LiveCaption text={caption} />                        {/* aria-live="polite" */}
    <DrawerFooter className="pb-[max(1rem,env(safe-area-inset-bottom))]">
      <Button size="lg" className="h-14 w-full" onClick={onFinish}>{t('finishAnswer')}</Button>
      <Button variant="ghost" onClick={onCancel}>{t('cancel')}</Button>
    </DrawerFooter>
  </DrawerContent>
</Drawer>
```

- `guardAgainstClose` ignores close requests while `state === 'recording'`; swipe-down and outside taps must never discard audio. Cancel is explicit and asks for confirmation.
- On the Radix (vaul) variant the equivalents are `dismissible={false}` and `handleOnly`; the two Drawer APIs are **not interchangeable**, so pick one at init and do not mix.
- Mobile CSS: `min-h-dvh` (not `vh`), bottom padding with `env(safe-area-inset-bottom)`, buttons `h-12` minimum, `max-w-md` container, no hover-only affordances.
- Waveform: `<canvas>`, `devicePixelRatio`-aware, bars from `onLevel`; render one static bar set when `prefers-reduced-motion`.

---

## 11. Testing

| Level | Tool | What |
|---|---|---|
| Unit (pure) | Vitest | `schema`, `validate` (each rule V1–V10 with failing fixtures), `deriveFlow`, `offPathAnswerIds`, `shortestRemaining`, `classifyBinary` (Paradigm §5 table). Target ≥ 95% coverage in `entities/interview`. |
| Component | Vitest + Testing Library | `RecordingDrawer` states, `ConfirmAnswer`, `PolarityPicker`, `PermissionDenied`, `AnswerReview` (branch-change warning). Speech and media via fakes in `shared/testing`. |
| DB | pgTAP | RLS deny/allow, `commit_answer` semantics, unique-active index. |
| E2E | Playwright (Chromium, mobile viewport) | See list below. |
| Manual | Voice Lab on the device matrix | Phase 0, and again before each release that touches `shared/lib/voice`. |

**Playwright setup**

```ts
// playwright.config.ts (excerpt)
use: {
  ...devices['Pixel 7'],
  permissions: ['microphone'],
  launchOptions: { args: [
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    '--use-file-for-fake-audio-capture=tests/fixtures/audio/sample-id.wav',
  ]},
},
```
The fake device feeds the **recorder**. Web Speech cannot be driven this way, so with `NEXT_PUBLIC_E2E=1` the engine registry swaps in `FakeSpeechEngine` that emits scripted captions. The server STT provider is replaced by a stub.

**E2E scenarios:** (1) positive branch; (2) negative branch; (3) ambiguous speech → picker; (4) "Yes, change it" then re-record; (5) edit an earlier binary in Review → warning → superseded rows; (6) permission denied → recovery → granted; (7) offline answers sync on reconnect, no duplicates; (8) reload mid-interview resumes; (9) browser STT disabled → server STT fallback; (10) non-admin cannot reach admin data.

---

## 12. CI/CD and environments

| Environment | Frontend | Supabase | Notes |
|---|---|---|---|
| Local | `pnpm dev` | `supabase start` | Seeded by migrations + `interview:publish` |
| Preview (per PR) | Vercel preview (HTTPS, test on phones) | Staging project (or a Supabase preview branch) | Voice Lab enabled |
| Production | Vercel production | Production project | Voice Lab disabled; deploy gated on CI |

```yaml
# .github/workflows/ci.yml  (use the current major versions of these actions)
name: ci
on: [pull_request, push]
jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - run: pnpm typecheck
      - run: pnpm lint
      - run: pnpm lint:fsd
      - run: pnpm test
      - uses: supabase/setup-cli@v1
      - run: supabase start
      - run: pnpm db:lint
      - run: pnpm db:test
      - run: pnpm db:types && git diff --exit-code src/shared/api/supabase/database.types.ts
      - run: pnpm interview:validate
      - run: pnpm build
  e2e:
    needs: verify
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: pnpm }
      - run: pnpm install --frozen-lockfile && pnpm exec playwright install --with-deps chromium
      - uses: supabase/setup-cli@v1
      - run: supabase start
      - run: pnpm test:e2e
```

**Release steps (main branch):** CI green → `supabase link --project-ref $PROD_REF` and `supabase db push` (secrets: `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`) → Vercel deploys the app → `pnpm interview:publish` for changed JSON files → smoke test (`/api/health`, one scripted session).

---

## 13. Security and privacy checklist

- [ ] RLS enabled on every table; `anon` has **no** grants (pgTAP proves it).
- [ ] `SUPABASE_SECRET_KEY` only in `*.server.ts` files that import `server-only`; never `NEXT_PUBLIC_`; rotation runbook written.
- [ ] Respondent writes only via route handlers → `commit_answer`; no browser-to-table writes.
- [ ] Session cookie `httpOnly; Secure; SameSite=Lax`; DB stores only an HMAC of the token.
- [ ] `Origin` check on every POST/DELETE; Zod on all inputs; body size limits.
- [ ] Rate limits: `POST /api/sessions` per IP; uploads, transcribe, and commit per session.
- [ ] Audio bucket private; MIME allow-list; 10 MiB limit; signed download URLs ≤ 60 s.
- [ ] Admin: sign-up disabled; allowlist table; every admin page and route re-checks the user server-side; RLS enforces reads.
- [ ] Security headers incl. `Permissions-Policy: microphone=(self)`; CSP report-only then enforced.
- [ ] Consent stored with version and timestamp; browser-STT disclosure present.
- [ ] Retention cron live (Storage API deletes, then rows); orphan audio cleanup (> 24 h unreferenced).
- [ ] Logs and Sentry scrubbed: no transcripts, names, audio paths, or tokens.
- [ ] Legal review against UU No. 27/2022 (Indonesia PDP Law): controller, purpose, retention, data-subject requests, cross-border processing by STT providers.

---

## 14. Build order (milestones with exit criteria)

| # | Milestone | Key tasks | Done when |
|---|---|---|---|
| **M0** | Foundations | Scaffold; FSD folders + root `pages/`; shadcn (Base UI, Zinc); Geist; Supabase init; ESLint + Steiger; CI skeleton; `.env` parsing | `pnpm dev` shows a Zinc/Geist page; CI green |
| **M1** | **Voice Lab (Phase 0)** | `shared/lib/voice/*` (capabilities, permission, mime, recorder, level meter, Web Speech engine, capture session); `/lab/voice`; device matrix run; STT provider bake-off | `docs/device-matrix.md` filled; strategy per platform and STT provider decided |
| **M2** | Domain core | Zod schema; `validate`; `deriveFlow`; `offPathAnswerIds`; `shortestRemaining`; classifier + lexicons; `validate-interview` and JSON-Schema scripts | ≥ 95% coverage; sample JSON validates; all V-rules have failing fixtures |
| **M3** | Data layer | Migrations 1–4; pgTAP; type generation; publish script; session start + cookie; `load-version` | `db reset` is reproducible; pgTAP green; a published version can start a session |
| **M4** | Respondent UI | Landing + consent; primer/denied states; stage machine; MicButton; RecordingDrawer; ConfirmAnswer; PolarityPicker; QuestionCard; header + progress | Happy path works locally with fakes |
| **M5** | Server routes + reliability | audio-upload; transcribe; answers; review; complete; events; outbox; Review accordion + edit; E2E suite | All 10 E2E scenarios pass; airplane-mode test passes |
| **M6** | Admin and ops | Admin auth + proxy; lists; session detail + audio playback; export; delete; retention cron; Sentry | A reviewer can read and play everything; deletion removes audio |
| **M7** | Hardening and pilot | Rate limits; CSP; a11y audit (TalkBack + VoiceOver); Lighthouse; load test; runbooks; pilot with ~20 respondents | PRD §10 metrics measured; security checklist (§13) fully checked |

Milestones map to PRD phases: **M1 = Phase 0**, **M2 to M5 + basic M6 = Phase 1 (MVP)**, **rest of M6 and M7 = Phase 2**.

---

## 15. Definition of done (every PR)

- [ ] Types strict; no `any`; no new `@ts-ignore`.
- [ ] `pnpm lint`, `pnpm lint:fsd`, `pnpm typecheck`, `pnpm test` green.
- [ ] New behavior has a unit test; new SQL has a pgTAP test; user-visible flows have an E2E.
- [ ] No new import across same-layer slices or around a public API.
- [ ] Any schema change is a migration; `database.types.ts` regenerated.
- [ ] Touches voice code → Voice Lab re-run on at least one Android and one iPhone.
- [ ] Copy added in both `en` and `id` dictionaries; targets ≥ 48 px; keyboard and screen-reader pass on new screens.
- [ ] No transcript, audio path, or token appears in logs.
