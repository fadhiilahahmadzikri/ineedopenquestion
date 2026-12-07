# Paradigm: How We Think About the Voice Interview System

| | |
|---|---|
| **Version** | 1.0 · 2026-12-07 |
| **Reads with** | `01-PRD.md` (what and why) · `03-BLUEPRINT.md` (how to build) |
| **Purpose** | The mental model and the rules every contributor follows. When code and this document disagree, fix one of them in the same PR. |

---

## 1. The nine paradigms

| # | Paradigm | One-line rule |
|---|---|---|
| P1 | **Interview is data, not code** | Questions and branches live in versioned JSON. Code never names a business concept. |
| P2 | **Answers are facts; the path is derived** | We store answers. The route through the interview is always recomputed from them. |
| P3 | **Pure core, impure shell** | Flow engine and answer classifier are pure functions. Microphone, network, and storage sit behind adapters. |
| P4 | **Audio is evidence; transcript is a correctable derivative** | The recording is the ground truth. Text can be re-derived. |
| P5 | **Capability ladder** | Voice features degrade gracefully by device. Audio capture and a transcript are guaranteed; live caption is best-effort. |
| P6 | **Server is the authority; client is optimistic** | The server validates flow and writes data. The client moves forward immediately and syncs through an outbox. |
| P7 | **Immutability over mutation** | Interview versions are immutable. Answers are superseded, never overwritten. |
| P8 | **Mobile-first, one thing per screen** | Design for a thumb on a 360 px screen. Desktop is a by-product. |
| P9 | **Privacy by default** | Private storage, deny-by-default RLS, explicit consent, retention, and deletion. |

### P1 · Interview is data, not code

- The domain (clinic, HR, retail) appears **only** in JSON.
- Anything a future interview might vary (labels, locale, review style, max duration, consent text) is a **setting in JSON**, not an `if`.
- New question types are added by extending the schema and the engine, never by special-casing an interview.

### P2 · Answers are facts; the path is derived

- Store: *answer for question Q is X.* Do **not** store "current step", "history stack", or "next question".
- `deriveFlow(definition, activeAnswers)` returns the path and the current question. It is deterministic, so resume, edit, and review share one code path.
- Corollary: answers are keyed by **question id**, not by position. A question reached via different branches has the same meaning, so a shared downstream answer survives a branch change.

### P3 · Pure core, impure shell

```
 pure (no I/O, 100% unit-tested)          impure (adapters, tested with fakes)
 ───────────────────────────────          ─────────────────────────────────────
 entities/interview: schema, graph        shared/lib/voice: mic, recorder, Web Speech
   validation, deriveFlow, classifier     shared/api: Supabase, fetch
 progress estimation                      features/*/api: route clients and server use-cases
```

### P4 · Audio is evidence; transcript is a correctable derivative

- The audio blob is captured by `MediaRecorder` and uploaded as-is.
- Every transcript records its **source** (`web_speech` | `server_stt` | `none`) and **confidence**. A better STT later can re-process stored audio without asking anyone to re-answer.

### P5 · Capability ladder (graceful degradation)

| Rung | What the respondent gets | Used when |
|---|---|---|
| `concurrent` | Audio + live caption (Web Speech runs beside the recorder) | Browser lets both share the mic |
| `audio_only` | Audio + waveform; transcript from **server STT** after Finish (1–3 s "Transcribing…") | Mic contention, no Web Speech, or watchdog trip |
| `tap_only` | Binary questions answered by tapping | No microphone at all, or recognition ambiguous |

A session picks its rung per answer. A failure on one rung moves down, never to an error screen, and never loses audio.

### P6 · Server is the authority; client is optimistic

- The client may *show* the next question immediately (it runs the same pure engine), but the server **re-validates** every commit: right question, right polarity, right path.
- Writes use the Supabase **secret key** on the server only. `anon` has no table privileges.
- The client holds an **outbox** (IndexedDB). An answer is "done" for the UI when it is safely queued, and "done" for the system when the server acknowledges it.

### P7 · Immutability over mutation

- `interview_versions.definition` never changes after publish (trigger-enforced).
- Changing an answer inserts a new row and sets `superseded_at` on the old one. History is free and auditable.
- Sessions are pinned to a version, so authors can publish safely at any time.

### P8 · Mobile-first, one thing per screen

One question, one primary action. Large targets. No horizontal scrolling. No hover-dependent UI. Use `dvh` units and safe-area insets.

