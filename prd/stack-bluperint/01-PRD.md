# PRD: Voice Interview System (nama project kita adalah open-question)

| | |
|---|---|
| **Codename** | `voice-interview` |
| **Version** | 1.0 (ready for Phase 0 spike) |
| **Date** | 2026-12-07 |
| **Companion docs** | `02-PARADIGM.md` (how we think and design) · `03-BLUEPRINT.md` (how we build) |

> **Input note.** This PRD is derived from the written concept. The Excalidraw sketch was not part of the input, so the screen layouts in section 6 are inferred from the text. If the sketch differs, the sketch wins for layout; everything else here still holds.

---

## 1. Summary

A **mobile-first web app that runs an interview entirely by voice**. Think "Google Forms, but you talk". The respondent sees one question at a time, taps a microphone, and speaks. The system shows a live text caption, keeps the **original audio**, produces a **transcript**, and moves to the next question. Binary questions (yes/no, have/haven't, true/false) **branch the interview** to different follow-ups.

The system is **domain-agnostic**. Questions, branches, labels, and settings come from a **JSON file**. A clinic survey, a customer-feedback call, and a job pre-screen all run on the same code.

Everything (audio, transcript, metadata) is stored in **Supabase** (audio files in private Storage, pointers and text in Postgres) with a production-grade security and privacy posture.

### Problem

- Typing long answers on a phone is slow and excludes people with low literacy or low digital confidence.
- Video-call tools (Zoom, Meet) are heavy, need scheduling, and are unnecessary for a structured interview.
- Existing form tools have no voice-first flow, no branching by spoken answer, and no audio evidence.

### Vision

> A respondent of any technical background can finish a branching interview on their phone in a few minutes, just by talking, and the organization receives clean transcripts plus the original recordings.

---

## 2. Goals and non-goals

### Goals

| ID | Goal |
|---|---|
| G1 | **Reusable**: a new interview is a new JSON file. No code change. |
| G2 | **Voice-only answering** with a live caption where the device supports it. A transcript is *always* produced. |
| G3 | **Branching** driven by binary (two-outcome) answers. |
| G4 | **Family-friendly mobile UX**: one thing per screen, large targets, plain words. |
| G5 | **Reliable persistence**: no answer or recording is lost on flaky mobile networks. |
| G6 | **Production-grade**: secure, private by default, observable, tested, maintainable by a small team. |

### Non-goals (MVP)

Video or live human interviewer · typed answers · AI-generated follow-up questions · sentiment or emotion analysis · speaker diarization · multi-organization tenancy · native apps · desktop-optimized layout · payments.

---

## 3. Users

| Persona | Description | Needs |
|---|---|---|
| **Respondent** (primary) | A patient, customer, or applicant on an Android or iPhone, often over mobile data, possibly in a noisy room. Speaks Indonesian (`id-ID`), sometimes mixing English words. Low to medium digital skill. | Obvious next step, forgiving of mistakes, no jargon, trust that recording is explained. |
| **Interview author** | Writes and versions the JSON. | Fast validation feedback, safe publishing, no breaking in-flight sessions. |
| **Reviewer / admin** | Reads transcripts, listens to audio, exports data. | Reliable data, quick playback, export, ability to delete on request. |

---

## 4. Glossary

| Term | Meaning |
|---|---|
| **Interview** | A named, reusable questionnaire (identified by a `slug`). |
| **Version** | An immutable published snapshot of an interview's JSON. Sessions are pinned to one version. |
| **Question** | A node in the interview graph. Types: `open`, `binary`, `end`. |
| **Branch** | The `next` target chosen by a binary answer (`positive` or `negative`). |
| **Session** | One respondent's run through one interview version. |
| **Answer** | The respondent's response to one question: audio + transcript + metadata. |
| **Attempt** | A previous version of an answer that was replaced. Kept, never overwritten. |
| **Path** | The ordered questions a session actually travels. Derived from answers, never stored. |

---

## 5. Core user journey

1. Respondent opens the interview link (often from a message). Sees the title, what to expect, and a **consent** notice. Taps **Start**.
2. On the first voice interaction, a friendly **microphone primer** explains why access is needed. They tap **Allow microphone**; the browser prompt appears.
3. **Question screen**: the question and a big microphone button.
4. They tap the mic. A **bottom drawer** rises: drag handle, waveform, live caption, timer, **Finish Answer**.
5. They tap **Finish Answer**. The drawer shows what was heard and asks: *"Do you want to change your answer?"* → **No, keep it** / **Yes, change it**.
6. For a **binary** question the system decides positive or negative from the words spoken. If it cannot tell, it shows two big buttons so the respondent chooses. It never guesses.
7. The answer is saved; the next question is chosen by the flow (fixed `next`, or the binary branch).
8. At the end (when enabled in JSON), a **Review** screen lists all answers in an accordion; any item can be re-recorded.
9. **Submit** → thank-you screen.

---

## 6. Screens (mobile, about 360 × 740)

### S2: Question

```
┌──────────────────────────┐
│ ‹ Exit        Question 2 │
│ ▓▓▓▓▓▓▓░░░░░░░░░░░░░░░░░ │
│                          │
│   Have you ever searched │
│   for information about  │
│   the clinic online?     │
│                          │
│   Tap the microphone     │
│   and answer in your     │
│   own words.             │
│                          │
│          ╭───────╮       │
│          │ MIC   │       │
│          ╰───────╯       │
│        Tap to answer     │
└──────────────────────────┘
```

### S3: Recording drawer (non-dismissible by outside tap)

```
┌──────────────────────────┐
│  (question, dimmed)      │
├──────────────────────────┤
│          ━━━━            │  ← drag handle
│  ● Recording      0:07   │
│  ▁▂▅▇▅▂▁▂▄▆▃▁▂▅▇▃▂▁▁▂▃   │  ← live waveform
│  "Iya, saya pernah cari  │  ← live caption
│   di Google"             │
│  ┌────────────────────┐  │
│  │   Finish Answer    │  │
│  └────────────────────┘  │
│        Cancel            │
└──────────────────────────┘
```

### S4: Confirm (same drawer, content swaps)

```
┌──────────────────────────┐
│          ━━━━            │
│  We heard:               │
│  ┌────────────────────┐  │
│  │ Iya, saya pernah   │  │
│  │ cari di Google     │  │
│  └────────────────────┘  │
│  Understood as: Yes ✓    │  ← binary only
│                          │
│  Do you want to change   │
│  your answer?            │
│  [    No, keep it     ]  │  ← primary
│  [   Yes, change it   ]  │  ← secondary
└──────────────────────────┘
```

### S5: Binary fallback (only when ambiguous or unsupported)

Two full-width buttons using the labels from JSON (e.g. **"Yes, I have"** / **"No, I have not"**).

### S6: Review (accordion)

```
┌──────────────────────────┐
│ Check your answers       │
│ ▸ 1. May I know your name│
│      Budi Santoso        │
│ ▾ 2. Have you ever sear… │
│      Yes, I have         │
│      "Iya, pernah…"      │
│      [ ▶ Play ] [Change] │
│ ▸ 3. Where did you look? │
│ ┌──────────────────────┐ │
│ │    Submit answers    │ │
│ └──────────────────────┘ │
└──────────────────────────┘
```

### Other states (all required)

Landing + consent · microphone primer · permission denied (with per-browser recovery steps) · unsupported or in-app browser ("open in Chrome/Safari") · offline / "Saving…" · upload retry · session expired · thank-you.

---

## 7. Functional requirements

Priority: **M** = must (MVP), **S** = should (MVP if capacity, otherwise Phase 2), **C** = could.

### 7.1 Interview definition

| ID | Requirement | Pri | Acceptance |
|---|---|---|---|
| FR-101 | Interviews are defined by JSON conforming to the Interview Definition Language v1 (Paradigm §4). | M | A sample JSON runs end to end with no code change. |
| FR-102 | JSON is validated on import: schema + graph checks (unknown ids, duplicate ids, unreachable nodes, cycles, dead ends). | M | Each defect class is rejected with a precise message naming the question id. |
| FR-103 | Published versions are immutable. Sessions are pinned to the version they started on. | M | Publishing v2 does not change an in-flight session on v1. |
| FR-104 | Import via CLI (`pnpm interview:publish`) and, as S, an admin upload page. | M / S | A CLI publish creates a new version row. |
| FR-105 | Per-interview `locale` (default `id-ID`) drives recognition language and UI strings. | M | Changing locale to `en-US` switches both. |
| FR-106 | `open` questions may be `optional` with a Skip action. | S | A skipped answer is stored as `input_method = skip`. |

### 7.2 Flow and branching

| ID | Requirement | Pri | Acceptance |
|---|---|---|---|
| FR-201 | `open` question → one fixed `next`. | M | Verified by unit tests. |
| FR-202 | `binary` question → `positive` or `negative` branch from the spoken answer. Branch labels are configurable. | M | "Pernah" → positive branch; "belum pernah" → negative branch (unit tests, Indonesian and English). |
| FR-203 | Ambiguous or unmatched speech → show the two choices as buttons. **Never guess.** | M | "Pernah, tapi tidak yakin" shows the picker. |
| FR-204 | Progress indicator that works with unknown total length. | M | Shows "Question N" and a bar based on shortest remaining path. |
| FR-205 | Resume after reload or app switch for up to 7 days. | M | Reload on question 3 returns to question 3 with prior answers intact. |
| FR-206 | Editing an earlier binary answer re-derives the path, warns the user, and supersedes answers that fall off the new path. | M | Flipping a binary from positive to negative marks old-branch answers `branch_changed`; shared downstream answers are kept. |

### 7.3 Voice capture

| ID | Requirement | Pri | Acceptance |
|---|---|---|---|
| FR-301 | A microphone **primer** appears before the browser prompt; the prompt is always triggered by a user tap. | M | No permission prompt appears on page load. |
| FR-302 | Handle permission states: `granted`, `prompt`, `denied`, `insecure`, `unsupported`, `busy`, `no-device`, each with plain-language recovery guidance. | M | Each state has a screen and an automated test. |
| FR-303 | Recording drawer with drag handle, waveform, live caption, timer, **Finish Answer**, and Cancel. Outside-tap and accidental swipe never discard a recording. | M | Matches S3. |
| FR-304 | Audio is recorded with `MediaRecorder`; the MIME type is chosen per browser and stored. | M | Chrome produces WebM/Opus; Safari produces MP4/AAC; both play back in admin. |
| FR-305 | Live caption via the Web Speech API with `lang` from the interview locale (default `id-ID`). | M | Caption updates within 1 s of speech on supported devices. |
| FR-306 | **Transcript guarantee**: if there is no usable browser transcript, a **server-side STT fallback** transcribes the stored audio. | M | With browser STT disabled, the user still gets a transcript before the confirm step. |
| FR-307 | Auto-stop at `maxAnswerSeconds` (default 90) with a clear notice. Recordings under 0.5 s are rejected with "We didn't hear anything". | M | Covered by tests. |
| FR-308 | If no voiced audio for 8 s, show a hint ("Please speak closer to your phone"). | M | Hint appears; recording continues. |
| FR-309 | Detect in-app browsers (Instagram, Facebook, TikTok, etc.) and unsupported browsers, and guide to open in Chrome or Safari. | S | In-app UA shows the guidance screen with a copy-link button. |
| FR-310 | Keep the screen awake while recording (Screen Wake Lock) and handle page-hidden events safely. | S | Backgrounding mid-recording finalizes cleanly. |

### 7.4 Confirmation and review

| ID | Requirement | Pri | Acceptance |
|---|---|---|---|
| FR-401 | After each answer, ask **"Do you want to change your answer?"** with **"Yes, change it"** / **"No, keep it"**. | M | Yes discards the draft and re-opens recording; No commits. |
| FR-402 | Final **Review** screen (accordion) listing answers on the current path; each can be changed. | M | Matches S6. |
| FR-403 | The two review styles are independent flags in JSON: `settings.review.perAnswerConfirm` and `settings.review.finalReview`. | M | All four combinations work. |
| FR-404 | Respondent can replay their own recording in Review. | C | Plays via a short-lived signed URL. |

### 7.5 Data and reliability

| ID | Requirement | Pri | Acceptance |
|---|---|---|---|
| FR-501 | Each committed answer stores: question id, transcript, transcript source and confidence, audio file (private Storage), audio duration, MIME and size, input method, polarity, timestamps. | M | Verified in DB after an E2E run. |
| FR-502 | Re-answering never overwrites. The previous answer is marked superseded and retained. | M | Two attempts → one active, one superseded. |
| FR-503 | Idempotent commits plus a **FIFO upload queue persisted in IndexedDB** with exponential backoff. Completion waits until the queue is empty. | M | Airplane-mode test: answers made offline sync once online; no duplicates. |
| FR-504 | Session finishes with `status = completed` and `completed_at`. | M | Verified. |
| FR-505 | Append-only **event log** (permission prompted/denied, strategy used, degrade reason, fallback used, answer changed, upload retried, completed). | S | Funnel metrics computable by SQL. |

### 7.6 Admin

| ID | Requirement | Pri | Acceptance |
|---|---|---|---|
| FR-601 | Admin login via Supabase Auth; access limited to an allowlist (`app_admins`). Public sign-up is disabled. | S | Non-allowlisted user sees nothing. |
| FR-602 | List interviews and sessions with status and date filters. | S | |
| FR-603 | Session detail: Q&A timeline, transcripts, polarity, audio player, attempt history. | S | |
| FR-604 | Export CSV and JSON (active answers; optional history). | S | |
| FR-605 | Delete a session (rows **and** audio objects) on request. | S | Audio object is gone from Storage. |
| FR-606 | Audio ZIP export. | C | |

### 7.7 Privacy

| ID | Requirement | Pri | Acceptance |
|---|---|---|---|
| FR-701 | Consent screen before any recording; consent text version and timestamp stored on the session. | M | Cannot start without consent. |
| FR-702 | Disclose that the browser's speech service (e.g. Google for Chrome, Apple for Safari) may process audio to produce live text. | M | Present in consent copy. |
| FR-703 | Per-interview `retentionDays`, enforced by a scheduled job that deletes sessions and audio. | S | Expired sessions disappear after the job runs. |
| FR-704 | Audio is never publicly accessible. Staff playback uses signed URLs of 60 s or less. | M | Direct bucket URL returns 400/403. |

---

## 8. Non-functional requirements

| Area | Requirement |
|---|---|
| **Performance** | On a mid-range Android over 4G: LCP ≤ 2.5 s on landing; ≤ 150 KB gzipped initial JS for landing; recording code is lazy-loaded when the run starts. Lighthouse mobile performance ≥ 90. |
| **Reliability** | Zero lost answers under network drops (FR-503). Commits are idempotent. Target eventual upload success ≥ 99.9%. |
| **Security** | RLS enabled on every table; `anon` has no table access; all respondent writes go through server routes with the Supabase **secret key** (server-only); input validated with Zod at every boundary; per-IP and per-session rate limits; CSRF protection via Origin check + SameSite cookies; HTTPS only. |
| **Privacy** | Voice is personal data. Consent, disclosure, retention, and deletion are product features (FR-7xx). No transcripts or audio paths in application logs. Legal review against Indonesia's Personal Data Protection Law (UU No. 27/2022) before launch. |
| **Accessibility** | WCAG 2.2 AA. Touch targets ≥ 48 × 48 px. Live caption is an `aria-live="polite"` region. Focus is trapped in the drawer. `prefers-reduced-motion` freezes the waveform animation. Binary questions are answerable without speech (tap fallback). |
| **Compatibility** | See section 9. Mobile Chrome/Samsung Internet/Safari are first-class. |
| **Observability** | Structured logs with request id, error tracking (Sentry or equivalent) with PII scrubbing, funnel events (FR-505), `/api/health`. |
| **Maintainability** | Feature-Sliced Design with enforced boundaries (Steiger), strict TypeScript, pure and unit-tested flow engine, migrations as code, CI on every PR. |
| **Scalability** | Designed for thousands of sessions per month on a single Supabase project. Audio goes browser → Storage directly (signed upload), so app servers never proxy large bodies. |
| **Hosting region** | Choose the Supabase and Vercel regions closest to Indonesia (e.g. Singapore); confirm what is currently offered. |

---

## 9. Compatibility and voice capability policy

**Policy:** audio capture is non-negotiable; live captions are best-effort; the transcript is guaranteed (via fallback).

| Environment | Live caption (Web Speech) | Audio capture | Planned strategy |
|---|---|---|---|
| Android Chrome | Supported, `id-ID` | Yes | `concurrent` with watchdog → `audio_only` + server STT |
| Samsung Internet | Supported (partial) | Yes | Same as Android Chrome |
| iOS Safari 14.5+ | Supported if Siri & Dictation are enabled | Yes | Spike decides; default `audio_only` + server STT |
| iOS Chrome / Firefox / Edge | Not expected (WebKit shells) | Yes | `audio_only` + server STT |
| Desktop Chrome / Edge | Supported | Yes | `concurrent` |
| Desktop Safari | Supported | Yes | `concurrent` (spike to confirm) |
| Firefox (desktop/Android) | Not available by default | Yes | `audio_only` + server STT |
| In-app browsers (IG/FB/TikTok) | Unreliable | Unreliable | Show "open in browser" guidance |

> **Why a ladder?** Public bug reports and field reports describe mobile browsers where `SpeechRecognition` and `MediaRecorder` compete for the single microphone (audio-capture errors, silent recognizer, or muted recording). Behavior varies by browser, OS version, and device. Phase 0 measures this on real devices and fixes the default per platform. The product must work correctly in every cell above.

---

## 10. Success metrics (initial hypotheses, tune after pilot)

| Metric | Target |
|---|---|
| Completion rate (started → completed) | ≥ 80% |
| Median time per answer | ≤ 30 s |
| Microphone permission denial rate | ≤ 10% |
| "Yes, change it" rate (proxy for transcription quality) | Track; investigate if > 25% |
| Server-STT fallback rate | Track per platform; drives the capability matrix |
| Upload success on first try / eventual | ≥ 98% / ≥ 99.9% |
| Crash-free sessions | ≥ 99.5% |
| Lighthouse mobile: performance / accessibility | ≥ 90 / ≥ 95 |

---

## 11. Risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Mic contention between Web Speech and MediaRecorder on mobile | No caption or no audio | Capability ladder, watchdog, server STT fallback, Phase 0 device spike |
| Browser STT sends audio to a third party (e.g. Google) | Privacy and compliance | Explicit consent disclosure; server STT option; legal review; avoid sensitive prompts until reviewed |
| Indonesian accuracy: names, dialects, code-switching with English | Wrong transcripts | Confirm step; keep audio as ground truth; evaluate STT providers on a local sample set before choosing |
| Ambiguous binary answers | Wrong branch | Rule-based classifier with conflict detection; tap fallback; never guess |
| Respondents inside in-app browsers | Mic or recognition fails | Detect and guide to a real browser |
| Flaky mobile networks | Lost answers | IndexedDB outbox, idempotent commits, retry with backoff |
| Storage growth and cost | Cost creep | 32 kbps Opus target, size caps, retention job, orphan cleanup |
| Admin or service-key leakage | Data breach | Secret key server-only (`server-only` import), RLS deny-by-default, key rotation runbook |
| Library churn (shadcn moved to Base UI by default; Next.js 16 renamed middleware to proxy) | Rework | Versions pinned; this PRD and the Blueprint name the current APIs |

---

## 12. Release plan (indicative for 1–2 engineers)

| Phase | Scope | Exit criteria |
|---|---|---|
| **0: Voice spike** (about 1 week) | `/lab/voice` diagnostic page; device matrix run; STT provider bake-off on Indonesian samples; decide default strategy per platform | Capability matrix and STT provider chosen and documented |
| **1: MVP** (about 4 weeks) | All **M** requirements; CLI publish; minimal admin read view; CI; pilot-ready | Pilot with 20 real respondents; metrics in section 10 measured |
| **2: Hardening** | Remaining **S** items: admin import UI, retention job, in-app browser guidance, wake lock, rate limiting polish, export | Security review passed; PDP legal sign-off |
| **3: Enhancements** | Multi-choice questions, conditional branching rules, respondent replay, audio ZIP export, streaming STT, dark mode | Driven by pilot feedback |

---

## 13. Open questions

1. Which STT provider for the server fallback? (Decide in Phase 0 using real Indonesian audio.)
2. Is the consent copy approved by legal? Who is the data controller?
3. Default retention period?
4. Should respondents replay their own audio (FR-404)?
5. Admin UI in MVP, or CLI import plus read-only viewer only?
6. Respondent identity: fully anonymous, or an optional reference code passed in the link (e.g. `?ref=`)?
7. How will links be distributed (WhatsApp, SMS, QR)? This affects the in-app browser risk.

---

## 14. Traceability: original concept → requirements

| Statement in the concept | Covered by |
|---|---|
| No Zoom; all by voice | G2, FR-3xx |
| Google-Forms-like, answer by speaking | S2, FR-303 |
| Speech-to-text transcript | FR-305, FR-306 |
| Agnostic and reusable; questions from JSON | G1, FR-101 to FR-103 |
| Binary answers branch the flow | FR-202, FR-203, FR-206 |
| Simple, family-friendly UX | G4, section 8 Accessibility, Paradigm §10 |
| Mic button, drawer with handle, waveform, caption, Finish Answer | S3, FR-303 |
| "Yes, change it" / "No, keep it" | FR-401 |
| Accordion review and edit | FR-402, FR-403 |
| Mobile-first | Section 6, section 8 |
| shadcn/ui Zinc + Geist | Paradigm §10, Blueprint §2 and §4 |
| Store responses in Supabase, production-grade | FR-5xx, section 8 Security |
| **Voice is sent and stored** | FR-304, FR-501, FR-704 |
