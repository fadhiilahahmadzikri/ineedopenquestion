![open-question](public/og-image.png)

# open-question

[![Production Deployment](https://img.shields.io/badge/Production-ineedopenquestion.vercel.app-2563eb?style=for-the-badge)](https://ineedopenquestion.vercel.app)
[![Report an Issue](https://img.shields.io/github/issues/fadhiilahahmadzikri/ineedopenquestion?label=Issues&style=for-the-badge&logo=github)](https://github.com/fadhiilahahmadzikri/ineedopenquestion/issues)

Open-source voice interview and response archival web application.

**Live Production App:** [https://ineedopenquestion.vercel.app](https://ineedopenquestion.vercel.app)  
**Issue Tracker:** [Report a bug or feature request on GitHub Issues](https://github.com/fadhiilahahmadzikri/ineedopenquestion/issues/new/choose)

## What It Does

**open-question** lets research teams and interview organizers publish guided voice interviews via direct shareable links (`/i/[slug]`) and manage collected audio responses from a protected organizer workspace (`/admin`).

- **Voice-First Respondent Flow:** Participant consent notice, prompt audio playback, live microphone spectrum capture (`MediaRecorder`), hybrid transcription (browser Web Speech API + configurable Deepgram or OpenAI server STT), branching follow-up rules, offline IndexedDB outbox retry, and question revisit cross-check playback before keeping or replacing an answer.
- **Session Review & Exports:** Real decoded Web Audio waveform scrubber and timeline playback per answer, searchable response history, and downloadable `.xlsx` (two-sheet Excel workbook), `.json`, and split `.zip` archives.
- **Storage Backup & Cleanup:** Direct archive batch uploads to Discord Webhooks, Telegram Bots, Custom HTTPS webhooks, and optional user-authorized Google Drive (`drive.file` scope), plus browser-side split ZIP merging (`archive:merge`), live session presence tracking, and guarded Supabase Storage/Database purge controls.
- **System Health & Encrypted Backups:** Supabase keepalive heartbeat tracking and automated GitHub Actions encrypted `pg_dump` snapshot reporting (`/api/backup/report`).

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack), React 19, TypeScript
- **Styling & UI:** Tailwind CSS v4, Base UI (`@base-ui/react`), shadcn primitives, Lucide icons
- **State & Architecture:** Feature-Sliced Design (FSD) enforced with `steiger`, XState v5, TanStack Query v5, `idb-keyval`
- **Database & Storage:** PostgreSQL (Supabase) + Drizzle ORM + Supabase Storage (`interview-audio`) + `write-excel-file` + `fflate`

## Getting Started

Install dependencies and run the development server with Bun:

```bash
bun install
bun run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Verification & Scripts

| Command | Purpose |
| --- | --- |
| `bun run check:fast` | Run `oxlint`, `eslint`, `steiger` FSD lint, `tsc --noEmit`, and `knip` |
| `bun run test` | Run Vitest unit and component tests |
| `bun run interview:validate` | Validate interview definition schemas |
| `bun run build` | Build production Next.js bundle |
| `bun run check:full` | Run all fast checks, tests, interview validation, and production build |
| `bun run db:migrate` | Run database migrations |
| `bun run admin:create` | Create an organizer admin account |

## Found a Bug or Suggestion?

[![GitHub Issues](https://img.shields.io/github/issues/fadhiilahahmadzikri/ineedopenquestion?style=flat-square&logo=github)](https://github.com/fadhiilahahmadzikri/ineedopenquestion/issues)

Open an issue in [GitHub Issues](https://github.com/fadhiilahahmadzikri/ineedopenquestion/issues) with steps to reproduce and browser details if the bug relates to microphone recording or playback.