### P9 · Privacy by default

Private bucket, short-lived signed URLs, consent before recording, disclosure of browser speech processing, per-interview retention, deletion on request, no PII in logs.

---

## 2. Domain model

```mermaid
erDiagram
  INTERVIEWS ||--o{ INTERVIEW_VERSIONS : "has versions"
  INTERVIEW_VERSIONS ||--o{ INTERVIEW_SESSIONS : "pinned by"
  INTERVIEW_SESSIONS ||--o{ ANSWERS : contains
  INTERVIEW_SESSIONS ||--o{ SESSION_EVENTS : logs
  AUTH_USERS ||--o| APP_ADMINS : "allowlisted as"

  INTERVIEWS { uuid id PK; text slug UK; text title; enum status; uuid published_version_id FK }
  INTERVIEW_VERSIONS { uuid id PK; uuid interview_id FK; int version; jsonb definition; text checksum }
  INTERVIEW_SESSIONS { uuid id PK; uuid interview_version_id FK; enum status; text token_hash; text locale; timestamptz consented_at; jsonb capability }
  ANSWERS { uuid id PK; uuid session_id FK; text question_id; enum input_method; enum polarity; text transcript; enum transcript_source; text audio_path; timestamptz superseded_at }
  SESSION_EVENTS { bigint id PK; uuid session_id FK; text type; jsonb payload }
  APP_ADMINS { uuid user_id PK }
```

Audio bytes live in **Supabase Storage** (`interview-audio`, private). The `answers` row stores the **pointer** (`audio_path`) plus MIME, duration, and size. We deliberately do not store audio as `bytea` in Postgres (bloat, backups, slow reads).

---

## 3. Interview Definition Language (IDL) v1

### 3.1 Root

| Field | Type | Req | Notes |
|---|---|---|---|
| `schemaVersion` | `1` | ✔ | Literal. Enables future migrations. |
| `slug` | string `^[a-z0-9]+(-[a-z0-9]+)*$` | ✔ | URL id. |
| `title` | string | ✔ | Shown on landing. |
| `description` | string | | Shown on landing. |
| `locale` | BCP-47 (e.g. `id-ID`, `en-US`) | ✔ | Recognition language and UI strings. |
| `estimatedMinutes` | int | | Shown on landing. |
| `settings` | object | ✔ | See 3.2. |
| `start` | question id | ✔ | First question. |
| `questions` | array (≥ 2) | ✔ | Graph nodes. |

### 3.2 `settings`

| Field | Default | Meaning |
|---|---|---|
| `review.perAnswerConfirm` | `true` | Ask "Do you want to change your answer?" after each answer. |
| `review.finalReview` | `true` | Show the accordion review before submit. |
| `maxAnswerSeconds` | `90` | Auto-stop (range 10–300). |
| `retentionDays` | `365` | Retention job horizon. |
| `consent.version` / `title` / `body` | required | Consent copy. Version is stored with the session. |

### 3.3 Questions (discriminated by `type`)

| Common field | Notes |
|---|---|
| `id` | Unique string. Stable across versions where meaning is unchanged. |
| `prompt` | The question text. |
| `helper` | Optional hint under the prompt. |

| `type` | Extra fields |
|---|---|
| `open` | `next` (id) · `optional?` (bool, shows Skip) · `maxAnswerSeconds?` |
| `binary` | `positive` and `negative`, each `{ label, keywords?, next }`. `keywords` **extend** the locale default lexicon. Binary questions cannot be optional. |
| `end` | `title`, `message`. Terminal node. |

> **Extension point.** `binary` is the two-outcome special case of a future `choice` type (n branches, each with keywords). The flow engine looks up `next` through one function (`nextId`), so adding `choice` touches the schema, `nextId`, and the picker UI only.

### 3.4 Example (Indonesian respondents; English gloss below)

```json
{
  "schemaVersion": 1,
  "slug": "patient-journey",
  "title": "Bagaimana Anda mengenal kami?",
  "description": "Wawancara suara singkat, sekitar 3 menit.",
  "locale": "id-ID",
  "estimatedMinutes": 3,
  "settings": {
    "review": { "perAnswerConfirm": true, "finalReview": true },
    "maxAnswerSeconds": 90,
    "retentionDays": 365,
    "consent": {
      "version": "2026-12-01",
      "title": "Sebelum kita mulai",
      "body": "Suara Anda akan direkam dan diubah menjadi teks untuk memahami pengalaman Anda. Peramban Anda dapat mengirim suara ke layanan pengenalan suaranya (misalnya Google atau Apple) untuk menampilkan teks langsung. Hanya tim kami yang dapat mengakses rekaman."
    }
  },
  "start": "name",
  "questions": [
    {
      "id": "name",
      "type": "open",
      "prompt": "Boleh saya tahu nama Anda?",
      "helper": "Ketuk mikrofon lalu sebutkan nama lengkap Anda.",
      "next": "searched_online"
    },
    {
      "id": "searched_online",
      "type": "binary",
      "prompt": "Apakah Anda pernah mencari informasi tentang klinik ini di internet sebelum berobat?",
      "positive": { "label": "Ya, pernah", "keywords": ["pernah", "sudah pernah"], "next": "which_sources" },
      "negative": { "label": "Belum pernah", "keywords": ["belum pernah", "tidak pernah"], "next": "first_heard" }
    },
    {
      "id": "which_sources",
      "type": "open",
      "prompt": "Di mana Anda mencarinya? Misalnya Google, Instagram, atau ulasan pasien.",
      "next": "visit_reason"
    },
    {
      "id": "first_heard",
      "type": "open",
      "prompt": "Kalau begitu, dari mana Anda pertama kali mengetahui klinik ini?",
      "next": "visit_reason"
    },
    {
      "id": "visit_reason",
      "type": "open",
      "prompt": "Apa yang membuat Anda memutuskan untuk datang?",
      "optional": true,
      "next": "thanks"
    },
    { "id": "thanks", "type": "end", "title": "Terima kasih!", "message": "Jawaban Anda sudah tersimpan." }
  ]
}
```

| id | English gloss |
|---|---|
| `name` | May I know your name? |
| `searched_online` | Have you ever searched for information about this clinic online before seeking treatment? (positive: "Yes, I have" → `which_sources`; negative: "Not yet" → `first_heard`) |
| `which_sources` | Where did you look? For example Google, Instagram, or patient reviews. |
| `first_heard` | Then where did you first hear about this clinic? |
| `visit_reason` | What made you decide to visit? (optional) |

Both branches **converge** on `visit_reason`. This is intentional: it demonstrates P2 (a shared answer survives a branch change).

### 3.5 Validation rules (all enforced by `validateInterview`)

| # | Rule |
|---|---|
| V1 | Passes the Zod schema (strict objects; unknown keys are errors). |
| V2 | Question ids are unique. |
| V3 | `start` and every `next` reference an existing id. |
| V4 | The graph is a **DAG** (no cycles). Loops are out of scope for v1. |
| V5 | Every question is reachable from `start` (unreachable nodes are errors, not warnings). |
| V6 | Every path terminates at an `end` node (no dead ends). |
| V7 | `binary` has both branches; the two `next` values may be equal, but a warning is emitted (the question has no effect on flow). |
| V8 | A keyword may not appear in both polarities of the same question. |
| V9 | `binary` is not `optional`. |
| V10 | `locale` is a known tag (`id-ID`, `en-US` in v1). |

Errors carry a **JSON pointer and the question id**, e.g. `questions[2].negative.next → "first_hear" does not exist (did you mean "first_heard"?)`.

---

## 4. Flow engine (pure)

```
deriveFlow(def, activeAnswers) → { path: string[], currentId: string, complete: boolean }
nextId(question, answer)       → string
offPathAnswerIds(def, answers) → string[]       // active answers not on the derived path
shortestRemaining(def, fromId) → number         // BFS to nearest `end`, for the progress bar
```

**Algorithm.** Start at `def.start`. At each node: push to `path`. If it is an `end` node, the flow is complete. If there is no active answer for the node, it is the current question. Otherwise compute `nextId` and continue.

**Editing an earlier answer** (the only subtle operation):

1. Build `candidate = activeAnswers` with the edited answer replaced.
2. `deriveFlow(def, candidate)` → new path.
3. `offPathAnswerIds(def, candidate)` → answers to supersede with reason `branch_changed`.
4. Show the user "Changing this will replace N later answers" if N > 0.
5. Server recomputes steps 1–3 independently and calls `commit_answer` in one transaction.

```
Before:  name ─► searched_online[+] ─► which_sources ─► visit_reason ─► thanks
Edit searched_online → negative
After:   name ─► searched_online[–] ─► first_heard (unanswered → current)
         which_sources answer      → superseded (branch_changed)
         visit_reason answer       → kept (still on the new path, shared node)
```

### Progress with unknown length

`progress = answeredOnPath / (answeredOnPath + shortestRemaining(current))`. It may move slightly when a branch is chosen; that is acceptable and honest.

---

## 5. Binary answer classification (pure, rule-based)

**Why rules, not an LLM:** deterministic, free, offline-capable, auditable, and fast. An LLM classifier can be an optional Phase 3 adapter behind the same function signature.

```
classifyBinary(transcript, lexicon) →
  { kind: 'match', polarity, matched[] } | { kind: 'ambiguous', reason: 'no_match' | 'conflict' }
```

**Steps**

1. **Normalize:** lowercase, curly → straight apostrophes, strip punctuation, collapse spaces.
2. **Find phrases**, longest first, non-overlapping, token-bounded, from the merged lexicon (locale defaults + the question's `keywords`).
3. **Negator merge:** a single-token negator (`tidak`, `belum`, `bukan`, `no`, `not`…) directly before a positive hit forms one **negative** hit ("belum pernah" → negative even if only "pernah" was supplied as a positive keyword).
4. **Decide:** only positive hits → positive. Only negative → negative. **Both → ambiguous (conflict). None → ambiguous (no_match).**
5. Ambiguous → the UI shows two buttons. We never guess.

**Default lexicons (extendable per question)**

| Locale | Positive | Negative | Negators |
|---|---|---|---|
| `id-ID` | ya, iya, yap, betul, benar, tentu, boleh, sudah, ada, oke, setuju | tidak, tak, nggak, enggak, gak, ga, bukan, belum, tidak ada | tidak, tak, nggak, enggak, gak, ga, bukan, belum |
| `en-US` | yes, yeah, yep, sure, correct, of course, i do, i have, i did, i am, absolutely | no, nope, nah, never, not, i do not, i don't, i have not, i haven't, i did not, i didn't, not really | no, not, never, don't, haven't, didn't, isn't |

**Test table (each row is a unit test)**

| Transcript | Locale | Expected |
|---|---|---|
| "pernah" (with question keyword) | id-ID | positive |
| "iya, saya pernah cari di Google" | id-ID | positive |
| "belum pernah" | id-ID | negative |
| "tidak pernah sama sekali" | id-ID | negative |
| "pernah tapi tidak yakin" | id-ID | **ambiguous (conflict)** |
| "hmm gimana ya" (a hedge, not an answer) | id-ID | positive (**known limitation**: "ya" matches; the confirm step catches it) |
| "yes I have" | en-US | positive |
| "I have not" | en-US | negative |
| "" or noise | any | ambiguous (no_match) |

> The "hmm gimana ya" row is a known limitation of keyword rules. The per-answer confirm step ("We understood: Yes ✓") is the safety net, which is another reason to keep `perAnswerConfirm` on for binary questions.

---

## 6. Answer lifecycle (UI state machine)

One question's journey, modelled as an explicit state machine (XState). Impossible states are unrepresentable.

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> CheckingMic: tap mic
  CheckingMic --> Primer: permission prompt/unknown
  CheckingMic --> Denied: permission denied
  CheckingMic --> Recording: permission granted
  Primer --> Requesting: tap "Allow microphone"
  Requesting --> Recording: stream granted
  Requesting --> Denied: refused / no device / busy
  Recording --> Finalizing: Finish, max time, or page hidden
  Recording --> Idle: Cancel (confirmed)
  Finalizing --> Transcribing: no usable browser transcript
  Finalizing --> Classifying: transcript ready
  Transcribing --> Classifying: server transcript ready
  Classifying --> PickPolarity: binary and ambiguous
  Classifying --> Confirming: open, or binary matched
  PickPolarity --> Confirming: user taps a choice
  Confirming --> Idle: "Yes, change it" (draft discarded)
  Confirming --> Committing: "No, keep it"
  Committing --> [*]: next question / review
```

- If `perAnswerConfirm` is `false`, `Classifying`/`PickPolarity` go straight to `Committing`.
- A page-hidden event during `Recording` goes to `Finalizing` (the OS may stop the mic anyway).
- Context holds: `answerId` (UUID created at record start), `blob`, `mime`, `durationMs`, `transcript`, `transcriptSource`, `confidence`, `polarity`, `degraded?`.

**Composition rule:** `features/*` never import each other. The widget `interview-stage` composes `record-answer`, `classify-binary-answer`, `confirm-answer`, and `submit-answer` into this machine.

---

## 7. Voice paradigm

### 7.1 Ports and adapters

```
 ┌──────────────────── CaptureSession (orchestrator + watchdog) ────────────────────┐
 │ consumer 1: getUserMedia stream ─┬─► MediaRecorder ──► audio Blob   (always)      │
 │                                  └─► AnalyserNode  ──► level[]  (waveform)        │
 │ consumer 2: browser's own mic capture ─► WebSpeechEngine ─► live caption (best-effort)
 └───────────────────────────────────────────────────────────────────────────────────┘
 Web Speech cannot be fed a stream; it opens the mic itself. On many mobile browsers the
 two consumers compete, which is why consumer 2 is optional and watched (section 7.4).

 after Finish:  browser transcript usable? ──yes──► use it       (source = web_speech)
                                           └─no───► upload audio ► server STT (source = server_stt)
```

| Port | Adapters |
|---|---|
| `SpeechEngine` (live caption) | `WebSpeechEngine` (browser). Future: `StreamingSttEngine`. Test: `FakeSpeechEngine`. |
| `AudioRecorder` | `MediaRecorderAdapter` |
| `SttProvider` (server) | Provider chosen in Phase 0 (`openai` / `google` / `deepgram` / …) behind one interface |

Engines are resolved through a small **registry** so E2E tests can swap in fakes (Chromium's fake audio device cannot drive Google's cloud recognizer).

### 7.2 Microphone permission state machine

```
unknown ─► (insecure | unsupported)                    # terminal, explain
unknown ─► prompt ─► (tap Allow) ─► granted | denied
granted ─► busy | no-device                            # runtime failures
denied  ─► shows recovery steps; re-check on visibilitychange (user may have changed settings)
```

Rules:

1. **Never prompt on page load.** Prompt only from a user tap, after the primer. (iOS requires a gesture.)
2. `navigator.permissions.query({ name: 'microphone' })` may throw or be unavailable (older Safari). Treat a throw as `unknown` and rely on `getUserMedia` errors.
3. Map errors: `NotAllowedError`/`SecurityError` → `denied`; `NotFoundError`/`OverconstrainedError` → `no-device`; `NotReadableError`/`AbortError` → `busy` (another app is using the mic).
4. The site must be served over **HTTPS** (localhost excepted).
5. The `Permissions-Policy` response header must allow the microphone for this origin (`microphone=(self)`). A blocking policy surfaces as a permission denial that the user cannot fix.
6. Recovery copy is **browser-specific** (Chrome Android: lock icon → Permissions → Microphone; Safari iOS: `aA` → Website Settings → Microphone; Samsung Internet: lock icon → Permissions).

### 7.3 Web Speech rules for Indonesian

| Setting | Value | Why |
|---|---|---|
| `lang` | Interview `locale` (default `id-ID`) | Recognition language comes from the interview JSON, never hardcoded. |
| `interimResults` | `true` | Live caption. |
| `continuous` | `true` | Multi-sentence answers. |
| `maxAlternatives` | `1` | Keep it simple. |
| Result handling | **Rebuild the full text from `event.results` on every event** | Immune to duplicated or repeated results seen on some Android builds. |
| Restart | Recreate a **new** recognizer in `onend` while the user has not tapped Finish (≤ 20 restarts, 150 ms delay) | Browsers end recognition after silence or time limits. Reusing a dead instance throws `InvalidStateError`. |
| Text across restarts | Keep a `committed` buffer from earlier instances | A restart resets `event.results`. |

**Error codes → behavior**

| `SpeechRecognitionErrorEvent.error` | Meaning | Behavior |
|---|---|---|
| `no-speech` | Silence | Non-fatal; restart; the 8 s hint (FR-308) handles UX. |
| `aborted` | We stopped it | Ignore. |
| `audio-capture` | No mic or mic taken | Degrade to `audio_only` (may be contention). |
| `not-allowed` | Permission denied | Permission flow. |
| `service-not-allowed` | Speech service disabled (e.g. iOS Siri & Dictation off, or policy) | Degrade to `audio_only`; show a one-time tip on iOS. |
| `network` | Cloud recognizer unreachable | Degrade to `audio_only` + server STT. |
| `language-not-supported` | `lang` unsupported | Degrade; log (`capability.lang_unsupported`). |
| `bad-grammar` | n/a | Ignore. |

### 7.4 Watchdog and degrade reasons

While recording, the level meter classifies each frame as *voiced* when RMS exceeds a tunable threshold.

```
if voicedMs ≥ 2500 and recognitionResultCount === 0 → degrade('no_recognition_results')
if recognition onerror in {audio-capture, service-not-allowed, network, language-not-supported} → degrade(<code>)
```

`degrade(reason)` stops the recognizer, **keeps recording**, shows "Listening… we'll write it down after you finish", and sets `capture.strategy = 'audio_only'` on the answer. The reason is logged as an event. This is how the product stays correct whichever way mobile browsers behave (PRD §9).

### 7.5 Audio rules

| Rule | Value |
|---|---|
| Recorder MIME | First supported of `audio/webm;codecs=opus`, `audio/webm`, `audio/mp4;codecs=mp4a.40.2`, `audio/mp4`, `audio/ogg;codecs=opus`. Else browser default. |
| Bitrate | `audioBitsPerSecond: 32000` (speech). Some browsers ignore it. |
| Upload `Content-Type` | The MIME **without** the `;codecs=` parameter (bucket allow-lists compare the base type). Store the full MIME in `audio_mime`. |
| Size cap | Bucket limit 10 MiB; app cap from `maxAnswerSeconds`. |
| Min duration | < 500 ms is discarded ("We didn't hear anything"). |
| Constraints | `echoCancellation`, `noiseSuppression`, `autoGainControl` = `true`. |
| Waveform | `AnalyserNode` on the same stream; draw on `<canvas>`; throttle to display refresh; static when `prefers-reduced-motion`. |
| Lifecycle | Stop all tracks (`track.stop()`) on finish and cancel so the OS mic indicator turns off. |

### 7.6 Disclosure

Browser STT is performed by the browser vendor's service (Chrome streams audio to Google). It is **not** under our control. We disclose it in consent (FR-702) and offer server STT as the controlled alternative.

---

## 8. Data and persistence paradigm

| Topic | Rule |
|---|---|
| **Write path** | Browser → Next.js route handler → `commit_answer()` RPC (secret key). Never browser → table. |
| **Read path (staff)** | Server Components with the admin's own session; **RLS** enforces `is_admin()`. |
| **Read path (respondent)** | Server route returns only that session's data, authenticated by an opaque cookie. |
| **Respondent auth** | Random 32-byte token in an `httpOnly`, `Secure`, `SameSite=Lax` cookie; DB stores only a hash (HMAC with a server pepper). |
| **Transactions** | `commit_answer` locks the session row (`FOR UPDATE`), is idempotent on `answers.id`, supersedes replaced and off-path answers, inserts the new answer, all in one transaction. |
| **Idempotency** | `answers.id` is a client-generated UUID created at record start. Retries are harmless. |
| **Ordering** | The client outbox is FIFO per session; the row lock backs it up. |
| **Storage layout** | `interview-audio/{interview_id}/{session_id}/{answer_id}.{ext}`. |
| **Upload** | Server issues a **signed upload URL** (path pinned to the session). The browser uploads directly to Storage. |
| **Orphans** | Re-recording creates a new `answer_id` and file. A nightly job deletes objects not referenced by any answer and older than 24 h. |
| **Deletion** | Always through the **Storage API** (never `DELETE FROM storage.objects`, which can leave the underlying file behind), then rows. |
| **Retention** | Per-interview `retentionDays`, enforced by a scheduled route (Vercel Cron). |
| **Migrations** | Only through `supabase/migrations/*.sql`. No dashboard-only changes. |
| **Types** | Generated with `supabase gen types` and committed. |

---

## 9. Architecture paradigm: Feature-Sliced Design on Next.js

### 9.1 Layers (imports flow downward only)

| Layer | May import from | Lives here in this project |
|---|---|---|
| `app` (FSD) | everything below | Providers, root layouts, fonts, global CSS, **route-handler implementations** (`src/app/api-routes`) |
| `pages` | widgets, features, entities, shared | Route-level screens |
| `widgets` | features, entities, shared | Composed blocks: `interview-stage`, `answer-review`, `admin-session-viewer` |
| `features` | entities, shared | One user action each: `record-answer`, `confirm-answer`, `submit-answer`, … |
| `entities` | shared | Domain concepts: `interview` (schema, flow, classifier), `session`, `answer`, `question` |
| `shared` | (nothing) | `ui` (shadcn), `lib` (voice, crypto, logger), `api` (Supabase clients), `config`, `i18n` |

**Hard rules**

1. **Never import upward.** Same-layer slices **never import each other** (e.g. `features/record-answer` ↛ `features/confirm-answer`). Compose in a widget or page.
2. Import a slice **only through its public API** (`index.ts`). No deep imports (`@/features/x/ui/Y`).
3. A slice that has server-only code exposes a **second entry** `server.ts` (imports `server-only`). `index.ts` is always client-safe.
4. Segments inside a slice: `ui/`, `model/` (state, machines, pure logic), `api/` (I/O), `lib/` (helpers), `config/`.
5. Enforced by **Steiger** (`pnpm lint:fsd`) plus an ESLint `no-restricted-imports` rule for deep imports. CI fails on violations.

### 9.2 Next.js mapping

| Next.js | FSD |
|---|---|
| `app/**/page.tsx` at the **repo root** | A one-line re-export from `src/pages/<name>` |
| `app/**/route.ts` at the repo root | Re-exports handlers from `src/app/api-routes/**` |
| Empty root `pages/` with a README | Stops Next.js from treating `src/pages` (the FSD layer) as the Pages Router |
| `proxy.ts` / `instrumentation.ts` at the repo root | Must stay at the root |

Route-segment config (`runtime`, `maxDuration`, `dynamic`) must be **literal exports in the `route.ts` file**; handlers can still be re-exported.

### 9.3 React conventions

- **Server Components by default.** `'use client'` only at feature leaves that need hooks, the microphone, or browser APIs.
- **Server state** (session snapshot, review list) via TanStack Query. **Flow state** via XState. **No global store** unless a second consumer appears.
- Props explicit and typed. No `any`. No `@ts-ignore` without a linked reason.
- Handlers defined outside JSX (`useCallback`) when passed to memoized children.
- Prefer composition over boolean flags (`variant` unions, compound components).
- Anything over ~300 lines or 10 props is a smell; split by responsibility.
- Co-locate tests, types, and styles with the component.

### 9.4 Errors and boundaries

- Domain functions return `Result<T, E>` for expected failures; throw only for bugs.
- Route handlers return a **problem shape** `{ error: { code, message, details? } }` with stable `code`s (`session_closed`, `invalid_path`, `rate_limited`, …).
- Zod validates **every** boundary: route inputs, route outputs consumed by the client, env, and interview JSON.
- Logs carry a request id; they never contain transcripts, names, or storage paths.

### 9.5 Naming

Folders `kebab-case`. Components `PascalCase.tsx`. Hooks `useThing.ts`. Pure modules `camelCase.ts`. Server-only files `*.server.ts`. Tests `*.test.ts(x)` beside the source. DB: `snake_case`, plural tables, enums as Postgres types.

---

## 10. UX paradigm

### 10.1 Principles

1. **One thing per screen.** One question, one primary action.
2. **Plain words.** No "transcription", "microphone permission", or "session" in respondent copy. Say "your answer", "use your microphone", "your interview".
3. **Big and obvious.** Targets ≥ 48 px; the primary button is full-width.
4. **Always reversible.** Every answer can be changed; Cancel never destroys data without confirmation.
5. **Never blame the user.** "We didn't hear anything. Please try again." not "Invalid input."
6. **Show state clearly.** Recording is unmistakable (pulse dot, timer, moving waveform).
7. **Respect attention.** No auto-playing sound, no gratuitous motion.

### 10.2 Visual system

| Token | Decision |
|---|---|
| Component kit | **shadcn/ui**, **Zinc** base color, CSS variables, Lucide icons |
| Primitives | **Base UI** variant (default for new shadcn projects since July 2026). Its Drawer replaces the old vaul-based one. |
| Font | **Geist Sans** (via the `geist` package); Geist Mono for timers |
| Radius | shadcn default scale; drawer top corners `rounded-t-2xl` |
| Recording color | The theme's `destructive` token for the pulse dot only |
| Theme | Light in MVP; tokens already support `.dark` |
| Layout | Single column, `max-w-md` centered on larger screens; `min-h-dvh`; bottom action area honors `env(safe-area-inset-bottom)` |
| Viewport | `width=device-width, initial-scale=1, viewport-fit=cover`. Do **not** disable zoom. |

### 10.3 Copy (defaults; override per interview via locale)

| Key | `en` | `id` |
|---|---|---|
| `start` | Start | Mulai |
| `tapToAnswer` | Tap to answer | Ketuk untuk menjawab |
| `recording` | Recording | Merekam |
| `finishAnswer` | Finish Answer | Selesai Menjawab |
| `cancel` | Cancel | Batal |
| `weHeard` | We heard: | Kami mendengar: |
| `confirmTitle` | Do you want to change your answer? | Apakah Anda ingin mengubah jawaban? |
| `keepIt` | No, keep it | Tidak, simpan |
| `changeIt` | Yes, change it | Ya, ubah |
| `allowMic` | Allow microphone | Izinkan mikrofon |
| `nothingHeard` | We didn't hear anything. Please try again. | Kami tidak mendengar apa pun. Silakan coba lagi. |
| `speakCloser` | Please speak closer to your phone. | Silakan bicara lebih dekat ke ponsel. |
| `transcribing` | Writing down your answer… | Menuliskan jawaban Anda… |
| `saving` | Saving your answers… | Menyimpan jawaban Anda… |

### 10.4 Accessibility specifics

- Mic button: `<button>` with a text label, not icon-only; state conveyed by text, not color alone.
- Caption region: `aria-live="polite"`, `aria-atomic="false"`.
- Drawer: focus trapped, focus returns to the mic button on close, labelled title.
- Timer announces only at 30 s and at the limit, not every second.
- `lang` is set on the interview container (`id` / `en`) so screen readers pronounce correctly.
- Optional haptic tick (`navigator.vibrate(10)`) on start and stop where supported.

---

## 11. Decision log (ADR summary)

| # | Decision | Alternatives rejected | Reason |
|---|---|---|---|
| 1 | FSD with **root `app/`** + `src/` layers + **empty root `pages/`** | Renaming the FSD layer; flat `src/app` | Matches official FSD-for-Next guidance; keeps FSD vocabulary intact |
| 2 | **Server-mediated writes** with the secret key; RLS deny for `anon` | Supabase anonymous sign-in + client-side inserts | Flow integrity (server re-validates the path), idempotent RPC, smaller attack surface |
| 3 | Audio in **private Storage**, pointer in Postgres | `bytea` in Postgres; public bucket | Cost, performance, privacy |
| 4 | **MediaRecorder is the audio source of truth**; Web Speech is best-effort; **server STT fallback** | Web Speech only | Mobile mic contention; guarantees audio and transcript |
| 5 | **Immutable versions** + **superseded answers** | In-place edits | Reproducibility, audit, safe publishing |
| 6 | **Path derived** from answers | Stored "current step" | One code path for resume, edit, and review; no drift |
| 7 | **Rule-based** binary classification + tap fallback | LLM classifier in MVP | Determinism, cost, offline; LLM can plug in later |
| 8 | **Base UI** shadcn variant | Radix variant | Current default and where the Drawer is maintained; Radix remains an `-b radix` option |
| 9 | **XState** for the answer lifecycle; **TanStack Query** for server state | Ad-hoc `useState` | Async mic/STT/upload side effects need explicit states |
| 10 | **Signed direct upload** to Storage | Proxy audio through Next.js | Avoids request-body limits; lower latency and cost |
| 11 | Retention via **scheduled route calling the Storage API** | SQL delete on `storage.objects` | SQL deletion can orphan underlying files |
| 12 | Interview JSON in git (`/interviews`), **published as versions** to the DB | DB-only authoring | Review via PRs; reproducible seeding |

---

## 12. Do and don't

| Do | Don't |
|---|---|
| Add behavior by extending the JSON schema and engine | Add `if (interview.slug === 'clinic')` anywhere |
| Compute the path from answers | Store "current question" in a column |
| Commit via the RPC with a client-generated `answer_id` | Insert into `answers` directly from a route |
| Keep audio even when the transcript is wrong | Overwrite or delete audio when the user re-answers (supersede it) |
| Degrade a rung and continue | Show a dead-end error for a voice failure |
| Prompt for the mic from a tap, after the primer | Prompt on page load |
| Re-derive the full caption from `event.results` | Append interim text blindly |
| Strip `;codecs=` for upload `Content-Type` | Upload with the raw recorder MIME |
| Import slices through `index.ts` | Reach into another slice's folders |
| Treat `proxy.ts` as a convenience, then **re-check authorization** in server code and RLS | Rely on the proxy alone for admin security |
